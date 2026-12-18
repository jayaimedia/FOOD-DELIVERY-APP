import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type Pin = { key: string; kind: 'store' | 'drop' | 'rider' | 'idle'; label: string; title: string; latitude: number; longitude: number; onPick?: () => void }

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/** All stores, drop points and riders on one OpenStreetMap map. Pins move as the feed refreshes. */
export default function LiveMap({ pins, focus }: { pins: Pin[]; focus?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef(new Map<string, L.Marker>())
  const framed = useRef(false)

  useEffect(() => {
    const created = L.map(box.current!, { scrollWheelZoom: true })
    L.tileLayer(TILES, { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(created)
    created.setView([15.9, 80.47], 11)
    map.current = created
    return () => { created.remove(); map.current = null; markers.current.clear(); framed.current = false }
  }, [])

  useEffect(() => {
    const current = map.current!
    const live = new Set(pins.map(p => p.key))
    for (const [key, marker] of markers.current) if (!live.has(key)) { marker.remove(); markers.current.delete(key) }
    for (const pin of pins) {
      const at: L.LatLngTuple = [pin.latitude, pin.longitude]
      const icon = L.divIcon({ className: `pin pin-${pin.kind}${focus === pin.key ? ' pin-focus' : ''}`, html: pin.label, iconSize: [44, 24] })
      let marker = markers.current.get(pin.key)
      if (marker) { marker.setLatLng(at); marker.setIcon(icon) }
      else { marker = L.marker(at, { icon, title: pin.title, keyboard: true }).addTo(current); markers.current.set(pin.key, marker) }
      marker.off('click'); if (pin.onPick) marker.on('click', pin.onPick)
    }
    if (!framed.current && pins.length) {
      current.fitBounds(L.latLngBounds(pins.map(p => [p.latitude, p.longitude] as L.LatLngTuple)), { padding: [40, 40], maxZoom: 15 })
      framed.current = true
    }
  }, [pins, focus])

  useEffect(() => {
    const marker = focus ? markers.current.get(focus) : undefined
    if (marker) map.current?.panTo(marker.getLatLng())
  }, [focus])

  return <div ref={box} className="live-map" role="img" aria-label={`Map with ${pins.length} pins: stores, drop points and riders`} />
}
