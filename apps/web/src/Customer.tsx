import { useCallback, useEffect, useState } from 'react'
import { api, send, money, label, errorText } from './api'
import { usePolling } from './hooks'

type Address = { id: string; street: string; city: string; postalCode: string }
type Order = { id: string; orderNumber: string; status: string; deliveryType: string; total: number; merchant: { name: string }; items: { id: string; name: string; quantity: number }[] }

export function Checkout({ onPlaced, subtotal }: { onPlaced: (order: { id: string; status: string; total: number }) => void; subtotal: number }) {
  const [type, setType] = useState('DELIVERY')
  const [addresses, setAddresses] = useState<Address[]>([])
  const [addressId, setAddressId] = useState('')
  const [adding, setAdding] = useState(false)
  const [spot, setSpot] = useState<{ latitude: number; longitude: number } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<Address[]>('/addresses').then(list => { setAddresses(list); setAddressId(list[0]?.id || ''); setAdding(!list.length) }).catch(e => setError(errorText(e)))
  }, [])

  const locate = () => navigator.geolocation.getCurrentPosition(
    p => { setSpot({ latitude: p.coords.latitude, longitude: p.coords.longitude }); setError('') },
    () => setError('Allow location access so we can check you are within delivery range'))

  const saveAddress = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!spot) return setError('Tap "Use my current location" first')
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const saved = await send<Address>('POST', '/addresses', { ...form, ...spot })
      setAddresses([saved, ...addresses]); setAddressId(saved.id); setAdding(false); setError('')
    } catch (e) { setError(errorText(e)) }
  }

  const place = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true)
    const notes = new FormData(event.currentTarget).get('notes') || undefined
    try {
      onPlaced(await send('POST', '/orders', { deliveryType: type, deliveryAddressId: type === 'DELIVERY' ? addressId : undefined, paymentMethod: 'CASH', notes }))
    } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }

  return <section>
    <p className="eyebrow">Almost there</p><h1>Place your order</h1>
    {error && <div className="form-error">{error}</div>}
    <div className="chips">
      <button type="button" className={type === 'DELIVERY' ? 'chip on' : 'chip'} onClick={() => setType('DELIVERY')}>Deliver to me</button>
      <button type="button" className={type === 'PICKUP' ? 'chip on' : 'chip'} onClick={() => setType('PICKUP')}>I’ll pick it up</button>
    </div>
    {type === 'DELIVERY' && !adding && <div className="checkout-form">
      <label>Deliver to<select value={addressId} onChange={e => setAddressId(e.target.value)}>{addresses.map(a => <option key={a.id} value={a.id}>{a.street}, {a.city} {a.postalCode}</option>)}</select></label>
      <button type="button" className="switch-auth" onClick={() => setAdding(true)}>Add another address</button>
    </div>}
    {type === 'DELIVERY' && adding && <form className="checkout-form" onSubmit={saveAddress}>
      <label>Street and house number<input name="street" required minLength={3} /></label>
      <label>Town or city<input name="city" required defaultValue="Bapatla" /></label>
      <label>State<input name="state" required defaultValue="Andhra Pradesh" /></label>
      <label>PIN code<input name="postalCode" required pattern="\d{6}" inputMode="numeric" /></label>
      <button type="button" className="chip" onClick={locate}>{spot ? '✓ Location captured' : 'Use my current location'}</button>
      <button className="primary full" type="submit">Save address</button>
    </form>}
    <form className="checkout-form" onSubmit={place}>
      <label>Order notes<textarea name="notes" placeholder="Anything the store should know?" /></label>
      <p className="field-hint">Pay by cash. Delivery fee, 5% platform fee and 5% tax are added to the {money(subtotal)} subtotal.</p>
      <button className="primary full" type="submit" disabled={busy || (type === 'DELIVERY' && (!addressId || adding))}>Place order</button>
    </form>
  </section>
}

export function MyOrders({ onBack }: { onBack: () => void }) {
  const [orders, setOrders] = useState<Order[]>([])
  const load = useCallback(async () => setOrders((await api<{ data: Order[] }>('/orders?limit=50')).data), [])
  const { error, act } = usePolling(load)
  return <main className="page narrow">
    <button className="back" onClick={onBack}>← Keep browsing</button><h2>Your orders</h2>
    {error && <div className="form-error">{error}</div>}
    {!orders.length && <p>No orders yet.</p>}
    {orders.map(o => <article className="ticket" key={o.id}>
      <header><b>{o.merchant.name}</b><span className="status">{label(o.status)}</span></header>
      <p>{o.items.map(i => `${i.quantity} × ${i.name}`).join(', ')}</p>
      <div className="row"><span>{money(o.total)} · {label(o.deliveryType)} · #{o.orderNumber.slice(-6)}</span>
        {['PENDING', 'CONFIRMED'].includes(o.status) && <button className="chip" onClick={() => act(() => send('POST', `/orders/${o.id}/cancel`, { reason: 'Cancelled by customer' }))}>Cancel</button>}</div>
    </article>)}
  </main>
}
