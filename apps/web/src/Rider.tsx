import { useCallback, useState } from 'react'
import { api, send, money, label } from './api'
import { usePolling } from './hooks'

type Job = {
  id: string; orderNumber: string; status: string; total: number
  items: { name: string; quantity: number }[]
  merchant: { name: string; address: string; phone: string }
  deliveryAddress: { street?: string; city: string; postalCode: string; latitude?: number; longitude?: number } | null
  customer?: { firstName: string; phone?: string }
}
const NEXT: Record<string, [string, string]> = { DRIVER_ASSIGNED: ['PICKED_UP', 'Picked up'], PICKED_UP: ['IN_TRANSIT', 'Start trip'], IN_TRANSIT: ['DELIVERED', 'Delivered, cash collected'] }

export default function Rider() {
  const [me, setMe] = useState<{ approved: boolean; isOnline: boolean }>()
  const [mine, setMine] = useState<Job[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const load = useCallback(async () => {
    setMe(await api('/rider/me'))
    const [active, open] = await Promise.all([api<Job[]>('/rider/orders'), api<Job[]>('/rider/jobs')])
    setMine(active); setJobs(open)
  }, [])
  const { error, act } = usePolling(load)
  if (!me) return <main className="page narrow">{error || 'Loading…'}</main>
  if (!me.approved) return <main className="page narrow"><p className="eyebrow">Rider</p><h2>Waiting for approval</h2><p>An admin will add your vehicle and licence details. This screen updates by itself.</p></main>

  return <main className="page narrow">
    <p className="eyebrow">Rider</p><h2>{me.isOnline ? 'You are online' : 'You are offline'}</h2>
    {error && <div className="form-error">{error}</div>}
    <div className="chips"><button className={me.isOnline ? 'chip' : 'chip on'} onClick={() => act(() => send('PATCH', '/rider/online', { isOnline: !me.isOnline }))}>{me.isOnline ? 'Go offline' : 'Go online'}</button></div>
    {mine.map(j => <article className="ticket" key={j.id}>
      <header><b>{j.merchant.name}</b><span className="status">{label(j.status)}</span></header>
      <p>Collect: {j.merchant.address} · <a href={`tel:${j.merchant.phone}`}>{j.merchant.phone}</a></p>
      <p>Drop: {j.customer?.firstName}, {j.deliveryAddress?.street}, {j.deliveryAddress?.city} {j.deliveryAddress?.postalCode}
        {j.customer?.phone && <> · <a href={`tel:${j.customer.phone}`}>{j.customer.phone}</a></>}
        {j.deliveryAddress?.latitude && <> · <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${j.deliveryAddress.latitude},${j.deliveryAddress.longitude}`}>Directions</a></>}</p>
      <div className="row"><span>Collect {money(j.total)} cash</span>{NEXT[j.status] && <button className="chip on" onClick={() => act(() => send('PATCH', `/orders/${j.id}/status`, { status: NEXT[j.status][0] }))}>{NEXT[j.status][1]}</button>}</div>
    </article>)}
    {me.isOnline && !mine.length && <><h2>Open jobs</h2>{!jobs.length && <p>No jobs right now.</p>}
      {jobs.map(j => <article className="ticket" key={j.id}>
        <header><b>{j.merchant.name}</b><span>{money(j.total)}</span></header>
        <p>{j.merchant.address} → {j.deliveryAddress?.city} {j.deliveryAddress?.postalCode}</p>
        <div className="row"><span>{j.items.length} items</span><button className="chip on" onClick={() => act(() => send('POST', `/rider/jobs/${j.id}/accept`))}>Accept</button></div>
      </article>)}</>}
  </main>
}
