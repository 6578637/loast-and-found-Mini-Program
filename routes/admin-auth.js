const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const { generateToken } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/response');

const router = express.Router();

// 管理员专用登录（只允许管理员登录）
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json(errorResponse('请提供用户名和密码'));
    }

    // 查找用户 - 只允许管理员登录
    const users = await query(
      `SELECT id, username, phone, email, password_hash, avatar_url, is_admin, is_active 
       FROM users WHERE (username = ? OR phone = ?) AND is_admin = TRUE`,
      [username, username]
    );

    if (users.length === 0) {
      return res.status(401).json(errorResponse('用户名或密码错误，或您不是管理员'));
    }

    const user = users[0];

    // 检查用户是否激活
    if (!user.is_active) {
      return res.status(403).json(errorResponse('管理员账户已被禁用'));
    }

    // 验证密码
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json(errorResponse('用户名或密码错误'));
    }

    // 更新最后登录时间
    await query(
      'UPDATE users SET last_login = NOW() WHERE id = ?',
      [user.id]
    );

    // 生成令牌
    const token = generateToken(user.id);

    // 移除密码哈希
    delete user.password_hash;
    delete user.is_active;

    res.json(successResponse({
      user,
      token
    }, '管理员登录成功'));
  } catch (error) {
    console.error('管理员登录错误:', error);
    res.status(500).json(errorResponse('登录失败，请稍后重试'));
  }
});

// 验证管理员令牌
router.get('/verify', async (req, res) => {
  try {
    // 从Authorization头获取令牌
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      return res.status(401).json(errorResponse('未提供访问令牌'));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json(errorResponse('未提供访问令牌'));
    }

    // 验证令牌
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 获取用户信息 - 必须是管理员
    const users = await query(
      `SELECT id, username, phone, email, avatar_url, is_admin 
       FROM users WHERE id = ? AND is_admin = TRUE`,
      [decoded.userId]
    );

    if (users.length === 0) {
      return res.status(403).json(errorResponse('无管理员权限'));
    }

    res.json(successResponse({
      user: users[0],
      isValid: true
    }));
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json(errorResponse('无效的访问令牌'));
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json(errorResponse('访问令牌已过期'));
    }
    console.error('验证管理员令牌错误:', error);
    res.status(500).json(errorResponse('验证失败'));
  }
});

// 获取管理员统计信息
router.get('/stats', async (req, res) => {
  try {
    // 验证管理员权限
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      return res.status(401).json(errorResponse('未提供访问令牌'));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json(errorResponse('未提供访问令牌'));
    }

    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const users = await query(
      `SELECT is_admin FROM users WHERE id = ?`,
      [decoded.userId]
    );

    if (users.length === 0 || !users[0].is_admin) {
      return res.status(403).json(errorResponse('需要管理员权限'));
    }

    // 获取统计信息
    const userStats = await query(
      `SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN is_admin = TRUE THEN 1 END) as admin_count,
        COUNT(CASE WHEN is_active = FALSE THEN 1 END) as inactive_count,
        DATE(register_time) as date,
        COUNT(*) as daily_registrations
       FROM users 
       GROUP BY DATE(register_time) 
       ORDER BY date DESC 
       LIMIT 7`
    );

    const itemStats = await query(
      `SELECT 
        COUNT(*) as total_items,
        COUNT(CASE WHEN item_type = 'lost' THEN 1 END) as lost_count,
        COUNT(CASE WHEN item_type = 'found' THEN 1 END) as found_count,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
        DATE(create_time) as date,
        COUNT(*) as daily_items
       FROM items 
       GROUP BY DATE(create_time) 
       ORDER BY date DESC 
       LIMIT 7`
    );

    const categoryStats = await query(
      `SELECT 
        c.name as category_name,
        COUNT(i.id) as item_count
       FROM categories c
       LEFT JOIN items i ON c.id = i.category_id
       GROUP BY c.id, c.name
       ORDER BY item_count DESC`
    );

    const recentActivities = await query(
      `SELECT 
        'user_registered' as type,
        username as title,
        register_time as time
       FROM users
       WHERE register_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
       UNION ALL
       SELECT 
        'item_published' as type,
        title,
        create_time as time
       FROM items
       WHERE create_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
       ORDER BY time DESC
       LIMIT 10`
    );

    res.json(successResponse({
      userStats: userStats[0] || { total_users: 0, admin_count: 0, inactive_count: 0 },
      itemStats: itemStats[0] || { total_items: 0, lost_count: 0, found_count: 0, completed_count: 0, pending_count: 0 },
      categoryStats,
      recentActivities,
      dailyRegistrations: userStats.map(stat => ({
        date: stat.date,
        count: stat.daily_registrations
      })),
      dailyItems: itemStats.map(stat => ({
        date: stat.date,
        count: stat.daily_items
      }))
    }));
  } catch (error) {
    console.error('获取管理员统计错误:', error);
    res.status(500).json(errorResponse('获取统计信息失败'));
  }
});

module.exports = router;
