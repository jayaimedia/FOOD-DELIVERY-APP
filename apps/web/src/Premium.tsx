// Home slider and slide-in menu. Slides only say things that are true of the app; no made-up offers.
import { t } from './i18n'
import { useRef, useState } from 'react'
import './premium.css'
import './redesign.css'
import { FoodArt } from './art'
import { Sheet, Icon } from './Customer'
import { INFO_PAGES } from './Info'

/** `photo` is an optional real photograph (a /photos/... file). Without one, or if it is missing, the drawn art shows. */
type Slide = { kicker: string; title: string; action: string; art: string; photo?: string; onClick: () => void }

/** A slide's photograph; it removes itself if the file is missing so the drawn art and colour stay. */
function SlidePhoto({ src }: { src: string }) {
  const [gone, setGone] = useState(false)
  if (gone) return null
  return <img className="slide-photo" src={src} alt="" loading="lazy" decoding="async" onError={() => setGone(true)} />
}

/** Highlights carousel. It never moves by itself: swipe, scroll or the dots. */
export function Slider({ slides }: { slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const show = (index: number) => track.current?.scrollTo({ left: index * track.current.clientWidth, behavior: reduced() ? 'auto' : 'smooth' })
  return <section className="slider" aria-roledescription="carousel" aria-label={t('Highlights')}>
    <div className="slides" ref={track} onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {slides.map((slide, i) => <button key={slide.title} type="button" className={`slide s${i % 3}`} aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}: ${slide.title}`} onClick={slide.onClick}>
        {slide.photo ? <SlidePhoto src={slide.photo} /> : null}
        <span className="slide-text"><small>{slide.kicker}</small><b>{slide.title}</b><span>{slide.action}</span></span>
        <span className="slide-art"><FoodArt name={slide.art} /></span>
      </button>)}
    </div>
    {slides.length > 1 && <>
      <button type="button" className="arrow prev" aria-label={t('Previous slide')} onClick={() => show((at - 1 + slides.length) % slides.length)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
      <button type="button" className="arrow next" aria-label={t('Next slide')} onClick={() => show((at + 1) % slides.length)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
    </>}
    <svg className="slide-wave" viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24c120 22 240 22 360 0s240-22 360 0 240 22 360 0 240-22 360 0v24H0z" /></svg>
    <span className="slide-count" aria-hidden="true">{String(at + 1).padStart(2, '0')}<i>/{String(slides.length).padStart(2, '0')}</i></span>
    <div className="dots">{slides.map((slide, i) => <button key={slide.title} type="button" aria-label={t('Show slide {n}', { n: i + 1 })} aria-current={i === at ? 'true' : undefined} onClick={() => show(i)}><i /></button>)}</div>
  </section>
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A sideways carousel of picture cards. It never moves by itself: swipe or scroll. */
export function Rail({ label, children }: { label: string; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  return <section className="carousel" aria-roledescription="carousel" aria-label={label}>
    <div className="rail" ref={track}>{children}</div>
  </section>
}

export type MenuItem = { icon: string; label: string; onClick: () => void }

/** The menu that slides in from the left. */
export function SideMenu({ title, subtitle, items, onClose }: { title: string; subtitle: string; items: MenuItem[]; onClose: () => void }) {
  return <Sheet className="side" eyebrow={subtitle} title={title} onClose={onClose}>
    <nav className="side-links" aria-label={t('Menu')}>
      {items.map((item, i) => <button key={item.label} type="button" style={{ '--i': i } as React.CSSProperties} onClick={() => { onClose(); item.onClick() }}><Icon name={item.icon} />{item.label}</button>)}
    </nav>
    <p className="side-small">{Object.entries(INFO_PAGES).map(([id, label]) => <a key={id} href={`#${id}`} onClick={onClose}>{t(label)}</a>)}</p>
  </Sheet>
}
