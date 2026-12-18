import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MAP_CREDIT, MAP_TILES } from './maps'

export type Pin = { id: 'store' | 'home' | 'rider'; label: string; latitude: number; longitude: number }

/** Store, drop point and rider on an OpenStreetMap map. */
export default function LiveMap({ pins, line }: { pins: Pin[]; line?: [number, number][] }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef(new Map<string, L.Marker>())
  const framed = useRef('')
  const route = useRef<L.Polyline | null>(null)

  useEffect(() => {
    const created = L.map(box.current!, { scrollWheelZoom: false })
    L.tileLayer(MAP_TILES, { maxZoom: 19, attribution: MAP_CREDIT }).addTo(created)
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

  // A straight dashed line from where the order is to where it is going (not a road route).
  useEffect(() => {
    route.current?.remove(); route.current = null
    if (line && line.length > 1 && map.current) route.current = L.polyline(line, { color: '#0e6e78', weight: 3, dashArray: '6 8', opacity: .8 }).addTo(map.current)
  }, [line])

  return <div ref={box} className="live-map" role="img" aria-label={`Map showing ${pins.map(p => p.label).join(', ')}`} />
}
