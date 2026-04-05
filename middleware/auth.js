const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { errorResponse } = require('../utils/response');

// 验证JWT令牌
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json(errorResponse('访问令牌缺失'));
    }

    // 验证令牌
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // 检查用户是否存在且活跃
    const users = await query(
      'SELECT id, username, phone, email, avatar_url, is_admin, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0) {
      return res.status(401).json(errorResponse('用户不存在'));
    }

    if (!users[0].is_active) {
      return res.status(403).json(errorResponse('用户账户已被禁用'));
    }

    // 将用户信息添加到请求对象
    req.user = users[0];
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json(errorResponse('无效的访问令牌'));
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json(errorResponse('访问令牌已过期'));
    }
    console.error('认证错误:', error);
    return res.status(500).json(errorResponse('服务器内部错误'));
  }
}

// 检查用户是否是管理员
function requireAdmin(req, res, next) {
  if (!req.user.is_admin) {
    return res.status(403).json(errorResponse('需要管理员权限'));
  }
  next();
}

// 生成JWT令牌
function generateToken(userId) {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = {
  authenticateToken,
  requireAdmin,
  generateToken
};
