// Admin copy of apps/web/src/theme.ts, plus what the Appearance tab needs.
// Keep the defaults and font list in step with apps/backend/src/modules/config/brand.ts.
import { useSyncExternalStore } from 'react'
import { api, send } from './api'

export type Brand = { appName: string; tagline: string; city: string; logoDataUrl: string | null }
export type Config = Brand & {
  colors: { brand: string; brandContrast: string; bg: string; surface: string; text: string }
  fontBody: string; fontDisplay: string; fontScale: number; radius: number; motion: 'full' | 'reduced' | 'off'
}

export const defaults: Config = {
  appName: 'OORILO', tagline: 'Your Town. Everything Delivered.', city: 'Bapatla, Andhra Pradesh', logoDataUrl: null,
  colors: { brand: '#104e8b', brandContrast: '#ffffff', bg: '#f3f7fc', surface: '#ffffff', text: '#17243a' },
  fontBody: 'Plus Jakarta Sans', fontDisplay: 'Plus Jakarta Sans', fontScale: 1, radius: 14, motion: 'full',
}
export const FONTS = ['DM Sans', 'Inter', 'Nunito', 'Poppins', 'Roboto', 'Fraunces', 'Lora', 'Merriweather', 'Playfair Display', 'Plus Jakarta Sans', 'System']
const KEY = 'oorilo-admin-brand'
const SERIF = ['Fraunces', 'Lora', 'Merriweather', 'Playfair Display']

const family = (font: string) => font === 'System' ? 'system-ui, sans-serif'
  : SERIF.includes(font) ? `'${font}', Georgia, serif` : `'${font}', system-ui, sans-serif`

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map(v => v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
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

export function cssVars(c: Config): Record<string, string | number> {
  const { colors } = c
  const motion = { full: 1, reduced: 0.5, off: 0 }[c.motion]
  const vars = {
    brand: colors.brand, 'brand-contrast': colors.brandContrast, bg: colors.bg, surface: colors.surface, text: colors.text,
    muted: readable(mix(colors.text, colors.bg, 0.4), colors),
    border: mix(colors.surface, colors.text, 0.15),
    success: readable('#1d7a4f', colors), warning: readable('#b45309', colors), danger: readable('#b3341f', colors),
    radius: `${c.radius}px`,
    'font-body': family(c.fontBody), 'font-display': family(c.fontDisplay),
    'font-scale': c.fontScale,
    motion,
  }
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => [`--${k}`, v]))
}

export const scheme = (bg: string) => luminance(bg) < 0.18 ? 'dark' : 'light'

function stylesheet(c: Config) {
  // :root:root outranks the defaults in tokens.css whichever stylesheet loads last.
  return `:root:root{color-scheme:${scheme(c.colors.bg)};${Object.entries(cssVars(c)).map(([k, v]) => `${k}:${v}`).join(';')}}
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

export function loadFonts(id: string, names: string[]) {
  const fonts = [...new Set(names)].filter(f => f !== 'System')
  if (fonts.length) {
    const link = element(id, 'link')
    const href = `https://fonts.googleapis.com/css2?${fonts.map(f => `family=${f.replaceAll(' ', '+')}:wght@400;500;600;700`).join('&')}&display=swap`
    link.rel = 'stylesheet'
    if (link.href !== href) link.href = href
  }
}

function apply(c: Config) {
  element('brand-vars', 'style').textContent = stylesheet(c)
  loadFonts('brand-fonts', [c.fontBody, c.fontDisplay])
  document.title = `${c.appName} Admin`
  const themeColour = element('brand-theme-colour', 'meta')
  themeColour.name = 'theme-color'
  themeColour.content = c.colors.brand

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

function remember(input: unknown) {
  const next = clean(input)
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage full or blocked: still apply */ }
  update(next)
  return next
}

async function refresh() {
  try { remember(await api('/config')) } catch { /* offline: keep the cached look */ }
}

export const loadConfig = async () => remember(await api('/config'))
export const saveConfig = async (config: Config) => remember(await send('PUT', '/admin/config', config))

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
