import './welcome.css'
import { useEffect, useState } from 'react'
import { t } from './i18n'

// First screen of the phone app: a still sea scene (a real photo when /photos/welcome.webp exists), with the sign-in choices on top.
// Nothing here moves except the card sliding up once (and not at all with reduced motion).
const WAVE = 'M0 60q150-50 300 0t300 0 300 0 300 0V140H0z'

export function Welcome({ appName, tagline, onSignIn, onRegister, onSkip }: { appName: string; tagline: string; onSignIn: () => void; onRegister: () => void; onSkip: () => void }) {
  return <section className="welcome" aria-label={t('Welcome to {name}', { name: appName })}>
    <div className="welcome-scene" aria-hidden="true">
      <img className="welcome-photo" src="/photos/welcome.webp" alt="" decoding="async" onError={e => e.currentTarget.remove()} />
      <div className="welcome-sun" />
      <svg className="welcome-wave w2" viewBox="0 0 1200 140" preserveAspectRatio="none"><path d={WAVE} /></svg>
      <svg className="welcome-wave w1" viewBox="0 0 1200 140" preserveAspectRatio="none"><path d={WAVE} /></svg>
    </div>
    <div className="welcome-card">
      <p className="eyebrow">{t('Welcome to')}</p>
      <h1>{appName}</h1>
      <p className="welcome-tag">{tagline}</p>
      <button type="button" className="primary full" onClick={onSignIn}>{t('Sign in')}</button>
      <button type="button" className="secondary full" onClick={onRegister}>{t('Create account')}</button>
      <button type="button" className="text-button" onClick={onSkip}>{t('Look around first')}</button>
    </div>
  </section>
}

/** A short branded opening screen, once per visit: the coastal photo, the name, then it fades away. */
export function Splash({ appName, tagline }: { appName: string; tagline: string }) {
  const [state, setState] = useState<'show' | 'leave' | 'gone'>(() => (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('oorilo-splash') ? 'gone' : 'show'))
  useEffect(() => {
    if (state === 'gone') return
    const slow = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const a = setTimeout(() => setState('leave'), slow ? 1500 : 400)
    const b = setTimeout(() => { sessionStorage.setItem('oorilo-splash', '1'); setState('gone') }, slow ? 2100 : 600)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [state === 'gone']) // eslint-disable-line react-hooks/exhaustive-deps
  if (state === 'gone') return null
  return <div className={`splash${state === 'leave' ? ' leave' : ''}`} role="presentation" aria-hidden="true">
    <img className="splash-photo" src="/photos/welcome.webp" alt="" decoding="async" onError={e => e.currentTarget.remove()} />
    <div className="splash-mark"><b>{appName}</b><span>{tagline}</span></div>
  </div>
}
