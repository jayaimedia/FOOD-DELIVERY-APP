import { extraPhotos } from './Photos'
import { t, locale } from './i18n'
import { useHistoryTab } from './hooks'
import { Thumb } from './Customer'
import { pages, LoadMore } from './paging'
import { useEffect, useCallback, useRef, useState } from 'react'
import { PhotoField } from './PhotoField'
import { uploadPhoto } from './photo'
import './portals.css'
import { api, send, money, label } from './api'
import { usePolling } from './hooks'
import { useBrand } from './theme'
import UpiPay from './UpiPay'

type Store = { opensAt: string; closesAt: string; coverImageUrl?: string | null; id: string; name: string; isOpen: boolean; isActive: boolean }
type Order = { id: string; orderNumber: string; status: string; deliveryType: string; total: number; paymentMethod?: string; createdAt?: string; scheduledFor?: string | null; notes?: string; customer: { firstName: string }; items: { id: string; name: string; quantity: number }[] }
type Product = { moreImages?: string | null; imageUrl?: string | null; id: string; name: string; price: number; isAvailable: boolean; isVegetarian?: boolean; stockQuantity: number | null }

const isLater = (o: Order) => o.status === 'PENDING' && !!o.scheduledFor && +new Date(o.scheduledFor) - Date.now() > 30 * 60000
const when = (iso: string) => new Date(iso).toLocaleString(locale(), { weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true })

const NEXT: Record<string, [string, string]> = { PENDING: ['CONFIRMED', 'Accept order'], CONFIRMED: ['PREPARING', 'Start preparing'], PREPARING: ['READY_FOR_PICKUP', 'Mark ready'] }

const GROUPS = [
  { key: 'new', title: 'New', statuses: ['PENDING'], empty: 'No new orders. They appear here with a sound.' },
  { key: 'later', title: 'Later', statuses: ['PENDING'], empty: 'No orders booked for later.' },
  { key: 'preparing', title: 'Preparing', statuses: ['CONFIRMED', 'PREPARING'], empty: 'Nothing being prepared.' },
  { key: 'ready', title: 'Ready', statuses: ['READY_FOR_PICKUP', 'DRIVER_ASSIGNED'], empty: 'Nothing waiting for pickup.' },
  { key: 'done', title: 'Done', statuses: ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'REFUNDED'], empty: 'No finished orders yet.' },
] as const
type Group = typeof GROUPS[number]['key']

function beep() {
  try { const audio = new AudioContext(), tone = audio.createOscillator(); tone.connect(audio.destination); tone.start(); tone.stop(audio.currentTime + 0.4) } catch { /* sound blocked by the browser */ }
}

function ago(date?: string) {
  if (!date) return ''
  const minutes = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 60000))
  if (minutes < 1) return t('just now')
  if (minutes < 60) return t('{n} min ago', { n: minutes })
  if (minutes < 1440) return t('{n} h ago', { n: Math.floor(minutes / 60) })
  return new Date(date).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
}

const clock = (value: string) => new Date(`2000-01-01T${value.padStart(5, '0')}`).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })
/** Same rule as the server, only for the label on the switch. */
const withinHours = ({ opensAt, closesAt }: { opensAt: string; closesAt: string }) => {
  if (opensAt === closesAt) return true
  const now = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const from = opensAt.padStart(5, '0'), to = closesAt === '23:59' ? '24:00' : closesAt.padStart(5, '0')
  return from < to ? now >= from && now < to : now >= from || now < to
}

export default function Partner() {
  const [upiOn, setUpiOn] = useState(false)
  useEffect(() => { api<{ upi: boolean }>('/payment/options').then(o => setUpiOn(o.upi)).catch(() => {}) }, [])
  const { appName } = useBrand()
  const [store, setStore] = useState<Store | null | undefined>(undefined)
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [products, setProducts] = useState<Product[] | null>(null)
  const [tab, setTab] = useHistoryTab<'orders' | 'menu'>('orders')
  const [group, setGroup] = useState<Group>('new')
  const [fresh, setFresh] = useState<string[]>([])
  const [rejecting, setRejecting] = useState('')
  const [busy, setBusy] = useState('')
  const [locationNote, setLocationNote] = useState('')
  const seen = useRef<Set<string> | null>(null)
  const [orderPages, setOrderPages] = useState(1)
  const [menuPages, setMenuPages] = useState(1)
  const [more, setMore] = useState({ orders: false, menu: false })
  const [menuTotal, setMenuTotal] = useState(0)

  const load = useCallback(async () => {
    let mine: Store
    try { mine = await api<Store>('/merchant/me') }
    catch (e) { if (e instanceof Error && e.message === 'Merchant profile not found') return setStore(null); throw e }
    setStore(mine)
    const [list, menu] = await Promise.all([pages<Order>('/orders', orderPages), pages<Product>('/merchant/me/products', menuPages)])
    setMore({ orders: list.more, menu: menu.more }); setMenuTotal(menu.total)
    const pending = list.data.filter(o => o.status === 'PENDING').map(o => o.id)
    const added = seen.current ? pending.filter(id => !seen.current!.has(id)) : []
    if (added.length) { beep(); setFresh(current => [...current, ...added]) }
    seen.current = new Set(pending)
    setOrders(list.data); setProducts(menu.data)
  }, [orderPages, menuPages])
  const { error, act } = usePolling(load)

  /** One action at a time, so a double tap cannot send it twice. */
  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key)
    await act(action)
    setBusy('')
  }
  const retry = () => run('retry', async () => {})
  const move = (order: Order, status: string) => {
    setRejecting(''); setFresh(current => current.filter(id => id !== order.id))
    run(order.id, () => send('PATCH', `/orders/${order.id}/status`, { status }))
  }

  const createStore = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    run('store', () => send('POST', '/merchant', {
      name: f.name, phone: f.phone, email: f.email, address: f.address, opensAt: f.opensAt, closesAt: f.closesAt,
      latitude: Number(f.latitude), longitude: Number(f.longitude), deliveryFee: Number(f.deliveryFee),
      cuisineTypes: [f.kind, ...f.cuisines.split(',').map(c => c.trim()).filter(Boolean)],
    }))
  }
  const addProduct = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget, f = Object.fromEntries(new FormData(form)) as Record<string, string>
    run('add', async () => {
      await send('POST', '/merchant/me/products', { name: f.name, price: Number(f.price), isVegetarian: f.veg === 'on', imageUrl: f.photo.trim() || undefined, stockQuantity: f.stock ? Number(f.stock) : undefined })
      form.reset()
    })
  }
  const savePhoto = (key: string, path: string, field: string, link: string) => run(key, () => send('PATCH', path, { [field]: link }))
  const upload = (key: string, path: string, field: string, file: File) =>
    run(key, async () => { await send('PATCH', path, { [field]: await uploadPhoto(file) }) })
  const setPhotos = (p: Product, links: string[]) => send('PATCH', `/merchant/me/products/${p.id}`, { moreImages: links })
  const addPhoto = (p: Product, file?: File) => file && run(p.id, async () => setPhotos(p, [...extraPhotos(p.moreImages), await uploadPhoto(file)]))
  const saveHours = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    run('hours', () => send('PATCH', '/merchant/me', { opensAt: f.get('opensAt'), closesAt: f.get('closesAt') }))
  }
  const saveStock = (event: React.FormEvent<HTMLFormElement>, product: Product) => {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get('stock') ?? '')
    run(product.id, () => send('PATCH', `/merchant/me/products/${product.id}`, { stockQuantity: value === '' ? null : Number(value) }))
  }
  const locate = (event: React.MouseEvent<HTMLButtonElement>) => {
    const form = event.currentTarget.form!
    setLocationNote(t('Finding your location…'))
    navigator.geolocation.getCurrentPosition(p => {
      (form.elements.namedItem('latitude') as HTMLInputElement).value = String(p.coords.latitude);
      (form.elements.namedItem('longitude') as HTMLInputElement).value = String(p.coords.longitude)
      setLocationNote(t('Location filled in.'))
    }, () => setLocationNote(t('Could not get your location. Type the latitude and longitude instead.')))
  }

  const alert = error && <p className="ops-error" role="alert">{error}</p>

  if (store === undefined) return <main className="ops"><div className="ops-wrap ops-narrow">
    {error
      ? <section className="ops-state"><h2>{t('Could not load your store')}</h2>{alert}<button className="ops-primary" disabled={busy === 'retry'} onClick={retry}>{t('Try again')}</button></section>
      : <Skeleton />}
  </div></main>

  if (store === null) return <main className="ops"><div className="ops-wrap ops-narrow">
    <header className="ops-head"><div><p className="ops-kicker">{t('Partner')}</p><h1>{t('Set up your store')}</h1><p className="ops-muted">{t('Three short sections. An admin checks your details before customers can see you.')}</p></div></header>
    <form className="ops-form" onSubmit={createStore}>
      <fieldset className="ops-card"><legend>{t('Your store')}</legend>
        <label>{t('Store name')}<input name="name" required autoComplete="organization" /></label>
        <label>{t('Store type')}<select name="kind"><option value="Food">{t('Food')}</option><option value="Grocery">{t('Grocery')}</option></select></label>
        <label>{t('Cuisines or departments')}<input name="cuisines" placeholder={t('Biryani, Tiffins')} /><small>{t('Separate with commas.')}</small></label>
      </fieldset>
      <fieldset className="ops-card"><legend>{t('Contact and location')}</legend>
        <label>{t('Phone')}<input name="phone" type="tel" required pattern="\+?[1-9]\d{1,14}" autoComplete="tel" /><small>{t('Digits only, no spaces.')}</small></label>
        <label>{t('Store email')}<input name="email" type="email" required autoComplete="email" /></label>
        <label>{t('Address')}<input name="address" required autoComplete="street-address" /></label>
        <button type="button" className="ops-secondary" onClick={locate}>{t('Use my current location')}</button>
        <p className="ops-muted" role="status">{locationNote}</p>
        <div className="ops-pair">
          <label>{t('Latitude')}<input name="latitude" type="number" step="any" required /></label>
          <label>{t('Longitude')}<input name="longitude" type="number" step="any" required /></label>
        </div>
      </fieldset>
      <fieldset className="ops-card"><legend>{t('Delivery and hours')}</legend>
        <label>{t('Delivery fee (₹)')}<input name="deliveryFee" type="number" min="0" defaultValue="30" required /></label>
        <div className="ops-pair">
          <label>{t('Opens')}<input name="opensAt" type="time" defaultValue="09:00" required /></label>
          <label>{t('Closes')}<input name="closesAt" type="time" defaultValue="22:00" required /></label>
        </div>
      </fieldset>
      {alert}
      <button className="ops-primary" type="submit" disabled={busy === 'store'}>{busy === 'store' ? t('Sending…') : t('Submit for approval')}</button>
    </form>
  </div></main>

  const inGroup = (key: Group) => {
    const statuses: readonly string[] = GROUPS.find(g => g.key === key)!.statuses
    // An order booked for later waits under Later until 30 minutes before its time, then moves to New.
    const list = (orders ?? []).filter(o => statuses.includes(o.status) && (key === 'later' ? isLater(o) : key === 'new' ? !isLater(o) : true))
    // Work waits oldest first; finished orders read newest first.
    if (key === 'later') return [...list].sort((a, b) => +new Date(a.scheduledFor!) - +new Date(b.scheduledFor!))
    return key === 'done' ? list : [...list].reverse()
  }
  const unseen = fresh.filter(id => orders?.some(o => o.id === id && o.status === 'PENDING')).length
  const showNew = () => { setTab('orders'); setGroup('new'); setFresh([]) }

  const ticket = (o: Order) => {
    const next = NEXT[o.status]
    const handover = o.status === 'READY_FOR_PICKUP' && o.deliveryType === 'PICKUP'
    const pickup = o.deliveryType === 'PICKUP'
    return <article className={`ops-card ops-ticket${fresh.includes(o.id) && o.status === 'PENDING' ? ' ops-fresh' : ''}`} key={o.id} aria-label={t('Order {n}', { n: o.orderNumber.slice(-6) })}>
      <header className="ops-row"><h3>#{o.orderNumber.slice(-6)} · {o.customer.firstName}</h3><span className="ops-muted">{ago(o.createdAt)}</span></header>
      <p className="ops-tags"><span className="ops-tag">{pickup ? t('Customer collects') : t('Delivery')}</span>{o.scheduledFor && <span className="ops-tag ops-good">{pickup ? t('Collect') : t('Deliver')} {when(o.scheduledFor)}</span>}<span className={`ops-tag${o.status === 'CANCELLED' ? ' ops-bad' : o.status === 'DELIVERED' ? ' ops-good' : ''}`}>{o.status === 'PENDING' ? t('waiting for you') : label(o.status)}</span></p>
      <ul className="ops-items">{o.items.map(i => <li key={i.id}><b>{i.quantity} ×</b> {i.name}</li>)}</ul>
      {o.notes && <p className="ops-note">Note: {o.notes}</p>}
      <p className="ops-total">{money(o.total)}{pickup && o.paymentMethod === 'UPI' && ' · UPI'}</p>
      {handover && upiOn && <UpiPay orderId={o.id} />}
      {o.status === 'READY_FOR_PICKUP' && !pickup && <p className="ops-muted">{t('Waiting for a rider to accept.')}</p>}
      {o.status === 'DRIVER_ASSIGNED' && <p className="ops-muted">{t('A rider is on the way to collect.')}</p>}
      {rejecting === o.id && o.status === 'PENDING'
        ? <div className="ops-confirm" role="group" aria-label={t('Confirm rejection')}>
            <p><b>{t('Reject this order?')}</b>{' '}{t('The customer’s order is cancelled. This cannot be undone.')}</p>
            <div className="ops-actions"><button className="ops-secondary" autoFocus onClick={() => setRejecting('')}>{t('Keep order')}</button><button className="ops-danger" onClick={() => move(o, 'CANCELLED')}>{t('Yes, reject')}</button></div>
          </div>
        : <>
            {next && <button className="ops-primary" disabled={busy === o.id} onClick={() => move(o, next[0])}>{busy === o.id ? t('Saving…') : t(next[1])}</button>}
            {handover && (upiOn ? (['CASH', 'UPI'] as const).map(paidBy => <button key={paidBy} className={(o.paymentMethod === 'UPI') === (paidBy === 'UPI') ? 'ops-primary' : 'ops-secondary'} disabled={busy === o.id}
              onClick={() => run(o.id, () => send('PATCH', `/orders/${o.id}/status`, { status: 'DELIVERED', paidBy }))}>{paidBy === 'UPI' ? t('Handed over, paid by UPI') : t('Handed over, paid in cash')}</button>)
              : <button className="ops-primary" disabled={busy === o.id} onClick={() => run(o.id, () => send('PATCH', `/orders/${o.id}/status`, { status: 'DELIVERED', paidBy: 'CASH' }))}>{busy === o.id ? t('Saving…') : t('Handed over')}</button>)}
            {o.status === 'PENDING' && <button className="ops-link ops-bad" disabled={busy === o.id} onClick={() => setRejecting(o.id)}>{t('Reject order')}</button>}
          </>}
    </article>
  }

  const tabs = (className: string) => <nav className={`ops-tabs ${className}`} aria-label={t('Partner sections')}>
    <button aria-current={tab === 'orders' ? 'page' : undefined} onClick={() => setTab('orders')}>{t('Orders')}{inGroup('new').length > 0 && <span className="ops-count ops-hot">{inGroup('new').length}</span>}</button>
    <button aria-current={tab === 'menu' ? 'page' : undefined} onClick={() => setTab('menu')}>{t('Menu')}{products && <span className="ops-count">{menuTotal}</span>}</button>
  </nav>

  return <main className="ops">
    <div className="ops-wrap">
      <header className="ops-head">
        <div><p className="ops-kicker">{t('Partner')}</p><h1>{store.name}</h1></div>
        <button className="ops-switch" role="switch" aria-checked={store.isOpen} disabled={busy === 'open'} onClick={() => run('open', () => send('PATCH', '/merchant/me/toggle-status'))}>
          <span className="ops-knob" aria-hidden="true" /><span>{!store.isOpen ? t('Store closed') : withinHours(store) ? t('Store open') : t('Opens at {time}', { time: clock(store.opensAt) })}</span>
        </button>
      </header>
      {!store.isActive && <section className="ops-waiting" aria-label={t('Approval status')}>
        <h2>{t('Waiting for approval')}</h2>
        <p>The {appName} team is checking your store. Add your menu now; customers see it once you are approved.</p>
        <ol className="ops-progress"><li className="ops-done">{t('Details sent')}</li><li className="ops-current" aria-current="step">{t('Admin review')}</li><li>{t('Taking orders')}</li></ol>
      </section>}
      {alert}
      {orders && <ul className="ops-stats" aria-label={t('Orders now')}>
        {GROUPS.filter(g => ['new', 'preparing', 'ready'].includes(g.key)).map(g => <li key={g.key} className={`ops-stat ${g.key}`}><b>{inGroup(g.key).length}</b><span>{t(g.title)}</span></li>)}
      </ul>}
      {tabs('ops-wide')}

      {tab === 'orders' && (orders === null ? <Skeleton /> : <>
        <div className="ops-filter" role="group" aria-label={t('Order stage')}>
          {GROUPS.map(g => <button key={g.key} aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>{t(g.title)}<span className={`ops-count${g.key === 'new' && inGroup('new').length ? ' ops-hot' : ''}`}>{inGroup(g.key).length}</span></button>)}
        </div>
        <div className="ops-board">{GROUPS.map(g => {
          const list = inGroup(g.key)
          return <section key={g.key} className={group === g.key ? 'ops-column ops-selected' : 'ops-column'} aria-label={t('{name} orders', { name: t(g.title) })}>
            <h2 className={`ops-stage ${g.key}`}>{t(g.title)}<span className="ops-count">{list.length}</span></h2>
            {list.length ? list.map(ticket) : <p className="ops-empty">{t(g.empty)}</p>}
          </section>
        })}</div>
        <LoadMore show={more.orders} className="ops-secondary" onClick={() => setOrderPages(orderPages + 1)} />
      </>)}

      {tab === 'menu' && (products === null ? <Skeleton /> : <div className="ops-menu">
        <details className="ops-card ops-add">
          <summary>{t('Opening hours: {from} to {to}', { from: clock(store.opensAt), to: clock(store.closesAt) })}</summary>
          <form className="ops-form" key={store.opensAt + store.closesAt} onSubmit={saveHours}>
            <div className="ops-pair">
              <label>{t('Opens')}<input name="opensAt" type="time" defaultValue={store.opensAt} required /></label>
              <label>{t('Closes')}<input name="closesAt" type="time" defaultValue={store.closesAt} required /></label>
            </div>
            <p className="ops-muted">{t('Your store opens and closes by itself at these times, India time. Use the switch above to close early.')}</p>
            <button className="ops-primary" type="submit" disabled={busy === 'hours'}>{t('Save hours')}</button>
          </form>
        </details>
        <details className="ops-card ops-add" open={!products.length || undefined}>
          <summary>{t('Add an item')}</summary>
          <form className="ops-form" onSubmit={addProduct}>
            <label>{t('Item name')}<input name="name" required /></label>
            <div className="ops-pair">
              <label>{t('Price (₹)')}<input name="price" type="number" inputMode="decimal" min="1" step="any" required /></label>
              <label>{t('Stock')}<input name="stock" type="number" inputMode="numeric" min="0" placeholder={t('Unlimited')} /></label>
            </div>
            <label>{t('Photo link (optional)')}<input name="photo" type="url" pattern="https://.*" placeholder={t('https://…')} /></label>
            <label className="ops-check"><input name="veg" type="checkbox" />{t('Vegetarian')}</label>
            <button className="ops-primary" type="submit" disabled={busy === 'add'}>{busy === 'add' ? t('Adding…') : t('Add item')}</button>
          </form>
        </details>
        <div className="ops-card">
          <h3>{t('Store photo')}</h3>
          <PhotoField src={store.coverImageUrl} name={store.name} busy={busy === 'cover'} onUpload={file => upload('cover', '/merchant/me', 'coverImageUrl', file)} onLink={link => savePhoto('cover', '/merchant/me', 'coverImageUrl', link)} />
        </div>
        {!products.length && <p className="ops-empty">{t('Your menu is empty. Add your first item above.')}</p>}
        <div className="ops-products">{products.map(p => <article className={`ops-card${p.isAvailable ? '' : ' ops-off'}`} key={p.id}>
          <Thumb className="ops-dish" src={p.imageUrl} name={p.name} />
          <header className="ops-row"><h3>{p.name}</h3><b>{money(p.price)}</b></header>
          <p className="ops-tags">
            {p.isVegetarian && <span className="ops-tag ops-good">{t('Veg')}</span>}
            {p.stockQuantity === 0 ? <span className="ops-tag ops-bad">{t('Out of stock')}</span> : <span className="ops-tag">{p.stockQuantity === null ? t('Unlimited stock') : t('{n} left', { n: p.stockQuantity })}</span>}
          </p>
          <button className="ops-switch" role="switch" aria-checked={p.isAvailable} aria-label={t('{name} available', { name: p.name })} disabled={busy === p.id} onClick={() => run(p.id, () => send('PATCH', `/merchant/me/products/${p.id}/toggle-availability`, { isAvailable: !p.isAvailable }))}>
            <span className="ops-knob" aria-hidden="true" /><span>{p.isAvailable ? t('Available') : t('Unavailable')}</span>
          </button>
          <details className="ops-edit">
            <summary>{t('Photo and stock')}</summary>
            <PhotoField src={p.imageUrl} name={p.name} busy={busy === p.id} onUpload={file => upload(p.id, `/merchant/me/products/${p.id}`, 'imageUrl', file)} onLink={link => savePhoto(p.id, `/merchant/me/products/${p.id}`, 'imageUrl', link)} />
            <div className="ops-more" aria-label={t('More photos of {name}', { name: p.name })}>
              {extraPhotos(p.moreImages).map((src, i) => <span key={src}>
                <Thumb className="ops-thumb" src={src} name={p.name} />
                <button type="button" className="ops-secondary" disabled={busy === p.id} aria-label={t('Remove extra photo {n} of {name}', { n: i + 1, name: p.name })} onClick={() => run(p.id, () => setPhotos(p, extraPhotos(p.moreImages).filter(x => x !== src)))}>{t('Remove')}</button>
              </span>)}
              {extraPhotos(p.moreImages).length < 4 && <label className="ops-secondary photo-pick">{t('Add another photo')}<input type="file" accept="image/*" disabled={busy === p.id} onChange={e => { addPhoto(p, e.target.files?.[0]); e.target.value = '' }} />
              </label>}
            </div>
            <form className="ops-stock" onSubmit={e => saveStock(e, p)}>
              <label>{t('Stock')}<input key={p.stockQuantity ?? 'none'} name="stock" type="number" inputMode="numeric" min="0" step="1" placeholder={t('Unlimited')} defaultValue={p.stockQuantity ?? ''} aria-label={t('Stock for {name}, empty for unlimited', { name: p.name })} /></label>
              <button className="ops-secondary" type="submit" disabled={busy === p.id}>{t('Save')}</button>
            </form>
          </details>
        </article>)}</div>
        <LoadMore show={more.menu} className="ops-secondary" onClick={() => setMenuPages(menuPages + 1)} />
      </div>)}
    </div>

    <div className="ops-dock">
      <div aria-live="assertive">{unseen > 0 && <button className="ops-alert" onClick={showNew}><span>{unseen === 1 ? t('New order waiting') : t('{n} new orders waiting', { n: unseen })}</span><b>{t('View')}</b></button>}</div>
      {tabs('ops-narrow-only')}
    </div>
  </main>
}

function Skeleton() {
  return <div className="ops-skeleton" role="status"><span className="ops-sr">Loading…</span><i /><i /><i /></div>
}
