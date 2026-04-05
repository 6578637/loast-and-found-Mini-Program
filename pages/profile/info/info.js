// pages/profile/info/info.js
const app = getApp();

Page({
  data: {
    // 用户信息
    userInfo: null,
    // 本地存储的头像路径
    localAvatar: '',
    
    // 表单数据
    username: '',
    email: '',
    
    // 时间信息
    registerTime: '',
    lastLogin: '',
    
    // 保存状态
    saving: false,
    saveMessage: '',
    saveSuccess: false
  },

  onLoad: function () {
    // 获取用户信息
    this.getUserInfo();
    
    // 检查是否有本地存储的头像
    this.checkLocalAvatar();
  },
  
  onShow: function () {
    // 页面显示时检查本地头像
    this.checkLocalAvatar();
  },
  
  // 检查本地存储的头像
  checkLocalAvatar: function() {
    const localAvatar = wx.getStorageSync('userLocalAvatar');
    if (localAvatar) {
      this.setData({
        localAvatar: localAvatar
      });
    }
  },

  // 获取用户信息
  getUserInfo: function() {
    const that = this;
    const userInfo = app.globalData.userInfo;
    
    if (!userInfo) {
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
      return;
    }
    
    // 设置用户信息
    this.setData({
      userInfo: userInfo,
      username: userInfo.username || '',
      email: userInfo.email || ''
    });
    
    // 获取详细的用户信息
    this.fetchUserDetails(userInfo.id);
  },

  // 获取用户详细信息
  fetchUserDetails: function(userId) {
    const that = this;
    
    app.request({
      url: `/users/${userId}`,
      method: 'GET',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      const userData = res.data;
      
      // 格式化时间
      const registerTime = userData.register_time ? 
        this.formatDateTime(userData.register_time) : '未知';
      const lastLogin = userData.last_login ? 
        this.formatDateTime(userData.last_login) : '从未登录';
      
      // 更新用户信息
      const updatedUserInfo = {
        ...that.data.userInfo,
        ...userData,
        isActive: userData.is_active
      };
      
      that.setData({
        userInfo: updatedUserInfo,
        registerTime: registerTime,
        lastLogin: lastLogin,
        username: userData.username || '',
        email: userData.email || ''
      });
      
      // 更新全局用户信息
      app.globalData.userInfo = updatedUserInfo;
    })
    .catch(err => {
      console.error('获取用户详细信息失败:', err);
      wx.showToast({
        title: '获取用户信息失败',
        icon: 'none'
      });
    });
  },

  // 格式化日期时间
  formatDateTime: function(dateTimeStr) {
    if (!dateTimeStr) return '';
    
    const date = new Date(dateTimeStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  },

  // 用户名输入
  onUsernameInput: function(e) {
    this.setData({
      username: e.detail.value
    });
  },

  // 邮箱输入
  onEmailInput: function(e) {
    this.setData({
      email: e.detail.value
    });
  },

  // 更换头像
  changeAvatar: function() {
    const that = this;
    
    wx.showActionSheet({
      itemList: ['从相册选择', '拍照', '恢复默认头像'],
      success: function(res) {
        if (res.tapIndex === 2) {
          // 恢复默认头像
          that.restoreDefaultAvatar();
          return;
        }
        
        const sourceType = res.tapIndex === 0 ? ['album'] : ['camera'];
        
        wx.chooseMedia({
          count: 1,
          mediaType: ['image'],
          sourceType: sourceType,
          maxDuration: 30,
          camera: 'back',
          success: function(res) {
            const tempFilePath = res.tempFiles[0].tempFilePath;
            
            // 显示加载中
            wx.showLoading({
              title: '处理中...',
            });
            
            // 保存头像到本地
            that.saveAvatarToLocal(tempFilePath);
          },
          fail: function(err) {
            console.error('选择图片失败:', err);
            wx.showToast({
              title: '选择图片失败',
              icon: 'none'
            });
          }
        });
      },
      fail: function(err) {
        console.error('打开选择器失败:', err);
      }
    });
  },

  // 保存头像到本地
  saveAvatarToLocal: function(tempFilePath) {
    const that = this;
    
    // 压缩图片（可选，减少存储空间）
    wx.compressImage({
      src: tempFilePath,
      quality: 80, // 压缩质量 80%
      success: function(compressRes) {
        // 保存文件到本地
        wx.saveFile({
          tempFilePath: compressRes.tempFilePath,
          success: function(saveRes) {
            const savedFilePath = saveRes.savedFilePath;
            
            // 保存文件路径到本地存储
            wx.setStorageSync('userLocalAvatar', savedFilePath);
            
            // 更新页面显示
            that.updateAvatarDisplay(savedFilePath);
            
            wx.hideLoading();
            wx.showToast({
              title: '头像更换成功',
              icon: 'success',
              duration: 2000
            });
          },
          fail: function(err) {
            wx.hideLoading();
            console.error('保存文件失败:', err);
            wx.showToast({
              title: '保存头像失败',
              icon: 'none',
              duration: 2000
            });
          }
        });
      },
      fail: function(err) {
        wx.hideLoading();
        console.error('压缩图片失败:', err);
        // 如果压缩失败，尝试直接保存
        wx.saveFile({
          tempFilePath: tempFilePath,
          success: function(saveRes) {
            const savedFilePath = saveRes.savedFilePath;
            
            // 保存文件路径到本地存储
            wx.setStorageSync('userLocalAvatar', savedFilePath);
            
            // 更新页面显示
            that.updateAvatarDisplay(savedFilePath);
            
            wx.hideLoading();
            wx.showToast({
              title: '头像更换成功',
              icon: 'success',
              duration: 2000
            });
          },
          fail: function(err) {
            wx.hideLoading();
            console.error('保存文件失败:', err);
            wx.showToast({
              title: '保存头像失败',
              icon: 'none',
              duration: 2000
            });
          }
        });
      }
    });
  },
  
  // 恢复默认头像
  restoreDefaultAvatar: function() {
    const that = this;
    
    wx.showModal({
      title: '恢复默认头像',
      content: '确定要恢复默认头像吗？',
      success: function(res) {
        if (res.confirm) {
          // 清除本地存储的头像
          wx.removeStorageSync('userLocalAvatar');
          
          // 更新页面显示，清空本地头像，让页面显示服务器头像或默认头像
          that.setData({
            localAvatar: ''
          });
          
          wx.showToast({
            title: '已恢复默认头像',
            icon: 'success',
            duration: 2000
          });
        }
      }
    });
  },
  
  // 更新头像显示
  updateAvatarDisplay: function(avatarPath) {
    const that = this;
    
    // 更新页面数据
    that.setData({
      localAvatar: avatarPath
    });
    
    // 注意：我们不在全局数据中存储本地头像路径
    // 因为全局数据会在页面间共享，而本地头像只在本页面有效
  },

  // 保存用户信息
  saveUserInfo: function() {
    const that = this;
    const { username, email, userInfo } = this.data;
    
    // 验证输入
    if (!username.trim()) {
      wx.showToast({
        title: '请输入用户名',
        icon: 'none'
      });
      return;
    }
    
    if (email && !this.validateEmail(email)) {
      wx.showToast({
        title: '邮箱格式不正确',
        icon: 'none'
      });
      return;
    }
    
    // 检查是否有更改
    if (username === userInfo.username && email === userInfo.email) {
      wx.showToast({
        title: '没有需要保存的更改',
        icon: 'none'
      });
      return;
    }
    
    // 显示加载中
    this.setData({
      saving: true,
      saveMessage: ''
    });
    
    wx.showLoading({
      title: '保存中...',
    });
    
    // 准备请求数据
    const requestData = {};
    
    if (username !== userInfo.username) {
      requestData.username = username;
    }
    
    if (email !== userInfo.email) {
      requestData.email = email;
    }
    
    // 调用API更新用户信息
    app.request({
      url: `/users/${userInfo.id}`,
      method: 'PUT',
      data: requestData,
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      wx.hideLoading();
      
      console.log('用户信息更新成功:', res);
      
      // 更新本地用户信息
      const updatedUserInfo = {
        ...that.data.userInfo,
        username: username,
        email: email
      };
      
      that.setData({
        userInfo: updatedUserInfo,
        saving: false,
        saveMessage: '个人信息更新成功',
        saveSuccess: true
      });
      
      // 更新全局用户信息
      app.globalData.userInfo = updatedUserInfo;
      
      // 显示成功提示
      wx.showToast({
        title: '保存成功',
        icon: 'success',
        duration: 2000
      });
      
      // 3秒后清除状态消息
      setTimeout(() => {
        that.setData({
          saveMessage: ''
        });
      }, 3000);
    })
    .catch(err => {
      wx.hideLoading();
      
      console.error('更新用户信息失败:', err);
      
      let errorMessage = '保存失败';
      
      // 根据错误类型显示不同的提示信息
      if (err.statusCode === 400) {
        if (err.data && err.data.message) {
          errorMessage = err.data.message;
        } else {
          errorMessage = '输入信息有误';
        }
      } else if (err.statusCode === 401) {
        errorMessage = '登录已过期，请重新登录';
      } else if (err.statusCode === 403) {
        errorMessage = '无权修改用户信息';
      } else if (err.statusCode === 404) {
        errorMessage = '用户不存在';
      } else if (err.statusCode === 500) {
        errorMessage = '服务器错误，请稍后重试';
      }
      
      that.setData({
        saving: false,
        saveMessage: errorMessage,
        saveSuccess: false
      });
      
      wx.showToast({
        title: errorMessage,
        icon: 'none',
        duration: 3000
      });
    });
  },

  // 验证邮箱格式
  validateEmail: function(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
});
