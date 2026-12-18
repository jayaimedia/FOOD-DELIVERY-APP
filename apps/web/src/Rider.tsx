import { useEffect, useCallback, useState } from 'react'
import './portals.css'
import { api, send, money, nativePlugins } from './api'
import { usePolling } from './hooks'
import { useBrand } from './theme'
import { useShareLocation } from './useShareLocation'
import UpiPay from './UpiPay'

type Job = {
  id: string; orderNumber: string; status: string; total: number; paymentMethod?: string
  items: { name: string; quantity: number }[]
  merchant: { name: string; address: string; phone: string }
  deliveryAddress: { street?: string; city: string; postalCode: string; latitude?: number; longitude?: number } | null
  customer?: { firstName: string; phone?: string }
}
const NEXT: Record<string, [string, string]> = { DRIVER_ASSIGNED: ['PICKED_UP', 'Picked up'], PICKED_UP: ['IN_TRANSIT', 'Start trip'], IN_TRANSIT: ['DELIVERED', 'Delivered, cash collected'] }
const how = (j: { paymentMethod?: string }) => j.paymentMethod === 'UPI' ? 'UPI' : 'cash'
const ORDER = ['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT']
/** Where the rider is, to show nearby jobs; nothing if they do not allow it or it takes too long. */
const here = () => new Promise<{ latitude?: number; longitude?: number }>(done => {
  if (!navigator.geolocation) return done({})
  navigator.geolocation.getCurrentPosition(p => done({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => done({}), { timeout: 8000, maximumAge: 60_000 })
})

const directions = (destination: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`

function Contact({ phone, who, destination }: { phone?: string; who: string; destination?: string }) {
  return <div className="ops-actions">
    {phone && <a className="ops-secondary" href={`tel:${phone}`} aria-label={`Call ${who}, ${phone}`}>Call {who}</a>}
    {destination && <a className="ops-secondary" target="_blank" rel="noreferrer" href={directions(destination)} aria-label={`Directions to ${who}, opens in maps`}>Directions</a>}
  </div>
}

export default function Rider() {
  const { appName } = useBrand()
  const [me, setMe] = useState<{ approved: boolean; isOnline: boolean }>()
  const [mine, setMine] = useState<Job[] | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [busy, setBusy] = useState('')
  const [upiOn, setUpiOn] = useState(false)
  useEffect(() => { api<{ upi: boolean }>('/payment/options').then(o => setUpiOn(o.upi)).catch(() => {}) }, [])
  const load = useCallback(async () => {
    setMe(await api('/rider/me'))
    const [active, open] = await Promise.all([api<Job[]>('/rider/orders'), api<Job[]>('/rider/jobs')])
    setMine(active); setJobs(open)
  }, [])
  const { error, act } = usePolling(load)
  /** One action at a time, so a double tap cannot send it twice. */
  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key)
    await act(action)
    setBusy('')
  }

  const onTrip = mine?.find(j => j.status === 'DRIVER_ASSIGNED' || j.status === 'PICKED_UP' || j.status === 'IN_TRANSIT')
  const locationProblem = useShareLocation(onTrip?.id ?? null)

  const alert = error && <p className="ops-error" role="alert">{error}</p>

  if (!me) return <main className="ops"><div className="ops-wrap ops-narrow">
    {error
      ? <section className="ops-state"><h2>Could not load your rider screen</h2>{alert}<button className="ops-primary" disabled={busy === 'retry'} onClick={() => run('retry', async () => {})}>Try again</button></section>
      : <div className="ops-skeleton" role="status"><span className="ops-sr">Loading…</span><i /><i /><i /></div>}
  </div></main>

  if (!me.approved) return <main className="ops"><div className="ops-wrap ops-narrow">
    <header className="ops-head"><div><p className="ops-kicker">Rider</p><h1>Almost there</h1></div></header>
    <section className="ops-waiting">
      <h2>Waiting for approval</h2>
      <p>The {appName} team will add your vehicle and licence details. This screen updates by itself.</p>
      <ol className="ops-progress"><li className="ops-done">Account created</li><li className="ops-current" aria-current="step">Admin review</li><li>Go online</li></ol>
    </section>
    {alert}
  </div></main>

  const job = mine?.[0]
  const next = job && NEXT[job.status]

  const timeline = (j: Job) => {
    const at = ORDER.indexOf(j.status)
    const state = (step: number) => step < at ? 'ops-done' : step === at ? 'ops-current' : ''
    const drop = j.deliveryAddress
    const address = drop ? [drop.street, drop.city, drop.postalCode].filter(Boolean).join(', ') : ''
    const customer = j.customer?.firstName ?? 'customer'
    return <article className="ops-card" key={j.id} aria-label={`Delivery ${j.orderNumber.slice(-6)}`}>
      <header className="ops-row"><h2>#{j.orderNumber.slice(-6)}</h2><p className="ops-cash">Collect <b>{money(j.total)}</b> {how(j)}</p></header>
      <ul className="ops-items">{j.items.map((i, n) => <li key={n}><b>{i.quantity} ×</b> {i.name}</li>)}</ul>
      <ol className="ops-timeline">
        <li className={state(0)} aria-current={at === 0 ? 'step' : undefined}>
          <h3>Pick up at {j.merchant.name}</h3><p>{j.merchant.address}</p>
          {at === 0 && <Contact phone={j.merchant.phone} who="store" destination={j.merchant.address} />}
        </li>
        <li className={state(1)} aria-current={at === 1 ? 'step' : undefined}>
          <h3>Start the trip</h3><p>{at === 1 ? 'Check the items, then start.' : 'Leave the store with the order.'}</p>
        </li>
        <li className={state(2)} aria-current={at === 2 ? 'step' : undefined}>
          <h3>Deliver to {customer}</h3><p>{address}</p>
          <Contact phone={j.customer?.phone} who="customer" destination={drop?.latitude ? `${drop.latitude},${drop.longitude}` : address} />
        </li>
      </ol>
      {upiOn && at === 2 && <UpiPay orderId={j.id} />}
    </article>
  }

  return <main className="ops">
    <div className="ops-wrap ops-narrow">
      <header className="ops-head">
        <div><p className="ops-kicker">Rider</p><h1>{me.isOnline ? 'You are online' : mine?.length ? 'Delivery in progress' : 'You are offline'}</h1></div>
        <button className="ops-switch" role="switch" aria-checked={me.isOnline} disabled={busy === 'online'} onClick={() => run('online', async () => send('PATCH', '/rider/online', { isOnline: !me.isOnline, ...(!me.isOnline && await here()) }))}>
          <span className="ops-knob" aria-hidden="true" /><span>{me.isOnline ? 'Online' : 'Offline'}</span>
        </button>
      </header>
      {alert}
      {onTrip && (locationProblem
        ? <p className="ops-error" role="alert">{locationProblem}</p>
        : <p className="ops-muted" role="status">{nativePlugins() ? 'Sharing your location with the customer until you deliver, even with the screen off.' : 'Sharing your location with the customer. Keep this screen open.'}</p>)}
      {mine === null ? <div className="ops-skeleton" role="status"><span className="ops-sr">Loading…</span><i /><i /></div> : <>
        {mine.map(timeline)}
        {!mine.length && !me.isOnline && <section className="ops-state"><h2>Go online to get jobs</h2><p>Switch on at the top when you are ready to deliver.</p></section>}
        {!mine.length && me.isOnline && <section aria-label="Open jobs">
          <h2>Open jobs<span className="ops-count">{jobs.length}</span></h2>
          {!jobs.length && <p className="ops-empty">No jobs right now. New ones appear here by themselves.</p>}
          {jobs.map(j => <article className="ops-card ops-ticket" key={j.id}>
            <header className="ops-row"><h3>{j.merchant.name}</h3><b className="ops-total">{money(j.total)}</b></header>
            <dl className="ops-route">
              <div><dt>Pick up</dt><dd>{j.merchant.address}</dd></div>
              <div><dt>Drop area</dt><dd>{[j.deliveryAddress?.city, j.deliveryAddress?.postalCode].filter(Boolean).join(' ')}</dd></div>
            </dl>
            <p className="ops-muted">{j.items.length} {j.items.length === 1 ? 'item' : 'items'} · {how(j)} to collect</p>
            <button className="ops-primary" disabled={!!busy} onClick={() => run(j.id, () => send('POST', `/rider/jobs/${j.id}/accept`))}>{busy === j.id ? 'Accepting…' : 'Accept job'}</button>
          </article>)}
        </section>}
      </>}
    </div>
    {job && next && <div className="ops-dock"><div className="ops-action">
      {next[0] === 'DELIVERED' && upiOn ? <div className="pay-buttons">
        {(['CASH', 'UPI'] as const).map(paidBy => <button key={paidBy} className={(job.paymentMethod === 'UPI') === (paidBy === 'UPI') ? 'ops-primary' : 'ops-secondary'} disabled={busy === job.id}
          onClick={() => run(job.id, () => send('PATCH', `/orders/${job.id}/status`, { status: 'DELIVERED', paidBy }))}>Delivered, paid {paidBy === 'UPI' ? 'by UPI' : 'in cash'}</button>)}
      </div> : <button className="ops-primary" disabled={busy === job.id} onClick={() => run(job.id, () => send('PATCH', `/orders/${job.id}/status`, { status: next[0], ...(next[0] === 'DELIVERED' && { paidBy: 'CASH' }) }))}>{busy === job.id ? 'Saving…' : next[1]}</button>}
    </div></div>}
  </main>
}
