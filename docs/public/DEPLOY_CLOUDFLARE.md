# Cloudflare 部署指南（Lite）

## 简明总结

`ldc-shop-lite` 推荐使用「GitHub + Cloudflare Dashboard」方式部署。核心点只有三个：

- 在 Cloudflare 绑定 D1（变量名必须是 `DB`）
- 在 Cloudflare 填环境变量（密钥不进仓库）
- 首次部署后初始化数据库（执行 `0001`、`0002`、`0003`、`0004` 迁移 SQL）

---

## 0) 一次部署成功清单（务必按顺序）

1. GitHub 仓库代码已包含 `migrations/0001~0004`。
2. Cloudflare Git 构建配置：
   - `Build command`: `npm ci`
   - `Deploy command`: `npm run deploy`
3. Cloudflare 绑定 D1：变量名必须是 `DB`。
4. Cloudflare 配齐核心变量：`APP_URL`、OAuth、支付、管理员。
5. 在目标 D1 执行迁移 `0001 -> 0002 -> 0003 -> 0004`。
6. Connect/Credit 回调地址与 `APP_URL` 完全一致。
7. 按第 9 节执行验收链路，全部通过后再对外开放。

---

## 1) 部署前确认

- 代码仓库已推送到 GitHub
- 你有 Cloudflare 账号与 Linux DO 账号
- 你已明确：本项目采用 **migration-first**（迁移优先），不会在首次访问时自动建表

---

## 2) D1 绑定策略（先看这个）

### 2.1 正确策略

`wrangler.toml` 仅保留：

```toml
[[d1_databases]]
binding = "DB"
database_name = "ldc-shop-lite"
```

不要在仓库里写真实 `database_id`，也不要写占位假值。

### 2.2 为什么不能写占位假值

错误示例：

```toml
database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"
```

这不是注释，Wrangler 会把它当真实 ID 使用，可能导致远程部署/远程 D1 操作失败。

结论：要么写真实 ID（不推荐公开仓库这样做），要么不写该字段并在 Cloudflare Dashboard 完成绑定（推荐）。

---

## 3) 创建 D1 数据库

1. Cloudflare Dashboard -> `Storage & Databases` -> `D1`
2. 点击 `Create`
3. 数据库名称建议：`ldc-shop-lite`

---

## 4) 连接 GitHub 部署

1. Cloudflare Dashboard -> `Workers & Pages` -> `Create application`
2. 选择 `Connect to Git`
3. 选择你的仓库
4. 构建配置：
   - `Build command`: `npm ci`
   - `Deploy command`: `npm run deploy`
   - `Path`:
     - 仓库根目录就是 Lite：留空或 `/`
     - Lite 在子目录：填 `ldc-shop-lite`

---

## 5) 在 Cloudflare 绑定 D1（必须）

进入项目 `Settings` -> `Bindings`：

1. 点击 `Add binding`
2. 选择 `D1 Database`
3. Variable name 填：`DB`
4. 选择你刚创建的 D1 数据库
5. 保存

> 代码中按 `env.DB` 读取数据库，变量名必须是 `DB`。

---

## 6) 配置环境变量（Variables and Secrets）

进入项目 `Settings` -> `Variables and Secrets`，配置如下：

| Name | Type | Required | 说明 |
|---|---|---|---|
| `APP_URL` | Text | Yes | 站点完整地址，例如 `https://xxx.workers.dev` |
| `AUTH_SECRET` | Secret | Yes | 会话签名密钥 |
| `OAUTH_CLIENT_ID` | Secret | Yes | Linux DO Connect Client ID |
| `OAUTH_CLIENT_SECRET` | Secret | Yes | Linux DO Connect Client Secret |
| `OAUTH_SCOPE` | Text | No | Connect 附加 scope，通常留空使用平台默认 |
| `MERCHANT_ID` | Secret | Yes | Linux DO Credit 商户 ID |
| `MERCHANT_KEY` | Secret | Yes | Linux DO Credit 商户 Key |
| `ADMIN_USERNAME` | Secret | Yes | 管理员 Linux DO 用户名 |
| `PAY_URL` | Text/Secret | No | 默认 `https://credit.linux.do/epay/pay/submit.php` |
| `STOCK_DISPLAY_MODE` | Text | No | `balanced` / `exact` / `off` |
| `ADMIN_NOTIFY_ENABLED` | Text | No | `true` / `false` |
| `ADMIN_NOTIFY_EVENTS` | Text | No | 事件 CSV 或 `*` |
| `ADMIN_NOTIFY_TELEGRAM_BOT_TOKEN` | Secret | No | Telegram Bot Token |
| `ADMIN_NOTIFY_TELEGRAM_CHAT_ID` | Secret | No | Telegram Chat ID |
| `ADMIN_NOTIFY_WEBHOOK_URL` | Secret | No | 通用 Webhook URL |
| `ADMIN_NOTIFY_LOW_STOCK_THRESHOLD` | Text | No | 低库存阈值，默认 `5` |
| `ADMIN_NOTIFY_RETRY_MAX` | Text | No | 重试上限，默认 `6` |
| `NAV_BROTHER_LINKS` | Text | No | 兄弟站点链接，格式 `名称|URL,名称|URL` |
| `HOME_ANNOUNCEMENT` | Text | No | 首页公告文案（商品列表上方展示），留空则不显示 |
| `SITE_NAME` | Text | No | 站点名称，默认 `LDC-shop-lite`（可在后台覆盖） |
| `SITE_THEME` | Text | No | 站点主题 ID，默认 `mist-blue`（可在后台覆盖） |
| `UPDATE_CHECK_REPO` | Text | No | 版本更新检查仓库，格式 `owner/repo`，默认 `daoif/ldc-shop-lite` |
| `DEV_AUTH_BYPASS` | Text | No | 仅本地开发用，是否启用 `/dev/login`（`true/false`） |
| `DEV_AUTH_BYPASS_USERNAME` | Text | No | 仅本地开发用，开发登录用户名 |
| `DEV_AUTH_BYPASS_USER_ID` | Text | No | 仅本地开发用，开发登录用户 ID |

重点：`APP_URL` 必须是 **Text**，不能配成 Secret。
重点：`DEV_AUTH_BYPASS` 在生产环境应保持 `false` 或不配置。

---

## 7) 首次初始化数据库（必做，一次性）

### 7.1 推荐：Cloudflare 网页 SQL Console

在 D1 控制台按顺序执行：

1. `migrations/0001_init.sql`
2. `migrations/0002_admin_notifications.sql`
3. `migrations/0003_redeem_codes.sql`
4. `migrations/0004_admin_settings_and_order_ttl.sql`

顺序不能反。

执行后可用以下 SQL 验证：

```sql
SELECT name
FROM sqlite_master
WHERE type = 'table'
ORDER BY name;
```

至少应看到这些表：

- `products`
- `cards`
- `orders`
- `admin_notification_outbox`
- `stock_alert_state`
- `redeem_codes`
- `redeem_units`
- `admin_settings`
- `order_ttl_overrides`

### 7.2 可选：本地命令执行远程迁移

```bash
npm ci
npm run db:remote
```

说明：此方式需要本地具备可用的 Cloudflare 认证环境（例如 API Token）。

---

## 8) Linux DO 回调配置

### 8.1 Connect（登录）

- Callback URL：`{APP_URL}/auth/callback`

### 8.2 Credit（支付）

- Notify URL：`{APP_URL}/api/notify`
- Return URL：`{APP_URL}/callback`

---

## 9) 首次验收（建议顺序）

1. 打开首页，确认可访问
2. Linux DO 登录成功并回站
3. 后台新增商品并导入卡密
4. 下单进入支付页
5. 支付后确认订单状态变化与卡密发放
6. 可选：后台手动触发通知队列并检查发送结果

判定标准：以上步骤全部通过，视为“部署成功且生产可用”。

---

## 10) 常见问题

### Q1: 访问就报“no such table”

原因：未初始化数据库。

处理：执行第 7 节全部迁移 SQL（`0001~0004`）。

### Q2: 已配置 D1 但仍提示 DB 不存在

检查：

- `Bindings` 里变量名是否为 `DB`
- 是否绑定到了正确项目环境

### Q3: 明明是占位符，为什么也会出错

因为 `database_id = "REPLACE_..."` 会被 Wrangler 当真实 ID 处理。它不是注释。

### Q4: 能支付但不发货

检查：

- Credit 的 Notify URL 是否是 `{APP_URL}/api/notify`
- `MERCHANT_ID` / `MERCHANT_KEY` 是否与支付应用一致
- `APP_URL` 是否与实际访问域名一致

---

## 11) GitHub Actions 是否必须

不是必须。Cloudflare Git 集成本身就能部署。

仓库内 workflow 仅为可选：

- `CI`：类型检查
- `Deploy (Manual)`：手动触发部署

如果使用 `Deploy (Manual)`，需在 GitHub 配置：

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
