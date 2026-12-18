// Live updates: one stream per open page. When the server says something changed, the screens reload at once.
// The normal 10-second refresh stays as a safety net and slows down while the stream is healthy.
import { api, session } from './api'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'
const listeners = new Set<() => void>()
let connected = false
let running = false
let abort: AbortController | null = null
let timer: ReturnType<typeof setTimeout> | undefined

export const liveConnected = () => connected
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

// Several events can arrive together (an order change and its notice); reload once.
function ping() {
  clearTimeout(timer)
  timer = setTimeout(() => listeners.forEach(cb => cb()), 250)
}

async function loop() {
  let wait = 1000
  while (listeners.size) {
    const token = session.get()?.accessToken
    if (!token) { await sleep(5000); continue }
    abort = new AbortController()
    try {
      const response = await fetch(`${API}/events`, { headers: { Authorization: `Bearer ${token}` }, signal: abort.signal })
      if (response.status === 401) { await api('/notices').catch(() => {}); await sleep(1000); continue } // renews the sign-in
      if (!response.ok || !response.body) throw new Error('stream refused')
      connected = true; wait = 1000
      ping() // catch up on anything missed while disconnected
      const reader = response.body.getReader()
      const text = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += text.decode(value, { stream: true })
        let end
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const block = buffer.slice(0, end); buffer = buffer.slice(end + 2)
          const name = /^event: (.+)$/m.exec(block)?.[1]
          if (name && name !== 'ready' && name !== 'bye') ping()
        }
      }
    } catch { /* closed or offline: try again */ }
    connected = false
    if (!listeners.size) break
    await sleep(wait); wait = Math.min(wait * 2, 30000)
  }
  running = false
}

/** Calls `onChange` whenever the server reports a change. Returns the function that stops listening. */
export function subscribeLive(onChange: () => void) {
  listeners.add(onChange)
  if (!running) { running = true; void loop() }
  return () => {
    listeners.delete(onChange)
    if (!listeners.size) { abort?.abort(); connected = false }
  }
}
