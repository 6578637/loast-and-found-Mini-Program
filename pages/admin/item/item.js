// pages/admin/item/item.js
Page({
  data: {
    // 搜索条件
    searchKeyword: '',
    searchCategory: '',
    
    // 物品列表
    items: [
      {
        id: 1,
        title: '黑色钱包',
        category: '钱包',
        user: '张三',
        publishTime: '2026-01-25 14:30',
        status: '在架',
        images: ['/images/sample1.jpg']
      },
      {
        id: 2,
        title: '苹果耳机',
        category: '电子产品',
        user: '李四',
        publishTime: '2026-01-25 12:15',
        status: '下架',
        images: ['/images/sample2.jpg']
      }
    ],
    
    // 分类选项
    categories: ['钱包', '手机', '钥匙', '证件', '书包', '电子产品', '书籍', '其他'],
    
    // 当前选中的物品
    selectedItem: null
  },

  onLoad: function () {
    // 页面加载时获取物品数据
    this.getItems();
  },

  // 获取物品数据
  getItems: function () {
    // 这里应该调用API获取物品数据
    console.log('获取物品数据');
  },

  // 搜索输入
  onSearchInput: function (e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  // 选择分类
  onCategoryChange: function (e) {
    const index = e.detail.value;
    this.setData({
      searchCategory: this.data.categories[index]
    });
  },

  // 查看物品详情
  viewItemDetail: function (e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.items.find(item => item.id === id);
    
    this.setData({
      selectedItem: item
    });
  },

  // 删除物品
  deleteItem: function (e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.items.find(item => item.id === id);
    
    if (!item) return;
    
    wx.showModal({
      title: '确认删除',
      content: `确定要删除物品"${item.title}"吗？`,
      success: (res) => {
        if (res.confirm) {
          // 显示加载中
          wx.showLoading({
            title: '删除中...',
          });
          
          // 模拟API调用
          setTimeout(() => {
            const items = this.data.items.filter(item => item.id !== id);
            
            this.setData({
              items: items,
              selectedItem: null
            });
            
            wx.hideLoading();
            wx.showToast({
              title: '删除成功',
              icon: 'success'
            });
          }, 1000);
        }
      }
    });
  },

  // 切换物品状态
  toggleItemStatus: function (e) {
    const id = e.currentTarget.dataset.id;
    const index = this.data.items.findIndex(item => item.id === id);
    
    if (index === -1) return;
    
    const key = `items[${index}].status`;
    const newStatus = this.data.items[index].status === '在架' ? '下架' : '在架';
    
    this.setData({
      [key]: newStatus
    });
    
    wx.showToast({
      title: `已${newStatus === '在架' ? '上架' : '下架'}`,
      icon: 'success'
    });
  },

  // 获取过滤后的物品列表
  getFilteredItems: function () {
    const keyword = this.data.searchKeyword.trim().toLowerCase();
    const category = this.data.searchCategory;
    
    return this.data.items.filter(item => {
      const matchesKeyword = !keyword || 
        item.title.toLowerCase().includes(keyword) || 
        item.user.toLowerCase().includes(keyword);
      
      const matchesCategory = !category || item.category === category;
      
      return matchesKeyword && matchesCategory;
    });
  }
});
