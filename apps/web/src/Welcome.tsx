import './welcome.css'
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
