// pages/message/message.js
const app = getApp();

Page({
  data: {
    // 消息类型：'received'表示收到的消息，'sent'表示发送的消息，'all'表示全部
    messageType: 'received',
    
    // 未读消息数量
    unreadCount: 0,
    
    // 消息列表
    messages: [],
    
    // 加载状态
    loading: true,
    loadError: false,
    
    // 当前选中的消息
    selectedMessage: null,
    
    // 回复内容
    replyContent: '',
    
    // 发送消息相关
    sendToUserId: null,
    sendToUserName: '',
    sendContent: '',
    showSendModal: false
  },

  onLoad: function () {
    // 页面加载时，获取最新消息
    this.getMessages();
    
    // 获取未读消息数量
    this.getUnreadCount();
  },

  onShow: function () {
    // 页面显示时，刷新消息
    if (this.data.loaded) {
      this.getMessages();
    }
  },

  // 切换消息类型
  switchMessageType: function (e) {
    const type = e.currentTarget.dataset.type;
    this.setData({
      messageType: type,
      selectedMessage: null // 清空选中的消息
    }, () => {
      // 重新获取对应类型的消息
      this.getMessages();
    });
  },

  // 获取消息
  getMessages: function () {
    const that = this;
    
    // 检查登录状态
    if (!app.checkLogin()) {
      return;
    }
    
    this.setData({
      loading: true,
      loadError: false
    });

    // 根据消息类型调用不同的API
    const type = this.data.messageType;
    
    app.request({
      url: `/messages?type=${type}&limit=20&page=1`,
      method: 'GET',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      const messages = res.data.map(msg => {
        let createTime = '未知时间';
        if (msg.create_time) {
          try {
            const parts = msg.create_time.split(' ');
            if (parts.length >= 2) {
              const timePart = parts[1];
              createTime = parts[0] + ' ' + (timePart.length >= 5 ? timePart.substring(0, 5) : timePart);
            } else {
              createTime = msg.create_time;
            }
          } catch (e) {
            createTime = msg.create_time;
          }
        }
        
        return {
          id: msg.id,
          sender_id: msg.sender_id,
          sender_name: msg.sender_name || '未知用户',
          sender_avatar: msg.sender_avatar || '/images/user-avatar.jpg',
          receiver_id: msg.receiver_id,
          receiver_name: msg.receiver_name || '未知用户',
          receiver_avatar: msg.receiver_avatar || '/images/user-avatar.jpg',
          item_id: msg.item_id,
          item_title: msg.item_title || '无关联物品',
          content: msg.content,
          message_type: msg.message_type,
          status: msg.status,
          is_read: msg.is_read,
          create_time: createTime,
          read_time: msg.read_time
        };
      });
      
      that.setData({
        messages: messages,
        loading: false,
        loaded: true
      });
    })
    .catch(err => {
      console.error('获取消息失败:', err);
      that.setData({
        loading: false,
        loadError: true
      });
    });
  },

  // 获取未读消息数量
  getUnreadCount: function() {
    const that = this;
    
    // 检查登录状态
    if (!app.checkLogin()) {
      return;
    }
    
    app.request({
      url: '/messages/unread-count',
      method: 'GET',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      that.setData({
        unreadCount: res.data.count || 0
      });
    })
    .catch(err => {
      console.error('获取未读消息数量失败:', err);
    });
  },

  // 选择消息
  selectMessage: function (e) {
    const id = e.currentTarget.dataset.id;
    const message = this.data.messages.find(msg => msg.id === id);
    
    if (!message) {
      return;
    }
    
    this.setData({
      selectedMessage: message,
      replyContent: ''
    });
    
    // 如果是收到的消息且未读，标记为已读
    if (this.data.messageType === 'received' && !message.is_read) {
      this.markAsRead(id);
    }
  },

  // 标记消息为已读
  markAsRead: function(messageId) {
    const that = this;
    
    app.request({
      url: `/messages/${messageId}/read`,
      method: 'PUT',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      // 更新本地消息状态
      const index = that.data.messages.findIndex(msg => msg.id === messageId);
      if (index !== -1) {
        const key = `messages[${index}].is_read`;
        that.setData({
          [key]: true
        });
        
        // 更新未读消息数量
        that.getUnreadCount();
      }
    })
    .catch(err => {
      console.error('标记消息已读失败:', err);
    });
  },

  // 输入回复内容
  onReplyInput: function (e) {
    this.setData({
      replyContent: e.detail.value
    });
  },

  // 发送回复
  sendReply: function () {
    const content = this.data.replyContent.trim();
    
    if (!content) {
      wx.showToast({
        title: '请输入回复内容',
        icon: 'none'
      });
      return;
    }
    
    if (!this.data.selectedMessage) {
      wx.showToast({
        title: '请选择要回复的消息',
        icon: 'none'
      });
      return;
    }
    
    // 显示发送中
    wx.showLoading({
      title: '发送中...',
    });
    
    // 准备消息数据
    const messageData = {
      receiver_id: this.data.selectedMessage.sender_id,
      content: content,
      message_type: 'reply'
    };
    
    // 如果有物品ID，关联物品
    if (this.data.selectedMessage.item_id) {
      messageData.item_id = this.data.selectedMessage.item_id;
    }
    
    // 调用API发送消息
    app.request({
      url: '/messages',
      method: 'POST',
      data: messageData,
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      wx.hideLoading();
      
      // 发送成功
      wx.showToast({
        title: '回复成功',
        icon: 'success',
        duration: 2000
      });
      
      // 清空回复内容
      this.setData({
        replyContent: ''
      });
      
      // 刷新消息列表
      setTimeout(() => {
        this.getMessages();
      }, 1000);
    })
    .catch(err => {
      wx.hideLoading();
      
      wx.showToast({
        title: err.message || '回复失败',
        icon: 'none',
        duration: 2000
      });
    });
  },

  // 发送新消息相关函数
  // 打开发送消息模态框
  openSendModal: function(e) {
    const userId = e.currentTarget.dataset.userid;
    const userName = e.currentTarget.dataset.username;
    
    this.setData({
      sendToUserId: userId,
      sendToUserName: userName,
      sendContent: '',
      showSendModal: true
    });
  },

  // 关闭发送消息模态框
  closeSendModal: function() {
    this.setData({
      showSendModal: false,
      sendToUserId: null,
      sendToUserName: '',
      sendContent: ''
    });
  },

  // 输入发送内容
  onSendContentInput: function(e) {
    this.setData({
      sendContent: e.detail.value
    });
  },

  // 发送消息
  sendMessage: function() {
    const content = this.data.sendContent.trim();
    
    if (!content) {
      wx.showToast({
        title: '请输入消息内容',
        icon: 'none'
      });
      return;
    }
    
    if (!this.data.sendToUserId) {
      wx.showToast({
        title: '请选择接收者',
        icon: 'none'
      });
      return;
    }
    
    // 显示发送中
    wx.showLoading({
      title: '发送中...',
    });
    
    // 准备消息数据
    const messageData = {
      receiver_id: this.data.sendToUserId,
      content: content,
      message_type: 'inquiry'
    };
    
    // 调用API发送消息
    app.request({
      url: '/messages',
      method: 'POST',
      data: messageData,
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      wx.hideLoading();
      
      // 发送成功
      wx.showToast({
        title: '消息发送成功',
        icon: 'success',
        duration: 2000
      });
      
      // 关闭模态框
      this.closeSendModal();
      
      // 刷新消息列表
      setTimeout(() => {
        this.getMessages();
      }, 1000);
    })
    .catch(err => {
      wx.hideLoading();
      
      wx.showToast({
        title: err.message || '消息发送失败',
        icon: 'none',
        duration: 2000
      });
    });
  },

  // 删除消息
  deleteMessage: function (e) {
    const id = e.currentTarget.dataset.id;
    const that = this;
    
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条消息吗？',
      success: function (res) {
        if (res.confirm) {
          // 这里可以调用API删除消息
          // 暂时只从前端移除
          const messages = that.data.messages.filter(msg => msg.id !== id);
          that.setData({
            messages: messages,
            selectedMessage: null
          });
          
          wx.showToast({
            title: '删除成功',
            icon: 'success'
          });
        }
      }
    });
  },

  // 下拉刷新
  onPullDownRefresh: function () {
    console.log('下拉刷新消息');
    // 重新获取消息
    this.getMessages();
    this.getUnreadCount();
    
    // 停止下拉刷新
    setTimeout(() => {
      wx.stopPullDownRefresh();
      wx.showToast({
        title: '刷新成功',
        icon: 'success',
        duration: 1000
      });
    }, 1000);
  },

  // 重试加载
  retryLoad: function() {
    this.getMessages();
  }
});
