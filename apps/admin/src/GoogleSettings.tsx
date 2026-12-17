// The Google button on the customer sign-in. Leaving the client ID empty hides it.
import { useEffect, useState } from 'react'
import { api, send, errorText } from './api'

export default function GoogleSettings() {
  const [clientId, setClientId] = useState<string>()
  const [message, setMessage] = useState('')
  useEffect(() => { api<{ clientId: string }>('/admin/google').then(r => setClientId(r.clientId)).catch(e => setMessage(errorText(e))) }, [])
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    try { await send('PUT', '/admin/google', { clientId }); setMessage(clientId ? 'Saved. Google sign-in is on.' : 'Saved. Google sign-in is off.') }
    catch (e) { setMessage(errorText(e)) }
  }
  return <form className="card offer-form" onSubmit={save}>
    <label>Google sign-in client ID<input value={clientId ?? ''} disabled={clientId === undefined} placeholder="…apps.googleusercontent.com" autoComplete="off" onChange={e => setClientId(e.target.value)} /></label>
    <button className="primary" disabled={clientId === undefined}>Save</button>
    {message && <small role="status">{message}</small>}
    <small>From Google Cloud Console: an OAuth client ID of type "Web application" with https://oorilo.in as an authorised JavaScript origin. This is not a secret; never paste the client secret.</small>
  </form>
}
