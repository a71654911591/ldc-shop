# 发布流程（Release Process）

## 简明总结

本流程只回答“**如何发布到 GitHub**”：版本号怎么改、发布说明怎么写、tag/release 怎么打、发布后怎么验证。  
Cloudflare 上线步骤（部署）不在本文，统一参考 `docs/public/DEPLOY_CLOUDFLARE.md`。

---

## 1) 术语先对齐

- **发布**：把代码发布到 GitHub（push、tag、GitHub Release）。
- **部署**：代码发布后，在 Cloudflare 执行绑定、变量配置、迁移、上线。

---

## 2) 发布前检查（必须）

在本地仓库根目录执行：

```bash
npm run check
npm run build
```

说明：仓库 CI 也会执行 `check + build`，用于拦截“类型通过但构建失败”的提交。

最低要求：

1. `check` 通过（TypeScript 无错误）
2. `build` 通过（前端资源可构建）
3. 核心闭环没有已知阻断问题（登录 → 下单 → 支付 → notify → 查订单）

---

## 3) 版本号规则（SemVer）

格式：`MAJOR.MINOR.PATCH`

- `MAJOR`：有不兼容变更（升级后需要迁移或配置重做）
- `MINOR`：向后兼容的新功能
- `PATCH`：向后兼容的问题修复

修改位置：

- `package.json` 的 `version`
- `README.md` 的“版本与升级”段落（保持一致）
- `CHANGELOG.md` 新增本次版本条目（推荐）

---

## 4) 发布说明（Release Notes）怎么写

建议每次发布都提供清晰的标题与摘要，因为管理员端升级横幅会展示这些信息。

建议结构：

1. 一句话标题（本次版本核心变化）
2. 变更摘要（3~6 条）
3. 兼容性说明（是否需要迁移/改配置）
4. 升级动作（运维需要做什么）

仓库内置模板：

- `/.github/RELEASE_TEMPLATE.md`（创建 GitHub Release 时可直接复制）

示例（标题）：

```text
v0.3.0：新增后台更新横幅与发布流程文档
```

---

## 5) 标准发布步骤（GitHub）

### Step A：提交版本变更

先更新：`package.json`、`README.md`、`CHANGELOG.md`（如使用）。
提交信息建议使用中文，说明“做了什么 + 为什么做”。

```bash
git add .
git commit -m "发布：准备 vX.Y.Z"
```

### Step B：打 tag

```bash
git tag vX.Y.Z
```

### Step C：推送代码与 tag

```bash
git push origin main
git push origin vX.Y.Z
```

### Step D：在 GitHub 创建 Release

1. 打开仓库 `Releases`
2. 选择 tag：`vX.Y.Z`
3. 填写标题与说明（建议直接使用 `/.github/RELEASE_TEMPLATE.md`）
4. 发布 `Release`

---

## 6) 面向管理员的升级提醒机制（已内置）

当前项目的升级提醒机制：

1. 管理员访问首页或后台时触发检查
2. Worker 调用 GitHub API 获取最新版本信息
3. 结果在 `admin_settings` 中缓存 24 小时（降低请求开销）
4. 若发现新版本，页面显示横幅：`current -> latest` + 发布标题/摘要
5. 支持“本次忽略”和“立即检查”

注意：

- 默认检查仓库为 `daoif/ldc-shop-lite`
- 如为二次分发仓库，请在 Cloudflare 环境变量设置 `UPDATE_CHECK_REPO=owner/repo`

---

## 7) 发布后动作（不等于部署）

发布完成后，若需要让线上站点生效，请继续执行部署文档：

👉 `docs/public/DEPLOY_CLOUDFLARE.md`

部署后建议至少做一次最小验收：

1. 首页可访问
2. 管理员可登录后台
3. 管理员可看到版本检查结果（有更新时显示横幅）

---

## 8) 常见错误

### Q1：只改了代码没打 tag，会怎样？

管理员升级提醒通常依赖 GitHub Release/Tag；不打 tag 时，更新提示可能不完整或不可见。

### Q2：发布标题太随意会怎样？

管理员看到的横幅信息可读性会变差，建议标题清晰表达“这版解决了什么”。

### Q3：发布后没改 README 版本会怎样？

文档与代码版本会不一致，后续排障和协作会混乱。
