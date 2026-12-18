// Poster maker: drawn in the browser and saved as a picture. Nothing is uploaded to the server.
import { useEffect, useRef, useState } from 'react'
import { t } from './i18n'
import { useBrand } from './theme'

const SIZES = { story: ['Phone status / story', 1080, 1920], square: ['Square post', 1080, 1080], wide: ['Website / Facebook banner', 1200, 628] } as const
const COLOURS = { blue: ['Blue', '#0a3560', '#1668b5'], green: ['Green', '#07442b', '#149a60'], orange: ['Orange', '#8f3300', '#e06a10'], red: ['Red', '#8f1220', '#e23744'], dark: ['Dark', '#070b14', '#22324f'] } as const
const TEMPLATES = {
  soon: { name: 'Coming soon', top: 'Get ready, {town}', big: 'Coming soon', sub: 'Food and groceries from shops in your town, delivered to your door.', colour: 'blue' },
  live: { name: 'We are live', top: '{town}, it’s time', big: 'We are live!', sub: 'Order food and groceries now. Pay cash on delivery.', colour: 'green' },
  rider: { name: 'Delivery partners wanted', top: 'Ride with us', big: 'Join as a delivery partner', sub: 'Work in your own town. Bring your two-wheeler and licence.', colour: 'red' },
  store: { name: 'Stores wanted', top: 'For restaurants and shops', big: 'Sell on {app}', sub: 'Put your menu online and get orders from customers near you.', colour: 'orange' },
} as const
type Template = keyof typeof TEMPLATES
type Size = keyof typeof SIZES
type Colour = keyof typeof COLOURS
type Words = { top: string; big: string; sub: string; foot: string }

/** Splits text into lines that fit the width. */
function lines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = out.length ? `${out[out.length - 1]} ${word}` : word
    if (out.length && ctx.measureText(next).width <= width) out[out.length - 1] = next
    else out.push(word)
  }
  return out
}

/** The largest size, from `max` down, at which the text fits the box. Returns the height used. */
function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, maxLines: number, max: number, weight: number, font: string) {
  let size = max, rows: string[] = []
  for (; size > 14; size -= 2) {
    ctx.font = `${weight} ${size}px ${font}`
    rows = lines(ctx, text, width)
    if (rows.length <= maxLines && rows.every(row => ctx.measureText(row).width <= width)) break
  }
  rows.forEach((row, i) => ctx.fillText(row, x, y + size * (i + .9) * 1.08))
  return rows.length * size * 1.08 + size * .2
}

const PIN = 'M39 10c-10.500 0-18 7.6-18 17.500C21 39 32 48 39 55c7-7 18-16 18-27.500C57 17.600 49.500 10 39 10z'

function draw(canvas: HTMLCanvasElement, size: Size, colour: Colour, words: Words, app: string, logo: ImageBitmap | null, photo: ImageBitmap | null) {
  const [, W, H] = SIZES[size]
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')!
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif'
  const [, from, to] = COLOURS[colour]
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, from); bg.addColorStop(1, to)
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(255,255,255,.08)'
  for (const [x, y, r] of [[W * .92, H * .1, W * .3], [W * .05, H * .72, W * .22]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill() }

  const wide = size === 'wide', pad = wide ? 56 : 80, mark = wide ? 72 : 104
  // logo and name
  if (logo) ctx.drawImage(logo, pad, pad, mark * logo.width / logo.height, mark)
  else {
    ctx.save(); ctx.translate(pad, pad); ctx.scale(mark / 64, mark / 64)
    ctx.fillStyle = '#fff'; ctx.fill(new Path2D(PIN))
    ctx.fillStyle = '#ff9b45'; ctx.beginPath(); ctx.arc(39, 28, 9, 0, 7); ctx.fill()
    ctx.strokeStyle = '#75c5ff'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.stroke(new Path2D('M7 22h10M4 31h13M9 40h11'))
    ctx.restore()
  }
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'
  ctx.font = `700 ${mark * .55}px ${font}`
  ctx.fillText(app, pad + (logo ? mark * logo.width / logo.height : mark) + 20, pad + mark * .68)

  const textWidth = wide ? W * .58 - pad : W - pad * 2
  let y = pad + mark + (wide ? 36 : size === 'story' ? 90 : 48)
  ctx.fillStyle = '#ffd9b8'
  y += write(ctx, words.top, pad, y, textWidth, 2, wide ? 34 : 54, 600, font) + 8
  ctx.fillStyle = '#fff'
  y += write(ctx, words.big, pad, y, textWidth, size === 'story' ? 3 : 2, wide ? 92 : size === 'story' ? 176 : 132, 800, font) + 12
  ctx.fillStyle = 'rgba(255,255,255,.92)'
  y += write(ctx, words.sub, pad, y, textWidth, 3, wide ? 28 : 44, 500, font)

  // picture, or our own delivery drawing
  const footH = wide ? 84 : 150
  const box = wide ? { x: W * .6, y: 40, w: W * .4 - 40, h: H - footH - 40 } : { x: pad, y: y + 40, w: W - pad * 2, h: H - footH - y - 40 }
  if (box.h > 120) {
    if (photo) {
      const scale = Math.min(box.w / photo.width, box.h / photo.height)
      const w = photo.width * scale, h = photo.height * scale
      ctx.drawImage(photo, box.x + (box.w - w) / 2, box.y + box.h - h, w, h)
    } else {
      const s = Math.min(box.w, box.h) / 64 * .95
      ctx.save(); ctx.translate(box.x + box.w / 2 - 32 * s, box.y + box.h / 2 - 32 * s); ctx.scale(s, s)
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(32, 32, 31, 0, 7); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.fill(new Path2D('M16 24h32l-3 30H19z'))
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke(new Path2D('M24 24c0-12 16-12 16 0'))
      ctx.fillStyle = '#2f9e63'; ctx.fill(new Path2D('M24 23c-3-9 2-14 9-14-1 8-3 12-9 14z'))
      ctx.fillStyle = '#ff9b45'; ctx.beginPath(); ctx.arc(32, 39, 8, 0, 7); ctx.fill()
      ctx.strokeStyle = '#17243a'; ctx.stroke(new Path2D('M28 39l3 3 6-6'))
      ctx.restore()
    }
  }
  ctx.fillStyle = '#fff'; ctx.fillRect(0, H - footH, W, footH)
  ctx.fillStyle = from; ctx.textAlign = 'center'
  write(ctx, words.foot, W / 2, H - footH + (wide ? 20 : 44), W - pad, 1, wide ? 34 : 50, 700, font)
  ctx.textAlign = 'left'
}

export default function Posters() {
  const { appName, city, logoDataUrl } = useBrand() as { appName: string; city?: string; logoDataUrl: string | null }
  const canvas = useRef<HTMLCanvasElement>(null)
  const fill = (text: string) => text.replaceAll('{app}', appName).replaceAll('{town}', (city || 'Bapatla').split(',')[0])
  const wordsFor = (id: Template): Words => ({ top: fill(TEMPLATES[id].top), big: fill(TEMPLATES[id].big), sub: fill(TEMPLATES[id].sub), foot: 'oorilo.in' })
  const [template, setTemplate] = useState<Template>('soon')
  const [size, setSize] = useState<Size>('story')
  const [colour, setColour] = useState<Colour>('blue')
  const [words, setWords] = useState<Words>(() => wordsFor('soon'))
  const [photo, setPhoto] = useState<ImageBitmap | null>(null)
  const [logo, setLogo] = useState<ImageBitmap | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (!logoDataUrl) return setLogo(null)
    const image = new Image() // not fetch(): the security policy allows data pictures only as images
    image.src = logoDataUrl
    image.decode().then(() => createImageBitmap(image)).then(setLogo).catch(() => setLogo(null))
  }, [logoDataUrl])
  useEffect(() => {
    let current = true
    const paint = () => current && canvas.current && draw(canvas.current, size, colour, words, appName, logo, photo)
    paint()
    document.fonts.ready.then(paint)
    return () => { current = false }
  }, [size, colour, words, appName, logo, photo])

  const pick = (id: Template) => { setTemplate(id); setColour(TEMPLATES[id].colour); setWords(wordsFor(id)) }
  const addPhoto = async (file?: File) => {
    setProblem('')
    if (!file) return setPhoto(null)
    try { setPhoto(await createImageBitmap(file)) } catch { setProblem(t('That file is not a picture this browser can read.')) }
  }
  const download = () => canvas.current!.toBlob(blob => {
    if (!blob) return setProblem(t('Could not create the picture.'))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob); link.download = `${appName}-${template}-${size}.png`.toLowerCase(); link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }, 'image/png')
  const field = (key: keyof Words, label: string, max: number) => <label>{t(label)}<input value={words[key]} maxLength={max} onChange={e => setWords({ ...words, [key]: e.target.value })} /></label>

  return <div className="posters">
    <div className="card poster-form">
      {problem && <p className="alert" role="alert">{problem}</p>}
      <label>{t('Poster')}<select value={template} onChange={e => pick(e.target.value as Template)}>{Object.entries(TEMPLATES).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}</select></label>
      <label>{t('Size')}<select value={size} onChange={e => setSize(e.target.value as Size)}>{Object.entries(SIZES).map(([id, s]) => <option key={id} value={id}>{t(s[0])} ({s[1]}×{s[2]})</option>)}</select></label>
      <label>{t('Colour')}<select value={colour} onChange={e => setColour(e.target.value as Colour)}>{Object.entries(COLOURS).map(([id, c]) => <option key={id} value={id}>{t(c[0])}</option>)}</select></label>
      {field('top', 'Small line on top', 60)}
      {field('big', 'Big headline', 60)}
      {field('sub', 'Details', 160)}
      {field('foot', 'Bottom line (website or phone)', 60)}
      <label>{t('Your photo (optional)')}<input type="file" accept="image/*" onChange={e => addPhoto(e.target.files?.[0])} /></label>
      <button type="button" className="primary" onClick={download}>{t('Download picture')}</button>
      <small>{t('Use only photos you have permission to use, and state earnings or offers only if they are true.')}</small>
    </div>
    <div className="poster-view"><canvas ref={canvas} role="img" aria-label={`Preview: ${words.top}. ${words.big}. ${words.sub}`} /></div>
  </div>
}
