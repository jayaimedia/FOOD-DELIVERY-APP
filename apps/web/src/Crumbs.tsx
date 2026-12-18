import { t } from './i18n'
// Breadcrumbs: where you are, and a way back to each level.
export type Crumb = { label: string; onClick?: () => void }

export function Crumbs({ items }: { items: Crumb[] }) {
  if (items.length < 2) return null
  return <nav className="crumbs" aria-label={t('Breadcrumb')}>
    <ol>{items.map((item, i) => {
      const last = i === items.length - 1
      return <li key={`${i}-${item.label}`}>
        {last || !item.onClick ? <span aria-current={last ? 'page' : undefined}>{item.label}</span> : <button type="button" onClick={item.onClick}>{item.label}</button>}
      </li>
    })}</ol>
  </nav>
}
