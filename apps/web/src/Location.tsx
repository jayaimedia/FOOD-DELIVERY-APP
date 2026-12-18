import { PLACE_SEARCH } from './maps'
import { useEffect, useState } from 'react'
import { Sheet, Icon } from './Customer'
import { api, send } from './api'

export type Place = { name: string; latitude: number; longitude: number }
const KEY = 'oorilo-place'

export const savedPlace = {
  get(): Place | null {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || 'null')
      return typeof p?.latitude === 'number' && typeof p?.longitude === 'number' ? p : null
    } catch { return null }
  },
  set(place: Place | null) { place ? localStorage.setItem(KEY, JSON.stringify(place)) : localStorage.removeItem(KEY) },
}

type Town = { name: string; latitude: number; longitude: number }
type Areas = { radiusKm: number; areas: Town[] }
const kmBetween = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const rad = (d: number) => d * Math.PI / 180, dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

type Result = { place_id: number; display_name: string; lat: string; lon: string }
const short = (name: string) => name.split(',').slice(0, 2).join(',').trim()

/** Choose where to deliver: the phone's position, or an area searched on OpenStreetMap. */
export function LocationSheet({ current, onPick: choose, onClose }: { current: Place | null; onPick: (place: Place | null) => void; onClose: () => void }) {
  const [results, setResults] = useState<Result[] | null>(null)
  const [areas, setAreas] = useState<Areas | null>(null)
  const [typed, setTyped] = useState('')
  const [soon, setSoon] = useState('')
  useEffect(() => { api<Areas>('/service-areas').then(setAreas).catch(() => {}) }, [])
  // A place further than our delivery radius from every town is "coming soon", and the admin is told.
  const onPick = (place: Place | null) => {
    if (place && areas) {
      const nearest = Math.min(...areas.areas.map(town => kmBetween(place, town)))
      if (nearest > areas.radiusKm) {
        setBusy(''); setSoon(place.name)
        void send('POST', '/service-areas/outside', { name: place.name, latitude: place.latitude, longitude: place.longitude }).catch(() => {})
        return
      }
    }
    choose(place)
  }
  const towns = (areas?.areas ?? []).filter(town => town.name.toLowerCase().includes(typed.trim().toLowerCase()))
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const locate = () => {
    setBusy('gps'); setError('')
    navigator.geolocation.getCurrentPosition(
      p => onPick({ name: 'My current location', latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => { setBusy(''); setError('Could not get your location. Search for your area instead.') },
      { timeout: 15000 })
  }

  // Searches only when asked, never while typing: the free map service requires that.
  const search = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const term = String(new FormData(event.currentTarget).get('area') ?? '').trim()
    if (!term) return
    setBusy('search'); setError('')
    try {
      const response = await fetch(PLACE_SEARCH + encodeURIComponent(term))
      if (!response.ok) throw new Error()
      setResults(await response.json())
    } catch { setError('Area search is not available right now. Try again in a moment.') }
    finally { setBusy('') }
  }

  return <Sheet title="Where should we deliver?" onClose={onClose}>
    <button type="button" className="primary full" onClick={locate} disabled={!!busy}>{busy === 'gps' ? 'Finding you…' : 'Use my current location'}</button>
    <form className="area-search" role="search" onSubmit={search}>
      <input type="search" name="area" value={typed} onChange={e => { setTyped(e.target.value); setSoon('') }} placeholder="Area, street or town" aria-label="Search for an area" enterKeyHint="search" />
      <button type="submit" className="secondary" disabled={!!busy}>{busy === 'search' ? 'Searching…' : 'Search'}</button>
    </form>
    {soon && <div className="soon" role="status"><Icon name="pin" /><div><b>Coming soon to {soon === 'My current location' ? 'your area' : soon}</b><p>We do not deliver there yet. We have let our team know you are waiting. For now, pick one of our towns.</p></div></div>}
    {!!towns.length && <div className="towns"><p className="muted">{typed.trim() ? 'Our towns' : 'We deliver in'}</p>
      <div className="town-list">{towns.map(town => <button type="button" className="chip" key={town.name} onClick={() => choose({ name: town.name, latitude: town.latitude, longitude: town.longitude })}>{town.name}</button>)}</div></div>}
    {error && <div className="form-error" role="alert">{error}</div>}
    {results && !results.length && <p className="muted">No area found. Try a nearby town or landmark.</p>}
    {results?.map(r => <button type="button" className="area-result" key={r.place_id} onClick={() => onPick({ name: short(r.display_name), latitude: Number(r.lat), longitude: Number(r.lon) })}>{r.display_name}</button>)}
    {!!results?.length && <p className="muted">Search results © OpenStreetMap contributors</p>}
    {current && <button type="button" className="text-button" onClick={() => onPick(null)}>Show all stores</button>}
  </Sheet>
}
