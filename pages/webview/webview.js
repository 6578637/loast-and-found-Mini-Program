// pages/webview/webview.js
Page({
  data: {
    url: ''
  },

  onLoad: function (options) {
    console.log('webview页面参数:', options);
    
    if (options.url) {
      // 解码URL
      const decodedUrl = decodeURIComponent(options.url);
      console.log('加载URL:', decodedUrl);
      
      this.setData({
        url: decodedUrl
      });
    } else {
      // 默认加载地图页面
      this.setData({
        url: 'http://localhost:3000/map.html'
      });
    }
  },

  onMessage: function (e) {
    console.log('=== 收到H5页面消息 ===');
    console.log('完整消息详情:', e.detail);
    console.log('消息类型:', typeof e.detail);
    console.log('消息数据:', e.detail.data);
    
    // H5页面发送的是数组格式：data: [messageData]
    const messageArray = e.detail.data;
    
    if (messageArray && messageArray.length > 0) {
      const messageData = messageArray[0];
      console.log('解析后的消息数据:', messageData);
      console.log('消息数据类型:', typeof messageData);
      console.log('消息数据内容:', JSON.stringify(messageData));
      
      if (messageData && messageData.action === 'locationSelected') {
        console.log('检测到位置选择消息');
        this.handleLocationData(messageData);
      } else {
        console.error('消息格式错误或action不正确:', messageData);
      }
    } else {
      console.error('消息数组为空或格式错误:', e.detail);
    }
  },
  
  // 处理位置数据
  handleLocationData: function(messageData) {
    console.log('开始处理位置数据:', messageData);
    
    // 安全检查
    if (!messageData) {
      console.error('messageData为空，无法处理');
      return;
    }
    
    if (messageData.action !== 'locationSelected') {
      console.error('消息action不正确:', messageData.action);
      return;
    }
    
    if (!messageData.location) {
      console.error('消息缺少location字段');
      return;
    }
    
    if (typeof messageData.location.lng === 'undefined' || typeof messageData.location.lat === 'undefined') {
      console.error('location字段缺少经纬度:', messageData.location);
      return;
    }
    
    console.log('位置数据验证通过:', {
      lng: messageData.location.lng,
      lat: messageData.location.lat,
      address: messageData.location.address
    });
    
    // 获取事件通道
    const eventChannel = this.getOpenerEventChannel();
    
    if (eventChannel) {
      console.log('通过事件通道发送消息给父页面');
      // 通过事件通道发送消息给父页面
      eventChannel.emit('locationSelected', messageData);
    } else {
      console.log('事件通道不可用，尝试通过页面栈传递');
      // 备用方案：通过页面栈传递
      const pages = getCurrentPages();
      console.log('页面栈:', pages);
      console.log('页面栈长度:', pages.length);
      
      if (pages.length >= 2) {
        const prevPage = pages[pages.length - 2]; // 上一个页面
        console.log('上一个页面:', prevPage);
        
        if (prevPage && prevPage.handleLocationSelected) {
          console.log('调用父页面的handleLocationSelected函数');
          prevPage.handleLocationSelected(messageData);
        } else {
          console.error('找不到上一个页面或handleLocationSelected函数');
        }
      } else {
        console.error('页面栈深度不足，无法获取上一个页面');
      }
    }
    
    // 延迟返回，确保消息已传递
    setTimeout(() => {
      console.log('开始返回上一页');
      wx.navigateBack({
        success: function() {
          console.log('返回上一页成功');
        },
        fail: function(err) {
          console.error('返回上一页失败:', err);
        }
      });
    }, 500);
  },
  
  // 监听页面显示事件，检查URL参数
  onShow: function() {
    console.log('webview页面显示');
    
    // 检查当前URL是否有参数
    const currentUrl = this.data.url;
    console.log('当前URL:', currentUrl);
    
    // 解析URL参数
    if (currentUrl && currentUrl.includes('?')) {
      const urlParams = new URLSearchParams(currentUrl.split('?')[1]);
      const lng = urlParams.get('lng');
      const lat = urlParams.get('lat');
      
      if (lng && lat) {
        console.log('从URL参数中解析到经纬度:', { lng, lat });
        
        const messageData = {
          action: 'locationSelected',
          location: {
            lng: parseFloat(lng),
            lat: parseFloat(lat),
            address: `位置(${parseFloat(lng).toFixed(6)}, ${parseFloat(lat).toFixed(6)})`
          }
        };
        
        this.handleLocationData(messageData);
      }
    }
    
    // 监听hash变化
    this.checkHashChange();
  },
  
  // 检查hash变化
  checkHashChange: function() {
    console.log('检查hash变化');
    
    // 初始检查
    this.processHashData();
    
    // 设置定时器检查hash变化
    this.hashCheckTimer = setInterval(() => {
      this.processHashData();
    }, 500);
  },
  
  // 处理hash数据
  processHashData: function() {
    const currentHash = window.location.hash;
    console.log('当前hash:', currentHash);
    
    if (currentHash && currentHash.includes('location=')) {
      console.log('检测到hash数据:', currentHash);
      
      try {
        const hashPart = currentHash.split('location=')[1];
        if (!hashPart) {
          console.error('hash数据格式错误，没有location参数值');
          return;
        }
        
        const decodedData = decodeURIComponent(hashPart);
        console.log('解码后的数据:', decodedData);
        
        const messageData = JSON.parse(decodedData);
        console.log('从hash解析的数据:', messageData);
        
        // 安全检查
        if (!messageData) {
          console.error('解析的messageData为空');
          return;
        }
        
        if (messageData.action !== 'locationSelected') {
          console.error('消息action不正确:', messageData.action);
          return;
        }
        
        if (!messageData.location) {
          console.error('消息缺少location字段');
          return;
        }
        
        if (typeof messageData.location.lng === 'undefined' || typeof messageData.location.lat === 'undefined') {
          console.error('location字段缺少经纬度:', messageData.location);
          return;
        }
        
        console.log('hash数据验证通过，开始处理');
        this.handleLocationData(messageData);
        
        // 清除hash
        window.location.hash = '';
        
      } catch (error) {
        console.error('解析hash数据失败:', error);
        console.error('错误详情:', error.message, error.stack);
      }
    }
  },
  
  // 处理H5页面通过evalJS发送的消息
  handleLocationMessage: function(messageData) {
    console.log('收到evalJS消息:', messageData);
    this.handleLocationData(messageData);
  },

  onUnload: function() {
    console.log('webview页面卸载');
    
    // 清理定时器
    if (this.hashCheckTimer) {
      clearInterval(this.hashCheckTimer);
      this.hashCheckTimer = null;
    }
  },

  onError: function (e) {
    console.error('webview加载错误:', e);
    
    wx.showToast({
      title: '页面加载失败',
      icon: 'none'
    });
  }
});
