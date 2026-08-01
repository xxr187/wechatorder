// pages/result/result.js
Page({
  data: {
    gameResult: null,
    gameSuccess: false,
    originalWord: '',
    finalWord: '',
    rounds: [],
    displayRounds: []
  },

  onLoad() {
    this.loadResult()
  },

  loadResult() {
    const result = wx.getStorageSync('game_result')
    if (result) {
      const gameResult = JSON.parse(result)
      this.processRounds(gameResult.rounds || [])
      
      this.setData({
        gameResult: gameResult,
        gameSuccess: gameResult.success,
        originalWord: gameResult.originalWord,
        finalWord: gameResult.finalWord,
        rounds: gameResult.rounds || []
      })
    }
  },

  processRounds(rounds) {
    const drawRounds = rounds.filter(r => r.type === 'draw' && r.content)
    const fileIds = drawRounds.map(r => r.content)
    
    if (fileIds.length === 0) {
      this.setDisplayRounds(rounds)
      return
    }
    
    wx.cloud.getTempFileURL({
      fileList: fileIds,
      success: (res) => {
        const urlMap = {}
        res.fileList.forEach((item, index) => {
          urlMap[fileIds[index]] = item.tempFileURL
        })
        
        const updatedRounds = rounds.map(r => {
          if (r.type === 'draw' && r.content && urlMap[r.content]) {
            return { ...r, content: urlMap[r.content] }
          }
          return r
        })
        
        this.setDisplayRounds(updatedRounds)
      },
      fail: (err) => {
        console.error('获取结果页面图片失败:', err)
        this.setDisplayRounds(rounds)
      }
    })
  },

  setDisplayRounds(rounds) {
    const displayRounds = rounds.map((round, index) => ({
      ...round,
      roundNumber: index + 1,
      typeText: round.type === 'draw' ? '画画' : '猜词',
      isDraw: round.type === 'draw'
    }))
    this.setData({ displayRounds: displayRounds })
  },

  handleRestart() {
    wx.redirectTo({ url: '/pages/room/room' })
  },

  handleBackToHome() {
    wx.removeStorageSync('current_room')
    wx.removeStorageSync('current_room_doc_id')
    wx.redirectTo({ url: '/pages/index/index' })
  },

  onShareAppMessage() {
    return {
      title: this.data.gameSuccess ? '太厉害了！传画接龙完美还原！' : '传画接龙太欢乐了，快来玩！',
      path: '/pages/index/index'
    }
  }
})