// Offer codes customers type at checkout.
import { useCallback, useState } from 'react'
import { t, locale } from './i18n'
import { api, send, money } from './api'
import { usePolling } from './hooks'

type Coupon = { id: string; code: string; percent: boolean; value: number; maxDiscount: number | null; minSubtotal: number; totalUses: number | null; expiresAt: string | null; isActive: boolean; used: number; given: number }

// The saved banner photos (apps/web/public/photos/banners). The picture shows on the customer home banner.
const PHOTOS: [string, string][] = [['offer-fruit', 'Fruit stall'], ['offer-vegetables', 'Vegetable stall'], ['offer-thali', 'Thali plate'], ['offer-snacks', 'Snacks stall'], ['banner-coast', 'Coconut beach'], ['banner-fresh-fish', 'Fresh fish']]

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
        imageKey: field('imageKey') || undefined,
      })
      form.reset()
    })
  }

  return <>
    {error && <p className="alert" role="alert">{error}</p>}
    <form className="card offer-form" onSubmit={create}>
      <label>{t('Code')}<input name="code" required minLength={3} maxLength={20} pattern="[A-Za-z0-9]+" placeholder={t('WELCOME50')} /></label>
      <label>{t('Kind')}<select value={percent ? 'percent' : 'flat'} onChange={e => setPercent(e.target.value === 'percent')}><option value="percent">{t('Percent off')}</option><option value="flat">{t('Rupees off')}</option></select></label>
      <label>{percent ? t('Percent') : t('Rupees')}<input name="value" type="number" required min={1} max={percent ? 90 : 10000} /></label>
      {percent && <label>{t('Most it can take off (₹)')}<input name="maxDiscount" type="number" min={1} /></label>}
      <label>{t('Smallest order (₹)')}<input name="minSubtotal" type="number" min={0} /></label>
      <label>{t('Total uses (blank: no limit)')}<input name="totalUses" type="number" min={1} /></label>
      <label>{t('Last day (blank: no end)')}<input name="expiresOn" type="date" /></label>
      <label>{t('Picture on the home banner (optional)')}<select name="imageKey" defaultValue=""><option value="">{t('No picture')}</option>{PHOTOS.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}</select></label>
      <button className="primary">{t('Create code')}</button>
      <small>{t('A code with a picture is shown to customers on the home banner while it is on and not ended.')} {t('Each customer can use a code once. The discount comes out of your money, not the store\'s food sales.')}</small>
    </form>
    {!coupons ? !error && <p className="empty">{t('Loading…')}</p> : coupons.length === 0 ? <p className="empty">{t('No codes yet.')}</p> : coupons.map(c => <article key={c.id} className="card row">
      <div><b>{c.code}</b><small>{c.percent ? (c.maxDiscount ? t('{value}% off up to {max}', { value: c.value, max: money(c.maxDiscount) }) : t('{value}% off', { value: c.value })) : t('{value} off', { value: money(c.value) })}
        {c.minSubtotal > 0 && ` · ${t('orders from {amount}', { amount: money(c.minSubtotal) })}`}{c.expiresAt && ` · ${t('until {date}', { date: new Date(c.expiresAt).toLocaleDateString(locale()) })}`}
        {` · ${c.totalUses ? t('used {n} of {total}', { n: c.used, total: c.totalUses }) : t('used {n}', { n: c.used })} · ${t('{amount} given', { amount: money(c.given) })}`}</small></div>
      <button className={c.isActive ? '' : 'primary'} aria-label={`${c.isActive ? t('Stop') : t('Start')} ${c.code}`} onClick={() => act(() => send('PATCH', `/admin/coupons/${c.id}`, { isActive: !c.isActive }))}>{c.isActive ? t('Stop') : t('Start')}</button>
    </article>)}
  </>
}
