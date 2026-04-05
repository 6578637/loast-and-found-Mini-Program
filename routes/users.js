const express = require('express');
const { query } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

const router = express.Router();

// 获取用户列表（需要管理员权限）
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, keyword } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (keyword) {
      whereClause += ' AND (username LIKE ? OR phone LIKE ?)';
      const likeKeyword = `%${keyword}%`;
      params.push(likeKeyword, likeKeyword);
    }

    // 获取总数
    const countResult = await query(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // 获取数据
    const users = await query(
      `SELECT id, username, phone, email, avatar_url, is_admin, is_active, 
              register_time, last_login 
       FROM users ${whereClause}
       ORDER BY register_time DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    res.json(paginatedResponse(users, page, limit, total));
  } catch (error) {
    console.error('获取用户列表错误:', error);
    res.status(500).json(errorResponse('获取用户列表失败'));
  }
});

// 获取单个用户信息
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // 普通用户只能查看自己的信息，管理员可以查看所有用户
    if (req.user.id !== parseInt(id) && !req.user.is_admin) {
      return res.status(403).json(errorResponse('无权查看其他用户信息'));
    }

    const users = await query(
      `SELECT id, username, phone, email, avatar_url, is_admin, is_active, 
              register_time, last_login 
       FROM users WHERE id = ?`,
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json(errorResponse('用户不存在'));
    }

    res.json(successResponse(users[0]));
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json(errorResponse('获取用户信息失败'));
  }
});

// 更新用户状态（启用/禁用）- 需要管理员权限
router.put('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || (status !== 'active' && status !== 'inactive')) {
      return res.status(400).json(errorResponse('状态参数无效，应为 active 或 inactive'));
    }

    // 不能修改自己的状态
    if (req.user.id === parseInt(id)) {
      return res.status(400).json(errorResponse('不能修改自己的状态'));
    }

    // 更新用户状态
    await query(
      `UPDATE users SET is_active = ? WHERE id = ?`,
      [status === 'active', id]
    );

    // 获取更新后的用户信息
    const users = await query(
      `SELECT id, username, phone, email, avatar_url, is_admin, is_active, 
              register_time, last_login 
       FROM users WHERE id = ?`,
      [id]
    );

    res.json(successResponse(users[0], `用户已${status === 'active' ? '启用' : '禁用'}`));
  } catch (error) {
    console.error('更新用户状态错误:', error);
    res.status(500).json(errorResponse('更新用户状态失败'));
  }
});

// 更新用户角色（设为管理员/取消管理员）- 需要超级管理员权限
router.put('/:id/role', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_admin } = req.body;

    if (typeof is_admin !== 'boolean') {
      return res.status(400).json(errorResponse('is_admin 参数应为布尔值'));
    }

    // 检查当前用户是否为超级管理员
    // 超级管理员规则：用户ID为1或者用户名为'admin'
    const isSuperAdmin = req.user.id === 1 || req.user.username === 'admin';
    if (!isSuperAdmin) {
      return res.status(403).json(errorResponse('只有超级管理员可以设置或移除管理员权限'));
    }

    // 不能修改自己的角色
    if (req.user.id === parseInt(id)) {
      return res.status(400).json(errorResponse('不能修改自己的角色'));
    }

    // 更新用户角色
    await query(
      `UPDATE users SET is_admin = ? WHERE id = ?`,
      [is_admin, id]
    );

    // 获取更新后的用户信息
    const users = await query(
      `SELECT id, username, phone, email, avatar_url, is_admin, is_active, 
              register_time, last_login 
       FROM users WHERE id = ?`,
      [id]
    );

    res.json(successResponse(users[0], `用户已${is_admin ? '设为管理员' : '取消管理员'}`));
  } catch (error) {
    console.error('更新用户角色错误:', error);
    res.status(500).json(errorResponse('更新用户角色失败'));
  }
});

// 修改用户密码
router.put('/:id/password', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { current_password, new_password, confirm_password } = req.body;

    // 普通用户只能修改自己的密码，管理员可以修改所有用户密码
    if (req.user.id !== parseInt(id) && !req.user.is_admin) {
      return res.status(403).json(errorResponse('无权修改其他用户密码'));
    }

    // 验证输入
    if (!current_password || !new_password || !confirm_password) {
      return res.status(400).json(errorResponse('请填写所有密码字段'));
    }

    if (new_password !== confirm_password) {
      return res.status(400).json(errorResponse('新密码和确认密码不匹配'));
    }

    if (new_password.length < 6 || new_password.length > 20) {
      return res.status(400).json(errorResponse('新密码长度应为6-20位字符'));
    }

    if (new_password === current_password) {
      return res.status(400).json(errorResponse('新密码不能与当前密码相同'));
    }

    // 获取用户当前密码哈希
    const users = await query(
      `SELECT password_hash FROM users WHERE id = ?`,
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json(errorResponse('用户不存在'));
    }

    const user = users[0];

    // 验证当前密码 - 使用bcryptjs
    const bcrypt = require('bcryptjs');
    const isPasswordValid = await bcrypt.compare(current_password, user.password_hash);
    
    if (!isPasswordValid) {
      return res.status(400).json(errorResponse('当前密码错误'));
    }

    // 对新密码进行哈希处理
    const saltRounds = 10;
    const newPasswordHash = await bcrypt.hash(new_password, saltRounds);

    // 更新密码哈希
    await query(
      `UPDATE users SET password_hash = ? WHERE id = ?`,
      [newPasswordHash, id]
    );

    res.json(successResponse(null, '密码修改成功'));
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json(errorResponse('修改密码失败'));
  }
});

// 更新用户信息
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { username, email, avatar_url } = req.body;

    // 普通用户只能更新自己的信息，管理员可以更新所有用户
    if (req.user.id !== parseInt(id) && !req.user.is_admin) {
      return res.status(403).json(errorResponse('无权更新其他用户信息'));
    }

    // 构建更新字段
    const updates = [];
    const params = [];

    if (username !== undefined) {
      updates.push('username = ?');
      params.push(username);
    }

    if (email !== undefined) {
      updates.push('email = ?');
      params.push(email);
    }

    if (avatar_url !== undefined) {
      updates.push('avatar_url = ?');
      params.push(avatar_url);
    }

    if (updates.length === 0) {
      return res.status(400).json(errorResponse('没有提供更新字段'));
    }

    params.push(id);

    await query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    // 获取更新后的用户信息
    const users = await query(
      `SELECT id, username, phone, email, avatar_url, is_admin, is_active, 
              register_time, last_login 
       FROM users WHERE id = ?`,
      [id]
    );

    res.json(successResponse(users[0], '用户信息更新成功'));
  } catch (error) {
    console.error('更新用户信息错误:', error);
    res.status(500).json(errorResponse('更新用户信息失败'));
  }
});

// 删除用户（需要管理员权限）
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // 不能删除自己
    if (req.user.id === parseInt(id)) {
      return res.status(400).json(errorResponse('不能删除自己的账户'));
    }

    await query('DELETE FROM users WHERE id = ?', [id]);

    res.json(successResponse(null, '用户删除成功'));
  } catch (error) {
    console.error('删除用户错误:', error);
    res.status(500).json(errorResponse('删除用户失败'));
  }
});

// 获取用户统计信息（用于管理后台）- 需要管理员权限
router.get('/stats/summary', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // 获取总用户数
    const totalUsersResult = await query(
      `SELECT COUNT(*) as total_users FROM users`
    );
    
    // 获取活跃用户数（is_active = TRUE）
    const activeUsersResult = await query(
      `SELECT COUNT(*) as active_users FROM users WHERE is_active = TRUE`
    );
    
    // 获取今日注册用户数
    const todayUsersResult = await query(
      `SELECT COUNT(*) as today_registered FROM users 
       WHERE DATE(register_time) = CURDATE()`
    );
    
    // 获取管理员数量
    const adminUsersResult = await query(
      `SELECT COUNT(*) as admin_users FROM users WHERE is_admin = TRUE`
    );
    
    // 获取今日活跃用户数（今日有登录或操作的用户）
    const todayActiveResult = await query(
      `SELECT COUNT(DISTINCT user_id) as today_active FROM (
        SELECT id as user_id FROM users WHERE DATE(last_login) = CURDATE()
        UNION
        SELECT user_id FROM items WHERE DATE(create_time) = CURDATE()
        UNION
        SELECT sender_id as user_id FROM messages WHERE DATE(create_time) = CURDATE()
        UNION
        SELECT receiver_id as user_id FROM messages WHERE DATE(create_time) = CURDATE()
      ) as active_users`
    );
    
    // 获取昨日注册用户数（用于计算变化）
    const yesterdayRegisteredResult = await query(
      `SELECT COUNT(*) as yesterday_registered FROM users 
       WHERE DATE(register_time) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)`
    );
    
    const yesterdayRegistered = yesterdayRegisteredResult[0]?.yesterday_registered || 0;
    const todayRegistered = todayUsersResult[0]?.today_registered || 0;
    
    // 计算变化百分比
    let yesterdayChange = 0;
    if (yesterdayRegistered > 0) {
      yesterdayChange = Math.round(((todayRegistered - yesterdayRegistered) / yesterdayRegistered) * 100);
    } else if (todayRegistered > 0) {
      yesterdayChange = 100; // 如果昨天为0，今天有数据，则增长100%
    }

    const stats = {
      total_users: totalUsersResult[0]?.total_users || 0,
      active_users: activeUsersResult[0]?.active_users || 0,
      today_registered: todayRegistered,
      admin_users: adminUsersResult[0]?.admin_users || 0,
      today_active: todayActiveResult[0]?.today_active || 0,
      yesterday_change: yesterdayChange
    };

    res.json(successResponse(stats));
  } catch (error) {
    console.error('获取用户统计摘要错误:', error);
    res.status(500).json(errorResponse('获取用户统计摘要失败'));
  }
});

// 获取用户统计信息（用于个人中心显示）
router.get('/:id/stats', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // 普通用户只能查看自己的统计信息，管理员可以查看所有用户
    if (req.user.id !== parseInt(id) && !req.user.is_admin) {
      return res.status(403).json(errorResponse('无权查看其他用户统计信息'));
    }

    // 获取用户基本信息（用于计算活跃天数）
    const userInfo = await query(
      `SELECT register_time FROM users WHERE id = ?`,
      [id]
    );

    // 计算活跃天数（从注册日期到现在的天数）
    let activeDays = 0;
    if (userInfo.length > 0 && userInfo[0].register_time) {
      const registerDate = new Date(userInfo[0].register_time);
      const currentDate = new Date();
      const diffTime = Math.abs(currentDate - registerDate);
      activeDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // 获取用户发布的物品数量
    const itemStats = await query(
      `SELECT 
        COUNT(*) as total_items,
        COUNT(CASE WHEN item_type = 'lost' THEN 1 END) as lost_count,
        COUNT(CASE WHEN item_type = 'found' THEN 1 END) as found_count,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count
       FROM items WHERE user_id = ?`,
      [id]
    );

    // 获取用户消息统计
    const messageStats = await query(
      `SELECT 
        COUNT(*) as total_messages,
        COUNT(CASE WHEN sender_id = ? THEN 1 END) as sent_count,
        COUNT(CASE WHEN receiver_id = ? THEN 1 END) as received_count,
        COUNT(CASE WHEN is_read = FALSE AND receiver_id = ? THEN 1 END) as unread_count
       FROM messages WHERE sender_id = ? OR receiver_id = ?`,
      [id, id, id, id, id]
    );

    const stats = {
      // 个人中心需要的格式 - 按照用户要求
      profileStats: {
        publishedItems: itemStats[0]?.total_items || 0,           // 发布的物品总数（lost和found加在一起）
        messages: messageStats[0]?.total_messages || 0,           // 总消息数（发布和收到的所有消息）
        activeDays: activeDays                                    // 活跃天数（从注册那天开始算）
        // 注意：删除了foundItems项，按照用户要求
      },
      // 详细统计信息（保留原有格式，供其他页面使用）
      detailedStats: {
        items: itemStats[0] || { total_items: 0, lost_count: 0, found_count: 0, completed_count: 0 },
        messages: messageStats[0] || { total_messages: 0, sent_count: 0, received_count: 0, unread_count: 0 },
        activeDays: activeDays
      }
    };

    res.json(successResponse(stats));
  } catch (error) {
    console.error('获取用户统计错误:', error);
    res.status(500).json(errorResponse('获取用户统计失败'));
  }
});

module.exports = router;
