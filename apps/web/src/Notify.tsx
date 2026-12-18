// "Turn on order alerts": asks the browser for permission and tells the server about this device.
import { useEffect, useState } from 'react'
import { t } from './i18n'
import { api, send, errorText } from './api'

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function subscribe() {
  const registration = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const { key } = await api<{ key: string }>('/push/key')
  const bytes = Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
  const current = await registration.pushManager.getSubscription()
  const subscription = current ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  await send('POST', '/push/subscribe', subscription.toJSON())
}

/** On sign-out, so the next person on this device does not get the last one's alerts. */
export async function stopAlerts() {
  if (!supported()) return
  const registration = await navigator.serviceWorker.getRegistration()
  await (await registration?.pushManager.getSubscription())?.unsubscribe()
}

export default function Notify() {
  const [state, setState] = useState<'checking' | 'off' | 'on'>('checking')
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!supported()) return
    // Already allowed and subscribed: re-register for whoever is signed in now.
    navigator.serviceWorker.getRegistration().then(r => r?.pushManager.getSubscription()).then(async found => {
      if (found && Notification.permission === 'granted') { await subscribe(); setState('on') } else setState('off')
    }).catch(() => setState('off'))
  }, [])
  if (!supported() || state !== 'off') return null
  const turnOn = async () => {
    setProblem('')
    try {
      if (await Notification.requestPermission() !== 'granted') return setProblem('Notifications are blocked. Allow them in your browser settings.')
      await subscribe(); setState('on')
    } catch (error) { setProblem(errorText(error)) }
  }
  return <div className="notify">
    <button type="button" className="ghost" onClick={turnOn}>{t('Also alert me when the app is closed')}</button>
    {problem && <p className="alert" role="alert">{problem}</p>}
  </div>
}
