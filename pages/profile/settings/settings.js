// pages/profile/settings/settings.js
const app = getApp();

Page({
  data: {
    // 密码重置相关
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    resetting: false,
    resetMessage: '',
    resetSuccess: false,
    
    // 其他设置
    notificationEnabled: true,
    privacyEnabled: true,
    
    // 用户信息
    userInfo: null
  },

  onLoad: function () {
    // 获取用户信息
    this.getUserInfo();
  },

  // 获取用户信息
  getUserInfo: function() {
    const userInfo = app.globalData.userInfo;
    if (userInfo) {
      this.setData({
        userInfo: userInfo
      });
    } else {
      // 如果未登录，跳转到登录页面
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateTo({
          url: '/pages/login/login'
        });
      }, 1500);
    }
  },

  // 当前密码输入
  onCurrentPasswordInput: function(e) {
    this.setData({
      currentPassword: e.detail.value
    });
  },

  // 新密码输入
  onNewPasswordInput: function(e) {
    this.setData({
      newPassword: e.detail.value
    });
  },

  // 确认密码输入
  onConfirmPasswordInput: function(e) {
    this.setData({
      confirmPassword: e.detail.value
    });
  },

  // 计算是否可以重置密码
  canResetPassword: function() {
    const { currentPassword, newPassword, confirmPassword } = this.data;
    
    // 检查所有字段是否都已填写
    if (!currentPassword || !newPassword || !confirmPassword) {
      return false;
    }
    
    // 检查新密码长度
    if (newPassword.length < 6 || newPassword.length > 20) {
      return false;
    }
    
    // 检查密码是否匹配
    if (newPassword !== confirmPassword) {
      return false;
    }
    
    // 检查新密码是否与当前密码相同
    if (newPassword === currentPassword) {
      return false;
    }
    
    return true;
  },

  // 获取密码强度等级
  getPasswordStrength: function(password) {
    if (!password) return 0;
    
    let strength = 0;
    
    // 长度检查
    if (password.length >= 8) strength += 1;
    if (password.length >= 12) strength += 1;
    
    // 字符类型检查
    if (/[a-z]/.test(password)) strength += 1; // 小写字母
    if (/[A-Z]/.test(password)) strength += 1; // 大写字母
    if (/[0-9]/.test(password)) strength += 1; // 数字
    if (/[^a-zA-Z0-9]/.test(password)) strength += 1; // 特殊字符
    
    // 限制最大强度为4
    return Math.min(strength, 4);
  },

  // 获取密码强度文本
  getPasswordStrengthText: function(strength) {
    const texts = ['非常弱', '弱', '一般', '强', '非常强'];
    return texts[strength] || '未知';
  },

  // 获取密码强度CSS类
  getPasswordStrengthClass: function(segment) {
    const strength = this.getPasswordStrength(this.data.newPassword);
    
    if (segment <= strength) {
      if (strength <= 1) return 'weak';
      if (strength === 2) return 'fair';
      if (strength === 3) return 'good';
      if (strength >= 4) return 'strong';
    }
    
    return '';
  },

  // 重置密码
  resetPassword: function() {
    const that = this;
    const { currentPassword, newPassword, confirmPassword, userInfo } = this.data;
    
    // 验证输入
    if (!this.canResetPassword()) {
      wx.showToast({
        title: '请检查输入信息',
        icon: 'none'
      });
      return;
    }
    
    // 显示加载中
    this.setData({
      resetting: true,
      resetMessage: ''
    });
    
    wx.showLoading({
      title: '重置中...',
    });
    
    // 准备请求数据
    const requestData = {
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword
    };
    
    console.log('开始重置密码，用户ID:', userInfo?.id);
    console.log('请求数据:', { ...requestData, new_password: '***', confirm_password: '***' });
    
    // 调用API重置密码
    app.request({
      url: `/users/${userInfo.id}/password`,
      method: 'PUT',
      data: requestData,
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      wx.hideLoading();
      
      console.log('密码重置成功:', res);
      
      // 重置成功
      that.setData({
        resetting: false,
        resetMessage: '密码重置成功！请重新登录',
        resetSuccess: true,
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      
      // 显示成功提示
      wx.showToast({
        title: '密码重置成功',
        icon: 'success',
        duration: 2000
      });
      
      // 延迟后退出登录
      setTimeout(() => {
        that.logoutAndRedirect();
      }, 2000);
    })
    .catch(err => {
      wx.hideLoading();
      
      console.error('密码重置失败:', err);
      
      let errorMessage = '密码重置失败';
      
      // 根据错误类型显示不同的提示信息
      if (err.statusCode === 400) {
        if (err.data && err.data.message) {
          errorMessage = err.data.message;
        } else {
          errorMessage = '当前密码错误或新密码不符合要求';
        }
      } else if (err.statusCode === 401) {
        errorMessage = '登录已过期，请重新登录';
      } else if (err.statusCode === 404) {
        errorMessage = '用户不存在';
      } else if (err.statusCode === 500) {
        errorMessage = '服务器错误，请稍后重试';
      }
      
      that.setData({
        resetting: false,
        resetMessage: errorMessage,
        resetSuccess: false
      });
      
      wx.showToast({
        title: errorMessage,
        icon: 'none',
        duration: 3000
      });
    });
  },

  // 退出登录并重定向
  logoutAndRedirect: function() {
    // 清除本地存储
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('token');
    
    // 清除全局数据
    app.globalData.userInfo = null;
    app.globalData.token = null;
    app.globalData.isAdmin = false;
    
    // 显示提示
    wx.showToast({
      title: '请重新登录',
      icon: 'success'
    });
    
    // 跳转到登录页面
    setTimeout(() => {
      wx.reLaunch({
        url: '/pages/login/login'
      });
    }, 1500);
  },

  // 通知设置变化
  onNotificationChange: function(e) {
    this.setData({
      notificationEnabled: e.detail.value
    });
    
    // 这里可以调用API保存设置
    this.saveSetting('notification', e.detail.value);
  },

  // 隐私设置变化
  onPrivacyChange: function(e) {
    this.setData({
      privacyEnabled: e.detail.value
    });
    
    // 这里可以调用API保存设置
    this.saveSetting('privacy', e.detail.value);
  },

  // 保存设置到服务器
  saveSetting: function(key, value) {
    // 这里可以调用API保存用户设置
    console.log(`保存设置: ${key} = ${value}`);
    
    // 实际项目中应该调用API保存设置
    // app.request({
    //   url: `/users/${this.data.userInfo.id}/settings`,
    //   method: 'PUT',
    //   data: { [key]: value },
    //   needAuth: true
    // });
  },

  // 计算属性：密码强度文本
  passwordStrengthText: function() {
    const strength = this.getPasswordStrength(this.data.newPassword);
    return this.getPasswordStrengthText(strength);
  },

  // 计算属性：是否可以重置密码
  canResetPassword: function() {
    const { currentPassword, newPassword, confirmPassword, resetting } = this.data;
    
    if (resetting) return false;
    
    // 检查所有字段是否都已填写
    if (!currentPassword || !newPassword || !confirmPassword) {
      return false;
    }
    
    // 检查新密码长度
    if (newPassword.length < 6 || newPassword.length > 20) {
      return false;
    }
    
    // 检查密码是否匹配
    if (newPassword !== confirmPassword) {
      return false;
    }
    
    // 检查新密码是否与当前密码相同
    if (newPassword === currentPassword) {
      return false;
    }
    
    return true;
  }
});
