const express = require('express');
const { query } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

const router = express.Router();

// 获取物品列表（公开，无需认证）
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      item_type, 
      category_id, 
      status,
      keyword,
      start_date,
      end_date,
      time_field = 'lost_found_time'  // 支持 lost_found_time 或 create_time
    } = req.query;

    const offset = (page - 1) * limit;

    // 构建查询条件
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (item_type) {
      whereClause += ' AND i.item_type = ?';
      params.push(item_type);
    }

    if (category_id) {
      whereClause += ' AND i.category_id = ?';
      params.push(category_id);
    }

    if (status) {
      whereClause += ' AND i.status = ?';
      params.push(status);
    }

    // 扩展关键字搜索：搜索标题、地点、描述
    if (keyword) {
      whereClause += ' AND (i.title LIKE ? OR i.location LIKE ? OR i.description LIKE ?)';
      const likeKeyword = `%${keyword}%`;
      params.push(likeKeyword, likeKeyword, likeKeyword);
    }

    // 时间范围筛选 - 强制使用 lost_found_time 进行筛选
    // 因为用户希望基于丢失/找到时间筛选，而不是发布时间
    const filterTimeField = 'lost_found_time'; // 强制使用丢失/找到时间
    
    // 处理时间范围筛选
    if (start_date && end_date) {
      // 同时有开始和结束日期
      const startDateTime = `${start_date} 00:00:00`;
      const endDateTime = `${end_date} 23:59:59`;
      whereClause += ` AND i.${filterTimeField} IS NOT NULL AND i.${filterTimeField} >= ? AND i.${filterTimeField} <= ?`;
      params.push(startDateTime, endDateTime);
    } else if (start_date) {
      // 只有开始日期
      const startDateTime = `${start_date} 00:00:00`;
      whereClause += ` AND i.${filterTimeField} IS NOT NULL AND i.${filterTimeField} >= ?`;
      params.push(startDateTime);
    } else if (end_date) {
      // 只有结束日期
      const endDateTime = `${end_date} 23:59:59`;
      whereClause += ` AND i.${filterTimeField} IS NOT NULL AND i.${filterTimeField} <= ?`;
      params.push(endDateTime);
    }

    // 调试：记录筛选参数 - 更详细的信息
    console.log('========== 物品筛选参数 ==========');
    console.log('接收到的参数:', {
      item_type,
      start_date,
      end_date,
      time_field: req.query.time_field,
      page,
      limit
    });
    console.log('强制使用的时间字段:', filterTimeField);
    console.log('构建的WHERE子句:', whereClause);
    console.log('参数数组:', params);
    
    // 特别检查时间参数
    if (start_date) {
      console.log('开始日期处理:', {
        original: start_date,
        converted: `${start_date} 00:00:00`,
        param_index: params.findIndex(p => p === `${start_date} 00:00:00`)
      });
    }
    
    if (end_date) {
      console.log('结束日期处理:', {
        original: end_date,
        converted: `${end_date} 23:59:59`,
        param_index: params.findIndex(p => p === `${end_date} 23:59:59`)
      });
    }

    // 构建完整的SQL查询语句用于调试
    const countSql = `SELECT COUNT(*) as total FROM items i ${whereClause}`;
    console.log('========== COUNT SQL ==========');
    console.log('SQL:', countSql);
    console.log('参数:', params);
    console.log('参数数量:', params.length);

    // 获取总数
    const countResult = await query(countSql, params);
    const total = countResult[0].total;

    // 构建数据查询SQL
    const dataSql = `SELECT 
        i.*,
        u.username as publisher_name,
        u.avatar_url as publisher_avatar,
        c.name as category_name,
        (SELECT image_url FROM images WHERE item_id = i.id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM items i
       LEFT JOIN users u ON i.user_id = u.id
       LEFT JOIN categories c ON i.category_id = c.id
       ${whereClause}
       ORDER BY i.create_time DESC
       LIMIT ? OFFSET ?`;
    
    const dataParams = [...params, parseInt(limit), offset];
    console.log('DATA SQL:', dataSql);
    console.log('DATA Params:', dataParams);

    // 获取数据
    const items = await query(dataSql, dataParams);

    // 调试：记录返回的数据 - 更详细的信息
    console.log('筛选结果:', {
      total,
      itemsCount: items.length,
      allItems: items.map(item => {
        // 安全地处理lost_found_time
        let lost_found_date = null;
        let is_in_range = false;
        
        if (item.lost_found_time) {
          // 确保lost_found_time是字符串
          const timeStr = String(item.lost_found_time);
          lost_found_date = timeStr.split(' ')[0];
          
          // 只有在有筛选条件时才计算是否在范围内
          if (start_date && end_date) {
            is_in_range = lost_found_date >= start_date && lost_found_date <= end_date;
          }
        }
        
        return {
          id: item.id,
          title: item.title,
          item_type: item.item_type,
          lost_found_time: item.lost_found_time,
          create_time: item.create_time,
          lost_found_date: lost_found_date,
          is_in_range: is_in_range
        };
      })
    });

    res.json(paginatedResponse(items, page, limit, total));
  } catch (error) {
    console.error('获取物品列表错误:', error);
    res.status(500).json(errorResponse('获取物品列表失败'));
  }
});

// 获取单个物品详情（公开，无需认证）
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const items = await query(
      `SELECT 
        i.*,
        u.username as publisher_name,
        u.phone as publisher_phone,
        u.avatar_url as publisher_avatar,
        c.name as category_name
       FROM items i
       LEFT JOIN users u ON i.user_id = u.id
       LEFT JOIN categories c ON i.category_id = c.id
       WHERE i.id = ?`,
      [id]
    );

    if (items.length === 0) {
      return res.status(404).json(errorResponse('物品不存在'));
    }

    // 获取物品图片
    const images = await query(
      'SELECT * FROM images WHERE item_id = ? ORDER BY sort_order, id',
      [id]
    );

    // 增加浏览次数
    await query(
      'UPDATE items SET view_count = view_count + 1 WHERE id = ?',
      [id]
    );

    const item = {
      ...items[0],
      images
    };

    res.json(successResponse(item));
  } catch (error) {
    console.error('获取物品详情错误:', error);
    res.status(500).json(errorResponse('获取物品详情失败'));
  }
});

// 创建物品（需要认证）
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      title,
      category_id,
      item_type,
      description,
      location,
      location_lat,
      location_lng,
      lost_found_time,
      contact_phone,
      is_urgent = false,
      images = []
    } = req.body;

    // 验证必填字段
    if (!title || !category_id || !item_type || !location || !lost_found_time || !contact_phone) {
      return res.status(400).json(errorResponse('请填写所有必填字段'));
    }

    // 验证物品类型
    if (!['lost', 'found'].includes(item_type)) {
      return res.status(400).json(errorResponse('无效的物品类型'));
    }

    // 调试：记录接收到的数据
    console.log('创建物品 - 接收到的数据:', {
      title,
      category_id,
      item_type,
      location,
      lost_found_time,
      contact_phone,
      received_time: lost_found_time,
      current_time: new Date().toISOString()
    });

    // 创建物品
    const result = await query(
      `INSERT INTO items (
        user_id, category_id, title, item_type, description, 
        location, location_lat, location_lng, lost_found_time, 
        contact_phone, is_urgent, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        req.user.id,
        category_id,
        title,
        item_type,
        description || null,
        location,
        location_lat || null,
        location_lng || null,
        lost_found_time,
        contact_phone,
        is_urgent
      ]
    );

    const itemId = result.insertId;

    // 保存图片
    if (images && images.length > 0) {
      for (let i = 0; i < Math.min(images.length, 3); i++) {
        await query(
          'INSERT INTO images (item_id, image_url, sort_order, is_primary) VALUES (?, ?, ?, ?)',
          [itemId, images[i], i, i === 0]
        );
      }
    }

    // 获取创建的物品详情
    const items = await query(
      `SELECT 
        i.*,
        u.username as publisher_name,
        u.avatar_url as publisher_avatar,
        c.name as category_name
       FROM items i
       LEFT JOIN users u ON i.user_id = u.id
       LEFT JOIN categories c ON i.category_id = c.id
       WHERE i.id = ?`,
      [itemId]
    );

    res.status(201).json(successResponse(items[0], '物品发布成功'));
  } catch (error) {
    console.error('创建物品错误:', error);
    res.status(500).json(errorResponse('发布物品失败'));
  }
});

// 更新物品（需要认证，且必须是物品所有者）
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    // 调试：记录接收到的请求数据
    console.log('========== 更新物品请求 ==========');
    console.log('物品ID:', id);
    console.log('请求体:', req.body);
    console.log('用户信息:', req.user);
    
    const {
      title,
      category_id,
      description,
      location,
      location_lat,
      location_lng,
      lost_found_time,
      contact_phone,
      status,
      is_urgent
    } = req.body;

    // 检查物品是否存在且用户是否有权限
    const items = await query(
      'SELECT user_id FROM items WHERE id = ?',
      [id]
    );

    if (items.length === 0) {
      return res.status(404).json(errorResponse('物品不存在'));
    }

    if (items[0].user_id !== req.user.id && !req.user.is_admin) {
      return res.status(403).json(errorResponse('无权修改此物品'));
    }

    // 构建更新字段
    const updates = [];
    const params = [];

    if (title !== undefined) {
      updates.push('title = ?');
      params.push(title);
    }

    if (category_id !== undefined) {
      updates.push('category_id = ?');
      params.push(category_id);
    }

    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }

    if (location !== undefined) {
      updates.push('location = ?');
      params.push(location);
    }

    if (location_lat !== undefined) {
      updates.push('location_lat = ?');
      params.push(location_lat);
    }

    if (location_lng !== undefined) {
      updates.push('location_lng = ?');
      params.push(location_lng);
    }

    if (lost_found_time !== undefined) {
      updates.push('lost_found_time = ?');
      params.push(lost_found_time);
    }

    if (contact_phone !== undefined) {
      updates.push('contact_phone = ?');
      params.push(contact_phone);
    }

    if (status !== undefined && status !== null && status !== '') {
      console.log('处理status字段:', { status, type: typeof status });
      
      // 验证状态值是否有效
      const validStatuses = ['pending', 'processing', 'completed', 'closed'];
      if (!validStatuses.includes(status)) {
        console.log('无效的状态值:', status);
        return res.status(400).json(errorResponse('无效的状态值'));
      }
      
      // 普通用户只能更新自己物品的状态
      // 管理员可以更新任何物品的状态
      if (items[0].user_id === req.user.id || req.user.is_admin) {
        updates.push('status = ?');
        params.push(status);
        console.log('已添加status更新字段');
      } else {
        console.log('无权更新此物品的状态');
        return res.status(403).json(errorResponse('无权更新此物品的状态'));
      }
    } else {
      console.log('status字段未提供或为空:', status);
    }

    if (is_urgent !== undefined) {
      updates.push('is_urgent = ?');
      params.push(is_urgent);
    }

    console.log('构建的更新字段:', updates);
    console.log('更新参数:', params);

    if (updates.length === 0) {
      console.log('错误：没有提供更新字段');
      return res.status(400).json(errorResponse('没有提供更新字段'));
    }

    params.push(id);

    await query(
      `UPDATE items SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    // 获取更新后的物品
    const updatedItems = await query(
      `SELECT 
        i.*,
        u.username as publisher_name,
        u.avatar_url as publisher_avatar,
        c.name as category_name
       FROM items i
       LEFT JOIN users u ON i.user_id = u.id
       LEFT JOIN categories c ON i.category_id = c.id
       WHERE i.id = ?`,
      [id]
    );

    console.log('更新成功，返回物品:', updatedItems[0]);
    res.json(successResponse(updatedItems[0], '物品更新成功'));
  } catch (error) {
    console.error('更新物品错误:', error);
    res.status(500).json(errorResponse('更新物品失败'));
  }
});

// 删除物品（需要认证，且必须是物品所有者或管理员）
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // 检查物品是否存在且用户是否有权限
    const items = await query(
      'SELECT user_id FROM items WHERE id = ?',
      [id]
    );

    if (items.length === 0) {
      return res.status(404).json(errorResponse('物品不存在'));
    }

    if (items[0].user_id !== req.user.id && !req.user.is_admin) {
      return res.status(403).json(errorResponse('无权删除此物品'));
    }

    // 删除物品（外键约束会自动删除相关图片和消息）
    await query('DELETE FROM items WHERE id = ?', [id]);

    res.json(successResponse(null, '物品删除成功'));
  } catch (error) {
    console.error('删除物品错误:', error);
    res.status(500).json(errorResponse('删除物品失败'));
  }
});

// 获取用户发布的物品
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10, item_type } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE i.user_id = ?';
    const params = [userId];

    if (item_type) {
      whereClause += ' AND i.item_type = ?';
      params.push(item_type);
    }

    // 获取总数
    const countResult = await query(
      `SELECT COUNT(*) as total FROM items i ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // 获取数据
    const items = await query(
      `SELECT 
        i.*,
        u.username as publisher_name,
        u.avatar_url as publisher_avatar,
        c.name as category_name,
        (SELECT image_url FROM images WHERE item_id = i.id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM items i
       LEFT JOIN users u ON i.user_id = u.id
       LEFT JOIN categories c ON i.category_id = c.id
       ${whereClause}
       ORDER BY i.create_time DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    res.json(paginatedResponse(items, page, limit, total));
  } catch (error) {
    console.error('获取用户物品错误:', error);
    res.status(500).json(errorResponse('获取用户物品失败'));
  }
});

module.exports = router;
