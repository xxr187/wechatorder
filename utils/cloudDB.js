// utils/cloudDB.js - 云数据库操作工具类

const db = wx.cloud.database()
const _ = db.command

// 集合名称
const COLLECTIONS = {
  ROOMS: 'rooms',
  USERS: 'users',
  GAMES: 'games'
}

/**
 * 创建房间
 */
async function createRoom(roomData) {
  try {
    const result = await db.collection(COLLECTIONS.ROOMS).add({
      data: {
        ...roomData,
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    })
    return result._id
  } catch (err) {
    console.error('创建房间失败:', err)
    throw err
  }
}

/**
 * 获取房间信息
 */
async function getRoom(roomId) {
  try {
    const result = await db.collection(COLLECTIONS.ROOMS)
      .where({
        roomId: roomId
      })
      .get()
    
    if (result.data.length > 0) {
      return result.data[0]
    }
    return null
  } catch (err) {
    console.error('获取房间失败:', err)
    throw err
  }
}

/**
 * 根据ID获取房间
 */
async function getRoomById(id) {
  try {
    const result = await db.collection(COLLECTIONS.ROOMS).doc(id).get()
    return result.data
  } catch (err) {
    console.error('获取房间失败:', err)
    throw err
  }
}

/**
 * 更新房间信息
 */
async function updateRoom(roomId, data) {
  try {
    const room = await getRoom(roomId)
    if (!room) {
      throw new Error('房间不存在')
    }
    
    await db.collection(COLLECTIONS.ROOMS).doc(room._id).update({
      data: {
        ...data,
        updateTime: db.serverDate()
      }
    })
    return true
  } catch (err) {
    console.error('更新房间失败:', err)
    throw err
  }
}

/**
 * 加入房间
 */
async function joinRoom(roomId, user) {
  try {
    const room = await getRoom(roomId)
    if (!room) {
      throw new Error('房间不存在')
    }
    
    if (room.status !== 'waiting') {
      throw new Error('房间游戏已开始')
    }
    
    if (room.users.length >= room.maxPlayers) {
      throw new Error('房间已满')
    }
    
    // 检查用户是否已在房间中
    const existingUser = room.users.find(u => u.id === user.id)
    if (existingUser) {
      throw new Error('你已在房间中')
    }
    
    // 添加用户到房间
    await db.collection(COLLECTIONS.ROOMS).doc(room._id).update({
      data: {
        users: _.push(user),
        updateTime: db.serverDate()
      }
    })
    
    return room._id
  } catch (err) {
    console.error('加入房间失败:', err)
    throw err
  }
}

/**
 * 离开房间
 */
async function leaveRoom(roomId, userId) {
  try {
    const room = await getRoom(roomId)
    if (!room) {
      throw new Error('房间不存在')
    }
    
    const newUsers = room.users.filter(u => u.id !== userId)
    
    // 如果房主离开，解散房间
    if (room.hostId === userId) {
      await db.collection(COLLECTIONS.ROOMS).doc(room._id).remove()
      return { dissolved: true }
    }
    
    // 更新房间用户列表
    await db.collection(COLLECTIONS.ROOMS).doc(room._id).update({
      data: {
        users: newUsers,
        updateTime: db.serverDate()
      }
    })
    
    return { dissolved: false }
  } catch (err) {
    console.error('离开房间失败:', err)
    throw err
  }
}

/**
 * 开始游戏 - 传画接龙模式
 * 奇数轮：画画，偶数轮：猜词
 */
async function startGame(roomId) {
  try {
    const room = await getRoom(roomId)
    if (!room) {
      throw new Error('房间不存在')
    }
    
    if (room.users.length < 2) {
      throw new Error('至少需要2名玩家')
    }
    
    // 更新房间状态
    await db.collection(COLLECTIONS.ROOMS).doc(room._id).update({
      data: {
        status: 'playing',
        updateTime: db.serverDate()
      }
    })
    
    // 生成游戏轮次（每个玩家一轮，轮流画画和猜词）
    // 游戏流程：玩家1画 → 玩家2猜 → 玩家3画 → 玩家4猜 → ... → 结束
    // 有几个玩家就有几轮
    const userCount = room.users.length
    const rounds = room.users.map((user, index) => ({
      playerIndex: index,
      playerId: user.id,
      playerNickname: user.nickname,
      type: index % 2 === 0 ? 'draw' : 'guess',  // 奇数轮画画，偶数轮猜词
      content: '',
      completed: false
    }))
    
    // 游戏结束时比对：最后一个猜词轮的内容 vs 原始词语
    
    // 原始词语（只有第1个玩家能看到）
    const originalWord = getRandomWord()
    
    // 创建游戏记录
    const gameData = {
      roomId: roomId,
      roomDocId: room._id,
      users: room.users,
      originalWord: originalWord,
      rounds: rounds,
      currentRoundIndex: 0,
      totalRounds: rounds.length,
      startTime: db.serverDate(),
      status: 'playing'
    }
    
    const gameResult = await db.collection(COLLECTIONS.GAMES).add({
      data: gameData
    })
    
    return gameResult._id
  } catch (err) {
    console.error('开始游戏失败:', err)
    throw err
  }
}

/**
 * 获取游戏信息
 */
async function getGame(roomId) {
  try {
    const result = await db.collection(COLLECTIONS.GAMES)
      .where({
        roomId: roomId,
        status: 'playing'
      })
      .orderBy('startTime', 'desc')
      .get()
    
    if (result.data.length > 0) {
      return result.data[0]
    }
    return null
  } catch (err) {
    console.error('获取游戏失败:', err)
    throw err
  }
}

/**
 * 更新游戏信息
 */
async function updateGame(gameDocId, data) {
  try {
    await db.collection(COLLECTIONS.GAMES).doc(gameDocId).update({
      data: {
        ...data,
        updateTime: db.serverDate()
      }
    })
    return true
  } catch (err) {
    console.error('更新游戏失败:', err)
    throw err
  }
}

/**
 * 上传画布到云存储
 */
async function uploadCanvas(canvasTempFilePath, roomId, roundIndex) {
  try {
    const cloudPath = `games/${roomId}/round_${roundIndex}_${Date.now()}.png`
    const result = await wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: canvasTempFilePath
    })
    return result.fileID
  } catch (err) {
    console.error('上传画布失败:', err)
    throw err
  }
}

/**
 * 完成当前轮次，进入下一轮
 */
async function completeRound(roomId, content) {
  try {
    const game = await getGame(roomId)
    if (!game) {
      throw new Error('游戏不存在')
    }
    
    const currentRoundIndex = game.currentRoundIndex
    const rounds = game.rounds || []
    
    // 检查当前轮次是否已经完成（防止重复提交）
    if (rounds[currentRoundIndex] && rounds[currentRoundIndex].completed) {
      console.warn('当前轮次已完成，不能重复提交')
      return { ended: game.status === 'ended' }
    }
    
    // 更新当前轮次
    rounds[currentRoundIndex].content = content
    rounds[currentRoundIndex].completed = true
    
    const nextRoundIndex = currentRoundIndex + 1
    
    // 检查是否所有轮次都完成了
    if (nextRoundIndex >= game.totalRounds) {
      // 游戏结束，找到最后一个猜词轮的内容
      let finalGuess = ''
      for (let i = rounds.length - 1; i >= 0; i--) {
        if (rounds[i].type === 'guess' && rounds[i].content) {
          finalGuess = rounds[i].content
          break
        }
      }
      
      // 如果没找到猜词轮内容（不应该发生），使用最后一个内容
      if (!finalGuess) {
        finalGuess = rounds[rounds.length - 1].content
      }
      
      const isCorrect = finalGuess === game.originalWord
      
      await db.collection(COLLECTIONS.GAMES).doc(game._id).update({
        data: {
          rounds: rounds,
          currentRoundIndex: nextRoundIndex,
          status: 'ended',
          success: isCorrect,
          finalWord: finalGuess,
          endTime: db.serverDate()
        }
      })
      
      // 更新房间状态
      await updateRoom(roomId, { status: 'ended' })
      
      return { ended: true, success: isCorrect }
    }
    
    // 进入下一轮
    await db.collection(COLLECTIONS.GAMES).doc(game._id).update({
      data: {
        rounds: rounds,
        currentRoundIndex: nextRoundIndex,
        updateTime: db.serverDate()
      }
    })
    
    return { ended: false, nextRoundIndex: nextRoundIndex }
  } catch (err) {
    console.error('完成轮次失败:', err)
    throw err
  }
}

/**
 * 结束游戏
 */
async function endGame(roomId, success, finalWord) {
  try {
    const game = await getGame(roomId)
    if (!game) {
      throw new Error('游戏不存在')
    }
    
    // 更新游戏状态
    await db.collection(COLLECTIONS.GAMES).doc(game._id).update({
      data: {
        status: 'ended',
        success: success,
        finalWord: finalWord,
        endTime: db.serverDate()
      }
    })
    
    // 更新房间状态
    await updateRoom(roomId, { status: 'ended' })
    
    return game
  } catch (err) {
    console.error('结束游戏失败:', err)
    throw err
  }
}

/**
 * 获取随机词语
 */
function getRandomWord() {
  const words = [
    '苹果', '香蕉', '西瓜', '草莓', '橙子',
    '汽车', '飞机', '火车', '自行车', '公交车',
    '太阳', '月亮', '星星', '云朵', '彩虹',
    '小狗', '小猫', '兔子', '大象', '狮子',
    '房子', '学校', '医院', '公园', '超市',
    '手机', '电脑', '电视', '冰箱', '空调',
    '篮球', '足球', '乒乓球', '羽毛球', '游泳',
    '医生', '老师', '警察', '厨师', '画家',
    '生日蛋糕', '冰淇淋', '汉堡包', '披萨', '面条',
    '眼镜', '手表', '钥匙', '钱包', '雨伞'
  ]
  return words[Math.floor(Math.random() * words.length)]
}

/**
 * 监听房间变化
 */
function watchRoom(roomId, onChange) {
  const watcher = db.collection(COLLECTIONS.ROOMS)
    .where({
      roomId: roomId
    })
    .watch({
      onChange: onChange,
      onError: (err) => {
        console.error('监听房间失败:', err)
      }
    })
  return watcher
}

/**
 * 监听游戏变化
 */
function watchGame(roomId, onChange) {
  const watcher = db.collection(COLLECTIONS.GAMES)
    .where({
      roomId: roomId,
      status: _.in(['playing', 'ended'])
    })
    .watch({
      onChange: onChange,
      onError: (err) => {
        console.error('监听游戏失败:', err)
      }
    })
  return watcher
}

module.exports = {
  createRoom,
  getRoom,
  getRoomById,
  updateRoom,
  joinRoom,
  leaveRoom,
  startGame,
  getGame,
  updateGame,
  endGame,
  getRandomWord,
  watchRoom,
  watchGame,
  uploadCanvas,
  completeRound,
  COLLECTIONS
}