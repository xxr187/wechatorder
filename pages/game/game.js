// pages/game/game.js
const cloudDB = require('../../utils/cloudDB')

Page({
  data: {
    roomId: '',
    gameDocId: '',
    userList: [],
    currentUserId: '',
    // 游戏状态
    originalWord: '',
    rounds: [],
    currentRoundIndex: 0,
    totalRounds: 0,
    currentRound: null,
    // 当前玩家状态
    isMyTurn: false,
    currentRoundType: '', // 'draw' 或 'guess'
    currentPlayerName: '',
    // 画布相关
    canvasUrl: '', // 显示的画布图片URL
    guessInput: '',
    timeLeft: 60,
    timer: null,
    currentColor: '#000000',
    lineWidth: 5,
    colors: ['#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF'],
    lineWidths: [3, 5, 8, 12],
    // 监听
    gameWatcher: null,
    // 提示文字
    hintText: '',
    // 防止重复提交
    submitting: false
  },

  ctx: null,
  canvasId: 'drawingCanvas',
  startX: 0,
  startY: 0,

  onLoad() {
    this.loadData()
    this.initCanvas()
  },

  onUnload() {
    this.stopWatching()
    if (this.data.timer) {
      clearInterval(this.data.timer)
    }
  },

  loadData() {
    const user = wx.getStorageSync('user')
    if (user) {
      this.setData({
        currentUserId: JSON.parse(user).id
      })
    }

    const roomId = wx.getStorageSync('current_room')
    if (roomId) {
      this.setData({ roomId: roomId })
      this.loadGameData()
    } else {
      wx.showToast({ title: '游戏信息丢失', icon: 'none' })
      setTimeout(() => {
        wx.redirectTo({ url: '/pages/index/index' })
      }, 1500)
    }
  },

  async loadGameData() {
    try {
      const room = await cloudDB.getRoom(this.data.roomId)
      if (room) {
        this.setData({ userList: room.users || [] })
      }

      const game = await cloudDB.getGame(this.data.roomId)
      if (game) {
        this.setData({
          gameDocId: game._id,
          originalWord: game.originalWord || '',
          rounds: game.rounds || [],
          currentRoundIndex: game.currentRoundIndex || 0,
          totalRounds: game.totalRounds || 0
        })
        
        this.updateRoundState(game)
        this.startWatching()
        this.startTimer()
      } else {
        wx.showToast({ title: '游戏不存在', icon: 'none' })
        setTimeout(() => {
          wx.redirectTo({ url: '/pages/index/index' })
        }, 1500)
      }
    } catch (err) {
      console.error('加载游戏数据失败:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  updateRoundState(game) {
    const currentRoundIndex = game.currentRoundIndex
    const rounds = game.rounds || []
    const currentRound = rounds[currentRoundIndex]
    
    if (!currentRound) {
      return
    }
    
    const isMyTurn = currentRound.playerId === this.data.currentUserId
    const roundType = currentRound.type
    const playerName = currentRound.playerNickname
    
    let hintText = ''
    let canvasUrl = ''
    
    if (isMyTurn) {
      // 轮到我了
      if (roundType === 'draw') {
        // 画画轮：显示词语，准备画
        if (currentRoundIndex === 0) {
          // 第一轮：显示原始词语
          hintText = '请根据词语画画'
          this.setData({ originalWord: game.originalWord })
        } else {
          // 其他画画轮：显示上一轮的猜词内容（词语）
          const prevRound = rounds[currentRoundIndex - 1]
          hintText = '请根据词语画画'
          // 上一轮是猜词轮，内容应该是词语
          this.setData({ originalWord: prevRound.content })
        }
      } else {
      // 猜词轮：显示上一轮的画
      const prevRound = rounds[currentRoundIndex - 1]
      if (prevRound && prevRound.content) {
        hintText = '请根据画面猜词'
        // 猜词轮：需要将云存储fileID转换为可访问的URL
        this.setCanvasUrlForGuess(prevRound.content)
      }
    }
  } else {
    // 没轮到我：只显示等待提示，不显示任何内容
    hintText = `等待 ${playerName} 完成...`
    canvasUrl = ''
  }
  
  this.setData({
    currentRound: currentRound,
    isMyTurn: isMyTurn,
    currentRoundType: roundType,
    currentPlayerName: playerName,
    hintText: hintText,
    canvasUrl: canvasUrl
  })
  
  // 画画轮且是自己的回合时，不需要加载图片（使用canvas绘制）
  if (roundType === 'draw' && canvasUrl && !isMyTurn) {
    setTimeout(() => {
      this.loadImageToCanvas(canvasUrl)
    }, 300)
  }
  },
  
  setCanvasUrlForGuess(fileId) {
    if (!fileId || !fileId.startsWith('cloud://')) {
      this.setData({ canvasUrl: fileId || '' })
      return
    }
    
    wx.cloud.getTempFileURL({
      fileList: [fileId],
      success: (res) => {
        if (res.fileList && res.fileList.length > 0) {
          const tempUrl = res.fileList[0].tempFileURL
          console.log('猜词轮获取图片URL成功:', tempUrl)
          this.setData({ canvasUrl: tempUrl })
        }
      },
      fail: (err) => {
        console.error('获取临时链接失败:', err)
        // 如果获取失败，直接使用fileId（部分环境支持直接显示）
        this.setData({ canvasUrl: fileId })
      }
    })
  },

  loadImageToCanvas(url) {
    console.log('loadImageToCanvas called, url:', url)
    const that = this
    
    // 如果是云存储文件ID，先获取临时链接
    if (url && url.startsWith('cloud://')) {
      wx.cloud.getTempFileURL({
        fileList: [url],
        success(res) {
          if (res.fileList && res.fileList.length > 0) {
            const tempUrl = res.fileList[0].tempFileURL
            console.log('获取临时链接成功:', tempUrl)
            that.drawImageToCanvas(tempUrl)
          }
        },
        fail(err) {
          console.error('获取临时链接失败:', err)
        }
      })
    } else if (url) {
      // 直接是URL，直接绘制
      that.drawImageToCanvas(url)
    }
  },
  
  drawImageToCanvas(url) {
    const that = this
    wx.getImageInfo({
      src: url,
      success(res) {
        console.log('图片信息获取成功:', res)
        const ctx = that.ctx
        ctx.clearRect(0, 0, 300, 300)
        ctx.drawImage(res.path, 0, 0, 300, 300)
        ctx.draw()
      },
      fail(err) {
        console.error('加载图片失败:', err)
      }
    })
  },

  startWatching() {
    this.data.gameWatcher = cloudDB.watchGame(this.data.roomId, (snapshot) => {
      console.log('游戏数据变化:', snapshot)
      
      if (snapshot.docs && snapshot.docs.length > 0) {
        const game = snapshot.docs[0]
        
        const oldRoundIndex = this.data.currentRoundIndex
        const newRoundIndex = game.currentRoundIndex || 0
        
        this.setData({
          rounds: game.rounds || [],
          currentRoundIndex: newRoundIndex
        })
        
        if (game.status === 'ended') {
          this.goToResult(game)
          return
        }
        
        // 检查轮次是否变化
        if (newRoundIndex !== oldRoundIndex) {
          console.log(`轮次变化: ${oldRoundIndex} → ${newRoundIndex}`)
          this.updateRoundState(game)
          this.resetTimer()
        }
      }
    })
  },

  stopWatching() {
    if (this.data.gameWatcher) {
      this.data.gameWatcher.close()
    }
  },

  initCanvas() {
    this.ctx = wx.createCanvasContext(this.canvasId)
    this.ctx.setStrokeStyle(this.data.currentColor)
    this.ctx.setLineWidth(this.data.lineWidth)
    this.ctx.setLineCap('round')
    this.ctx.setLineJoin('round')
  },

  startTimer() {
    // 猜词轮额外加10秒
    const baseTime = 60
    const extraTime = this.data.currentRoundType === 'guess' ? 10 : 0
    const totalTime = baseTime + extraTime
    
    this.setData({
      timeLeft: totalTime,
      timer: setInterval(() => {
        if (this.data.timeLeft > 0) {
          this.setData({
            timeLeft: this.data.timeLeft - 1
          })
        } else {
          this.handleTimeout()
        }
      }, 1000)
    })
  },

  resetTimer() {
    if (this.data.timer) {
      clearInterval(this.data.timer)
    }
    this.startTimer()
  },

  handleTimeout() {
    if (this.data.isMyTurn) {
      wx.showToast({ title: '时间到！', icon: 'none' })
      // 超时自动完成（画画的话提交空白，猜词的话提交空）
      this.submitRound()
    }
  },

  touchStart(e) {
    if (!this.data.isMyTurn || this.data.currentRoundType !== 'draw') return
    this.startX = e.touches[0].x
    this.startY = e.touches[0].y
  },

  touchMove(e) {
    if (!this.data.isMyTurn || this.data.currentRoundType !== 'draw') return
    const x = e.touches[0].x
    const y = e.touches[0].y
    
    this.ctx.beginPath()
    this.ctx.moveTo(this.startX, this.startY)
    this.ctx.lineTo(x, y)
    this.ctx.stroke()
    this.ctx.draw(true)
    
    this.startX = x
    this.startY = y
  },

  touchEnd(e) {
    // 绘制结束
  },

  handleColorChange(e) {
    if (!this.data.isMyTurn || this.data.currentRoundType !== 'draw') return
    const color = e.currentTarget.dataset.color
    this.setData({ currentColor: color })
    this.ctx.setStrokeStyle(color)
  },

  handleLineWidthChange(e) {
    if (!this.data.isMyTurn || this.data.currentRoundType !== 'draw') return
    const width = e.currentTarget.dataset.width
    this.setData({ lineWidth: width })
    this.ctx.setLineWidth(width)
  },

  clearCanvas() {
    if (!this.data.isMyTurn || this.data.currentRoundType !== 'draw') return
    this.ctx.clearRect(0, 0, 300, 300)
    this.ctx.draw()
  },

  onGuessInput(e) {
    this.setData({
      guessInput: e.detail.value
    })
  },

  async submitRound() {
    if (!this.data.isMyTurn) return
    if (this.data.submitting) return
    
    this.setData({ submitting: true })
    wx.showLoading({ title: '提交中...' })
    
    try {
      let content = ''
      
      if (this.data.currentRoundType === 'draw') {
        // 画画轮：保存画布
        const tempFilePath = await this.saveCanvas()
        const fileId = await cloudDB.uploadCanvas(tempFilePath, this.data.roomId, this.data.currentRoundIndex)
        content = fileId
      } else {
        // 猜词轮：使用输入的词语
        content = this.data.guessInput.trim()
        if (!content) {
          content = '（未作答）'
        }
      }
      
      const result = await cloudDB.completeRound(this.data.roomId, content)
      
      wx.hideLoading()
      
      if (result.ended) {
        wx.showToast({ title: '游戏结束！', icon: 'success' })
      } else {
        wx.showToast({ title: '提交成功！', icon: 'success' })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('提交失败:', err)
      wx.showToast({ title: '提交失败', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  },

  saveCanvas() {
    return new Promise((resolve, reject) => {
      wx.canvasToTempFilePath({
        canvasId: this.canvasId,
        success(res) {
          resolve(res.tempFilePath)
        },
        fail(err) {
          reject(err)
        }
      }, this)
    })
  },

  goToResult(gameData) {
    if (this.data.timer) {
      clearInterval(this.data.timer)
    }
    
    wx.setStorageSync('game_result', JSON.stringify({
      success: gameData.success,
      originalWord: gameData.originalWord,
      finalWord: gameData.finalWord,
      rounds: gameData.rounds || []
    }))
    
    wx.redirectTo({ url: '/pages/result/result' })
  },

  handleQuit() {
    wx.showModal({
      title: '退出游戏',
      content: '确定要退出游戏吗？',
      success: (res) => {
        if (res.confirm) {
          if (this.data.timer) {
            clearInterval(this.data.timer)
          }
          wx.removeStorageSync('current_room')
          wx.removeStorageSync('current_room_doc_id')
          wx.redirectTo({ url: '/pages/index/index' })
        }
      }
    })
  }
})