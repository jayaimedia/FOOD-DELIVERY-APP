// Where UPI payments go. Leaving the ID empty switches UPI off.
import { useEffect, useState } from 'react'
import { api, send, errorText } from './api'

export default function UpiSettings() {
  const [upi, setUpi] = useState<{ upiId: string; payeeName: string }>()
  const [message, setMessage] = useState('')
  useEffect(() => { api<{ upiId: string; payeeName: string }>('/admin/payment').then(setUpi).catch(e => setMessage(errorText(e))) }, [])
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!upi || (upi.upiId && !confirm(`Customers will pay ${upi.upiId}. Is every character correct?`))) return
    try { await send('PUT', '/admin/payment', upi); setMessage(upi.upiId ? 'Saved. UPI is on.' : 'Saved. UPI is off.') }
    catch (e) { setMessage(errorText(e)) }
  }
  return <form className="card offer-form" onSubmit={save}>
    <label>UPI ID<input value={upi?.upiId ?? ''} disabled={!upi} placeholder="name@bank" autoComplete="off" onChange={e => setUpi({ ...upi!, upiId: e.target.value })} /></label>
    <label>Name on that account<input value={upi?.payeeName ?? ''} disabled={!upi} maxLength={50} onChange={e => setUpi({ ...upi!, payeeName: e.target.value })} /></label>
    <button className="primary" disabled={!upi}>Save UPI ID</button>
    {message && <small role="status">{message}</small>}
    <small>Customers scan a QR code at handover and pay this ID directly. Scan one yourself and check the name before going live.</small>
  </form>
}
