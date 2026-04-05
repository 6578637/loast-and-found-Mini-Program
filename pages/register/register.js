// pages/register/register.js
const app = getApp();

Page({
  data: {
    phone: '',
    username: '',
    password: '',
    confirmPassword: '',
    isRegistering: false,
    showPassword: false,
    showConfirmPassword: false
  },

  // 手机号输入
  onPhoneInput: function (e) {
    this.setData({
      phone: e.detail.value
    });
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

  // 确认密码输入
  onConfirmPasswordInput: function (e) {
    this.setData({
      confirmPassword: e.detail.value
    });
  },

  // 切换密码显示
  togglePassword: function () {
    this.setData({
      showPassword: !this.data.showPassword
    });
  },

  // 切换确认密码显示
  toggleConfirmPassword: function () {
    this.setData({
      showConfirmPassword: !this.data.showConfirmPassword
    });
  },

  // 表单验证
  validateForm: function () {
    const { phone, password, confirmPassword } = this.data;
    
    if (!phone.trim()) {
      wx.showToast({
        title: '请输入手机号',
        icon: 'none'
      });
      return false;
    }
    
    // 手机号验证
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(phone)) {
      wx.showToast({
        title: '请输入正确的11位手机号',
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
    
    if (password !== confirmPassword) {
      wx.showToast({
        title: '两次密码不一致',
        icon: 'none'
      });
      return false;
    }
    
    return true;
  },

  // 注册
  register: function () {
    if (this.data.isRegistering) {
      return;
    }
    
    if (!this.validateForm()) {
      return;
    }
    
    this.setData({
      isRegistering: true
    });
    
    // 显示加载中
    wx.showLoading({
      title: '注册中...',
      mask: true
    });
    
    // 准备注册数据
    const { phone, username, password, confirmPassword } = this.data;
    const registerData = {
      phone: phone,
      password: password,
      confirmPassword: confirmPassword,
      username: username.trim() || `用户${phone.slice(-4)}` // 如果用户未填写，自动生成
    };
    
    // 调用后端API注册
    app.request({
      url: '/auth/register',
      method: 'POST',
      data: registerData,
      needAuth: false,
      showLoading: false
    })
      .then(res => {
        // 注册成功
        wx.showToast({
          title: '注册成功',
          icon: 'success',
          duration: 2000
        });
        
        // 跳转到登录页面
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
        
        this.setData({
          isRegistering: false
        });
      })
      .catch(err => {
        // 显示错误信息
        wx.showToast({
          title: err.message || '注册失败',
          icon: 'none',
          duration: 2000
        });
        
        this.setData({
          isRegistering: false
        });
      })
      .finally(() => {
        // 确保隐藏加载提示
        wx.hideLoading();
      });
  },

  // 跳转到登录页面
  navigateToLogin: function () {
    wx.navigateBack();
  },

});
