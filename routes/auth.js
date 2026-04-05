const express = require('express');
const bcrypt = require('bcryptjs');
const { query, transaction } = require('../config/database');
const { generateToken } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/response');

const router = express.Router();

// 用户注册
router.post('/register', async (req, res) => {
  try {
    const { username, phone, email, password, confirmPassword } = req.body;

    // 验证输入
    if (!phone || !password || !confirmPassword) {
      return res.status(400).json(errorResponse('请填写手机号和密码'));
    }

    if (password !== confirmPassword) {
      return res.status(400).json(errorResponse('两次输入的密码不一致'));
    }

    if (password.length < 6) {
      return res.status(400).json(errorResponse('密码长度至少6位'));
    }

    // 检查手机号是否已注册
    const existingUsers = await query(
      'SELECT id FROM users WHERE phone = ?',
      [phone]
    );

    if (existingUsers.length > 0) {
      return res.status(400).json(errorResponse('该手机号已注册'));
    }

    // 如果用户名未提供，自动生成
    const finalUsername = username || `用户${phone.slice(-4)}`;

    // 哈希密码
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // 创建用户
    const result = await query(
      `INSERT INTO users (username, phone, email, password_hash, avatar_url, is_admin, is_active) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        finalUsername,
        phone,
        email || null,
        passwordHash,
        '/images/user-avatar.jpg',
        false,
        true
      ]
    );

    // 生成令牌
    const token = generateToken(result.insertId);

    // 获取新创建的用户信息
    const users = await query(
      'SELECT id, username, phone, email, avatar_url, is_admin FROM users WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json(successResponse({
      user: users[0],
      token
    }, '注册成功'));
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json(errorResponse('注册失败，请稍后重试'));
  }
});

// 用户登录
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json(errorResponse('请提供手机号和密码'));
    }

    // 查找用户
    const users = await query(
      'SELECT id, username, phone, email, password_hash, avatar_url, is_admin, is_active FROM users WHERE phone = ?',
      [phone]
    );

    if (users.length === 0) {
      return res.status(401).json(errorResponse('手机号或密码错误'));
    }

    const user = users[0];

    // 检查用户是否激活
    if (!user.is_active) {
      return res.status(403).json(errorResponse('用户账户已被禁用'));
    }

    // 验证密码
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json(errorResponse('手机号或密码错误'));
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
    }, '登录成功'));
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json(errorResponse('登录失败，请稍后重试'));
  }
});

// 获取当前用户信息
router.get('/me', async (req, res) => {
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

    // 这里简化处理，实际应该验证令牌
    // 在实际应用中，应该使用中间件验证令牌
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 获取用户信息
    const users = await query(
      'SELECT id, username, phone, email, avatar_url, is_admin FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0) {
      return res.status(404).json(errorResponse('用户不存在'));
    }

    res.json(successResponse({
      user: users[0]
    }));
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json(errorResponse('无效的访问令牌'));
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json(errorResponse('访问令牌已过期'));
    }
    console.error('获取用户信息错误:', error);
    res.status(500).json(errorResponse('获取用户信息失败'));
  }
});

// 修改密码
router.post('/change-password', async (req, res) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body;
    const userId = req.user.id;

    if (!oldPassword || !newPassword || !confirmPassword) {
      return res.status(400).json(errorResponse('请填写所有密码字段'));
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json(errorResponse('两次输入的新密码不一致'));
    }

    if (newPassword.length < 6) {
      return res.status(400).json(errorResponse('新密码长度至少6位'));
    }

    // 获取当前用户密码
    const users = await query(
      'SELECT password_hash FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json(errorResponse('用户不存在'));
    }

    // 验证旧密码
    const validPassword = await bcrypt.compare(oldPassword, users[0].password_hash);
    if (!validPassword) {
      return res.status(401).json(errorResponse('旧密码错误'));
    }

    // 哈希新密码
    const salt = await bcrypt.genSalt(10);
    const newPasswordHash = await bcrypt.hash(newPassword, salt);

    // 更新密码
    await query(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [newPasswordHash, userId]
    );

    res.json(successResponse(null, '密码修改成功'));
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json(errorResponse('修改密码失败'));
  }
});

module.exports = router;
