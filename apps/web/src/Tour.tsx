// A short first-visit tour. It opens once per role on each device, can be skipped, and is reopened from the menu.
import { useEffect, useRef, useState } from 'react'
import { t } from './i18n'
import './tour.css'

export type TourStep = { title: string; text: string; icon: string }

const seen = (key: string) => { try { return !!localStorage.getItem(`oorilo-tour-${key}`) } catch { return true } }
const mark = (key: string) => { try { localStorage.setItem(`oorilo-tour-${key}`, '1') } catch { /* private mode */ } }

/** `open` is true on the first visit (after `ready`) and whenever `show()` is called. */
export function useTour(key: string, ready = true) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!ready || seen(key)) return
    const timer = setTimeout(() => setOpen(true), 1200)
    return () => clearTimeout(timer)
  }, [key, ready])
  return { open, show: () => setOpen(true), close: () => { mark(key); setOpen(false) } }
}

export function Tour({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const [at, setAt] = useState(0)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close() }, [])
  const step = steps[at]
  const last = at === steps.length - 1
  return <dialog ref={ref} className="tour" aria-labelledby="tour-title" onCancel={e => { e.preventDefault(); onClose() }}>
    <button type="button" className="tour-skip" onClick={onClose}>{t('Skip')}</button>
    <svg className="tour-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={step.icon} /></svg>
    <p className="tour-count" aria-live="polite">{t('Step {n} of {total}', { n: at + 1, total: steps.length })}</p>
    <h2 id="tour-title">{t(step.title)}</h2>
    <p>{t(step.text)}</p>
    <div className="tour-dots" aria-hidden="true">{steps.map((s, i) => <i key={s.title} className={i === at ? 'on' : ''} />)}</div>
    <div className="tour-actions">
      <button type="button" className="tour-back" disabled={at === 0} onClick={() => setAt(at - 1)}>{t('Back')}</button>
      <button type="button" className="tour-next" autoFocus onClick={() => last ? onClose() : setAt(at + 1)}>{last ? t('Got it') : t('Next')}</button>
    </div>
  </dialog>
}
