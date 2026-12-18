import { useCallback, useState } from 'react'
import { api, send, session, money, label, errorText, type Auth } from './api'
import Appearance from './Appearance'
import GoogleSettings from './GoogleSettings'
import Posters from './Posters'
import Bell from './Bell'
import Payouts from './Payouts'
import Live from './Live'
import { Tour, useTour } from './Tour'
import { ADMIN_TOUR } from './adminTour'
import Offers from './Offers'
import Detail, { type Target } from './Detail'
import { usePolling, useHistoryTab } from './hooks'
import { useBrand } from './theme'

type Message = { id: string; kind: string; name: string; phone: string; email?: string; town?: string; message: string; createdAt: string }
type Overview = { users: number; stores: number; pendingStores: number; orders: number; deliveredValue: number }
type Store = { id: string; name: string; address: string; phone: string; isActive: boolean; _count: { products: number; orders: number } }
type Person = { id: string; email: string; phone: string | null; firstName: string; lastName: string; role: string; status: string; driverProfile: { vehicleNumber: string } | null }
type Order = { id: string; orderNumber: string; status: string; total: number; merchant: { name: string }; customer: { firstName: string } }
const TABS = ['Overview', 'Live', 'Stores', 'Users', 'Orders', 'Payouts', 'Offers', 'Messages', 'Posters', 'Appearance'] as const
type Tab = typeof TABS[number]
const ICONS: Record<Tab, string> = {
  Overview: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', Live: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z', Stores: 'M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6',
  Users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 7M22 21c0-3-2-5-4-6', Orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  Payouts: 'M6 4h12M6 9h12M9 4c6 0 6 10 0 10H6l8 7', Offers: 'M3 12V4h8l10 10-8 8zM7.5 8h.5', Messages: 'M4 5h16v12H9l-5 4z', Posters: 'M5 3h14v18H5zM5 16l4-4 3 3 3-4 4 5M9 8v.5', Appearance: 'M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7 11v.5M10 7v.5M15 7v.5',
}
const Glyph = ({ d }: { d: string }) => <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>

export default function App() {
  const [auth, setAuth] = useState<Auth | null>(session.get)
  const signOut = () => { session.clear(); setAuth(null) }
  return auth ? <Dashboard onSignOut={signOut} /> : <Login onLogin={setAuth} />
}

function Brandmark() {
  const { appName, logoDataUrl } = useBrand()
  const cut = Math.ceil(appName.length * 0.6)
  return <div className="brandmark">
    {logoDataUrl ? <img src={logoDataUrl} alt="" /> : <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="var(--brand)" /><path d="M39 10c-10.5 0-18 7.6-18 17.5C21 39 32 48 39 55c7-7 18-16 18-27.500C57 17.600 49.5 10 39 10z" fill="#fff" />
      <circle cx="39" cy="28" r="9" fill="#ff9b45" /><path d="M7 22h10M4 31h13M9 40h11" stroke="#75c5ff" strokeWidth="4.5" strokeLinecap="round" />
    </svg>}
    <h1>{appName.slice(0, cut)}<em>{appName.slice(cut)}</em> <small>Admin</small></h1>
  </div>
}

function Login({ onLogin }: { onLogin: (auth: Auth) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    try {
      const auth = await send<Auth>('POST', '/auth/login', Object.fromEntries(new FormData(event.currentTarget)))
      if (auth.user.role !== 'ADMIN') return setError('This account is not an admin')
      session.set(auth); onLogin(auth)
    } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  return <main className="login card">
    <Brandmark />
    {error && <p className="alert" role="alert">{error}</p>}
    <form onSubmit={submit}>
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </main>
}

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [tab, setTab] = useHistoryTab<Tab>('Overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const tour = useTour('admin')
  const [query, setQuery] = useState('')
  const open = (next: Tab) => { setTab(next); setQuery(''); setDetail(undefined); setUserPages(1); setMenuOpen(false) }
  const [recent, setRecent] = useState<Order[]>()
  const [overview, setOverview] = useState<Overview>()
  const [stores, setStores] = useState<Store[]>()
  const [users, setUsers] = useState<Person[]>()
  const [orders, setOrders] = useState<Order[]>()
  const [orderPages, setOrderPages] = useState(1)
  const [messages, setMessages] = useState<Message[]>()
  const [userPages, setUserPages] = useState(1)
  const [userTotal, setUserTotal] = useState(0)
  const [detail, setDetail] = useState<Target>()
  const [moreOrders, setMoreOrders] = useState(false)
  const load = useCallback(async () => {
    if (tab === 'Overview') {
      const [totals, latest] = await Promise.all([api<Overview>('/admin/overview'), api<{ data: Order[] }>('/orders?limit=8')])
      setOverview(totals); setRecent(latest.data)
    }
    if (tab === 'Stores') setStores(await api('/admin/merchants'))
    if (tab === 'Users') {
      const results = await Promise.all(Array.from({ length: userPages }, (_, i) =>
        api<{ data: Person[]; total: number }>(`/admin/users?page=${i + 1}&q=${encodeURIComponent(query.trim())}`)))
      setUsers([...new Map(results.flatMap(r => r.data).map(u => [u.id, u])).values()])
      setUserTotal(results[0].total)
    }
    if (tab === 'Messages') setMessages(await api('/admin/enquiries'))
    if (tab === 'Orders') {
      const results = await Promise.all(Array.from({ length: orderPages }, (_, i) =>
        api<{ data: Order[]; pagination: { totalPages: number } }>(`/orders?limit=50&page=${i + 1}`)))
      setOrders([...new Map(results.flatMap(r => r.data).map(o => [o.id, o])).values()])
      setMoreOrders(orderPages < results[0].pagination.totalPages)
    }
  }, [tab, orderPages, userPages, query])
  const { error, act } = usePolling(load)

  const approveRider = (event: React.FormEvent<HTMLFormElement>, userId: string) => {
    event.preventDefault()
    const vehicle = Object.fromEntries(new FormData(event.currentTarget))
    act(() => send('POST', '/admin/riders', { userId, ...vehicle }))
  }

  const loading = { Overview: !overview, Stores: !stores, Users: !users, Orders: !orders, Messages: !messages, Posters: false, Live: false, Payouts: false, Offers: false, Appearance: false }[tab]

  const match = (...values: (string | null | undefined)[]) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const shownStores = stores?.filter(s => match(s.name, s.address, s.phone))
  const shownUsers = users // searched on the server
  const shownOrders = orders?.filter(o => match(o.orderNumber, o.merchant.name, o.customer.firstName, label(o.status)))
  const chip = (status: string) => <span className={`chip ${status.toLowerCase()}`}>{label(status)}</span>

  return <div className="shell">
    <header className="topbar">
      <button type="button" className="burger" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Glyph d="M4 7h16M4 12h16M4 17h10" /></button>
      <Brandmark />
      <Bell />
      <button onClick={tour.show}>Quick tour</button>
      <button onClick={onSignOut}>Sign out</button>
    </header>
    {tour.open && <Tour steps={ADMIN_TOUR} onClose={tour.close} />}
    {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
    <nav className={menuOpen ? 'side open' : 'side'} aria-label="Sections" onKeyDown={e => e.key === 'Escape' && setMenuOpen(false)}>
      {TABS.map(t => <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => open(t)}><Glyph d={ICONS[t]} />{t}</button>)}
    </nav>
    <main>
      <h2 className="page-title">{tab}</h2>
      {detail && <Detail target={detail} onBack={() => setDetail(undefined)} onOpen={setDetail} />}
      {!detail && <>
      {(tab === 'Stores' || tab === 'Users' || tab === 'Orders') && <input type="search" className="find" value={query} onChange={e => { setQuery(e.target.value); setUserPages(1) }} placeholder={tab === 'Orders' ? 'Search the orders shown' : `Search ${tab.toLowerCase()}`} aria-label={`Search ${tab.toLowerCase()}`} />}
      {error && tab !== 'Appearance' && <p className="alert" role="alert">{error}</p>}
      {loading && !error && <div role="status" aria-label="Loading">{[0, 1, 2].map(i => <div key={i} className="skeleton" />)}</div>}

      {tab === 'Overview' && overview && <>
        <section className="stats">
          {([['Users', overview.users, 'Users'], ['Live stores', overview.stores, 'Stores'], ['Stores to approve', overview.pendingStores, 'Stores'], ['Orders', overview.orders, 'Orders'], ['Delivered value', money(overview.deliveredValue), 'Orders']] as const).map(([name, value, goes]) =>
            <button key={name} type="button" className="card stat" onClick={() => open(goes)}><span><Glyph d={ICONS[goes]} /></span><small>{name}</small><b>{value}</b></button>)}
        </section>
        {overview.pendingStores > 0 && <p className="card attention"><b>{overview.pendingStores} {overview.pendingStores === 1 ? 'store is' : 'stores are'} waiting for approval.</b> <button className="primary" onClick={() => open('Stores')}>Review</button></p>}
        {recent && recent.length > 0 && <section>
          <h3>Latest orders</h3>
          <div className="table">{recent.map(o => <article key={o.id} className="card row"><div><button type="button" className="open" onClick={() => setDetail({ kind: 'order', id: o.id })}>#{o.orderNumber.slice(-6)} · {o.merchant.name}</button><small>{o.customer.firstName} · {money(o.total)}</small></div>{chip(o.status)}</article>)}</div>
        </section>}
      </>}

      {tab === 'Stores' && shownStores && (shownStores.length === 0 ? <p className="empty">{query ? 'Nothing matches.' : 'No stores yet. They appear here when a partner signs up.'}</p> : shownStores.map(s => <article key={s.id} className="card row">
        <div><button type="button" className="open" onClick={() => setDetail({ kind: 'store', id: s.id })}>{s.name}</button><small>{s.address} · {s.phone} · {s._count.products} items · {s._count.orders} orders</small></div>
        <button className={s.isActive ? '' : 'primary'} aria-label={`${s.isActive ? 'Suspend' : 'Approve'} ${s.name}`} onClick={() => (!s.isActive || confirm(`Suspend ${s.name}? Customers will not see it.`)) && act(() => send('PATCH', `/admin/merchants/${s.id}`, { isActive: !s.isActive }))}>{s.isActive ? 'Suspend' : 'Approve'}</button>
      </article>))}

      {tab === 'Users' && shownUsers && (shownUsers.length === 0 ? <p className="empty">{query ? 'Nothing matches.' : 'No users yet.'}</p> : shownUsers.map(u => <article key={u.id} className="card row">
        <div><button type="button" className="open" onClick={() => setDetail({ kind: 'user', id: u.id })}>{u.firstName} {u.lastName}</button><small>{u.email} · {u.phone} · {label(u.role)} · {label(u.status)}{u.driverProfile && ` · ${u.driverProfile.vehicleNumber}`}</small></div>
        {u.role !== 'ADMIN' && <button className={u.status === 'ACTIVE' ? '' : 'primary'} aria-label={`${u.status === 'ACTIVE' ? 'Suspend' : 'Activate'} ${u.firstName} ${u.lastName}`} onClick={() => (u.status !== 'ACTIVE' || confirm(`Suspend ${u.firstName} ${u.lastName}? They will not be able to use the app.`)) && act(() => send('PATCH', `/admin/users/${u.id}/status`, { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }))}>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button>}
        {u.role === 'DRIVER' && !u.driverProfile && <form className="rider" onSubmit={e => approveRider(e, u.id)}>
          <label>Vehicle type<select name="vehicleType"><option>BIKE</option><option>SCOOTER</option><option>CYCLE</option><option>CAR</option></select></label>
          <label>Vehicle number<input name="vehicleNumber" required minLength={4} /></label>
          <label>Licence number<input name="licenseNumber" required minLength={4} /></label>
          <button className="primary">Approve rider</button>
        </form>}
      </article>))}

      {tab === 'Orders' && shownOrders && (shownOrders.length === 0 ? <p className="empty">{query ? 'Nothing matches the orders shown. Try Load more.' : 'No orders yet.'}</p> : shownOrders.map(o => <article key={o.id} className="card row">
        <div><button type="button" className="open" onClick={() => setDetail({ kind: 'order', id: o.id })}>#{o.orderNumber.slice(-6)} · {o.merchant.name}</button><small>{o.customer.firstName} · {money(o.total)}</small></div>
        {chip(o.status)}
        {!['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(o.status) && <button className="danger" aria-label={`Cancel order ${o.orderNumber.slice(-6)}`} onClick={() => confirm('Cancel this order?') && act(() => send('PATCH', `/orders/${o.id}/status`, { status: 'CANCELLED', note: 'Cancelled by admin' }))}>Cancel</button>}
      </article>))}

      {tab === 'Orders' && moreOrders && <button type="button" onClick={() => setOrderPages(orderPages + 1)}>Load more</button>}

      {tab === 'Users' && users && users.length < userTotal && <button type="button" onClick={() => setUserPages(userPages + 1)}>Load more ({users.length} of {userTotal})</button>}

      {tab === 'Messages' && messages && (messages.length === 0 ? <p className="empty">No messages yet.</p> : messages.map(msg => <article key={msg.id} className="card">
        <b>{msg.name} · {msg.kind === 'FRANCHISE' ? 'Franchise' : 'Contact'}</b>
        <small>{[msg.phone, msg.email, msg.town, new Date(msg.createdAt).toLocaleString('en-IN')].filter(Boolean).join(' · ')}</small>
        <p>{msg.message}</p>
      </article>))}

      {tab === 'Live' && <Live onOpen={setDetail} />}
      {tab === 'Payouts' && <Payouts />}
      {tab === 'Offers' && <Offers />}
      {tab === 'Posters' && <Posters />}
      {tab === 'Appearance' && <><Appearance /><GoogleSettings /></>}
      </>}
    </main>
  </div>
}
