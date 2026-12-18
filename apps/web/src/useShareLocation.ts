import { useEffect, useState } from 'react'
import { nativePlugins, postInBackground } from './api'

/** While a trip is under way, sends the rider's position at most every 10 seconds. */
export function useShareLocation(orderId: string | null) {
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!orderId) return
    let last = 0
    let waiting: ReturnType<typeof setTimeout> | undefined
    const allow = 'Allow location access so the customer can follow you.'
    const send = ({ latitude, longitude }: { latitude: number; longitude: number }) => {
      last = Date.now()
      postInBackground(`/orders/${orderId}/driver-location`, { latitude, longitude }).catch(() => { last = 0 })
    }
    // At most one position every 10 seconds, but the newest one is never dropped: if it comes too soon it is sent when the 10 seconds are up.
    const share = (here: { latitude: number; longitude: number }) => {
      setProblem('')
      clearTimeout(waiting)
      const wait = 10000 - (Date.now() - last)
      if (wait <= 0) send(here)
      else waiting = setTimeout(() => send(here), wait)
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
      clearTimeout(waiting)
      stop()
      document.removeEventListener('visibilitychange', stayAwake)
      lock?.release().catch(() => {})
      setProblem('')
    }
  }, [orderId])
  return problem
}
