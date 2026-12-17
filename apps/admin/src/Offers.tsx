// Offer codes customers type at checkout.
import { useCallback, useState } from 'react'
import { api, send, money } from './api'
import { usePolling } from './hooks'

type Coupon = { id: string; code: string; percent: boolean; value: number; maxDiscount: number | null; minSubtotal: number; totalUses: number | null; expiresAt: string | null; isActive: boolean; used: number; given: number }

export default function Offers() {
  const [coupons, setCoupons] = useState<Coupon[]>()
  const [percent, setPercent] = useState(true)
  const load = useCallback(async () => setCoupons(await api('/admin/coupons')), [])
  const { error, act } = usePolling(load)

  const create = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const field = (key: string) => String(new FormData(form).get(key) || '').trim()
    const number = (key: string) => field(key) ? Number(field(key)) : undefined
    act(async () => {
      await send('POST', '/admin/coupons', {
        code: field('code'), percent, value: number('value'), maxDiscount: percent ? number('maxDiscount') : undefined,
        minSubtotal: number('minSubtotal') ?? 0, totalUses: number('totalUses'), expiresOn: field('expiresOn') || undefined,
      })
      form.reset()
    })
  }

  return <>
    {error && <p className="alert" role="alert">{error}</p>}
    <form className="card offer-form" onSubmit={create}>
      <label>Code<input name="code" required minLength={3} maxLength={20} pattern="[A-Za-z0-9]+" placeholder="WELCOME50" /></label>
      <label>Kind<select value={percent ? 'percent' : 'flat'} onChange={e => setPercent(e.target.value === 'percent')}><option value="percent">Percent off</option><option value="flat">Rupees off</option></select></label>
      <label>{percent ? 'Percent' : 'Rupees'}<input name="value" type="number" required min={1} max={percent ? 90 : 10000} /></label>
      {percent && <label>Most it can take off (₹)<input name="maxDiscount" type="number" min={1} /></label>}
      <label>Smallest order (₹)<input name="minSubtotal" type="number" min={0} /></label>
      <label>Total uses (blank: no limit)<input name="totalUses" type="number" min={1} /></label>
      <label>Last day (blank: no end)<input name="expiresOn" type="date" /></label>
      <button className="primary">Create code</button>
      <small>Each customer can use a code once. The discount comes out of your money, not the store's food sales.</small>
    </form>
    {!coupons ? !error && <p className="empty">Loading…</p> : coupons.length === 0 ? <p className="empty">No codes yet.</p> : coupons.map(c => <article key={c.id} className="card row">
      <div><b>{c.code}</b><small>{c.percent ? `${c.value}% off${c.maxDiscount ? ` up to ${money(c.maxDiscount)}` : ''}` : `${money(c.value)} off`}
        {c.minSubtotal > 0 && ` · orders from ${money(c.minSubtotal)}`}{c.expiresAt && ` · until ${new Date(c.expiresAt).toLocaleDateString('en-IN')}`}
        {` · used ${c.used}${c.totalUses ? ` of ${c.totalUses}` : ''} · ${money(c.given)} given`}</small></div>
      <button className={c.isActive ? '' : 'primary'} aria-label={`${c.isActive ? 'Stop' : 'Start'} ${c.code}`} onClick={() => act(() => send('PATCH', `/admin/coupons/${c.id}`, { isActive: !c.isActive }))}>{c.isActive ? 'Stop' : 'Start'}</button>
    </article>)}
  </>
}
