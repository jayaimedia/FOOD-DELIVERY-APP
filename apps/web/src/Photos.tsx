import { t } from './i18n'
// Several photos for one dish: the main one plus up to four more.
import { useRef, useState } from 'react'
import { Thumb } from './Customer'

export function extraPhotos(value?: string | null): string[] {
  try { const list = JSON.parse(value || '[]'); return Array.isArray(list) ? list.filter(x => typeof x === 'string') : [] }
  catch { return [] }
}

/** Swipeable pictures with dots. With one picture (or none) it is just that picture. */
export function Photos({ item, className }: { item: { name: string; imageUrl?: string | null; moreImages?: string | null }; className: string }) {
  const list = [item.imageUrl, ...extraPhotos(item.moreImages)].filter(Boolean) as string[]
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  if (list.length < 2) return <Thumb className={className} src={list[0]} name={item.name} />
  return <div className="photos" aria-roledescription="carousel" aria-label={t('Photos of {name}', { name: item.name })}>
    <div className="photo-track" ref={track} onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {list.map(src => <Thumb key={src} className={className} src={src} name={item.name} />)}
    </div>
    <div className="photo-dots">{list.map((src, i) => <button key={src} type="button" aria-label={t('Photo {n} of {total}', { n: i + 1, total: list.length })} aria-current={i === at ? 'true' : undefined}
      onClick={() => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })}><i /></button>)}</div>
  </div>
}
