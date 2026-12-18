import { Thumb } from './Customer'
import { t } from './i18n'

type Props = { src?: string | null; name: string; busy: boolean; onUpload: (file: File) => void; onLink: (link: string) => void }

/** Picture with "upload from phone", plus the option to paste a link instead. */
export function PhotoField({ src, name, busy, onUpload, onLink }: Props) {
  const link = src?.startsWith('https://') ? src : ''
  return <div className="photo-field">
    <Thumb className="ops-thumb" src={src} name={name} />
    <label className="ops-secondary photo-pick">{busy ? t('Saving…') : src ? t('Change photo') : t('Upload photo')}
      <input type="file" accept="image/*" disabled={busy} aria-label={t('Upload a photo for {name}', { name })}
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onUpload(file) }} />
    </label>
    {src && <button type="button" className="ops-secondary" disabled={busy} onClick={() => onLink('')}>{t('Remove')}</button>}
    <details>
      <summary>{t('Use a link instead')}</summary>
      <form className="ops-stock" onSubmit={e => { e.preventDefault(); onLink(String(new FormData(e.currentTarget).get('photo') ?? '').trim()) }}>
        <label>{t('Photo link')}<input key={link} name="photo" type="url" pattern="https://.*" required placeholder={t('https://…')} defaultValue={link} aria-label={t('Photo link for {name}', { name })} /></label>
        <button className="ops-secondary" type="submit" disabled={busy}>{t('Save')}</button>
      </form>
    </details>
  </div>
}
