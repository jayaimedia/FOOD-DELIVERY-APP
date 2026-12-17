// Google's own button. Shown only when the owner has set a client ID, and not inside the Android app,
// where Google blocks this kind of sign-in.
import { useEffect, useRef, useState } from 'react'
import { api, nativePlugins } from './api'

export default function GoogleButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef(onCredential)
  latest.current = onCredential
  const [clientId, setClientId] = useState('')

  useEffect(() => {
    if (!nativePlugins()) api<{ google: string | null }>('/auth/options').then(o => setClientId(o.google || '')).catch(() => {})
  }, [])

  useEffect(() => {
    if (!clientId) return
    const draw = () => {
      const google = (window as any).google?.accounts?.id
      if (!google || !box.current) return
      google.initialize({ client_id: clientId, callback: (response: { credential: string }) => latest.current(response.credential) })
      google.renderButton(box.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(box.current.clientWidth, 400) })
    }
    if ((window as any).google?.accounts) return draw()
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = draw
    document.head.append(script)
  }, [clientId])

  return clientId ? <div className="google-button" ref={box} /> : null
}
