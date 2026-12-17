// Customer pieces added by the redesign: home header art, cuisine tiles, dish drawer and profile.
import { useEffect, useState } from 'react'
import './shop.css'
import { api, send, money, errorText } from './api'
import { Sheet, Thumb, Skeleton, Icon } from './Customer'

/** Our own drawing, so the header needs no photo files. */
export function HeroArt() {
  return <svg className="hero-art" viewBox="0 0 320 220" aria-hidden="true" focusable="false">
    <circle cx="178" cy="112" r="100" fill="#fff" opacity=".1" />
    <circle cx="178" cy="112" r="72" fill="#fff" opacity=".1" />
    {/* grocery bag */}
    <path d="M150 62c0-34 52-34 52 0" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
    <path d="M128 62h96l-9 108a10 10 0 01-10 9h-58a10 10 0 01-10-9z" fill="#fff" />
    <path d="M150 62c-8-26 6-40 26-40-2 22-10 34-26 40z" fill="#5fbf7f" />
    <path d="M180 62c4-22 20-30 36-24-6 18-18 26-36 24z" fill="#3f9e63" />
    <circle cx="176" cy="122" r="22" fill="var(--sky, #75c5ff)" />
    <path d="M165 122l8 8 15-16" fill="none" stroke="#17243a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    {/* warm bowl */}
    <path d="M62 146h96c0 28-20 44-48 44s-48-16-48-44z" fill="var(--offer, #ff9b45)" />
    <ellipse cx="110" cy="146" rx="48" ry="10" fill="#ffd9b8" />
    <path d="M92 126c-8-10 8-14 0-24M112 122c-8-10 8-14 0-24M132 126c-8-10 8-14 0-24" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".85" />
    {/* cup */}
    <path d="M238 112h42l-5 66h-32z" fill="var(--sky, #75c5ff)" />
    <path d="M234 102h50v12h-50z" fill="#fff" />
    <path d="M262 102l12-28h14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </svg>
}

const ART: [RegExp, string][] = [
  [/biryani|rice|indian|meals|thali/i, 'M3 11h18a9 9 0 01-18 0zM7 7c0-2 2-2 2-4M12 7c0-2 2-2 2-4M17 7c0-2 2-2 2-4'],
  [/chinese|noodle/i, 'M3 12h18a9 9 0 01-18 0zM4 6l16-3M5 9l15-2M9 12V5M13 12V5'],
  [/grocery|veg|fruit|organic|farm/i, 'M5 19C3 8 11 3 20 4c1 9-4 17-15 15zM5 19c3-6 7-9 11-11'],
  [/juice|bever|drink|tea|coffee/i, 'M6 8h12l-1.5 13h-9zM5 8h14M12 8l2-5h3'],
  [/sweet|bakery|cake|dessert|ice/i, 'M5 11h14v9H5zM4 15c3 2 5-2 8 0s5-2 8 0M12 11V7M12 4v.5'],
]
const art = (name: string) => ART.find(([match]) => match.test(name))?.[1] || 'M7 3v7a2 2 0 002 2v9M11 3v7a2 2 0 01-2 2M9 3v6M17 21V3c-3 2-3 9 0 11'

/** One tile per cuisine that the listed stores actually offer. */
export function Cuisines({ names, value, onChange }: { names: string[]; value: string; onChange: (name: string) => void }) {
  if (names.length < 2) return null
  return <div className="cuisines" role="group" aria-label="Browse by type">
    {names.map(name => <button key={name} type="button" aria-pressed={value === name} onClick={() => onChange(value === name ? '' : name)}>
      <span><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={art(name)} /></svg></span>{name}
    </button>)}
  </div>
}

export type Dish = { id: string; name: string; description?: string; imageUrl?: string; price: number; isVegetarian?: boolean; isSpicy?: boolean; prepTime?: number }

export function DishSheet({ dish, store, onClose, children }: { dish: Dish; store: string; onClose: () => void; children: React.ReactNode }) {
  return <Sheet className="drawer" eyebrow={store} title={dish.name} onClose={onClose}>
    <Thumb className="dish-photo" src={dish.imageUrl} name={dish.name} />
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
  </main>
}
