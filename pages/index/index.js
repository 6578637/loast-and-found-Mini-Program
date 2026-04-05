// pages/index/index.js
const app = getApp();

Page({
  data: {
    // 用户选择的模块：'lost'表示失物招领，'found'表示寻物启事
    activeModule: 'lost',
    
    // 当前用户ID
    currentUserId: null,
    
    // 是否为超级管理员
    isAdmin: false,
    
    // 用户信息
    userInfo: null,
    
    // 本地存储的头像路径
    localAvatar: '',
    
    // 最新失物信息
    lostItems: [],
    
    // 最新寻物启事
    foundItems: [],
    
    // 加载状态
    loading: true,
    loadError: false,
    errorMessage: '',
    
    // 物品详情相关
    selectedItem: null,
    showItemDetail: false,
    itemImages: [], // 物品的所有图片
    
    // 发送消息相关
    messageContent: '',
    sendingMessage: false,
    
    // 删除相关
    deletingItem: false,
    
    // 筛选相关
    startDate: '',
    endDate: '',
    keyword: '', // 关键词筛选
    currentDate: '',
    isSearching: false,
    isFiltered: false,
    
    // 位置筛选相关
    showLocationFilterMap: false, // 是否显示位置筛选地图
    locationFilterCenter: {
      longitude: 116.397428, // 北京默认经度
      latitude: 39.90923     // 北京默认纬度
    },
    locationFilterMarkers: [],
    selectedLocationFilter: null, // 用户选择的位置
    locationFilterDistance: 1, // 默认距离 1km
    distanceOptions: [1, 5, 10, 50, 100], // 距离选项（km）
    hasLocationFilter: false, // 是否有位置筛选条件
    
    // 地图相关（物品详情）
    showMap: false,
    mapCenter: {
      longitude: 116.397428, // 北京默认经度
      latitude: 39.90923     // 北京默认纬度
    },
    markers: [],
    isGettingLocation: false,
    hasLocation: false
  },

  onLoad: function () {
    // 获取当前用户ID
    this.getCurrentUserId();
    
    // 获取管理员状态
    this.getAdminStatus();
    
    // 获取用户信息
    this.getUserInfo();
    
    // 检查本地存储的头像
    this.checkLocalAvatar();
    
    // 设置当前日期
    const now = new Date();
    const currentDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    this.setData({
      currentDate: currentDate
    });
    
    // 页面加载时，获取最新数据
    this.getLatestItems();
    
    // 尝试获取当前位置用于地图初始化
    this.getCurrentLocationForFilter();
  },
  
  onShow: function () {
    // 页面显示时，刷新数据
    if (this.data.loaded) {
      this.getLatestItems();
    }
    
    // 检查本地存储的头像
    this.checkLocalAvatar();
  },

  onShow: function () {
    // 页面显示时，刷新数据
    if (this.data.loaded) {
      this.getLatestItems();
    }
  },

  // 切换模块
  switchModule: function (e) {
    const module = e.currentTarget.dataset.module;
    this.setData({
      activeModule: module
    });
  },

  // 获取最新物品信息
  getLatestItems: function () {
    const that = this;
    
    this.setData({
      loading: true,
      loadError: false
    });

    // 获取失物招领数据
    app.request({
      url: '/items?item_type=found&limit=10&page=1',
      method: 'GET',
      needAuth: false,
      showLoading: false
    }).then(res => {
      // 处理数据，添加是否是自己发布的标记
      const lostItems = res.data.map(item => ({
        id: item.id,
        title: item.title,
        category: item.category_name || '未分类',
        location: item.location,
        time: item.lost_found_time ? item.lost_found_time.split(' ')[0] : '未知时间',
        description: item.description || '暂无描述',
        // 优先使用用户上传的第一张图片，如果没有则使用静态图片
        image: item.primary_image ? item.primary_image : '/images/sample1.jpg',
        status: this.getStatusText(item.status),
        publisher: item.publisher_name || '匿名用户',
        // 判断是否是自己发布的
        isMine: this.data.currentUserId ? item.user_id === this.data.currentUserId : false,
        user_id: item.user_id
      }));
      
      // 将自己发布的物品置顶
      const sortedLostItems = this.sortItemsWithMineFirst(lostItems);
      
      that.setData({
        lostItems: sortedLostItems
      });
    }).catch(err => {
      console.error('获取失物招领数据失败:', err);
    });

    // 获取寻物启事数据
    app.request({
      url: '/items?item_type=lost&limit=10&page=1',
      method: 'GET',
      needAuth: false,
      showLoading: false
    }).then(res => {
      // 处理数据，添加是否是自己发布的标记
      const foundItems = res.data.map(item => ({
        id: item.id,
        title: item.title,
        category: item.category_name || '未分类',
        location: item.location,
        time: item.lost_found_time ? item.lost_found_time.split(' ')[0] : '未知时间',
        description: item.description || '暂无描述',
        // 优先使用用户上传的第一张图片，如果没有则使用静态图片
        image: item.primary_image ? item.primary_image : '/images/sample2.jpg',
        status: this.getStatusText(item.status),
        publisher: item.publisher_name || '匿名用户',
        // 判断是否是自己发布的
        isMine: this.data.currentUserId ? item.user_id === this.data.currentUserId : false,
        user_id: item.user_id
      }));
      
      // 将自己发布的物品置顶
      const sortedFoundItems = this.sortItemsWithMineFirst(foundItems);
      
      that.setData({
        foundItems: sortedFoundItems,
        loading: false,
        loaded: true
      });
    }).catch(err => {
      console.error('获取寻物启事数据失败:', err);
      that.setData({
        loading: false,
        loadError: true,
        errorMessage: '数据加载失败，请检查网络连接'
      });
    });
  },

  // 获取状态文本
  getStatusText: function(status) {
    const statusMap = {
      'pending': '待处理',
      'processing': '处理中',
      'completed': '已完成',
      'closed': '已关闭'
    };
    return statusMap[status] || '未知状态';
  },

  // 查看物品详情
  viewItemDetail: function (e) {
    const id = e.currentTarget.dataset.id;
    const items = this.data.activeModule === 'lost' ? this.data.lostItems : this.data.foundItems;
    const item = items.find(item => item.id === id);
    
    if (item) {
      this.setData({
        selectedItem: item,
        showItemDetail: true,
        itemImages: [], // 清空之前的图片
        messageContent: '',
        showMap: false,
        isGettingLocation: true,
        hasLocation: false,
        markers: []
      });
      
      // 获取物品详细信息，包括经纬度和所有图片
      this.getItemDetail(id);
    }
  },

  // 关闭物品详情
  closeItemDetail: function () {
    this.setData({
      showItemDetail: false,
      selectedItem: null,
      messageContent: ''
    });
  },

  // 阻止事件冒泡
  stopPropagation: function (e) {
    // 空函数，仅用于阻止事件冒泡
  },

  // 输入消息内容
  onMessageInput: function (e) {
    this.setData({
      messageContent: e.detail.value
    });
  },

  // 发送消息给发布者
  sendMessageToPublisher: function () {
    const that = this;
    const content = this.data.messageContent.trim();
    
    if (!content) {
      wx.showToast({
        title: '请输入消息内容',
        icon: 'none'
      });
      return;
    }
    
    if (!this.data.selectedItem) {
      wx.showToast({
        title: '请选择要联系的物品',
        icon: 'none'
      });
      return;
    }
    
    // 检查登录状态
    if (!app.checkLogin()) {
      return;
    }
    
    this.setData({
      sendingMessage: true
    });
    
    // 显示发送中
    wx.showLoading({
      title: '发送中...',
    });
    
    // 首先需要获取物品的发布者ID
    app.request({
      url: `/items/${this.data.selectedItem.id}`,
      method: 'GET',
      needAuth: false,
      showLoading: false
    })
    .then(itemRes => {
      // API返回的是 user_id，不是 publisher_id
      const publisherId = itemRes.data.user_id;
      
      if (!publisherId) {
        throw new Error('无法获取发布者信息');
      }
      
      // 准备消息数据
      const messageData = {
        receiver_id: publisherId,
        content: content,
        message_type: 'inquiry',
        item_id: this.data.selectedItem.id
      };
      
      // 调用API发送消息
      return app.request({
        url: '/messages',
        method: 'POST',
        data: messageData,
        needAuth: true,
        showLoading: false
      });
    })
    .then(res => {
      wx.hideLoading();
      
      // 发送成功
      wx.showToast({
        title: '消息发送成功',
        icon: 'success',
        duration: 2000
      });
      
      // 关闭详情模态框
      this.closeItemDetail();
      
      this.setData({
        sendingMessage: false
      });
    })
    .catch(err => {
      wx.hideLoading();
      
      wx.showToast({
        title: err.message || '消息发送失败',
        icon: 'none',
        duration: 2000
      });
      
      this.setData({
        sendingMessage: false
      });
    });
  },

  // 跳转到发布页面
  navigateToPublish: function () {
    // 检查登录状态
    if (!app.checkLogin()) {
      return;
    }
    
    wx.switchTab({
      url: '/pages/publish/publish'
    });
  },

  // 下拉刷新
  onPullDownRefresh: function () {
    console.log('下拉刷新');
    // 重新获取数据
    this.getLatestItems();
    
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
    this.getLatestItems();
  },

  // 分享功能
  onShareAppMessage: function () {
    return {
      title: '失物招领小程序',
      path: '/pages/index/index',
      imageUrl: '/images/share-cover.jpg'
    };
  },

  // 获取当前用户ID
  getCurrentUserId: function() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    if (userInfo && userInfo.id) {
      this.setData({
        currentUserId: userInfo.id
      });
    } else {
      // 尝试从本地存储获取
      const token = wx.getStorageSync('token');
      if (token) {
        // 这里可以解析token获取用户ID，但为了简化，我们假设用户已登录
        // 在实际应用中，应该从token中解析用户ID
        this.setData({
          currentUserId: 1 // 默认用户ID，实际应该从token解析
        });
      }
    }
  },
  
  // 获取用户信息
  getUserInfo: function() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    if (userInfo) {
      this.setData({
        userInfo: userInfo
      });
    }
  },
  
  // 检查本地存储的头像
  checkLocalAvatar: function() {
    const localAvatar = wx.getStorageSync('userLocalAvatar');
    if (localAvatar) {
      this.setData({
        localAvatar: localAvatar
      });
    } else {
      // 如果没有本地头像，确保localAvatar为空
      this.setData({
        localAvatar: ''
      });
    }
  },

  // 获取管理员状态
  getAdminStatus: function() {
    const app = getApp();
    const isAdmin = app.globalData.isAdmin || false;
    this.setData({
      isAdmin: isAdmin
    });
  },

  // 将自己发布的物品置顶
  sortItemsWithMineFirst: function(items) {
    if (!items || items.length === 0) {
      return items;
    }
    
    // 分离自己发布的和其他人的
    const myItems = items.filter(item => item.isMine);
    const otherItems = items.filter(item => !item.isMine);
    
    // 合并数组，自己发布的在前
    return [...myItems, ...otherItems];
  },

  // 删除物品
  deleteItem: function(e) {
    const that = this;
    const itemId = e.currentTarget.dataset.id;
    
    if (!itemId) {
      wx.showToast({
        title: '物品ID无效',
        icon: 'none'
      });
      return;
    }
    
    // 检查登录状态
    if (!app.checkLogin()) {
      return;
    }
    
    // 获取当前物品信息，用于显示提示
    const activeModule = this.data.activeModule;
    const items = activeModule === 'lost' ? this.data.lostItems : this.data.foundItems;
    const item = items.find(item => item.id === itemId);
    
    if (!item) {
      wx.showToast({
        title: '物品不存在',
        icon: 'none'
      });
      return;
    }
    
    // 检查用户是否为超级管理员
    const isAdmin = app.globalData.isAdmin || false;
    const isMine = item.isMine || false;
    
    let confirmContent = '';
    if (isAdmin) {
      // 管理员删除任何公告
      confirmContent = `您将以管理员身份删除"${item.title}"。删除后，系统将自动通知发布者重新编辑。确定要删除吗？`;
    } else if (isMine) {
      // 普通用户删除自己的公告
      confirmContent = '确定要删除这个物品吗？删除后无法恢复。';
    } else {
      // 普通用户尝试删除他人的公告
      wx.showToast({
        title: '只能删除自己发布的物品',
        icon: 'none'
      });
      return;
    }
    
    // 显示确认对话框
    wx.showModal({
      title: '确认删除',
      content: confirmContent,
      confirmText: '删除',
      confirmColor: '#ff4444',
      cancelText: '取消',
      success: function(res) {
        if (res.confirm) {
          // 用户确认删除
          that.performDeleteItem(itemId, item.user_id, isAdmin);
        }
      }
    });
  },

  // 执行删除操作
  performDeleteItem: function(itemId, publisherId = null, isAdmin = false) {
    const that = this;
    
    this.setData({
      deletingItem: true
    });
    
    // 显示加载中
    wx.showLoading({
      title: '删除中...',
    });
    
    // 如果是管理员删除，先发送通知消息，然后再删除物品
    if (isAdmin && publisherId) {
      // 先发送通知消息
      that.sendAdminDeleteNotification(publisherId, itemId)
        .then((messageRes) => {
          console.log('消息发送成功:', messageRes);
          // 消息发送成功，再删除物品
          return that.deleteItemRequest(itemId);
        })
        .then(deleteRes => {
          console.log('物品删除成功:', deleteRes);
          
          // 删除成功
          wx.showToast({
            title: '删除成功，已通知发布者重新编辑',
            icon: 'success',
            duration: 2000
          });
          
          // 从列表中移除已删除的物品
          that.removeItemFromList(itemId);
        })
        .catch(err => {
          console.log('删除流程异常:', err);
          
          // 检查是否是消息发送成功但删除失败的情况
          if (err && err.success === true) {
            // 消息发送成功，但删除可能失败了
            console.log('消息发送成功，尝试直接删除物品...');
            
            // 尝试直接删除物品
            that.deleteItemRequest(itemId)
              .then(deleteRes => {
                console.log('物品删除成功:', deleteRes);
                wx.showToast({
                  title: '删除成功，已通知发布者重新编辑',
                  icon: 'success',
                  duration: 2000
                });
                
                // 从列表中移除已删除的物品
                that.removeItemFromList(itemId);
              })
              .catch(deleteErr => {
                console.log('物品删除失败:', deleteErr);
                wx.showToast({
                  title: '消息已发送，但删除物品失败，请重试',
                  icon: 'none',
                  duration: 2000
                });
              });
          } else if (err.message && err.message.includes('关联物品不存在')) {
            // 如果是因为物品不存在导致的错误，可能是物品已经被删除
            console.log('关联物品不存在，可能已被删除');
            wx.showToast({
              title: '删除成功，但发送通知失败（物品可能已被删除）',
              icon: 'none',
              duration: 2000
            });
            
            // 从列表中移除已删除的物品
            that.removeItemFromList(itemId);
          } else {
            // 其他错误
            console.log('其他错误:', err);
            wx.showToast({
              title: '操作失败: ' + (err.message || '未知错误'),
              icon: 'none',
              duration: 2000
            });
          }
        })
        .finally(() => {
          wx.hideLoading();
          that.setData({
            deletingItem: false
          });
        });
    } else {
      // 普通用户删除，直接删除物品
      that.deleteItemRequest(itemId)
        .then(res => {
          // 删除成功
          wx.showToast({
            title: '删除成功',
            icon: 'success',
            duration: 2000
          });
          
          // 从列表中移除已删除的物品
          that.removeItemFromList(itemId);
        })
        .catch(err => {
          wx.showToast({
            title: err.message || '删除失败',
            icon: 'none',
            duration: 2000
          });
        })
        .finally(() => {
          wx.hideLoading();
          that.setData({
            deletingItem: false
          });
        });
    }
  },

  // 从列表中移除已删除的物品
  removeItemFromList: function(itemId) {
    const activeModule = this.data.activeModule;
    
    if (activeModule === 'lost') {
      // 从失物招领列表中移除
      const newLostItems = this.data.lostItems.filter(item => item.id !== itemId);
      this.setData({
        lostItems: newLostItems
      });
    } else {
      // 从寻物启事列表中移除
      const newFoundItems = this.data.foundItems.filter(item => item.id !== itemId);
      this.setData({
        foundItems: newFoundItems
      });
    }
  },

  // 发送管理员删除通知
  sendAdminDeleteNotification: function(receiverId, itemId) {
    // 准备消息数据
    const messageData = {
      receiver_id: receiverId,
      content: '您发布的公告暂不符合平台要求，请重新编辑后发送。',
      message_type: 'system',  // 使用'system'而不是'admin_notification'，因为数据库ENUM只允许'inquiry', 'reply', 'system'
      item_id: itemId
    };
    
    // 调用API发送消息
    return app.request({
      url: '/messages',
      method: 'POST',
      data: messageData,
      needAuth: true,
      showLoading: false
    });
  },

  // 删除物品的API请求
  deleteItemRequest: function(itemId) {
    console.log('开始删除物品，ID:', itemId);
    return app.request({
      url: `/items/${itemId}`,
      method: 'DELETE',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      console.log('删除物品成功，响应:', res);
      return res;
    })
    .catch(err => {
      console.error('删除物品失败，错误:', err);
      throw err; // 重新抛出错误，让上层处理
    });
  },

  // ========== 筛选相关函数 ==========

  // 开始日期选择
  onStartDateChange: function(e) {
    this.setData({
      startDate: e.detail.value
    });
  },

  // 结束日期选择
  onEndDateChange: function(e) {
    this.setData({
      endDate: e.detail.value
    });
  },

  // 应用时间筛选
  applyTimeFilter: function() {
    const { startDate, endDate } = this.data;
    
    if (!startDate && !endDate) {
      wx.showToast({
        title: '请选择时间范围',
        icon: 'none'
      });
      return;
    }

    this.setData({
      isSearching: true,
      isFiltered: true
    });

    // 执行筛选
    this.filterItems();
  },

  // 关键词输入
  onKeywordInput: function(e) {
    this.setData({
      keyword: e.detail.value
    });
  },

  // 应用关键词筛选
  applyKeywordFilter: function() {
    const keyword = this.data.keyword.trim();
    
    if (!keyword) {
      wx.showToast({
        title: '请输入关键词',
        icon: 'none'
      });
      return;
    }

    this.setData({
      isSearching: true,
      isFiltered: true
    });

    // 执行筛选
    this.filterItems();
  },

  // ========== 位置筛选相关函数 ==========

  // 打开位置筛选地图
  openLocationFilterMap: function() {
    this.setData({
      showLocationFilterMap: true
    });
    
    // 如果地图没有标记，获取当前位置
    if (this.data.locationFilterMarkers.length === 0) {
      this.getCurrentLocationForFilter();
    }
  },

  // 关闭位置筛选地图
  closeLocationFilterMap: function() {
    this.setData({
      showLocationFilterMap: false
    });
  },

  // 获取当前位置（用于位置筛选）
  getCurrentLocationForFilter: function() {
    const that = this;
    
    wx.getLocation({
      type: 'gcj02', // 高德地图坐标系
      success: function(res) {
        const longitude = res.longitude;
        const latitude = res.latitude;
        
        console.log('获取当前位置成功（用于位置筛选）:', { longitude, latitude });
        
        // 更新地图中心
        that.setData({
          locationFilterCenter: {
            longitude: longitude,
            latitude: latitude
          }
        });
        
        // 添加当前位置标记
        that.addLocationFilterMarker(longitude, latitude, '当前位置', true);
        
      },
      fail: function(err) {
        console.error('获取位置失败:', err);
        
        // 使用默认位置（北京）
        that.setData({
          locationFilterCenter: {
            longitude: 116.397428,
            latitude: 39.90923
          }
        });
        
        // 添加默认位置标记
        that.addLocationFilterMarker(116.397428, 39.90923, '默认位置', true);
      }
    });
  },

  // 添加位置筛选标记
  addLocationFilterMarker: function(longitude, latitude, title = '选择的位置', isCurrent = false) {
    const marker = {
      id: isCurrent ? 0 : 1,
      longitude: longitude,
      latitude: latitude,
      title: title,
      width: 30,
      height: 30,
      callout: {
        content: title,
        color: '#07c160',
        fontSize: 14,
        borderRadius: 4,
        padding: 5,
        display: 'ALWAYS'
      }
    };
    
    const markers = isCurrent ? [marker] : [marker];
    
    this.setData({
      locationFilterMarkers: markers,
      selectedLocationFilter: isCurrent ? null : {
        longitude: longitude,
        latitude: latitude
      }
    });
  },

  // 位置筛选地图点击事件
  onLocationFilterMapTap: function(e) {
    console.log('位置筛选地图点击事件:', e);
    
    const longitude = e.detail.longitude;
    const latitude = e.detail.latitude;
    
    // 添加标记
    this.addLocationFilterMarker(longitude, latitude, '选择的位置', false);
    
    wx.showToast({
      title: '位置已选择',
      icon: 'success'
    });
  },

  // 使用当前位置（位置筛选）
  useCurrentLocationForFilter: function() {
    const that = this;
    
    wx.showLoading({
      title: '定位中...',
    });
    
    wx.getLocation({
      type: 'gcj02',
      success: function(res) {
        wx.hideLoading();
        
        const longitude = res.longitude;
        const latitude = res.latitude;
        
        // 更新地图中心
        that.setData({
          locationFilterCenter: {
            longitude: longitude,
            latitude: latitude
          }
        });
        
        // 添加当前位置标记
        that.addLocationFilterMarker(longitude, latitude, '当前位置', true);
        
        wx.showToast({
          title: '已定位到当前位置',
          icon: 'success'
        });
      },
      fail: function(err) {
        wx.hideLoading();
        console.error('获取位置失败:', err);
        
        wx.showToast({
          title: '定位失败，请检查权限',
          icon: 'none'
        });
      }
    });
  },

  // 清除位置筛选选择
  clearLocationFilterSelection: function() {
    this.setData({
      selectedLocationFilter: null,
      locationFilterMarkers: this.data.locationFilterMarkers.filter(marker => marker.id === 0) // 只保留当前位置标记
    });
    
    wx.showToast({
      title: '已清除选择',
      icon: 'success'
    });
  },

  // 确认位置筛选选择
  confirmLocationFilterSelection: function() {
    if (!this.data.selectedLocationFilter) {
      wx.showToast({
        title: '请先在地图上选择位置',
        icon: 'none'
      });
      return;
    }
    
    this.setData({
      showLocationFilterMap: false,
      hasLocationFilter: true
    });
    
    wx.showToast({
      title: '位置选择成功',
      icon: 'success'
    });
  },

  // 距离选择变化
  onDistanceChange: function(e) {
    const index = parseInt(e.detail.value);
    const distance = this.data.distanceOptions[index];
    this.setData({
      locationFilterDistance: distance
    });
  },

  // 应用位置筛选
  applyLocationFilter: function() {
    if (!this.data.selectedLocationFilter) {
      wx.showToast({
        title: '请先选择位置',
        icon: 'none'
      });
      return;
    }

    this.setData({
      isSearching: true,
      isFiltered: true
    });

    // 执行筛选
    this.filterItems();
  },

  // 清除位置筛选
  clearLocationFilter: function() {
    this.setData({
      selectedLocationFilter: null,
      locationFilterDistance: 1,
      hasLocationFilter: false
    });
  },

  // 重置所有筛选条件
  resetFilters: function() {
    this.setData({
      startDate: '',
      endDate: '',
      keyword: '',
      selectedLocationFilter: null,
      locationFilterDistance: 1,
      hasLocationFilter: false,
      isSearching: false,
      isFiltered: false
    });

    // 重新加载原始数据
    this.getLatestItems();
  },

  // 筛选物品（根据当前页面类型）
  filterItems: function() {
    const that = this;
    const { startDate, endDate, keyword, activeModule, selectedLocationFilter, locationFilterDistance } = this.data;
    
    // 构建查询参数 - 根据当前页面类型筛选
    // 注意：数据库中的item_type：
    // - 'found' 表示捡到物品（失物招领）
    // - 'lost' 表示丢失物品（寻物启事）
    // 而前端activeModule：
    // - 'lost' 表示失物招领页面（应该显示捡到的物品，即item_type='found'）
    // - 'found' 表示寻物启事页面（应该显示丢失的物品，即item_type='lost'）
    let queryParams = `item_type=${activeModule === 'lost' ? 'found' : 'lost'}&limit=100&page=1`; // 增加limit以获取更多数据用于位置筛选
    
    if (startDate) {
      queryParams += `&start_date=${startDate}`;
    }
    
    if (endDate) {
      queryParams += `&end_date=${endDate}`;
    }
    
    if (keyword) {
      // 将关键词进行trim处理，然后传递给后端
      const trimmedKeyword = keyword.trim();
      queryParams += `&keyword=${encodeURIComponent(trimmedKeyword)}`;
    }

    // 调试：记录筛选参数
    console.log('前端筛选参数:', {
      activeModule,
      startDate,
      endDate,
      keyword,
      selectedLocationFilter,
      locationFilterDistance,
      queryParams,
      item_type: activeModule === 'lost' ? 'found' : 'lost',
      url: `/items?${queryParams}`
    });

    // 设置加载状态
    this.setData({
      loading: true,
      loadError: false
    });

    // 调用筛选API
    app.request({
      url: `/items?${queryParams}`,
      method: 'GET',
      needAuth: false,
      showLoading: false
    })
    .then(res => {
      // 调试：记录API返回的数据
      console.log('API返回数据:', {
        dataCount: res.data.length,
        sampleData: res.data.slice(0, 3).map(item => ({
          id: item.id,
          title: item.title,
          item_type: item.item_type,
          lost_found_time: item.lost_found_time,
          create_time: item.create_time,
          location_lat: item.location_lat,
          location_lng: item.location_lng
        }))
      });

      // 处理数据
      let items = res.data.map(item => ({
        id: item.id,
        title: item.title,
        category: item.category_name || '未分类',
        location: item.location,
        time: item.lost_found_time ? item.lost_found_time.split(' ')[0] : '未知时间',
        description: item.description || '暂无描述',
        image: item.primary_image ? item.primary_image : (activeModule === 'lost' ? '/images/sample1.jpg' : '/images/sample2.jpg'),
        status: this.getStatusText(item.status),
        publisher: item.publisher_name || '匿名用户',
        isMine: this.data.currentUserId ? item.user_id === this.data.currentUserId : false,
        user_id: item.user_id,
        item_type: item.item_type,
        lost_found_time: item.lost_found_time,
        location_lat: item.location_lat,
        location_lng: item.location_lng
      }));

      // 如果有位置筛选条件，进行距离计算
      if (selectedLocationFilter && selectedLocationFilter.longitude && selectedLocationFilter.latitude) {
        const selectedLng = selectedLocationFilter.longitude;
        const selectedLat = selectedLocationFilter.latitude;
        const maxDistance = locationFilterDistance * 1000; // 转换为米
        
        // 过滤出距离小于指定距离的物品
        items = items.filter(item => {
          if (!item.location_lat || !item.location_lng) {
            return false; // 没有位置信息的物品不显示
          }
          
          // 计算距离（使用Haversine公式）
          const distance = this.calculateDistance(
            selectedLat, selectedLng,
            item.location_lat, item.location_lng
          );
          
          return distance <= maxDistance;
        });
        
        console.log('位置筛选结果:', {
          筛选前数量: res.data.length,
          筛选后数量: items.length,
          选择位置: selectedLocationFilter,
          最大距离: maxDistance + '米'
        });
      }

      // 将自己发布的物品置顶
      const sortedItems = this.sortItemsWithMineFirst(items);

      // 更新数据 - 根据当前页面类型更新对应的列表
      if (activeModule === 'lost') {
        that.setData({
          lostItems: sortedItems,
          loading: false,
          isSearching: false
        });
      } else {
        that.setData({
          foundItems: sortedItems,
          loading: false,
          isSearching: false
        });
      }
    })
    .catch(err => {
      console.error('筛选物品失败:', err);
      that.setData({
        loading: false,
        loadError: true,
        isSearching: false,
        errorMessage: '筛选失败，请检查网络连接'
      });
    });
  },

  // 计算两个经纬度之间的距离（Haversine公式）
  calculateDistance: function(lat1, lon1, lat2, lon2) {
    const R = 6371000; // 地球半径（米）
    const toRad = (value) => (value * Math.PI) / 180;
    
    const φ1 = toRad(lat1);
    const φ2 = toRad(lat2);
    const Δφ = toRad(lat2 - lat1);
    const Δλ = toRad(lon2 - lon1);
    
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    return R * c; // 返回距离（米）
  },

  // 获取筛选信息文本
  getFilterInfoText: function() {
    const { startDate, endDate, keyword, selectedLocationFilter, locationFilterDistance } = this.data;
    let text = '当前筛选：';
    const conditions = [];
    
    if (startDate && endDate) {
      conditions.push(`时间 ${startDate} 至 ${endDate}`);
    } else if (startDate) {
      conditions.push(`时间从 ${startDate} 开始`);
    } else if (endDate) {
      conditions.push(`时间到 ${endDate} 为止`);
    }
    
    if (keyword) {
      conditions.push(`关键词 "${keyword}"`);
    }
    
    if (selectedLocationFilter) {
      conditions.push(`位置筛选 ${locationFilterDistance}km`);
    }

    if (conditions.length === 0) {
      return '';
    }

    return text + conditions.join('，');
  },

  // ========== 地图相关函数 ==========

  // 获取物品详细信息
  getItemDetail: function(itemId) {
    const that = this;
    
    app.request({
      url: `/items/${itemId}`,
      method: 'GET',
      needAuth: false,
      showLoading: false
    })
    .then(res => {
      const item = res.data;
      console.log('获取物品详情成功:', item);
      
      // 获取所有图片
      const images = item.images || [];
      const imageUrls = images.map(img => img.image_url);
      
      // 更新数据，包括所有图片
      that.setData({
        itemImages: imageUrls,
        isGettingLocation: false
      });
      
      // 检查是否有经纬度信息
      if (item.location_lat && item.location_lng) {
        const longitude = item.location_lng;
        const latitude = item.location_lat;
        
        // 更新地图中心
        that.setData({
          mapCenter: {
            longitude: longitude,
            latitude: latitude
          },
          hasLocation: true
        });
        
        // 添加标记
        that.addMarker(longitude, latitude, item.title || '物品位置');
      } else {
        // 没有经纬度信息
        that.setData({
          hasLocation: false
        });
        
        wx.showToast({
          title: '该物品没有位置坐标信息',
          icon: 'none',
          duration: 2000
        });
      }
    })
    .catch(err => {
      console.error('获取物品详情失败:', err);
      that.setData({
        isGettingLocation: false
      });
      
      wx.showToast({
        title: '获取物品信息失败',
        icon: 'none',
        duration: 2000
      });
    });
  },

  // 添加标记
  addMarker: function(longitude, latitude, title = '物品位置') {
    const marker = {
      id: 0,
      longitude: longitude,
      latitude: latitude,
      title: title,
      width: 30,
      height: 30,
      callout: {
        content: title,
        color: '#07c160',
        fontSize: 14,
        borderRadius: 4,
        padding: 5,
        display: 'ALWAYS'
      }
    };
    
    this.setData({
      markers: [marker]
    });
  },

  // 切换地图显示
  toggleMap: function() {
    this.setData({
      showMap: !this.data.showMap
    });
  },

  // 关闭地图
  closeMap: function() {
    this.setData({
      showMap: false
    });
  },

  // 预览图片
  previewImage: function(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.itemImages;
    
    if (images && images.length > 0) {
      wx.previewImage({
        current: images[index],
        urls: images
      });
    }
  }
});
