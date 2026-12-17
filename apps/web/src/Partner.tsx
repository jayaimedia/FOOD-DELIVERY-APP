import { useCallback, useRef, useState } from 'react'
import { api, send, money, label } from './api'
import { usePolling } from './hooks'

type Store = { id: string; name: string; isOpen: boolean; isActive: boolean }
type Order = { id: string; orderNumber: string; status: string; deliveryType: string; total: number; notes?: string; customer: { firstName: string }; items: { id: string; name: string; quantity: number }[] }
type Product = { id: string; name: string; price: number; isAvailable: boolean; stockQuantity: number | null }

const NEXT: Record<string, [string, string]> = { PENDING: ['CONFIRMED', 'Accept'], CONFIRMED: ['PREPARING', 'Start preparing'], PREPARING: ['READY_FOR_PICKUP', 'Mark ready'] }

function beep() {
  try { const audio = new AudioContext(), tone = audio.createOscillator(); tone.connect(audio.destination); tone.start(); tone.stop(audio.currentTime + 0.4) } catch { /* sound blocked by the browser */ }
}

export default function Partner() {
  const [store, setStore] = useState<Store | null | undefined>(undefined)
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [tab, setTab] = useState<'orders' | 'menu'>('orders')
  const seen = useRef<Set<string> | null>(null)

  const load = useCallback(async () => {
    let mine: Store
    try { mine = await api<Store>('/merchant/me') }
    catch (e) { if (e instanceof Error && e.message === 'Merchant profile not found') return setStore(null); throw e }
    setStore(mine)
    const [list, menu] = await Promise.all([api<{ data: Order[] }>('/orders?limit=50'), api<{ data: Product[] }>('/merchant/me/products?limit=50')])
    const pending = list.data.filter(o => o.status === 'PENDING').map(o => o.id)
    if (seen.current && pending.some(id => !seen.current!.has(id))) beep()
    seen.current = new Set(pending)
    setOrders(list.data); setProducts(menu.data)
  }, [])
  const { error, act } = usePolling(load)
  const move = (order: Order, status: string) => act(() => send('PATCH', `/orders/${order.id}/status`, { status }))

  const createStore = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    act(() => send('POST', '/merchant', {
      name: f.name, phone: f.phone, email: f.email, address: f.address, opensAt: f.opensAt, closesAt: f.closesAt,
      latitude: Number(f.latitude), longitude: Number(f.longitude), deliveryFee: Number(f.deliveryFee),
      cuisineTypes: [f.kind, ...f.cuisines.split(',').map(c => c.trim()).filter(Boolean)],
    }))
  }
  const addProduct = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget, f = Object.fromEntries(new FormData(form)) as Record<string, string>
    act(async () => {
      await send('POST', '/merchant/me/products', { name: f.name, price: Number(f.price), isVegetarian: f.veg === 'on', stockQuantity: f.stock ? Number(f.stock) : undefined })
      form.reset()
    })
  }
  const locate = (event: React.MouseEvent<HTMLButtonElement>) => {
    const form = event.currentTarget.form!
    navigator.geolocation.getCurrentPosition(p => {
      (form.elements.namedItem('latitude') as HTMLInputElement).value = String(p.coords.latitude);
      (form.elements.namedItem('longitude') as HTMLInputElement).value = String(p.coords.longitude)
    })
  }

  if (store === undefined) return <main className="page narrow">{error || 'Loading…'}</main>
  if (store === null) return <main className="page narrow"><p className="eyebrow">Partner</p><h2>Set up your store</h2>
    {error && <div className="form-error">{error}</div>}
    <form className="checkout-form" onSubmit={createStore}>
      <label>Store name<input name="name" required /></label>
      <label>Store type<select name="kind"><option>Food</option><option>Grocery</option></select></label>
      <label>Cuisines or departments, comma separated<input name="cuisines" /></label>
      <label>Phone<input name="phone" required pattern="\+?[1-9]\d{1,14}" /></label>
      <label>Store email<input name="email" type="email" required /></label>
      <label>Address<input name="address" required /></label>
      <label>Latitude<input name="latitude" type="number" step="any" required /></label>
      <label>Longitude<input name="longitude" type="number" step="any" required /></label>
      <button type="button" className="chip" onClick={locate}>Use my current location</button>
      <label>Delivery fee (₹)<input name="deliveryFee" type="number" min="0" defaultValue="30" required /></label>
      <label>Opens<input name="opensAt" type="time" defaultValue="09:00" required /></label>
      <label>Closes<input name="closesAt" type="time" defaultValue="22:00" required /></label>
      <button className="primary full" type="submit">Submit for approval</button>
    </form></main>

  return <main className="page narrow">
    <p className="eyebrow">Partner</p><h2>{store.name}</h2>
    {!store.isActive && <div className="notice">Waiting for admin approval. You can add your menu now; customers see it after approval.</div>}
    {error && <div className="form-error">{error}</div>}
    <div className="chips">
      <button className={tab === 'orders' ? 'chip on' : 'chip'} onClick={() => setTab('orders')}>Orders</button>
      <button className={tab === 'menu' ? 'chip on' : 'chip'} onClick={() => setTab('menu')}>Menu</button>
      <button className="chip" onClick={() => act(() => send('PATCH', '/merchant/me/toggle-status'))}>{store.isOpen ? 'Open · tap to close' : 'Closed · tap to open'}</button>
    </div>
    {tab === 'orders' && <>{!orders.length && <p>No orders yet.</p>}{orders.map(o => <article className="ticket" key={o.id}>
      <header><b>#{o.orderNumber.slice(-6)} · {o.customer.firstName}</b><span className="status">{label(o.status)}</span></header>
      <p>{o.items.map(i => `${i.quantity} × ${i.name}`).join(', ')}</p>{o.notes && <p><i>{o.notes}</i></p>}
      <div className="row"><span>{money(o.total)} · {label(o.deliveryType)}</span><span>
        {o.status === 'PENDING' && <button className="chip" onClick={() => move(o, 'CANCELLED')}>Reject</button>}
        {NEXT[o.status] && <button className="chip on" onClick={() => move(o, NEXT[o.status][0])}>{NEXT[o.status][1]}</button>}
        {o.status === 'READY_FOR_PICKUP' && o.deliveryType === 'PICKUP' && <button className="chip on" onClick={() => move(o, 'DELIVERED')}>Handed over</button>}
      </span></div>
    </article>)}</>}
    {tab === 'menu' && <>
      <form className="checkout-form" onSubmit={addProduct}>
        <label>Item name<input name="name" required /></label>
        <label>Price (₹)<input name="price" type="number" min="1" step="any" required /></label>
        <label>Stock (leave empty if unlimited)<input name="stock" type="number" min="0" /></label>
        <label className="inline"><input name="veg" type="checkbox" /> Vegetarian</label>
        <button className="primary full" type="submit">Add item</button>
      </form>
      {products.map(p => <article className="ticket" key={p.id}><div className="row">
        <span><b>{p.name}</b> · {money(p.price)}{p.stockQuantity !== null && ` · ${p.stockQuantity} left`}</span>
        <button className={p.isAvailable ? 'chip on' : 'chip'} onClick={() => act(() => send('PATCH', `/merchant/me/products/${p.id}/toggle-availability`, { isAvailable: !p.isAvailable }))}>{p.isAvailable ? 'Available' : 'Unavailable'}</button>
      </div></article>)}
    </>}
  </main>
}
