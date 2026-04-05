const express = require('express');
const { query } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

const router = express.Router();

// 获取用户的消息列表
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, type = 'all' } = req.query;
    const offset = (page - 1) * limit;
    const userId = req.user.id;

    let whereClause = '';
    const params = [];

    if (type === 'sent') {
      whereClause = 'WHERE sender_id = ?';
      params.push(userId);
    } else if (type === 'received') {
      whereClause = 'WHERE receiver_id = ?';
      params.push(userId);
    } else {
      whereClause = 'WHERE sender_id = ? OR receiver_id = ?';
      params.push(userId, userId);
    }

    // 获取总数
    const countResult = await query(
      `SELECT COUNT(*) as total FROM messages ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // 获取数据
    const messages = await query(
      `SELECT 
        m.*,
        s.username as sender_name,
        s.avatar_url as sender_avatar,
        r.username as receiver_name,
        r.avatar_url as receiver_avatar,
        i.title as item_title
       FROM messages m
       LEFT JOIN users s ON m.sender_id = s.id
       LEFT JOIN users r ON m.receiver_id = r.id
       LEFT JOIN items i ON m.item_id = i.id
       ${whereClause}
       ORDER BY m.create_time DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    res.json(paginatedResponse(messages, page, limit, total));
  } catch (error) {
    console.error('获取消息列表错误:', error);
    res.status(500).json(errorResponse('获取消息列表失败'));
  }
});

// 发送消息
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { receiver_id, item_id, content, message_type = 'inquiry' } = req.body;

    if (!receiver_id || !content) {
      return res.status(400).json(errorResponse('接收者和消息内容不能为空'));
    }

    // 检查接收者是否存在
    const receivers = await query(
      'SELECT id FROM users WHERE id = ? AND is_active = TRUE',
      [receiver_id]
    );

    if (receivers.length === 0) {
      return res.status(404).json(errorResponse('接收者不存在或已被禁用'));
    }

    // 检查物品是否存在（如果提供了item_id）
    if (item_id) {
      const items = await query(
        'SELECT id FROM items WHERE id = ?',
        [item_id]
      );

      if (items.length === 0) {
        return res.status(404).json(errorResponse('关联物品不存在'));
      }
    }

    const result = await query(
      `INSERT INTO messages (sender_id, receiver_id, item_id, content, message_type, status) 
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [req.user.id, receiver_id, item_id || null, content, message_type]
    );

    const messages = await query(
      `SELECT 
        m.*,
        s.username as sender_name,
        s.avatar_url as sender_avatar,
        r.username as receiver_name,
        r.avatar_url as receiver_avatar
       FROM messages m
       LEFT JOIN users s ON m.sender_id = s.id
       LEFT JOIN users r ON m.receiver_id = r.id
       WHERE m.id = ?`,
      [result.insertId]
    );

    res.status(201).json(successResponse(messages[0], '消息发送成功'));
  } catch (error) {
    console.error('发送消息错误:', error);
    res.status(500).json(errorResponse('发送消息失败'));
  }
});

// 标记消息为已读
router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // 检查消息是否存在且用户是接收者
    const messages = await query(
      'SELECT id, receiver_id, is_read FROM messages WHERE id = ?',
      [id]
    );

    if (messages.length === 0) {
      return res.status(404).json(errorResponse('消息不存在'));
    }

    if (messages[0].receiver_id !== req.user.id) {
      return res.status(403).json(errorResponse('无权标记此消息为已读'));
    }

    if (messages[0].is_read) {
      return res.json(successResponse(null, '消息已经是已读状态'));
    }

    await query(
      'UPDATE messages SET is_read = TRUE, read_time = NOW() WHERE id = ?',
      [id]
    );

    res.json(successResponse(null, '消息标记为已读成功'));
  } catch (error) {
    console.error('标记消息已读错误:', error);
    res.status(500).json(errorResponse('标记消息已读失败'));
  }
});

// 获取未读消息数量
router.get('/unread-count', authenticateToken, async (req, res) => {
  try {
    const result = await query(
      'SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND is_read = FALSE',
      [req.user.id]
    );

    res.json(successResponse({ count: result[0].count }));
  } catch (error) {
    console.error('获取未读消息数量错误:', error);
    res.status(500).json(errorResponse('获取未读消息数量失败'));
  }
});

module.exports = router;
