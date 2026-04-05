// pages/admin/category/category.js
Page({
  data: {
    // 分类列表
    categories: [
      {
        id: 1,
        name: '钱包',
        createTime: '2026-01-20 10:30',
        updateTime: '2026-01-25 14:20'
      },
      {
        id: 2,
        name: '手机',
        createTime: '2026-01-19 09:15',
        updateTime: '2026-01-24 16:45'
      },
      {
        id: 3,
        name: '钥匙',
        createTime: '2026-01-18 14:30',
        updateTime: '2026-01-23 11:10'
      },
      {
        id: 4,
        name: '证件',
        createTime: '2026-01-17 16:20',
        updateTime: '2026-01-22 09:30'
      },
      {
        id: 5,
        name: '书包',
        createTime: '2026-01-16 11:45',
        updateTime: '2026-01-21 15:20'
      }
    ],
    
    // 新增分类表单
    newCategory: {
      name: ''
    },
    
    // 是否显示新增表单
    showAddForm: false,
    
    // 搜索关键词
    searchKeyword: ''
  },

  onLoad: function () {
    // 页面加载时获取分类数据
    this.getCategories();
  },

  // 获取分类数据
  getCategories: function () {
    // 这里应该调用API获取分类数据
    // 暂时使用模拟数据
    console.log('获取分类数据');
  },

  // 输入分类名称
  onCategoryNameInput: function (e) {
    this.setData({
      'newCategory.name': e.detail.value
    });
  },

  // 显示/隐藏新增表单
  toggleAddForm: function () {
    this.setData({
      showAddForm: !this.data.showAddForm,
      'newCategory.name': ''
    });
  },

  // 添加分类
  addCategory: function () {
    const name = this.data.newCategory.name.trim();
    
    if (!name) {
      wx.showToast({
        title: '请输入分类名称',
        icon: 'none'
      });
      return;
    }
    
    // 检查是否已存在
    const exists = this.data.categories.some(cat => cat.name === name);
    if (exists) {
      wx.showToast({
        title: '分类已存在',
        icon: 'none'
      });
      return;
    }
    
    // 显示加载中
    wx.showLoading({
      title: '添加中...',
    });
    
    // 模拟API调用
    setTimeout(() => {
      const now = new Date().toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).replace(/\//g, '-');
      
      const newCategory = {
        id: Date.now(),
        name: name,
        createTime: now,
        updateTime: now
      };
      
      // 添加到列表
      const categories = [newCategory, ...this.data.categories];
      
      this.setData({
        categories: categories,
        showAddForm: false,
        'newCategory.name': ''
      });
      
      wx.hideLoading();
      wx.showToast({
        title: '添加成功',
        icon: 'success'
      });
    }, 1000);
  },

  // 删除分类
  deleteCategory: function (e) {
    const id = e.currentTarget.dataset.id;
    const category = this.data.categories.find(cat => cat.id === id);
    
    if (!category) return;
    
    wx.showModal({
      title: '确认删除',
      content: `确定要删除分类"${category.name}"吗？`,
      success: (res) => {
        if (res.confirm) {
          // 显示加载中
          wx.showLoading({
            title: '删除中...',
          });
          
          // 模拟API调用
          setTimeout(() => {
            const categories = this.data.categories.filter(cat => cat.id !== id);
            
            this.setData({
              categories: categories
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

  // 搜索分类
  onSearchInput: function (e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  // 获取过滤后的分类列表
  getFilteredCategories: function () {
    const keyword = this.data.searchKeyword.trim().toLowerCase();
    
    if (!keyword) {
      return this.data.categories;
    }
    
    return this.data.categories.filter(category => 
      category.name.toLowerCase().includes(keyword)
    );
  }
});
