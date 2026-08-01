// pages/index/index.js
const cloudDB = require('../../utils/cloudDB')

Page({
  data: {
    user: null,
    userAvatar: '👤',
    showJoinModal: false,
    roomIdInput: '',
    recentRooms: [],
    loading: false,
    existingRoomId: '', // 当前用户所在的房间ID
    showExistingRoomModal: false
  },

  onLoad() {
    this.loadUser()
    this.checkExistingRoom()
  },

  loadUser() {
    let stored = wx.getStorageSync('user')
    if (!stored) {
      // 自动生成随机用户，无需用户操作
      const user = {
        id: Math.random().toString(36).substring(2, 15),
        nickname: '玩家' + Math.floor(10000 * Math.random()),
        avatar: ''
      }
      wx.setStorageSync('user', JSON.stringify(user))
      stored = JSON.stringify(user)
    }
    const user = JSON.parse(stored)
    this.setData({
      user: user,
      userAvatar: this.getAvatar(user.id)
    })
  },

  // 检查用户是否已经在某个房间中
  async checkExistingRoom() {
    const storedRoomId = wx.getStorageSync('current_room')
    const storedDocId = wx.getStorageSync('current_room_doc_id')
    
    if (storedRoomId && this.data.user) {
      try {
        // 验证房间是否还存在
        const room = await cloudDB.getRoom(storedRoomId)
        if (room) {
          // 检查用户是否还在房间中
          const isInRoom = room.users.some(u => u.id === this.data.user.id)
          if (isInRoom && room.status === 'waiting') {
            // 用户还在房间中，提示进入
            this.setData({
              existingRoomId: storedRoomId,
              showExistingRoomModal: true
            })
          } else {
            // 房间不存在或用户不在房间中，清理存储
            this.clearRoomStorage()
          }
        } else {
          // 房间不存在，清理存储
          this.clearRoomStorage()
        }
      } catch (err) {
        console.error('检查房间失败:', err)
        this.clearRoomStorage()
      }
    }
  },

  // 清理房间存储
  clearRoomStorage() {
    wx.removeStorageSync('current_room')
    wx.removeStorageSync('current_room_doc_id')
  },

  // 进入已有房间
  handleEnterExistingRoom() {
    wx.setStorageSync('current_room', this.data.existingRoomId)
    this.setData({ showExistingRoomModal: false })
    wx.redirectTo({ url: '/pages/room/room' })
  },

  // 离开已有房间
  async handleLeaveExistingRoom() {
    wx.showLoading({ title: '离开房间...' })
    try {
      await cloudDB.leaveRoom(this.data.existingRoomId, this.data.user.id)
      this.clearRoomStorage()
      this.setData({ 
        showExistingRoomModal: false,
        existingRoomId: ''
      })
      wx.hideLoading()
      wx.showToast({ title: '已离开房间', icon: 'success' })
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: '操作失败', icon: 'none' })
      console.error('离开房间失败:', err)
    }
  },

  // 关闭弹窗
  hideExistingRoomModal() {
    this.setData({ showExistingRoomModal: false })
  },

  getAvatar(id) {
    const avatars = ['🎨', '✏️', '🖌️', '🎭', '🎪', '🎯', '🎲', '🎸']
    const index = parseInt(id.slice(-1), 36) % avatars.length
    return avatars[index]
  },

  handleLogin() {
    const user = {
      id: Math.random().toString(36).substring(2, 15),
      nickname: '玩家' + Math.floor(10000 * Math.random()),
      avatar: ''
    }
    wx.setStorageSync('user', JSON.stringify(user))
    this.setData({
      user: user,
      userAvatar: this.getAvatar(user.id)
    })
    wx.showToast({ title: '登录成功', icon: 'success' })
  },

  async handleCreateRoom() {
    this.setData({ loading: true })
    wx.showLoading({ title: '创建房间...' })

    try {
      const roomId = Math.random().toString(36).substring(2, 8).toUpperCase()
      const roomData = {
        roomId: roomId,
        hostId: this.data.user.id,
        hostNickname: this.data.user.nickname,
        status: 'waiting',
        maxPlayers: 10,
        users: [this.data.user]
      }

      const docId = await cloudDB.createRoom(roomData)
      
      wx.setStorageSync('current_room', roomId)
      wx.setStorageSync('current_room_doc_id', docId)

      wx.hideLoading()
      wx.showToast({ title: '房间创建成功', icon: 'success' })
      
      setTimeout(() => {
        wx.redirectTo({ url: '/pages/room/room' })
      }, 500)
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: '创建失败: ' + err.message, icon: 'none' })
      console.error('创建房间失败:', err)
    }
    
    this.setData({ loading: false })
  },

  showJoinModal() {
    this.setData({
      showJoinModal: true
    })
  },

  hideJoinModal() {
    this.setData({
      showJoinModal: false,
      roomIdInput: ''
    })
  },

  async handleJoinRoom() {
    if (!this.data.roomIdInput.trim()) {
      wx.showToast({ title: '请输入房间ID', icon: 'none' })
      return
    }

    const roomId = this.data.roomIdInput.toUpperCase().trim()
    
    this.setData({ loading: true })
    wx.showLoading({ title: '查找房间...' })

    try {
      const docId = await cloudDB.joinRoom(roomId, this.data.user)
      
      wx.setStorageSync('current_room', roomId)
      wx.setStorageSync('current_room_doc_id', docId)

      wx.hideLoading()
      this.hideJoinModal()
      wx.showToast({ title: '加入成功', icon: 'success' })
      
      setTimeout(() => {
        wx.redirectTo({ url: '/pages/room/room' })
      }, 500)
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: err.message || '加入失败', icon: 'none' })
      console.error('加入房间失败:', err)
    }
    
    this.setData({ loading: false })
  },

  onRoomIdInput(e) {
    this.setData({
      roomIdInput: e.detail.value
    })
  },

  stopPropagation() {
    // 阻止事件冒泡
  },

  handleSoloMode() {
    wx.navigateTo({
      url: '/pages/solo/solo'
    })
  },

  onShareAppMessage() {
    return {
      title: '你画我猜',
      path: '/pages/index/index'
    }
  }
})