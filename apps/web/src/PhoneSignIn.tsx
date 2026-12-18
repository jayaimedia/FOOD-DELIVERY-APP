// "Sign in with your mobile number": Firebase sends the SMS code and checks it; our server then checks Firebase's proof.
// Shown only when the server has Firebase switched on, and not inside the Android app (Firebase's robot check needs a normal browser page).
// The Firebase code is loaded only when someone opens this, so the rest of the site stays light.
import { useRef, useState } from 'react'
import { t } from './i18n'
import { errorText } from './api'

export type PhoneConfig = { apiKey: string; appId: string; projectId: string; authDomain: string }

export default function PhoneSignIn({ config, onToken }: { config: PhoneConfig; onToken: (idToken: string, firstName?: string) => Promise<void> }) {
  const [number, setNumber] = useState('')
  const [sent, setSent] = useState<{ confirm: (code: string) => Promise<{ user: { getIdToken: () => Promise<string> } }> } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const verifier = useRef<{ clear: () => void } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const askCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const local = number.replace(/\D/g, '').slice(-10)
    try {
      if (!/^[6-9]\d{9}$/.test(local)) throw new Error(t('Enter a 10-digit mobile number'))
      const [{ initializeApp, getApps }, { getAuth, RecaptchaVerifier, signInWithPhoneNumber }] = await Promise.all([import('firebase/app'), import('firebase/auth')])
      const app = getApps()[0] || initializeApp(config)
      const auth = getAuth(app)
      auth.languageCode = document.documentElement.lang || 'en'
      // Firebase refuses to draw its robot check twice in one element, so every try gets a new one.
      verifier.current?.clear()
      box.current!.replaceChildren()
      const spot = document.createElement('div')
      box.current!.append(spot)
      const robot = new RecaptchaVerifier(auth, spot, { size: 'invisible' })
      verifier.current = robot
      setSent(await signInWithPhoneNumber(auth, `+91${local}`, robot))
    } catch (e) {
      verifier.current?.clear(); verifier.current = null
      const code = (e as { code?: string }).code || ''
      if (code) console.error('Phone sign-in could not send the code:', code, e)
      setError(code === 'auth/too-many-requests' ? t('Too many tries. Please wait a while and try again.')
        : code === 'auth/invalid-phone-number' ? t('Enter a 10-digit mobile number')
        : code ? `${t('We could not send the code. Please try again in a moment.')} (${code})` : errorText(e))
    } finally { setBusy(false) }
  }

  const checkCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      const { user } = await sent!.confirm(String(form.get('code') || '').trim())
      await onToken(await user.getIdToken(), String(form.get('firstName') || '').trim() || undefined)
    } catch (e) {
      const code = (e as { code?: string }).code || ''
      setError(code === 'auth/invalid-verification-code' ? t('That code is not right. Check it and try again.')
        : code === 'auth/code-expired' ? t('That code has expired. Ask for a new one.') : errorText(e))
    } finally { setBusy(false) }
  }

  return <div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {!sent
      ? <form className="checkout-form" onSubmit={askCode}>
          <label>{t('Mobile number')}<input name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="98765 43210" value={number} onChange={e => setNumber(e.target.value)} required /></label>
          <p className="muted">{t('We will text you a 6-digit code. No password needed.')}</p>
          <button className="primary full" type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Send me a code')}</button>
        </form>
      : <form className="checkout-form" onSubmit={checkCode}>
          <p className="notice" role="status">{t('We sent a code to {email}. It works for 10 minutes.', { email: `+91 ${number.replace(/\D/g, '').slice(-10)}` })}</p>
          <label>{t('Code')}<input className="code-input" name="code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} autoFocus /></label>
          <label>{t('Your name (if you are new here)')}<input name="firstName" autoComplete="given-name" /></label>
          <button className="primary full" type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Continue')}</button>
          <button type="button" className="text-button" onClick={() => { setSent(null); setError('') }}>{t('Use a different number')}</button>
        </form>}
    <div ref={box} />
  </div>
}
