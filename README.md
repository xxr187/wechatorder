# 你画我猜 - 微信小程序

一个基于微信小程序原生开发的「你画我猜」游戏，支持单人模式和多人模式。

## 📁 项目结构

```
drawandguess/
├── app.js                 # 小程序入口
├── app.json               # 小程序配置
├── app.wxss               # 全局样式
├── project.config.json    # 开发者工具配置
├── project.private.config.json  # 私有配置
├── pages/
│   ├── index/             # 首页（登录、创建/加入房间）
│   ├── room/              # 房间页面（玩家列表、开始游戏）
│   ├── game/              # 游戏页面（画画、猜词）
│   ├── result/            # 结果页面（显示最终结果）
│   └── solo/              # 单人模式页面
└── utils/
    └── cloudDB.js         # 云数据库操作工具
```

## 🎮 功能特性

### 单人模式
- 随机显示简易涂鸦（桌子🪑、书本📚、花朵🌸）
- 玩家输入猜测词语，系统验证答案
- 支持连续挑战，记录答题历史
- 完成所有题目后显示正确率

### 多人模式（传画接龙）
- 创建房间：生成唯一房间ID
- 加入房间：通过房间ID搜索加入
- 传画接龙规则：
  - 玩家1看到词语 → 画画
  - 玩家2看到玩家1的画 → 猜词
  - 玩家3看到玩家2的词 → 画画
  - 以此类推...
- 最终比对：第一个人的词语 vs 最后一个人的猜测

## 🚀 快速开始

### 环境要求
- 微信开发者工具
- 微信小程序基础库 2.2.3+

### 开发步骤

1. **下载并打开项目**
   ```
   打开微信开发者工具 → 导入项目 → 选择项目根目录
   ```

2. **配置云开发**
   - 点击左侧「云开发」图标
   - 开通云开发（选择免费版）
   - 创建云数据库集合：
     - `rooms` - 房间信息
     - `games` - 游戏数据
   - 设置集合权限为：
     ```json
     {
       "read": true,
       "write": true
     }
     ```

3. **配置环境ID**
   - 在云开发控制台复制环境ID
   - 修改 `app.js` 中的环境配置：
     ```javascript
     wx.cloud.init({
       env: '你的环境ID',
       traceUser: true
     })
     ```

4. **运行项目**
   - 点击「编译」按钮
   - 在模拟器或真机上测试

### 打包上传

1. 在微信开发者工具中点击「上传」
2. 填写版本号和备注
3. 登录微信公众平台提交审核

## 🔧 技术栈

| 技术 | 说明 |
|------|------|
| 前端框架 | 微信小程序原生开发 |
| 数据存储 | 微信云开发（云数据库） |
| 图片存储 | Base64 字符串（存入云数据库） |
| 实时通信 | 云数据库 watch 监听 |

## 📝 API 使用说明

### 微信小程序原生 API

| API | 用途 |
|-----|------|
| `wx.cloud.init()` | 初始化云开发环境 |
| `wx.cloud.database()` | 获取数据库实例 |
| `db.collection().add()` | 添加文档 |
| `db.collection().get()` | 查询文档 |
| `db.collection().watch()` | 监听数据变化 |
| `wx.createCanvasContext()` | 创建画布上下文 |
| `wx.canvasToTempFilePath()` | 画布转临时文件 |
| `wx.getFileSystemManager()` | 文件系统管理 |

### 云数据库集合结构

**rooms 集合**
```javascript
{
  roomId: "ABC123",           // 房间ID
  users: [{ id, nickname }],  // 玩家列表
  status: "waiting",          // 状态：waiting/playing/ended
  createTime: timestamp,      // 创建时间
  updateTime: timestamp       // 更新时间
}
```

**games 集合**
```javascript
{
  roomId: "ABC123",           // 关联房间ID
  originalWord: "苹果",        // 原始词语
  rounds: [{                  // 轮次数据
    playerIndex: 0,           // 玩家索引
    playerId: "...",          // 玩家ID
    playerNickname: "...",    // 玩家昵称
    type: "draw",             // 类型：draw/guess
    content: "...",           // 内容：base64图片或词语
    completed: false          // 是否完成
  }],
  currentRoundIndex: 0,       // 当前轮次索引
  status: "playing",          // 状态：playing/ended
  success: false,             // 是否成功
  finalWord: ""               // 最终词语
}
```

## 📄 隐私说明

本小程序不收集任何用户个人信息：
- 使用随机生成的匿名ID标识用户
- 不获取、不存储手机号、微信号、头像等个人身份信息
- 所有游戏数据仅用于游戏功能

## 📜 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
