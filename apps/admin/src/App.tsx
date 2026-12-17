import { useCallback, useState } from 'react'
import './App.css'
import { api, send, session, money, label, errorText, type Auth } from './api'
import { usePolling } from './hooks'

type Overview = { users: number; stores: number; pendingStores: number; orders: number; deliveredValue: number }
type Store = { id: string; name: string; address: string; phone: string; isActive: boolean; _count: { products: number; orders: number } }
type Person = { id: string; email: string; phone: string | null; firstName: string; lastName: string; role: string; status: string; driverProfile: { vehicleNumber: string } | null }
type Order = { id: string; orderNumber: string; status: string; total: number; merchant: { name: string }; customer: { firstName: string } }
const TABS = ['Overview', 'Stores', 'Users', 'Orders'] as const

export default function App() {
  const [auth, setAuth] = useState<Auth | null>(session.get)
  const signOut = () => { session.clear(); setAuth(null) }
  return auth ? <Dashboard onSignOut={signOut} /> : <Login onLogin={setAuth} />
}

function Login({ onLogin }: { onLogin: (auth: Auth) => void }) {
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      const auth = await send<Auth>('POST', '/auth/login', Object.fromEntries(new FormData(event.currentTarget)))
      if (auth.user.role !== 'ADMIN') return setError('This account is not an admin')
      session.set(auth); onLogin(auth)
    } catch (e) { setError(errorText(e)) }
  }
  return <main className="login"><h1>OORILO Admin</h1>{error && <p className="error">{error}</p>}
    <form onSubmit={submit}><input name="email" type="email" placeholder="Email" required /><input name="password" type="password" placeholder="Password" required /><button className="on">Sign in</button></form></main>
}

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [tab, setTab] = useState<typeof TABS[number]>('Overview')
  const [overview, setOverview] = useState<Overview>()
  const [stores, setStores] = useState<Store[]>([])
  const [users, setUsers] = useState<Person[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const load = useCallback(async () => {
    if (tab === 'Overview') setOverview(await api('/admin/overview'))
    if (tab === 'Stores') setStores(await api('/admin/merchants'))
    if (tab === 'Users') setUsers(await api('/admin/users'))
    if (tab === 'Orders') setOrders((await api<{ data: Order[] }>('/orders?limit=50')).data)
  }, [tab])
  const { error, act } = usePolling(load)

  const approveRider = (event: React.FormEvent<HTMLFormElement>, userId: string) => {
    event.preventDefault()
    const vehicle = Object.fromEntries(new FormData(event.currentTarget))
    act(() => send('POST', '/admin/riders', { userId, ...vehicle }))
  }

  return <main>
    <header><h1>OORILO Admin</h1><button onClick={onSignOut}>Sign out</button></header>
    <nav>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
    {error && <p className="error">{error}</p>}
    {tab === 'Overview' && overview && <section className="stats">
      {([['Users', overview.users], ['Live stores', overview.stores], ['Stores to approve', overview.pendingStores], ['Orders', overview.orders], ['Delivered value', money(overview.deliveredValue)]] as const).map(([name, value]) => <article key={name}><small>{name}</small><b>{value}</b></article>)}
    </section>}
    {tab === 'Stores' && stores.map(s => <article key={s.id}>
      <div><b>{s.name}</b><small>{s.address} · {s.phone} · {s._count.products} items · {s._count.orders} orders</small></div>
      <button className={s.isActive ? '' : 'on'} onClick={() => act(() => send('PATCH', `/admin/merchants/${s.id}`, { isActive: !s.isActive }))}>{s.isActive ? 'Suspend' : 'Approve'}</button>
    </article>)}
    {tab === 'Users' && users.map(u => <article key={u.id}>
      <div><b>{u.firstName} {u.lastName}</b><small>{u.email} · {u.phone} · {label(u.role)} · {label(u.status)}{u.driverProfile && ` · ${u.driverProfile.vehicleNumber}`}</small></div>
      {u.role !== 'ADMIN' && <button className={u.status === 'ACTIVE' ? '' : 'on'} onClick={() => act(() => send('PATCH', `/admin/users/${u.id}/status`, { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }))}>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button>}
      {u.role === 'DRIVER' && !u.driverProfile && <form onSubmit={e => approveRider(e, u.id)}>
        <select name="vehicleType"><option>BIKE</option><option>SCOOTER</option><option>CYCLE</option><option>CAR</option></select>
        <input name="vehicleNumber" placeholder="Vehicle number" required minLength={4} />
        <input name="licenseNumber" placeholder="Licence number" required minLength={4} />
        <button className="on">Approve rider</button>
      </form>}
    </article>)}
    {tab === 'Orders' && orders.map(o => <article key={o.id}>
      <div><b>#{o.orderNumber.slice(-6)} · {o.merchant.name}</b><small>{o.customer.firstName} · {money(o.total)} · {label(o.status)}</small></div>
      {!['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(o.status) && <button onClick={() => confirm('Cancel this order?') && act(() => send('PATCH', `/orders/${o.id}/status`, { status: 'CANCELLED', note: 'Cancelled by admin' }))}>Cancel</button>}
    </article>)}
  </main>
}
