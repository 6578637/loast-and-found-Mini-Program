// pages/admin/user/user.js
Page({
  data: {
    // 搜索关键词
    searchKeyword: '',
    
    // 用户列表
    users: [
      {
        id: 1,
        username: '张三',
        phone: '13800138001',
        email: 'zhangsan@example.com',
        registerTime: '2026-01-20 10:30',
        lastLogin: '2026-01-26 09:15'
      },
      {
        id: 2,
        username: '李四',
        phone: '13800138002',
        email: 'lisi@example.com',
        registerTime: '2026-01-19 14:20',
        lastLogin: '2026-01-25 16:45'
      },
      {
        id: 3,
        username: '王五',
        phone: '13800138003',
        email: 'wangwu@example.com',
        registerTime: '2026-01-18 09:15',
        lastLogin: '2026-01-24 11:30'
      }
    ],
    
    // 当前选中的用户
    selectedUser: null
  },

  onLoad: function () {
    // 页面加载时获取用户数据
    this.getUsers();
  },

  // 获取用户数据
  getUsers: function () {
    // 这里应该调用API获取用户数据
    console.log('获取用户数据');
  },

  // 搜索输入
  onSearchInput: function (e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  // 查看用户详情
  viewUserDetail: function (e) {
    const id = e.currentTarget.dataset.id;
    const user = this.data.users.find(user => user.id === id);
    
    this.setData({
      selectedUser: user
    });
  },

  // 删除用户
  deleteUser: function (e) {
    const id = e.currentTarget.dataset.id;
    const user = this.data.users.find(user => user.id === id);
    
    if (!user) return;
    
    wx.showModal({
      title: '确认删除',
      content: `确定要删除用户"${user.username}"吗？`,
      success: (res) => {
        if (res.confirm) {
          // 显示加载中
          wx.showLoading({
            title: '删除中...',
          });
          
          // 模拟API调用
          setTimeout(() => {
            const users = this.data.users.filter(user => user.id !== id);
            
            this.setData({
              users: users,
              selectedUser: null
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

  // 获取过滤后的用户列表
  getFilteredUsers: function () {
    const keyword = this.data.searchKeyword.trim().toLowerCase();
    
    if (!keyword) {
      return this.data.users;
    }
    
    return this.data.users.filter(user => 
      user.username.toLowerCase().includes(keyword) ||
      user.phone.includes(keyword) ||
      user.email.toLowerCase().includes(keyword)
    );
  }
});
