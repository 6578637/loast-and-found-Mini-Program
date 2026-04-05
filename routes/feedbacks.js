const express = require('express');
const { query } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

const router = express.Router();

// 提交反馈
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { feedback_type = 'suggestion', title, content, contact_info } = req.body;

    if (!title || !content) {
      return res.status(400).json(errorResponse('标题和内容不能为空'));
    }

    const result = await query(
      `INSERT INTO feedbacks (user_id, feedback_type, title, content, contact_info, status) 
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [req.user.id, feedback_type, title, content, contact_info || null]
    );

    const feedbacks = await query(
      `SELECT 
        f.*,
        u.username as user_name,
        u.avatar_url as user_avatar
       FROM feedbacks f
       LEFT JOIN users u ON f.user_id = u.id
       WHERE f.id = ?`,
      [result.insertId]
    );

    res.status(201).json(successResponse(feedbacks[0], '反馈提交成功'));
  } catch (error) {
    console.error('提交反馈错误:', error);
    res.status(500).json(errorResponse('提交反馈失败'));
  }
});

// 获取用户自己的反馈列表
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    // 获取总数
    const countResult = await query(
      'SELECT COUNT(*) as total FROM feedbacks WHERE user_id = ?',
      [req.user.id]
    );
    const total = countResult[0].total;

    // 获取数据
    const feedbacks = await query(
      `SELECT 
        f.*,
        u.username as user_name,
        u.avatar_url as user_avatar
       FROM feedbacks f
       LEFT JOIN users u ON f.user_id = u.id
       WHERE f.user_id = ?
       ORDER BY f.create_time DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, parseInt(limit), offset]
    );

    res.json(paginatedResponse(feedbacks, page, limit, total));
  } catch (error) {
    console.error('获取用户反馈错误:', error);
    res.status(500).json(errorResponse('获取用户反馈失败'));
  }
});

// 获取所有反馈（需要管理员权限）
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, feedback_type } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status) {
      whereClause += ' AND f.status = ?';
      params.push(status);
    }

    if (feedback_type) {
      whereClause += ' AND f.feedback_type = ?';
      params.push(feedback_type);
    }

    // 获取总数
    const countResult = await query(
      `SELECT COUNT(*) as total FROM feedbacks f ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // 获取数据
    const feedbacks = await query(
      `SELECT 
        f.*,
        u.username as user_name,
        u.avatar_url as user_avatar
       FROM feedbacks f
       LEFT JOIN users u ON f.user_id = u.id
       ${whereClause}
       ORDER BY f.create_time DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    res.json(paginatedResponse(feedbacks, page, limit, total));
  } catch (error) {
    console.error('获取反馈列表错误:', error);
    res.status(500).json(errorResponse('获取反馈列表失败'));
  }
});

// 管理员回复反馈
router.put('/:id/reply', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { admin_reply, status = 'processing' } = req.body;

    if (!admin_reply) {
      return res.status(400).json(errorResponse('回复内容不能为空'));
    }

    // 检查反馈是否存在
    const feedbacks = await query(
      'SELECT id FROM feedbacks WHERE id = ?',
      [id]
    );

    if (feedbacks.length === 0) {
      return res.status(404).json(errorResponse('反馈不存在'));
    }

    await query(
      'UPDATE feedbacks SET admin_reply = ?, status = ? WHERE id = ?',
      [admin_reply, status, id]
    );

    const updatedFeedbacks = await query(
      `SELECT 
        f.*,
        u.username as user_name,
        u.avatar_url as user_avatar
       FROM feedbacks f
       LEFT JOIN users u ON f.user_id = u.id
       WHERE f.id = ?`,
      [id]
    );

    res.json(successResponse(updatedFeedbacks[0], '回复成功'));
  } catch (error) {
    console.error('回复反馈错误:', error);
    res.status(500).json(errorResponse('回复反馈失败'));
  }
});

module.exports = router;
