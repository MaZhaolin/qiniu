<h1 align="center">七牛云存储客户端</h1>

<p align="center">一个基于 Electron 的七牛云存储文件管理桌面客户端</p>

<p align="center">
<img src="https://img.shields.io/github/package-json/dependency-version/alex8088/electron-vite-boilerplate/dev/electron" alt="electron-version">
<img src="https://img.shields.io/github/package-json/dependency-version/alex8088/electron-vite-boilerplate/dev/react" alt="react-version" />
<img src="https://img.shields.io/github/package-json/dependency-version/alex8088/electron-vite-boilerplate/dev/typescript" alt="typescript-version" />
</p>

## 功能特性

- 📁 文件浏览与管理
- ⬆️ 文件上传
- ⬇️ 文件下载
- 🗑️ 文件删除
- 🔗 文件链接生成
- 🎨 现代化的用户界面

## 技术栈

- **Electron** - 桌面应用框架
- **React 18** - UI 框架
- **TypeScript** - 类型安全
- **Tailwind CSS** - 样式框架
- **Zustand** - 状态管理
- **七牛云 SDK** - 七牛云存储 API

## 快速开始

### 安装依赖

```bash
$ npm install
```

### 开发模式

```bash
$ npm run dev
```

### 构建应用

```bash
# Windows
$ npm run build:win

# macOS
$ npm run build:mac

# Linux
$ npm run build:linux
```

## 项目结构

```
├── src/
│   ├── main/          # Electron 主进程
│   ├── preload/       # 预加载脚本
│   └── renderer/      # React 渲染进程
├── build/             # 构建资源
└── package.json
```
