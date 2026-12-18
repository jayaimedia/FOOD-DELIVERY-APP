// What is moving right now: active orders, their stores, drop points and riders.
import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { t, locale } from './i18n'
import { api, money, label } from './api'
import { usePolling } from './hooks'
import type { Target } from './Detail'
import type { Pin } from './LiveMap'

const LiveMap = lazy(() => import('./LiveMap'))

type Rider = { id: string; name: string; phone: string | null; vehicle: string; latitude: number | null; longitude: number | null; updatedAt: string | null }
type LiveOrder = {
  id: string; orderNumber: string; status: string; deliveryType: string; total: number; scheduledFor: string | null; createdAt: string; customer: string
  store: { id: string; name: string; latitude: number; longitude: number }
  drop: { latitude: number; longitude: number } | null
  rider: Rider | null
}
type Feed = { at: string; orders: LiveOrder[]; riders: (Rider & { busy: boolean })[] }

const ago = (iso: string | null, now: number) => {
  if (!iso) return 'no location yet'
  const s = Math.max(0, Math.round((now - +new Date(iso)) / 1000))
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`
}
const stale = (iso: string | null, now: number) => !iso || now - +new Date(iso) > 120000

export default function Live({ onOpen }: { onOpen: (target: Target) => void }) {
  const [feed, setFeed] = useState<Feed | null>(null)
  const [pick, setPick] = useState('')
  const load = useCallback(async () => setFeed(await api<Feed>('/admin/live')), [])
  const { error } = usePolling(load)
  const now = feed ? +new Date(feed.at) : 0

  const pins = useMemo<Pin[]>(() => {
    if (!feed) return []
    const out = new Map<string, Pin>()
    for (const o of feed.orders) {
      out.set(`store-${o.store.id}`, { key: `store-${o.store.id}`, kind: 'store', label: t('Store'), title: o.store.name, latitude: o.store.latitude, longitude: o.store.longitude })
      if (o.drop) out.set(`drop-${o.id}`, { key: `drop-${o.id}`, kind: 'drop', label: `#${o.orderNumber.slice(-4)}`, title: t('Drop point, order {n}', { n: o.orderNumber.slice(-6) }), latitude: o.drop.latitude, longitude: o.drop.longitude, onPick: () => setPick(o.id) })
    }
    for (const r of feed.riders) if (r.latitude != null && r.longitude != null)
      out.set(`rider-${r.id}`, { key: `rider-${r.id}`, kind: r.busy ? 'rider' : 'idle', label: r.name.split(' ')[0].slice(0, 6), title: `${r.name}${r.busy ? ` (${t('on an order')})` : ` (${t('free')})`}`, latitude: r.latitude, longitude: r.longitude })
    return [...out.values()]
  }, [feed])

  const focus = pick ? (feed?.orders.find(o => o.id === pick)?.drop ? `drop-${pick}` : '') : ''
  const shared = feed?.riders.filter(r => r.latitude != null).length ?? 0

  return <section className="live">
    {error && <p className="alert" role="alert">{error}</p>}
    {!feed && !error && <p className="empty">{t('Loading…')}</p>}
    {feed && <>
      <p className="live-summary" role="status">
        <b>{feed.orders.length}</b> {feed.orders.length === 1 ? t('active order') : t('active orders')} · <b>{feed.riders.length}</b> {feed.riders.length === 1 ? t('rider online') : t('riders online')} ({t('{n} sharing location', { n: shared })}) · {t('updates every 10 seconds')}
      </p>
      <Suspense fallback={<p className="empty">{t('Loading the map…')}</p>}><LiveMap pins={pins} focus={focus} /></Suspense>
      <p className="live-key" aria-hidden="true"><i className="pin pin-store">{t('Store')}</i> {t('store')} <i className="pin pin-drop">#</i> {t('drop point')} <i className="pin pin-rider">{t('Rider')}</i> {t('on an order')} <i className="pin pin-idle">{t('Rider')}</i> {t('free')}</p>
      <h3>{t('Active orders')}</h3>
      {feed.orders.length === 0 ? <p className="empty">{t('Nothing is moving right now.')}</p> : feed.orders.map(o => <article key={o.id} className={`card live-order${pick === o.id ? ' picked' : ''}`}>
        <div>
          <button type="button" className="open" onClick={() => onOpen({ kind: 'order', id: o.id })}>#{o.orderNumber.slice(-6)} · {o.store.name}</button>
          <small>{o.customer} · {money(o.total)} · {o.deliveryType === 'PICKUP' ? t('Customer collects') : t('Delivery')}{o.scheduledFor ? ` · ${t('for')} ${new Date(o.scheduledFor).toLocaleString(locale(), { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}</small>
          <small>{o.rider
            ? <>{t('Rider')} {o.rider.name}{o.rider.phone ? ` · ${o.rider.phone}` : ''}{o.rider.vehicle ? ` · ${o.rider.vehicle}` : ''} · <span className={stale(o.rider.updatedAt, now) ? 'late' : ''}>{o.rider.latitude != null ? `${t('location')} ${ago(o.rider.updatedAt, now)}` : t('no location yet')}</span></>
            : o.deliveryType === 'DELIVERY' ? t('No rider yet') : t('No rider needed')}</small>
        </div>
        <div className="live-actions">
          <span className={`chip ${o.status.toLowerCase()}`}>{label(o.status)}</span>
          {o.drop && <button type="button" onClick={() => setPick(o.id)}>{t('Show on map')}</button>}
        </div>
      </article>)}
    </>}
  </section>
}
