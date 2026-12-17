import { useState } from 'react'
import { Sheet } from './Customer'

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

type Result = { place_id: number; display_name: string; lat: string; lon: string }
const short = (name: string) => name.split(',').slice(0, 2).join(',').trim()

/** Choose where to deliver: the phone's position, or an area searched on OpenStreetMap. */
export function LocationSheet({ current, onPick, onClose }: { current: Place | null; onPick: (place: Place | null) => void; onClose: () => void }) {
  const [results, setResults] = useState<Result[] | null>(null)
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
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&q=${encodeURIComponent(term)}`)
      if (!response.ok) throw new Error()
      setResults(await response.json())
    } catch { setError('Area search is not available right now. Try again in a moment.') }
    finally { setBusy('') }
  }

  return <Sheet title="Where should we deliver?" onClose={onClose}>
    <button type="button" className="primary full" onClick={locate} disabled={!!busy}>{busy === 'gps' ? 'Finding you…' : 'Use my current location'}</button>
    <form className="area-search" role="search" onSubmit={search}>
      <input type="search" name="area" placeholder="Area, street or town" aria-label="Search for an area" enterKeyHint="search" />
      <button type="submit" className="secondary" disabled={!!busy}>{busy === 'search' ? 'Searching…' : 'Search'}</button>
    </form>
    {error && <div className="form-error" role="alert">{error}</div>}
    {results && !results.length && <p className="muted">No area found. Try a nearby town or landmark.</p>}
    {results?.map(r => <button type="button" className="area-result" key={r.place_id} onClick={() => onPick({ name: short(r.display_name), latitude: Number(r.lat), longitude: Number(r.lon) })}>{r.display_name}</button>)}
    {!!results?.length && <p className="muted">Search results © OpenStreetMap contributors</p>}
    {current && <button type="button" className="text-button" onClick={() => onPick(null)}>Show all stores</button>}
  </Sheet>
}
