# LDC Shop Lite：Linux DO 登录（Connect）与支付（Credit/EPay）对接技术文档

## 简明总结

Lite 版只对接两个外部系统：`connect.linux.do` 用于登录授权，`credit.linux.do`（EPay）用于支付。我们的目标是把“登录→下单→支付→回调→发货/查单”做成**短路径、低 CPU、可排障**的流程：该严格的（验签、金额校验、幂等、库存预留）必须严格；该简化的（轮询、图片代理、重渲染）坚决不做或做成可控开关。

> 说明：本文是工程对接文档，不是官方协议文档；具体字段与参数以 Linux DO 平台实际行为为准。文中给出的端点与字段基于可验证接口行为与常见 EPay/OAuth2 习惯用法，用于指导 Lite 的“中立实现”。
> 文档边界：本文只描述登录/支付协议与安全要点；部署步骤请看 `docs/public/DEPLOY_CLOUDFLARE.md`。

---

## 1) 名词与边界（先对齐）

### 1.1 参与方

- **Browser**：用户浏览器
- **Worker**：我们的 Cloudflare Worker（Lite 站点）
- **Connect**：`https://connect.linux.do`（登录授权站）
- **Credit/EPay**：`https://credit.linux.do`（支付站，EPay 接口）
- **D1**：我们的数据存储（订单/库存等）

### 1.2 两条关键原则（以后排障都靠它）

1) **登录只解决“你是谁”**：Connect 负责返回用户身份信息；Worker 负责把身份写成安全的会话（Cookie）。
2) **支付只信“服务端回调 notify”**：用户浏览器的返回页（`return_url`）只用于体验；订单是否真的支付成功，以 `notify_url` 的验签回调为准。

---

## 2) 需要准备的配置（环境变量 + 平台回调）

### 2.1 Worker 侧环境变量（建议最小集合）

| Name | Purpose |
|---|---|
| `APP_URL` | Site base URL, e.g. `https://shop.example.com` |
| `AUTH_SECRET` | Session signing secret |
| `OAUTH_CLIENT_ID` | Connect client id |
| `OAUTH_CLIENT_SECRET` | Connect client secret |
| `MERCHANT_ID` | EPay merchant id (`pid`) |
| `MERCHANT_KEY` | EPay merchant key (used for `MD5` sign) |
| `PAY_URL` | Optional override, default `https://credit.linux.do/epay/pay/submit.php` |
| `ADMIN_USERNAME` | Single admin username (Lite rule) |

> 备注：Lite 是纯 Worker 运行时读取 env，不依赖 Next.js 的“构建期注入”。因此 `PAY_URL` 是否 secret 不影响签名逻辑本身。

### 2.2 平台侧需要配置的回调 URL

你需要在 Connect/Credit 的应用配置里填“回调地址”。建议 Lite 统一使用以下路径：

```text
Login callback:  {APP_URL}/auth/callback
Notify URL:      {APP_URL}/api/notify
Return URL:      {APP_URL}/callback
```

注意点：
- `Notify URL` 是支付平台主动请求我们（通常是 GET，也可能 POST），需要公网可达。
- `Return URL` 是支付后浏览器跳回站内，用来展示“支付完成/等待确认”的页面，**不作为最终凭证**。

---

## 3) 登录对接：Connect（OAuth2/OIDC）详细流程

### 3.1 我们需要从 Connect 拿到什么

Lite 只需要能把订单绑定到一个稳定的用户标识即可：
- `user_id`：字符串化 ID（用于订单归属）
- `username`：用户名（用于展示、管理员判断）
- optional：`avatar_url`（仅用于 UI）
- optional：`trust_level`（如果你未来要做风控/限购策略）

Connect 的 userinfo 返回字段通常类似：

```json
{
  "id": 123,
  "username": "alice",
  "email": "alice@example.com",
  "avatar_url": "https://...",
  "trust_level": 2
}
```

### 3.2 端点（按当前接口约定）

```text
Authorization endpoint: https://connect.linux.do/oauth2/authorize
Token endpoint:         https://connect.linux.do/oauth2/token
Userinfo endpoint:      https://connect.linux.do/api/user
Issuer:                 https://connect.linux.do/
```

### 3.3 完整时序（建议实现）

用“去柜台办证”的类比：  
`/login` 是我们给用户一张“去办证的引导单”，Connect 是办证处；办完后用户拿着“回执 code”回来，我们再去后台把它换成“身份证明 access_token”，最后给用户发一张“本站通行证 session cookie”。

```text
Browser -> Worker:   GET /login/start?next=...
Worker  -> Browser:  302 to Connect /oauth2/authorize?...&state=...&redirect_uri=...

Browser -> Connect:  GET /oauth2/authorize ...
Connect -> Browser:  302 back to {APP_URL}/auth/callback?code=...&state=...

Browser -> Worker:   GET /auth/callback?code=...&state=...
Worker  -> Connect:  POST /oauth2/token (grant_type=authorization_code, code, client_id, client_secret, redirect_uri)
Worker  -> Connect:  GET /api/user (Authorization: Bearer access_token)
Worker  -> Browser:  Set-Cookie session=...; 302 to /
```

### 3.4 必须做的安全措施（否则容易“串号/被劫持”）

#### A) `state`：防止登录 CSRF

- Worker 在发起授权前生成随机 `state`，写入短期 Cookie（例如 10 分钟）。
- 回调时必须校验 URL 里的 `state` 与 Cookie 里的 `state` 一致，否则拒绝。

#### B) redirect 安全：避免开放重定向

登录前通常会带一个“登录成功后回到哪里”的参数（例如 `next=/order/xxx`）。  
必须限制为站内相对路径，禁止外部 URL：

```text
Allowed:  /, /p/123, /orders, /order/ORD...
Denied:   https://evil.com, //evil.com, javascript:...
```

#### C) Cookie 基础安全属性（建议固定）

```text
HttpOnly: true
Secure:   true
SameSite: Lax
Path:     /
```

#### D) 会话内容要“可验证、可过期”

Lite 推荐：会话 cookie 内是一个签名过的 payload（例如 `base64(payload).base64(hmac)`），至少包含：

```text
user_id, username, iat, exp
```

这样每个请求验证 cookie 只需要一次 HMAC，不需要查库。

---

## 4) 支付对接：Credit / EPay 详细流程

### 4.1 两种回调：`notify_url` vs `return_url`

- `notify_url`：支付平台→我们（服务端回调），用于最终确认支付成功；必须验签、校验金额、做幂等。
- `return_url`：用户→我们（浏览器跳回），只用于页面提示与引导用户查看订单，不保证一定到达，也不保证参数可信。

结论：**订单状态的最终推进，只在 `notify_url` 做。**

### 4.2 发起支付（提交到 `submit.php`）

常见兼容参数形状如下（Lite 也建议沿用，便于兼容）：

```text
pid:         {MERCHANT_ID}
type:        epay
out_trade_no:{ORDER_ID or PAYMENT_ATTEMPT_ID}
notify_url:  {APP_URL}/api/notify
return_url:  {APP_URL}/callback
name:        product name (string)
money:       amount with 2 decimals, e.g. "12.34"
sign_type:   MD5
sign:        md5(sorted_params + MERCHANT_KEY)
```

#### A) 生成签名（中立算法）

```text
sign = MD5(query_string + merchant_key)

query_string:
  - take all params except "sign" and "sign_type"
  - drop keys with empty/null/undefined values
  - sort keys ascending
  - join as "k=v" with "&"
```

伪代码（仅表达算法，不绑定语言/框架）：

```text
function generateSign(params, key):
  pairs = []
  for each (k, v) in params:
    if k in ["sign", "sign_type"]: continue
    if v is "" or v is null or v is undefined: continue
    pairs.append([k, String(v)])
  pairs.sortByKeyAsc()
  qs = pairs.map(kv => kv[0] + "=" + kv[1]).join("&")
  return md5(qs + key)
```

#### B) 为什么建议用“HTML form 自动提交”

Lite 目标是“少请求、少 JS”。最佳实践是：
- `POST /order/create` 成功后，直接返回一个只有 `<form>` 的 HTML，自动提交到 `PAY_URL`；
- 这样用户不需要再点一次“去支付”，也不需要额外 API。

### 4.3 订单号与“再次支付”（Lite 当前策略）

Lite 当前策略是：**同一订单复用同一支付单号**。  
也就是一次订单创建后，后续用户点击“去支付/再次支付”都复用同一个 `out_trade_no`，不再为每次点击生成新单号。

```text
order_id:           ORD... (stable)
payment_attempt_id: ORD... (stable for this order)
```

这样做的目的：
- 避免“反复点按钮”在支付平台生成大量失败或关闭记录
- 让订单与支付流水的一对一关系更清晰，排障更容易

兼容说明：
- 历史订单如果使用过 `_retry` 后缀，回调归并逻辑继续兼容，不影响旧数据。

---

## 5) `notify_url` 回调：必须做到“快、准、可重复”

### 5.1 回调里最重要的 4 件事

1) **验签**：不验签等于任何人都能伪造“支付成功”
2) **校验金额**：防止“少付一点钱也发货”
3) **幂等**：回调可能重复，必须重复执行也安全
4) **落库优先**：先把订单状态推进，再做可选的通知/统计（通知可以异步或不做）

### 5.2 建议的处理骨架（中立伪代码）

```text
function handleNotify(params):
  if !verifySign(params): return "fail"

  orderId = normalizeOutTradeNo(params.out_trade_no)
  order = db.loadOrder(orderId)
  if !order:
    log("unknown order", orderId)
    return "success"

  if !amountMatches(order.amount, params.money):
    log("amount mismatch", orderId)
    return "fail"

  if params.trade_status != "TRADE_SUCCESS":
    return "success"

  if order.status == "delivered":
    return "success"

  # idempotent fulfill:
  db.markPaidOrDelivered(orderId, params.trade_no, params.money)
  db.consumeReservedCards(orderId)   # safe even if repeated

  return "success"
```

### 5.3 关于“用户取消支付”的回调

在实际对接中，通常只稳定拿到 `TRADE_SUCCESS`，不应依赖“取消/关闭”回调。  
工程上的稳妥假设是：**你可能拿不到“用户取消”的回调**。因此 Lite 的策略应是：

- 订单创建后 `pending` 保留 5 分钟（锁单 TTL）
- 超时后按需取消（`pending` → `cancelled` 并释放预留）
- 如用户回来表示“我付了但没发货”：提供“手动刷新/查单”，必要时管理员查单补发
- 若订单已取消后才收到成功回调：标记为 `paid_anomaly`（异常已支付），不自动发货，交由管理员人工处理

---

## 6) 主动查单（EPay API）：只当“补救”，不要当“常态”

### 6.1 API 端点（常见接入形态）

默认：

```text
https://credit.linux.do/epay/api.php
```

请求参数：

```text
act=order
pid={MERCHANT_ID}
key={MERCHANT_KEY}
out_trade_no={payment_attempt_id or order_id}
```

响应（常见形状，需以实际为准）：

```json
{ "code": 1, "status": 1, "msg": "success", "trade_no": "...", "money": "12.34" }
```

Lite 的使用建议：
- 只提供两处入口：
  1) 用户订单详情页点“刷新支付状态”（手动）
  2) 管理后台“查单/补发”（低频）
- 不做“每 3 秒轮询”这种自动行为（会放大请求与 CPU 风险）

---

## 7) Workers 免费额度下的“省电实现要点”（只针对登录与支付）

### 7.1 登录回调要轻

登录回调的 CPU 主要来自：
- 解析参数 + 验证 state
- 2 次外部请求（token + userinfo）
- 生成会话 cookie

建议：
- 回调里不要做“写多张表/回填统计/初始化迁移”
- 只在必要时写 `login_users`（甚至可延后到用户进入站内后再写）

### 7.2 支付回调要更轻

`notify` 是支付平台重试的入口，越重越容易形成“重试风暴”。建议：
- 严格控制 DB 操作数量（1 次读取 + 1~2 次更新）
- 不在回调里做外部网络请求（不要查单、不要发第三方通知）
- 日志只打关键字段（order_id、trade_no、result），禁止打印密钥/签名原文

---

## 8) 验收清单（后续拆 TODO 用）

登录（Connect）：
- `GET /login/start?next=...` 能直接跳转到 Connect 授权页（`GET /login` 仅作兼容跳转）
- `GET /auth/callback` 能校验 `state`，换取 token 并获取 userinfo
- 成功后写入会话 cookie，刷新后仍保持登录态
- `ADMIN_USERNAME` 能正确判定管理员

支付（Credit/EPay）：
- `POST /order/create` 能创建 `pending` 订单并完成库存预留
- 能生成正确的支付参数与 `MD5` 签名，并通过 `<form>` 跳转到 `PAY_URL`
- `GET|POST /api/notify` 能正确验签、校验金额、幂等发货，并返回精确的 `success`/`fail`
- 订单页“手动刷新状态”能触发查单补救（低频）
- 超时 5 分钟的 `pending` 订单能被按需取消并释放预留
