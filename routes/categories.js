const express = require('express');
const { query } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/response');

const router = express.Router();

// 获取所有分类（公开）
router.get('/', async (req, res) => {
  try {
    const categories = await query(
      'SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order, name'
    );
    res.json(successResponse(categories));
  } catch (error) {
    console.error('获取分类错误:', error);
    res.status(500).json(errorResponse('获取分类失败'));
  }
});

// 创建分类（需要管理员权限）
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, description, sort_order } = req.body;

    if (!name) {
      return res.status(400).json(errorResponse('分类名称不能为空'));
    }

    // 检查分类是否已存在
    const existing = await query(
      'SELECT id FROM categories WHERE name = ?',
      [name]
    );

    if (existing.length > 0) {
      return res.status(400).json(errorResponse('分类名称已存在'));
    }

    const result = await query(
      'INSERT INTO categories (name, description, sort_order) VALUES (?, ?, ?)',
      [name, description || null, sort_order || 0]
    );

    const categories = await query(
      'SELECT * FROM categories WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json(successResponse(categories[0], '分类创建成功'));
  } catch (error) {
    console.error('创建分类错误:', error);
    res.status(500).json(errorResponse('创建分类失败'));
  }
});

// 更新分类（需要管理员权限）
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, sort_order, is_active } = req.body;

    if (!name) {
      return res.status(400).json(errorResponse('分类名称不能为空'));
    }

    // 检查分类是否存在
    const existing = await query(
      'SELECT id FROM categories WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json(errorResponse('分类不存在'));
    }

    // 检查分类名称是否与其他分类重复
    const duplicate = await query(
      'SELECT id FROM categories WHERE name = ? AND id != ?',
      [name, id]
    );

    if (duplicate.length > 0) {
      return res.status(400).json(errorResponse('分类名称已存在'));
    }

    // 更新分类
    await query(
      'UPDATE categories SET name = ?, description = ?, sort_order = ?, is_active = ?, update_time = CURRENT_TIMESTAMP WHERE id = ?',
      [name, description || null, sort_order || 0, is_active !== undefined ? is_active : true, id]
    );

    // 获取更新后的分类
    const categories = await query(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    );

    res.json(successResponse(categories[0], '分类更新成功'));
  } catch (error) {
    console.error('更新分类错误:', error);
    res.status(500).json(errorResponse('更新分类失败'));
  }
});

// 切换分类状态（需要管理员权限）
router.put('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    // 检查分类是否存在
    const existing = await query(
      'SELECT id FROM categories WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json(errorResponse('分类不存在'));
    }

    // 更新分类状态
    await query(
      'UPDATE categories SET is_active = ?, update_time = CURRENT_TIMESTAMP WHERE id = ?',
      [is_active !== undefined ? is_active : true, id]
    );

    // 获取更新后的分类
    const categories = await query(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    );

    res.json(successResponse(categories[0], '分类状态更新成功'));
  } catch (error) {
    console.error('更新分类状态错误:', error);
    res.status(500).json(errorResponse('更新分类状态失败'));
  }
});

// 删除分类（需要管理员权限）
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // 检查分类下是否有物品
    const items = await query(
      'SELECT id FROM items WHERE category_id = ? LIMIT 1',
      [id]
    );

    if (items.length > 0) {
      return res.status(400).json(errorResponse('该分类下存在物品，无法删除'));
    }

    await query('DELETE FROM categories WHERE id = ?', [id]);

    res.json(successResponse(null, '分类删除成功'));
  } catch (error) {
    console.error('删除分类错误:', error);
    res.status(500).json(errorResponse('删除分类失败'));
  }
});

module.exports = router;
