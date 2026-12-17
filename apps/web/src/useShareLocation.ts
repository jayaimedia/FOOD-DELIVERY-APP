import { useEffect, useState } from 'react'
import { send } from './api'

/** While a trip is under way, sends the rider's position at most every 10 seconds. */
export function useShareLocation(orderId: string | null) {
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!orderId) return
    let last = 0
    const watch = navigator.geolocation.watchPosition(p => {
      setProblem('')
      if (Date.now() - last < 10000) return
      last = Date.now()
      send('POST', `/orders/${orderId}/driver-location`, {
        latitude: p.coords.latitude, longitude: p.coords.longitude,
      }).catch(() => { last = 0 })
    }, () => setProblem('Allow location access so the customer can follow you.'), { enableHighAccuracy: true, maximumAge: 5000 })
    // Keeps the screen on where the browser supports it; sharing stops if the screen sleeps.
    let lock: { release: () => Promise<void> } | undefined
    const stayAwake = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((l: typeof lock) => { lock = l }).catch(() => {}) }
    stayAwake()
    document.addEventListener('visibilitychange', stayAwake)
    return () => {
      navigator.geolocation.clearWatch(watch)
      document.removeEventListener('visibilitychange', stayAwake)
      lock?.release().catch(() => {})
      setProblem('')
    }
  }, [orderId])
  return problem
}
