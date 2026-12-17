import { useCallback, useEffect, useState } from 'react'
import { errorText } from './api'

/** Runs `load` now and every 10 seconds, so order screens stay current. */
export function usePolling(load: () => Promise<void>) {
  const [error, setError] = useState('')
  const run = useCallback(async () => {
    try { await load(); setError('') } catch (e) { setError(errorText(e)) }
  }, [load])
  useEffect(() => {
    run()
    const timer = setInterval(run, 10000)
    return () => clearInterval(timer)
  }, [run])
  /** Performs an action, then reloads. */
  const act = async (action: () => Promise<unknown>) => {
    try { await action(); await run() } catch (e) { setError(errorText(e)) }
  }
  return { error, act }
}
