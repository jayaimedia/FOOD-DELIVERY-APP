// Suggestions under the search box: stores, dishes and cuisines that match what is typed.
import { useEffect, useRef, useState } from 'react'
import { t } from './i18n'
import { api, money } from './api'
import { recentSearches, useRecentSearches } from './Saved'

export type SuggestStore = {
  id: string; name: string; cuisineTypes?: string[]; rating?: number; reviewCount?: number; imageUrl?: string; coverImageUrl?: string; logoUrl?: string
  deliveryFee?: number; minOrderAmount?: number; estimatedPrepTime?: number; opensAt?: string; closesAt?: string; isOpen?: boolean; address?: string; description?: string
}
export type Item =
  | { kind: 'store'; key: string; store: SuggestStore }
  | { kind: 'dish'; key: string; name: string; price: number; store: SuggestStore; image?: string | null; veg?: boolean }
  | { kind: 'cuisine'; key: string; name: string }
  | { kind: 'text'; key: string; text: string }
  | { kind: 'recent'; key: string; text: string }
type Found = { stores: SuggestStore[]; dishes: { id: string; name: string; price: number; imageUrl?: string | null; isVegetarian?: boolean; store: SuggestStore }[]; cuisines: string[] }

/** Fetches suggestions 200 ms after typing stops. Returns the rows to show, in order. */
export function useSuggestions(q: string, place: { latitude: number; longitude: number } | null, on: boolean) {
  const [found, setFound] = useState<Found | null>(null)
  const turn = useRef(0)
  const text = q.trim()
  const recent = useRecentSearches()
  useEffect(() => {
    if (!on || !text) { setFound(null); return }
    const mine = ++turn.current
    const timer = setTimeout(async () => {
      try {
        const where = place ? `&latitude=${place.latitude}&longitude=${place.longitude}` : ''
        const result = await api<Found>(`/search/suggest?q=${encodeURIComponent(text.slice(0, 40))}${where}`)
        if (mine === turn.current) setFound(result)
      } catch { if (mine === turn.current) setFound(null) }
    }, 200)
    return () => clearTimeout(timer)
  }, [text, on, place?.latitude, place?.longitude])

  const items: Item[] = []
  if (on && !text) for (const r of recent) items.push({ kind: 'recent', key: `r-${r}`, text: r })
  if (on && text) {
    for (const c of found?.cuisines ?? []) items.push({ kind: 'cuisine', key: `c-${c}`, name: c })
    for (const s of found?.stores ?? []) items.push({ kind: 'store', key: `s-${s.id}`, store: s })
    for (const d of found?.dishes ?? []) items.push({ kind: 'dish', key: `d-${d.id}`, name: d.name, price: d.price, store: d.store, image: d.imageUrl, veg: d.isVegetarian })
    items.push({ kind: 'text', key: 'text', text })
  }
  return items
}

const LABEL = { cuisine: 'Cuisine', store: 'Store', dish: 'Dish', text: '', recent: '' }

export function Suggestions({ id, items, active, onPick, onHover }: { id: string; items: Item[]; active: number; onPick: (item: Item) => void; onHover: (i: number) => void }) {
  if (!items.length) return null
  const recents = items[0].kind === 'recent'
  return <ul className="suggest" id={id} role="listbox" aria-label={recents ? 'Recent searches' : t('Search suggestions')} onMouseDown={e => e.preventDefault()}>
    {recents && <li className="suggest-head" role="presentation"><span>{t('Recent searches')}</span><button type="button" onClick={() => recentSearches.clear()}>{t('Clear')}</button></li>}
    {items.map((item, i) => <li key={item.key} id={`${id}-${i}`} role="option" aria-selected={i === active} className={`suggest-row ${item.kind}${i === active ? ' on' : ''}`} onMouseEnter={() => onHover(i)} onClick={() => onPick(item)}>
      {item.kind === 'recent'
        ? <><svg viewBox="0 0 24 24" aria-hidden="true" className="suggest-icon"><path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2" /></svg><span className="suggest-main"><b>{item.text}</b></span><button type="button" className="suggest-x" aria-label={t('Remove {name}', { name: item.text })} onClick={e => { e.stopPropagation(); recentSearches.remove(item.text) }}>×</button></>
        : item.kind === 'text'
        ? <><svg viewBox="0 0 24 24" aria-hidden="true" className="suggest-icon"><path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /></svg><span className="suggest-main"><b>Search for “{item.text}”</b></span></>
        : item.kind === 'cuisine'
          ? <><span className="suggest-thumb cuisine" aria-hidden="true">{item.name.charAt(0)}</span><span className="suggest-main"><b>{item.name}</b><small>{t(LABEL.cuisine)}</small></span></>
          : <>
            <span className="suggest-thumb" aria-hidden="true">{(item.kind === 'dish' ? item.image : item.store.logoUrl || item.store.imageUrl || item.store.coverImageUrl)
              ? <img src={(item.kind === 'dish' ? item.image : item.store.logoUrl || item.store.imageUrl || item.store.coverImageUrl)!} alt="" loading="lazy" />
              : (item.kind === 'dish' ? item.name : item.store.name).charAt(0)}</span>
            <span className="suggest-main">
              <b>{item.kind === 'dish' ? item.name : item.store.name}</b>
              <small>{item.kind === 'dish' ? `${t('Dish')} · ${money(item.price)} · ${item.store.name}` : `${t('Store')}${item.store.cuisineTypes?.length ? ` · ${item.store.cuisineTypes.slice(0, 2).join(', ')}` : ''}${item.store.reviewCount ? ` · ★ ${item.store.rating?.toFixed(1)}` : ''}${item.store.isOpen === false ? ` · ${t('Closed now')}` : ''}`}</small>
            </span>
          </>}
    </li>)}
  </ul>
}
