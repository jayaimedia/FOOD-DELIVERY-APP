import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type Pin = { id: 'store' | 'home' | 'rider'; label: string; latitude: number; longitude: number }

/** Store, drop point and rider on an OpenStreetMap map. */
export default function LiveMap({ pins }: { pins: Pin[] }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef(new Map<string, L.Marker>())
  const framed = useRef('')

  useEffect(() => {
    const created = L.map(box.current!, { scrollWheelZoom: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(created)
    map.current = created
    return () => { created.remove(); map.current = null; markers.current.clear(); framed.current = '' }
  }, [])

  useEffect(() => {
    const current = map.current!
    for (const pin of pins) {
      const at: L.LatLngTuple = [pin.latitude, pin.longitude]
      const marker = markers.current.get(pin.id)
      if (marker) marker.setLatLng(at)
      else markers.current.set(pin.id, L.marker(at, { icon: L.divIcon({ className: `map-pin map-${pin.id}`, html: pin.label, iconSize: [56, 24] }) }).addTo(current))
    }
    // Frame everything once, and again when the rider first appears; after that leave the view alone.
    const shown = pins.map(p => p.id).join()
    if (pins.length && framed.current !== shown) {
      current.fitBounds(L.latLngBounds(pins.map(p => [p.latitude, p.longitude] as L.LatLngTuple)), { padding: [40, 40], maxZoom: 16 })
      framed.current = shown
    }
  }, [pins])

  return <div ref={box} className="live-map" role="img" aria-label={`Map showing ${pins.map(p => p.label).join(', ')}`} />
}
