// pages/solo/solo.js
Page({
  data: {
    // 涂鸦数据：emoji表示涂鸦图形，words是正确答案数组
    doodles: [
      {
        emoji: '🪑',
        words: ['椅子', '桌子', '桌子', '方桌', '木桌', '书桌', '办公桌', '课桌']
      },
      {
        emoji: '📚',
        words: ['书本', '书', '书籍', '图书', '教科书', '书']
      },
      {
        emoji: '🌸',
        words: ['花朵', '花', '鲜花', '花瓣', '花园', '花']
      }
    ],
    // 随机排列的涂鸦顺序
    shuffledDoodles: [],
    // 当前显示的涂鸦
    currentDoodle: null,
    // 当前涂鸦索引
    currentIndex: 0,
    // 总涂鸦数量
    totalCount: 3,
    // 玩家输入
    guessInput: '',
    // 答题记录
    history: [],
    // 正确答案计数
    correctCount: 0,
    // 是否显示完成弹窗
    showCompleteModal: false
  },

  onLoad() {
    this.initGame()
  },

  // 初始化游戏
  initGame() {
    // 复制涂鸦数组并打乱顺序
    const doodles = [...this.data.doodles]
    const shuffled = this.shuffleArray(doodles)
    
    this.setData({
      shuffledDoodles: shuffled,
      currentDoodle: shuffled[0],
      currentIndex: 0,
      totalCount: shuffled.length,
      history: [],
      correctCount: 0,
      guessInput: '',
      showCompleteModal: false
    })
  },

  // 打乱数组顺序
  shuffleArray(array) {
    const newArray = [...array]
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]]
    }
    return newArray
  },

  // 输入监听
  onGuessInput(e) {
    this.setData({
      guessInput: e.detail.value
    })
  },

  // 确认猜测
  handleGuess() {
    if (!this.data.guessInput.trim()) {
      wx.showToast({ title: '请输入答案', icon: 'none' })
      return
    }

    const guess = this.data.guessInput.trim()
    const currentDoodle = this.data.currentDoodle
    const isCorrect = this.checkAnswer(guess, currentDoodle.words)

    // 添加到历史记录
    const historyItem = {
      word: currentDoodle.words[0], // 显示标准答案
      emoji: currentDoodle.emoji,
      guess: guess,
      correct: isCorrect
    }

    const newHistory = [...this.data.history, historyItem]
    const newCorrectCount = isCorrect ? this.data.correctCount + 1 : this.data.correctCount

    if (isCorrect) {
      // 回答正确
      wx.showToast({ title: '回答正确！', icon: 'success' })
      
      // 清空输入框
      this.setData({
        guessInput: '',
        history: newHistory,
        correctCount: newCorrectCount
      })

      // 延迟后进入下一个
      setTimeout(() => {
        this.nextDoodle()
      }, 1000)
    } else {
      // 回答错误
      wx.showToast({ title: '回答错误，请再试一次', icon: 'none' })
      
      // 清空输入框，允许继续输入
      this.setData({
        guessInput: '',
        history: newHistory
      })
    }
  },

  // 检查答案是否正确（支持多个正确答案）
  checkAnswer(guess, correctWords) {
    const normalizedGuess = guess.toLowerCase().trim()
    return correctWords.some(word => word.toLowerCase().trim() === normalizedGuess)
  },

  // 进入下一个涂鸦
  nextDoodle() {
    const nextIndex = this.data.currentIndex + 1
    
    if (nextIndex >= this.data.totalCount) {
      // 全部完成
      this.setData({
        showCompleteModal: true
      })
    } else {
      // 显示下一个涂鸦
      this.setData({
        currentIndex: nextIndex,
        currentDoodle: this.data.shuffledDoodles[nextIndex]
      })
    }
  },

  // 重新开始
  handleRestart() {
    wx.showModal({
      title: '确认重新开始',
      content: '确定要重新开始游戏吗？',
      success: (res) => {
        if (res.confirm) {
          this.initGame()
          wx.showToast({ title: '游戏已重置', icon: 'success' })
        }
      }
    })
  },

  // 返回首页
  handleBack() {
    wx.redirectTo({
      url: '/pages/index/index'
    })
  },

  onShareAppMessage() {
    return {
      title: '你画我猜 - 单人模式',
      path: '/pages/solo/solo'
    }
  }
})