// pages/profile/profile.js
const app = getApp();

Page({
  data: {
    userInfo: null,
    isLoggedIn: false,
    // 本地存储的头像路径
    localAvatar: '',
    
    // 用户统计数据
    stats: {
      publishedItems: 5,
      foundItems: 2,
      messages: 8,
      activeDays: 15
    },
    
    // 菜单选项
    menuItems: [
      {
        id: 1,
        icon: '👤',
        title: '个人信息',
        url: '/pages/profile/info/info'
      },
      {
        id: 2,
        icon: '📦',
        title: '我的物品',
        url: '/pages/profile/myitems/myitems'
      },
      {
        id: 3,
        icon: '⚙️',
        title: '设置',
        url: '/pages/profile/settings/settings'
      }
    ]
  },

  onLoad: function () {
    // 检查登录状态
    this.checkLoginStatus();
    
    // 检查本地存储的头像
    this.checkLocalAvatar();
  },

  onShow: function () {
    // 页面显示时刷新用户信息
    this.checkLoginStatus();
    
    // 检查本地存储的头像
    this.checkLocalAvatar();
    
    // 如果已登录，获取用户统计数据
    if (this.data.isLoggedIn && this.data.userInfo) {
      this.fetchUserStats();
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

  // 检查登录状态
  checkLoginStatus: function () {
    const userInfo = app.globalData.userInfo;
    const isLoggedIn = !!userInfo;
    
    this.setData({
      userInfo: userInfo,
      isLoggedIn: isLoggedIn
    });
    
    // 如果已登录，获取用户统计数据
    if (isLoggedIn && userInfo) {
      this.fetchUserStats();
    }
  },

  // 获取用户统计数据
  fetchUserStats: function() {
    const that = this;
    const userId = this.data.userInfo?.id;
    
    if (!userId) {
      console.error('用户ID不存在，无法获取统计数据');
      return;
    }
    
    console.log('开始获取用户统计数据，用户ID:', userId);
    
    // 调用API获取用户统计数据
    app.request({
      url: `/users/${userId}/stats`,
      method: 'GET',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      console.log('获取用户统计数据成功:', res);
      
      let profileStats = {
        publishedItems: 0,
        messages: 0,
        activeDays: 0
      };
      
      // 处理API返回的数据格式（兼容新旧格式）
      if (res.data) {
        // 新格式：res.data.profileStats
        if (res.data.profileStats) {
          profileStats = {
            publishedItems: res.data.profileStats.publishedItems || 0,
            messages: res.data.profileStats.messages || 0,
            activeDays: res.data.profileStats.activeDays || 0
          };
        }
        // 旧格式：res.data.items 和 res.data.messages
        else if (res.data.items && res.data.messages) {
          // 计算活跃天数（如果没有提供，使用默认值15）
          const activeDays = res.data.activeDays || 15;
          
          profileStats = {
            publishedItems: res.data.items.total_items || 0,
            messages: res.data.messages.total_messages || 0,
            activeDays: activeDays
          };
        }
        // 其他格式
        else {
          console.error('API返回的数据格式无法识别:', res.data);
        }
      }
      
      console.log('更新统计数据:', profileStats);
      
      that.setData({
        stats: profileStats
      });
    })
    .catch(err => {
      console.error('获取用户统计数据失败:', err);
      // 如果API调用失败，保持默认的静态数据
      wx.showToast({
        title: '获取统计数据失败',
        icon: 'none',
        duration: 2000
      });
    });
  },

  // 跳转到登录页面
  navigateToLogin: function () {
    wx.navigateTo({
      url: '/pages/login/login'
    });
  },

  // 跳转到注册页面
  navigateToRegister: function () {
    wx.navigateTo({
      url: '/pages/register/register'
    });
  },

  // 处理菜单点击
  onMenuItemClick: function (e) {
    const item = e.currentTarget.dataset.item;
    
    // 检查是否需要管理员权限
    if (item.isAdmin && !app.globalData.isAdmin) {
      wx.showToast({
        title: '需要管理员权限',
        icon: 'none'
      });
      return;
    }
    
    // 检查登录状态
    if (!this.data.isLoggedIn && item.id !== 1) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      this.navigateToLogin();
      return;
    }
    
    // 跳转到对应页面
    wx.navigateTo({
      url: item.url
    });
  },

  // 退出登录
  logout: function () {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除本地存储
          wx.removeStorageSync('userInfo');
          wx.removeStorageSync('token');
          
          // 清除全局数据
          app.globalData.userInfo = null;
          app.globalData.token = null;
          app.globalData.isAdmin = false;
          
          // 更新页面状态
          this.setData({
            userInfo: null,
            isLoggedIn: false
          });
          
          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });
        }
      }
    });
  }
});
