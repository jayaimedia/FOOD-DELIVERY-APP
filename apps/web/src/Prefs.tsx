// Language and light/dark choice, shown in the menu.
import { LANGS, setLang, t, useLang } from './i18n'
import { setMode, useMode, type Mode } from './theme'

const MODES: { code: Mode; label: string }[] = [{ code: 'auto', label: 'Auto' }, { code: 'light', label: 'Light' }, { code: 'dark', label: 'Dark' }]

export function Prefs() {
  const lang = useLang(), mode = useMode()
  return <div className="prefs">
    <div role="group" aria-label={t('Language')}>
      <span className="prefs-label">{t('Language')}</span>
      <div className="seg">{LANGS.map(l => <button key={l.code} type="button" lang={l.code} aria-pressed={lang === l.code} onClick={() => setLang(l.code)}>{l.name}</button>)}</div>
    </div>
    <div role="group" aria-label={t('Appearance')}>
      <span className="prefs-label">{t('Appearance')}</span>
      <div className="seg">{MODES.map(m => <button key={m.code} type="button" aria-pressed={mode === m.code} onClick={() => setMode(m.code)}>{t(m.label)}</button>)}</div>
    </div>
  </div>
}
