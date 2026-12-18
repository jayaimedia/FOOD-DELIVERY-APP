import GoogleButton from './GoogleButton'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LocationSheet, savedPlace, type Place } from './Location'
import './App.css'
import './ux.css'
import { flushSync } from 'react-dom'
import { LazyMotion, MotionConfig, AnimatePresence, domAnimation, m } from 'motion/react'
import { pages, LoadMore } from './paging'
import { Info, Footer, infoFromHash } from './Info'
import { Cuisines, DishSheet, Profile } from './Shop'
import Bell from './Bell'
import { stopAlerts } from './Notify'
import { Slider, SideMenu, Rail } from './Premium'
import { VoiceButton } from './Voice'
import { Suggestions, useSuggestions, type Item } from './Suggest'
import { Crumbs, type Crumb } from './Crumbs'
import { recentSearches, useFavourites } from './Saved'
import { Welcome } from './Welcome'
import { Tour, useTour } from './Tour'
import { CUSTOMER_TOUR, PARTNER_TOUR, RIDER_TOUR } from './tours'
import { Logo } from './Logo'
import { Photos } from './Photos'
import { api, session, money, errorText, type Auth } from './api'
import { useBrand } from './theme'
import { Checkout, MyOrders, TrackOrder, Sheet, Thumb, Empty, Skeleton, Icon, Stars } from './Customer'
import Partner from './Partner'
import Rider from './Rider'

type View = 'home' | 'merchant' | 'cart' | 'checkout' | 'order' | 'orders' | 'track' | 'profile'
type Merchant = {
  id: string; name: string; description?: string; cuisineTypes?: string[]; rating?: number
  deliveryFee?: number; minOrderAmount?: number; estimatedPrepTime?: number; imageUrl?: string; reviewCount?: number
  distance?: number; opensAt?: string; closesAt?: string; logoUrl?: string; coverImageUrl?: string; isOpen?: boolean; address?: string; categories?: Category[]
}
type Category = { id: string; name: string }
type Product = { rating?: number; ratingCount?: number; moreImages?: string | null;
  id: string; name: string; description?: string; imageUrl?: string; price: number
  originalPrice?: number; isVegetarian?: boolean; isVegan?: boolean; isSpicy?: boolean
  prepTime?: number; category?: Category
}
type CartItem = { id: string; quantity: number; notes?: string; product: Product & { merchant: Merchant } }
type Cart = { items: CartItem[]; total?: number; itemCount?: number }

const KINDS = ['All', 'Food', 'Grocery']
// True inside the Android app (or an installed home-screen app); add ?app=1 to the address to try it in a browser.
const inApp = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  || /; wv\)/.test(navigator.userAgent) || matchMedia('(display-mode: standalone)').matches || new URLSearchParams(location.search).has('app')
const kindOf = (m: Merchant) => m.cuisineTypes?.includes('Grocery') ? 'Grocery' : 'Food'
const fee = (value?: number) => value ? `${money(value)} delivery` : 'Free delivery'

function App() {
  const brand = useBrand()
  const [view, setView] = useState<View>('home')
  const [merchants, setMerchants] = useState<Merchant[]>([])
  const [loading, setLoading] = useState(true)
  const [homeError, setHomeError] = useState('')
  const [search, setSearch] = useState('')
  const [searchFocus, setSearchFocus] = useState(false)
  const [suggestAt, setSuggestAt] = useState(-1)
  const [searched, setSearched] = useState('')
  const [kind, setKind] = useState('All')
  const [merchant, setMerchant] = useState<Merchant | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [menuLoading, setMenuLoading] = useState(false)
  const [menuError, setMenuError] = useState('')
  const [storePages, setStorePages] = useState(1)
  const [moreStores, setMoreStores] = useState(false)
  const [menuPages, setMenuPages] = useState(1)
  const [moreMenu, setMoreMenu] = useState(false)
  const [info, setInfo] = useState(infoFromHash)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const changed = () => { setInfo(infoFromHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  const [cart, setCart] = useState<Cart>({ items: [] })
  const [pending, setPending] = useState('')
  const [conflict, setConflict] = useState<Product | null>(null)
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  // The phone app opens on a welcome screen until the person signs in or chooses to look around.
  const [welcome, setWelcome] = useState(() => !session.get() && !location.hash && !sessionStorage.getItem('oorilo-welcome') && inApp())
  const [place, setPlace] = useState<Place | null>(savedPlace.get)
  const [placeOpen, setPlaceOpen] = useState(false)
  const suggestions = useSuggestions(search, place, searchFocus)
  const fav = useFavourites()
  // First visit: offer to detect the location (or search for it) before showing stores.
  useEffect(() => {
    if (place || welcome || info || localStorage.getItem('oorilo-asked-place')) return
    localStorage.setItem('oorilo-asked-place', '1'); setPlaceOpen(true)
  }, [welcome]) // eslint-disable-line react-hooks/exhaustive-deps
  const [vegOnly, setVegOnly] = useState(false)
  const [verifyOpen, setVerifyOpen] = useState(false)
  const [cuisine, setCuisine] = useState('')
  const [dish, setDish] = useState<Product | null>(null)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [passwordFirst, setPasswordFirst] = useState(false)
  const [order, setOrder] = useState<{ id: string; orderNumber: string; status: string; total: number } | null>(null)
  const [trackId, setTrackId] = useState('')
  const [auth, setAuth] = useState<Auth | null>(session.get)
  const wantsCart = useRef(false)
  const menuRequest = useRef(0)
  const menuTop = useRef<HTMLDivElement>(null)

  const say = (text: string, bad = false) => setToast({ text, bad })
  const fail = (error: unknown) => say(errorText(error), true)
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.bad ? 6000 : 2500)
    return () => clearTimeout(timer)
  }, [toast])

  // Views go into browser history so the phone's back button works.
  const go = useCallback((next: View, replace = false) => {
    window.history[replace ? 'replaceState' : 'pushState']({ view: next }, '')
    const show = () => { setView(next); window.scrollTo(0, 0) }
    // Cross-fades between screens where the browser supports it.
    const doc = document as Document & { startViewTransition?: (update: () => void) => unknown }
    if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(() => flushSync(show))
    else show()
  }, [])
  useEffect(() => {
    const back = (event: PopStateEvent) => setView(event.state?.view || 'home')
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  const loadMerchants = async (term = '', at = savedPlace.get(), count = 1) => {
    setLoading(count === 1); setHomeError(''); setSearched(term); setStorePages(count)
    try {
      const result = await pages<Merchant>(`/merchants?${at ? `latitude=${at.latitude}&longitude=${at.longitude}&sortBy=distance&sortOrder=asc` : ''}${term ? `&search=${encodeURIComponent(term)}` : ''}`, count)
      setMerchants(result.data); setMoreStores(result.more)
    } catch (error) { if (count === 1) setHomeError(errorText(error)); else fail(error) }
    finally { setLoading(false) }
  }
  const pickPlace = (next: Place | null) => {
    savedPlace.set(next); setPlace(next); setPlaceOpen(false); loadMerchants(searched, next)
    if (screen !== 'home') goHome()
  }
  const refreshCart = () => api<Cart>('/cart').then(setCart)
  useEffect(() => {
    loadMerchants()
    const saved = session.get()
    if (saved?.user.role === 'CUSTOMER' && saved.user.status !== 'PENDING_VERIFICATION') refreshCart().catch(() => {})
  }, [])

  const loadMenu = async (merchantId: string, categoryId = '', withDetail = false, count = 1) => {
    const request = ++menuRequest.current
    setMenuLoading(count === 1); setMenuError(''); setSelectedCategory(categoryId); setMenuPages(count)
    try {
      const query = categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : ''
      const [menu, detail] = await Promise.all([
        pages<Product>(`/merchants/${merchantId}/products${query}`, count),
        withDetail ? api<Merchant>(`/merchants/${merchantId}`) : null,
      ])
      if (request !== menuRequest.current) return
      setProducts(menu.data); setMoreMenu(menu.more)
      if (detail) setMerchant(detail)
    } catch (error) { if (request !== menuRequest.current) return; if (count > 1) fail(error); else { setProducts([]); setMenuError(errorText(error)) } }
    finally { if (request === menuRequest.current) setMenuLoading(false) }
  }
  const openMerchant = (item: Merchant) => {
    setMerchant(item); setProducts([]); go('merchant')
    loadMenu(item.id, '', true)
  }
  const pickSuggestion = (item: Item) => {
    setSearchFocus(false); setSuggestAt(-1)
    if (item.kind === 'store' || item.kind === 'dish') { recentSearches.add(item.kind === 'dish' ? item.name : item.store.name); setSearch(''); openMerchant(item.store as Merchant) }
    else if (item.kind === 'cuisine') { recentSearches.add(item.name); setSearch(''); setKind('All'); setCuisine(item.name); loadMerchants() }
    else { recentSearches.add(item.text); setSearch(item.text); loadMerchants(item.text) }
  }
  const selectCategory = (categoryId: string) => {
    if (!merchant) return
    loadMenu(merchant.id, categoryId)
    menuTop.current?.scrollIntoView({ block: 'start' })
  }

  const openAuth = () => setAuthOpen(true)
  const openCart = async () => {
    if (!auth) { wantsCart.current = true; openAuth(); return }
    go('cart')
    try { await refreshCart() } catch (error) { fail(error) }
  }
  const openOrders = () => { if (auth) go('orders'); else openAuth() }
  const openProfile = () => { if (auth) go('profile'); else openAuth() }
  const goHome = () => { go('home'); loadMerchants(); setSearch('') }
  const signOut = () => {
    void stopAlerts().catch(() => {})
    session.clear()
    setAuth(null); setCart({ items: [] })
    go('home', true); say('You have been signed out')
  }

  const post = async (product: Product) => {
    setCart(await api<Cart>('/cart', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity: 1 }) }))
    say(`${product.name} added to your cart`)
  }
  const cartStore = cart.items[0]?.product.merchant
  const addToCart = async (product: Product) => {
    if (!auth) { openAuth(); return }
    if (cartStore && merchant && cartStore.id !== merchant.id) { setConflict(product); return }
    setPending(product.id)
    try { await post(product) }
    catch (error) {
      if (/different merchant/i.test(errorText(error))) { await refreshCart().catch(() => {}); setConflict(product) }
      else fail(error)
    }
    finally { setPending('') }
  }
  const clearCart = async () => {
    await api('/cart', { method: 'DELETE' })
    setCart({ items: [] })
  }
  const emptyCart = async () => {
    try { await clearCart(); say('Your cart is now empty') } catch (error) { fail(error) }
  }
  const replaceCart = async () => {
    const product = conflict!
    setPending(product.id)
    try { await clearCart(); await post(product) } catch (error) { fail(error) }
    finally { setPending(''); setConflict(null) }
  }
  const updateQuantity = async (item: CartItem, quantity: number) => {
    setPending(item.product.id)
    try { setCart(await api<Cart>(`/cart/${item.id}`, { method: 'PATCH', body: JSON.stringify({ quantity }) })) }
    catch (error) { fail(error) }
    finally { setPending('') }
  }

  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0)
  const total = cart.total || 0

  const signedIn = (value: Auth) => {
    session.set(value); setAuth(value); setAuthOpen(false)
    if (value.user.status === 'PENDING_VERIFICATION') setVerifyOpen(true)
    else if (value.user.role === 'CUSTOMER') {
      refreshCart().catch(fail)
      if (wantsCart.current) go('cart')
      wantsCart.current = false
    }
  }
  const verified = () => {
    if (!auth) return
    const value = { ...auth, ...session.get(), user: { ...auth.user, status: 'ACTIVE' } }
    setVerifyOpen(false); signedIn(value)
  }

  // Which stores this customer has ordered from, newest orders first.
  const [past, setPast] = useState<string[]>([])
  useEffect(() => {
    if (auth?.user.role !== 'CUSTOMER') return setPast([])
    api<{ data: { merchantId?: string; merchant?: { id?: string } }[] }>('/orders?limit=30')
      .then(result => setPast(result.data.flatMap(o => o.merchantId || o.merchant?.id || [])))
      .catch(() => setPast([]))
  }, [auth?.user.role, auth?.accessToken, order])
  // One sign-in for every portal: an admin who signs in here is moved on to the admin screens (same address, /admin/).
  useEffect(() => {
    if (!import.meta.env.PROD || auth?.user.role !== 'ADMIN') return
    localStorage.setItem('quickcart-admin-auth', JSON.stringify(auth))
    session.clear()
    location.replace('/admin/')
  }, [auth])
  const brandMark = <Logo />

  const role = auth?.user.role
  const tourKey = role === 'MERCHANT' ? 'partner' : role === 'DRIVER' ? 'rider' : 'customer'
  const tourSteps = role === 'MERCHANT' ? PARTNER_TOUR : role === 'DRIVER' ? RIDER_TOUR : CUSTOMER_TOUR
  const tour = useTour(tourKey, role === 'ADMIN' ? false : !info && (role === 'CUSTOMER' || !role ? (!welcome && view === 'home' && !menuOpen && !authOpen && !placeOpen) : auth?.user.status !== 'PENDING_VERIFICATION'))
  if (info) return <div className="app">
    <header className="topbar"><a className="brand" href="#">{brandMark}</a></header>
    <div className="content"><Info page={info} /></div>
    <Footer />
  </div>
  if (auth && role !== 'CUSTOMER') return <div className="app">
    <header className="topbar"><span className="brand">{brandMark}<span className="role-tag">{role === 'MERCHANT' ? 'Partner' : role === 'DRIVER' ? 'Rider' : 'Admin'}</span></span><div className="top-actions"><Bell /><button className="ghost" onClick={tour.show}>Quick tour</button><button className="ghost" onClick={signOut}>Sign out</button></div></header>
    {auth.user.status === 'PENDING_VERIFICATION'
      ? <main className="page narrow"><h2>Verify your account to continue</h2><button className="primary" onClick={() => setVerifyOpen(true)}>Enter code</button></main>
      : role === 'MERCHANT' ? <Partner /> : role === 'DRIVER' ? <Rider /> : <main className="page narrow"><h2>Opening the admin portal…</h2><p><a href="/admin/">Continue to admin</a></p></main>}
    {role !== 'ADMIN' && <p className="account-links"><a href="#privacy">Privacy policy</a> · <a href="#delete-account">Delete my account</a></p>}
    {verifyOpen && <VerifySheet onClose={() => setVerifyOpen(false)} onSuccess={verified} />}
    {tour.open && <Tour steps={tourSteps} onClose={tour.close} />}
  </div>

  const screen: View = (view === 'merchant' && !merchant) || (view === 'order' && !order) || (view === 'track' && !trackId) || ((view === 'orders' || view === 'track' || view === 'profile') && !auth) ? 'home'
    : view === 'checkout' && !count ? 'cart' : view
  const placeCrumb: Crumb = { label: place?.name || brand.city, onClick: () => setPlaceOpen(true) }
  const crumbs: Crumb[] = [{ label: 'Home', onClick: screen === 'home' ? undefined : goHome }, ...(
    screen === 'home' ? [placeCrumb, { label: searched ? `Results for “${searched}”` : kind === 'Grocery' ? 'Grocery stores' : kind === 'Food' ? 'Places to eat' : 'Stores' }]
    : screen === 'merchant' ? [placeCrumb, { label: merchant?.name || 'Store' }]
    : screen === 'cart' ? [{ label: 'Cart' }]
    : screen === 'checkout' ? [{ label: 'Cart', onClick: () => go('cart') }, { label: 'Checkout' }]
    : screen === 'orders' ? [{ label: 'My orders' }]
    : screen === 'track' ? [{ label: 'My orders', onClick: () => go('orders') }, { label: 'Order tracking' }]
    : screen === 'profile' ? [{ label: 'My account' }]
    : screen === 'order' ? [{ label: 'Order placed' }] : [])]
  const ofKind = merchants.filter(store => kind === 'All' || kindOf(store) === kind)
  const cuisines = [...new Set(ofKind.flatMap(store => store.cuisineTypes || []))].filter(name => name !== 'Grocery').sort()
  const picked = cuisines.includes(cuisine) ? cuisine : ''
  const shown = picked ? ofKind.filter(store => store.cuisineTypes?.includes(picked)) : ofKind
  const menu = vegOnly ? products.filter(p => p.isVegetarian) : products
  // Recommended: stores ordered from before, then ones with the same kind of food, then by rating and speed.
  const liked = new Set(merchants.filter(store => past.includes(store.id)).flatMap(store => store.cuisineTypes || []))
  const score = (store: Merchant) => (store.isOpen === false ? -100 : 0) + past.filter(id => id === store.id).length * 10
    + (store.cuisineTypes?.some(c => liked.has(c)) ? 5 : 0) + (store.rating || 0) - (store.estimatedPrepTime || 30) / 100
  const recommended = [...shown].sort((a, b) => score(b) - score(a)).slice(0, 6)
  const cartBar = count > 0 && (screen === 'home' || screen === 'merchant')
  const elsewhere = screen === 'merchant' && merchant && cartStore && cartStore.id !== merchant.id

  return <LazyMotion features={domAnimation} strict><MotionConfig reducedMotion="user"><div className={`app has-nav${cartBar ? ' has-bar' : ''}`}>
    <a className="skip" href="#content">Skip to content</a>
    {welcome && !auth && <Welcome appName={brand.appName} tagline={brand.tagline}
      onSignIn={() => { setAuthMode('login'); setAuthOpen(true) }} onRegister={() => { setAuthMode('register'); setAuthOpen(true) }}
      onSkip={() => { sessionStorage.setItem('oorilo-welcome', '1'); setWelcome(false) }} />}
    <header className="topbar">
      <button className="brand" onClick={goHome} aria-label={`${brand.appName} home`}>{brandMark}</button>
      <button type="button" className="location" onClick={() => setPlaceOpen(true)} aria-label={`Delivering to ${place?.name || brand.city}. Change location`}><Icon name="pin" /><span><small>Delivering to</small>{place?.name || brand.city}</span></button>
      {auth ? <Bell /> : <div className="bell"><button type="button" className="ghost bell-button" aria-label="Notifications. Sign in to see them" onClick={openAuth}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4" /></svg></button></div>}
      <nav className="top-actions" aria-label="Account">
        <button className="cart-button" onClick={openCart}><Icon name="bag" />Cart <b key={count}>{count}</b></button>
      </nav>
      <button type="button" className="menu-button phone-cart" onClick={openCart} aria-label={count > 0 ? `Cart, ${count} items` : 'Cart'}><Icon name="bag" />{count > 0 && <b key={count}>{count}</b>}</button>
      <button type="button" className="account-button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-label={auth ? `Account and menu for ${auth.user.firstName}` : 'Account and menu'}>
        {auth?.user.firstName ? <span>{auth.user.firstName.trim().charAt(0).toUpperCase()}</span> : <Icon name="user" />}
      </button>
    </header>

    <div id="content" className="content">
      <Crumbs items={crumbs} />
      {auth?.user.status === 'PENDING_VERIFICATION' && <div className="page slim-top"><div className="notice">Verify your account to order. <button className="text-button" onClick={() => setVerifyOpen(true)}>Enter code</button></div></div>}

      {screen === 'home' && <main className="page">
        <h1 className="visually-hidden">{brand.tagline}</h1>
        <form className="search home-search" role="search" onSubmit={e => { e.preventDefault(); setSearchFocus(false); recentSearches.add(search); loadMerchants(search.trim()) }}>
          <Icon name="search" />
          <input type="search" value={search} role="combobox" aria-expanded={suggestions.length > 0} aria-controls="suggest-list" aria-autocomplete="list" aria-activedescendant={suggestAt >= 0 ? `suggest-list-${suggestAt}` : undefined}
            onChange={e => { setSearch(e.target.value); setSuggestAt(-1); if (!e.target.value && searched) loadMerchants() }} autoComplete="off"
            onFocus={() => setSearchFocus(true)} onBlur={() => setSearchFocus(false)}
            onKeyDown={e => {
              if (e.key === 'Escape') { setSearchFocus(false); setSuggestAt(-1) }
              else if (suggestions.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setSuggestAt((suggestAt + (e.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length) }
              else if (e.key === 'Enter' && suggestAt >= 0 && suggestions[suggestAt]) { e.preventDefault(); pickSuggestion(suggestions[suggestAt]) }
            }}
            placeholder="Search stores, dishes or cuisines" aria-label="Search stores, dishes or cuisines" enterKeyHint="search" />
          <VoiceButton onHeard={text => { recentSearches.add(text); setSearch(text); loadMerchants(text) }} />
          <button className="primary" type="submit">Search</button>
          <Suggestions id="suggest-list" items={suggestions} active={suggestAt} onHover={setSuggestAt} onPick={pickSuggestion} />
        </form>
        {!searched && <Slider slides={[
          { kicker: brand.appName, title: brand.tagline, action: 'Order food', art: 'biryani', photo: '/photos/slide-food.webp', onClick: () => { setKind('Food'); setCuisine('') } },
          { kicker: 'Groceries', title: 'Daily needs from shops in your town', action: 'Shop groceries', art: 'grocery basket', photo: '/photos/slide-grocery.webp', onClick: () => { setKind('Grocery'); setCuisine('') } },
          { kicker: 'Work with us', title: `Bring ${brand.appName} to your town`, action: 'Franchise enquiry', art: 'juice', photo: '/photos/slide-coast.webp', onClick: () => { location.hash = 'franchise' } },
        ]} />}
        <div className="segmented kinds" role="group" aria-label="Show">
          <i style={{ transform: `translateX(${KINDS.indexOf(kind) * 100}%)` }} />
          {KINDS.map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}
        </div>
        <Cuisines names={cuisines} value={picked} onChange={setCuisine} />
        {!searched && !loading && shown.length > 2 && <>
          <div className="section-head"><h2>Recommended for you</h2></div>
          <Rail label="Recommended for you">{recommended.map((item, i) =>
            <button key={item.id} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => openMerchant(item)}>
              <Thumb className="rail-image" src={item.coverImageUrl || item.imageUrl} name={`${item.name} ${item.cuisineTypes?.join(' ') || ''}`} />
              <span className="overlay"><b>{item.name}</b><small>{item.reviewCount ? `★ ${item.rating!.toFixed(1)} (${item.reviewCount}) · ` : ''}{past.includes(item.id) ? 'You ordered here before' : item.cuisineTypes?.some(c => liked.has(c)) ? 'Like your past orders' : item.cuisineTypes?.join(' · ') || 'Local store'}</small></span>
            </button>)}
          </Rail>
          <div className="section-head"><h2>Quickest to you</h2></div>
          <Rail label="Quickest stores">{[...shown].sort((a, b) => Number(a.isOpen === false) - Number(b.isOpen === false) || (a.estimatedPrepTime || 30) - (b.estimatedPrepTime || 30)).slice(0, 6).map((item, i) =>
            <button key={item.id} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => openMerchant(item)}>
              <Thumb className="rail-image" src={item.coverImageUrl || item.imageUrl} name={`${item.name} ${item.cuisineTypes?.join(' ') || ''}`} />
              <span className="overlay"><b>{item.name}</b><small>{item.reviewCount ? `★ ${item.rating!.toFixed(1)} (${item.reviewCount}) · ` : ''}{item.isOpen === false ? 'Closed now' : `${item.estimatedPrepTime || 30} min`} · {fee(item.deliveryFee)}</small></span>
            </button>)}
          </Rail>
        </>}
        {!searched && kind === 'All' && !loading && merchants.some(m => fav.has(m.id)) && <section aria-label="Your favourites">
          <div className="section-head"><h2>Your favourites</h2></div>
          <div className="merchant-grid">{merchants.filter(m => fav.has(m.id)).map((item, i) => <MerchantCard key={item.id} index={i} merchant={item} onClick={() => openMerchant(item)} saved onSave={() => fav.toggle(item.id)} />)}</div>
        </section>}
        <div className="section-head">
          <h2>{searched ? `Results for “${searched}”` : place && kind === 'All' ? 'Stores near you' : kind === 'Grocery' ? 'Grocery stores' : kind === 'Food' ? 'Places to eat' : 'All stores'}</h2>
          {!loading && !homeError && <span className="muted" role="status">{shown.length} {shown.length === 1 ? 'place' : 'places'}</span>}
        </div>
        {loading ? <Skeleton kind="card" count={6} />
          : homeError ? <Empty icon="alert" title="Could not load stores" text={homeError}><button className="primary" onClick={() => loadMerchants(searched)}>Try again</button></Empty>
          : !shown.length && !searched && kind === 'All' && place ? <Empty title="No stores near you yet" text="Try another area."><button className="secondary" onClick={() => setPlaceOpen(true)}>Change location</button></Empty>
          : !shown.length && !searched && kind === 'All' ? <Empty title="No stores yet" text="Stores are joining soon. Please check back." />
          : !shown.length ? <Empty title="Nothing matches yet" text={searched ? 'Try another name, or clear the search.' : 'No stores in this group yet.'}><button className="secondary" onClick={() => { setSearch(''); setKind('All'); setCuisine(''); loadMerchants() }}>Show all stores</button></Empty>
          : <div className="merchant-grid">{shown.map((item, i) => <MerchantCard key={item.id} index={i} merchant={item} onClick={() => openMerchant(item)} saved={fav.has(item.id)} onSave={() => fav.toggle(item.id)} />)}</div>}
        <LoadMore show={!loading && !homeError && moreStores} onClick={() => loadMerchants(searched, savedPlace.get(), storePages + 1)} />
      </main>}

      {screen === 'merchant' && merchant && <main className="page">
        <button className="back" onClick={() => go('home')}><Icon name="back" />All places</button>
        <section className="store-head">
          <Thumb className="store-cover" src={merchant.coverImageUrl || merchant.imageUrl} name={`${merchant.name} ${merchant.cuisineTypes?.join(' ') || ''}`} />
          <div className="store-info">
            <p className={merchant.isOpen === false ? 'badge closed' : 'badge open'}>{merchant.isOpen === false ? 'Closed now' : 'Open now'}</p>
            <h1>{merchant.name}</h1>
            <HeartButton saved={fav.has(merchant.id)} name={merchant.name} onClick={() => fav.toggle(merchant.id)} />
            {merchant.description && <p>{merchant.description}</p>}
            <p className="meta"><Stars rating={merchant.rating} count={merchant.reviewCount} /><span><Icon name="clock" />{merchant.estimatedPrepTime || 30} min</span><span>{fee(merchant.deliveryFee)}</span>{!!merchant.minOrderAmount && <span>Min. {money(merchant.minOrderAmount)}</span>}</p>
          </div>
        </section>
        {elsewhere && <div className="notice conflict" role="status">
          <Icon name="alert" /><span>Your cart has items from <b>{cartStore.name}</b>. One order can come from one store.</span>
          <span><button className="chip" onClick={openCart}>View cart</button><button className="chip" onClick={emptyCart}>Clear cart</button></span>
        </div>}
        <div ref={menuTop} className="anchor" />
        {!!merchant.categories?.length && <nav className="category-bar" aria-label="Menu categories">
          {[{ id: '', name: 'All items' }, ...merchant.categories].map(category => <button key={category.id} className="category" aria-pressed={selectedCategory === category.id}
            onClick={() => selectCategory(category.id)}>{category.name}</button>)}
        </nav>}
        <h2 className="visually-hidden">Menu</h2>
        <button type="button" className="veg-toggle" role="switch" aria-checked={vegOnly} onClick={() => setVegOnly(!vegOnly)}><i aria-hidden="true" />Veg only</button>
        {menuLoading ? <Skeleton kind="product" count={4} />
          : menuError ? <Empty icon="alert" title="Could not load the menu" text={menuError}><button className="primary" onClick={() => loadMenu(merchant.id, selectedCategory, true)}>Try again</button></Empty>
          : !menu.length ? <Empty icon="bag" title={vegOnly && products.length ? 'No veg items here' : 'Nothing here yet'} text={vegOnly && products.length ? 'Turn off "Veg only" to see everything.' : 'This store has not added items to this section.'} />
          : <div className="product-grid">{menu.map(product => {
            const inCart = cart.items.find(item => item.product.id === product.id)
            return <ProductCard key={product.id} product={product} closed={merchant.isOpen === false} busy={pending === product.id}
              quantity={inCart?.quantity || 0} onAdd={() => addToCart(product)}
              onChange={quantity => inCart && updateQuantity(inCart, quantity)} onOpen={() => setDish(product)} />
          })}</div>}
        <LoadMore show={!menuLoading && !menuError && moreMenu} onClick={() => loadMenu(merchant.id, selectedCategory, false, menuPages + 1)} />
        {!selectedCategory && !menuLoading && menu.length > 2 && <Rail key={merchant.id} label={`Dishes from ${merchant.name}`}>
          {menu.slice(0, 10).map((item, i) => <button key={item.id} type="button" style={{ '--i': Math.min(i, 5) } as React.CSSProperties} onClick={() => setDish(item)}>
            <Thumb className="rail-image" src={item.imageUrl} name={item.name} />
            <span className="overlay"><b>{item.name}</b><small>{money(item.price)}{item.ratingCount ? ` · ★ ${item.rating!.toFixed(1)} (${item.ratingCount})` : ''}</small></span>
          </button>)}
        </Rail>}
      </main>}

      {screen === 'cart' && <CartView cart={cart} busy={pending} onBack={() => go('home')} onChange={updateQuantity} onClear={emptyCart} onCheckout={() => go('checkout')} />}

      {screen === 'checkout' && cartStore && <main className="page narrow">
        <button className="back" onClick={() => go('cart')}><Icon name="back" />Back to cart</button>
        <Checkout items={cart.items} subtotal={total} storeName={cartStore.name} deliveryFee={cartStore.deliveryFee || 0} minOrder={cartStore.minOrderAmount || 0} opensAt={cartStore.opensAt} closesAt={cartStore.closesAt} openNow={cartStore.isOpen !== false}
          onPlaced={result => { setOrder(result); setTrackId(result.id); setCart({ items: [] }); go('track', true) }} />
      </main>}

      {screen === 'order' && order && <main className="page slim success">
        <div className="success-mark"><Icon name="check" /></div>
        <h1>Order placed</h1>
        <p className="muted">Order <b>#{order.orderNumber.slice(-6)}</b> · {money(order.total)}, paid on delivery. The store will accept it shortly.</p>
        <button className="primary full" onClick={() => { setTrackId(order.id); go('track') }}>Track order</button>
        <button className="text-button" onClick={goHome}>Back to stores</button>
      </main>}

      {screen === 'orders' && <MyOrders onBack={() => go('home')} onReordered={async missed => { await refreshCart().catch(fail); go('cart'); say(missed ? `Added to cart. ${missed} item${missed > 1 ? 's are' : ' is'} not available now.` : 'Added to your cart') }} onTrack={id => { setTrackId(id); go('track') }} />}
      {screen === 'track' && <TrackOrder key={trackId} id={trackId} onBack={() => go('orders')} />}
      {screen === 'profile' && <Profile focusPassword={passwordFirst} onBack={() => go('home')} onOrders={openOrders} onSignOut={signOut} onSaved={firstName => {
        const next = { ...auth!, ...session.get()!, user: { ...auth!.user, firstName } }
        session.set(next); setAuth(next); say('Your name is saved')
      }} />}
    </div>

    <Footer />

    <AnimatePresence>
      {cartBar && <m.div className="bar-holder" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}>
        <button className="cart-bar" onClick={openCart}>
          <span key={count} className="bump"><b>{count} {count === 1 ? 'item' : 'items'}</b> · {money(total)}</span><span>View cart →</span>
        </button>
      </m.div>}
    </AnimatePresence>

    <div className="toast-region" aria-live="polite">
      {toast && <div key={toast.text} className={toast.bad ? 'toast bad' : 'toast'} role={toast.bad ? 'alert' : undefined}>
        <Icon name={toast.bad ? 'alert' : 'check'} /><span>{toast.text}</span>
        <button className="icon-button" onClick={() => setToast(null)} aria-label="Dismiss message"><Icon name="close" /></button>
      </div>}
    </div>

    {menuOpen && <SideMenu title={auth?.user.firstName ? `Hi, ${auth.user.firstName}` : `Welcome to ${brand.appName}`} subtitle={brand.tagline} onClose={() => setMenuOpen(false)} items={[
      { icon: 'home', label: 'Home', onClick: goHome },
      { icon: 'pin', label: 'Change location', onClick: () => setPlaceOpen(true) },
      { icon: 'receipt', label: 'My orders', onClick: openOrders },
      { icon: 'bag', label: 'Cart', onClick: openCart },
      { icon: 'search', label: 'Quick tour', onClick: tour.show },
      ...(auth ? [
        { icon: 'edit', label: 'Edit my details', onClick: () => { setPasswordFirst(false); openProfile() } },
        { icon: 'lock', label: 'Change password', onClick: () => { setPasswordFirst(true); openProfile() } },
        { icon: 'logout', label: 'Sign out', onClick: signOut },
      ] : [
        { icon: 'user', label: 'Sign in', onClick: () => { setAuthMode('login'); setAuthOpen(true) } },
        { icon: 'edit', label: 'Create account', onClick: () => { setAuthMode('register'); setAuthOpen(true) } },
      ]),
    ]} />}
    {tour.open && <Tour steps={tourSteps} onClose={tour.close} />}
    {conflict && <Sheet title="Start a new cart?" onClose={() => setConflict(null)}>
      <p>Your cart has items from <b>{cartStore?.name || 'another store'}</b>. To add <b>{conflict.name}</b> from <b>{merchant?.name}</b>, the current cart has to be cleared.</p>
      <button className="primary full" onClick={replaceCart} disabled={!!pending}>Clear cart and add</button>
      <button className="secondary full" onClick={() => setConflict(null)}>Keep my cart</button>
    </Sheet>}
    {dish && merchant && (() => {
      const inCart = cart.items.find(item => item.product.id === dish.id)
      return <DishSheet dish={dish} store={merchant.name} onClose={() => setDish(null)}>
        {inCart ? <Stepper name={dish.name} quantity={inCart.quantity} busy={pending === dish.id} onChange={quantity => updateQuantity(inCart, quantity)} />
          : <button className="add" disabled={merchant.isOpen === false || pending === dish.id} onClick={() => { if (!auth || (cartStore && cartStore.id !== merchant.id)) setDish(null); addToCart(dish) }}>{merchant.isOpen === false ? 'Closed' : 'Add +'}</button>}
      </DishSheet>
    })()}
    {placeOpen && <LocationSheet current={place} onPick={pickPlace} onClose={() => setPlaceOpen(false)} />}
    {authOpen && <AuthSheet mode={authMode} appName={brand.appName} onClose={() => { wantsCart.current = false; setAuthOpen(false) }} onModeChange={setAuthMode} onSuccess={signedIn} />}
    {verifyOpen && <VerifySheet onClose={() => setVerifyOpen(false)} onSuccess={verified} />}
  </div></MotionConfig></LazyMotion>
}

function MerchantCard({ merchant, index, onClick, saved, onSave }: { merchant: Merchant; index: number; onClick: () => void; saved: boolean; onSave: () => void }) {
  const closed = merchant.isOpen === false
  return <div className="merchant-wrap"><button className={closed ? 'merchant-card is-closed' : 'merchant-card'} style={{ '--i': Math.min(index, 8) } as React.CSSProperties} onClick={onClick}>
    <span className="card-media">
      <Thumb className="card-image" src={merchant.coverImageUrl || merchant.imageUrl} name={`${merchant.name} ${merchant.cuisineTypes?.join(' ') || ''}`} />
      <span className={closed ? 'badge closed' : 'badge open'}>{closed ? 'Closed' : 'Open now'}{closed && merchant.opensAt && merchant.closesAt ? ` · hours ${merchant.opensAt}–${merchant.closesAt}` : ''}</span>
      <span className="eta">{merchant.estimatedPrepTime || 30} min</span>
    </span>
    <span className="card-content">
      <span className="card-title"><b>{merchant.name}</b><Stars rating={merchant.rating} count={merchant.reviewCount} /></span>
      <span className="muted">{merchant.cuisineTypes?.join(' · ') || 'Local store'}</span>
      <span className="muted">{merchant.distance !== undefined && `${merchant.distance.toFixed(1)} km · `}{fee(merchant.deliveryFee)}{merchant.minOrderAmount ? ` · Min. ${money(merchant.minOrderAmount)}` : ''}</span>
    </span>
  </button><HeartButton saved={saved} name={merchant.name} onClick={onSave} /></div>
}

function HeartButton({ saved, name, onClick }: { saved: boolean; name: string; onClick: () => void }) {
  return <button type="button" className={saved ? 'heart on' : 'heart'} aria-pressed={saved} aria-label={saved ? `Remove ${name} from favourites` : `Save ${name} to favourites`} onClick={onClick}><Icon name="heart" /></button>
}

function Stepper({ name, quantity, busy, onChange }: { name: string; quantity: number; busy: boolean; onChange: (quantity: number) => void }) {
  return <div className="stepper" role="group" aria-label={`Quantity of ${name}`}>
    <button onClick={() => onChange(quantity - 1)} disabled={busy} aria-label={quantity === 1 ? `Remove ${name}` : `One less ${name}`}>−</button>
    <span key={quantity} aria-live="polite">{quantity}</span>
    <button onClick={() => onChange(quantity + 1)} disabled={busy} aria-label={`One more ${name}`}>+</button>
  </div>
}

function ProductCard({ product, quantity, busy, closed, onAdd, onChange, onOpen }: { product: Product; quantity: number; busy: boolean; closed: boolean; onAdd: () => void; onChange: (quantity: number) => void; onOpen: () => void }) {
  return <article className={quantity ? 'product-card picked' : 'product-card'}>
    <div className="product-body">
      <div className="tags">
        {product.isVegetarian && <span className="veg">Veg</span>}
        {product.isSpicy && <span>Spicy</span>}
      </div>
      <h3><button type="button" className="dish-open" onClick={onOpen}>{product.name}</button></h3>
      <Stars rating={product.rating} count={product.ratingCount} />
      <b>{money(product.price)}</b>
      {product.description && <p>{product.description}</p>}
    </div>
    <div className="product-side">
      <Photos item={product} className="product-image" />
      {quantity ? <Stepper name={product.name} quantity={quantity} busy={busy} onChange={onChange} />
        : <button className="add" onClick={onAdd} disabled={busy || closed} aria-label={`Add ${product.name}`}>{closed ? 'Closed' : busy ? 'Adding…' : 'Add +'}</button>}
    </div>
  </article>
}

function CartView({ cart, busy, onBack, onChange, onClear, onCheckout }: { cart: Cart; busy: string; onBack: () => void; onChange: (item: CartItem, qty: number) => void; onClear: () => void; onCheckout: () => void }) {
  const store = cart.items[0]?.product.merchant
  const mixed = cart.items.some(item => item.product.merchant.id !== store?.id)
  return <main className="page narrow">
    <button className="back" onClick={onBack}><Icon name="back" />Keep browsing</button>
    <h1>Your cart</h1>
    {!store ? <Empty icon="bag" title="Your cart is empty" text="Add something from a store to get started."><button className="primary" onClick={onBack}>Browse stores</button></Empty>
      : <div className="split">
        <section>
          <div className="cart-store"><span className="muted">From <b>{store.name}</b></span><button className="text-button" onClick={onClear}>Clear cart</button></div>
          {mixed && <div className="notice">Your cart has items from more than one store. Remove some to check out.</div>}
          {cart.items.map(item => <div className="cart-item" key={item.id}>
            <Thumb className="cart-thumb" src={item.product.imageUrl} name={item.product.name} />
            <div className="cart-item-info"><h3>{item.product.name}</h3><b>{money(item.product.price * item.quantity)}</b></div>
            <Stepper name={item.product.name} quantity={item.quantity} busy={busy === item.product.id} onChange={quantity => onChange(item, quantity)} />
          </div>)}
        </section>
        <aside className="panel">
          <div className="line"><span>Subtotal</span><span>{money(cart.total)}</span></div>
          <div className="line muted"><span>Delivery, fees and tax</span><span>Shown at checkout</span></div>
          <button className="primary full" onClick={onCheckout} disabled={mixed}>Continue to checkout</button>
        </aside>
      </div>}
  </main>
}

function AuthSheet({ mode, appName, onClose, onModeChange, onSuccess }: { mode: 'login' | 'register'; appName: string; onClose: () => void; onModeChange: (mode: 'login' | 'register') => void; onSuccess: (auth: Auth) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Signed in with Google but no phone number yet: held here until there is one.
  const [needsPhone, setNeedsPhone] = useState<Auth & { user: { phone?: string | null } }>()
  const google = async (credential: string) => {
    setError('')
    try {
      const auth = await api<Auth & { user: { phone?: string | null } }>('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) })
      if (auth.user.phone) onSuccess(auth); else setNeedsPhone(auth)
    } catch (e) { setError(errorText(e)) }
  }
  const savePhone = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const phone = new FormData(event.currentTarget).get('phone')
    try {
      await api('/auth/me/phone', { method: 'POST', body: JSON.stringify({ phone }), headers: { Authorization: `Bearer ${needsPhone!.accessToken}` } })
      onSuccess(needsPhone!)
    } catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    const payload = mode === 'login' ? { email: form.get('email'), password: form.get('password') }
      : { email: form.get('email'), password: form.get('password'), firstName: form.get('firstName'), lastName: form.get('lastName'), phone: form.get('phone'), role: form.get('role') }
    try { onSuccess(await api<Auth>(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: JSON.stringify(payload) })) }
    catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  if (needsPhone) return <Sheet eyebrow="One more step" title="Your mobile number" onClose={onClose}>
    {error && <div className="form-error" role="alert">{error}</div>}
    <form className="checkout-form" onSubmit={savePhone}>
      <label>Phone<input name="phone" type="tel" autoComplete="tel" required /></label>
      <button className="primary full" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Continue'}</button>
    </form>
  </Sheet>
  return <Sheet eyebrow={`Welcome to ${appName}`} title={mode === 'login' ? 'Sign in' : 'Create your account'} onClose={onClose}>
    {error && <div className="form-error" role="alert">{error}</div>}
    <form className="checkout-form" onSubmit={submit}>
      {mode === 'register' && <>
        <label>I am a<select name="role"><option value="CUSTOMER">Customer</option><option value="MERCHANT">Restaurant or grocery partner</option><option value="DRIVER">Delivery rider</option></select></label>
        <label>First name<input name="firstName" autoComplete="given-name" required /></label>
        <label>Last name<input name="lastName" autoComplete="family-name" required /></label>
        <label>Phone<input name="phone" type="tel" autoComplete="tel" required /></label>
      </>}
      {mode === 'login' ? <label>Phone or email<input name="email" autoComplete="username" required /></label>
        : <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
      <label>Password<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} /></label>
      <button className="primary full" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
    </form>
    <GoogleButton onCredential={google} />
    <button className="text-button" onClick={() => { setError(''); onModeChange(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button>
  </Sheet>
}

function VerifySheet({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null)
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const token = new FormData(event.currentTarget).get('code')
    try { await api('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }); onSuccess() }
    catch (e) { setNote({ text: errorText(e), bad: true }) }
  }
  const resend = async () => {
    try { await api('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ type: 'EMAIL_VERIFICATION' }) }); setNote({ text: 'A new code has been sent' }) }
    catch (e) { setNote({ text: errorText(e), bad: true }) }
  }
  return <Sheet eyebrow="One more step" title="Enter your 6-digit code" onClose={onClose}>
    {note && <div className={note.bad ? 'form-error' : 'notice'} role="status">{note.text}</div>}
    <form className="checkout-form" onSubmit={submit}>
      <label>Code<input className="code-input" name="code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} /></label>
      <button className="primary full" type="submit">Verify</button>
    </form>
    <button className="text-button" onClick={resend}>Send a new code</button>
  </Sheet>
}

export default App
