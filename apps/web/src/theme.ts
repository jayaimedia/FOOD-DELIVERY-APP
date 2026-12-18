// Contract: screens call useBrand() for the name and logo. Colours, fonts, radius and
// motion reach them through the CSS variables in tokens.css.
import { useSyncExternalStore } from 'react'
import { api } from './api'

export type Brand = { appName: string; tagline: string; city: string; logoDataUrl: string | null }
type Config = Brand & {
  colors: { brand: string; brandContrast: string; bg: string; surface: string; text: string }
  fontBody: string; fontDisplay: string; fontScale: number; radius: number; motion: 'full' | 'reduced' | 'off'
}

const defaults: Config = {
  appName: 'OORILO', tagline: 'Your Town. Everything Delivered.', city: 'Bapatla, Andhra Pradesh', logoDataUrl: null,
  colors: { brand: '#0e6e78', brandContrast: '#ffffff', bg: '#f2f8f8', surface: '#ffffff', text: '#0d2b36' },
  fontBody: 'Plus Jakarta Sans', fontDisplay: 'Fraunces', fontScale: 1, radius: 16, motion: 'full',
}
const KEY = 'oorilo-brand'
const SERIF = ['Fraunces', 'Lora', 'Merriweather', 'Playfair Display']

const family = (font: string) => font === 'System' ? 'system-ui, sans-serif'
  : SERIF.includes(font) ? `'${font}', Georgia, serif` : `'${font}', system-ui, sans-serif`

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map(v => v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const mix = (a: string, b: string, amount: number) => {
  const other = channels(b)
  return '#' + channels(a).map((v, i) => Math.round(v + (other[i] - v) * amount).toString(16).padStart(2, '0')).join('')
}

/** Moves a colour towards the text colour until it is readable on the page and on cards. */
function readable(colour: string, { text, bg, surface }: Config['colors']) {
  for (let amount = 0; amount < 1; amount += 0.05) {
    const next = mix(colour, text, amount)
    if (contrast(next, bg) >= 4.5 && contrast(next, surface) >= 4.5) return next
  }
  return text
}

export type Mode = 'auto' | 'light' | 'dark'
const MODE_KEY = 'oorilo-mode'
const readMode = (): Mode => { try { const m = localStorage.getItem(MODE_KEY); return m === 'light' || m === 'dark' ? m : 'auto' } catch { return 'auto' } }
let mode: Mode = readMode()
const dark = window.matchMedia?.('(prefers-color-scheme: dark)')
const isDark = () => mode === 'dark' || (mode === 'auto' && !!dark?.matches)

export type Look = { accent: string; scale: number; calm: boolean }
export const ACCENTS = [
  { name: 'Sea teal', hex: '' }, { name: 'Ocean blue', hex: '#1f5fa8' }, { name: 'Coral', hex: '#b9452f' },
  { name: 'Violet', hex: '#6a45b8' }, { name: 'Leaf green', hex: '#2c7250' }, { name: 'Plum', hex: '#9a2f6b' },
]
export const SIZES = [{ name: 'Small', scale: 0.9 }, { name: 'Normal', scale: 1 }, { name: 'Large', scale: 1.15 }, { name: 'Extra large', scale: 1.3 }]
const LOOK_KEY = 'oorilo-look'
const LOOK_DEFAULT: Look = { accent: '', scale: 1, calm: false }
const readLook = (): Look => {
  try {
    const v = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null')
    return {
      accent: typeof v?.accent === 'string' && ACCENTS.some(a => a.hex === v.accent) ? v.accent : '',
      scale: typeof v?.scale === 'number' && SIZES.some(z => z.scale === v.scale) ? v.scale : 1,
      calm: v?.calm === true,
    }
  } catch { return LOOK_DEFAULT }
}
let look: Look = readLook()
/** The chosen accent replaces the brand colour; the page tint follows it. */
function withAccent(c: Config['colors']): Config['colors'] {
  if (!look.accent) return c
  return { ...c, brand: look.accent, brandContrast: contrast(look.accent, '#ffffff') >= 4.5 ? '#ffffff' : '#04181c', bg: mix(look.accent, '#ffffff', 0.94) }
}

/** Night colours made from the brand: a deep teal page, a slightly lighter card, soft light text. */
function nightColors(c: Config['colors']): Config['colors'] {
  return { brand: mix(c.brand, '#ffffff', 0.38), brandContrast: '#04181c', bg: mix(c.brand, '#000000', 0.8), surface: mix(c.brand, '#000000', 0.7), text: '#e4f1f2' }
}

function stylesheet(c: Config) {
  const night = isDark()
  const base = withAccent(c.colors)
  const colors = night ? nightColors(base) : base
  // Premium look (deep sea teal and orange-red) while the owner has not picked another brand colour or accent.
  const royal = !look.accent && c.colors.brand.toLowerCase() === defaults.colors.brand
  const royalVars = !royal ? {} : night
    ? { gold: '#2cc4c4', 'gold-deep': '#0fa3a3', 'gold-text': '#5fdada', 'on-gold': '#062f36', hot: '#ff8a76' }
    : { brand: '#0b8a8d', bg: '#f4fafb', surface: '#ffffff', text: '#0e2a35', secondary: '#0b8a8d', sky: '#dff1f2', border: '#dcebef',
        gold: '#0b8a8d', 'gold-deep': '#087174', 'gold-text': '#087174', 'on-gold': '#ffffff', hot: '#ff6b57' }
  const vars = {
    brand: colors.brand, 'brand-contrast': colors.brandContrast, bg: colors.bg, surface: colors.surface, text: colors.text,
    muted: readable(mix(colors.text, colors.bg, 0.4), colors),
    ...(look.accent && !night ? { sky: mix(look.accent, '#ffffff', 0.8), secondary: look.accent } : {}),
    ...(night ? { sky: mix(colors.surface, colors.brand, 0.25), secondary: mix(colors.brand, '#ffffff', 0.15) } : {}),
    border: mix(colors.surface, colors.text, 0.13),
    success: readable('#2c7250', colors), warning: readable('#8a5810', colors), danger: readable('#a92f45', colors),
    radius: `${c.radius}px`,
    'font-body': family(c.fontBody), 'font-display': family(c.fontDisplay),
    'font-scale': c.fontScale * look.scale,
    motion: look.calm ? 0 : { full: 1, reduced: 0.5, off: 0 }[c.motion],
    ...royalVars,
  }
  // :root:root outranks the defaults in tokens.css whichever stylesheet loads last.
  return `:root:root{color-scheme:${luminance(colors.bg) < 0.18 ? 'dark' : 'light'};${Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';')}}
@media (prefers-reduced-motion: reduce){:root:root{--motion:0}}`
}

/** Values end up in CSS, so anything unexpected (old cache, bad response) is dropped. */
function clean(input: unknown): Config {
  const c = (input ?? {}) as Partial<Config>
  const hex = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
  const word = (value: unknown, fallback: string) => typeof value === 'string' && value ? value : fallback
  const font = (value: unknown, fallback: string) => typeof value === 'string' && /^[A-Za-z ]+$/.test(value) ? value : fallback
  const num = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return {
    appName: word(c.appName, defaults.appName),
    tagline: word(c.tagline, defaults.tagline),
    city: word(c.city, defaults.city),
    logoDataUrl: typeof c.logoDataUrl === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(c.logoDataUrl) ? c.logoDataUrl : null,
    colors: c.colors && Object.keys(defaults.colors).every(k => hex(c.colors![k as keyof Config['colors']])) ? c.colors : defaults.colors,
    fontBody: font(c.fontBody, defaults.fontBody),
    fontDisplay: font(c.fontDisplay, defaults.fontDisplay),
    fontScale: num(c.fontScale, defaults.fontScale),
    radius: num(c.radius, defaults.radius),
    motion: c.motion === 'reduced' || c.motion === 'off' ? c.motion : 'full',
  }
}

function element<K extends 'style' | 'link' | 'meta'>(id: string, tag: K): HTMLElementTagNameMap[K] {
  let node = document.getElementById(id) as HTMLElementTagNameMap[K] | null
  if (!node) {
    node = document.createElement(tag)
    node.id = id
    document.head.append(node)
  }
  return node
}

function apply(c: Config) {
  element('brand-vars', 'style').textContent = stylesheet(c)

  const fonts = [...new Set([c.fontBody, c.fontDisplay])].filter(f => f !== 'System')
  if (fonts.length) {
    const link = element('brand-fonts', 'link')
    const href = `https://fonts.googleapis.com/css2?${fonts.map(f => `family=${f.replaceAll(' ', '+')}:wght@400;500;600;700`).join('&')}&display=swap`
    link.rel = 'stylesheet'
    if (link.href !== href) link.href = href
  }

  document.title = c.appName
  const themeColour = element('brand-theme-colour', 'meta')
  themeColour.name = 'theme-color'
  themeColour.content = isDark() ? nightColors(withAccent(c.colors)).bg : withAccent(c.colors).brand

  // Without a logo, the icon is the first letter of the name on the brand colour.
  const icon = c.logoDataUrl ?? `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="${c.colors.brand}"/><path d="M39 10c-10.5 0-18 7.6-18 17.5C21 39 32 48 39 55c7-7 18-16 18-27.500C57 17.600 49.5 10 39 10z" fill="#fff"/><circle cx="39" cy="28" r="9" fill="#ff9b45"/><path d="M7 22h10M4 31h13M9 40h11" stroke="#75c5ff" stroke-width="4.5" stroke-linecap="round"/></svg>`)}`
  document.querySelectorAll('link[rel="icon"]:not(#brand-icon)').forEach(n => n.remove())
  const link = element('brand-icon', 'link')
  link.rel = 'icon'
  link.href = icon
}

function cached() {
  try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')) } catch { return defaults }
}

let current = cached()
const listeners = new Set<() => void>()

function update(next: Config) {
  if (JSON.stringify(next) === JSON.stringify(current)) return
  current = next
  apply(current)
  listeners.forEach(listener => listener())
}

async function refresh() {
  try {
    const next = clean(await api('/config'))
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage full or blocked: still apply */ }
    update(next)
  } catch { /* offline: keep the cached look */ }
}

export function setLook(next: Partial<Look>) {
  look = { ...look, ...next }
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)) } catch { /* still apply */ }
  apply(current)
  listeners.forEach(listener => listener())
}
export const useLook = () => useSyncExternalStore(subscribeMode, () => look)

export function setMode(next: Mode) {
  mode = next
  try { localStorage.setItem(MODE_KEY, next) } catch { /* still apply */ }
  apply(current)
  listeners.forEach(listener => listener())
}
dark?.addEventListener?.('change', () => { if (mode === 'auto') { apply(current); listeners.forEach(listener => listener()) } })

const subscribeMode = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const useMode = () => useSyncExternalStore(subscribeMode, () => mode)
export const darkNow = isDark

/** Call once before the first render. Applies the cached look at once, then keeps it current. */
export function startBrand() {
  apply(current)
  refresh()
  setInterval(() => { if (!document.hidden) refresh() }, 60_000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
  window.addEventListener('storage', event => { if (event.key === KEY) update(cached()) })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useBrand(): Brand {
  return useSyncExternalStore(subscribe, () => current)
}
