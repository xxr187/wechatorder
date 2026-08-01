// app.js
App({
  onLaunch() {
    console.log('App Launch')
    
    // 初始化云开发
    if (wx.cloud) {
      wx.cloud.init({
        env: 'cloud1-d8gr1tbn9bac1a51d', // 请替换为你的云开发环境ID
        traceUser: true
      })
      console.log('云开发初始化成功')
    } else {
      console.warn('请使用 2.2.3 或以上的基础库以使用云能力')
    }
  },

  onShow() {
    console.log('App Show')
  },

  onHide() {
    console.log('App Hide')
  },

  globalData: {
    userInfo: null,
    cloudReady: false
  }
})