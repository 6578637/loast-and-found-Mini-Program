const express = require('express');
const { query } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/response');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// 所有路由都需要管理员权限
router.use(requireAdmin);

// 获取系统设置
router.get('/', async (req, res) => {
  try {
    // 由于系统设置表可能不存在，我们返回默认设置
    const defaultSettings = {
      general: [
        {
          key: 'system_name',
          value: '失物招领系统',
          description: '系统名称',
          isPublic: true,
          updatedAt: new Date().toISOString()
        },
        {
          key: 'system_version',
          value: '2.0.0',
          description: '系统版本',
          isPublic: true,
          updatedAt: new Date().toISOString()
        },
        {
          key: 'maintenance_mode',
          value: 'false',
          description: '维护模式',
          isPublic: false,
          updatedAt: new Date().toISOString()
        }
      ],
      security: [
        {
          key: 'password_policy',
          value: '中等强度',
          description: '密码策略',
          isPublic: false,
          updatedAt: new Date().toISOString()
        },
        {
          key: 'login_attempts',
          value: '5次/小时',
          description: '登录尝试限制',
          isPublic: false,
          updatedAt: new Date().toISOString()
        }
      ]
    };

    // 获取系统信息
    const systemInfo = [
      {
        type: 'database',
        name: 'MySQL',
        version: '8.0+',
        current_time: new Date().toISOString(),
        comment: '模拟数据库信息'
      },
      {
        type: 'server',
        name: 'Node.js',
        version: process.version,
        current_time: new Date().toISOString(),
        comment: 'Express.js'
      }
    ];

    // 获取系统统计
    let stats = {
      total_users: 0,
      admin_users: 0,
      total_items: 0,
      completed_items: 0,
      total_categories: 0,
      total_messages: 0,
      total_feedbacks: 0
    };

    try {
      // 尝试获取实际统计
      const users = await query('SELECT COUNT(*) as count, SUM(is_admin = TRUE) as admin_count FROM users');
      const items = await query('SELECT COUNT(*) as count, SUM(status = "completed") as completed_count FROM items');
      const categories = await query('SELECT COUNT(*) as count FROM categories');
      const messages = await query('SELECT COUNT(*) as count FROM messages');
      const feedbacks = await query('SELECT COUNT(*) as count FROM feedbacks');

      if (users && users.length > 0) {
        stats.total_users = users[0].count || 0;
        stats.admin_users = users[0].admin_count || 0;
      }
      if (items && items.length > 0) {
        stats.total_items = items[0].count || 0;
        stats.completed_items = items[0].completed_count || 0;
      }
      if (categories && categories.length > 0) {
        stats.total_categories = categories[0].count || 0;
      }
      if (messages && messages.length > 0) {
        stats.total_messages = messages[0].count || 0;
      }
      if (feedbacks && feedbacks.length > 0) {
        stats.total_feedbacks = feedbacks[0].count || 0;
      }
    } catch (dbError) {
      console.log('使用默认统计信息');
    }

    res.json(successResponse({
      settings: defaultSettings,
      systemInfo,
      stats,
      serverTime: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      apiVersion: '2.0.0'
    }));
  } catch (error) {
    console.error('获取系统设置错误:', error);
    res.status(500).json(errorResponse('获取系统设置失败'));
  }
});

// 更新系统设置
router.put('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;

    if (value === undefined) {
      return res.status(400).json(errorResponse('请提供设置值'));
    }

    // 由于系统设置表可能不存在，我们只返回成功消息
    console.log(`模拟更新设置: ${key} = ${value}`);
    
    res.json(successResponse(null, '设置更新成功（演示模式）'));
  } catch (error) {
    console.error('更新系统设置错误:', error);
    res.status(500).json(errorResponse('更新设置失败'));
  }
});

// 批量更新系统设置
router.put('/batch', async (req, res) => {
  try {
    const { settings } = req.body;

    if (!settings || !Array.isArray(settings)) {
      return res.status(400).json(errorResponse('请提供设置数组'));
    }

    console.log(`模拟批量更新设置:`, settings);
    
    res.json(successResponse({
      updatedCount: settings.length,
      changeCount: settings.length
    }, '批量更新成功（演示模式）'));
  } catch (error) {
    console.error('批量更新系统设置错误:', error);
    res.status(500).json(errorResponse('批量更新失败'));
  }
});

// 获取设置变更历史
router.get('/:key/history', async (req, res) => {
  try {
    const { key } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // 模拟变更历史
    const history = [
      {
        id: 1,
        setting_key: key,
        old_value: '旧值',
        new_value: '新值',
        changed_at: new Date().toISOString(),
        changed_by_name: '管理员',
        changed_by_id: req.userId
      }
    ];

    res.json(successResponse({
      history,
      pagination: {
        total: 1,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    }));
  } catch (error) {
    console.error('获取设置变更历史错误:', error);
    res.status(500).json(errorResponse('获取变更历史失败'));
  }
});

// 系统维护操作
router.post('/maintenance', async (req, res) => {
  try {
    const { action, options = {} } = req.body;

    if (!action) {
      return res.status(400).json(errorResponse('请指定维护操作'));
    }

    let result;
    const timestamp = new Date().toISOString();

    switch (action) {
      case 'clear_cache':
        // 模拟清除缓存
        result = { cleared: true, cacheType: 'all', timestamp };
        break;

      case 'backup_database':
        // 模拟数据库备份
        result = { 
          backupId: `backup_${Date.now()}`,
          size: '模拟大小',
          timestamp,
          status: 'completed'
        };
        break;

      case 'optimize_tables':
        // 模拟表优化
        result = {
          optimizedTables: 10,
          timestamp,
          status: 'completed'
        };
        break;

      case 'system_health':
        // 系统健康检查
        result = {
          checks: [
            { database: 'healthy' },
            { server: 'healthy', uptime: process.uptime() },
            { memory: process.memoryUsage() }
          ],
          timestamp,
          overall: 'healthy'
        };
        break;

      default:
        return res.status(400).json(errorResponse('不支持的操作类型'));
    }

    console.log(`模拟维护操作: ${action}`, result);
    
    res.json(successResponse(result, '维护操作执行成功（演示模式）'));
  } catch (error) {
    console.error('系统维护操作错误:', error);
    res.status(500).json(errorResponse('维护操作失败'));
  }
});

// 获取系统日志
router.get('/logs', async (req, res) => {
  try {
    const { 
      type = 'all',
      level,
      startDate,
      endDate,
      limit = 100,
      offset = 0 
    } = req.query;

    let queryStr = `
      SELECT 
        id,
        log_type,
        log_level,
        message,
        details,
        created_at,
        user_id,
        ip_address
      FROM system_logs
      WHERE 1=1
    `;
    const params = [];

    if (type !== 'all') {
      queryStr += ' AND log_type = ?';
      params.push(type);
    }

    if (level) {
      queryStr += ' AND log_level = ?';
      params.push(level);
    }

    if (startDate) {
      queryStr += ' AND created_at >= ?';
      params.push(startDate);
    }

    if (endDate) {
      queryStr += ' AND created_at <= ?';
      params.push(endDate);
    }

    queryStr += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const logs = await query(queryStr, params);

    // 获取总记录数
    let countQuery = 'SELECT COUNT(*) as total FROM system_logs WHERE 1=1';
    const countParams = [];

    if (type !== 'all') {
      countQuery += ' AND log_type = ?';
      countParams.push(type);
    }

    if (level) {
      countQuery += ' AND log_level = ?';
      countParams.push(level);
    }

    if (startDate) {
      countQuery += ' AND created_at >= ?';
      countParams.push(startDate);
    }

    if (endDate) {
      countQuery += ' AND created_at <= ?';
      countParams.push(endDate);
    }

    const totalResult = await query(countQuery, countParams);

    res.json(successResponse({
      logs,
      pagination: {
        total: totalResult[0]?.total || 0,
        limit: parseInt(limit),
        offset: parseInt(offset),
        type,
        level,
        startDate,
        endDate
      }
    }));
  } catch (error) {
    console.error('获取系统日志错误:', error);
    res.status(500).json(errorResponse('获取系统日志失败'));
  }
});

// 导出系统数据
router.get('/export/:type', async (req, res) => {
  try {
    const { type } = req.params;
    const { format = 'json' } = req.query;

    let data;
    let filename;

    switch (type) {
      case 'users':
        data = await query(`
          SELECT 
            id, username, phone, email, avatar_url, 
            is_admin, is_active, register_time, last_login
          FROM users
          ORDER BY register_time DESC
        `);
        filename = `users_export_${Date.now()}.${format}`;
        break;

      case 'items':
        data = await query(`
          SELECT 
            i.*,
            u.username as publisher_name,
            c.name as category_name
          FROM items i
          LEFT JOIN users u ON i.publisher_id = u.id
          LEFT JOIN categories c ON i.category_id = c.id
          ORDER BY i.create_time DESC
        `);
        filename = `items_export_${Date.now()}.${format}`;
        break;

      case 'statistics':
        const userStats = await query(`
          SELECT 
            DATE(register_time) as date,
            COUNT(*) as registrations,
            COUNT(CASE WHEN is_admin = TRUE THEN 1 END) as admin_registrations
          FROM users
          WHERE register_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)
          GROUP BY DATE(register_time)
          ORDER BY date
        `);

        const itemStats = await query(`
          SELECT 
            DATE(create_time) as date,
            COUNT(*) as items_published,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_items
          FROM items
          WHERE create_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)
          GROUP BY DATE(create_time)
          ORDER BY date
        `);

        data = {
          userStats,
          itemStats,
          exportDate: new Date().toISOString(),
          period: '30_days'
        };
        filename = `statistics_export_${Date.now()}.${format}`;
        break;

      default:
        return res.status(400).json(errorResponse('不支持的导出类型'));
    }

    // 根据格式返回数据
    if (format === 'csv') {
      // 这里可以添加CSV转换逻辑
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      // 简化处理，实际应该转换为CSV格式
      res.send(JSON.stringify(data, null, 2));
    } else {
      res.json(successResponse({
        data,
        filename,
        format,
        exportedAt: new Date().toISOString(),
        recordCount: Array.isArray(data) ? data.length : 'N/A'
      }));
    }
  } catch (error) {
    console.error('导出系统数据错误:', error);
    res.status(500).json(errorResponse('导出数据失败'));
  }
});

module.exports = router;
