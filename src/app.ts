import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import {
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  GUEST_FINGERPRINT_COOKIE_NAME,
  MAX_ADMIN_IMPORT_LINES,
} from './lib/constants'
import {
  addGuestPoints,
  claimOneCard,
  countActiveProducts,
  countAllOrders,
  countAllProducts,
  countCardsForProduct,
  countChatConversations,
  countOrdersForGuest,
  createOrder,
  deductGuestPoints,
  deleteCardById,
  deleteProduct,
  findOrCreateGuest,
  getAdminSetting,
  getAdminTotalUnreadCount,
  getAvailableCount,
  getAvailableCountsForProducts,
  getGuestById,
  getGuestPoints,
  getGuestUnreadCount,
  getOrder,
  getProduct,
  getTodayDateString,
  hasCheckedInToday,
  importCards,
  listActiveProducts,
  listAllOrders,
  listAllProducts,
  listCardsForProduct,
  listChatConversations,
  listChatMessages,
  listOrdersForGuest,
  markChatReadByAdmin,
  markChatReadByGuest,
  markOrderCancelled,
  markOrderDelivered,
  performCheckin,
  sendChatMessage,
  setAdminSetting,
  updateOrderAdminStatus,
  upsertProduct,
} from './lib/db'
import { renderLiteMarkdown } from './lib/markdown'
import { signGuestSession, verifyGuestSession, signAdminSession, verifyAdminSession, type SessionGuest } from './lib/session'
import type { OrderRow, ProductRow } from './lib/db'

type Bindings = {
  DB: D1Database
  ASSETS?: Fetcher
  AUTH_SECRET?: string
  ADMIN_PASSWORD?: string
  SITE_NAME?: string
  SITE_THEME?: string
}

type Variables = {
  guest: SessionGuest | null
  isAdmin: boolean
}

type Env = {
  Bindings: Bindings
  Variables: Variables
}

const GUEST_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000
const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000
const DEFAULT_SITE_NAME = '福利小站'
const PAGE_SIZE = 20
const ADMIN_PAGE_SIZE = 50

const SITE_THEME_IDS = ['mist-blue', 'forest-green', 'grape-purple', 'sunset-orange', 'rose-pink'] as const
type SiteThemeId = (typeof SITE_THEME_IDS)[number]
const DEFAULT_SITE_THEME: SiteThemeId = 'mist-blue'

function getAuthSecret(env: Bindings): string {
  return (env.AUTH_SECRET || 'default-guest-shop-secret-change-me').trim()
}

function getAdminPassword(env: Bindings): string {
  return (env.ADMIN_PASSWORD || '123456').trim()
}

function getSiteNameFromEnv(env: Bindings): string {
  return (env.SITE_NAME || DEFAULT_SITE_NAME).trim() || DEFAULT_SITE_NAME
}

function getSiteThemeFromEnv(env: Bindings): SiteThemeId {
  const raw = (env.SITE_THEME || '').trim().toLowerCase()
  if ((SITE_THEME_IDS as readonly string[]).includes(raw)) return raw as SiteThemeId
  return DEFAULT_SITE_THEME
}

function isHttpsRequest(requestUrl: string): boolean {
  try { return new URL(requestUrl).protocol === 'https:' } catch { return false }
}

function cookieBaseOptions(requestUrl: string) {
  return {
    httpOnly: true as const,
    secure: isHttpsRequest(requestUrl),
    sameSite: 'Lax' as const,
    path: '/',
  }
}

function getClientIp(c: any): string | null {
  return c.req.header('cf-connecting-ip') || c.req.header('x-real-ip') || c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || null
}

function buildAssetRequest(requestUrl: string, pathname: string): Request {
  const u = new URL(requestUrl)
  u.pathname = pathname
  u.search = ''
  return new Request(u.toString(), { method: 'GET' })
}

async function fetchAssetFromBinding(c: any, pathname: string): Promise<Response | null> {
  const assets = c.env.ASSETS
  if (!assets || typeof assets.fetch !== 'function') return null
  try {
    const res = await assets.fetch(buildAssetRequest(c.req.url, pathname))
    if (res.status === 404) return null
    return res
  } catch { return null }
}

function isSpaShellPath(pathname: string): boolean {
  if (pathname === '/') return true
  if (pathname.startsWith('/p/')) return true
  if (pathname === '/my' || pathname.startsWith('/my/')) return true
  if (pathname === '/orders' || pathname.startsWith('/order/')) return true
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return true
  return false
}

function orderStatusText(status: string): string {
  switch (status) {
    case 'pending': return '待发货'
    case 'delivered': return '已发货'
    case 'processing': return '待处理'
    case 'invited': return '已邀请'
    case 'completed': return '已完成'
    case 'cancelled': return '已取消'
    default: return status
  }
}

async function renderSpaIndex(c: any, bootData: Record<string, unknown>): Promise<Response> {
  const res = await fetchAssetFromBinding(c, '/index.html')
  if (!res) {
    return c.text('前端资源缺失，请先执行 npm run build', 500)
  }
  const html = await res.text()
  const bootJson = JSON.stringify(bootData).replaceAll('<', '\\u003c')
  const bootScript = `<script type="application/json" id="spa-boot">${bootJson}</script>`
  const htmlWithBoot = html.includes('<div id="app"></div>')
    ? html.replace('<div id="app"></div>', `${bootScript}\n    <div id="app"></div>`)
    : html.replace('</body>', `${bootScript}\n  </body>`)
  return c.body(htmlWithBoot, 200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
  })
}

async function resolveBootData(c: any): Promise<Record<string, unknown>> {
  const guest = c.get('guest') as SessionGuest | null
  const isAdmin = c.get('isAdmin') as boolean
  const db: D1Database = c.env.DB

  const siteNameSetting = await getAdminSetting(db, 'site_name')
  const siteThemeSetting = await getAdminSetting(db, 'site_theme')
  const siteName = siteNameSetting || getSiteNameFromEnv(c.env)
  const siteTheme = siteThemeSetting ? (
    (SITE_THEME_IDS as readonly string[]).includes(siteThemeSetting) ? siteThemeSetting : getSiteThemeFromEnv(c.env)
  ) : getSiteThemeFromEnv(c.env)

  let guestInfo: { guestId: string; points: number; checkedInToday: boolean } | null = null
  if (guest) {
    const guestRow = await getGuestById(db, guest.guestId)
    if (guestRow) {
      const todayStr = getTodayDateString()
      const checkedIn = await hasCheckedInToday(db, guest.guestId, todayStr)
      guestInfo = { guestId: guest.guestId, points: guestRow.points, checkedInToday: checkedIn }
    }
  }

  return {
    guest: guestInfo,
    isAdmin,
    siteName,
    siteTheme,
  }
}

// ─── Hono App ───

export const app = new Hono<Env>()

app.onError((err, c) => {
  console.error('[Error]', err)
  return c.json({ ok: false, error: '服务器处理失败' }, 500)
})

// ─── Global Middleware: Guest + Admin auth ───

app.use('*', async (c, next) => {
  const nowMs = Date.now()
  const requestUrl = c.req.url
  const url = new URL(requestUrl)
  const pathname = url.pathname
  const secret = getAuthSecret(c.env)

  // Skip auth for static assets
  if (pathname.startsWith('/assets/') || pathname === '/favicon.svg' || pathname === '/favicon.ico' || pathname === '/health') {
    c.set('guest', null)
    c.set('isAdmin', false)
    await next()
    return
  }

  // Check admin session
  const adminToken = getCookie(c, ADMIN_SESSION_COOKIE_NAME)
  let isAdmin = false
  if (adminToken) {
    isAdmin = await verifyAdminSession(adminToken, secret, nowMs)
  }

  // Check guest session
  const guestToken = getCookie(c, SESSION_COOKIE_NAME)
  let guest: SessionGuest | null = null
  if (guestToken) {
    guest = await verifyGuestSession(guestToken, secret, nowMs)
  }

  // Auto-create guest if no session exists (for non-API POST requests or any GET)
  if (!guest && (c.req.method === 'GET' || pathname.startsWith('/api/'))) {
    const fpCookie = getCookie(c, GUEST_FINGERPRINT_COOKIE_NAME)
    const fp = fpCookie || crypto.randomUUID()
    const ip = getClientIp(c)

    try {
      const guestRow = await findOrCreateGuest(c.env.DB, { fingerprint: fp, ip, nowMs })
      guest = { guestId: guestRow.id, fingerprint: guestRow.fingerprint }

      const token = await signGuestSession(guest, secret, nowMs, GUEST_SESSION_TTL_MS)
      setCookie(c, SESSION_COOKIE_NAME, token, { ...cookieBaseOptions(requestUrl), maxAge: 365 * 24 * 60 * 60 })

      if (!fpCookie) {
        setCookie(c, GUEST_FINGERPRINT_COOKIE_NAME, fp, {
          httpOnly: false,
          secure: isHttpsRequest(requestUrl),
          sameSite: 'Lax',
          path: '/',
          maxAge: 365 * 24 * 60 * 60,
        })
      }
    } catch (err) {
      console.error('[Guest] auto-create failed', err)
    }
  }

  c.set('guest', guest)
  c.set('isAdmin', isAdmin)

  // Protect admin routes
  if (pathname.startsWith('/api/admin/') && !isAdmin) {
    return c.json({ ok: false, error: 'unauthorized' }, 401)
  }
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login') && !isAdmin) {
    if (pathname === '/admin' || pathname === '/admin/') {
      // SPA will handle showing login
    } else {
      return c.json({ ok: false, error: 'unauthorized' }, 401)
    }
  }

  await next()
})

// ─── Static Assets ───

app.get('/health', (c) => c.text('ok'))

app.get('/favicon.ico', (c) => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#3b82f6"/><text x="16" y="24" font-size="22" text-anchor="middle" fill="#fff">🎁</text></svg>'
  c.header('content-type', 'image/svg+xml; charset=utf-8')
  c.header('cache-control', 'public, max-age=604800, immutable')
  return c.body(svg, 200)
})

app.get('/assets/*', async (c) => {
  const pathname = new URL(c.req.url).pathname
  const res = await fetchAssetFromBinding(c, pathname)
  if (!res) return c.text('Not found', 404)
  return res
})

app.get('/favicon.svg', async (c) => {
  const res = await fetchAssetFromBinding(c, '/favicon.svg')
  if (!res) return c.text('Not found', 404)
  return res
})

// ─── SPA Shell ───

app.get('/', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

app.get('/p/:id', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

app.get('/my', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

app.get('/orders', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

app.get('/order/:id', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

app.get('/admin', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

app.get('/admin/*', async (c) => {
  const bootData = await resolveBootData(c)
  return renderSpaIndex(c, bootData)
})

// ─── API: Boot ───

app.get('/api/spa/boot', async (c) => {
  const bootData = await resolveBootData(c)
  return c.json({ ok: true, ...bootData })
})

// ─── API: Checkin ───

app.post('/api/checkin', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  const nowMs = Date.now()
  const result = await performCheckin(c.env.DB, guest.guestId, nowMs)

  if (!result.ok && result.alreadyDone) {
    return c.json({ ok: false, error: '今日已签到', points: result.points })
  }

  return c.json({ ok: true, message: '签到成功 +1 积分', points: result.points })
})

// ─── API: Products (public) ───

app.get('/api/spa/products', async (c) => {
  const url = new URL(c.req.url)
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const db = c.env.DB

  const total = await countActiveProducts(db)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * PAGE_SIZE

  const products = await listActiveProducts(db, { limit: PAGE_SIZE, offset })
  const productIds = products.map((p) => p.id)
  const stockMap = await getAvailableCountsForProducts(db, productIds)

  const items = products.map((p) => {
    const available = stockMap.get(p.id) || 0
    let stockText = ''
    if (p.product_type === 'invite') {
      stockText = '可兑换'
    } else if (p.product_type === 'link' && p.fixed_link) {
      stockText = '可兑换'
    } else {
      stockText = available > 0 ? (available <= 5 ? '库存紧张' : '有库存') : '暂无库存'
    }
    return {
      id: p.id,
      name: p.name,
      productType: p.product_type,
      stockText,
      hasStock: p.product_type === 'invite' || (p.product_type === 'link' && !!p.fixed_link) || available > 0,
    }
  })

  const siteNameSetting = await getAdminSetting(db, 'site_name')
  const siteName = siteNameSetting || getSiteNameFromEnv(c.env)
  const announcement = (await getAdminSetting(db, 'home_announcement')) || ''

  return c.json({
    ok: true,
    page: safePage,
    totalPages,
    siteName,
    announcement,
    items,
  })
})

app.get('/api/spa/products/:id', async (c) => {
  const productId = c.req.param('id')
  const db = c.env.DB
  const product = await getProduct(db, productId)
  if (!product || !product.is_active) return c.json({ ok: false, error: '商品不存在或已下架' }, 404)

  const available = await getAvailableCount(db, productId)
  let stockText = ''
  let hasStock = false
  if (product.product_type === 'invite') {
    stockText = '可兑换'
    hasStock = true
  } else if (product.product_type === 'link' && product.fixed_link) {
    stockText = '可兑换'
    hasStock = true
  } else {
    stockText = available > 0 ? `剩余 ${available}` : '暂无库存'
    hasStock = available > 0
  }

  return c.json({
    ok: true,
    item: {
      id: product.id,
      name: product.name,
      descriptionHtml: product.description_html || '',
      productType: product.product_type,
      stockText,
      hasStock,
    },
  })
})

// ─── API: Purchase ───

app.post('/api/purchase', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ ok: false, error: '请求格式错误' }, 400)
  }

  const productId = String(body.productId || '').trim()
  const email = String(body.email || '').trim()
  if (!productId) return c.json({ ok: false, error: '缺少商品ID' }, 400)

  const db = c.env.DB
  const nowMs = Date.now()

  const product = await getProduct(db, productId)
  if (!product || !product.is_active) return c.json({ ok: false, error: '商品不存在或已下架' }, 404)

  // Check points
  const points = await getGuestPoints(db, guest.guestId)
  if (points < 1) return c.json({ ok: false, error: '积分不足，请先签到获取积分' }, 400)

  const orderId = crypto.randomUUID()

  if (product.product_type === 'account') {
    // Auto-deliver: claim one card from stock
    const card = await claimOneCard(db, productId, nowMs)
    if (!card) return c.json({ ok: false, error: '库存不足，暂时无法兑换' }, 400)

    const deducted = await deductGuestPoints(db, guest.guestId, 1, nowMs)
    if (!deducted) return c.json({ ok: false, error: '积分不足' }, 400)

    await createOrder(db, {
      order_id: orderId,
      user_id: guest.guestId,
      username: `游客_${guest.guestId.slice(0, 8)}`,
      product_id: productId,
      product_name: product.name,
      quantity: 1,
      amount_cents: 1,
      status: 'delivered',
      email: null,
      card_keys: card.card_key,
      created_at: nowMs,
    })

    return c.json({ ok: true, orderId, status: 'delivered', cardKeys: card.card_key })

  } else if (product.product_type === 'invite') {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ ok: false, error: '请填写有效的邮箱地址' }, 400)
    }

    const deducted = await deductGuestPoints(db, guest.guestId, 1, nowMs)
    if (!deducted) return c.json({ ok: false, error: '积分不足' }, 400)

    await createOrder(db, {
      order_id: orderId,
      user_id: guest.guestId,
      username: `游客_${guest.guestId.slice(0, 8)}`,
      product_id: productId,
      product_name: product.name,
      quantity: 1,
      amount_cents: 1,
      status: 'processing',
      email,
      card_keys: null,
      created_at: nowMs,
    })

    return c.json({ ok: true, orderId, status: 'processing' })

  } else if (product.product_type === 'link') {
    let linkContent: string | null = null

    if (product.fixed_link) {
      linkContent = product.fixed_link
    } else {
      const card = await claimOneCard(db, productId, nowMs)
      if (!card) return c.json({ ok: false, error: '库存不足，暂时无法兑换' }, 400)
      linkContent = card.card_key
    }

    const deducted = await deductGuestPoints(db, guest.guestId, 1, nowMs)
    if (!deducted) return c.json({ ok: false, error: '积分不足' }, 400)

    await createOrder(db, {
      order_id: orderId,
      user_id: guest.guestId,
      username: `游客_${guest.guestId.slice(0, 8)}`,
      product_id: productId,
      product_name: product.name,
      quantity: 1,
      amount_cents: 1,
      status: 'delivered',
      email: null,
      card_keys: linkContent,
      created_at: nowMs,
    })

    return c.json({ ok: true, orderId, status: 'delivered', cardKeys: linkContent })
  }

  return c.json({ ok: false, error: '未知商品类型' }, 400)
})

// ─── API: Guest Orders ───

app.get('/api/spa/orders', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  const url = new URL(c.req.url)
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const db = c.env.DB

  const total = await countOrdersForGuest(db, guest.guestId)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * PAGE_SIZE

  const orders = await listOrdersForGuest(db, { guestId: guest.guestId, limit: PAGE_SIZE, offset })

  const items = orders.map((o) => ({
    orderId: o.order_id,
    productName: o.product_name,
    status: o.status,
    statusText: orderStatusText(o.status),
    createdAt: o.created_at,
  }))

  return c.json({ ok: true, page: safePage, totalPages, items })
})

app.get('/api/spa/orders/:id', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  const orderId = c.req.param('id')
  const db = c.env.DB
  const order = await getOrder(db, orderId)
  if (!order || order.user_id !== guest.guestId) return c.json({ ok: false, error: '订单不存在' }, 404)

  return c.json({
    ok: true,
    item: {
      orderId: order.order_id,
      productName: order.product_name,
      productId: order.product_id,
      status: order.status,
      statusText: orderStatusText(order.status),
      cardKeys: order.card_keys || '',
      email: order.email || '',
      adminNote: order.admin_note || '',
      createdAt: order.created_at,
      deliveredAt: order.delivered_at,
    },
  })
})

// ─── API: Guest Info ───

app.get('/api/spa/guest', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  const db = c.env.DB
  const guestRow = await getGuestById(db, guest.guestId)
  if (!guestRow) return c.json({ ok: false, error: '游客不存在' }, 404)

  const todayStr = getTodayDateString()
  const checkedIn = await hasCheckedInToday(db, guest.guestId, todayStr)
  const orderCount = await countOrdersForGuest(db, guest.guestId)

  return c.json({
    ok: true,
    guestId: guestRow.id,
    points: guestRow.points,
    checkedInToday: checkedIn,
    orderCount,
    createdAt: guestRow.created_at,
  })
})

// ─── Admin Auth ───

app.post('/api/admin/login', async (c) => {
  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const password = String(body.password || '').trim()
  const expected = getAdminPassword(c.env)

  if (password !== expected) {
    return c.json({ ok: false, error: '口令错误' }, 403)
  }

  const secret = getAuthSecret(c.env)
  const nowMs = Date.now()
  const token = await signAdminSession(secret, nowMs, ADMIN_SESSION_TTL_MS)
  setCookie(c, ADMIN_SESSION_COOKIE_NAME, token, { ...cookieBaseOptions(c.req.url), maxAge: 24 * 60 * 60 })

  return c.json({ ok: true })
})

app.post('/api/admin/logout', (c) => {
  deleteCookie(c, ADMIN_SESSION_COOKIE_NAME, { path: '/' })
  return c.json({ ok: true })
})

// ─── Admin API: Products ───

app.get('/api/admin/products', async (c) => {
  const url = new URL(c.req.url)
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const keyword = (url.searchParams.get('q') || '').trim()
  const db = c.env.DB

  const total = await countAllProducts(db, keyword)
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * ADMIN_PAGE_SIZE

  const products = await listAllProducts(db, { limit: ADMIN_PAGE_SIZE, offset, keyword })
  const productIds = products.map((p) => p.id)
  const stockMap = await getAvailableCountsForProducts(db, productIds)

  const items = products.map((p) => ({
    id: p.id,
    name: p.name,
    productType: p.product_type,
    isActive: p.is_active,
    sortOrder: p.sort_order,
    stockCount: stockMap.get(p.id) || 0,
    fixedLink: p.fixed_link || '',
    createdAt: p.created_at,
  }))

  return c.json({ ok: true, page: safePage, totalPages, items })
})

app.get('/api/admin/products/:id', async (c) => {
  const productId = c.req.param('id')
  const product = await getProduct(c.env.DB, productId)
  if (!product) return c.json({ ok: false, error: '商品不存在' }, 404)

  const stockCount = await getAvailableCount(c.env.DB, productId)

  return c.json({
    ok: true,
    item: {
      id: product.id,
      name: product.name,
      descriptionMd: product.description_md || '',
      descriptionHtml: product.description_html || '',
      imageUrl: product.image_url || '',
      priceCents: product.price_cents,
      isActive: product.is_active,
      sortOrder: product.sort_order,
      productType: product.product_type,
      fixedLink: product.fixed_link || '',
      stockCount,
    },
  })
})

app.post('/api/admin/products', async (c) => {
  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const name = String(body.name || '').trim()
  if (!name) return c.json({ ok: false, error: '商品名称不能为空' }, 400)

  const id = body.id ? String(body.id).trim() : crypto.randomUUID().slice(0, 8)
  const descriptionMd = String(body.descriptionMd || '').trim() || null
  const descriptionHtml = descriptionMd ? renderLiteMarkdown(descriptionMd) : null
  const productType = (['account', 'invite', 'link'].includes(body.productType) ? body.productType : 'account') as 'account' | 'invite' | 'link'
  const fixedLink = String(body.fixedLink || '').trim() || null
  const isActive = body.isActive === false ? 0 : 1
  const sortOrder = Number.parseInt(String(body.sortOrder || '0'), 10) || 0

  await upsertProduct(c.env.DB, {
    id,
    name,
    description_md: descriptionMd,
    description_html: descriptionHtml,
    image_url: String(body.imageUrl || '').trim() || null,
    price_cents: 1,
    is_active: isActive,
    sort_order: sortOrder,
    product_type: productType,
    fixed_link: fixedLink,
    nowMs: Date.now(),
  })

  return c.json({ ok: true, id })
})

app.delete('/api/admin/products/:id', async (c) => {
  const productId = c.req.param('id')
  const deleted = await deleteProduct(c.env.DB, productId)
  return c.json({ ok: deleted })
})

// ─── Admin API: Cards (Stock) ───

app.get('/api/admin/products/:id/cards', async (c) => {
  const productId = c.req.param('id')
  const url = new URL(c.req.url)
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const db = c.env.DB

  const total = await countCardsForProduct(db, productId)
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * ADMIN_PAGE_SIZE

  const cards = await listCardsForProduct(db, { productId, limit: ADMIN_PAGE_SIZE, offset })

  return c.json({
    ok: true,
    page: safePage,
    totalPages,
    total,
    items: cards.map((card) => ({
      id: card.id,
      cardKey: card.card_key,
      isUsed: card.is_used,
      createdAt: card.created_at,
    })),
  })
})

app.post('/api/admin/products/:id/cards/import', async (c) => {
  const productId = c.req.param('id')
  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const raw = String(body.data || '').trim()
  if (!raw) return c.json({ ok: false, error: '导入内容不能为空' }, 400)

  const lines = raw.split(/[\n,]+/).map((s: string) => s.trim()).filter(Boolean)
  if (lines.length > MAX_ADMIN_IMPORT_LINES) {
    return c.json({ ok: false, error: `单次导入不能超过 ${MAX_ADMIN_IMPORT_LINES} 条` }, 400)
  }

  const inserted = await importCards(c.env.DB, productId, lines, Date.now())
  return c.json({ ok: true, inserted, total: lines.length })
})

app.delete('/api/admin/cards/:id', async (c) => {
  const cardId = Number.parseInt(c.req.param('id'), 10)
  if (!Number.isFinite(cardId)) return c.json({ ok: false, error: '无效ID' }, 400)

  let body: any
  try { body = await c.req.json() } catch { body = {} }
  const productId = String(body.productId || '').trim()
  if (!productId) return c.json({ ok: false, error: '缺少商品ID' }, 400)

  const deleted = await deleteCardById(c.env.DB, { id: cardId, productId })
  return c.json({ ok: deleted })
})

// ─── Admin API: Orders ───

app.get('/api/admin/orders', async (c) => {
  const url = new URL(c.req.url)
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const keyword = (url.searchParams.get('q') || '').trim()
  const productType = (url.searchParams.get('type') || '').trim()
  const db = c.env.DB

  const total = await countAllOrders(db, keyword, productType || null)
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * ADMIN_PAGE_SIZE

  const orders = await listAllOrders(db, { limit: ADMIN_PAGE_SIZE, offset, keyword, productType: productType || null })

  const items = orders.map((o) => ({
    orderId: o.order_id,
    userId: o.user_id,
    productName: o.product_name,
    productId: o.product_id,
    status: o.status,
    statusText: orderStatusText(o.status),
    email: o.email || '',
    adminStatus: o.admin_status || '',
    adminNote: o.admin_note || '',
    cardKeys: o.card_keys || '',
    createdAt: o.created_at,
  }))

  return c.json({ ok: true, page: safePage, totalPages, items })
})

app.get('/api/admin/orders/:id', async (c) => {
  const orderId = c.req.param('id')
  const order = await getOrder(c.env.DB, orderId)
  if (!order) return c.json({ ok: false, error: '订单不存在' }, 404)

  return c.json({
    ok: true,
    item: {
      orderId: order.order_id,
      userId: order.user_id,
      productName: order.product_name,
      productId: order.product_id,
      status: order.status,
      statusText: orderStatusText(order.status),
      email: order.email || '',
      adminStatus: order.admin_status || '',
      adminNote: order.admin_note || '',
      cardKeys: order.card_keys || '',
      createdAt: order.created_at,
      deliveredAt: order.delivered_at,
    },
  })
})

app.post('/api/admin/orders/:id/status', async (c) => {
  const orderId = c.req.param('id')
  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const adminStatus = String(body.adminStatus || '').trim()
  const adminNote = String(body.adminNote || '').trim() || null
  if (!adminStatus) return c.json({ ok: false, error: '缺少状态' }, 400)

  await updateOrderAdminStatus(c.env.DB, orderId, adminStatus, adminNote, Date.now())
  return c.json({ ok: true })
})

app.post('/api/admin/orders/:id/cancel', async (c) => {
  const orderId = c.req.param('id')
  const db = c.env.DB
  const order = await getOrder(db, orderId)
  if (!order) return c.json({ ok: false, error: '订单不存在' }, 404)

  await markOrderCancelled(db, orderId, Date.now())
  // Refund 1 point
  await addGuestPoints(db, order.user_id, 1, Date.now())

  return c.json({ ok: true })
})

// ─── API: Chat (Guest) ───

app.get('/api/chat/messages', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  const url = new URL(c.req.url)
  const beforeId = Number.parseInt(url.searchParams.get('before') || '0', 10) || null

  const messages = await listChatMessages(c.env.DB, guest.guestId, { limit: 50, beforeId })
  await markChatReadByGuest(c.env.DB, guest.guestId)

  return c.json({ ok: true, messages })
})

app.post('/api/chat/messages', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: false, error: '未识别游客身份' }, 401)

  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const content = String(body.content || '').trim()
  if (!content) return c.json({ ok: false, error: '消息不能为空' }, 400)
  if (content.length > 1000) return c.json({ ok: false, error: '消息长度不能超过 1000 字' }, 400)

  const id = await sendChatMessage(c.env.DB, {
    guestId: guest.guestId,
    sender: 'guest',
    content,
    nowMs: Date.now(),
  })

  return c.json({ ok: true, id })
})

app.get('/api/chat/unread', async (c) => {
  const guest = c.get('guest')
  if (!guest) return c.json({ ok: true, count: 0 })

  const count = await getGuestUnreadCount(c.env.DB, guest.guestId)
  return c.json({ ok: true, count })
})

// ─── Admin API: Chat ───

app.get('/api/admin/chat/conversations', async (c) => {
  const url = new URL(c.req.url)
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const db = c.env.DB

  const total = await countChatConversations(db)
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * ADMIN_PAGE_SIZE

  const conversations = await listChatConversations(db, { limit: ADMIN_PAGE_SIZE, offset })

  return c.json({ ok: true, page: safePage, totalPages, items: conversations })
})

app.get('/api/admin/chat/conversations/:guestId', async (c) => {
  const guestId = c.req.param('guestId')
  const url = new URL(c.req.url)
  const beforeId = Number.parseInt(url.searchParams.get('before') || '0', 10) || null

  const messages = await listChatMessages(c.env.DB, guestId, { limit: 50, beforeId })
  await markChatReadByAdmin(c.env.DB, guestId)

  return c.json({ ok: true, guestId, messages })
})

app.post('/api/admin/chat/conversations/:guestId', async (c) => {
  const guestId = c.req.param('guestId')

  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const content = String(body.content || '').trim()
  if (!content) return c.json({ ok: false, error: '消息不能为空' }, 400)
  if (content.length > 2000) return c.json({ ok: false, error: '消息长度不能超过 2000 字' }, 400)

  const id = await sendChatMessage(c.env.DB, {
    guestId,
    sender: 'admin',
    content,
    nowMs: Date.now(),
  })

  return c.json({ ok: true, id })
})

app.get('/api/admin/chat/unread', async (c) => {
  const count = await getAdminTotalUnreadCount(c.env.DB)
  return c.json({ ok: true, count })
})

// ─── Admin API: Settings ───

app.get('/api/admin/settings', async (c) => {
  const db = c.env.DB
  const siteName = (await getAdminSetting(db, 'site_name')) || getSiteNameFromEnv(c.env)
  const siteTheme = (await getAdminSetting(db, 'site_theme')) || getSiteThemeFromEnv(c.env)
  const announcement = (await getAdminSetting(db, 'home_announcement')) || ''

  return c.json({
    ok: true,
    siteName,
    siteTheme,
    announcement,
    themes: [...SITE_THEME_IDS],
  })
})

app.post('/api/admin/settings', async (c) => {
  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '请求格式错误' }, 400) }

  const nowMs = Date.now()
  const db = c.env.DB

  if (body.siteName != null) {
    await setAdminSetting(db, 'site_name', String(body.siteName).trim().slice(0, 40), nowMs)
  }
  if (body.siteTheme != null) {
    const theme = String(body.siteTheme).trim().toLowerCase()
    if ((SITE_THEME_IDS as readonly string[]).includes(theme)) {
      await setAdminSetting(db, 'site_theme', theme, nowMs)
    }
  }
  if (body.announcement != null) {
    await setAdminSetting(db, 'home_announcement', String(body.announcement).trim().slice(0, 2000), nowMs)
  }

  return c.json({ ok: true })
})

// ─── Catch-all: SPA fallback ───

app.get('*', async (c) => {
  const pathname = new URL(c.req.url).pathname
  if (isSpaShellPath(pathname)) {
    const bootData = await resolveBootData(c)
    return renderSpaIndex(c, bootData)
  }
  return c.text('Not found', 404)
})
