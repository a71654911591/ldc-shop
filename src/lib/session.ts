import { base64UrlDecodeToBytes, base64UrlEncode } from './base64url'

export type SessionGuest = {
  guestId: string
  fingerprint: string
}

type GuestSessionPayload = SessionGuest & {
  v: 1
  iat: number
  exp: number
}

let cachedKey: { secret: string; key: CryptoKey } | null = null

async function getHmacKey(secret: string): Promise<CryptoKey> {
  if (cachedKey?.secret === secret) return cachedKey.key
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
  cachedKey = { secret, key }
  return key
}

async function hmacSignBase64Url(secret: string, data: string): Promise<string> {
  const key = await getHmacKey(secret)
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data))
  return base64UrlEncode(sig)
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let out = 0
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return out === 0
}

export async function signGuestSession(guest: SessionGuest, secret: string, nowMs: number, ttlMs: number): Promise<string> {
  const payload: GuestSessionPayload = {
    v: 1,
    guestId: guest.guestId,
    fingerprint: guest.fingerprint,
    iat: nowMs,
    exp: nowMs + ttlMs,
  }
  const json = JSON.stringify(payload)
  const data = base64UrlEncode(new TextEncoder().encode(json))
  const sig = await hmacSignBase64Url(secret, data)
  return `${data}.${sig}`
}

export async function verifyGuestSession(token: string, secret: string, nowMs: number): Promise<SessionGuest | null> {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [data, sig] = parts
  if (!data || !sig) return null
  const expected = await hmacSignBase64Url(secret, data)
  if (!constantTimeEqual(expected, sig)) return null
  const bytes = base64UrlDecodeToBytes(data)
  if (!bytes) return null
  try {
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as Partial<GuestSessionPayload>
    if (payload.v !== 1) return null
    if (!payload.guestId || !payload.fingerprint) return null
    if (typeof payload.exp !== 'number' || payload.exp <= nowMs) return null
    return {
      guestId: String(payload.guestId),
      fingerprint: String(payload.fingerprint),
    }
  } catch {
    return null
  }
}

export async function signAdminSession(secret: string, nowMs: number, ttlMs: number): Promise<string> {
  const payload = { v: 1, role: 'admin', iat: nowMs, exp: nowMs + ttlMs }
  const json = JSON.stringify(payload)
  const data = base64UrlEncode(new TextEncoder().encode(json))
  const sig = await hmacSignBase64Url(secret, data)
  return `${data}.${sig}`
}

export async function verifyAdminSession(token: string, secret: string, nowMs: number): Promise<boolean> {
  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [data, sig] = parts
  if (!data || !sig) return false
  const expected = await hmacSignBase64Url(secret, data)
  if (!constantTimeEqual(expected, sig)) return false
  const bytes = base64UrlDecodeToBytes(data)
  if (!bytes) return false
  try {
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as any
    if (payload.v !== 1 || payload.role !== 'admin') return false
    if (typeof payload.exp !== 'number' || payload.exp <= nowMs) return false
    return true
  } catch {
    return false
  }
}
