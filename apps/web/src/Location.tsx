import { PLACE_SEARCH, PLACE_NAME } from './maps'
import { t } from './i18n'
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

/** Reads the phone's GPS, then asks OpenStreetMap what the spot is called (one request, only when the person asks). */
export async function detectPlace(): Promise<Place> {
  const here = await new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'))
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 })
  })
  const { latitude, longitude } = here.coords
  let name = 'My current location'
  try {
    const response = await fetch(`${PLACE_NAME}&lat=${latitude}&lon=${longitude}`)
    if (response.ok) {
      const a = (await response.json()).address ?? {}
      const area = a.suburb || a.neighbourhood || a.quarter || a.village || a.hamlet || a.city_district
      const town = a.city || a.town || a.village || a.county
      name = [area, town].filter((v, i, all) => v && all.indexOf(v) === i).join(', ') || name
    }
  } catch { /* keep the plain name */ }
  return { name, latitude, longitude }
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

  const locate = async () => {
    setBusy('gps'); setError('')
    try { onPick(await detectPlace()) }
    catch (e) {
      setBusy('')
      const denied = (e as GeolocationPositionError)?.code === 1
      setError(denied ? t('Location is blocked. Allow it in your browser or phone settings, or search for your area below.') : t('Could not get your location. Search for your area instead.'))
    }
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

  return <Sheet title={t('Where should we deliver?')} onClose={onClose}>
    <button type="button" className="primary full detect" onClick={locate} disabled={!!busy}><Icon name="pin" /><span>{busy === 'gps' ? t('Finding you…') : 'Detect current location'}<small>{t('Using GPS')}</small></span></button>
    <form className="area-search" role="search" onSubmit={search}>
      <input type="search" name="area" value={typed} onChange={e => { setTyped(e.target.value); setSoon('') }} placeholder={t('Area, street or town')} aria-label={t('Search for an area')} enterKeyHint="search" />
      <button type="submit" className="secondary" disabled={!!busy}>{busy === 'search' ? t('Searching…') : 'Search'}</button>
    </form>
    {soon && <div className="soon" role="status"><Icon name="pin" /><div><b>{t('Coming soon to {place}', { place: soon === 'My current location' ? t('your area') : soon })}</b><p>{t('We do not deliver there yet. We have let our team know you are waiting. For now, pick one of our towns.')}</p></div></div>}
    {!!towns.length && <div className="towns"><p className="muted">{typed.trim() ? t('Our towns') : t('We deliver in')}</p>
      <div className="town-list">{towns.map(town => <button type="button" className="chip" key={town.name} onClick={() => choose({ name: town.name, latitude: town.latitude, longitude: town.longitude })}>{town.name}</button>)}</div></div>}
    {error && <div className="form-error" role="alert">{error}</div>}
    {results && !results.length && <p className="muted">{t('No area found. Try a nearby town or landmark.')}</p>}
    {results?.map(r => <button type="button" className="area-result" key={r.place_id} onClick={() => onPick({ name: short(r.display_name), latitude: Number(r.lat), longitude: Number(r.lon) })}>{r.display_name}</button>)}
    {!!results?.length && <p className="muted">{t('Search results © OpenStreetMap contributors')}</p>}
    {current && <button type="button" className="text-button" onClick={() => onPick(null)}>{t('Show all stores')}</button>}
  </Sheet>
}
