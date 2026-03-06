<div align="center">

# Guest Shop (福利小站)

一个运行在 Cloudflare Workers + D1 上的轻量级积分兑换店铺，
游客签到赚积分、积分兑换商品，零登录门槛。

![Runtime](https://img.shields.io/badge/Runtime-Cloudflare%20Workers-f38020?logo=cloudflare&logoColor=white)
![Database](https://img.shields.io/badge/Database-D1-4f46e5)
![Backend](https://img.shields.io/badge/Backend-Hono-0ea5e9)
![Frontend](https://img.shields.io/badge/Frontend-Vue%203-42b883)
![License](https://img.shields.io/badge/License-MIT-10b981)

</div>

---

## 特别注意

当前为早期测试版本，请在正式上线前自行测试流程的连通性。

---

## 项目定位

本项目是一个面向 Cloudflare 免费套餐的轻量化福利店铺，核心流程：

> 游客访问 → 每日签到获取积分 → 浏览商品 → 积分兑换 → 自动发货 → 查看订单

不做大而全的商城系统，只做**稳定、可部署、可维护**的小型积分闭环。

---

## 目录

- [核心能力](#核心能力)
- [技术栈](#技术栈)
- [快速开始（本地开发）](#快速开始本地开发)
- [部署到 Cloudflare](#部署到-cloudflare)
- [配置项说明](#配置项说明)
- [常用命令](#常用命令)
- [项目结构](#项目结构)
- [文档入口](#文档入口)
- [Issue 与贡献](#issue-与贡献)
- [致谢](#致谢)
- [支持与贡献](#支持与贡献)
- [开源协议](#开源协议)

---

## 核心能力

- **游客体系**：基于浏览器指纹自动创建游客身份，无需注册登录
- **每日签到**：每天签到获得积分，积分用于兑换商品
- **三种商品类型**：
  - `account`（卡密类）：兑换后自动从库存发放一条卡密
  - `invite`（邀请类）：兑换时需填写邮箱，由管理员人工处理
  - `link`（链接类）：兑换后展示固定链接或从库存发放一条链接
- **订单管理**：游客可查看自己的兑换记录和发货详情
- **在线客服**：游客与管理员之间的私信聊天，支持未读计数
- **管理后台**：口令登录，商品 / 卡密 / 订单 / 聊天 / 站点设置一站管理
- **主题切换**：内置 5 套配色主题（雾蓝、森绿、葡紫、夕橙、玫粉）

---

## 技术栈

| 类别 | 技术 |
|------|------|
| Runtime | Cloudflare Workers |
| Web 框架 | Hono |
| 数据库 | Cloudflare D1 (SQLite) |
| 前端 | Vue 3 + Vue Router + Vite |
| 语言 | TypeScript |

---

## 快速开始（本地开发）

### 1) 环境准备

- Node.js 20+
- npm 10+
- Wrangler（随项目依赖安装）

### 2) 安装依赖与本地变量

```bash
npm ci
copy .dev.vars.example .dev.vars
```

按需修改 `.dev.vars` 中的配置：

```text
AUTH_SECRET="replace-me-with-a-random-string"
ADMIN_PASSWORD="123456"
SITE_NAME="福利小站"
SITE_THEME="mist-blue"
```

### 3) 初始化本地数据库并启动

```bash
npm run db:local
npm run dev
```

默认访问：`http://127.0.0.1:8787`

---

## 部署到 Cloudflare

详细步骤见部署文档：

👉 **[Cloudflare 部署指南](docs/public/DEPLOY_CLOUDFLARE.md)**

关键要点：

1. **构建命令**：`Build command` 填 `npm ci`，`Deploy command` 填 `npm run deploy`
2. **D1 绑定**：变量名必须是 `DB`，数据库名与 `wrangler.toml` 中的 `database_name` 一致
3. **迁移执行**：按顺序执行全部迁移（`0001` → `0002` → `0003` → `0004` → `0005` → `0006`）
4. **环境变量**：在 Cloudflare 控制台配置 `AUTH_SECRET` 和 `ADMIN_PASSWORD`

---

## 配置项说明

### 必填

| 变量 | 说明 |
|------|------|
| `AUTH_SECRET` | Session 签名密钥（随机字符串） |
| `ADMIN_PASSWORD` | 管理员登录口令 |

### 可选

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `SITE_NAME` | 站点名称 | `福利小站` |
| `SITE_THEME` | 站点主题 | `mist-blue` |

可选主题值：`mist-blue`、`forest-green`、`grape-purple`、`sunset-orange`、`rose-pink`

> 站点名称、主题、首页公告也可在管理后台的「站点设置」中动态修改。

---

## 常用命令

```bash
npm run check      # 类型检查（Worker + Vue）
npm run build      # 构建前端产物到 dist-spa
npm run dev        # 本地运行（先 build，再 wrangler dev）
npm run deploy     # 类型检查 + 构建 + wrangler deploy
npm run db:local   # 本地 D1 迁移
npm run db:remote  # 远程 D1 迁移
```

---

## 项目结构

```text
.
├─ src/                    # Worker 后端
│  ├─ index.ts             #   入口
│  ├─ app.ts               #   路由与中间件
│  └─ lib/                 #   工具库（DB、Session、Markdown 等）
├─ frontend/               # Vue 前端
│  └─ src/
│     ├─ views/            #   页面（商品、订单、个人中心、后台管理）
│     ├─ components/       #   组件（聊天浮窗等）
│     ├─ stores/           #   全局状态（boot）
│     ├─ lib/              #   API 封装
│     └─ style.css         #   全局样式与主题
├─ migrations/             # D1 迁移脚本（0001~0006）
├─ docs/public/            # 正式文档
├─ .github/                # CI / Issue / PR 模板
├─ wrangler.toml           # Cloudflare 配置
└─ package.json            # 脚本与依赖
```

---

## 文档入口

- 文档总览：[`docs/README.md`](docs/README.md)
- 部署指南：[`docs/public/DEPLOY_CLOUDFLARE.md`](docs/public/DEPLOY_CLOUDFLARE.md)
- 设计意图：[`docs/public/DESIGN_INTENT.md`](docs/public/DESIGN_INTENT.md)
- 发布流程：[`docs/public/RELEASE_PROCESS.md`](docs/public/RELEASE_PROCESS.md)
- 变更记录：[`CHANGELOG.md`](CHANGELOG.md)
- 贡献指南：[`CONTRIBUTING.md`](CONTRIBUTING.md)
- 安全策略：[`SECURITY.md`](SECURITY.md)

---

## Issue 与贡献

- Issue 模板：
  - Bug：`.github/ISSUE_TEMPLATE/bug_report.yml`
  - Feature：`.github/ISSUE_TEMPLATE/feature_request.yml`
  - Question：`.github/ISSUE_TEMPLATE/question.yml`
- PR 模板：`.github/PULL_REQUEST_TEMPLATE.md`
- 提交规范：见 [`CONTRIBUTING.md`](CONTRIBUTING.md)
- 安全漏洞：请按 [`SECURITY.md`](SECURITY.md) 私下报告

---

## 致谢

项目在方案设计阶段参考了开源项目 [chatgptuk/ldc-shop](https://github.com/chatgptuk/ldc-shop) 的公开思路；
本仓库为独立实现与维护。

---

## 支持与贡献

如果本项目对你有帮助，欢迎给仓库点一个 **Star**。

也欢迎通过以下方式参与共建：

- 问题反馈与功能建议：提交 [Issue](https://github.com/daoif/ldc-shop-lite/issues)
- 代码改进与修复：提交 [Pull Request](https://github.com/daoif/ldc-shop-lite/pulls)

贡献前建议先阅读：[`CONTRIBUTING.md`](CONTRIBUTING.md)

---

## 开源协议

本项目采用 [MIT License](LICENSE) 开源协议。

你可以在遵守协议的前提下自由使用、修改与分发本项目代码。

---
