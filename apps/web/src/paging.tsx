import { api } from './api'

/** The first `count` pages of 50, joined. Re-reading all of them keeps refreshed lists consistent. */
export async function pages<T extends { id: string }>(path: string, count: number) {
  const join = path.includes('?') ? '&' : '?'
  const results = await Promise.all(Array.from({ length: count }, (_, i) =>
    api<{ data?: T[]; pagination?: { total: number; totalPages: number } }>(`${path}${join}limit=50&page=${i + 1}`)))
  // A new entry can push one onto the next page between requests, so drop repeats.
  const data = [...new Map(results.flatMap(r => r.data || []).map(item => [item.id, item])).values()]
  return { data, total: results[0].pagination?.total ?? data.length, more: count < (results[0].pagination?.totalPages ?? 1) }
}

export function LoadMore({ show, onClick, className = 'secondary' }: { show: boolean; onClick: () => void; className?: string }) {
  if (!show) return null
  return <div className="load-more"><button type="button" className={className} onClick={onClick}>Load more</button></div>
}
