import { FoodArt } from './art'
import { t, locale } from './i18n'
import { useCallback, useEffect, useRef, useState, type ReactNode, lazy, Suspense, useMemo } from 'react'
import type { Pin } from './LiveMap'
import { api, send, money, label, errorText } from './api'
import { usePolling } from './hooks'
import { pages, LoadMore } from './paging'

type Address = { id: string; street: string; city: string; postalCode: string }
type OrderLine = { id: string; productId?: string; name: string; quantity: number; price?: number }
type Order = { id: string; orderNumber: string; status: string; deliveryType: string; total: number; scheduledFor?: string | null; merchant: { name: string }; items: OrderLine[] }
type OrderDetail = Order & {
  paymentMethod?: string; subtotal?: number; deliveryFee?: number; platformFee?: number; tax?: number; estimatedDeliveryTime?: string; scheduledFor?: string | null
  merchant: { name: string; phone?: string; address?: string; latitude?: number; longitude?: number }
  deliveryAddress?: { latitude?: number | null; longitude?: number | null } | null
  driverLocationUpdates?: { latitude: number; longitude: number; createdAt: string }[]
  driver?: { firstName: string; phone?: string; driverProfile?: { vehicleType?: string; vehicleNumber?: string } | null } | null
  statusHistory?: { status: string; createdAt: string }[]
}
export type BasketLine = { id: string; quantity: number; product: { name: string; price: number } }

/* ---------- shared pieces ---------- */

const PATHS: Record<string, string> = {
  menu: 'M4 7h16M4 12h16M4 17h10',
  home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  bag: 'M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  pin: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12c0-.4 0-.8-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.4 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.4-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  star: 'M12 4l2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9 16H3L12 4zM12 10v4M12 17v.5',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3M12 15v2',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4',
}
export function Icon({ name }: { name: string }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={PATHS[name]} /></svg>
}

/** Uploaded photos are stored as paths on the API's address. */
const photoUrl = (src: string) => src.startsWith('/api/') ? new URL(src, new URL(import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1', location.origin)).href : src

/** Free-licence stock photo (credited in /photos/CREDITS.md) for a dish that has no uploaded picture, chosen from its name. */
const STOCK: [RegExp, string][] = [
  [/\bandhra\b/i, '/photos/cuisines/andhra.webp'],
  [/south indian/i, '/photos/cuisines/south-indian.webp'],
  [/north indian/i, '/photos/cuisines/north-indian.webp'],
  [/\btiffin/i, '/photos/cuisines/tiffin.webp'],
  [/\bgrocery|fresh mart|supermarket|kirana/i, '/photos/banners/offer-vegetables.webp'],
  [/\bbakery|\bsweets?\b/i, '/photos/cuisines/bakery.webp'],
  [/\bbeverages?\b|juice point/i, '/photos/cuisines/beverages.webp'],
  [/fish|prawn|crab|seafood|fry/i, '/photos/cuisines/seafood.webp'],
  [/noodle|manchurian|fried rice|chilli|hakka|schezwan|momo/i, '/photos/cuisines/chinese.webp'],
  [/juice|lassi|milk|coffee|tea|shake|soda|water|buttermilk|mojito|salad|fruit/i, '/photos/cuisines/beverages.webp'],
  [/cake|jamun|sweet|halwa|ice cream|pastry|bread|bun|cookie|brownie|laddu/i, '/photos/cuisines/bakery.webp'],
  [/dosa|idli|vada|pesarattu|uttapam|upma|poori|puri|pongal/i, '/photos/cuisines/south-indian.webp'],
  [/paneer|butter|naan|roti|kulcha|tikka|tandoor|dal makhani|masala/i, '/photos/cuisines/north-indian.webp'],
  [/biryani|chicken|mutton|gongura|pulao|egg|kebab/i, '/photos/cuisines/andhra.webp'],
  [/rice|dal|atta|oil|sugar|salt|flour|tomato|onion|potato|vegetable|mango|banana|apple/i, '/photos/banners/offer-vegetables.webp'],
  [/meal|thali|curry|sambar|veg/i, '/photos/cuisines/indian.webp'],
]
const stockPhoto = (name: string) => STOCK.find(([re]) => re.test(name))?.[1]

/** Picture; else a real stock photo matched to the dish; else our own food drawing. */
export function Thumb({ src, name, className }: { src?: string | null; name: string; className: string }) {
  const [broken, setBroken] = useState(false)
  const [stockGone, setStockGone] = useState(false)
  const stock = stockPhoto(name)
  const shown = src && !broken ? photoUrl(src) : stock && !stockGone ? stock : null
  return <span className={`thumb ${className}`} aria-hidden="true">
    {shown ? <img src={shown} alt="" loading="lazy" decoding="async" onError={() => (src && !broken ? setBroken(true) : setStockGone(true))} /> : <FoodArt name={name} />}
  </span>
}

export function Empty({ title, text, icon = 'search', children }: { title: string; text?: string; icon?: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} /></span><h3>{title}</h3>{text && <p>{text}</p>}{children}</div>
}

export function Skeleton({ kind, count }: { kind: 'card' | 'product' | 'row'; count: number }) {
  return <div className={`skeleton-${kind}s`} role="status" aria-label={t('Loading')}>
    {Array.from({ length: count }, (_, i) => <div key={i} className={`skeleton sk-${kind}`} />)}
  </div>
}

/** Bottom sheet on phones, centred dialog on wider screens. Native <dialog> gives focus trap and Esc. */
export function Sheet({ title, eyebrow, className, onClose, children }: { title: string; eyebrow?: string; className?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  // Lets the closing animation play before the dialog is removed.
  const leave = () => {
    const dialog = ref.current
    if (!dialog || dialog.classList.contains('closing')) return
    dialog.classList.add('closing')
    setTimeout(onClose, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220)
  }
  return <dialog ref={ref} className={className ? `sheet ${className}` : 'sheet'} aria-label={title}
    onCancel={e => { e.preventDefault(); leave() }}
    onClose={() => { if (!ref.current?.open) onClose() }}
    onClick={e => { if (e.target === ref.current) leave() }}>
    <div className="sheet-body">
      <button type="button" className="icon-button sheet-close" onClick={leave} aria-label={t('Close')}><Icon name="close" /></button>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2>{title}</h2>
      {children}
    </div>
  </dialog>
}

/* ---------- checkout ---------- */

/** Half-hour times a customer can book: at least 45 minutes ahead, up to the day after tomorrow, inside the store's hours. */
export function slotsFor(opensAt?: string, closesAt?: string, now = new Date()) {
  const mins = (v: string) => { const [h, m] = v.split(':').map(Number); return h * 60 + m }
  const opens = opensAt ? mins(opensAt) : 0
  const closes = closesAt === '23:59' ? 1440 : closesAt ? mins(closesAt) : 0
  const always = !opensAt || !closesAt || opens === closes
  const inside = (m: number) => always || (opens < closes ? m >= opens && m < closes : m >= opens || m < closes)
  const earliest = now.getTime() + 45 * 60000
  const days: { label: string; times: { value: string; text: string }[] }[] = []
  for (let d = 0; d < 3; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d)
    const times: { value: string; text: string }[] = []
    for (let m = 0; m < 1440; m += 30) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m)
      if (at.getTime() >= earliest && inside(m)) times.push({ value: at.toISOString(), text: at.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }) })
    }
    if (times.length) days.push({ label: d === 0 ? t('Today') : d === 1 ? t('Tomorrow') : day.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short' }), times })
  }
  return days
}

export function Checkout({ onPlaced, subtotal, deliveryFee, minOrder, items, storeName, opensAt, closesAt, openNow = true }: {
  onPlaced: (order: { id: string; orderNumber: string; status: string; total: number }) => void
  subtotal: number; deliveryFee: number; minOrder: number; items: BasketLine[]; storeName: string
  opensAt?: string; closesAt?: string; openNow?: boolean
}) {
  const slots = useMemo(() => slotsFor(opensAt, closesAt), [opensAt, closesAt])
  const [when, setWhen] = useState(openNow ? '' : slots[0]?.times[0]?.value || '')
  const [type, setType] = useState('DELIVERY')
  const [addresses, setAddresses] = useState<Address[] | null>(null)
  const [addressId, setAddressId] = useState('')
  const [adding, setAdding] = useState(false)
  const [spot, setSpot] = useState<{ latitude: number; longitude: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [upiOn, setUpiOn] = useState(false)
  const [payBy, setPayBy] = useState('CASH')
  useEffect(() => { api<{ upi: boolean }>('/payment/options').then(o => setUpiOn(o.upi)).catch(() => {}) }, [])
  const [offer, setOffer] = useState<{ code: string; discount: number; subtotal: number } | null>(null)
  const [codeProblem, setCodeProblem] = useState('')
  const applyCode = async () => {
    setCodeProblem('')
    try { setOffer({ ...await send<{ code: string; discount: number }>('POST', '/orders/coupon', { code }), subtotal }) }
    catch (e) { setOffer(null); setCodeProblem(errorText(e)) }
  }

  useEffect(() => {
    api<Address[]>('/addresses').then(list => { setAddresses(list); setAddressId(list[0]?.id || ''); setAdding(!list.length) })
      .catch(e => { setAddresses([]); setError(errorText(e)) })
  }, [])

  const locate = () => {
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      p => { setSpot({ latitude: p.coords.latitude, longitude: p.coords.longitude }); setError(''); setLocating(false) },
      () => { setError(t('Allow location access so we can check you are within delivery range')); setLocating(false) })
  }

  const saveAddress = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!spot) return setError('Tap "Use my current location" first')
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const saved = await send<Address>('POST', '/addresses', { ...form, ...spot })
      setAddresses([saved, ...(addresses || [])]); setAddressId(saved.id); setAdding(false); setError('')
    } catch (e) { setError(errorText(e)) }
  }

  const place = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const notes = new FormData(event.currentTarget).get('notes') || undefined
    try {
      onPlaced(await send('POST', '/orders', { deliveryType: type, deliveryAddressId: type === 'DELIVERY' ? addressId : undefined, paymentMethod: payBy, notes, couponCode: discount ? offer!.code : undefined, scheduledFor: when || undefined }))
    } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }

  // Same sums as the order service, so the bill shown is the bill charged.
  const fee = type === 'DELIVERY' ? deliveryFee : 0
  const percent = Math.round(subtotal * 0.05 * 100) / 100
  // A changed basket needs the code applied again, so the bill never shows an old discount.
  const discount = offer && offer.subtotal === subtotal ? offer.discount : 0
  const total = Math.round((subtotal + fee + percent + percent - discount) * 100) / 100
  const short = minOrder - subtotal

  return <div className="split">
    <section>
      <h1>{t('Checkout')}</h1>
      <div className="segmented" role="group" aria-label={t('How do you want your order')}>
        {[['DELIVERY', t('Deliver to me')], ['PICKUP', 'I’ll pick it up']].map(([value, text]) =>
          <button key={value} type="button" aria-pressed={type === value} onClick={() => setType(value)}>{text}</button>)}
      </div>

      <div className="panel">
        <h3>{type === 'DELIVERY' ? t('Delivery time') : t('Pickup time')}</h3>
        <label className="when">{t('When do you want it?')}<select value={when} onChange={e => setWhen(e.target.value)}>
            {openNow && <option value="">{t('As soon as possible')}</option>}
            {slots.map(day => <optgroup key={day.label} label={day.label}>{day.times.map(t => <option key={t.value} value={t.value}>{`${day.label}, ${t.text}`}</option>)}</optgroup>)}
          </select>
        </label>
        {!openNow && <small className="muted">{t('The store is closed right now. Pick a time when it is open.')}</small>}
        {!openNow && !slots.length && <div className="notice">{t('No times are open in the next 3 days.')}</div>}
      </div>

      {type === 'DELIVERY' && <div className="panel">
        <h3>{t('Delivery address')}</h3>
        {!addresses ? <Skeleton kind="row" count={2} /> : !adding ? <>
          <fieldset className="choices">
            <legend className="visually-hidden">{t('Deliver to')}</legend>
            {addresses.map(a => <label className="choice" key={a.id}>
              <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
              <span><b>{a.street}</b><small>{a.city} {a.postalCode}</small></span>
            </label>)}
          </fieldset>
          <button type="button" className="text-button" onClick={() => setAdding(true)}>+ Add another address</button>
        </> : <form className="checkout-form" onSubmit={saveAddress}>
          <label>{t('Street and house number')}<input name="street" required minLength={3} autoComplete="street-address" /></label>
          <label>{t('Town or city')}<input name="city" required defaultValue="Bapatla" /></label>
          <label>{t('State')}<input name="state" required defaultValue="Andhra Pradesh" /></label>
          <label>{t('PIN code')}<input name="postalCode" required pattern="\d{6}" inputMode="numeric" autoComplete="postal-code" /></label>
          <button type="button" className={spot ? 'secondary done' : 'secondary'} onClick={locate} disabled={locating}>
            <Icon name={spot ? 'check' : 'pin'} />{locating ? t('Finding you…') : spot ? t('Location captured') : t('Use my current location')}
          </button>
          <button className="primary full" type="submit">{t('Save address')}</button>
          {addresses.length > 0 && <button type="button" className="text-button" onClick={() => setAdding(false)}>{t('Use a saved address')}</button>}
        </form>}
      </div>}
    </section>

    <aside className="panel">
      <h3>{storeName}</h3>
      {items.map(i => <div className="line" key={i.id}><span>{i.quantity} × {i.product.name}</span><span>{money(i.product.price * i.quantity)}</span></div>)}
      <hr />
      <div className="line"><span>{t('Subtotal')}</span><span>{money(subtotal)}</span></div>
      <div className="line"><span>{t('Delivery fee')}</span><span>{money(fee)}</span></div>
      <div className="line"><span>{t('Platform fee (5%)')}</span><span>{money(percent)}</span></div>
      <div className="line"><span>{t('Tax (5%)')}</span><span>{money(percent)}</span></div>
      {discount > 0 && <div className="line"><span>Code {offer!.code}</span><span>− {money(discount)}</span></div>}
      <div className="coupon">
        <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={20} placeholder={t('Offer code')} aria-label={t('Offer code')} />
        <button type="button" className="secondary" onClick={applyCode} disabled={code.trim().length < 3}>{t('Apply')}</button>
      </div>
      {codeProblem && <div className="form-error" role="alert">{codeProblem}</div>}
      <div className="line grand"><span>{payBy === 'UPI' ? t('To pay by UPI') : t('To pay in cash')}</span><span>{money(total)}</span></div>
      {upiOn && <div className="segmented" role="group" aria-label={t('How will you pay')}>
        {[['CASH', t('Cash')], ['UPI', t('UPI on delivery')]].map(([value, text]) => <button key={value} type="button" aria-pressed={payBy === value} onClick={() => setPayBy(value)}>{value === 'UPI' && type === 'PICKUP' ? t('UPI at the store') : text}</button>)}
      </div>}
      <form className="checkout-form" onSubmit={place}>
        <label>{t('Order notes (optional)')}<textarea name="notes" placeholder={t('Anything the store should know?')} /></label>
        {short > 0 && <div className="notice">Add {money(short)} more to reach the {money(minOrder)} minimum order.</div>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary full" type="submit" disabled={busy || short > 0 || (!openNow && !when) || (type === 'DELIVERY' && (!addressId || adding))}>
          {busy ? t('Placing order…') : when ? t('Schedule order · {amount}', { amount: money(total) }) : t('Place order · {amount}', { amount: money(total) })}
        </button>
      </form>
    </aside>
  </div>
}

/* ---------- orders and tracking ---------- */

const DELIVERY_STEPS = [
  ['PENDING', 'Order placed'], ['CONFIRMED', 'Accepted by the store'], ['PREPARING', 'Being prepared'], ['READY_FOR_PICKUP', 'Packed and ready'],
  ['DRIVER_ASSIGNED', 'Rider assigned'], ['PICKED_UP', 'Picked up'], ['IN_TRANSIT', 'On the way'], ['DELIVERED', 'Delivered'],
]
const PICKUP_STEPS = [
  ['PENDING', 'Order placed'], ['CONFIRMED', 'Accepted by the store'], ['PREPARING', 'Being prepared'], ['READY_FOR_PICKUP', 'Ready to collect'], ['DELIVERED', 'Collected'],
]
const CANCELLABLE = ['PENDING', 'CONFIRMED']
const FINISHED = ['DELIVERED', 'CANCELLED', 'REFUNDED']
const day = (value: string) => new Date(value).toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const time = (value: string) => new Date(value).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })

// The map library loads only when an order is being tracked.
const LiveMap = lazy(() => import('./LiveMap'))

type Spot = { latitude?: number | null; longitude?: number | null } | null | undefined
const has = (at: Spot): at is { latitude: number; longitude: number } => typeof at?.latitude === 'number' && typeof at.longitude === 'number'
/** Straight-line distance in km (not by road). */
function km(a: Spot, b: Spot) {
  if (!has(a) || !has(b)) return null
  const rad = (d: number) => d * Math.PI / 180
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
const far = (d: number | null) => d == null ? '' : d < 1 ? t('{n} m', { n: Math.max(10, Math.round(d * 100) * 10) }) : t('{n} km', { n: d.toFixed(1) })
const ago = (iso: string) => { const s = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 1000)); return s < 60 ? t('{n} s ago', { n: s }) : t('{n} min ago', { n: Math.round(s / 60) }) }

/** The map for a delivery: store, you and the rider, with real straight-line distances and a plain status line. */
function TrackingMap({ order }: { order: OrderDetail }) {
  const rider = order.driverLocationUpdates?.[0]
  const { merchant, deliveryAddress: home } = order
  const toStore = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DRIVER_ASSIGNED'].includes(order.status)
  const target = toStore ? merchant : home
  const pins = useMemo(() => {
    const list: Pin[] = []
    const add = (id: Pin['id'], label: string, at: Spot) => { if (has(at)) list.push({ id, label, latitude: at.latitude, longitude: at.longitude }) }
    add('store', t('Store'), merchant); add('home', 'You', home); add('rider', 'Rider', rider)
    return list
  }, [merchant.latitude, merchant.longitude, home?.latitude, home?.longitude, rider?.latitude, rider?.longitude])
  const line = useMemo<[number, number][] | undefined>(() => {
    const from = rider && has(rider) ? rider : toStore ? merchant : null
    return from && has(from) && has(target) ? [[from.latitude, from.longitude], [target.latitude, target.longitude]] : undefined
  }, [rider?.latitude, rider?.longitude, toStore, merchant.latitude, merchant.longitude, home?.latitude, home?.longitude])
  if (!pins.length) return null

  const storeToYou = km(merchant, home)
  const riderToTarget = rider ? km(rider, target) : null
  const name = order.driver?.firstName
  const status = order.status === 'PENDING' ? t('Waiting for {name} to accept your order', { name: merchant.name })
    : order.status === 'CONFIRMED' || order.status === 'PREPARING' ? t('{name} is preparing your order', { name: merchant.name })
    : order.status === 'READY_FOR_PICKUP' ? t('Your order is packed. Waiting for a rider to accept')
    : order.status === 'DRIVER_ASSIGNED' ? (rider ? t('{who} is on the way to {store}', { who: name || t('Your rider'), store: merchant.name }) : t('{who} accepted and will head to {store}', { who: name || t('A rider'), store: merchant.name }))
    : rider ? t('{who} is on the way to you', { who: name || t('Your rider') }) : t('Waiting for the rider’s position…')
  const fresh = rider ? Date.now() - +new Date(rider.createdAt) < 120000 : false
  const from = rider && has(rider) ? rider : merchant
  const directions = has(from) && has(target) ? `https://www.google.com/maps/dir/?api=1&origin=${from.latitude},${from.longitude}&destination=${target.latitude},${target.longitude}` : ''
  return <section className="tracking" aria-label={t('Live map')}>
    <p className="tracking-status" role="status"><b>{status}</b></p>
    <Suspense fallback={<div className="live-map" />}><LiveMap pins={pins} line={line} /></Suspense>
    <ul className="tracking-facts">
      {storeToYou != null && <li><span>{t('Store to your address')}</span><b>{far(storeToYou)}</b></li>}
      {riderToTarget != null && <li><span>{toStore ? t('Rider to store') : t('Rider to you')}</span><b>{far(riderToTarget)}</b></li>}
      {rider && <li><span>{t('Rider location')}</span><b className={fresh ? '' : 'late'}>{fresh ? t('updated {when}', { when: ago(rider.createdAt) }) : t('last seen {when}', { when: ago(rider.createdAt) })}</b></li>}
    </ul>
    <p className="muted small">{t('Distances are in a straight line, not by road. The dashed line shows the direction only.')}</p>
    {directions && <a className="secondary full" href={directions} target="_blank" rel="noreferrer">{t('Open route in Maps')}</a>}
  </section>
}

export function TrackOrder({ id, onBack }: { id: string; onBack: () => void }) {
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const load = useCallback(async () => setOrder(await api<OrderDetail>(`/orders/${id}`)), [id])
  const { error, act } = usePolling(load)

  if (!order) return <main className="page slim">
    <button className="back" onClick={onBack}><Icon name="back" />{t('Your orders')}</button>
    {error ? <Empty icon="alert" title={t('Could not load this order')} text={error} /> : <Skeleton kind="row" count={5} />}
  </main>

  const steps = order.deliveryType === 'PICKUP' ? PICKUP_STEPS : DELIVERY_STEPS
  const at = steps.findIndex(([status]) => status === order.status)
  const stopped = order.status === 'CANCELLED' || order.status === 'REFUNDED'
  const reached = new Map(order.statusHistory?.map(h => [h.status, h.createdAt]))
  const vehicle = order.driver?.driverProfile

  return <main className="page slim">
    <button className="back" onClick={onBack}><Icon name="back" />{t('Your orders')}</button>
    <p className="eyebrow">Order #{order.orderNumber.slice(-6)} · {order.merchant.name}</p>
    <h1 aria-live="polite">{stopped ? t('Order {status}', { status: label(order.status) }) : steps[at]?.[1] || label(order.status)}</h1>
    {!FINISHED.includes(order.status) && order.scheduledFor && <p className="muted">{t('Scheduled for {when}', { when: day(order.scheduledFor) })}</p>}
    {!FINISHED.includes(order.status) && !order.scheduledFor && (order.estimatedDeliveryTime || ['PICKED_UP', 'IN_TRANSIT'].includes(order.status)) && <div className="eta-row">
      {order.estimatedDeliveryTime ? <p className="muted">{t('Expected around {when}', { when: time(order.estimatedDeliveryTime) })}</p> : <span />}
      {['PICKED_UP', 'IN_TRANSIT'].includes(order.status) && <span className="status-pill">{t(steps[at]?.[1] || 'On the way')}</span>}
    </div>}
    {error && <div className="form-error" role="alert">{error}</div>}

    {order.deliveryType === 'DELIVERY' && ['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(order.status) && <TrackingMap order={order} />}

    {!stopped && <div className="progress" role="progressbar" aria-label={t('Order progress')} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={at + 1}>
      <i style={{ transform: `scaleX(${(at + 1) / steps.length})` }} />
    </div>}

    {!stopped && <ol className="track">
      {steps.map(([status, text], i) => <li key={status} className={i < at || order.status === 'DELIVERED' ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
        <span className="dot"><Icon name="check" /></span>
        <span><b>{text}</b>{reached.has(status) && <small>{time(reached.get(status)!)}</small>}</span>
      </li>)}
    </ol>}

    {order.deliveryType === 'DELIVERY' && !FINISHED.includes(order.status) && !['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(order.status) && <TrackingMap order={order} />}

    {order.driver && !FINISHED.includes(order.status) && <div className="panel person">
      <Thumb className="avatar" name={order.driver.firstName} />
      <span><b>{t('{name} is your rider', { name: order.driver.firstName })}</b>{vehicle?.vehicleNumber && <small>{vehicle.vehicleType && label(vehicle.vehicleType)} {vehicle.vehicleNumber}</small>}</span>
      {order.driver.phone && <a className="secondary" href={`tel:${order.driver.phone}`}>{t('Call')}</a>}
    </div>}

    <div className="panel">
      {order.items.map(i => <div className="line" key={i.id}><span>{i.quantity} × {i.name}</span>{i.price !== undefined && <span>{money(i.price * i.quantity)}</span>}</div>)}
      <hr />
      <div className="line grand"><span>Total · {order.paymentMethod === 'UPI' ? 'UPI' : 'cash'}</span><span>{money(order.total)}</span></div>
      {order.merchant.phone && <a className="text-button" href={`tel:${order.merchant.phone}`}>{t('Call the store')}</a>}
      {CANCELLABLE.includes(order.status) && <button className="text-button" onClick={() => act(() => send('POST', `/orders/${order.id}/cancel`, { reason: t('Cancelled by customer') }))}>{t('Cancel order')}</button>}
    </div>
  </main>
}

/** Orders still on their way, shown at the top of the home screen from "placed" until "delivered". Tap one to follow it. */
export function LiveOrders({ onTrack }: { onTrack: (id: string) => void }) {
  const [orders, setOrders] = useState<Order[]>([])
  const load = useCallback(async () => {
    const result = await api<{ data: Order[] }>('/orders?limit=10')
    setOrders(result.data.filter(o => !FINISHED.includes(o.status)))
  }, [])
  usePolling(load)
  if (!orders.length) return null
  return <section className="live-orders" aria-label={t('Your orders on the way')}>
    {orders.map(o => {
      const steps = o.deliveryType === 'PICKUP' ? PICKUP_STEPS : DELIVERY_STEPS
      const at = Math.max(0, steps.findIndex(([status]) => status === o.status))
      return <button key={o.id} className="live-order" onClick={() => onTrack(o.id)}>
        <span className="live-dot" aria-hidden="true" />
        <span className="live-text">
          <small>{o.merchant.name} · #{o.orderNumber.slice(-6)}</small>
          <b aria-live="polite">{t(steps[at]?.[1] || label(o.status))}</b>
          <i className="live-bar" aria-hidden="true"><u style={{ transform: `scaleX(${(at + 1) / steps.length})` }} /></i>
        </span>
        <span className="live-go"><span className="visually-hidden">{t('Track')}</span><Icon name="back" /></span>
      </button>
    })}
  </section>
}

/** Stars with the number of ratings; "New" until somebody has rated. */
export function Stars({ rating, count }: { rating?: number; count?: number }) {
  return count ? <span className="rating" aria-label={t('Rated {r} out of 5 by {count}', { r: rating!.toFixed(1), count })}><Icon name="star" />{rating!.toFixed(1)} <small>({count})</small></span>
    : <span className="rating new"><Icon name="star" />{t('New')}</span>
}

function RateOrder({ order, onRated }: { order: Order & { review?: { rating: number } | null }; onRated: () => void }) {
  const [busy, setBusy] = useState(false)
  const [mine, setMine] = useState(order.review?.rating || 0)
  const [problem, setProblem] = useState('')
  const rate = async (rating: number) => {
    setBusy(true); setProblem('')
    try { await send('POST', `/orders/${order.id}/rate`, { rating }); setMine(rating); onRated() }
    catch (e) { setProblem(errorText(e)) } finally { setBusy(false) }
  }
  return <div className="rate" role="group" aria-label={mine ? t('You rated this {n} out of 5', { n: mine }) : t('Rate this order')}>
    <span>{mine ? t('Your rating') : t('Rate this order')}</span>
    {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={n <= mine ? 'on' : ''} disabled={busy || !!mine} aria-label={t('{n} star(s)', { n })} onClick={() => rate(n)}><Icon name="star" /></button>)}
    {problem && <small role="alert">{problem}</small>}
  </div>
}

export function MyOrders({ onBack, onTrack, onReordered }: { onBack: () => void; onTrack: (id: string) => void; onReordered: (missed: number) => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [again, setAgain] = useState<Order | null>(null)
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState('')

  // Fills the cart with a past order. An existing cart is only cleared after asking.
  const reorder = async (order: Order, replace = false) => {
    setAdding(true); setProblem('')
    try {
      const cart = await api<{ items: unknown[] }>('/cart')
      if (cart.items.length && !replace) return setAgain(order)
      if (cart.items.length) await api('/cart', { method: 'DELETE' })
      let missed = 0, reason = ''
      for (const item of order.items) {
        try { await send('POST', '/cart', { productId: item.productId, quantity: item.quantity }) }
        catch (e) { missed++; reason = errorText(e) }
      }
      setAgain(null)
      if (missed === order.items.length) setProblem(reason)
      else onReordered(missed)
    } catch (e) { setProblem(errorText(e)) } finally { setAdding(false) }
  }
  const [count, setCount] = useState(1)
  const [more, setMore] = useState(false)
  const load = useCallback(async () => {
    const result = await pages<Order>('/orders', count)
    setOrders(result.data); setMore(result.more)
  }, [count])
  const { error, act } = usePolling(load)
  // Active orders first when there are any; the customer can switch to the finished ones.
  const [tab, setTab] = useState<'active' | 'past' | null>(null)
  const hasActive = !!orders?.some(o => !FINISHED.includes(o.status))
  const showing = tab ?? (hasActive ? 'active' : 'past')
  const shown = orders?.filter(o => (showing === 'active') === !FINISHED.includes(o.status))
  return <main className="page narrow">
    <button className="back" onClick={onBack}><Icon name="back" />{t('Keep browsing')}</button>
    <h1>{t('My orders')}</h1>
    {!!orders?.length && <div className="seg" role="group" aria-label={t('My orders')}>
      <button type="button" aria-pressed={showing === 'active'} onClick={() => setTab('active')}>{t('Active')}</button>
      <button type="button" aria-pressed={showing === 'past'} onClick={() => setTab('past')}>{t('Past')}</button>
    </div>}
    {(error || problem) && <div className="form-error" role="alert">{problem || error}</div>}
    {again && <Sheet title={t('Replace your cart?')} onClose={() => setAgain(null)}>
      <p>{t('Your cart already has items. Ordering again from {store} will clear it first.', { store: again.merchant.name })}</p>
      <button className="primary full" disabled={adding} onClick={() => reorder(again, true)}>{t('Clear cart and add')}</button>
      <button className="secondary full" onClick={() => setAgain(null)}>{t('Keep my cart')}</button>
    </Sheet>}
    {!orders ? !error && <Skeleton kind="row" count={4} /> : !orders.length
      ? <Empty icon="receipt" title={t('No orders yet')} text={t('Your orders will show up here.')}><button className="primary" onClick={onBack}>{t('Browse stores')}</button></Empty>
      : !shown?.length ? <Empty icon="receipt" title={showing === 'active' ? t('No orders on the way') : t('No past orders')} text={t('Your orders will show up here.')} />
      : shown!.map(o => <article className="ticket" key={o.id}>
        <header><b>{o.merchant.name}</b><span className="status">{label(o.status)}</span></header>
        {o.scheduledFor && !FINISHED.includes(o.status) && <p className="muted">{t('Scheduled for {when}', { when: day(o.scheduledFor) })}</p>}
        <p>{o.items.map(i => `${i.quantity} × ${i.name}`).join(', ')}</p>
        {o.status === 'DELIVERED' && <RateOrder order={o} onRated={() => act(async () => {})} />}
        <div className="row"><span>{money(o.total)} · {label(o.deliveryType)} · #{o.orderNumber.slice(-6)}</span>
          <span>
            {CANCELLABLE.includes(o.status) && <button className="chip" onClick={() => act(() => send('POST', `/orders/${o.id}/cancel`, { reason: t('Cancelled by customer') }))}>{t('Cancel')}</button>}
            {FINISHED.includes(o.status) && <button className="chip on" disabled={adding} onClick={() => reorder(o)}>{t('Order again')}</button>}
            <button className={FINISHED.includes(o.status) ? 'chip' : 'chip on'} onClick={() => onTrack(o.id)}>{FINISHED.includes(o.status) ? t('Details') : 'Track'}</button>
          </span></div>
      </article>)}
    <LoadMore show={more} onClick={() => setCount(count + 1)} />
  </main>
}
