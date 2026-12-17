import { useCallback, useEffect, useState } from 'react'
import { errorText } from './api'

/** Runs `load` now and every 10 seconds, so order screens stay current; every 30 while out of sight. */
export function usePolling(load: () => Promise<void>) {
  const [error, setError] = useState('')
  const run = useCallback(async () => {
    try { await load(); setError('') } catch (e) { setError(errorText(e)) }
  }, [load])
  useEffect(() => {
    run()
    let skipped = 0
    const timer = setInterval(() => { if (document.hidden && ++skipped < 3) return; skipped = 0; run() }, 10000)
    const back = () => { if (!document.hidden) run() }
    document.addEventListener('visibilitychange', back)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back) }
  }, [run])
  /** Performs an action, then reloads. */
  const act = async (action: () => Promise<unknown>) => {
    try { await action(); await run() } catch (e) { setError(errorText(e)) }
  }
  return { error, act }
}

/** A section tab that the phone's Back button understands. */
export function useHistoryTab<T extends string>(initial: T): [T, (next: T) => void] {
  const [tab, setTab] = useState<T>(initial)
  useEffect(() => {
    const back = (event: PopStateEvent) => setTab((event.state?.tab as T) || initial)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [initial])
  return [tab, next => {
    if (next === tab) return
    window.history.pushState({ ...window.history.state, tab: next }, '')
    setTab(next)
  }]
}
