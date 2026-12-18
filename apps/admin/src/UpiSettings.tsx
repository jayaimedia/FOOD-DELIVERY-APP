// Where UPI payments go. Leaving the ID empty switches UPI off.
import { useEffect, useState } from 'react'
import { t } from './i18n'
import { api, send, errorText } from './api'

export default function UpiSettings() {
  const [upi, setUpi] = useState<{ upiId: string; payeeName: string }>()
  const [message, setMessage] = useState('')
  useEffect(() => { api<{ upiId: string; payeeName: string }>('/admin/payment').then(setUpi).catch(e => setMessage(errorText(e))) }, [])
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!upi || (upi.upiId && !confirm(t('Customers will pay {id}. Is every character correct?', { id: upi.upiId })))) return
    try { await send('PUT', '/admin/payment', upi); setMessage(upi.upiId ? t('Saved. UPI is on.') : t('Saved. UPI is off.')) }
    catch (e) { setMessage(errorText(e)) }
  }
  return <form className="card offer-form" onSubmit={save}>
    <label>{t('UPI ID')}<input value={upi?.upiId ?? ''} disabled={!upi} placeholder={t('name@bank')} autoComplete="off" onChange={e => setUpi({ ...upi!, upiId: e.target.value })} /></label>
    <label>{t('Name on that account')}<input value={upi?.payeeName ?? ''} disabled={!upi} maxLength={50} onChange={e => setUpi({ ...upi!, payeeName: e.target.value })} /></label>
    <button className="primary" disabled={!upi}>{t('Save UPI ID')}</button>
    {message && <small role="status">{message}</small>}
    <small>{t('Customers scan a QR code at handover and pay this ID directly. Scan one yourself and check the name before going live.')}</small>
  </form>
}
