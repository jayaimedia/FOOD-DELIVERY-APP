import { useCallback, useState } from 'react'
import { api, send, session, money, label, errorText, type Auth } from './api'
import Appearance from './Appearance'
import { usePolling } from './hooks'
import { useBrand } from './theme'

type Overview = { users: number; stores: number; pendingStores: number; orders: number; deliveredValue: number }
type Store = { id: string; name: string; address: string; phone: string; isActive: boolean; _count: { products: number; orders: number } }
type Person = { id: string; email: string; phone: string | null; firstName: string; lastName: string; role: string; status: string; driverProfile: { vehicleNumber: string } | null }
type Order = { id: string; orderNumber: string; status: string; total: number; merchant: { name: string }; customer: { firstName: string } }
const TABS = ['Overview', 'Stores', 'Users', 'Orders', 'Appearance'] as const
type Tab = typeof TABS[number]

export default function App() {
  const [auth, setAuth] = useState<Auth | null>(session.get)
  const signOut = () => { session.clear(); setAuth(null) }
  return auth ? <Dashboard onSignOut={signOut} /> : <Login onLogin={setAuth} />
}

function Brandmark() {
  const { appName, logoDataUrl } = useBrand()
  return <div className="brandmark">
    {logoDataUrl ? <img src={logoDataUrl} alt="" /> : <span aria-hidden="true">{[...appName][0].toUpperCase()}</span>}
    <h1>{appName} <small>Admin</small></h1>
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
  const [tab, setTab] = useState<Tab>('Overview')
  const [overview, setOverview] = useState<Overview>()
  const [stores, setStores] = useState<Store[]>()
  const [users, setUsers] = useState<Person[]>()
  const [orders, setOrders] = useState<Order[]>()
  const [orderPages, setOrderPages] = useState(1)
  const [moreOrders, setMoreOrders] = useState(false)
  const load = useCallback(async () => {
    if (tab === 'Overview') setOverview(await api('/admin/overview'))
    if (tab === 'Stores') setStores(await api('/admin/merchants'))
    if (tab === 'Users') setUsers(await api('/admin/users'))
    if (tab === 'Orders') {
      const results = await Promise.all(Array.from({ length: orderPages }, (_, i) =>
        api<{ data: Order[]; pagination: { totalPages: number } }>(`/orders?limit=50&page=${i + 1}`)))
      setOrders([...new Map(results.flatMap(r => r.data).map(o => [o.id, o])).values()])
      setMoreOrders(orderPages < results[0].pagination.totalPages)
    }
  }, [tab, orderPages])
  const { error, act } = usePolling(load)

  const approveRider = (event: React.FormEvent<HTMLFormElement>, userId: string) => {
    event.preventDefault()
    const vehicle = Object.fromEntries(new FormData(event.currentTarget))
    act(() => send('POST', '/admin/riders', { userId, ...vehicle }))
  }

  const loading = { Overview: !overview, Stores: !stores, Users: !users, Orders: !orders, Appearance: false }[tab]

  return <>
    <header className="topbar">
      <Brandmark />
      <button onClick={onSignOut}>Sign out</button>
    </header>
    <nav className="tabs" aria-label="Sections">
      {TABS.map(t => <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>)}
    </nav>
    <main>
      <h2 className="page-title">{tab}</h2>
      {error && tab !== 'Appearance' && <p className="alert" role="alert">{error}</p>}
      {loading && !error && <div role="status" aria-label="Loading">{[0, 1, 2].map(i => <div key={i} className="skeleton" />)}</div>}

      {tab === 'Overview' && overview && <section className="stats">
        {([['Users', overview.users], ['Live stores', overview.stores], ['Stores to approve', overview.pendingStores], ['Orders', overview.orders], ['Delivered value', money(overview.deliveredValue)]] as const).map(([name, value]) => <article key={name} className="card"><small>{name}</small><b>{value}</b></article>)}
      </section>}

      {tab === 'Stores' && stores && (stores.length === 0 ? <p className="empty">No stores yet. They appear here when a partner signs up.</p> : stores.map(s => <article key={s.id} className="card row">
        <div><b>{s.name}</b><small>{s.address} · {s.phone} · {s._count.products} items · {s._count.orders} orders</small></div>
        <button className={s.isActive ? '' : 'primary'} aria-label={`${s.isActive ? 'Suspend' : 'Approve'} ${s.name}`} onClick={() => act(() => send('PATCH', `/admin/merchants/${s.id}`, { isActive: !s.isActive }))}>{s.isActive ? 'Suspend' : 'Approve'}</button>
      </article>))}

      {tab === 'Users' && users && (users.length === 0 ? <p className="empty">No users yet.</p> : users.map(u => <article key={u.id} className="card row">
        <div><b>{u.firstName} {u.lastName}</b><small>{u.email} · {u.phone} · {label(u.role)} · {label(u.status)}{u.driverProfile && ` · ${u.driverProfile.vehicleNumber}`}</small></div>
        {u.role !== 'ADMIN' && <button className={u.status === 'ACTIVE' ? '' : 'primary'} aria-label={`${u.status === 'ACTIVE' ? 'Suspend' : 'Activate'} ${u.firstName} ${u.lastName}`} onClick={() => act(() => send('PATCH', `/admin/users/${u.id}/status`, { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }))}>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button>}
        {u.role === 'DRIVER' && !u.driverProfile && <form className="rider" onSubmit={e => approveRider(e, u.id)}>
          <label>Vehicle type<select name="vehicleType"><option>BIKE</option><option>SCOOTER</option><option>CYCLE</option><option>CAR</option></select></label>
          <label>Vehicle number<input name="vehicleNumber" required minLength={4} /></label>
          <label>Licence number<input name="licenseNumber" required minLength={4} /></label>
          <button className="primary">Approve rider</button>
        </form>}
      </article>))}

      {tab === 'Orders' && orders && (orders.length === 0 ? <p className="empty">No orders yet.</p> : orders.map(o => <article key={o.id} className="card row">
        <div><b>#{o.orderNumber.slice(-6)} · {o.merchant.name}</b><small>{o.customer.firstName} · {money(o.total)} · {label(o.status)}</small></div>
        {!['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(o.status) && <button className="danger" aria-label={`Cancel order ${o.orderNumber.slice(-6)}`} onClick={() => confirm('Cancel this order?') && act(() => send('PATCH', `/orders/${o.id}/status`, { status: 'CANCELLED', note: 'Cancelled by admin' }))}>Cancel</button>}
      </article>))}

      {tab === 'Orders' && moreOrders && <button type="button" onClick={() => setOrderPages(orderPages + 1)}>Load more</button>}

      {tab === 'Appearance' && <Appearance />}
    </main>
  </>
}
