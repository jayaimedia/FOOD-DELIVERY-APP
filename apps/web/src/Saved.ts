// Favourite stores and recent searches, kept on this device (no account data, nothing sent to the server).
import { useSyncExternalStore } from 'react'

const FAV = 'oorilo-favourites', RECENT = 'oorilo-recent-searches'
const read = (key: string): string[] => {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [] } catch { return [] }
}
const listeners = new Set<() => void>()
const write = (key: string, list: string[]) => {
  try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* storage full or blocked */ }
  cache.delete(key); listeners.forEach(l => l())
}
// useSyncExternalStore needs the same array until the data changes.
const cache = new Map<string, { raw: string | null; list: string[] }>()
const snapshot = (key: string) => {
  const raw = localStorage.getItem(key), hit = cache.get(key)
  if (hit && hit.raw === raw) return hit.list
  const list = read(key); cache.set(key, { raw, list }); return list
}
const subscribe = (l: () => void) => { listeners.add(l); window.addEventListener('storage', l); return () => { listeners.delete(l); window.removeEventListener('storage', l) } }

export function useFavourites() {
  const ids = useSyncExternalStore(subscribe, () => snapshot(FAV))
  return { ids, has: (id: string) => ids.includes(id), toggle: (id: string) => write(FAV, ids.includes(id) ? ids.filter(x => x !== id) : [id, ...ids].slice(0, 50)) }
}

export function useRecentSearches() {
  const list = useSyncExternalStore(subscribe, () => snapshot(RECENT))
  return list
}
export const recentSearches = {
  add(text: string) {
    const t = text.trim().slice(0, 40)
    if (t.length < 2) return
    write(RECENT, [t, ...read(RECENT).filter(x => x.toLowerCase() !== t.toLowerCase())].slice(0, 6))
  },
  remove(text: string) { write(RECENT, read(RECENT).filter(x => x !== text)) },
  clear() { write(RECENT, []) },
}
