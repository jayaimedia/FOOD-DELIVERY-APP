// Home slider and slide-in menu. Slides only say things that are true of the app; no made-up offers.
import { useEffect, useRef, useState } from 'react'
import './premium.css'
import { FoodArt } from './art'
import { Sheet, Icon } from './Customer'
import { INFO_PAGES } from './Info'

type Slide = { kicker: string; title: string; action: string; art: string; onClick: () => void }

export function Slider({ slides }: { slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [held, setHeld] = useState(false)
  const show = (index: number) => track.current?.scrollTo({ left: index * track.current.clientWidth, behavior: 'smooth' })
  useEffect(() => {
    if (held || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => show((at + 1) % slides.length), 5000)
    return () => clearInterval(timer)
  }, [at, held, slides.length])
  return <section className="slider" aria-roledescription="carousel" aria-label="Highlights"
    onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onPointerDown={() => setHeld(true)}
    onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
    <div className="slides" ref={track} onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {slides.map((slide, i) => <button key={slide.title} type="button" className={`slide s${i % 3}`} onClick={slide.onClick}>
        <span className="slide-text"><small>{slide.kicker}</small><b>{slide.title}</b><span>{slide.action}</span></span>
        <span className="slide-art"><FoodArt name={slide.art} /></span>
      </button>)}
    </div>
    <div className="dots">{slides.map((slide, i) => <button key={slide.title} type="button" aria-label={`Show slide ${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={() => show(i)}><i /></button>)}</div>
  </section>
}

/** A sideways carousel of picture cards. It moves on by itself until the person touches it; arrows on wide screens. */
export function Rail({ label, children }: { label: string; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(false)
  const move = (way: number) => {
    const rail = track.current
    if (!rail?.firstElementChild) return
    const step = rail.firstElementChild.clientWidth + 14
    const end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4
    rail.scrollTo({ left: way > 0 && end ? 0 : rail.scrollLeft + way * step, behavior: 'smooth' })
  }
  useEffect(() => {
    if (held || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => move(1), 3500)
    return () => clearInterval(timer)
  }, [held])
  return <section className="carousel" aria-roledescription="carousel" aria-label={label}
    onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onPointerDown={() => setHeld(true)}
    onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
    <button type="button" className="arrow prev" aria-label="Previous" onClick={() => move(-1)}><Icon name="back" /></button>
    <div className="rail" ref={track}>{children}</div>
    <button type="button" className="arrow next" aria-label="Next" onClick={() => move(1)}><Icon name="back" /></button>
  </section>
}

export type MenuItem = { icon: string; label: string; onClick: () => void }

/** The menu that slides in from the left. */
export function SideMenu({ title, subtitle, items, onClose }: { title: string; subtitle: string; items: MenuItem[]; onClose: () => void }) {
  return <Sheet className="side" eyebrow={subtitle} title={title} onClose={onClose}>
    <nav className="side-links" aria-label="Menu">
      {items.map((item, i) => <button key={item.label} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => { onClose(); item.onClick() }}><Icon name={item.icon} />{item.label}</button>)}
    </nav>
    <p className="side-small">{Object.entries(INFO_PAGES).map(([id, label]) => <a key={id} href={`#${id}`} onClick={onClose}>{label}</a>)}</p>
  </Sheet>
}
