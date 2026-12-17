import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { api, session, money, type Auth } from './api'
import { Checkout, MyOrders } from './Customer'
import Partner from './Partner'
import Rider from './Rider'

type View = 'home' | 'merchant' | 'cart' | 'checkout' | 'order' | 'orders'
type Merchant = {
  id: string; name: string; description?: string; cuisineTypes?: string[]; rating?: number
  deliveryFee?: number; minOrderAmount?: number; estimatedPrepTime?: number; imageUrl?: string
  logoUrl?: string; isOpen?: boolean; address?: string; categories?: Category[]
}
type Category = { id: string; name: string }
type Product = {
  id: string; name: string; description?: string; imageUrl?: string; price: number
  originalPrice?: number; isVegetarian?: boolean; isVegan?: boolean; isSpicy?: boolean
  prepTime?: number; category?: Category
}
type CartItem = { id: string; quantity: number; notes?: string; product: Product & { merchant: Merchant } }
type Cart = { items: CartItem[]; total?: number; itemCount?: number; groupedItems?: { merchant: Merchant; items: CartItem[]; subtotal: number }[] }

const imageFallback = (name: string) => `https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&q=80&auto=format&fit=crop&sig=${encodeURIComponent(name)}`

function App() {
  const [view, setView] = useState<View>('home')
  const [merchants, setMerchants] = useState<Merchant[]>([])
  const [merchant, setMerchant] = useState<Merchant | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [cart, setCart] = useState<Cart>({ items: [] })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [verifyOpen, setVerifyOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [order, setOrder] = useState<{ id: string; status: string; total: number } | null>(null)
  const [auth, setAuth] = useState<Auth | null>(session.get)
  const [kind, setKind] = useState('All')

  const loadMerchants = async (term = '') => {
    setLoading(true)
    try { const result = await api<{ data: Merchant[] }>(`/merchants?limit=50${term ? `&search=${encodeURIComponent(term)}` : ''}`); setMerchants(result.data || []) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to load merchants') }
    finally { setLoading(false) }
  }
  useEffect(() => { loadMerchants() }, [])

  const loadProducts = async (merchantId: string, categoryId = '') => {
    const query = categoryId ? `&categoryId=${encodeURIComponent(categoryId)}` : ''
    const menu = await api<{ data: Product[] }>(`/merchants/${merchantId}/products?limit=50${query}`)
    setProducts(menu.data || [])
  }
  const openMerchant = async (item: Merchant) => {
    setLoading(true); setMessage(''); setSelectedCategory('')
    try {
      const [detail] = await Promise.all([api<Merchant>(`/merchants/${item.id}`), loadProducts(item.id)])
      setMerchant(detail); setView('merchant')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to load menu') }
    finally { setLoading(false) }
  }
  const selectCategory = async (categoryId: string) => {
    if (!merchant) return
    setSelectedCategory(categoryId); setLoading(true); setMessage('')
    try { await loadProducts(merchant.id, categoryId) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to load category') }
    finally { setLoading(false) }
  }
  const loadCart = async (authOverride?: Auth | null) => {
    const activeAuth = authOverride ?? auth
    if (!activeAuth) { setAuthOpen(true); return }
    try { setCart(await api<Cart>('/cart')); setView('cart') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to load cart') }
  }
  const signOut = () => {
    session.clear()
    setAuth(null)
    setCart({ items: [] })
    setMessage('You have been signed out')
  }
  const addToCart = async (product: Product) => {
    if (!auth) { setAuthOpen(true); return }
    try { setCart(await api<Cart>('/cart', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity: 1 }) })); setMessage(`${product.name} added to your cart`) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to add item') }
  }
  const updateQuantity = async (item: CartItem, quantity: number) => {
    try { setCart(await api<Cart>(`/cart/${item.id}`, { method: 'PATCH', body: JSON.stringify({ quantity }) })) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to update cart') }
  }
  const cartCount = useMemo(() => cart.items.reduce((sum, item) => sum + item.quantity, 0), [cart.items])

  const verified = () => {
    if (!auth) return
    const value = { ...auth, ...session.get(), user: { ...auth.user, status: 'ACTIVE' } }
    setVerifyOpen(false); signedIn(value)
  }
  const signedIn = (value: Auth) => {
    session.set(value); setAuth(value); setAuthOpen(false)
    if (value.user.status === 'PENDING_VERIFICATION') setVerifyOpen(true)
    else if (value.user.role === 'CUSTOMER') loadCart(value)
  }
  const role = auth?.user.role
  if (auth && role !== 'CUSTOMER') return <div className="app">
    <header className="topbar"><span className="brand"><span className="brand-mark">q</span><span>quickcart</span></span><div className="top-actions"><button className="ghost" onClick={signOut}>Sign out</button></div></header>
    {auth.user.status === 'PENDING_VERIFICATION'
      ? <main className="page narrow"><h2>Verify your account to continue</h2><button className="primary" onClick={() => setVerifyOpen(true)}>Enter code</button></main>
      : role === 'MERCHANT' ? <Partner /> : role === 'DRIVER' ? <Rider /> : <main className="page narrow"><h2>Use the admin app to manage the platform.</h2></main>}
    {verifyOpen && <VerifyModal onClose={() => setVerifyOpen(false)} onSuccess={verified} />}
  </div>

  return <div className="app">
    <header className="topbar"><button className="brand" onClick={() => { setView('home'); loadMerchants() }}><span className="brand-mark">q</span><span>quickcart</span></button><div className="location">⌖ <span><small>Delivering to</small> Bapatla, Andhra Pradesh</span></div><div className="top-actions">{auth && <button className="ghost" onClick={() => setView('orders')}>My orders</button>}<button className="ghost" onClick={() => auth ? signOut() : setAuthOpen(true)}>{auth ? 'Sign out' : 'Sign in'}</button><button className="cart-button" onClick={() => loadCart()}>Cart <b>{cartCount}</b></button></div></header>
    {message && <div className="toast" role="status">{message}<button onClick={() => setMessage('')}>×</button></div>}
    {view === 'home' && <main className="page"><section className="hero"><div><p className="eyebrow">A better way to eat locally</p><h1>Good food,<br /><em>close to home.</em></h1><p className="hero-copy">Discover the small kitchens and favourite spots that make your neighbourhood taste like yours.</p><div className="search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadMerchants(search)} placeholder="Search restaurants or dishes" /><button onClick={() => loadMerchants(search)}>Search</button></div></div><div className="hero-art"><div className="sun"></div><div className="plate">🍜</div><span className="art-note note-one">Made nearby</span><span className="art-note note-two">Worth sharing</span></div></section><div className="section-head"><div><p className="eyebrow">The neighbourhood menu</p><h2>Find your next favourite</h2></div><span className="result-count">{merchants.length} places</span></div><div className="chips">{['All', 'Food', 'Grocery'].map(k => <button key={k} className={kind === k ? 'chip on' : 'chip'} onClick={() => setKind(k)}>{k}</button>)}</div>{loading ? <Loading /> : merchants.length === 0 ? <Empty text="No places match that search yet." /> : <div className="merchant-grid">{merchants.filter(m => kind === 'All' || (m.cuisineTypes?.includes('Grocery') ? 'Grocery' : 'Food') === kind).map(item => <MerchantCard key={item.id} merchant={item} onClick={() => openMerchant(item)} />)}</div>}</main>}
    {view === 'merchant' && merchant && <main className="page"><button className="back" onClick={() => setView('home')}>← All places</button><section className="merchant-hero"><div className="merchant-cover" style={{ backgroundImage: `url(${merchant.imageUrl || imageFallback(merchant.name)})` }}></div><div className="merchant-heading"><div><p className="eyebrow">{merchant.isOpen === false ? 'Currently closed' : 'Open now'}</p><h1>{merchant.name}</h1><p>{merchant.description || 'Thoughtful food, made fresh for your table.'}</p><div className="merchant-details">★ {merchant.rating?.toFixed(1) || 'New'} <span>•</span> {merchant.estimatedPrepTime || 30} min <span>•</span> {money(merchant.deliveryFee)} delivery</div></div><span className="cuisine-pill">{merchant.cuisineTypes?.join(' · ') || 'Local favourites'}</span></div></section><div className="menu-layout"><aside><p className="eyebrow">Menu</p><button className={`category ${selectedCategory ? '' : 'active'}`} onClick={() => selectCategory('')}>All dishes</button>{merchant.categories?.map(category => <button className={`category ${selectedCategory === category.id ? 'active' : ''}`} key={category.id} onClick={() => selectCategory(category.id)}>{category.name}</button>)}</aside><section><div className="menu-title"><h2>Made for the moment</h2><span>{products.length} dishes</span></div><div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} onAdd={() => addToCart(product)} />)}</div></section></div></main>}
    {view === 'cart' && <CartView cart={cart} onBack={() => setView('home')} onChange={updateQuantity} onCheckout={() => setView('checkout')} />}
    {view === 'checkout' && <main className="page narrow"><button className="back" onClick={() => setView('cart')}>← Back to cart</button><div className="checkout-layout"><Checkout subtotal={cart.total || 0} onPlaced={result => { setOrder(result); setView('order'); setCart({ items: [] }) }} /><aside className="order-aside"><p className="eyebrow">Your basket</p>{cart.items.map(item => <div className="mini-item" key={item.id}><span>{item.quantity} × {item.product.name}</span><b>{money(item.product.price * item.quantity)}</b></div>)}<div className="total"><span>Total</span><b>{money(cart.total)}</b></div></aside></div></main>}
    {view === 'order' && order && <main className="page order-page"><div className="success-mark">✓</div><p className="eyebrow">Order confirmed</p><h1>That’s on its way.</h1><p className="hero-copy">Order <strong>#{order.id.slice(-6).toUpperCase()}</strong> is {order.status.toLowerCase().replaceAll('_', ' ')}. We’ll keep you posted.</p><button className="primary" onClick={() => { setView('home'); loadMerchants() }}>Back to restaurants</button></main>}
    {view === 'orders' && <MyOrders onBack={() => setView('home')} />}
    {authOpen && <AuthModal mode={authMode} onClose={() => setAuthOpen(false)} onModeChange={setAuthMode} onSuccess={signedIn} />}
    {verifyOpen && <VerifyModal onClose={() => setVerifyOpen(false)} onSuccess={verified} />}
    <footer><span>quickcart</span><span>Good food, thoughtfully delivered.</span></footer>
  </div>
}

function MerchantCard({ merchant, onClick }: { merchant: Merchant; onClick: () => void }) { return <button className="merchant-card" onClick={onClick}><div className="card-image" style={{ backgroundImage: `url(${merchant.imageUrl || imageFallback(merchant.name)})` }}><span className={merchant.isOpen === false ? 'closed' : 'open'}>{merchant.isOpen === false ? 'Closed' : 'Open now'}</span></div><div className="card-content"><div className="card-title"><h3>{merchant.name}</h3><span>★ {merchant.rating?.toFixed(1) || 'New'}</span></div><p>{merchant.cuisineTypes?.join(' · ') || 'Local kitchen'}</p><small>{merchant.estimatedPrepTime || 30} min <i>·</i> {money(merchant.deliveryFee)} delivery</small></div></button> }
function ProductCard({ product, onAdd }: { product: Product; onAdd: () => void }) { return <article className="product-card"><div className="product-image" style={{ backgroundImage: `url(${product.imageUrl || imageFallback(product.name)})` }}></div><div className="product-body"><div><h3>{product.name}</h3><p>{product.description || 'Freshly prepared with care.'}</p><div className="product-meta">{product.isVegetarian && <span>Veg</span>}{product.isSpicy && <span>Spicy</span>}<span>{product.prepTime || 10} min</span></div></div><div className="product-bottom"><b>{money(product.price)}</b><button className="add" onClick={onAdd}>Add <span>+</span></button></div></div></article> }
function CartView({ cart, onBack, onChange, onCheckout }: { cart: Cart; onBack: () => void; onChange: (item: CartItem, qty: number) => void; onCheckout: () => void }) { return <main className="page narrow"><button className="back" onClick={onBack}>← Keep browsing</button><div className="section-head cart-head"><div><p className="eyebrow">Your basket</p><h1>Ready when you are.</h1></div><span className="result-count">{cart.itemCount || 0} items</span></div>{cart.items.length === 0 ? <Empty text="Your basket is waiting for something delicious." /> : <div className="cart-layout"><section className="cart-items">{cart.items.map(item => <div className="cart-item" key={item.id}><div className="cart-thumb" style={{ backgroundImage: `url(${item.product.imageUrl || imageFallback(item.product.name)})` }}></div><div className="cart-item-info"><h3>{item.product.name}</h3><p>{item.product.merchant.name}</p><b>{money(item.product.price * item.quantity)}</b></div><div className="quantity"><button onClick={() => onChange(item, Math.max(0, item.quantity - 1))}>−</button><span>{item.quantity}</span><button onClick={() => onChange(item, item.quantity + 1)}>+</button></div></div>)}</section><aside className="cart-summary"><p className="eyebrow">Summary</p><div className="summary-row"><span>Subtotal</span><b>{money(cart.total)}</b></div><div className="summary-row muted"><span>Delivery fee</span><span>Calculated next</span></div><hr /><div className="summary-row total"><span>Total</span><b>{money(cart.total)}</b></div><button className="primary full" onClick={onCheckout}>Continue to checkout</button></aside></div>}</main> }
function AuthModal({ mode, onClose, onModeChange, onSuccess }: { mode: 'login' | 'register'; onClose: () => void; onModeChange: (mode: 'login' | 'register') => void; onSuccess: (auth: Auth) => void }) { const [error, setError] = useState(''); const submit = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); const payload = mode === 'login' ? { email: form.get('email'), password: form.get('password') } : { email: form.get('email'), password: form.get('password'), firstName: form.get('firstName'), lastName: form.get('lastName'), phone: form.get('phone'), role: form.get('role') }; try { onSuccess(await api<Auth>(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: JSON.stringify(payload) })) } catch (e) { setError(e instanceof Error ? e.message : 'Unable to sign in') } }; return <div className="modal-backdrop" onClick={onClose}><div className="auth-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={onClose}>×</button><p className="eyebrow">Welcome to quickcart</p><h2>{mode === 'login' ? 'Pick up where you left off.' : 'Make room at the table.'}</h2>{error && <div className="form-error">{error}</div>}<form className="checkout-form" onSubmit={submit}>{mode === 'register' && <><label>I am a<select name="role"><option value="CUSTOMER">Customer</option><option value="MERCHANT">Restaurant or grocery partner</option><option value="DRIVER">Delivery rider</option></select></label><label>First name<input name="firstName" required /></label><label>Last name<input name="lastName" required /></label><label>Phone<input name="phone" required /></label></>}<label>Email<input name="email" type="email" required /></label><label>Password<input name="password" type="password" required minLength={8} /></label><button className="primary full" type="submit">{mode === 'login' ? 'Sign in' : 'Create account'}</button></form><button className="switch-auth" onClick={() => onModeChange(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button></div></div> }
function VerifyModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) { const [note, setNote] = useState(''); const submit = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); const token = new FormData(event.currentTarget).get('code'); try { await api('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }); onSuccess() } catch (e) { setNote(e instanceof Error ? e.message : 'Unable to verify') } }; const resend = async () => { try { await api('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ type: 'EMAIL_VERIFICATION' }) }); setNote('A new code has been sent') } catch (e) { setNote(e instanceof Error ? e.message : 'Unable to send a code') } }; return <div className="modal-backdrop" onClick={onClose}><div className="auth-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={onClose}>×</button><p className="eyebrow">One more step</p><h2>Enter your 6-digit code.</h2>{note && <div className="form-error">{note}</div>}<form className="checkout-form" onSubmit={submit}><label>Code<input name="code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} /></label><button className="primary full" type="submit">Verify</button></form><button className="switch-auth" onClick={resend}>Send a new code</button></div></div> }
function Loading() { return <div className="loading"><span></span><p>Finding good places nearby…</p></div> }
function Empty({ text }: { text: string }) { return <div className="empty"><span>⌁</span><p>{text}</p></div> }
export default App
