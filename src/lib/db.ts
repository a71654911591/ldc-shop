// ─── Type Definitions ───

export type ProductType = 'account' | 'invite' | 'link'

export type ProductRow = {
  id: string
  name: string
  description_md: string | null
  description_html: string | null
  image_url: string | null
  price_cents: number
  is_active: number
  sort_order: number
  product_type: ProductType
  fixed_link: string | null
  created_at: number
  updated_at: number
}

export type OrderStatus = 'pending' | 'delivered' | 'processing' | 'invited' | 'completed' | 'cancelled'

export type OrderRow = {
  order_id: string
  user_id: string
  username: string
  product_id: string
  product_name: string
  quantity: number
  amount_cents: number
  status: OrderStatus
  payment_attempt_id: string
  trade_no: string | null
  card_keys: string | null
  email: string | null
  admin_status: string | null
  admin_note: string | null
  created_at: number
  paid_at: number | null
  delivered_at: number | null
  cancelled_at: number | null
}

export type CardRow = {
  id: number
  product_id: string
  card_key: string
}

export type CardAdminRow = {
  id: number
  product_id: string
  card_key: string
  is_used: number
  reserved_order_id: string | null
  reserved_at: number | null
  used_at: number | null
  created_at: number
}

export type GuestRow = {
  id: string
  fingerprint: string
  ip: string | null
  points: number
  last_checkin_date: string | null
  created_at: number
  updated_at: number
}

export type CheckinRow = {
  id: number
  guest_id: string
  checkin_date: string
  points_earned: number
  created_at: number
}

// ─── Helpers ───

function asInt(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim()) return Number.parseInt(value, 10)
  return 0
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value
  if (value == null) return ''
  return String(value)
}

function asNullableString(value: unknown): string | null {
  if (value == null) return null
  return asString(value)
}

function asNullableInt(value: unknown): number | null {
  if (value == null) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim()) {
    const n = Number.parseInt(value, 10)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function mapProductRow(row: any): ProductRow {
  return {
    id: asString(row.id),
    name: asString(row.name),
    description_md: row.description_md ?? null,
    description_html: row.description_html ?? null,
    image_url: row.image_url ?? null,
    price_cents: asInt(row.price_cents),
    is_active: asInt(row.is_active),
    sort_order: asInt(row.sort_order),
    product_type: (['account', 'invite', 'link'].includes(asString(row.product_type)) ? asString(row.product_type) : 'account') as ProductType,
    fixed_link: asNullableString(row.fixed_link),
    created_at: asInt(row.created_at),
    updated_at: asInt(row.updated_at),
  }
}

function mapOrderRow(row: any): OrderRow {
  return {
    order_id: asString(row.order_id),
    user_id: asString(row.user_id),
    username: asString(row.username),
    product_id: asString(row.product_id),
    product_name: asString(row.product_name),
    quantity: asInt(row.quantity),
    amount_cents: asInt(row.amount_cents),
    status: asString(row.status) as OrderStatus,
    payment_attempt_id: asString(row.payment_attempt_id),
    trade_no: row.trade_no ?? null,
    card_keys: row.card_keys ?? null,
    email: asNullableString(row.email),
    admin_status: asNullableString(row.admin_status),
    admin_note: asNullableString(row.admin_note),
    created_at: asInt(row.created_at),
    paid_at: row.paid_at == null ? null : asInt(row.paid_at),
    delivered_at: row.delivered_at == null ? null : asInt(row.delivered_at),
    cancelled_at: row.cancelled_at == null ? null : asInt(row.cancelled_at),
  }
}

function mapGuestRow(row: any): GuestRow {
  return {
    id: asString(row.id),
    fingerprint: asString(row.fingerprint),
    ip: asNullableString(row.ip),
    points: asInt(row.points),
    last_checkin_date: asNullableString(row.last_checkin_date),
    created_at: asInt(row.created_at),
    updated_at: asInt(row.updated_at),
  }
}

// ─── Guest Operations ───

export async function getGuestById(db: D1Database, guestId: string): Promise<GuestRow | null> {
  const res = await db.prepare(`SELECT * FROM guests WHERE id = ?1 LIMIT 1`).bind(guestId).all()
  const row = res.results?.[0] as any
  if (!row) return null
  return mapGuestRow(row)
}

export async function getGuestByFingerprint(db: D1Database, fingerprint: string): Promise<GuestRow | null> {
  const res = await db.prepare(`SELECT * FROM guests WHERE fingerprint = ?1 LIMIT 1`).bind(fingerprint).all()
  const row = res.results?.[0] as any
  if (!row) return null
  return mapGuestRow(row)
}

export async function createGuest(db: D1Database, opts: { id: string; fingerprint: string; ip: string | null; nowMs: number }): Promise<GuestRow> {
  await db.prepare(
    `INSERT INTO guests (id, fingerprint, ip, points, last_checkin_date, created_at, updated_at)
     VALUES (?1, ?2, ?3, 0, NULL, ?4, ?4)`
  ).bind(opts.id, opts.fingerprint, opts.ip, opts.nowMs).run()
  return {
    id: opts.id,
    fingerprint: opts.fingerprint,
    ip: opts.ip,
    points: 0,
    last_checkin_date: null,
    created_at: opts.nowMs,
    updated_at: opts.nowMs,
  }
}

export async function findOrCreateGuest(db: D1Database, opts: { fingerprint: string; ip: string | null; nowMs: number }): Promise<GuestRow> {
  const existing = await getGuestByFingerprint(db, opts.fingerprint)
  if (existing) {
    if (opts.ip && opts.ip !== existing.ip) {
      await db.prepare(`UPDATE guests SET ip = ?1, updated_at = ?2 WHERE id = ?3`).bind(opts.ip, opts.nowMs, existing.id).run()
    }
    return { ...existing, ip: opts.ip || existing.ip }
  }

  const id = crypto.randomUUID()
  try {
    return await createGuest(db, { id, fingerprint: opts.fingerprint, ip: opts.ip, nowMs: opts.nowMs })
  } catch {
    const after = await getGuestByFingerprint(db, opts.fingerprint)
    if (after) return after
    throw new Error('Failed to create guest')
  }
}

export async function getGuestPoints(db: D1Database, guestId: string): Promise<number> {
  const res = await db.prepare(`SELECT points FROM guests WHERE id = ?1 LIMIT 1`).bind(guestId).all()
  const row = res.results?.[0] as any
  return asInt(row?.points)
}

export async function deductGuestPoints(db: D1Database, guestId: string, amount: number, nowMs: number): Promise<boolean> {
  const res = await db.prepare(
    `UPDATE guests SET points = points - ?2, updated_at = ?3 WHERE id = ?1 AND points >= ?2`
  ).bind(guestId, amount, nowMs).run()
  return (res.meta?.changes || 0) > 0
}

export async function addGuestPoints(db: D1Database, guestId: string, amount: number, nowMs: number): Promise<void> {
  await db.prepare(
    `UPDATE guests SET points = points + ?2, updated_at = ?3 WHERE id = ?1`
  ).bind(guestId, amount, nowMs).run()
}

// ─── Checkin Operations ───

export function getTodayDateString(): string {
  const d = new Date()
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

export async function hasCheckedInToday(db: D1Database, guestId: string, todayStr: string): Promise<boolean> {
  const res = await db.prepare(
    `SELECT id FROM checkins WHERE guest_id = ?1 AND checkin_date = ?2 LIMIT 1`
  ).bind(guestId, todayStr).all()
  return !!(res.results?.[0])
}

export async function performCheckin(db: D1Database, guestId: string, nowMs: number): Promise<{ ok: boolean; alreadyDone: boolean; points: number }> {
  const todayStr = getTodayDateString()
  const already = await hasCheckedInToday(db, guestId, todayStr)
  if (already) {
    const pts = await getGuestPoints(db, guestId)
    return { ok: false, alreadyDone: true, points: pts }
  }

  try {
    await db.prepare(
      `INSERT INTO checkins (guest_id, checkin_date, points_earned, created_at) VALUES (?1, ?2, 1, ?3)`
    ).bind(guestId, todayStr, nowMs).run()
  } catch (err) {
    const msg = String((err as any)?.message || '')
    if (msg.includes('UNIQUE constraint failed')) {
      const pts = await getGuestPoints(db, guestId)
      return { ok: false, alreadyDone: true, points: pts }
    }
    throw err
  }

  await db.prepare(
    `UPDATE guests SET points = points + 1, last_checkin_date = ?2, updated_at = ?3 WHERE id = ?1`
  ).bind(guestId, todayStr, nowMs).run()

  const pts = await getGuestPoints(db, guestId)
  return { ok: true, alreadyDone: false, points: pts }
}

// ─── Product Operations ───

export async function getProduct(db: D1Database, productId: string): Promise<ProductRow | null> {
  const res = await db.prepare(
    `SELECT * FROM products WHERE id = ?1 LIMIT 1`
  ).bind(productId).all()
  const row = res.results?.[0] as any
  if (!row) return null
  return mapProductRow(row)
}

export async function listActiveProducts(db: D1Database, opts: { limit: number; offset: number }): Promise<ProductRow[]> {
  const res = await db.prepare(
    `SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC LIMIT ?1 OFFSET ?2`
  ).bind(opts.limit, opts.offset).all()
  return ((res.results || []) as any[]).map(mapProductRow)
}

export async function countActiveProducts(db: D1Database): Promise<number> {
  const res = await db.prepare(`SELECT COUNT(1) AS cnt FROM products WHERE is_active = 1`).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function listAllProducts(db: D1Database, opts: { limit: number; offset: number; keyword?: string | null }): Promise<ProductRow[]> {
  const keyword = String(opts.keyword || '').trim()
  const like = `%${keyword}%`
  const res = await db.prepare(
    `SELECT * FROM products
     WHERE (?3 = '' OR id LIKE ?4 OR name LIKE ?4)
     ORDER BY sort_order ASC, created_at DESC
     LIMIT ?1 OFFSET ?2`
  ).bind(opts.limit, opts.offset, keyword, like).all()
  return ((res.results || []) as any[]).map(mapProductRow)
}

export async function countAllProducts(db: D1Database, keyword?: string | null): Promise<number> {
  const q = String(keyword || '').trim()
  const like = `%${q}%`
  const res = await db.prepare(
    `SELECT COUNT(1) AS cnt FROM products WHERE (?1 = '' OR id LIKE ?2 OR name LIKE ?2)`
  ).bind(q, like).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function upsertProduct(db: D1Database, product: {
  id: string
  name: string
  description_md: string | null
  description_html: string | null
  image_url: string | null
  price_cents: number
  is_active: number
  sort_order: number
  product_type: ProductType
  fixed_link: string | null
  nowMs: number
}): Promise<void> {
  await db.prepare(
    `INSERT INTO products (id, name, description_md, description_html, image_url, price_cents, is_active, sort_order, product_type, fixed_link, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description_md = excluded.description_md,
       description_html = excluded.description_html,
       image_url = excluded.image_url,
       price_cents = excluded.price_cents,
       is_active = excluded.is_active,
       sort_order = excluded.sort_order,
       product_type = excluded.product_type,
       fixed_link = excluded.fixed_link,
       updated_at = excluded.updated_at`
  ).bind(
    product.id, product.name, product.description_md, product.description_html,
    product.image_url, product.price_cents, product.is_active, product.sort_order,
    product.product_type, product.fixed_link, product.nowMs, product.nowMs,
  ).run()
}

export async function deleteProduct(db: D1Database, productId: string): Promise<boolean> {
  const res = await db.prepare(`DELETE FROM products WHERE id = ?1`).bind(productId).run()
  return (res.meta?.changes || 0) > 0
}

// ─── Card / Stock Operations ───

export async function getAvailableCount(db: D1Database, productId: string): Promise<number> {
  const res = await db.prepare(
    `SELECT COUNT(1) AS cnt FROM cards WHERE product_id = ?1 AND is_used = 0 AND reserved_order_id IS NULL`
  ).bind(productId).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function getAvailableCountsForProducts(db: D1Database, productIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (productIds.length === 0) return map
  const placeholders = productIds.map((_, i) => `?${i + 1}`).join(', ')
  const sql = `SELECT product_id, COUNT(1) AS cnt FROM cards
               WHERE product_id IN (${placeholders}) AND is_used = 0 AND reserved_order_id IS NULL
               GROUP BY product_id`
  const res = await db.prepare(sql).bind(...productIds).all()
  for (const row of (res.results || []) as any[]) {
    map.set(asString(row.product_id), asInt(row.cnt))
  }
  for (const id of productIds) {
    if (!map.has(id)) map.set(id, 0)
  }
  return map
}

export async function claimOneCard(db: D1Database, productId: string, nowMs: number): Promise<CardRow | null> {
  const res = await db.prepare(
    `UPDATE cards SET is_used = 1, used_at = ?1, reserved_order_id = NULL, reserved_at = NULL
     WHERE id = (
       SELECT id FROM cards WHERE product_id = ?2 AND is_used = 0 AND reserved_order_id IS NULL ORDER BY id LIMIT 1
     )
     RETURNING id, product_id, card_key`
  ).bind(nowMs, productId).all()
  const row = res.results?.[0] as any
  if (!row) return null
  return { id: asInt(row.id), product_id: asString(row.product_id), card_key: asString(row.card_key) }
}

export async function importCards(db: D1Database, productId: string, cardKeys: string[], nowMs: number): Promise<number> {
  if (cardKeys.length === 0) return 0
  const chunkSize = 100
  let inserted = 0
  for (let i = 0; i < cardKeys.length; i += chunkSize) {
    const chunk = cardKeys.slice(i, i + chunkSize)
    const valuesSql = chunk.map((_, idx) => `(?${idx * 3 + 1}, ?${idx * 3 + 2}, ?${idx * 3 + 3})`).join(', ')
    const sql = `INSERT OR IGNORE INTO cards (product_id, card_key, created_at) VALUES ${valuesSql}`
    const binds: unknown[] = []
    for (const key of chunk) {
      binds.push(productId, key, nowMs)
    }
    const res = await db.prepare(sql).bind(...binds).run()
    inserted += typeof res.meta?.changes === 'number' ? res.meta.changes : 0
  }
  return inserted
}

export async function listCardsForProduct(db: D1Database, opts: { productId: string; limit: number; offset: number }): Promise<CardAdminRow[]> {
  const res = await db.prepare(
    `SELECT id, product_id, card_key, is_used, reserved_order_id, reserved_at, used_at, created_at
     FROM cards WHERE product_id = ?1 ORDER BY id DESC LIMIT ?2 OFFSET ?3`
  ).bind(opts.productId, opts.limit, opts.offset).all()
  return ((res.results || []) as any[]).map((row) => ({
    id: asInt(row.id),
    product_id: asString(row.product_id),
    card_key: asString(row.card_key),
    is_used: asInt(row.is_used),
    reserved_order_id: asNullableString(row.reserved_order_id),
    reserved_at: asNullableInt(row.reserved_at),
    used_at: asNullableInt(row.used_at),
    created_at: asInt(row.created_at),
  }))
}

export async function countCardsForProduct(db: D1Database, productId: string): Promise<number> {
  const res = await db.prepare(`SELECT COUNT(1) AS cnt FROM cards WHERE product_id = ?1`).bind(productId).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function deleteCardById(db: D1Database, opts: { id: number; productId: string }): Promise<boolean> {
  const res = await db.prepare(`DELETE FROM cards WHERE id = ?1 AND product_id = ?2`).bind(opts.id, opts.productId).run()
  return (res.meta?.changes || 0) > 0
}

// ─── Order Operations ───

export async function createOrder(db: D1Database, order: {
  order_id: string
  user_id: string
  username: string
  product_id: string
  product_name: string
  quantity: number
  amount_cents: number
  status: OrderStatus
  email: string | null
  card_keys: string | null
  created_at: number
}): Promise<void> {
  await db.prepare(
    `INSERT INTO orders (order_id, user_id, username, product_id, product_name, quantity, amount_cents, status, payment_attempt_id, card_keys, email, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?1, ?9, ?10, ?11)`
  ).bind(
    order.order_id, order.user_id, order.username, order.product_id, order.product_name,
    order.quantity, order.amount_cents, order.status, order.card_keys, order.email, order.created_at,
  ).run()
}

export async function getOrder(db: D1Database, orderId: string): Promise<OrderRow | null> {
  const res = await db.prepare(
    `SELECT * FROM orders WHERE order_id = ?1 LIMIT 1`
  ).bind(orderId).all()
  const row = res.results?.[0] as any
  if (!row) return null
  return mapOrderRow(row)
}

export async function listOrdersForGuest(db: D1Database, opts: { guestId: string; limit: number; offset: number }): Promise<OrderRow[]> {
  const res = await db.prepare(
    `SELECT * FROM orders WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ?2 OFFSET ?3`
  ).bind(opts.guestId, opts.limit, opts.offset).all()
  return ((res.results || []) as any[]).map(mapOrderRow)
}

export async function countOrdersForGuest(db: D1Database, guestId: string): Promise<number> {
  const res = await db.prepare(`SELECT COUNT(1) AS cnt FROM orders WHERE user_id = ?1`).bind(guestId).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function listAllOrders(db: D1Database, opts: { limit: number; offset: number; keyword?: string | null; productType?: string | null }): Promise<OrderRow[]> {
  const keyword = String(opts.keyword || '').trim()
  const like = `%${keyword}%`
  const pType = String(opts.productType || '').trim()

  if (pType) {
    const res = await db.prepare(
      `SELECT o.* FROM orders o
       INNER JOIN products p ON p.id = o.product_id
       WHERE p.product_type = ?5
         AND (?3 = '' OR o.order_id LIKE ?4 OR o.product_name LIKE ?4 OR o.user_id LIKE ?4 OR COALESCE(o.email, '') LIKE ?4)
       ORDER BY o.created_at DESC LIMIT ?1 OFFSET ?2`
    ).bind(opts.limit, opts.offset, keyword, like, pType).all()
    return ((res.results || []) as any[]).map(mapOrderRow)
  }

  const res = await db.prepare(
    `SELECT * FROM orders
     WHERE (?3 = '' OR order_id LIKE ?4 OR product_name LIKE ?4 OR user_id LIKE ?4 OR COALESCE(email, '') LIKE ?4)
     ORDER BY created_at DESC LIMIT ?1 OFFSET ?2`
  ).bind(opts.limit, opts.offset, keyword, like).all()
  return ((res.results || []) as any[]).map(mapOrderRow)
}

export async function countAllOrders(db: D1Database, keyword?: string | null, productType?: string | null): Promise<number> {
  const q = String(keyword || '').trim()
  const like = `%${q}%`
  const pType = String(productType || '').trim()

  if (pType) {
    const res = await db.prepare(
      `SELECT COUNT(1) AS cnt FROM orders o
       INNER JOIN products p ON p.id = o.product_id
       WHERE p.product_type = ?3
         AND (?1 = '' OR o.order_id LIKE ?2 OR o.product_name LIKE ?2 OR o.user_id LIKE ?2 OR COALESCE(o.email, '') LIKE ?2)`
    ).bind(q, like, pType).all()
    return asInt((res.results?.[0] as any)?.cnt)
  }

  const res = await db.prepare(
    `SELECT COUNT(1) AS cnt FROM orders
     WHERE (?1 = '' OR order_id LIKE ?2 OR product_name LIKE ?2 OR user_id LIKE ?2 OR COALESCE(email, '') LIKE ?2)`
  ).bind(q, like).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function markOrderDelivered(db: D1Database, orderId: string, nowMs: number, cardKeys: string): Promise<void> {
  await db.prepare(
    `UPDATE orders SET status = 'delivered', delivered_at = ?2, card_keys = ?3 WHERE order_id = ?1`
  ).bind(orderId, nowMs, cardKeys).run()
}

export async function updateOrderAdminStatus(db: D1Database, orderId: string, adminStatus: string, adminNote: string | null, nowMs: number): Promise<void> {
  const newStatus = adminStatus === 'completed' ? 'completed' : adminStatus === 'invited' ? 'invited' : 'processing'
  await db.prepare(
    `UPDATE orders SET status = ?2, admin_status = ?3, admin_note = ?4, delivered_at = CASE WHEN ?2 = 'completed' THEN ?5 ELSE delivered_at END
     WHERE order_id = ?1`
  ).bind(orderId, newStatus, adminStatus, adminNote, nowMs).run()
}

export async function markOrderCancelled(db: D1Database, orderId: string, nowMs: number): Promise<void> {
  await db.prepare(
    `UPDATE orders SET status = 'cancelled', cancelled_at = ?1 WHERE order_id = ?2`
  ).bind(nowMs, orderId).run()
}

// ─── Admin Settings ───

export async function ensureAdminSettingsTable(db: D1Database): Promise<void> {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS admin_settings (
       key TEXT PRIMARY KEY,
       value TEXT NOT NULL,
       updated_at INTEGER NOT NULL
     )`
  ).run()
}

export async function getAdminSetting(db: D1Database, key: string): Promise<string | null> {
  await ensureAdminSettingsTable(db)
  const res = await db.prepare(`SELECT value FROM admin_settings WHERE key = ?1 LIMIT 1`).bind(key).all()
  const row = res.results?.[0] as any
  if (!row || row.value == null) return null
  return String(row.value)
}

export async function setAdminSetting(db: D1Database, key: string, value: string, nowMs: number): Promise<void> {
  await ensureAdminSettingsTable(db)
  await db.prepare(
    `INSERT INTO admin_settings (key, value, updated_at) VALUES (?1, ?2, ?3)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).bind(key, value, nowMs).run()
}

// ─── Chat Operations ───

export type ChatMessageRow = {
  id: number
  guest_id: string
  sender: 'guest' | 'admin'
  content: string
  created_at: number
}

export type ChatConversationRow = {
  guest_id: string
  last_message: string
  last_sender: string
  last_message_at: number
  unread_admin: number
  unread_guest: number
}

export async function sendChatMessage(
  db: D1Database,
  opts: { guestId: string; sender: 'guest' | 'admin'; content: string; nowMs: number },
): Promise<number> {
  const res = await db.prepare(
    `INSERT INTO chat_messages (guest_id, sender, content, created_at) VALUES (?1, ?2, ?3, ?4) RETURNING id`,
  ).bind(opts.guestId, opts.sender, opts.content, opts.nowMs).all()
  const id = asInt((res.results?.[0] as any)?.id)

  const preview = opts.content.length > 80 ? opts.content.slice(0, 80) + '…' : opts.content
  const unreadAdminInc = opts.sender === 'guest' ? 1 : 0
  const unreadGuestInc = opts.sender === 'admin' ? 1 : 0

  await db.prepare(
    `INSERT INTO chat_conversations (guest_id, last_message, last_sender, last_message_at, unread_admin, unread_guest)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT(guest_id) DO UPDATE SET
       last_message = excluded.last_message,
       last_sender = excluded.last_sender,
       last_message_at = excluded.last_message_at,
       unread_admin = CASE WHEN ?3 = 'guest' THEN chat_conversations.unread_admin + 1 ELSE 0 END,
       unread_guest = CASE WHEN ?3 = 'admin' THEN chat_conversations.unread_guest + 1 ELSE 0 END`,
  ).bind(opts.guestId, preview, opts.sender, opts.nowMs, unreadAdminInc, unreadGuestInc).run()

  return id
}

export async function listChatMessages(
  db: D1Database,
  guestId: string,
  opts: { limit: number; beforeId?: number | null },
): Promise<ChatMessageRow[]> {
  const beforeId = opts.beforeId
  let sql: string
  let binds: unknown[]
  if (beforeId && beforeId > 0) {
    sql = `SELECT id, guest_id, sender, content, created_at FROM chat_messages
           WHERE guest_id = ?1 AND id < ?3
           ORDER BY id DESC LIMIT ?2`
    binds = [guestId, opts.limit, beforeId]
  } else {
    sql = `SELECT id, guest_id, sender, content, created_at FROM chat_messages
           WHERE guest_id = ?1
           ORDER BY id DESC LIMIT ?2`
    binds = [guestId, opts.limit]
  }
  const res = await db.prepare(sql).bind(...binds).all()
  return ((res.results || []) as any[]).map((row) => ({
    id: asInt(row.id),
    guest_id: asString(row.guest_id),
    sender: asString(row.sender) as 'guest' | 'admin',
    content: asString(row.content),
    created_at: asInt(row.created_at),
  })).reverse()
}

export async function listChatConversations(
  db: D1Database,
  opts: { limit: number; offset: number },
): Promise<ChatConversationRow[]> {
  const res = await db.prepare(
    `SELECT guest_id, last_message, last_sender, last_message_at, unread_admin, unread_guest
     FROM chat_conversations ORDER BY last_message_at DESC LIMIT ?1 OFFSET ?2`,
  ).bind(opts.limit, opts.offset).all()
  return ((res.results || []) as any[]).map((row) => ({
    guest_id: asString(row.guest_id),
    last_message: asString(row.last_message),
    last_sender: asString(row.last_sender),
    last_message_at: asInt(row.last_message_at),
    unread_admin: asInt(row.unread_admin),
    unread_guest: asInt(row.unread_guest),
  }))
}

export async function countChatConversations(db: D1Database): Promise<number> {
  const res = await db.prepare(`SELECT COUNT(1) AS cnt FROM chat_conversations`).all()
  return asInt((res.results?.[0] as any)?.cnt)
}

export async function markChatReadByAdmin(db: D1Database, guestId: string): Promise<void> {
  await db.prepare(
    `UPDATE chat_conversations SET unread_admin = 0 WHERE guest_id = ?1`,
  ).bind(guestId).run()
}

export async function markChatReadByGuest(db: D1Database, guestId: string): Promise<void> {
  await db.prepare(
    `UPDATE chat_conversations SET unread_guest = 0 WHERE guest_id = ?1`,
  ).bind(guestId).run()
}

export async function getGuestUnreadCount(db: D1Database, guestId: string): Promise<number> {
  const res = await db.prepare(
    `SELECT unread_guest FROM chat_conversations WHERE guest_id = ?1 LIMIT 1`,
  ).bind(guestId).all()
  return asInt((res.results?.[0] as any)?.unread_guest)
}

export async function getAdminTotalUnreadCount(db: D1Database): Promise<number> {
  const res = await db.prepare(
    `SELECT COALESCE(SUM(unread_admin), 0) AS cnt FROM chat_conversations`,
  ).all()
  return asInt((res.results?.[0] as any)?.cnt)
}
