// Everything about one user, store or order.
import { useCallback, useState } from 'react'
import { t } from './i18n'
import { api, money, label } from './api'
import { usePolling } from './hooks'

export type Target = { kind: 'user' | 'store' | 'order'; id: string }
type Line = { id: string; orderNumber: string; status: string; total: number; createdAt: string; merchant: { name: string }; customer: { firstName: string } }

const when = (at?: string | null) => at ? new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const name = (p?: { firstName: string; lastName: string } | null) => p ? `${p.firstName} ${p.lastName}` : '—'
const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="card facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl>

export default function Detail({ target, onBack, onOpen }: { target: Target; onBack: () => void; onOpen: (next: Target) => void }) {
  const { kind, id } = target
  const path = kind === 'order' ? `/orders/${id}` : kind === 'store' ? `/admin/merchants/${id}` : `/admin/users/${id}`
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [loaded, setLoaded] = useState<{ path: string; data: any }>()
  const load = useCallback(async () => setLoaded({ path, data: await api(path) }), [path])
  const { error } = usePolling(load)
  const d = loaded?.path === path ? loaded.data : undefined

  const orders = (list: Line[], count: number) => <section>
    <h3>Orders ({count}){count > list.length ? `, latest ${list.length}` : ''}</h3>
    {list.length === 0 ? <p className="empty">{t('No orders yet.')}</p> : list.map(o => <article key={o.id} className="card row">
      <div><button type="button" className="open" onClick={() => onOpen({ kind: 'order', id: o.id })}>#{o.orderNumber.slice(-6)} · {o.merchant.name}</button><small>{o.customer.firstName} · {money(o.total)} · {when(o.createdAt)}</small></div>
      <span className={`chip ${o.status.toLowerCase()}`}>{label(o.status)}</span>
    </article>)}
  </section>

  return <div className="detail">
    <button type="button" onClick={onBack}>{t('← Back to the list')}</button>
    {error && <p className="alert" role="alert">{error}</p>}
    {!d && !error && <p className="empty">{t('Loading…')}</p>}
    {d && kind === 'user' && <>
      <h3>{name(d)}</h3>
      <Facts rows={[['Email', d.email], ['Phone', d.phone], ['Role', label(d.role)], ['Status', label(d.status)], ['Joined', when(d.createdAt)],
        ['Vehicle', d.driverProfile && `${d.driverProfile.vehicleType} ${d.driverProfile.vehicleNumber}`],
        ['Store', d.merchant && <button type="button" className="open" onClick={() => onOpen({ kind: 'store', id: d.merchant.id })}>{d.merchant.name}</button>],
        ['Addresses', d.addresses.map((a: { id: string; street: string; city: string; postalCode: string }) => <span key={a.id}>{a.street}, {a.city} {a.postalCode}</span>)]]} />
      {orders(d.orders, d.orderCount)}
    </>}
    {d && kind === 'store' && <>
      <h3>{d.name}</h3>
      <Facts rows={[['Owner', <button type="button" className="open" onClick={() => onOpen({ kind: 'user', id: d.user.id })}>{name(d.user)}</button>], ['Phone', d.phone], ['Email', d.email], ['Address', d.address],
        ['Status', d.isActive ? (d.isOpen ? t('Live, open') : t('Live, closed')) : t('Not approved or suspended')], ['Hours', `${d.opensAt ?? '—'} to ${d.closesAt ?? '—'}`],
        ['Delivery fee', money(d.deliveryFee)], ['Minimum order', money(d.minOrderAmount)], ['Commission', `${Math.round(d.commissionRate * 100)}%`],
        ['Rating', d.reviewCount ? `${d.rating.toFixed(1)} (${d.reviewCount})` : t('New')], ['Delivered food sales', money(d.foodSales)]]} />
      <h3>{t('Items ({n})', { n: d.products.length })}</h3>
      {d.products.length === 0 ? <p className="empty">{t('No items yet.')}</p> : <Facts rows={d.products.map((p: { name: string; price: number; isAvailable: boolean }) => [p.name, `${money(p.price)}${p.isAvailable ? '' : ` · ${t('not available')}`}`])} />}
      {orders(d.orders, d.orderCount)}
    </>}
    {d && kind === 'order' && <>
      <h3>{t('Order #{n}', { n: d.orderNumber.slice(-6) })}</h3>
      <Facts rows={[['Status', label(d.status)], ['Placed', when(d.createdAt)], ['Type', d.deliveryType === 'PICKUP' ? t('Customer collects') : t('Delivery')],
        ['Customer', <button type="button" className="open" onClick={() => onOpen({ kind: 'user', id: d.customer.id })}>{name(d.customer)}</button>], ['Phone', d.customer.phone],
        ['Store', <button type="button" className="open" onClick={() => onOpen({ kind: 'store', id: d.merchant.id })}>{d.merchant.name}</button>],
        ['Scheduled for', d.scheduledFor && when(d.scheduledFor)],
        ['Rider', d.driver && name(d.driver)], ['Rider phone', d.driver?.phone], ['Rider vehicle', d.driver?.driverProfile && `${d.driver.driverProfile.vehicleType} ${d.driver.driverProfile.vehicleNumber}`],
        ['Rider location', d.driverLocationUpdates?.[0] && <a href={`https://www.openstreetmap.org/?mlat=${d.driverLocationUpdates[0].latitude}&mlon=${d.driverLocationUpdates[0].longitude}#map=17/${d.driverLocationUpdates[0].latitude}/${d.driverLocationUpdates[0].longitude}`} target="_blank" rel="noreferrer">Open on map · updated {when(d.driverLocationUpdates[0].createdAt)}</a>], ['Address', d.deliveryAddress && `${d.deliveryAddress.street}, ${d.deliveryAddress.city}`], ['Note', d.notes], ['Cancel reason', d.cancellationReason]]} />
      <h3>{t('Items')}</h3>
      <Facts rows={[...d.items.map((i: { id: string; name: string; quantity: number; price: number }) => [`${i.quantity} × ${i.name}`, money(i.price * i.quantity)]),
        ['Delivery fee', money(d.deliveryFee)], ['Platform fee', money(d.platformFee)], ['Tax', money(d.tax)], ...(d.discount ? [['Discount', `− ${money(d.discount)}`]] : []), ['Total', money(d.total)], ['Payment', `${label(d.paymentMethod ?? '')}, ${label(d.paymentStatus)}`]] as [string, React.ReactNode][]} />
      <h3>{t('History')}</h3>
      <Facts rows={d.statusHistory.map((h: { status: string; createdAt: string }) => [label(h.status), when(h.createdAt)])} />
    </>}
  </div>
}
