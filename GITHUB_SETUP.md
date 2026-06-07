# 星浮 App - GitHub 部署指南

## 方式一：手动推送到 GitHub（新仓库）

### 1. 在 GitHub 上创建新仓库

1. 打开 [GitHub](https://github.com) 并登录
2. 点击右上角 **+** → **New repository**
3. 填写仓库信息：
   - **Repository name**: `xingfu-app`（或你喜欢的名字）
   - **Description**: 星浮 - 灵感捕捉与行为养成的移动应用
   - **Private/Public**: 选择 Public（公开）或 Private（私有）
   - **不要**勾选 "Add a README file"（我们已有代码）
4. 点击 **Create repository**
5. 复制仓库 URL（HTTPS 或 SSH）

### 2. 在项目目录初始化 Git 并推送

在终端中执行：

```bash
cd /workspace/projects

# 初始化 Git 仓库（如果尚未初始化）
git init

# 添加所有文件
git add .

# 提交
git commit -m "feat: 星浮灵感伴侣 App v1.0"

# 添加远程仓库（替换为你的仓库 URL）
git remote add origin https://github.com/YOUR_USERNAME/xingfu-app.git

# 推送到 GitHub
git push -u origin main
```

### 3. 可能遇到的问题

**问题：rejected 错误**
```
! [rejected] main -> main (fetch first)
```
解决：
```bash
git pull origin main --rebase
git push -u origin main
```

---

## 方式二：从现有 GitHub 仓库拉取

### 1. 在 GitHub 上导入仓库

1. 打开 [github.com/new/import](https://github.com/new/import)
2. 在 "Your old repository's clone URL" 中粘贴现有仓库地址
3. 填写新仓库信息
4. 点击 **Begin import**

### 2. 克隆到本地

```bash
# 使用 HTTPS
git clone https://github.com/YOUR_USERNAME/xingfu-app.git

# 或使用 SSH
git clone git@github.com:YOUR_USERNAME/xingfu-app.git
```

---

## 方式三：使用 VS Code 或其他 IDE

### 1. 克隆仓库

1. 打开 VS Code
2. 按 `Ctrl+Shift+P` 打开命令面板
3. 输入 `Git: Clone`
4. 粘贴仓库 URL
5. 选择本地文件夹

### 2. 修改代码后推送

1. 在 VS Code 侧边栏点击 **Source Control**
2. 点击 **+** 暂存所有更改
3. 填写提交信息，点击 **Commit**
4. 点击 **Sync Changes** 推送到 GitHub

---

## 仓库结构说明

```
xingfu-app/
├── client/                 # React Native 前端
│   ├── app/              # 页面路由
│   ├── screens/          # 页面组件
│   ├── components/        # 可复用组件
│   ├── hooks/            # 自定义 Hooks
│   ├── utils/            # 工具函数
│   ├── assets/           # 静态资源
│   ├── app.json          # Expo 配置
│   └── package.json
├── server/                # Express.js 后端（预留）
├── package.json           # Workspace 配置
├── eas.json              # EAS Build 配置
└── README.md
```

---

## 下一步

1. 克隆到本地后，安装依赖：
   ```bash
   pnpm install
   cd client && pnpm install
   ```

2. 启动开发服务器：
   ```bash
   pnpm dev
   ```

3. 进行 Android 打包：
   ```bash
   cd client
   eas build -p android --profile preview
   ```
