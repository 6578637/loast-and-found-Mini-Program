// pages/profile/myitems/myitems.js
const app = getApp();

Page({
  data: {
    // 用户信息
    userInfo: null,
    isLoggedIn: false,
    
    // 物品列表
    items: [],
    loading: false,
    hasMore: true,
    page: 1,
    limit: 10,
    
    // 筛选条件
    filterType: 'all', // all, lost, found
    filterStatus: 'all', // all, pending, processing, completed, closed
    
    // 状态选项
    statusOptions: [
      { value: 'pending', label: '待处理', color: '#ff9800' },
      { value: 'processing', label: '处理中', color: '#2196f3' },
      { value: 'completed', label: '已完成', color: '#4caf50' },
      { value: 'closed', label: '已关闭', color: '#9e9e9e' }
    ],
    
    // 物品类型选项
    typeOptions: [
      { value: 'all', label: '全部类型' },
      { value: 'lost', label: '寻物启事' },
      { value: 'found', label: '失物招领' }
    ],
    
    // 状态筛选选项
    statusFilterOptions: [
      { value: 'all', label: '全部状态' },
      { value: 'pending', label: '待处理' },
      { value: 'processing', label: '处理中' },
      { value: 'completed', label: '已完成' },
      { value: 'closed', label: '已关闭' }
    ],
    
    // 当前正在更新的物品ID
    updatingItemId: null,
    
    // Picker的值和显示文本
    typePickerValue: 0,
    statusPickerValue: 0,
    typeDisplayText: '全部类型',
    statusDisplayText: '全部状态'
  },

  onLoad: function () {
    // 检查登录状态
    this.checkLoginStatus();
    // 计算初始的picker值
    this.calculatePickerValues();
  },

  onShow: function () {
    // 页面显示时刷新数据
    this.checkLoginStatus();
    if (this.data.isLoggedIn) {
      this.refreshItems();
    }
    // 重新计算picker值
    this.calculatePickerValues();
  },

  // 检查登录状态
  checkLoginStatus: function () {
    const userInfo = app.globalData.userInfo;
    const isLoggedIn = !!userInfo;
    
    this.setData({
      userInfo: userInfo,
      isLoggedIn: isLoggedIn
    });
    
    // 如果未登录，跳转到登录页面
    if (!isLoggedIn) {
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

  // 刷新物品列表
  refreshItems: function () {
    this.setData({
      page: 1,
      items: [],
      hasMore: true
    });
    this.loadItems();
  },

  // 加载物品列表
  loadItems: function () {
    if (this.data.loading || !this.data.hasMore || !this.data.isLoggedIn) {
      return;
    }
    
    this.setData({ loading: true });
    
    const userId = this.data.userInfo?.id;
    const { page, limit, filterType, filterStatus } = this.data;
    
    // 调试：打印用户信息和参数
    console.log('加载物品列表 - 用户信息:', this.data.userInfo);
    console.log('加载物品列表 - 用户ID:', userId);
    console.log('加载物品列表 - 筛选条件:', { filterType, filterStatus, page, limit });
    
    if (!userId) {
      console.error('用户ID不存在，无法加载物品');
      wx.showToast({
        title: '用户信息错误',
        icon: 'none'
      });
      this.setData({ loading: false });
      return;
    }
    
    // 构建查询参数
    let params = `page=${page}&limit=${limit}`;
    if (filterType !== 'all') {
      params += `&item_type=${filterType}`;
    }
    if (filterStatus !== 'all') {
      params += `&status=${filterStatus}`;
    }
    
    const apiUrl = `/items/user/${userId}?${params}`;
    console.log('加载物品列表 - API URL:', apiUrl);
    
    app.request({
      url: apiUrl,
      method: 'GET',
      needAuth: true,
      showLoading: false
    })
    .then(res => {
      console.log('加载物品列表 - API响应:', res);
      
      // 根据API实际返回的结构解析数据
      // API返回格式: { success: true, data: [...], pagination: {...} }
      const newItems = res.data || [];  // res.data 就是物品数组
      const total = res.pagination?.total || 0;
      
      console.log('加载物品列表 - 新物品数量:', newItems.length);
      console.log('加载物品列表 - 总物品数:', total);
      console.log('加载物品列表 - 新物品:', newItems);
      
      // 处理物品数据，添加状态显示信息
      const processedItems = newItems.map(item => {
        const statusOption = this.data.statusOptions.find(opt => opt.value === item.status) || 
                           { label: '未知', color: '#9e9e9e' };
        return {
          ...item,
          statusLabel: statusOption.label,
          statusColor: statusOption.color,
          formattedTime: this.formatTime(item.lost_found_time),
          formattedCreateTime: this.formatTime(item.create_time)
        };
      });
      
      const allItems = this.data.items.concat(processedItems);
      const hasMore = allItems.length < total;
      
      console.log('加载物品列表 - 处理后物品数量:', processedItems.length);
      console.log('加载物品列表 - 所有物品数量:', allItems.length);
      console.log('加载物品列表 - 是否有更多:', hasMore);
      
      this.setData({
        items: allItems,
        loading: false,
        hasMore: hasMore,
        page: page + 1
      });
    })
    .catch(err => {
      console.error('加载物品列表失败:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    });
  },

  // 格式化时间
  formatTime: function (timeStr) {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    const now = new Date();
    const diff = now - date;
    
    // 如果是今天
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    
    // 如果是昨天
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return '昨天 ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    
    // 其他情况
    return date.toLocaleDateString('zh-CN');
  },

  // 计算picker的值和显示文本
  calculatePickerValues: function () {
    const { filterType, filterStatus, typeOptions, statusFilterOptions } = this.data;
    
    // 计算类型picker的值
    let typePickerValue = 0;
    for (let i = 0; i < typeOptions.length; i++) {
      if (typeOptions[i].value === filterType) {
        typePickerValue = i;
        break;
      }
    }
    
    // 计算状态picker的值
    let statusPickerValue = 0;
    for (let i = 0; i < statusFilterOptions.length; i++) {
      if (statusFilterOptions[i].value === filterStatus) {
        statusPickerValue = i;
        break;
      }
    }
    
    // 计算显示的文本
    let typeDisplayText = '全部类型';
    for (let i = 0; i < typeOptions.length; i++) {
      if (typeOptions[i].value === filterType) {
        typeDisplayText = typeOptions[i].label;
        break;
      }
    }
    
    let statusDisplayText = '全部状态';
    for (let i = 0; i < statusFilterOptions.length; i++) {
      if (statusFilterOptions[i].value === filterStatus) {
        statusDisplayText = statusFilterOptions[i].label;
        break;
      }
    }
    
    this.setData({
      typePickerValue: typePickerValue,
      statusPickerValue: statusPickerValue,
      typeDisplayText: typeDisplayText,
      statusDisplayText: statusDisplayText
    });
  },

  // 筛选类型变化
  onTypeFilterChange: function (e) {
    const index = e.detail.value;
    const filterType = this.data.typeOptions[index].value;
    this.setData({ filterType }, () => {
      this.calculatePickerValues();
      this.refreshItems();
    });
  },

  // 筛选状态变化
  onStatusFilterChange: function (e) {
    const index = e.detail.value;
    const filterStatus = this.data.statusFilterOptions[index].value;
    this.setData({ filterStatus }, () => {
      this.calculatePickerValues();
      this.refreshItems();
    });
  },

  // 更新物品状态
  updateItemStatus: function (e) {
    const { itemid, currentstatus } = e.currentTarget.dataset;
    const item = this.data.items.find(item => item.id == itemid);
    
    if (!item) return;
    
    // 显示状态选择器
    const statusOptions = this.data.statusOptions;
    const optionLabels = statusOptions.map(opt => opt.label);
    
    wx.showActionSheet({
      itemList: optionLabels,
      success: (res) => {
        const selectedStatus = statusOptions[res.tapIndex].value;
        
        // 如果状态没有变化，不执行更新
        if (selectedStatus === currentstatus) {
          return;
        }
        
        // 确认更新
        wx.showModal({
          title: '确认更新状态',
          content: `确定要将状态从"${this.getStatusLabel(currentstatus)}"改为"${this.getStatusLabel(selectedStatus)}"吗？`,
          success: (modalRes) => {
            if (modalRes.confirm) {
              this.doUpdateItemStatus(itemid, selectedStatus);
            }
          }
        });
      }
    });
  },

  // 获取状态标签
  getStatusLabel: function (status) {
    const option = this.data.statusOptions.find(opt => opt.value === status);
    return option ? option.label : '未知';
  },

  // 执行状态更新
  doUpdateItemStatus: function (itemId, newStatus) {
    this.setData({ updatingItemId: itemId });
    
    console.log('更新状态 - 物品ID:', itemId);
    console.log('更新状态 - 新状态:', newStatus);
    
    // 构建更新数据
    const updateData = {
      status: newStatus
    };
    
    console.log('更新状态 - 发送的数据:', updateData);
    
    app.request({
      url: `/items/${itemId}`,
      method: 'PUT',
      needAuth: true,
      data: updateData,
      showLoading: true
    })
    .then(res => {
      console.log('更新状态成功:', res);
      wx.showToast({
        title: '状态更新成功',
        icon: 'success'
      });
      
      // 更新本地数据
      const items = this.data.items.map(item => {
        if (item.id == itemId) {
          const statusOption = this.data.statusOptions.find(opt => opt.value === newStatus) || 
                             { label: '未知', color: '#9e9e9e' };
          return {
            ...item,
            status: newStatus,
            statusLabel: statusOption.label,
            statusColor: statusOption.color
          };
        }
        return item;
      });
      
      this.setData({
        items: items,
        updatingItemId: null
      });
    })
    .catch(err => {
      console.error('更新状态失败:', err);
      console.error('更新状态失败详情:', err);
      wx.showToast({
        title: '更新失败: ' + (err.message || '未知错误'),
        icon: 'none'
      });
      this.setData({ updatingItemId: null });
    });
  },

  // 查看物品详情
  viewItemDetail: function (e) {
    const itemId = e.currentTarget.dataset.itemid;
    wx.navigateTo({
      url: `/pages/index/index?id=${itemId}`
    });
  },

  // 编辑物品
  editItem: function (e) {
    const itemId = e.currentTarget.dataset.itemid;
    wx.showToast({
      title: '编辑功能开发中',
      icon: 'none'
    });
  },

  // 删除物品
  deleteItem: function (e) {
    const itemId = e.currentTarget.dataset.itemid;
    const item = this.data.items.find(item => item.id == itemId);
    
    if (!item) return;
    
    wx.showModal({
      title: '确认删除',
      content: `确定要删除"${item.title}"吗？`,
      success: (res) => {
        if (res.confirm) {
          this.doDeleteItem(itemId);
        }
      }
    });
  },

  // 执行删除
  doDeleteItem: function (itemId) {
    app.request({
      url: `/items/${itemId}`,
      method: 'DELETE',
      needAuth: true
    })
    .then(res => {
      wx.showToast({
        title: '删除成功',
        icon: 'success'
      });
      
      // 从列表中移除
      const items = this.data.items.filter(item => item.id != itemId);
      this.setData({ items: items });
    })
    .catch(err => {
      console.error('删除失败:', err);
      wx.showToast({
        title: '删除失败',
        icon: 'none'
      });
    });
  },

  // 下拉刷新
  onPullDownRefresh: function () {
    this.refreshItems();
    setTimeout(() => {
      wx.stopPullDownRefresh();
    }, 1000);
  },

  // 上拉加载更多
  onReachBottom: function () {
    if (this.data.hasMore && !this.data.loading) {
      this.loadItems();
    }
  },

  // 返回上一页
  goBack: function () {
    wx.navigateBack();
  }
});
