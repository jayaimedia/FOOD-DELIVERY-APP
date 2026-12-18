// Language: English, Telugu, Hindi. Screens call t('English text'); a missing translation shows the English text.
// Dictionaries are keyed by the English text, so adding a language is one more file.
import { useSyncExternalStore } from 'react'
import { te } from './lang-te'
import { hi } from './lang-hi'

export type Lang = 'en' | 'te' | 'hi'
export const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'te', label: 'తె', name: 'తెలుగు' },
  { code: 'hi', label: 'हि', name: 'हिन्दी' },
]
const KEY = 'oorilo-lang'
const books: Record<Lang, Record<string, string>> = { en: {}, te, hi }

const read = (): Lang => {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'te' || saved === 'hi' || saved === 'en') return saved
  } catch { /* storage blocked */ }
  return 'en'
}
let current: Lang = read()
const listeners = new Set<() => void>()

const FONTS_ID = 'lang-fonts'
function apply() {
  document.documentElement.lang = current
  // Latin web fonts have no Telugu or Devanagari letters, so load a font that has them, only when needed.
  const need = current === 'te' ? 'Noto+Sans+Telugu' : current === 'hi' ? 'Noto+Sans+Devanagari' : ''
  let link = document.getElementById(FONTS_ID) as HTMLLinkElement | null
  if (!need) { link?.remove(); return }
  if (!link) { link = document.createElement('link'); link.id = FONTS_ID; link.rel = 'stylesheet'; document.head.append(link) }
  const href = `https://fonts.googleapis.com/css2?family=${need}:wght@400;500;600;700&display=swap`
  if (link.href !== href) link.href = href
}
apply()

export function setLang(next: Lang) {
  if (next === current) return
  current = next
  try { localStorage.setItem(KEY, next) } catch { /* still apply */ }
  apply()
  listeners.forEach(l => l())
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useLang = () => useSyncExternalStore(subscribe, () => current)
export const lang = () => current

/** t('Hi, {name}', { name }) -> text in the chosen language. */
export function t(text: string, vars?: Record<string, string | number>): string {
  let out = books[current][text] ?? text
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v))
  return out
}

/** Locale for dates and times. Numbers stay in Western digits. */
export const locale = () => ({ en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[current])
