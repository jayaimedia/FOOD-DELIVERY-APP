// Customer pieces added by the redesign: home header art, cuisine tiles, dish drawer and profile.
import { useEffect, useState } from 'react'
import './shop.css'
import { api, send, money, errorText } from './api'
import { FoodArt } from './art'
import { Photos } from './Photos'
import { Sheet, Skeleton, Icon } from './Customer'

/** One tile per cuisine that the listed stores actually offer. */
export function Cuisines({ names, value, onChange }: { names: string[]; value: string; onChange: (name: string) => void }) {
  if (names.length < 2) return null
  return <div className="cuisines" role="group" aria-label="Browse by type">
    {names.map(name => <button key={name} type="button" aria-pressed={value === name} onClick={() => onChange(value === name ? '' : name)}>
      <span><FoodArt name={name} /></span>{name}
    </button>)}
  </div>
}

export type Dish = { moreImages?: string | null; id: string; name: string; description?: string; imageUrl?: string; price: number; isVegetarian?: boolean; isSpicy?: boolean; prepTime?: number }

export function DishSheet({ dish, store, onClose, children }: { dish: Dish; store: string; onClose: () => void; children: React.ReactNode }) {
  return <Sheet className="drawer" eyebrow={store} title={dish.name} onClose={onClose}>
    <Photos item={dish} className="dish-photo" />
    <div className="tags">
      {dish.isVegetarian && <span className="veg">Veg</span>}
      {dish.isSpicy && <span>Spicy</span>}
      {!!dish.prepTime && <span>{dish.prepTime} min</span>}
    </div>
    {dish.description && <p>{dish.description}</p>}
    <div className="dish-buy"><b>{money(dish.price)}</b>{children}</div>
  </Sheet>
}

type Me = { firstName: string; lastName: string; email?: string; phone?: string }
type Saved = { id: string; street: string; city: string; postalCode: string }

export function Profile({ onBack, onOrders, onSignOut, onSaved }: { onBack: () => void; onOrders: () => void; onSignOut: () => void; onSaved: (name: string) => void }) {
  const [me, setMe] = useState<Me | null>(null)
  const [addresses, setAddresses] = useState<Saved[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api<Me>('/auth/me').then(setMe).catch(e => setError(errorText(e)))
    api<Saved[]>('/addresses').then(setAddresses).catch(() => {})
  }, [])
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    const next = { firstName: String(form.get('firstName')).trim(), lastName: String(form.get('lastName')).trim() }
    try { await send('PATCH', '/auth/me', next); setMe({ ...me!, ...next }); onSaved(next.firstName) }
    catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  return <main className="page slim">
    <button className="back" onClick={onBack}><Icon name="back" />Keep browsing</button>
    <h1>Your profile</h1>
    {error && <div className="form-error" role="alert">{error}</div>}
    {!me ? !error && <Skeleton kind="row" count={4} /> : <>
      <form className="panel checkout-form" onSubmit={save}>
        <label>First name<input name="firstName" defaultValue={me.firstName} required maxLength={50} autoComplete="given-name" /></label>
        <label>Last name<input name="lastName" defaultValue={me.lastName} required maxLength={50} autoComplete="family-name" /></label>
        <p className="muted">{[me.email, me.phone].filter(Boolean).join(' · ')}</p>
        <button className="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
      </form>
      <section className="panel">
        <h3>Saved addresses</h3>
        {addresses.length ? addresses.map(a => <div className="line" key={a.id}><span><Icon name="pin" /> {a.street}, {a.city} {a.postalCode}</span></div>)
          : <p className="muted">You can add an address when you check out.</p>}
      </section>
    </>}
    <button className="secondary full" onClick={onOrders}>My orders</button>
    <button className="text-button" onClick={onSignOut}>Sign out</button>
    <a className="text-button" href="#delete-account">Delete my account</a>
  </main>
}
