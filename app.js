// app.js - 失物招领小程序
App({
  onLaunch: function () {
    // 小程序启动时执行
    console.log('小程序启动');
    
    // 检查本地存储中是否有用户信息
    const userInfo = wx.getStorageSync('userInfo');
    const token = wx.getStorageSync('token');
    
    if (userInfo && token) {
      // 如果有用户信息，设置全局用户信息
      this.globalData.userInfo = userInfo;
      this.globalData.token = token;
      this.globalData.isAdmin = userInfo.is_admin || false;
    }
    
    // 检查网络连接
    this.checkNetwork();
  },
  
  onShow: function () {
    // 小程序显示时执行
    console.log('小程序显示');
  },
  
  onHide: function () {
    // 小程序隐藏时执行
    console.log('小程序隐藏');
  },
  
  // 检查网络连接
  checkNetwork: function() {
    wx.getNetworkType({
      success: (res) => {
        console.log('网络类型:', res.networkType);
        this.globalData.networkType = res.networkType;
      },
      fail: (err) => {
        console.error('获取网络类型失败:', err);
      }
    });
    
    wx.onNetworkStatusChange((res) => {
      console.log('网络状态变化:', res);
      this.globalData.isConnected = res.isConnected;
      this.globalData.networkType = res.networkType;
      
      if (!res.isConnected) {
        wx.showToast({
          title: '网络已断开',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },
  
  // API请求封装
  request: function(options) {
    const app = this;
    const { url, method = 'GET', data = {}, header = {}, needAuth = false } = options;
    
    // 构建请求头
    const requestHeader = {
      'Content-Type': 'application/json',
      ...header
    };
    
    // 如果需要认证，添加token
    if (needAuth && app.globalData.token) {
      requestHeader['Authorization'] = `Bearer ${app.globalData.token}`;
    }
    
    // 显示加载中
    if (options.showLoading !== false) {
      wx.showLoading({
        title: '加载中...',
        mask: true
      });
    }
    
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.apiBaseUrl}${url}`,
        method: method,
        data: data,
        header: requestHeader,
        success: (res) => {
          // 隐藏加载中
          if (options.showLoading !== false) {
            wx.hideLoading();
          }
          
          // 处理响应
          if (res.statusCode === 200) {
            if (res.data.success) {
              resolve(res.data);
            } else {
              // API返回错误
              wx.showToast({
                title: res.data.message || '操作失败',
                icon: 'none',
                duration: 2000
              });
              reject(res.data);
            }
          } else if (res.statusCode === 401) {
            // 未授权，清除登录状态
            app.clearLoginStatus();
            wx.showModal({
              title: '登录过期',
              content: '您的登录已过期，请重新登录',
              showCancel: false,
              success: () => {
                wx.reLaunch({
                  url: '/pages/login/login'
                });
              }
            });
            reject(res.data);
          } else {
            // 其他错误
            wx.showToast({
              title: `请求失败 (${res.statusCode})`,
              icon: 'none',
              duration: 2000
            });
            reject(res.data);
          }
        },
        fail: (err) => {
          // 隐藏加载中
          if (options.showLoading !== false) {
            wx.hideLoading();
          }
          
          console.error('请求失败:', err);
          wx.showToast({
            title: '网络请求失败',
            icon: 'none',
            duration: 2000
          });
          reject(err);
        }
      });
    });
  },
  
  // 用户登录
  login: function(phone, password) {
    const app = this;
    return app.request({
      url: '/auth/login',
      method: 'POST',
      data: { phone, password },
      needAuth: false,
      showLoading: true
    }).then(res => {
      // 保存用户信息和token
      app.globalData.userInfo = res.data.user;
      app.globalData.token = res.data.token;
      app.globalData.isAdmin = res.data.user.is_admin || false;
      
      // 保存到本地存储
      wx.setStorageSync('userInfo', res.data.user);
      wx.setStorageSync('token', res.data.token);
      
      return res;
    });
  },
  
  // 用户注册
  register: function(userData) {
    const app = this;
    return app.request({
      url: '/auth/register',
      method: 'POST',
      data: userData,
      needAuth: false,
      showLoading: true
    }).then(res => {
      // 保存用户信息和token
      app.globalData.userInfo = res.data.user;
      app.globalData.token = res.data.token;
      app.globalData.isAdmin = res.data.user.is_admin || false;
      
      // 保存到本地存储
      wx.setStorageSync('userInfo', res.data.user);
      wx.setStorageSync('token', res.data.token);
      
      return res;
    });
  },
  
  // 退出登录
  logout: function() {
    const app = this;
    app.clearLoginStatus();
    
    // 跳转到登录页
    wx.reLaunch({
      url: '/pages/login/login'
    });
  },
  
  // 清除登录状态
  clearLoginStatus: function() {
    const app = this;
    app.globalData.userInfo = null;
    app.globalData.token = null;
    app.globalData.isAdmin = false;
    
    // 清除本地存储
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('token');
  },
  
  // 检查登录状态
  checkLogin: function() {
    const app = this;
    if (!app.globalData.token) {
      wx.showModal({
        title: '需要登录',
        content: '请先登录后再操作',
        confirmText: '去登录',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({
              url: '/pages/login/login'
            });
          }
        }
      });
      return false;
    }
    return true;
  },
  
  globalData: {
    userInfo: null,
    token: null,
    isAdmin: false,
    isConnected: true,
    networkType: 'wifi',
    // 后端API地址 - 开发环境
    // 注意：微信小程序不能直接访问localhost，需要使用局域网IP或域名
    // 如果使用模拟器，可以使用localhost；如果使用真机调试，需要使用局域网IP
    apiBaseUrl: 'http://localhost:3000/api/v1'
    // 生产环境请使用实际域名:
    // apiBaseUrl: 'https://your-domain.com/api/v1'
  }
});
