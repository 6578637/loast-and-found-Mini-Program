// pages/login/login.js
const app = getApp();

Page({
  data: {
    username: '',
    password: '',
    isLoggingIn: false,
    showPassword: false
  },

  // 用户名输入
  onUsernameInput: function (e) {
    this.setData({
      username: e.detail.value
    });
  },

  // 密码输入
  onPasswordInput: function (e) {
    this.setData({
      password: e.detail.value
    });
  },

  // 切换密码显示
  togglePassword: function () {
    this.setData({
      showPassword: !this.data.showPassword
    });
  },

  // 表单验证
  validateForm: function () {
    const { username, password } = this.data;
    
    if (!username.trim()) {
      wx.showToast({
        title: '请输入用户名',
        icon: 'none'
      });
      return false;
    }
    
    if (!password.trim()) {
      wx.showToast({
        title: '请输入密码',
        icon: 'none'
      });
      return false;
    }
    
    if (password.length < 6) {
      wx.showToast({
        title: '密码至少6位',
        icon: 'none'
      });
      return false;
    }
    
    return true;
  },

  // 登录
  login: function () {
    if (this.data.isLoggingIn) {
      return;
    }
    
    if (!this.validateForm()) {
      return;
    }
    
    this.setData({
      isLoggingIn: true
    });
    
    // 显示加载中
    wx.showLoading({
      title: '登录中...',
    });
    
    // 调用后端API登录
    const { username, password } = this.data;
    
    // 注意：后端API使用phone字段，这里假设用户输入的是手机号
    app.login(username, password)
      .then(res => {
        wx.hideLoading();
        
        // 显示成功提示
        wx.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 1500
        });
        
        // 跳转到首页
        setTimeout(() => {
          wx.switchTab({
            url: '/pages/index/index'
          });
        }, 1500);
        
        this.setData({
          isLoggingIn: false
        });
      })
      .catch(err => {
        wx.hideLoading();
        
        // 显示错误提示 - 特别处理用户被禁用的错误
        let errorMessage = err.message || '登录失败';
        
        // 检查是否是用户被禁用的错误
        if (errorMessage.includes('用户账户已被禁用') || errorMessage.includes('is_active') || errorMessage.includes('禁用')) {
          errorMessage = '登录失败：您的账号已被禁用，请联系管理员';
        }
        
        wx.showToast({
          title: errorMessage,
          icon: 'none',
          duration: 2000
        });
        
        this.setData({
          isLoggingIn: false
        });
      });
  },

  // 处理登录成功
  handleLoginSuccess: function (userInfo, isAdmin) {
    // 保存到本地存储
    wx.setStorageSync('userInfo', userInfo);
    wx.setStorageSync('token', 'mock_token_' + Date.now());
    
    // 更新全局数据
    app.globalData.userInfo = userInfo;
    app.globalData.token = 'mock_token_' + Date.now();
    app.globalData.isAdmin = isAdmin;
    
    wx.hideLoading();
    
    // 显示成功提示
    wx.showToast({
      title: '登录成功',
      icon: 'success',
      duration: 1500
    });
    
    // 跳转到首页
    setTimeout(() => {
      wx.switchTab({
        url: '/pages/index/index'
      });
    }, 1500);
    
    this.setData({
      isLoggingIn: false
    });
  },

  // 跳转到注册页面
  navigateToRegister: function () {
    wx.navigateTo({
      url: '/pages/register/register'
    });
  },

  // 跳转到忘记密码页面
  navigateToForgotPassword: function () {
    wx.navigateTo({
      url: '/pages/login/forgot/forgot'
    });
  },


  // 快速登录（测试用）- 只保留普通用户登录
  quickLogin: function (e) {
    const type = e.currentTarget.dataset.type;
    
    // 只处理普通用户登录
    if (type === 'user') {
      this.setData({
        username: 'user',
        password: '123456'
      });
    }
  }
});
