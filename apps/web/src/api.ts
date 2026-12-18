import { t } from './i18n'
export type User = { firstName?: string; role: string; status?: string }
export type Auth = { accessToken: string; refreshToken?: string; user: User }

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'
const KEY = 'quickcart-auth'

export const session = {
  get(): Auth | null {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
  },
  set(auth: Auth) { localStorage.setItem(KEY, JSON.stringify(auth)) },
  clear() { localStorage.removeItem(KEY) },
}

/** The Android app's native plugins; undefined in a browser. */
export const nativePlugins = (): any => (window as any).Capacitor?.isNativePlatform?.() ? (window as any).Capacitor.Plugins : undefined

/** A POST that still goes out with the screen off: Android holds back the web page's own requests after a while. */
function post(path: string, data: unknown, token?: string): Promise<{ status: number; data: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }
  const http = nativePlugins()?.CapacitorHttp
  if (http) return http.post({ url: new URL(`${API}${path}`, window.location.origin).href, headers, data })
  return fetch(`${API}${path}`, { method: 'POST', headers, body: JSON.stringify(data) })
    .then(async r => ({ status: r.status, data: await r.json().catch(() => ({})) }))
}

export async function postInBackground(path: string, data: unknown) {
  let response = await post(path, data, session.get()?.accessToken)
  if (response.status === 401 && await refresh()) response = await post(path, data, session.get()?.accessToken)
  if (response.status >= 300) throw new Error(response.data?.message || t('Something went wrong'))
}

// Access tokens last 15 minutes. One shared refresh, because each refresh token works once.
let refreshing: Promise<boolean> | null = null
function refresh() {
  refreshing ??= (async () => {
    const auth = session.get()
    if (!auth?.refreshToken) return false
    const response = await post('/auth/refresh', { refreshToken: auth.refreshToken })
    // The sign-in can no longer be renewed: sign out instead of leaving a broken screen.
    if (response.status === 401) { session.clear(); window.location.reload() }
    if (response.status >= 300) return false
    session.set({ ...auth, ...response.data })
    return true
  })().finally(() => { refreshing = null })
  return refreshing
}

export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const token = session.get()?.accessToken
  const headers = new Headers(options.headers)
  if (options.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${API}${path}`, { ...options, headers })
  if (response.status === 401 && token && retry && !path.startsWith('/auth/') && await refresh()) return api<T>(path, options, false)
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.message || 'Something went wrong')
  return body as T
}

export const send = <T,>(method: string, path: string, data?: unknown) =>
  api<T>(path, { method, body: data === undefined ? undefined : JSON.stringify(data) })

export const money = (value = 0) => `₹${value.toLocaleString('en-IN')}`
export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong'
export const label = (status: string) => t(status.toLowerCase().replaceAll('_', ' '))
