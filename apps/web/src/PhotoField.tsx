import { Thumb } from './Customer'

type Props = { src?: string | null; name: string; busy: boolean; onUpload: (file: File) => void; onLink: (link: string) => void }

/** Picture with "upload from phone", plus the option to paste a link instead. */
export function PhotoField({ src, name, busy, onUpload, onLink }: Props) {
  const link = src?.startsWith('https://') ? src : ''
  return <div className="photo-field">
    <Thumb className="ops-thumb" src={src} name={name} />
    <label className="ops-secondary photo-pick">{busy ? 'Saving…' : src ? 'Change photo' : 'Upload photo'}
      <input type="file" accept="image/*" disabled={busy} aria-label={`Upload a photo for ${name}`}
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onUpload(file) }} />
    </label>
    {src && <button type="button" className="ops-secondary" disabled={busy} onClick={() => onLink('')}>Remove</button>}
    <details>
      <summary>Use a link instead</summary>
      <form className="ops-stock" onSubmit={e => { e.preventDefault(); onLink(String(new FormData(e.currentTarget).get('photo') ?? '').trim()) }}>
        <label>Photo link<input key={link} name="photo" type="url" pattern="https://.*" required placeholder="https://…" defaultValue={link} aria-label={`Photo link for ${name}`} /></label>
        <button className="ops-secondary" type="submit" disabled={busy}>Save</button>
      </form>
    </details>
  </div>
}
