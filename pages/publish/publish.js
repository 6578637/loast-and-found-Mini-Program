// pages/publish/publish.js
Page({
  data: {
    // 发布类型：'found'表示失物招领（捡到物品），'lost'表示寻物启事（丢失物品）
    publishType: 'found',
    
    // 表单数据
    formData: {
      title: '',
      category: '',
      category_id: null,
      location: '',
      location_lat: null,
      location_lng: null,
      time: '',
      phone: '',
      description: '',
      images: []
    },
    
    // 物品分类列表
    categories: [],
    selectedCategoryIndex: -1,
    
    // 时间选择相关
    selectedDate: '',
    selectedTime: '',
    selectedTimeDisplay: '', // 用户选择的时间显示
    systemCurrentTime: '',   // 系统当前时间（不变）
    
    // 是否正在提交
    isSubmitting: false,
    // 上次提交时间戳，用于防重复点击
    lastSubmitTime: 0,
    
    // 位置选择相关
    locationMethod: null, // 'map' 或 'current'，表示当前选择的定位方式
    isGettingLocation: false, // 是否正在获取位置
    
    // 地图相关
    showMap: false,
    
    // 内嵌地图数据
    mapCenter: {
      longitude: 116.397428, // 北京默认经度
      latitude: 39.90923     // 北京默认纬度
    },
    markers: [],
    selectedMapLocation: null,
    
    // 计算属性
    hasLocation: false, // 是否有位置坐标
    locationDisplay: '' // 位置显示文本
  },

  onLoad: function () {
    // 设置系统当前时间（不变）
    const now = new Date();
    const systemTimeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    // 设置默认选择的时间为当前时间
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    const mysqlTimeStr = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    const displayDate = `${year}-${month}-${day}`;
    const displayTime = `${hours}:${minutes}`;
    const selectedTimeDisplay = `${displayDate} ${displayTime}`;
    
    this.setData({
      selectedDate: displayDate,
      selectedTime: displayTime,
      selectedTimeDisplay: selectedTimeDisplay,
      systemCurrentTime: systemTimeStr,
      'formData.time': mysqlTimeStr
    });
    
    // 尝试获取当前位置
    this.getCurrentLocation();
    
    // 获取物品分类列表
    this.loadCategories();
  },

  // 切换发布类型
  switchType: function (e) {
    const type = e.currentTarget.dataset.type;
    this.setData({
      publishType: type
    });
  },

  // 输入框变化
  onInputChange: function (e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail.value;
    
    this.setData({
      [`formData.${field}`]: value
    });
  },
  
  // 选择物品分类
  onCategoryChange: function (e) {
    const index = e.detail.value;
    const categories = this.data.categories;
    
    if (index >= 0 && index < categories.length) {
      const selectedCategory = categories[index];
      this.setData({
        selectedCategoryIndex: index,
        'formData.category': selectedCategory.name,
        'formData.category_id': selectedCategory.id
      });
    }
  },


  // 选择日期
  onDateChange: function (e) {
    const selectedDate = e.detail.value;
    this.setData({
      selectedDate: selectedDate
    });
    this.updateFormTime();
  },

  // 选择时间
  onTimeChange: function (e) {
    const selectedTime = e.detail.value;
    this.setData({
      selectedTime: selectedTime
    });
    this.updateFormTime();
  },

  // 更新表单时间
  updateFormTime: function () {
    const date = this.data.selectedDate;
    const time = this.data.selectedTime;
    
    // 如果日期或时间有一个为空，使用当前时间作为默认值
    const currentDate = new Date();
    const defaultDate = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
    const defaultTime = `${String(currentDate.getHours()).padStart(2, '0')}:${String(currentDate.getMinutes()).padStart(2, '0')}`;
    
    const finalDate = date || defaultDate;
    const finalTime = time || defaultTime;
    
    // 组合成MySQL兼容的格式：YYYY-MM-DD HH:MM:SS
    const mysqlTimeStr = `${finalDate} ${finalTime}:00`;
    const selectedTimeDisplay = `${finalDate} ${finalTime}`;
    
    this.setData({
      selectedTimeDisplay: selectedTimeDisplay,
      'formData.time': mysqlTimeStr
    });
    
    console.log('更新时间字段:', {
      selectedDate: date,
      selectedTime: time,
      finalDate: finalDate,
      finalTime: finalTime,
      mysqlTimeStr: mysqlTimeStr,
      selectedTimeDisplay: selectedTimeDisplay,
      formDataTime: this.data.formData.time
    });
  },

  // 选择图片
  chooseImage: function () {
    const that = this;
    const currentImages = this.data.formData.images || [];
    const remainingSlots = 3 - currentImages.length;
    
    if (remainingSlots <= 0) {
      wx.showToast({
        title: '最多只能上传3张图片',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    wx.chooseImage({
      count: remainingSlots, // 根据剩余可用位置动态设置可选择的数量
      sizeType: ['compressed'], // 压缩图
      sourceType: ['album', 'camera'], // 相册和相机
      success: function (res) {
        const tempFilePaths = res.tempFilePaths;
        // 将新选择的图片追加到现有图片数组中
        const updatedImages = [...currentImages, ...tempFilePaths];
        that.setData({
          'formData.images': updatedImages
        });
        
        // 显示成功提示
        if (tempFilePaths.length > 0) {
          wx.showToast({
            title: `已添加${tempFilePaths.length}张图片`,
            icon: 'success',
            duration: 1500
          });
        }
      },
      fail: function (err) {
        console.error('选择图片失败:', err);
        wx.showToast({
          title: '选择图片失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  // 预览图片
  previewImage: function (e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.formData.images;
    
    wx.previewImage({
      current: images[index],
      urls: images
    });
  },

  // 删除图片
  deleteImage: function (e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.formData.images;
    
    images.splice(index, 1);
    
    this.setData({
      'formData.images': images
    });
  },

  // 表单验证
  validateForm: function () {
    const formData = this.data.formData;
    
    if (!formData.title.trim()) {
      wx.showToast({
        title: '请输入物品名称',
        icon: 'none'
      });
      return false;
    }
    
    if (!formData.category_id) {
      wx.showToast({
        title: '请选择物品分类',
        icon: 'none'
      });
      return false;
    }
    
    if (!formData.location.trim()) {
      wx.showToast({
        title: '请输入拾取/丢失地点',
        icon: 'none'
      });
      return false;
    }
    
    if (!formData.phone.trim()) {
      wx.showToast({
        title: '请输入联系电话',
        icon: 'none'
      });
      return false;
    }
    
    // 简单的手机号验证
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(formData.phone)) {
      wx.showToast({
        title: '请输入正确的手机号',
        icon: 'none'
      });
      return false;
    }
    
    return true;
  },

  // 提交表单
  onSubmit: function () {
    const now = Date.now();
    const lastSubmitTime = this.data.lastSubmitTime;
    
    // 防重复点击：检查是否正在提交，或者距离上次提交时间小于2秒
    if (this.data.isSubmitting || (now - lastSubmitTime < 2000)) {
      if (this.data.isSubmitting) {
        wx.showToast({
          title: '正在提交中，请稍候...',
          icon: 'none',
          duration: 1500
        });
      } else {
        wx.showToast({
          title: '操作过于频繁，请稍后再试',
          icon: 'none',
          duration: 1500
        });
      }
      return;
    }
    
    if (!this.validateForm()) {
      return;
    }
    
    // 检查登录状态
    const app = getApp();
    if (!app.checkLogin()) {
      return;
    }
    
    // 立即更新状态，防止重复点击
    this.setData({
      isSubmitting: true,
      lastSubmitTime: now
    });
    
    // 显示加载中
    wx.showLoading({
      title: '发布中...',
      mask: true // 添加遮罩，防止点击穿透
    });
    
    // 准备数据
    const formData = this.data.formData;
    const publishData = {
      title: formData.title,
      category_id: formData.category_id,
      item_type: this.data.publishType, // 'lost' 或 'found'
      description: formData.description || '',
      location: formData.location,
      location_lat: formData.location_lat,
      location_lng: formData.location_lng,
      lost_found_time: formData.time,
      contact_phone: formData.phone,
      images: formData.images // 发送图片临时路径，后端需要处理图片上传
    };
    
    console.log('提交数据:', {
      publishData: publishData,
      lost_found_time: formData.time,
      currentTime: new Date().toISOString()
    });
    
    // 注意：这里发送的是本地临时文件路径
    // 实际应用中，后端需要将这些图片保存到服务器，并返回URL
    // 这里简化处理，直接发送临时路径
    
    // 调用后端API
    app.request({
      url: '/items',
      method: 'POST',
      data: publishData,
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      wx.hideLoading();
      
      // 发布成功
      wx.showToast({
        title: '发布成功',
        icon: 'success',
        duration: 2000
      });
      
      // 重置表单
      this.resetForm();
      
      // 跳转到首页
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/index/index'
        });
      }, 1500);
      
      this.setData({
        isSubmitting: false,
        lastSubmitTime: 0 // 重置时间戳，允许重新提交
      });
    })
    .catch(err => {
      wx.hideLoading();
      
      wx.showToast({
        title: err.message || '发布失败',
        icon: 'none',
        duration: 2000
      });
      
      this.setData({
        isSubmitting: false,
        lastSubmitTime: 0 // 重置时间戳，允许重新提交
      });
    });
  },
  
  // 加载物品分类列表
  loadCategories: function() {
    const app = getApp();
    const that = this;
    
    app.request({
      url: '/categories',
      method: 'GET',
      needAuth: false,
      showLoading: false
    })
    .then(res => {
      if (res.success && res.data) {
        that.setData({
          categories: res.data
        });
      }
    })
    .catch(err => {
      console.error('加载分类失败:', err);
      // 如果API调用失败，使用默认分类
      const defaultCategories = [
        { id: 1, name: '钱包', description: '钱包、卡包等' },
        { id: 2, name: '手机', description: '手机、平板等电子设备' },
        { id: 3, name: '钥匙', description: '钥匙、钥匙串等' },
        { id: 4, name: '证件', description: '身份证、学生证、驾驶证等' },
        { id: 5, name: '书包', description: '书包、背包、手提包等' },
        { id: 6, name: '电子产品', description: '电脑、相机、耳机等' },
        { id: 7, name: '书籍', description: '课本、笔记本、图书等' },
        { id: 8, name: '其他', description: '其他未分类物品' }
      ];
      that.setData({
        categories: defaultCategories
      });
    });
  },

  // 重置表单
  resetForm: function () {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    const mysqlTimeStr = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    const displayDate = `${year}-${month}-${day}`;
    const displayTime = `${hours}:${minutes}`;
    const selectedTimeDisplay = `${displayDate} ${displayTime}`;
    
    this.setData({
      selectedDate: displayDate,
      selectedTime: displayTime,
      selectedTimeDisplay: selectedTimeDisplay,
      formData: {
        title: '',
        category: '',
        category_id: null,
        location: '',
        location_lat: null,
        location_lng: null,
        time: mysqlTimeStr,
        phone: '',
        description: '',
        images: []
      },
      selectedCategoryIndex: -1,
      selectedLocationText: '点击选择位置',
      selectedMapLocation: null,
      markers: [],
      showMap: false
    });
  },

  // 取消发布
  onCancel: function () {
    wx.navigateBack();
  },

  // ==================== 内嵌地图功能 ====================
  
  // 切换地图显示
  toggleMap: function() {
    this.setData({
      showMap: !this.data.showMap
    });
    
    if (this.data.showMap && this.data.markers.length === 0) {
      // 如果地图刚显示且没有标记，使用当前位置
      this.getCurrentLocation();
    }
  },
  
  // 关闭地图
  closeMap: function() {
    this.setData({
      showMap: false
    });
  },
  
  // 获取当前位置
  getCurrentLocation: function() {
    const that = this;
    
    wx.getLocation({
      type: 'gcj02', // 高德地图坐标系
      success: function(res) {
        const longitude = res.longitude;
        const latitude = res.latitude;
        
        console.log('获取当前位置成功:', { longitude, latitude });
        
        // 更新地图中心
        that.setData({
          mapCenter: {
            longitude: longitude,
            latitude: latitude
          }
        });
        
        // 添加当前位置标记
        that.addMarker(longitude, latitude, '当前位置', true);
        
      },
      fail: function(err) {
        console.error('获取位置失败:', err);
        
        // 使用默认位置（北京）
        that.setData({
          mapCenter: {
            longitude: 116.397428,
            latitude: 39.90923
          }
        });
        
        // 添加默认位置标记
        that.addMarker(116.397428, 39.90923, '默认位置', true);
      }
    });
  },
  
  // 添加标记
  addMarker: function(longitude, latitude, title = '选择的位置', isCurrent = false) {
    // 移除图标路径，使用地图默认图标
    // 或者使用微信小程序内置的图标，这里我们移除iconPath让地图使用默认图标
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
      markers: markers,
      selectedMapLocation: isCurrent ? null : {
        longitude: longitude,
        latitude: latitude
      }
    });
  },
  
  // 地图点击事件
  onMapTap: function(e) {
    console.log('地图点击事件:', e);
    
    const longitude = e.detail.longitude;
    const latitude = e.detail.latitude;
    
    // 添加标记
    this.addMarker(longitude, latitude, '选择的位置', false);
    
    wx.showToast({
      title: '位置已选择',
      icon: 'success'
    });
  },
  
  // 标记点击事件
  onMarkerTap: function(e) {
    console.log('标记点击事件:', e);
    
    const markerId = e.markerId;
    const marker = this.data.markers.find(m => m.id === markerId);
    
    if (marker) {
      this.setData({
        selectedMapLocation: {
          longitude: marker.longitude,
          latitude: marker.latitude
        }
      });
    }
  },
  
  // 区域变化事件
  onRegionChange: function(e) {
    // 可以在这里处理地图拖动等事件
    console.log('区域变化事件:', e);
  },
  
  // 使用当前位置
  useCurrentLocation: function() {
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
          mapCenter: {
            longitude: longitude,
            latitude: latitude
          }
        });
        
        // 添加当前位置标记
        that.addMarker(longitude, latitude, '当前位置', true);
        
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
  
  
  // 清除地图选择
  clearMapLocation: function() {
    this.setData({
      selectedMapLocation: null,
      markers: this.data.markers.filter(marker => marker.id === 0) // 只保留当前位置标记
    });
    
    wx.showToast({
      title: '已清除选择',
      icon: 'success'
    });
  },
  
  // 清除位置（只清除经纬度，不清除手动填写的地址）
  clearLocation: function() {
    this.setData({
      'formData.location_lat': null,
      'formData.location_lng': null,
      locationMethod: null,
      showMap: false,
      selectedMapLocation: null,
      markers: [],
      hasLocation: false,
      locationDisplay: ''
    });
    
    wx.showToast({
      title: '位置信息已清除',
      icon: 'success'
    });
  },
  
  // ==================== 位置选择方式切换 ====================
  
  // 选择定位方式
  selectLocationMethod: function(e) {
    const method = e.currentTarget.dataset.method;
    
    // 如果点击的是当前已选中的方式，则取消选择
    if (this.data.locationMethod === method) {
      this.setData({
        locationMethod: null,
        showMap: false
      });
    } else {
      // 选择新的方式
      this.setData({
        locationMethod: method,
        showMap: method === 'map' ? true : false, // 地图选择：直接打开地图
        isGettingLocation: method === 'current' ? true : false // 当前位置：开始获取位置
      });
      
      // 如果选择地图方式，自动获取当前位置用于地图初始化
      if (method === 'map') {
        if (this.data.markers.length === 0) {
          this.getCurrentLocation();
        }
      }
      
      // 如果选择当前位置方式，直接获取位置
      if (method === 'current') {
        this.getCurrentLocationForForm();
      }
    }
  },
  
  // 获取当前位置（用于表单）
  getCurrentLocationForForm: function() {
    const that = this;
    
    this.setData({
      isGettingLocation: true
    });
    
    wx.showLoading({
      title: '获取位置中...',
    });
    
    wx.getLocation({
      type: 'gcj02', // 高德地图坐标系
      success: function(res) {
        wx.hideLoading();
        
        const longitude = res.longitude;
        const latitude = res.latitude;
        
        console.log('获取当前位置成功（用于表单）:', { longitude, latitude });
        
        // 更新表单数据 - 使用完整的setData确保页面更新
        that.setData({
          'formData.location_lng': longitude,
          'formData.location_lat': latitude,
          isGettingLocation: false,
          hasLocation: true,
          locationDisplay: `${longitude.toFixed(6)}, ${latitude.toFixed(6)}`
        }, function() {
          // setData完成后的回调，确保数据已更新
          console.log('页面数据更新完成，当前表单数据:', that.data.formData);
          console.log('经度值:', that.data.formData.location_lng);
          console.log('纬度值:', that.data.formData.location_lat);
          console.log('hasLocation:', that.data.hasLocation);
          console.log('locationDisplay:', that.data.locationDisplay);
          
          // 检查数据是否真的更新了
          console.log('检查数据更新状态:');
          console.log('- formData对象:', that.data.formData);
          console.log('- location_lng属性:', that.data.formData.location_lng);
          console.log('- location_lat属性:', that.data.formData.location_lat);
          console.log('- 数据类型:', typeof that.data.formData.location_lng, typeof that.data.formData.location_lat);
          
          // 检查WXML条件判断
          console.log('检查WXML条件判断:');
          console.log('- formData.location_lat !== null:', that.data.formData.location_lat !== null);
          console.log('- formData.location_lng !== null:', that.data.formData.location_lng !== null);
          console.log('- 条件组合结果:', that.data.formData.location_lat !== null && that.data.formData.location_lng !== null);
          console.log('- location_lat值:', that.data.formData.location_lat);
          console.log('- location_lng值:', that.data.formData.location_lng);
          console.log('- location_lat类型:', typeof that.data.formData.location_lat);
          console.log('- location_lng类型:', typeof that.data.formData.location_lng);
        });
        
        wx.showToast({
          title: '当前位置获取成功',
          icon: 'success'
        });
        
        console.log('当前位置保存完成:', {
          经度: longitude,
          纬度: latitude,
          表单数据: that.data.formData
        });
      },
      fail: function(err) {
        wx.hideLoading();
        
        that.setData({
          isGettingLocation: false
        });
        
        console.error('获取位置失败:', err);
        
        if (err.errMsg.includes('auth deny') || err.errMsg.includes('permission denied')) {
          // 权限被拒绝
          wx.showModal({
            title: '位置权限被拒绝',
            content: '需要位置权限才能获取当前位置。请在小程序设置中开启位置权限，或使用地图选择位置。',
            confirmText: '去设置',
            cancelText: '取消',
            success: function(res) {
              if (res.confirm) {
                wx.openSetting({
                  success: function(settingRes) {
                    console.log('打开设置结果:', settingRes);
                  }
                });
              }
            }
          });
        } else {
          wx.showToast({
            title: '获取位置失败，请重试',
            icon: 'none'
          });
        }
      }
    });
  },
  
  // 修改确认选择地图位置函数，确保只有在地图方式下才能使用
  confirmMapLocation: function() {
    // 检查是否选择了地图方式
    if (this.data.locationMethod !== 'map') {
      wx.showToast({
        title: '请先选择"地图选择"方式',
        icon: 'none'
      });
      return;
    }
    
    if (!this.data.selectedMapLocation) {
      wx.showToast({
        title: '请先在地图上选择位置',
        icon: 'none'
      });
      return;
    }
    
    const longitude = this.data.selectedMapLocation.longitude;
    const latitude = this.data.selectedMapLocation.latitude;
    
    // 更新表单数据 - 使用完整的setData确保页面更新
    this.setData({
      'formData.location_lng': longitude,
      'formData.location_lat': latitude,
      showMap: false,
      hasLocation: true,
      locationDisplay: `${longitude.toFixed(6)}, ${latitude.toFixed(6)}`
    }, function() {
      // setData完成后的回调，确保数据已更新
      console.log('地图位置选择 - 页面数据更新完成，当前表单数据:', this.data.formData);
      console.log('经度值:', this.data.formData.location_lng);
      console.log('纬度值:', this.data.formData.location_lat);
      console.log('hasLocation:', this.data.hasLocation);
      console.log('locationDisplay:', this.data.locationDisplay);
    }.bind(this));
    
    wx.showToast({
      title: '位置选择成功',
      icon: 'success'
    });
    
    console.log('地图位置选择完成:', {
      经度: longitude,
      纬度: latitude,
      表单数据: this.data.formData
    });
  },
  
  // 修改重置表单函数，重置位置选择相关状态
  resetForm: function () {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    const mysqlTimeStr = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    const displayDate = `${year}-${month}-${day}`;
    const displayTime = `${hours}:${minutes}`;
    const selectedTimeDisplay = `${displayDate} ${displayTime}`;
    
    this.setData({
      selectedDate: displayDate,
      selectedTime: displayTime,
      selectedTimeDisplay: selectedTimeDisplay,
      formData: {
        title: '',
        category: '',
        category_id: null,
        location: '',
        location_lat: null,
        location_lng: null,
        time: mysqlTimeStr,
        phone: '',
        description: '',
        images: []
      },
      selectedCategoryIndex: -1,
      locationMethod: null,
      isGettingLocation: false,
      showMap: false,
      selectedMapLocation: null,
      markers: []
    });
  }
});
