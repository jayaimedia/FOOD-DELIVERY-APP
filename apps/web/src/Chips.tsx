// A row of small toggle chips (filters and sort). Scrolls sideways on a phone.
import { t } from './i18n'

export type ChipItem = { key: string; label: string; on: boolean; toggle: () => void }

export function Chips({ label, chips, onClear }: { label: string; chips: ChipItem[]; onClear?: () => void }) {
  const any = chips.some(c => c.on)
  return <div className="chips" role="group" aria-label={label}>
    {chips.map(c => <button key={c.key} type="button" className="chip-filter" aria-pressed={c.on} onClick={c.toggle}>{c.label}</button>)}
    {any && onClear && <button type="button" className="chip-filter clear" onClick={onClear}>{t('Clear filters')}</button>}
  </div>
}
