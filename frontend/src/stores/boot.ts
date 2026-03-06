import { reactive } from 'vue'
import { apiGet } from '../lib/api'

export type BootGuest = {
  guestId: string
  points: number
  checkedInToday: boolean
}

type BootPayload = {
  guest?: BootGuest | null
  isAdmin?: boolean
  siteName?: string
  siteTheme?: string
}

export const bootState = reactive<{
  loaded: boolean
  guest: BootGuest | null
  isAdmin: boolean
  siteName: string
  siteTheme: string
}>({
  loaded: false,
  guest: null,
  isAdmin: false,
  siteName: '福利小站',
  siteTheme: 'mist-blue',
})

function readInlineBootPayload(): BootPayload | null {
  const el = document.getElementById('spa-boot')
  if (!el) return null
  const raw = (el.textContent || '').trim()
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    return parsed as BootPayload
  } catch {
    return null
  }
}

function applyBoot(data: BootPayload): void {
  bootState.guest = data.guest || null
  bootState.isAdmin = !!data.isAdmin
  bootState.siteName = (data.siteName || '福利小站').trim() || '福利小站'
  bootState.siteTheme = String(data.siteTheme || 'mist-blue').trim() || 'mist-blue'
}

export async function loadBoot(): Promise<void> {
  const inline = readInlineBootPayload()
  if (inline) {
    applyBoot(inline)
    bootState.loaded = true
    return
  }

  const ret = await apiGet<{
    ok: boolean
    guest: BootGuest | null
    isAdmin: boolean
    siteName?: string
    siteTheme?: string
  }>('/api/spa/boot')

  if (ret.ok && ret.data && ret.data.ok) {
    applyBoot(ret.data as BootPayload)
  } else {
    bootState.guest = null
    bootState.isAdmin = false
  }
  bootState.loaded = true
}

export async function refreshBoot(): Promise<void> {
  const ret = await apiGet<{
    ok: boolean
    guest: BootGuest | null
    isAdmin: boolean
    siteName?: string
    siteTheme?: string
  }>('/api/spa/boot')

  if (ret.ok && ret.data && ret.data.ok) {
    applyBoot(ret.data as BootPayload)
  }
}
