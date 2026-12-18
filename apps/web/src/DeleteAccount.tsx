// The "Delete account" page: the app stores need it reachable inside the app and by web address.
import { useState } from 'react'
import { t } from './i18n'
import { send, session, errorText } from './api'
import { stopAlerts } from './Notify'
import GoogleButton from './GoogleButton'

export default function DeleteAccount({ app }: { app: string }) {
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const signedIn = !!session.get()

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    remove({ password: String(new FormData(event.currentTarget).get('password')) })
  }
  const remove = async (proof: { password: string } | { credential: string }) => {
    if (!confirm('Delete your account for good? This cannot be undone.')) return
    setBusy(true); setProblem('')
    try {
      await send('POST', '/auth/me/delete', proof)
      await stopAlerts().catch(() => {})
      session.clear(); setDone(true)
    } catch (error) { setProblem(errorText(error)) } finally { setBusy(false) }
  }

  if (done) return <div className="panel"><p>Your {app} account is deleted.</p><a className="primary" href="/">{t('Go to the home page')}</a></div>
  return <>
    <p>Deleting your {app} account removes your name, email, phone number, saved addresses, cart and alerts. A store is taken offline.</p>
    <p>{t('We keep past orders and their amounts for accounting, without your contact details. Copies in backups are removed within a week.')}</p>
    {signedIn ? <><form className="panel checkout-form" onSubmit={submit}>
      <label>{t('Your password')}<input name="password" type="password" required autoComplete="current-password" /></label>
      {problem && <div className="form-error" role="alert">{problem}</div>}
      <button className="primary" type="submit" disabled={busy}>{busy ? t('Deleting…') : 'Delete my account'}</button>
    </form>
    <GoogleButton onCredential={credential => remove({ credential })} /></> : <p>Sign in on the <a href="/">home page</a>, then open this page again. If you cannot sign in, <a href="#contact">send us a message</a> from the phone or email on the account and ask us to delete it.</p>}
  </>
}
