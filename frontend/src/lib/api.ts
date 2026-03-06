export type ApiResult<T> =
  | { ok: true; status: number; message: string; data: T }
  | { ok: false; status: number; message: string; data?: any }

function buildMessage(status: number, data: any): string {
  if (data && typeof data === 'object') {
    const m = (data.message || data.error || '').toString().trim()
    if (m) return m
  }
  if (status === 401) return '请先登录'
  if (status === 403) return '无权限'
  if (status === 404) return '资源不存在'
  return '请求失败'
}

async function parseData(resp: Response): Promise<any> {
  const ct = (resp.headers.get('content-type') || '').toLowerCase()
  if (ct.includes('application/json')) {
    try { return await resp.json() } catch { return null }
  }
  try { return await resp.text() } catch { return null }
}

export async function apiGet<T>(url: string): Promise<ApiResult<T>> {
  try {
    const resp = await fetch(url, { method: 'GET', credentials: 'same-origin' })
    const data = await parseData(resp)
    if (!resp.ok) return { ok: false, status: resp.status, message: buildMessage(resp.status, data), data }
    return { ok: true, status: resp.status, message: '', data: data as T }
  } catch {
    return { ok: false, status: 0, message: '网络连接失败' }
  }
}

export async function apiPostJson<T>(url: string, payload: any, method = 'POST'): Promise<ApiResult<T>> {
  try {
    const resp = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await parseData(resp)
    if (!resp.ok) return { ok: false, status: resp.status, message: buildMessage(resp.status, data), data }
    return { ok: true, status: resp.status, message: '', data: data as T }
  } catch {
    return { ok: false, status: 0, message: '网络连接失败' }
  }
}

export async function apiPostForm<T>(url: string, payload: Record<string, string>): Promise<ApiResult<T>> {
  const form = new URLSearchParams()
  for (const [k, v] of Object.entries(payload)) {
    form.set(k, v == null ? '' : String(v))
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    })
    const data = await parseData(resp)
    if (!resp.ok) return { ok: false, status: resp.status, message: buildMessage(resp.status, data), data }
    return { ok: true, status: resp.status, message: '', data: data as T }
  } catch {
    return { ok: false, status: 0, message: '网络连接失败' }
  }
}
