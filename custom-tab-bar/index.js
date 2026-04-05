// custom-tab-bar/index.js
Component({
  data: {
    selected: 0,
    color: "#999999",
    selectedColor: "#4a90e2",
    list: [
      {
        pagePath: "/pages/index/index",
        text: "🏠首页",
        iconPath: "",
        selectedIconPath: ""
      },
      {
        pagePath: "/pages/publish/publish",
        text: "✏️发布",
        iconPath: "",
        selectedIconPath: ""
      },
      {
        pagePath: "/pages/message/message",
        text: "💭消息",
        iconPath: "",
        selectedIconPath: ""
      },
      {
        pagePath: "/pages/profile/profile",
        text: "👤我的",
        iconPath: "",
        selectedIconPath: ""
      }
    ]
  },

  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset;
      const url = data.path;
      
      // 更新选中状态
      this.setData({
        selected: data.index
      });
      
      // 跳转到对应页面
      wx.switchTab({ url });
    }
  }
})
