// The opening section of Home: one large picture, a tab to the stores and the site's links down the side.
import { useState } from 'react'
import './hero.css'

type Slide = { kicker: string; title: string; action: string; onClick: () => void }

const LINKS: [string, string][] = [['franchise', 'Franchise with us'], ['contact', 'Partner with us'], ['help', 'Help'], ['privacy', 'Privacy'], ['terms', 'Terms'], ['refunds', 'Refunds']]

/** Our own drawing of the shore; a real photograph of the town can replace it. */
function Shore() {
  return <svg className="shore" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfeef0" /><stop offset="1" stopColor="#fdf1d8" /></linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3aa3a6" /><stop offset="1" stopColor="#0b4a5c" /></linearGradient>
    </defs>
    <rect width="1200" height="640" fill="url(#sky)" />
    <circle cx="800" cy="250" r="70" fill="#f7cf7c" />
    <path d="M0 330h1200v310H0z" fill="url(#sea)" />
    <path d="M740 350h120M765 372h80M778 394h50" stroke="#f7cf7c" strokeWidth="6" strokeLinecap="round" opacity=".7" />
    <path d="M0 330c60-34 130-52 210-30 40 10 76 22 110 30z" fill="#2f6f62" />
    <g className="boat">
      <path d="M520 382h150l-26 34h-98z" fill="#7a3f22" />
      <path d="M592 378V268l68 100z" fill="#fff" />
      <path d="M584 378V292l-46 80z" fill="#f2d59c" />
    </g>
    <path className="wave" d="M-60 450q60-26 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0v40H-60z" fill="#fff" opacity=".14" />
    <path d="M0 540c180-60 360 30 600 0s420-90 600-40v140H0z" fill="#f1ddb0" />
    <path d="M0 590c220-40 420 30 660 0s380-40 540-10v60H0z" fill="#e8cd93" />
    <path d="M1060 600c-6-90 2-180 40-250" fill="none" stroke="#7a5230" strokeWidth="18" strokeLinecap="round" />
    <path d="M1100 350c-50-46-108-44-140-8 52-10 100 0 140 8zm0 0c-20-66-70-92-118-82 46 14 86 46 118 82zm0 0c24-60 76-80 120-62-48 4-90 30-120 62zm0 0c48-24 100-12 122 28-40-22-80-30-122-28z" fill="#2f7a55" />
  </svg>
}

export default function Hero({ slides }: { slides: Slide[] }) {
  const [at, setAt] = useState(0)
  const slide = slides[at % slides.length]
  const explore = () => document.querySelector('.segmented.kinds')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
  return <section className="shore-hero" aria-label="Highlights">
    <div className="shore-frame">
      <Shore />
      <div className="shore-copy" aria-live="polite">
        <small>{slide.kicker}</small>
        <b>{slide.title}</b>
        <button type="button" className="shore-action" onClick={slide.onClick}>{slide.action}</button>
      </div>
      <nav className="shore-links" aria-label="About us">{LINKS.map(([page, text]) => <a key={page} href={`#${page}`}>{text}</a>)}</nav>
      <button type="button" className="shore-next" onClick={() => setAt(at + 1)} aria-label="Next highlight">→</button>
    </div>
    <button type="button" className="shore-explore" onClick={explore}>Explore <span aria-hidden="true">⟶</span></button>
  </section>
}
