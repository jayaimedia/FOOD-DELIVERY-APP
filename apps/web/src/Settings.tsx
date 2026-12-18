// Settings sheet: language, light/dark, accent colour, text size and calm motion. Saved on this device.
import { Sheet } from './Customer'
import { Prefs } from './Prefs'
import { t } from './i18n'
import { ACCENTS, SIZES, setLook, useLook } from './theme'

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const look = useLook()
  const changed = look.accent !== '' || look.scale !== 1 || look.calm
  return <Sheet title={t('Settings')} onClose={onClose}>
    <Prefs />
    <div className="prefs">
      <div role="group" aria-label={t('Colour')}>
        <span className="prefs-label">{t('Colour')}</span>
        <div className="swatches">{ACCENTS.map(a => <button key={a.name} type="button" className="swatch" aria-pressed={look.accent === a.hex} aria-label={t(a.name)} onClick={() => setLook({ accent: a.hex })}>
          <i style={{ background: a.hex || '#0e6e78' }} aria-hidden="true" /><span>{t(a.name)}</span></button>)}</div>
      </div>
      <div role="group" aria-label={t('Text size')}>
        <span className="prefs-label">{t('Text size')}</span>
        <div className="seg">{SIZES.map(z => <button key={z.name} type="button" aria-pressed={look.scale === z.scale} onClick={() => setLook({ scale: z.scale })}>{t(z.name)}</button>)}</div>
      </div>
      <button type="button" className="veg-toggle" role="switch" aria-checked={look.calm} onClick={() => setLook({ calm: !look.calm })}><i aria-hidden="true" />{t('Reduce motion')}</button>
      {changed && <button type="button" className="text-button" onClick={() => setLook({ accent: '', scale: 1, calm: false })}>{t('Reset to default')}</button>}
    </div>
  </Sheet>
}
