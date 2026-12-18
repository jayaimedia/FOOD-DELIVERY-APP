import { FoodArt } from './art'
import './welcome.css'

// First screen of the phone app: a moving sea, sun and floating food, with the sign-in choices on top.
const WAVE = 'M0 60q150-50 300 0t300 0 300 0 300 0 300 0 300 0 300 0 300 0V140H0z'
const FLOATERS = [
  { name: 'fish seafood', style: { left: '6%', top: '12%', '--s': '5.5rem', '--d': '7s', '--t': '0s' } },
  { name: 'grocery basket', style: { right: '7%', top: '9%', '--s': '5rem', '--d': '8s', '--t': '-2s' } },
  { name: 'biryani', style: { left: '38%', top: '3%', '--s': '4.25rem', '--d': '9s', '--t': '-4s' } },
  { name: 'juice', style: { right: '24%', top: '30%', '--s': '3.75rem', '--d': '6.5s', '--t': '-1s' } },
  { name: 'dosa', style: { left: '12%', top: '36%', '--s': '4rem', '--d': '7.5s', '--t': '-3s' } },
  { name: 'prawn', style: { right: '3%', top: '40%', '--s': '3.5rem', '--d': '8.5s', '--t': '-5s' } },
] as const

export function Welcome({ appName, tagline, onSignIn, onRegister, onSkip }: { appName: string; tagline: string; onSignIn: () => void; onRegister: () => void; onSkip: () => void }) {
  return <section className="welcome" aria-label={`Welcome to ${appName}`}>
    <div className="welcome-scene" aria-hidden="true">
      <div className="welcome-sun" />
      {FLOATERS.map(f => <span key={f.name} className="welcome-float" style={f.style as React.CSSProperties}><FoodArt name={f.name} /></span>)}
      <svg className="welcome-wave w3" viewBox="0 0 2400 140" preserveAspectRatio="none"><path d={WAVE} /></svg>
      <svg className="welcome-wave w2" viewBox="0 0 2400 140" preserveAspectRatio="none"><path d={WAVE} /></svg>
      <svg className="welcome-wave w1" viewBox="0 0 2400 140" preserveAspectRatio="none"><path d={WAVE} /></svg>
    </div>
    <div className="welcome-card">
      <p className="eyebrow">Welcome to</p>
      <h1>{appName}</h1>
      <p className="welcome-tag">{tagline}</p>
      <button type="button" className="primary full" onClick={onSignIn}>Sign in</button>
      <button type="button" className="secondary full" onClick={onRegister}>Create account</button>
      <button type="button" className="text-button" onClick={onSkip}>Look around first</button>
    </div>
  </section>
}
