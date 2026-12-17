import { useEffect, useState } from 'react'
import { nativePlugins, postInBackground } from './api'

/** While a trip is under way, sends the rider's position at most every 10 seconds. */
export function useShareLocation(orderId: string | null) {
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!orderId) return
    let last = 0
    const allow = 'Allow location access so the customer can follow you.'
    const share = ({ latitude, longitude }: { latitude: number; longitude: number }) => {
      setProblem('')
      if (Date.now() - last < 10000) return
      last = Date.now()
      postInBackground(`/orders/${orderId}/driver-location`, { latitude, longitude }).catch(() => { last = 0 })
    }
    // In the Android app a service with its own notification keeps going with the screen off.
    const tracker = nativePlugins()?.BackgroundGeolocation
    let stop: () => void
    if (tracker) {
      const id = Promise.resolve<string>(tracker.addWatcher(
        { backgroundTitle: 'OORILO delivery in progress', backgroundMessage: 'Sharing your location with the customer until you deliver.', distanceFilter: 10 },
        (location?: { latitude: number; longitude: number }, error?: unknown) => { if (error) setProblem(allow); else if (location) share(location) },
      ))
      stop = () => { id.then(value => tracker.removeWatcher({ id: value })).catch(() => {}) }
    } else {
      const watch = navigator.geolocation.watchPosition(p => share(p.coords), () => setProblem(allow), { enableHighAccuracy: true, maximumAge: 5000 })
      stop = () => navigator.geolocation.clearWatch(watch)
    }
    // In a browser sharing stops if the screen sleeps, so keep it on where that is supported.
    let lock: { release: () => Promise<void> } | undefined
    const stayAwake = () => { if (!tracker && !document.hidden) (navigator as any).wakeLock?.request('screen').then((l: typeof lock) => { lock = l }).catch(() => {}) }
    stayAwake()
    document.addEventListener('visibilitychange', stayAwake)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', stayAwake)
      lock?.release().catch(() => {})
      setProblem('')
    }
  }, [orderId])
  return problem
}
