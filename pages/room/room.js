// pages/room/room.js
const cloudDB = require('../../utils/cloudDB')

Page({
  data: {
    roomId: '',
    roomDocId: '',
    hostId: '',
    roomStatus: 'waiting',
    userList: [],
    maxPlayers: 10,
    currentUserId: '',
    readyPlayers: [],
    roomWatcher: null,
    refreshTimer: null
  },

  onLoad() {
    this.loadData()
    this.startWatching()
    // 开启自动刷新
    this.startAutoRefresh()
  },

  onUnload() {
    this.stopWatching()
  },

  loadData() {
    const user = wx.getStorageSync('user')
    if (user) {
      this.setData({
        currentUserId: JSON.parse(user).id
      })
    }

    const roomId = wx.getStorageSync('current_room')
    const roomDocId = wx.getStorageSync('current_room_doc_id')
    
    if (roomId) {
      this.setData({
        roomId: roomId,
        roomDocId: roomDocId
      })
      this.loadRoomData()
    } else {
      wx.showToast({ title: '房间信息丢失', icon: 'none' })
      setTimeout(() => {
        wx.redirectTo({ url: '/pages/index/index' })
      }, 1500)
    }
  },

  async loadRoomData() {
    try {
      const room = await cloudDB.getRoom(this.data.roomId)
      if (room) {
        this.setData({
          hostId: room.hostId,
          roomStatus: room.status,
          userList: room.users || [],
          maxPlayers: room.maxPlayers || 10,
          readyPlayers: room.readyPlayers || []
        })
        return Promise.resolve()
      } else {
        wx.showToast({ title: '房间不存在', icon: 'none' })
        setTimeout(() => {
          wx.redirectTo({ url: '/pages/index/index' })
        }, 1500)
        return Promise.reject()
      }
    } catch (err) {
      console.error('加载房间数据失败:', err)
      return Promise.reject(err)
    }
  },

  startWatching() {
    // 监听房间变化
    this.data.roomWatcher = cloudDB.watchRoom(this.data.roomId, (snapshot) => {
      console.log('房间数据变化:', snapshot)
      
      // 优先使用 docs 中的最新完整数据
      if (snapshot.docs && snapshot.docs.length > 0) {
        const room = snapshot.docs[0]
        console.log('更新房间数据:', room)
        this.setData({
          userList: room.users || [],
          roomStatus: room.status || 'waiting',
          readyPlayers: room.readyPlayers || [],
          hostId: room.hostId || this.data.hostId
        })
        
        // 检查是否游戏已开始
        if (room.status === 'playing') {
          wx.showToast({ title: '游戏开始！', icon: 'success' })
          setTimeout(() => {
            wx.redirectTo({ url: '/pages/game/game' })
          }, 1000)
        }
        return
      }
      
      // 备用：从 docChanges 获取更新字段
      if (snapshot.docChanges && snapshot.docChanges.length > 0) {
        const change = snapshot.docChanges[0]
        if (change.dataType === 'update') {
          // 从 updatedFields 获取更新的字段
          const updatedFields = change.updatedFields
          const currentData = {}
          
          if (updatedFields.users !== undefined) {
            currentData.userList = updatedFields.users
          }
          if (updatedFields.status !== undefined) {
            currentData.roomStatus = updatedFields.status
            if (updatedFields.status === 'playing') {
              wx.showToast({ title: '游戏开始！', icon: 'success' })
              setTimeout(() => {
                wx.redirectTo({ url: '/pages/game/game' })
              }, 1000)
            }
          }
          if (updatedFields.readyPlayers !== undefined) {
            currentData.readyPlayers = updatedFields.readyPlayers
          }
          if (updatedFields.hostId !== undefined) {
            currentData.hostId = updatedFields.hostId
          }
          
          if (Object.keys(currentData).length > 0) {
            this.setData(currentData)
          }
        } else if (change.dataType === 'remove') {
          wx.showToast({ title: '房间已解散', icon: 'none' })
          setTimeout(() => {
            wx.redirectTo({ url: '/pages/index/index' })
          }, 1500)
        }
      }
    })
  },

  stopWatching() {
    if (this.data.roomWatcher) {
      this.data.roomWatcher.close()
    }
    // 清除定时刷新
    if (this.data.refreshTimer) {
      clearInterval(this.data.refreshTimer)
    }
  },

  // 手动刷新房间数据
  handleRefresh() {
    wx.showLoading({ title: '刷新中...' })
    this.loadRoomData().then(() => {
      wx.hideLoading()
      wx.showToast({ title: '已刷新', icon: 'success' })
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '刷新失败', icon: 'none' })
    })
  },

  // 开启定时刷新（每3秒刷新一次，作为监听的补充）
  startAutoRefresh() {
    if (this.data.refreshTimer) {
      clearInterval(this.data.refreshTimer)
    }
    this.data.refreshTimer = setInterval(() => {
      this.loadRoomData()
    }, 3000)
  },

  isReady(userId) {
    return this.data.readyPlayers.indexOf(userId) > -1
  },

  async toggleReady() {
    const userId = this.data.currentUserId
    const readyPlayers = this.data.readyPlayers.slice()
    const index = readyPlayers.indexOf(userId)
    
    if (index > -1) {
      readyPlayers.splice(index, 1)
    } else {
      readyPlayers.push(userId)
    }
    
    try {
      await cloudDB.updateRoom(this.data.roomId, { readyPlayers: readyPlayers })
      this.setData({ readyPlayers: readyPlayers })
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' })
      console.error('更新准备状态失败:', err)
    }
  },

  async handleStartGame() {
    if (this.data.userList.length < 2) {
      wx.showToast({ title: '至少需要2名玩家', icon: 'none' })
      return
    }

    wx.showLoading({ title: '开始游戏...' })
    
    try {
      await cloudDB.startGame(this.data.roomId)
      wx.hideLoading()
      wx.redirectTo({ url: '/pages/game/game' })
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: '开始失败: ' + err.message, icon: 'none' })
      console.error('开始游戏失败:', err)
    }
  },

  async handleResetGame() {
    wx.showModal({
      title: '确认重置',
      content: '确定要重置游戏吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await cloudDB.updateRoom(this.data.roomId, {
              status: 'waiting',
              readyPlayers: []
            })
            this.setData({
              roomStatus: 'waiting',
              readyPlayers: []
            })
            wx.showToast({ title: '已重置', icon: 'success' })
          } catch (err) {
            wx.showToast({ title: '重置失败', icon: 'none' })
          }
        }
      }
    })
  },

  async handleLeaveRoom() {
    wx.showModal({
      title: '确认离开',
      content: this.data.currentUserId === this.data.hostId ? '确定要解散房间吗？' : '确定要离开房间吗？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '离开房间...' })
          try {
            const result = await cloudDB.leaveRoom(this.data.roomId, this.data.currentUserId)
            wx.hideLoading()
            
            wx.removeStorageSync('current_room')
            wx.removeStorageSync('current_room_doc_id')
            
            wx.showToast({ title: result.dissolved ? '房间已解散' : '已离开房间', icon: 'success' })
            setTimeout(() => {
              wx.redirectTo({ url: '/pages/index/index' })
            }, 500)
          } catch (err) {
            wx.hideLoading()
            wx.showToast({ title: '操作失败', icon: 'none' })
            console.error('离开房间失败:', err)
          }
        }
      }
    })
  },

  onShareAppMessage() {
    return {
      title: `加入我的你画我猜房间 ${this.data.roomId}`,
      path: '/pages/index/index'
    }
  }
})