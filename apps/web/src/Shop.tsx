// Customer pieces added by the redesign: home header art, cuisine tiles, dish drawer and profile.
import { useEffect, useRef, useState } from 'react'
import { t } from './i18n'
import './shop.css'
import { api, send, money, errorText } from './api'
import { FoodArt } from './art'
import { Photos } from './Photos'
import { Sheet, Skeleton, Icon } from './Customer'

/** One tile per cuisine that the listed stores actually offer. */
export function Cuisines({ names, value, onChange }: { names: string[]; value: string; onChange: (name: string) => void }) {
  if (names.length < 2) return null
  return <div className="cuisines" role="group" aria-label={t('Browse by type')}>
    {names.map(name => <button key={name} type="button" aria-pressed={value === name} onClick={() => onChange(value === name ? '' : name)}>
      <span><FoodArt name={name} /><img className="cuisine-photo" src={`/photos/cuisines/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webp`} alt="" loading="lazy" decoding="async" onError={e => e.currentTarget.remove()} /></span>{name}
    </button>)}
  </div>
}

export type Dish = { moreImages?: string | null; id: string; name: string; description?: string; imageUrl?: string; price: number; isVegetarian?: boolean; isSpicy?: boolean; prepTime?: number }

export function DishSheet({ dish, store, onClose, children }: { dish: Dish; store: string; onClose: () => void; children: React.ReactNode }) {
  return <Sheet className="drawer" eyebrow={store} title={dish.name} onClose={onClose}>
    <Photos item={dish} className="dish-photo" />
    <div className="tags">
      {dish.isVegetarian && <span className="veg">{t('Veg')}</span>}
      {dish.isSpicy && <span>{t('Spicy')}</span>}
      {!!dish.prepTime && <span>{t('{n} min', { n: dish.prepTime })}</span>}
    </div>
    {dish.description && <p>{dish.description}</p>}
    <div className="dish-buy"><b>{money(dish.price)}</b>{children}</div>
  </Sheet>
}

type Me = { firstName: string; lastName: string; email?: string; phone?: string }
type Saved = { id: string; street: string; city: string; postalCode: string }

export function Profile({ focusPassword, onBack, onOrders, onSignOut, onSaved }: { focusPassword?: boolean; onBack: () => void; onOrders: () => void; onSignOut: () => void; onSaved: (name: string) => void }) {
  const [me, setMe] = useState<Me | null>(null)
  const [addresses, setAddresses] = useState<Saved[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api<Me>('/auth/me').then(setMe).catch(e => setError(errorText(e)))
    api<Saved[]>('/addresses').then(setAddresses).catch(() => {})
  }, [])
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwDone, setPwDone] = useState(false)
  const pwBox = useRef<HTMLFormElement>(null)
  useEffect(() => { if (focusPassword && me) pwBox.current?.scrollIntoView({ block: 'center' }) }, [focusPassword, me])
  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setPwError(''); setPwDone(false)
    const form = event.currentTarget, data = new FormData(form)
    const currentPassword = String(data.get('currentPassword')), newPassword = String(data.get('newPassword'))
    if (newPassword !== String(data.get('again'))) { setPwError('The two new passwords are not the same'); return }
    setPwBusy(true)
    try { await send('POST', '/auth/change-password', { currentPassword, newPassword }); form.reset(); setPwDone(true) }
    catch (e) { setPwError(errorText(e)) } finally { setPwBusy(false) }
  }
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    const next = { firstName: String(form.get('firstName')).trim(), lastName: String(form.get('lastName')).trim() }
    try { await send('PATCH', '/auth/me', next); setMe({ ...me!, ...next }); onSaved(next.firstName) }
    catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  return <main className="page slim">
    <button className="back" onClick={onBack}><Icon name="back" />{t('Keep browsing')}</button>
    <h1>{t('Your profile')}</h1>
    {error && <div className="form-error" role="alert">{error}</div>}
    {!me ? !error && <Skeleton kind="row" count={4} /> : <>
      <div className="profile-head"><span aria-hidden="true">{(me.firstName || '?').trim().charAt(0).toUpperCase()}</span><div><b>{me.firstName} {me.lastName}</b><small>{[me.email, me.phone].filter(Boolean).join(' · ')}</small></div></div>
      <form className="panel checkout-form" onSubmit={save}>
        <label>{t('First name')}<input name="firstName" defaultValue={me.firstName} required maxLength={50} autoComplete="given-name" /></label>
        <label>{t('Last name')}<input name="lastName" defaultValue={me.lastName} required maxLength={50} autoComplete="family-name" /></label>
        <button className="primary" type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save name')}</button>
      </form>
      <form className="panel checkout-form" onSubmit={changePassword} ref={pwBox}>
        <h3>{t('Change password')}</h3>
        {pwError && <div className="form-error" role="alert">{pwError}</div>}
        {pwDone && <div className="notice" role="status">{t('Your password is changed.')}</div>}
        <label>{t('Current password')}<input name="currentPassword" type="password" required autoComplete="current-password" /></label>
        <label>{t('New password')}<input name="newPassword" type="password" required minLength={8} autoComplete="new-password" /></label>
        <label>{t('New password again')}<input name="again" type="password" required minLength={8} autoComplete="new-password" /></label>
        <button className="primary" type="submit" disabled={pwBusy}>{pwBusy ? t('Saving…') : t('Change password')}</button>
      </form>
      <section className="panel">
        <h3>{t('Saved addresses')}</h3>
        {addresses.length ? addresses.map(a => <div className="line" key={a.id}><span><Icon name="pin" /> {a.street}, {a.city} {a.postalCode}</span></div>)
          : <p className="muted">{t('You can add an address when you check out.')}</p>}
      </section>
    </>}
    <button className="secondary full" onClick={onOrders}>{t('My orders')}</button>
    <button className="text-button" onClick={onSignOut}>{t('Sign out')}</button>
    <a className="text-button" href="#delete-account">{t('Delete my account')}</a>
  </main>
}
