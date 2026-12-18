import GoogleButton from './GoogleButton'
import PhoneSignIn, { type PhoneConfig } from './PhoneSignIn'
import { t } from './i18n'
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
import { Chips, type ChipItem } from './Chips'
import { SettingsSheet } from './Settings'
import { recentSearches, useFavourites } from './Saved'
import { Welcome, Splash } from './Welcome'
import { Tour, useTour } from './Tour'
import { CUSTOMER_TOUR, PARTNER_TOUR, RIDER_TOUR } from './tours'
import { Logo } from './Logo'
import { Photos } from './Photos'
import { api, session, money, errorText, nativePlugins, type Auth } from './api'
import { useBrand } from './theme'
import { Checkout, MyOrders, TrackOrder, LiveOrders, Sheet, Thumb, Empty, Skeleton, Icon, Stars } from './Customer'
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
const SEARCH_HINTS = ['biryani', 'dosa', 'milk', 'fruits', 'coffee']
// True inside the Android app (or an installed home-screen app); add ?app=1 to the address to try it in a browser.
const inApp = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  || /; wv\)/.test(navigator.userAgent) || matchMedia('(display-mode: standalone)').matches || new URLSearchParams(location.search).has('app')
const kindOf = (m: Merchant) => m.cuisineTypes?.includes('Grocery') ? 'Grocery' : 'Food'
const fee = (value?: number) => value ? t('{amount} delivery', { amount: money(value) }) : t('Free delivery')

function App() {
  const [hintAt, setHintAt] = useState(0)
  const [activeCat, setActiveCat] = useState('')
  const [cartSheet, setCartSheet] = useState(false)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setHintAt(n => (n + 1) % SEARCH_HINTS.length), 3000)
    return () => clearInterval(id)
  }, [])
  // Scroll effects: the bottom bar slips away while reading downwards, and photos drift slightly (both off with reduced motion).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    let last = window.scrollY, frame = 0
    const tick = () => {
      frame = 0
      const y = window.scrollY
      root.style.setProperty('--sy', String(Math.min(y, 400)))
      if (Math.abs(y - last) > 8) { root.classList.toggle('nav-hidden', y > last && y > 160); last = y }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(tick) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); root.classList.remove('nav-hidden') }
  }, [])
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
  const [settingsOpen, setSettingsOpen] = useState(false)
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
  const [storeFlags, setStoreFlags] = useState<string[]>([])
  const [storeSort, setStoreSort] = useState('')
  const [menuFlags, setMenuFlags] = useState<string[]>([])
  const [verifyOpen, setVerifyOpen] = useState(false)
  const [cuisine, setCuisine] = useState('')
  // Offer codes with a picture, from the admin: shown as home banner slides.
  const [offers, setOffers] = useState<{ code: string; percent: boolean; value: number; minSubtotal: number; imageKey: string }[]>([])
  useEffect(() => { api<typeof offers>('/offers').then(setOffers).catch(() => setOffers([])) }, [])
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
    setMenuFlags([]); setMerchant(item); setProducts([]); go('merchant')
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
    say(t('{name} added to your cart', { name: product.name }))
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
  const renderProduct = (product: Product) => {
    const inCart = cart.items.find(item => item.product.id === product.id)
    return <ProductCard key={product.id} product={product} closed={merchant?.isOpen === false} busy={pending === product.id}
      quantity={inCart?.quantity || 0} onAdd={() => addToCart(product)}
      onChange={quantity => inCart && updateQuantity(inCart, quantity)} onOpen={() => setDish(product)} />
  }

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
    <header className="topbar"><span className="brand">{brandMark}<span className="role-tag">{role === 'MERCHANT' ? t('Partner') : role === 'DRIVER' ? t('Rider') : t('Admin')}</span></span><div className="top-actions"><Bell /><button className="ghost" onClick={tour.show}>{t('Quick tour')}</button><button className="ghost" onClick={signOut}>{t('Sign out')}</button></div></header>
    {auth.user.status === 'PENDING_VERIFICATION'
      ? <main className="page narrow"><h2>{t('Verify your account to continue')}</h2><button className="primary" onClick={() => setVerifyOpen(true)}>{t('Enter code')}</button></main>
      : role === 'MERCHANT' ? <Partner /> : role === 'DRIVER' ? <Rider /> : <main className="page narrow"><h2>Opening the admin portal…</h2><p><a href="/admin/">{t('Continue to admin')}</a></p></main>}
    {role !== 'ADMIN' && <p className="account-links"><a href="#privacy">{t('Privacy policy')}</a> · <a href="#delete-account">{t('Delete my account')}</a></p>}
    {verifyOpen && <VerifySheet onClose={() => setVerifyOpen(false)} onSuccess={verified} />}
    {tour.open && <Tour steps={tourSteps} onClose={tour.close} />}
  </div>

  const screen: View = (view === 'merchant' && !merchant) || (view === 'order' && !order) || (view === 'track' && !trackId) || ((view === 'orders' || view === 'track' || view === 'profile') && !auth) ? 'home'
    : view === 'checkout' && !count ? 'cart' : view
  const placeCrumb: Crumb = { label: place?.name || brand.city, onClick: () => setPlaceOpen(true) }
  const crumbs: Crumb[] = [{ label: t('Home'), onClick: screen === 'home' ? undefined : goHome }, ...(
    screen === 'home' ? [placeCrumb, { label: searched ? t('Results for “{term}”', { term: searched }) : kind === 'Grocery' ? t('Grocery stores') : kind === 'Food' ? t('Places to eat') : t('Stores') }]
    : screen === 'merchant' ? [placeCrumb, { label: merchant?.name || t('Store') }]
    : screen === 'cart' ? [{ label: t('Cart') }]
    : screen === 'checkout' ? [{ label: t('Cart'), onClick: () => go('cart') }, { label: t('Checkout') }]
    : screen === 'orders' ? [{ label: t('My orders') }]
    : screen === 'track' ? [{ label: t('My orders'), onClick: () => go('orders') }, { label: t('Order tracking') }]
    : screen === 'profile' ? [{ label: t('My account') }]
    : screen === 'order' ? [{ label: t('Order placed') }] : [])]
  const ofKind = merchants.filter(store => kind === 'All' || kindOf(store) === kind)
  const cuisines = [...new Set(ofKind.flatMap(store => store.cuisineTypes || []))].filter(name => name !== 'Grocery').sort()
  const picked = cuisines.includes(cuisine) ? cuisine : ''
  const byCuisine = picked ? ofKind.filter(store => store.cuisineTypes?.includes(picked)) : ofKind
  const storeTests: Record<string, (m: Merchant) => boolean> = {
    open: m => m.isOpen !== false, rated: m => (m.rating ?? 0) >= 4, fast: m => (m.estimatedPrepTime ?? 30) <= 30, free: m => !m.deliveryFee,
  }
  const shown = byCuisine.filter(m => storeFlags.every(f => storeTests[f]?.(m) ?? true))
    .sort((a, b) => storeSort === 'rating' ? (b.rating ?? 0) - (a.rating ?? 0) : storeSort === 'fast' ? (a.estimatedPrepTime ?? 30) - (b.estimatedPrepTime ?? 30) : 0)
  const flip = (list: string[], set: (v: string[]) => void, key: string) => set(list.includes(key) ? list.filter(k => k !== key) : [...list, key])
  const storeChips: ChipItem[] = [
    { key: 'open', label: t('Open now'), on: storeFlags.includes('open'), toggle: () => flip(storeFlags, setStoreFlags, 'open') },
    { key: 'rated', label: t('Rating 4.0+'), on: storeFlags.includes('rated'), toggle: () => flip(storeFlags, setStoreFlags, 'rated') },
    { key: 'fast', label: t('Under 30 min'), on: storeFlags.includes('fast'), toggle: () => flip(storeFlags, setStoreFlags, 'fast') },
    { key: 'free', label: t('Free delivery'), on: storeFlags.includes('free'), toggle: () => flip(storeFlags, setStoreFlags, 'free') },
    { key: 'sort-rating', label: t('Top rated'), on: storeSort === 'rating', toggle: () => setStoreSort(storeSort === 'rating' ? '' : 'rating') },
    { key: 'sort-fast', label: t('Fastest'), on: storeSort === 'fast', toggle: () => setStoreSort(storeSort === 'fast' ? '' : 'fast') },
  ]
  const storeFiltered = storeFlags.length > 0 || storeSort !== ''
  const clearStoreFilters = () => { setStoreFlags([]); setStoreSort('') }
  const menuTests: Record<string, (p: Product) => boolean> = {
    under100: p => p.price <= 100, under200: p => p.price <= 200, spicy: p => !!p.isSpicy, rated: p => (p.rating ?? 0) >= 4,
  }
  const menu = products.filter(p => (!vegOnly || p.isVegetarian) && menuFlags.every(f => menuTests[f]?.(p) ?? true))
  // With no category chosen, the menu is shown in sections (one per category) and the tabs follow the scroll.
  const grouped = !selectedCategory && (merchant?.categories?.length || 0) > 1 && menu.length > 0 && menu.every(item => item.category)
  const groups = (merchant?.categories || []).map(category => ({ category, items: menu.filter(item => item.category?.id === category.id) })).filter(group => group.items.length)
  const menuChips: ChipItem[] = [
    { key: 'veg', label: t('Veg'), on: vegOnly, toggle: () => setVegOnly(!vegOnly) },
    { key: 'under100', label: t('Under ₹100'), on: menuFlags.includes('under100'), toggle: () => flip(menuFlags, setMenuFlags, 'under100') },
    { key: 'under200', label: t('Under ₹200'), on: menuFlags.includes('under200'), toggle: () => flip(menuFlags, setMenuFlags, 'under200') },
    { key: 'spicy', label: t('Spicy'), on: menuFlags.includes('spicy'), toggle: () => flip(menuFlags, setMenuFlags, 'spicy') },
    { key: 'rated', label: t('Rating 4.0+'), on: menuFlags.includes('rated'), toggle: () => flip(menuFlags, setMenuFlags, 'rated') },
  ]
  // Recommended: stores ordered from before, then ones with the same kind of food, then by rating and speed.
  const liked = new Set(merchants.filter(store => past.includes(store.id)).flatMap(store => store.cuisineTypes || []))
  const score = (store: Merchant) => (store.isOpen === false ? -100 : 0) + past.filter(id => id === store.id).length * 10
    + (store.cuisineTypes?.some(c => liked.has(c)) ? 5 : 0) + (store.rating || 0) - (store.estimatedPrepTime || 30) / 100
  const recommended = [...shown].sort((a, b) => score(b) - score(a)).slice(0, 6)
  const cartBar = count > 0 && (screen === 'home' || screen === 'merchant')
  const elsewhere = screen === 'merchant' && merchant && cartStore && cartStore.id !== merchant.id

  return <LazyMotion features={domAnimation} strict><MotionConfig reducedMotion="user"><div className={`app has-nav${cartBar ? ' has-bar' : ''}`}>
    <a className="skip" href="#content">{t('Skip to content')}</a>
    <Splash appName={brand.appName} tagline={t(brand.tagline)} />
    {welcome && !auth && <Welcome appName={brand.appName} tagline={t(brand.tagline)}
      onSignIn={() => { setAuthMode('login'); setAuthOpen(true) }} onRegister={() => { setAuthMode('register'); setAuthOpen(true) }}
      onSkip={() => { sessionStorage.setItem('oorilo-welcome', '1'); setWelcome(false) }} />}
    <header className="topbar">
      <button className="brand" onClick={goHome} aria-label={`${brand.appName} home`}>{brandMark}</button>
      <button type="button" className="location" onClick={() => setPlaceOpen(true)} aria-label={t('Delivering to {place}. Change location', { place: place?.name || brand.city })}><Icon name="pin" /><span><small>{t('Delivering to')}</small>{place?.name || brand.city}</span></button>
      {auth ? <Bell /> : <div className="bell"><button type="button" className="ghost bell-button" aria-label={t('Notifications. Sign in to see them')} onClick={openAuth}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4" /></svg></button></div>}
      <nav className="top-actions" aria-label={t('Account')}>
        <button className="cart-button" onClick={openCart}><Icon name="bag" />{t('Cart')}<b key={count}>{count}</b></button>
      </nav>
      <button type="button" className="menu-button phone-cart" onClick={openCart} aria-label={count > 0 ? t('Cart, {count} items', { count }) : t('Cart')}><Icon name="bag" />{count > 0 && <b key={count}>{count}</b>}</button>
      <button type="button" className="account-button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-label={auth ? t('Account and menu for {name}', { name: auth.user.firstName ?? '' }) : t('Account and menu')}>
        {auth?.user.firstName ? <span>{auth.user.firstName.trim().charAt(0).toUpperCase()}</span> : <Icon name="user" />}
      </button>
    </header>

    <div id="content" className="content">
      <Crumbs items={crumbs} />
      {auth?.user.status === 'PENDING_VERIFICATION' && <div className="page slim-top"><div className="notice">{t('Verify your account to order.')}<button className="text-button" onClick={() => setVerifyOpen(true)}>{t('Enter code')}</button></div></div>}

      {screen === 'home' && <main className="page">
        <h1 className="visually-hidden">{t(brand.tagline)}</h1>
        {auth?.user.role === 'CUSTOMER' && <LiveOrders onTrack={id => { setTrackId(id); go('track') }} />}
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
            placeholder={searchFocus || search ? t('Search stores, dishes or cuisines') : t('Search “{item}”', { item: SEARCH_HINTS[hintAt] })} aria-label={t('Search stores, dishes or cuisines')} enterKeyHint="search" />
          <VoiceButton onHeard={text => { recentSearches.add(text); setSearch(text); loadMerchants(text) }} />
          <button className="primary" type="submit">{t('Search')}</button>
          <Suggestions id="suggest-list" items={suggestions} active={suggestAt} onHover={setSuggestAt} onPick={pickSuggestion} />
        </form>
        {!searched && <Slider slides={[
          { kicker: brand.appName, title: t(brand.tagline), action: t('Order food'), art: 'biryani', photo: '/photos/slide-food.webp', onClick: () => { setKind('Food'); setCuisine('') } },
          ...offers.map(o => ({ kicker: t('Offer'), title: `${o.percent ? t('{value}% off', { value: o.value }) : t('{value} off', { value: money(o.value) })} · ${o.code}`, action: t('Order now'), art: 'grocery basket', photo: `/photos/banners/${o.imageKey}.webp`, onClick: () => { setKind('All'); setCuisine('') } })),
          { kicker: t('Groceries'), title: t('Daily needs from shops in your town'), action: t('Shop groceries'), art: 'grocery basket', photo: '/photos/slide-grocery.webp', onClick: () => { setKind('Grocery'); setCuisine('') } },
          { kicker: t('Work with us'), title: t('Bring {name} to your town', { name: brand.appName }), action: t('Franchise enquiry'), art: 'juice', photo: '/photos/slide-coast.webp', onClick: () => { location.hash = 'franchise' } },
          { kicker: t('Fresh today'), title: t('Fresh fish and seafood from the coast'), action: t('See seafood'), art: 'fish', photo: '/photos/banners/banner-fresh-fish.webp', onClick: () => { setKind('All'); setCuisine('Seafood') } },
          { kicker: t('Groceries'), title: t('Fruit and vegetables from the market'), action: t('Shop groceries'), art: 'grocery basket', photo: '/photos/banners/offer-fruit.webp', onClick: () => { setKind('Grocery'); setCuisine('') } },
        ]} />}
        <div className="segmented kinds" role="group" aria-label={t('Show')}>
          <i style={{ transform: `translateX(${KINDS.indexOf(kind) * 100}%)` }} />
          {KINDS.map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{t(k)}</button>)}
        </div>
        <Cuisines names={cuisines} value={picked} onChange={setCuisine} />
        {!searched && !loading && shown.length > 2 && <>
          <div className="section-head"><h2>{t('Recommended for you')}</h2></div>
          <Rail label={t('Recommended for you')}>{recommended.map((item, i) =>
            <button key={item.id} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => openMerchant(item)}>
              <Thumb className="rail-image" src={item.coverImageUrl || item.imageUrl} name={`${item.name} ${item.cuisineTypes?.join(' ') || ''}`} />
              <span className="overlay"><b>{item.name}</b><small>{item.reviewCount ? `★ ${item.rating!.toFixed(1)} (${item.reviewCount}) · ` : ''}{past.includes(item.id) ? t('You ordered here before') : item.cuisineTypes?.some(c => liked.has(c)) ? t('Like your past orders') : item.cuisineTypes?.join(' · ') || t('Local store')}</small></span>
            </button>)}
          </Rail>
          {shown.some(m => past.includes(m.id)) && <>
            <div className="section-head"><h2>{t('Order again')}</h2></div>
            <Rail label={t('Order again')}>{shown.filter(m => past.includes(m.id)).slice(0, 6).map((item, i) =>
              <button key={item.id} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => openMerchant(item)}>
                <Thumb className="rail-image" src={item.coverImageUrl || item.imageUrl} name={`${item.name} ${item.cuisineTypes?.join(' ') || ''}`} />
                <span className="overlay"><b>{item.name}</b><small>{item.reviewCount ? `★ ${item.rating!.toFixed(1)} (${item.reviewCount})` : t('You ordered here before')}</small></span>
              </button>)}
            </Rail>
          </>}
          <div className="section-head"><h2>{t('Quickest to you')}</h2></div>
          <Rail label={t('Quickest stores')}>{[...shown].sort((a, b) => Number(a.isOpen === false) - Number(b.isOpen === false) || (a.estimatedPrepTime || 30) - (b.estimatedPrepTime || 30)).slice(0, 6).map((item, i) =>
            <button key={item.id} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => openMerchant(item)}>
              <Thumb className="rail-image" src={item.coverImageUrl || item.imageUrl} name={`${item.name} ${item.cuisineTypes?.join(' ') || ''}`} />
              <span className="overlay"><b>{item.name}</b><small>{item.reviewCount ? `★ ${item.rating!.toFixed(1)} (${item.reviewCount}) · ` : ''}{item.isOpen === false ? t('Closed now') : t('{n} min', { n: item.estimatedPrepTime || 30 })} · {fee(item.deliveryFee)}</small></span>
            </button>)}
          </Rail>
        </>}
        {!searched && kind === 'All' && !loading && merchants.some(m => fav.has(m.id)) && <section aria-label={t('Your favourites')}>
          <div className="section-head"><h2>{t('Your favourites')}</h2></div>
          <div className="merchant-grid">{merchants.filter(m => fav.has(m.id)).map((item, i) => <MerchantCard key={item.id} index={i} merchant={item} onClick={() => openMerchant(item)} saved onSave={() => fav.toggle(item.id)} />)}</div>
        </section>}
        <Chips label={t('Filters')} chips={storeChips} onClear={clearStoreFilters} />
        <div className="section-head">
          <h2>{searched ? t('Results for “{term}”', { term: searched }) : place && kind === 'All' ? t('Stores near you') : kind === 'Grocery' ? t('Grocery stores') : kind === 'Food' ? t('Places to eat') : t('All stores')}</h2>
          {!loading && !homeError && <span className="muted" role="status">{shown.length === 1 ? t('1 place') : t('{n} places', { n: shown.length })}</span>}
        </div>
        {loading ? <Skeleton kind="card" count={6} />
          : homeError ? <Empty icon="alert" title={t('Could not load stores')} text={homeError}><button className="primary" onClick={() => loadMerchants(searched)}>{t('Try again')}</button></Empty>
          : !shown.length && !searched && kind === 'All' && place ? <Empty title={t('No stores near you yet')} text={t('Try another area.')}><button className="secondary" onClick={() => setPlaceOpen(true)}>{t('Change location')}</button></Empty>
          : !shown.length && !searched && kind === 'All' ? <Empty title={t('No stores yet')} text={t('Stores are joining soon. Please check back.')} />
          : !shown.length && storeFiltered ? <Empty title={t('Nothing matches yet')} text={t('No stores match these filters.')}><button className="secondary" onClick={clearStoreFilters}>{t('Clear filters')}</button></Empty>
          : !shown.length ? <Empty title={t('Nothing matches yet')} text={searched ? t('Try another name, or clear the search.') : t('No stores in this group yet.')}><button className="secondary" onClick={() => { setSearch(''); setKind('All'); setCuisine(''); loadMerchants() }}>{t('Show all stores')}</button></Empty>
          : <div className="merchant-grid">{shown.map((item, i) => <MerchantCard key={item.id} index={i} merchant={item} onClick={() => openMerchant(item)} saved={fav.has(item.id)} onSave={() => fav.toggle(item.id)} />)}</div>}
        <LoadMore show={!loading && !homeError && moreStores} onClick={() => loadMerchants(searched, savedPlace.get(), storePages + 1)} />
      </main>}

      {screen === 'merchant' && merchant && <main className="page">
        <button className="back" onClick={() => go('home')}><Icon name="back" />{t('All places')}</button>
        <section className="store-head">
          <Thumb className="store-cover" src={merchant.coverImageUrl || merchant.imageUrl} name={`${merchant.name} ${merchant.cuisineTypes?.join(' ') || ''}`} />
          <div className="store-info">
            <p className={merchant.isOpen === false ? 'badge closed' : 'badge open'}>{merchant.isOpen === false ? t('Closed now') : t('Open now')}</p>
            <h1>{merchant.name}</h1>
            <HeartButton saved={fav.has(merchant.id)} name={merchant.name} onClick={() => fav.toggle(merchant.id)} />
            {merchant.description && <p>{merchant.description}</p>}
            <p className="meta"><Stars rating={merchant.rating} count={merchant.reviewCount} /><span><Icon name="clock" />{t('{n} min', { n: merchant.estimatedPrepTime || 30 })}</span><span>{fee(merchant.deliveryFee)}</span>{!!merchant.minOrderAmount && <span>{t('Min. {amount}', { amount: money(merchant.minOrderAmount) })}</span>}</p>
          </div>
        </section>
        {elsewhere && <div className="notice conflict" role="status">
          <Icon name="alert" /><span>{t('Your cart has items from {store}. One order can come from one store.', { store: cartStore.name })}</span>
          <span><button className="chip" onClick={openCart}>{t('View cart')}</button><button className="chip" onClick={emptyCart}>{t('Clear cart')}</button></span>
        </div>}
        <div ref={menuTop} className="anchor" />
        {!!merchant.categories?.length && <nav className="category-bar" aria-label={t('Menu categories')}>
          {[{ id: '', name: t('All items') }, ...merchant.categories].map(category => <button key={category.id} className="category" aria-pressed={grouped ? activeCat === category.id : selectedCategory === category.id}
            onClick={() => {
              const target = category.id ? document.getElementById(`cat-${category.id}`) : menuTop.current
              if (grouped && target) { setActiveCat(category.id); target.scrollIntoView({ behavior: 'smooth', block: 'start' }) } else selectCategory(category.id)
            }}>{category.name}</button>)}
        </nav>}
        <h2 className="visually-hidden">{t('Menu')}</h2>
        <button type="button" className="veg-toggle" role="switch" aria-checked={vegOnly} onClick={() => setVegOnly(!vegOnly)}><i aria-hidden="true" />{t('Veg only')}</button>
        <Chips label={t('Filters')} chips={menuChips} onClear={() => { setVegOnly(false); setMenuFlags([]) }} />
        {menuLoading ? <Skeleton kind="product" count={4} />
          : menuError ? <Empty icon="alert" title={t('Could not load the menu')} text={menuError}><button className="primary" onClick={() => loadMenu(merchant.id, selectedCategory, true)}>{t('Try again')}</button></Empty>
          : !menu.length ? <Empty icon="bag" title={vegOnly && products.length ? t('No veg items here') : t('Nothing here yet')} text={vegOnly && products.length ? t('Turn off "Veg only" to see everything.') : t('This store has not added items to this section.')} />
          : grouped ? <GroupedMenu groups={groups} onActive={setActiveCat}>{renderProduct}</GroupedMenu>
          : <div className="product-grid">{menu.map(renderProduct)}</div>}
        <LoadMore show={!menuLoading && !menuError && moreMenu} onClick={() => loadMenu(merchant.id, selectedCategory, false, menuPages + 1)} />
        {!selectedCategory && !menuLoading && menu.length > 2 && <Rail key={merchant.id} label={t('Dishes from {name}', { name: merchant.name })}>
          {menu.slice(0, 10).map((item, i) => <button key={item.id} type="button" style={{ '--i': Math.min(i, 5) } as React.CSSProperties} onClick={() => setDish(item)}>
            <Thumb className="rail-image" src={item.imageUrl} name={item.name} />
            <span className="overlay"><b>{item.name}</b><small>{money(item.price)}{item.ratingCount ? ` · ★ ${item.rating!.toFixed(1)} (${item.ratingCount})` : ''}</small></span>
          </button>)}
        </Rail>}
      </main>}

      {screen === 'cart' && <CartView cart={cart} busy={pending} onBack={() => go('home')} onChange={updateQuantity} onClear={emptyCart} onCheckout={() => go('checkout')} />}

      {screen === 'checkout' && cartStore && <main className="page narrow">
        <button className="back" onClick={() => go('cart')}><Icon name="back" />{t('Back to cart')}</button>
        <Checkout items={cart.items} subtotal={total} storeName={cartStore.name} deliveryFee={cartStore.deliveryFee || 0} minOrder={cartStore.minOrderAmount || 0} opensAt={cartStore.opensAt} closesAt={cartStore.closesAt} openNow={cartStore.isOpen !== false}
          onPlaced={result => { setOrder(result); setTrackId(result.id); setCart({ items: [] }); go('track', true) }} />
      </main>}

      {screen === 'order' && order && <main className="page slim success">
        <div className="success-mark"><Icon name="check" /></div>
        <h1>{t('Order placed')}</h1>
        <p className="muted">{t('Order')}<b>#{order.orderNumber.slice(-6)}</b> · {money(order.total)}, paid on delivery. The store will accept it shortly.</p>
        <button className="primary full" onClick={() => { setTrackId(order.id); go('track') }}>{t('Track order')}</button>
        <button className="text-button" onClick={goHome}>{t('Back to stores')}</button>
      </main>}

      {screen === 'orders' && <MyOrders onBack={() => go('home')} onReordered={async missed => { await refreshCart().catch(fail); go('cart'); say(missed ? t('Added to cart. {n} not available now.', { n: missed }) : t('Added to your cart')) }} onTrack={id => { setTrackId(id); go('track') }} />}
      {screen === 'track' && <TrackOrder key={trackId} id={trackId} onBack={() => go('orders')} />}
      {screen === 'profile' && <Profile focusPassword={passwordFirst} onBack={() => go('home')} onOrders={openOrders} onSignOut={signOut} onSaved={firstName => {
        const next = { ...auth!, ...session.get()!, user: { ...auth!.user, firstName } }
        session.set(next); setAuth(next); say('Your name is saved')
      }} />}
    </div>

    {cartSheet && count > 0 && <CartSheet cart={cart} busy={pending} onChange={updateQuantity} onClose={() => setCartSheet(false)}
      onFull={() => { setCartSheet(false); openCart() }} onCheckout={() => { setCartSheet(false); go('checkout') }} />}

    <Footer />

    <AnimatePresence>
      {cartBar && <m.div className="bar-holder" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}>
        <button className="cart-bar" onClick={() => setCartSheet(true)}>
          <span key={count} className="bump"><b>{count} {count === 1 ? 'item' : 'items'}</b> · {money(total)}</span><span>View cart →</span>
        </button>
      </m.div>}
    </AnimatePresence>

    <div className="toast-region" aria-live="polite">
      {toast && <div key={toast.text} className={toast.bad ? 'toast bad' : 'toast'} role={toast.bad ? 'alert' : undefined}>
        <Icon name={toast.bad ? 'alert' : 'check'} /><span>{toast.text}</span>
        <button className="icon-button" onClick={() => setToast(null)} aria-label={t('Dismiss message')}><Icon name="close" /></button>
      </div>}
    </div>

    {menuOpen && <SideMenu title={auth?.user.firstName ? t('Hi, {name}', { name: auth.user.firstName }) : t('Welcome to {name}', { name: brand.appName })} subtitle={t(brand.tagline)} onClose={() => setMenuOpen(false)} items={[
      { icon: 'home', label: t('Home'), onClick: goHome },
      { icon: 'pin', label: t('Change location'), onClick: () => setPlaceOpen(true) },
      { icon: 'receipt', label: t('My orders'), onClick: openOrders },
      { icon: 'bag', label: t('Cart'), onClick: openCart },
      { icon: 'search', label: t('Quick tour'), onClick: tour.show },
      { icon: 'settings', label: t('Settings'), onClick: () => setSettingsOpen(true) },
      ...(auth ? [
        { icon: 'edit', label: t('Edit my details'), onClick: () => { setPasswordFirst(false); openProfile() } },
        { icon: 'lock', label: t('Change password'), onClick: () => { setPasswordFirst(true); openProfile() } },
        { icon: 'logout', label: t('Sign out'), onClick: signOut },
      ] : [
        { icon: 'user', label: t('Sign in'), onClick: () => { setAuthMode('login'); setAuthOpen(true) } },
        { icon: 'edit', label: t('Create account'), onClick: () => { setAuthMode('register'); setAuthOpen(true) } },
      ]),
    ]} />}
    {tour.open && <Tour steps={tourSteps} onClose={tour.close} />}
    {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    {conflict && <Sheet title={t('Start a new cart?')} onClose={() => setConflict(null)}>
      <p>{t('Your cart has items from {store}. To add {dish} from {from}, the current cart has to be cleared.', { store: cartStore?.name || t('another store'), dish: conflict.name, from: merchant?.name ?? '' })}</p>
      <button className="primary full" onClick={replaceCart} disabled={!!pending}>{t('Clear cart and add')}</button>
      <button className="secondary full" onClick={() => setConflict(null)}>{t('Keep my cart')}</button>
    </Sheet>}
    {dish && merchant && (() => {
      const inCart = cart.items.find(item => item.product.id === dish.id)
      return <DishSheet dish={dish} store={merchant.name} onClose={() => setDish(null)}>
        {inCart ? <Stepper name={dish.name} quantity={inCart.quantity} busy={pending === dish.id} onChange={quantity => updateQuantity(inCart, quantity)} />
          : <button className="add" disabled={merchant.isOpen === false || pending === dish.id} onClick={() => { if (!auth || (cartStore && cartStore.id !== merchant.id)) setDish(null); addToCart(dish) }}>{merchant.isOpen === false ? t('Closed') : t('Add +')}</button>}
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
      <span className={closed ? 'badge closed' : 'badge open'}>{closed ? t('Closed') : t('Open now')}{closed && merchant.opensAt && merchant.closesAt ? t(' · hours {from}–{to}', { from: merchant.opensAt, to: merchant.closesAt }) : ''}</span>
      <span className="eta">{t('{n} min', { n: merchant.estimatedPrepTime || 30 })}</span>
    </span>
    <span className="card-content">
      <span className="card-title"><b>{merchant.name}</b><Stars rating={merchant.rating} count={merchant.reviewCount} /></span>
      <span className="muted">{merchant.cuisineTypes?.join(' · ') || t('Local store')}</span>
      <span className="muted">{merchant.distance !== undefined && `${t('{n} km', { n: merchant.distance.toFixed(1) })} · `}{fee(merchant.deliveryFee)}{merchant.minOrderAmount ? t(' · Min. {amount}', { amount: money(merchant.minOrderAmount) }) : ''}</span>
    </span>
  </button><HeartButton saved={saved} name={merchant.name} onClick={onSave} /></div>
}

function HeartButton({ saved, name, onClick }: { saved: boolean; name: string; onClick: () => void }) {
  return <button type="button" className={saved ? 'heart on' : 'heart'} aria-pressed={saved} aria-label={saved ? t('Remove {name} from favourites', { name }) : t('Save {name} to favourites', { name })} onClick={onClick}><Icon name="heart" /></button>
}

function Stepper({ name, quantity, busy, onChange }: { name: string; quantity: number; busy: boolean; onChange: (quantity: number) => void }) {
  return <div className="stepper" role="group" aria-label={t('Quantity of {name}', { name })}>
    <button onClick={() => onChange(quantity - 1)} disabled={busy} aria-label={quantity === 1 ? t('Remove {name}', { name }) : t('One less {name}', { name })}>−</button>
    <span key={quantity} aria-live="polite">{quantity}</span>
    <button onClick={() => onChange(quantity + 1)} disabled={busy} aria-label={t('One more {name}', { name })}>+</button>
  </div>
}

/** Menu sections, one per category. The tab bar highlights the section that is on screen. */
function GroupedMenu({ groups, onActive, children }: { groups: { category: Category; items: Product[] }[]; onActive: (id: string) => void; children: (product: Product) => React.ReactNode }) {
  useEffect(() => {
    const seen = new Map<string, number>()
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) seen.set(entry.target.id.replace('cat-', ''), entry.isIntersecting ? entry.boundingClientRect.top : Infinity)
      const top = [...seen.entries()].filter(([, y]) => y !== Infinity).sort((a, b) => a[1] - b[1])[0]
      if (top) onActive(top[0])
    }, { rootMargin: '-130px 0px -60% 0px' })
    document.querySelectorAll('.menu-section').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [groups, onActive])
  return <>{groups.map(({ category, items }) => <section key={category.id} id={`cat-${category.id}`} className="menu-section" aria-label={category.name}>
    <h3 className="menu-section-title">{category.name}<small>{items.length}</small></h3>
    <div className="product-grid">{items.map(children)}</div>
  </section>)}</>
}

/** The cart bar opens this sheet: items with steppers, the total, and how far the minimum order is. */
function CartSheet({ cart, busy, onChange, onClose, onFull, onCheckout }: { cart: Cart; busy: string; onChange: (item: CartItem, qty: number) => void; onClose: () => void; onFull: () => void; onCheckout: () => void }) {
  const store = cart.items[0]?.product.merchant
  const total = cart.total || 0
  const min = store?.minOrderAmount || 0
  const short = Math.max(0, min - total)
  const mixed = cart.items.some(item => item.product.merchant.id !== store?.id)
  return <Sheet className="cart-sheet" title={t('Your cart')} eyebrow={store ? t('From {store}', { store: store.name }) : undefined} onClose={onClose}>
    <ul className="sheet-lines">{cart.items.map(item => <li key={item.id}>
      <span>{item.product.name}<small>{money(item.product.price)}</small></span>
      <Stepper name={item.product.name} quantity={item.quantity} busy={busy === item.product.id} onChange={qty => onChange(item, qty)} />
    </li>)}</ul>
    {min > 0 && <div className="min-progress" role="status">
      <div className="bar"><i style={{ transform: `scaleX(${Math.min(1, total / min)})` }} /></div>
      <small>{short > 0 ? t('Add {amount} more to reach the minimum order', { amount: money(short) }) : t('Minimum order reached')}</small>
    </div>}
    <div className="line grand"><span>{t('Subtotal')}</span><span>{money(total)}</span></div>
    {mixed && <div className="notice">{t('Your cart has items from more than one store. Remove some to check out.')}</div>}
    <button className="primary full" disabled={mixed || short > 0} onClick={onCheckout}>{t('Checkout')}</button>
    <button className="text-button" onClick={onFull}>{t('View full cart')}</button>
  </Sheet>
}

function ProductCard({ product, quantity, busy, closed, onAdd, onChange, onOpen }: { product: Product; quantity: number; busy: boolean; closed: boolean; onAdd: () => void; onChange: (quantity: number) => void; onOpen: () => void }) {
  return <article className={quantity ? 'product-card picked' : 'product-card'}>
    <div className="product-body">
      <div className="tags">
        {product.isVegetarian && <span className="veg">{t('Veg')}</span>}
        {product.isSpicy && <span>{t('Spicy')}</span>}
      </div>
      <h3><button type="button" className="dish-open" onClick={onOpen}>{product.name}</button></h3>
      <Stars rating={product.rating} count={product.ratingCount} />
      <b>{money(product.price)}</b>
      {product.description && <p>{product.description}</p>}
    </div>
    <div className="product-side">
      <Photos item={product} className="product-image" />
      {quantity ? <Stepper name={product.name} quantity={quantity} busy={busy} onChange={onChange} />
        : <button className="add" onClick={onAdd} disabled={busy || closed} aria-label={t('Add {name}', { name: product.name })}>{closed ? t('Closed') : busy ? t('Adding…') : t('Add +')}</button>}
    </div>
  </article>
}

function CartView({ cart, busy, onBack, onChange, onClear, onCheckout }: { cart: Cart; busy: string; onBack: () => void; onChange: (item: CartItem, qty: number) => void; onClear: () => void; onCheckout: () => void }) {
  const store = cart.items[0]?.product.merchant
  const mixed = cart.items.some(item => item.product.merchant.id !== store?.id)
  return <main className="page narrow">
    <button className="back" onClick={onBack}><Icon name="back" />{t('Keep browsing')}</button>
    <h1>{t('Your cart')}</h1>
    {!store ? <Empty icon="bag" title={t('Your cart is empty')} text={t('Add something from a store to get started.')}><button className="primary" onClick={onBack}>{t('Browse stores')}</button></Empty>
      : <div className="split">
        <section>
          <div className="cart-store"><span className="muted">{t('From {store}', { store: store.name })}</span><button className="text-button" onClick={onClear}>{t('Clear cart')}</button></div>
          {mixed && <div className="notice">{t('Your cart has items from more than one store. Remove some to check out.')}</div>}
          {cart.items.map(item => <div className="cart-item" key={item.id}>
            <Thumb className="cart-thumb" src={item.product.imageUrl} name={item.product.name} />
            <div className="cart-item-info"><h3>{item.product.name}</h3><b>{money(item.product.price * item.quantity)}</b></div>
            <Stepper name={item.product.name} quantity={item.quantity} busy={busy === item.product.id} onChange={quantity => onChange(item, quantity)} />
          </div>)}
        </section>
        <aside className="panel">
          <div className="line"><span>{t('Subtotal')}</span><span>{money(cart.total)}</span></div>
          <div className="line muted"><span>{t('Delivery, fees and tax')}</span><span>{t('Shown at checkout')}</span></div>
          <button className="primary full" onClick={onCheckout} disabled={mixed}>{t('Continue to checkout')}</button>
        </aside>
      </div>}
  </main>
}

function AuthSheet({ mode, appName, onClose, onModeChange, onSuccess }: { mode: 'login' | 'register'; appName: string; onClose: () => void; onModeChange: (mode: 'login' | 'register') => void; onSuccess: (auth: Auth) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Signed in with Google but no phone number yet: held here until there is one.
  const [needsPhone, setNeedsPhone] = useState<Auth & { user: { phone?: string | null } }>()
  // Free sign-in with a code sent by email: the main way in when the server has it switched on.
  const [codeOn, setCodeOn] = useState(false)
  const [usePassword, setUsePassword] = useState(false)
  const [codeFor, setCodeFor] = useState('')
  // Sign-in by an SMS code from Firebase: the first choice when the server has it on (not in the Android app).
  const [phoneCfg, setPhoneCfg] = useState<PhoneConfig | null>(null)
  const [via, setVia] = useState<'phone' | 'email'>('phone')
  useEffect(() => { api<{ emailCode?: boolean; phoneCode?: PhoneConfig | null }>('/auth/options').then(o => { setCodeOn(!!o.emailCode); if (o.phoneCode && !nativePlugins()) setPhoneCfg(o.phoneCode) }).catch(() => {}) }, [])
  const phoneToken = async (idToken: string, firstName?: string) => {
    onSuccess(await api<Auth>('/auth/phone', { method: 'POST', body: JSON.stringify({ idToken, firstName }) }))
  }
  const askCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const email = String(new FormData(event.currentTarget).get('email') || '').trim().toLowerCase()
    try { await api('/auth/code/request', { method: 'POST', body: JSON.stringify({ email }) }); setCodeFor(email) }
    catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  const sendCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      const auth = await api<Auth & { user: { phone?: string | null } }>('/auth/code/verify', { method: 'POST', body: JSON.stringify({ email: codeFor, code: form.get('code'), firstName: String(form.get('firstName') || '').trim() || undefined }) })
      if (auth.user.phone) onSuccess(auth); else setNeedsPhone(auth)
    } catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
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
  if (needsPhone) return <Sheet eyebrow={t('One more step')} title={t('Your mobile number')} onClose={onClose}>
    {error && <div className="form-error" role="alert">{error}</div>}
    <form className="checkout-form" onSubmit={savePhone}>
      <label>{t('Phone')}<input name="phone" type="tel" autoComplete="tel" required /></label>
      <button className="primary full" type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Continue')}</button>
    </form>
  </Sheet>
  const showPhone = !!phoneCfg && (via === 'phone' || !codeOn)
  if ((codeOn || phoneCfg) && !usePassword) return <Sheet eyebrow={t('Welcome to {name}', { name: appName })} title={t('Sign in or create account')} onClose={onClose}>
    {error && <div className="form-error" role="alert">{error}</div>}
    {showPhone && <PhoneSignIn config={phoneCfg!} onToken={phoneToken} />}
    {!showPhone && (!codeFor
      ? <form className="checkout-form" onSubmit={askCode}>
          <label>{t('Email')}<input name="email" type="email" autoComplete="email" required /></label>
          <p className="muted">{t('We will email you a 6-digit code. No password needed.')}</p>
          <button className="primary full" type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Send me a code')}</button>
        </form>
      : <form className="checkout-form" onSubmit={sendCode}>
          <p className="notice" role="status">{t('We sent a code to {email}. It works for 10 minutes.', { email: codeFor })}</p>
          <label>{t('Code')}<input className="code-input" name="code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} autoFocus /></label>
          <label>{t('Your name (if you are new here)')}<input name="firstName" autoComplete="given-name" /></label>
          <button className="primary full" type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Continue')}</button>
          <button type="button" className="text-button" onClick={() => { setCodeFor(''); setError('') }}>{t('Use a different email')}</button>
        </form>)}
    <GoogleButton onCredential={google} />
    {phoneCfg && codeOn && <button className="text-button" onClick={() => { setError(''); setVia(showPhone ? 'email' : 'phone') }}>{showPhone ? t('Use an email code instead') : t('Use my mobile number instead')}</button>}
    <button className="text-button" onClick={() => { setError(''); setUsePassword(true) }}>{t('Use a password instead')}</button>
  </Sheet>
  return <Sheet eyebrow={t('Welcome to {name}', { name: appName })} title={mode === 'login' ? t('Sign in') : t('Create your account')} onClose={onClose}>
    {error && <div className="form-error" role="alert">{error}</div>}
    <form className="checkout-form" onSubmit={submit}>
      {mode === 'register' && <>
        <label>{t('I am a')}<select name="role"><option value="CUSTOMER">{t('Customer')}</option><option value="MERCHANT">{t('Restaurant or grocery partner')}</option><option value="DRIVER">{t('Delivery rider')}</option></select></label>
        <label>{t('First name')}<input name="firstName" autoComplete="given-name" required /></label>
        <label>{t('Last name')}<input name="lastName" autoComplete="family-name" required /></label>
        <label>{t('Phone')}<input name="phone" type="tel" autoComplete="tel" required /></label>
      </>}
      {mode === 'login' ? <label>{t('Phone or email')}<input name="email" autoComplete="username" required /></label>
        : <label>{t('Email')}<input name="email" type="email" autoComplete="email" required /></label>}
      <label>{t('Password')}<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} /></label>
      <button className="primary full" type="submit" disabled={busy}>{busy ? t('Please wait…') : mode === 'login' ? t('Sign in') : t('Create account')}</button>
    </form>
    <GoogleButton onCredential={google} />
    {(codeOn || phoneCfg) && <button className="text-button" onClick={() => { setError(''); setUsePassword(false) }}>{phoneCfg ? t('Sign in with a code instead') : t('Sign in with an email code instead')}</button>}
    <button className="text-button" onClick={() => { setError(''); onModeChange(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? t('New here? Create an account') : t('Already have an account? Sign in')}</button>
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
  return <Sheet eyebrow={t('One more step')} title={t('Enter your 6-digit code')} onClose={onClose}>
    {note && <div className={note.bad ? 'form-error' : 'notice'} role="status">{note.text}</div>}
    <form className="checkout-form" onSubmit={submit}>
      <label>{t('Code')}<input className="code-input" name="code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} /></label>
      <button className="primary full" type="submit">{t('Verify')}</button>
    </form>
    <button className="text-button" onClick={resend}>{t('Send a new code')}</button>
  </Sheet>
}

export default App
