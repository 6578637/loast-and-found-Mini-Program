-- 失物招领小程序数据库初始化脚本
-- 创建时间: 2026-01-27
-- 作者: 系统管理员

-- 创建数据库
CREATE DATABASE IF NOT EXISTS lost_and_found DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lost_and_found;

-- 1. 用户表 (users)
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '用户ID',
    username VARCHAR(50) NOT NULL COMMENT '用户名',
    phone VARCHAR(20) NOT NULL UNIQUE COMMENT '手机号',
    email VARCHAR(100) COMMENT '邮箱',
    password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希',
    avatar_url VARCHAR(500) COMMENT '头像URL',
    is_admin BOOLEAN DEFAULT FALSE COMMENT '是否是管理员',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    register_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
    last_login DATETIME COMMENT '最后登录时间',
    update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    INDEX idx_phone (phone),
    INDEX idx_username (username),
    INDEX idx_register_time (register_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 2. 物品分类表 (categories)
CREATE TABLE IF NOT EXISTS categories (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '分类ID',
    name VARCHAR(50) NOT NULL UNIQUE COMMENT '分类名称',
    description VARCHAR(200) COMMENT '分类描述',
    sort_order INT DEFAULT 0 COMMENT '排序顺序',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否启用',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    INDEX idx_name (name),
    INDEX idx_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='物品分类表';

-- 3. 物品信息表 (items)
CREATE TABLE IF NOT EXISTS items (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '物品ID',
    user_id INT NOT NULL COMMENT '发布用户ID',
    category_id INT NOT NULL COMMENT '分类ID',
    title VARCHAR(100) NOT NULL COMMENT '物品标题',
    item_type ENUM('lost', 'found') NOT NULL COMMENT '物品类型: lost-失物招领, found-寻物启事',
    description TEXT COMMENT '物品描述',
    location VARCHAR(200) NOT NULL COMMENT '丢失/拾取地点',
    location_lat DECIMAL(10, 8) COMMENT '地点纬度(用于地图定位)',
    location_lng DECIMAL(11, 8) COMMENT '地点经度(用于地图定位)',
    lost_found_time DATETIME NOT NULL COMMENT '丢失/拾取时间',
    contact_phone VARCHAR(20) NOT NULL COMMENT '联系电话',
    status ENUM('pending', 'processing', 'completed', 'closed') DEFAULT 'pending' COMMENT '状态: pending-待处理, processing-处理中, completed-已完成, closed-已关闭',
    view_count INT DEFAULT 0 COMMENT '浏览次数',
    is_urgent BOOLEAN DEFAULT FALSE COMMENT '是否紧急',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
    INDEX idx_user_id (user_id),
    INDEX idx_category_id (category_id),
    INDEX idx_item_type (item_type),
    INDEX idx_status (status),
    INDEX idx_create_time (create_time),
    INDEX idx_location (location(50)),
    FULLTEXT INDEX idx_title_description (title, description) COMMENT '全文索引用于搜索'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='物品信息表';

-- 4. 图片表 (images)
CREATE TABLE IF NOT EXISTS images (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '图片ID',
    item_id INT NOT NULL COMMENT '物品ID',
    image_url VARCHAR(500) NOT NULL COMMENT '图片URL',
    sort_order INT DEFAULT 0 COMMENT '排序顺序',
    is_primary BOOLEAN DEFAULT FALSE COMMENT '是否为主图',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    INDEX idx_item_id (item_id),
    INDEX idx_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='物品图片表';

-- 5. 消息表 (messages)
CREATE TABLE IF NOT EXISTS messages (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '消息ID',
    sender_id INT NOT NULL COMMENT '发送者ID',
    receiver_id INT NOT NULL COMMENT '接收者ID',
    item_id INT COMMENT '关联物品ID',
    content TEXT NOT NULL COMMENT '消息内容',
    message_type ENUM('inquiry', 'reply', 'system') DEFAULT 'inquiry' COMMENT '消息类型: inquiry-咨询, reply-回复, system-系统',
    is_read BOOLEAN DEFAULT FALSE COMMENT '是否已读',
    status ENUM('pending', 'replied', 'resolved') DEFAULT 'pending' COMMENT '状态: pending-待回复, replied-已回复, resolved-已解决',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    read_time DATETIME COMMENT '阅读时间',
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL,
    INDEX idx_sender_id (sender_id),
    INDEX idx_receiver_id (receiver_id),
    INDEX idx_item_id (item_id),
    INDEX idx_is_read (is_read),
    INDEX idx_create_time (create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='消息表';

-- 6. 反馈表 (feedbacks)
CREATE TABLE IF NOT EXISTS feedbacks (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '反馈ID',
    user_id INT NOT NULL COMMENT '用户ID',
    feedback_type ENUM('suggestion', 'bug', 'complaint', 'other') DEFAULT 'suggestion' COMMENT '反馈类型: suggestion-建议, bug-故障, complaint-投诉, other-其他',
    title VARCHAR(100) NOT NULL COMMENT '反馈标题',
    content TEXT NOT NULL COMMENT '反馈内容',
    contact_info VARCHAR(100) COMMENT '联系方式',
    status ENUM('pending', 'processing', 'resolved', 'closed') DEFAULT 'pending' COMMENT '状态: pending-待处理, processing-处理中, resolved-已解决, closed-已关闭',
    admin_reply TEXT COMMENT '管理员回复',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_feedback_type (feedback_type),
    INDEX idx_status (status),
    INDEX idx_create_time (create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户反馈表';

-- 7. 积分表 (points) - 用于积分系统扩展
CREATE TABLE IF NOT EXISTS points (
    id INT PRIMARY KEY AUTO_INCREMENT COMMENT '积分记录ID',
    user_id INT NOT NULL COMMENT '用户ID',
    points INT NOT NULL COMMENT '积分变化值(正数为增加，负数为减少)',
    point_type ENUM('return_item', 'publish_item', 'system_grant', 'other') NOT NULL COMMENT '积分类型: return_item-归还物品, publish_item-发布信息, system_grant-系统发放, other-其他',
    description VARCHAR(200) NOT NULL COMMENT '积分描述',
    related_item_id INT COMMENT '关联物品ID',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (related_item_id) REFERENCES items(id) ON DELETE SET NULL,
    INDEX idx_user_id (user_id),
    INDEX idx_point_type (point_type),
    INDEX idx_create_time (create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户积分表';

-- 插入初始数据

-- 插入默认管理员用户 (密码: admin123)
INSERT INTO users (username, phone, email, password_hash, is_admin, avatar_url) VALUES
('系统管理员', '13800000000', 'admin@lostandfound.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', TRUE, '/images/admin-avatar.jpg');

-- 插入测试普通用户 (密码: user123)
INSERT INTO users (username, phone, email, password_hash, avatar_url) VALUES
('张三', '13800138001', 'zhangsan@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '/images/avatar1.jpg'),
('李四', '13800138002', 'lisi@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '/images/avatar2.jpg'),
('王五', '13800138003', 'wangwu@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '/images/avatar3.jpg');

-- 插入默认物品分类
INSERT INTO categories (name, description, sort_order) VALUES
('钱包', '钱包、卡包等', 1),
('手机', '手机、平板等电子设备', 2),
('钥匙', '钥匙、钥匙串等', 3),
('证件', '身份证、学生证、驾驶证等', 4),
('书包', '书包、背包、手提包等', 5),
('电子产品', '电脑、相机、耳机等', 6),
('书籍', '课本、笔记本、图书等', 7),
('其他', '其他未分类物品', 8);

-- 插入测试物品信息
INSERT INTO items (user_id, category_id, title, item_type, description, location, lost_found_time, contact_phone, status) VALUES
(2, 1, '黑色钱包', 'found', '在图书馆一楼捡到一个黑色钱包，内有身份证和银行卡', '图书馆一楼自习区', '2026-01-25 15:00:00', '13800138001', 'pending'),
(3, 2, '苹果手机', 'lost', '在操场丢失一部苹果手机，黑色外壳，有红色手机壳', '操场东侧篮球场', '2026-01-24 18:30:00', '13800138002', 'processing'),
(4, 4, '学生证', 'lost', '丢失学生证，姓名：王五，学号：20230001', '教学楼B栋302教室', '2026-01-23 10:15:00', '13800138003', 'pending');

-- 插入测试图片
INSERT INTO images (item_id, image_url, is_primary) VALUES
(1, '/images/sample1.jpg', TRUE),
(2, '/images/sample2.jpg', TRUE),
(3, '/images/sample3.jpg', TRUE);

-- 插入测试消息
INSERT INTO messages (sender_id, receiver_id, item_id, content, message_type, is_read, status) VALUES
(2, 1, 1, '您好，这个钱包是我的，请问在哪里可以领取？', 'inquiry', FALSE, 'pending'),
(3, 2, 2, '感谢您捡到我的耳机，已经确认是我的物品。', 'reply', TRUE, 'replied'),
(4, 3, 3, '有人看到我的学生证吗？里面有重要信息。', 'inquiry', TRUE, 'resolved');

-- 插入测试反馈
INSERT INTO feedbacks (user_id, feedback_type, title, content, status) VALUES
(2, 'suggestion', '建议增加地图功能', '希望能在发布时选择地图位置，这样更准确', 'pending'),
(3, 'bug', '图片上传有时失败', '上传图片时偶尔会失败，需要重新选择', 'processing');

-- 创建视图以便于查询

-- 物品详细信息视图
CREATE VIEW item_details AS
SELECT 
    i.*,
    u.username AS publisher_name,
    u.phone AS publisher_phone,
    u.avatar_url AS publisher_avatar,
    c.name AS category_name,
    (SELECT image_url FROM images WHERE item_id = i.id AND is_primary = TRUE LIMIT 1) AS primary_image
FROM items i
LEFT JOIN users u ON i.user_id = u.id
LEFT JOIN categories c ON i.category_id = c.id;

-- 用户消息统计视图
CREATE VIEW user_message_stats AS
SELECT 
    u.id AS user_id,
    u.username,
    COUNT(DISTINCT CASE WHEN m.is_read = FALSE AND m.receiver_id = u.id THEN m.id END) AS unread_count,
    COUNT(DISTINCT CASE WHEN m.sender_id = u.id THEN m.id END) AS sent_count,
    COUNT(DISTINCT CASE WHEN m.receiver_id = u.id THEN m.id END) AS received_count
FROM users u
LEFT JOIN messages m ON u.id = m.sender_id OR u.id = m.receiver_id
GROUP BY u.id, u.username;

-- 物品统计视图
CREATE VIEW item_stats AS
SELECT 
    DATE(create_time) AS date,
    item_type,
    COUNT(*) AS count,
    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count
FROM items
GROUP BY DATE(create_time), item_type;

-- 创建存储过程

-- 获取用户发布物品数量的存储过程
DELIMITER //
CREATE PROCEDURE GetUserItemCount(IN user_id INT)
BEGIN
    SELECT 
        u.username,
        COUNT(CASE WHEN i.item_type = 'lost' THEN 1 END) AS lost_count,
        COUNT(CASE WHEN i.item_type = 'found' THEN 1 END) AS found_count,
        COUNT(*) AS total_count
    FROM users u
    LEFT JOIN items i ON u.id = i.user_id
    WHERE u.id = user_id
    GROUP BY u.id, u.username;
END //
DELIMITER ;

-- 标记消息为已读的存储过程
DELIMITER //
CREATE PROCEDURE MarkMessageAsRead(IN message_id INT)
BEGIN
    UPDATE messages 
    SET is_read = TRUE, read_time = NOW() 
    WHERE id = message_id AND is_read = FALSE;
END //
DELIMITER ;

-- 创建触发器

-- 自动更新物品浏览次数的触发器
DELIMITER //
CREATE TRIGGER UpdateItemViewCount
AFTER UPDATE ON items
FOR EACH ROW
BEGIN
    IF NEW.view_count <> OLD.view_count THEN
        INSERT INTO item_view_log (item_id, view_count, update_time)
        VALUES (NEW.id, NEW.view_count, NOW());
    END IF;
END //
DELIMITER ;

-- 创建物品浏览日志表（用于触发器）
CREATE TABLE IF NOT EXISTS item_view_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    item_id INT NOT NULL,
    view_count INT NOT NULL,
    update_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    INDEX idx_item_id (item_id),
    INDEX idx_update_time (update_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='物品浏览日志表';

-- 输出完成信息
SELECT '数据库初始化完成!' AS message;
SELECT COUNT(*) AS user_count FROM users;
SELECT COUNT(*) AS category_count FROM categories;
SELECT COUNT(*) AS item_count FROM items;
SELECT COUNT(*) AS message_count FROM messages;
