# 星浮 - GitHub 部署指南

## 项目简介

**星浮** - 以灵感为核心的思维伴侣 App

- 平台：Android (React Native / Expo)
- 功能：灵感捕捉、笔记管理、待办清单、打卡养成、材料建造
- 特点：日夜星空动画、奶白色磨砂界面、治愈风格

## 本地开发指南

### 1. 克隆项目到本地

```bash
# 在 GitHub 创建仓库后，克隆到本地
git clone https://github.com/YOUR_USERNAME/xingfu-app.git
cd xingfu-app

# 安装依赖
pnpm install

# 启动开发服务器
pnpm dev
```

### 2. 开发预览

项目启动后访问 http://localhost:5000 预览

### 3. Android APK 打包

```bash
# 预览版打包（APK）
eas build --platform android --profile preview --local

# 正式版打包（App Bundle）
eas build --platform android --profile production --local
```

### 4. 项目结构

```
/workspace/projects/
├── client/                 # React Native 前端
│   ├── app/               # 页面路由
│   ├── screens/           # 页面组件
│   ├── components/        # 通用组件
│   ├── utils/             # 工具函数
│   └── assets/            # 静态资源
├── server/                 # Express 后端
├── package.json           # Workspace 配置
└── eas.json              # EAS 打包配置
```

## GitHub 操作步骤

### 步骤 1：在 GitHub 创建仓库

1. 登录 GitHub
2. 点击右上角 **+** → **New repository**
3. 填写：
   - Repository name: `xingfu-app`
   - Description: `星浮 - 以灵感为核心的思维伴侣`
   - Private/Public: 根据需要选择
4. **不要**勾选 "Initialize this repository with a README"
5. 点击 **Create repository**

### 步骤 2：关联本地仓库

在 GitHub 页面会显示仓库创建后的命令：

```bash
git remote add origin https://github.com/YOUR_USERNAME/xingfu-app.git
git branch -M main
git push -u origin main
```

### 步骤 3：推送到 GitHub

```bash
# 添加所有更改
git add .

# 提交
git commit -m "feat: 星浮 App 初始版本"

# 推送到 GitHub
git push -u origin main
```

## 技术栈

- **前端**：Expo 54 + React Native + TypeScript
- **样式**：Tailwind CSS (Uniwind)
- **状态**：React Context + AsyncStorage
- **动画**：React Native Reanimated
- **图标**：@expo/vector-icons

## 主要功能模块

| 模块 | 功能 |
|------|------|
| 主页 | 星空背景、快捷入口、数据概览 |
| 灵感画布 | 卡片散落、随机图片、编辑管理 |
| 笔记 | Markdown、图片、表情、语音 |
| 待办 | 勾选完成、优先级排序 |
| 日历 | 彩色圆点、统计数字 |
| 背包 | 6种材料、emoji展示 |
| 建造 | 4种建筑、材料消耗 |
| 打卡 | 自动打卡、连续计数 |
| 隐私锁 | PIN码、指纹/面容 |

## 开发规范

- 使用 `pnpm -w lint:client` 进行前端静态检查
- 使用 `pnpm -w lint:server` 进行后端静态检查
- 遵循 React Hooks 规范（禁止在循环/条件中调用 Hook）
- 页面返回使用 `useSafeRouter` 而非原生 `useRouter`
