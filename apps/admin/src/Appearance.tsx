import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { t } from './i18n'
import { errorText } from './api'
import { contrast, cssVars, defaults, FONTS, loadConfig, loadFonts, saveConfig, scheme, type Config } from './theme'

type ColourKey = keyof Config['colors']
const COLOURS: [ColourKey, string][] = [
  ['brand', 'Brand'], ['brandContrast', 'Text on brand'], ['bg', 'Page background'], ['surface', 'Cards'], ['text', 'Text'],
]
// The server applies the same rules; showing them here explains a refusal before it happens.
const PAIRS: [ColourKey, ColourKey, number, string][] = [
  ['text', 'bg', 4.5, 'Text on page'], ['text', 'surface', 4.5, 'Text on cards'], ['brandContrast', 'brand', 4.5, 'Text on brand'],
  ['brand', 'bg', 3, 'Brand on page'], ['brand', 'surface', 3, 'Brand on cards'],
]
const MAX_LOGO = 200 * 1024

export default function Appearance() {
  const [saved, setSaved] = useState<Config>()
  const [draft, setDraft] = useState<Config>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  // Loaded once, not polled, so typing is never overwritten.
  const load = useCallback(async () => {
    try { const config = await loadConfig(); setSaved(config); setDraft(config); setError('') } catch (e) { setError(errorText(e)) }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (draft) loadFonts('preview-fonts', [draft.fontBody, draft.fontDisplay]) }, [draft])

  if (!draft || !saved) {
    return error
      ? <div className="alert" role="alert">{error} <button onClick={load}>{t('Try again')}</button></div>
      : <div role="status" aria-label={t('Loading')}>{[0, 1, 2].map(i => <div key={i} className="skeleton" />)}</div>
  }

  const change = (patch: Partial<Config>) => { setDraft({ ...draft, ...patch }); setNotice(''); setError('') }
  const failing = PAIRS.filter(([fg, bg, min]) => contrast(draft.colors[fg], draft.colors[bg]) < min)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  const chooseLogo = (input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setError(t('The logo must be a PNG, JPEG or WebP image'))
    if (file.size > MAX_LOGO) return setError(t('The logo is {n} KB; the limit is 200 KB', { n: Math.ceil(file.size / 1024) }))
    const reader = new FileReader()
    reader.onload = () => change({ logoDataUrl: String(reader.result) })
    reader.onerror = () => setError(t('Could not read that file'))
    reader.readAsDataURL(file)
  }

  const save = async (config: Config, message: string) => {
    setBusy(true); setError(''); setNotice('')
    try {
      const next = await saveConfig(config)
      setSaved(next); setDraft(next); setNotice(message)
    } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }

  const reset = () => {
    if (confirm(t('Reset name, logo, colours and fonts to the defaults for everyone?'))) save(defaults, t('Defaults restored'))
  }

  const textField = (key: 'appName' | 'tagline' | 'city', name: string, max: number) =>
    <label>{t(name)}<input value={draft[key]} maxLength={max} required onChange={e => change({ [key]: e.target.value })} /></label>

  const fontField = (key: 'fontBody' | 'fontDisplay', name: string) =>
    <label>{t(name)}<select value={draft[key]} onChange={e => change({ [key]: e.target.value })}>{FONTS.map(f => <option key={f}>{f}</option>)}</select></label>

  return <div className="appearance">
    <form onSubmit={e => { e.preventDefault(); save(draft, t('Saved. Open apps pick it up within a minute.')) }}>
      <fieldset className="card">
        <legend>{t('Identity')}</legend>
        {textField('appName', 'App name', 40)}
        {textField('tagline', 'Tagline', 100)}
        {textField('city', 'City', 80)}
        <label>{t('Logo (PNG, JPEG or WebP, up to 200 KB)')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => chooseLogo(e.target)} /></label>
        {draft.logoDataUrl && <div className="logo-current">
          <img src={draft.logoDataUrl} alt={t('Current logo')} />
          <button type="button" onClick={() => change({ logoDataUrl: null })}>{t('Remove logo')}</button>
        </div>}
      </fieldset>

      <fieldset className="card">
        <legend>{t('Colours')}</legend>
        <div className="swatches">
          {COLOURS.map(([key, name]) => <label key={key}>{t(name)}
            <span><input type="color" value={draft.colors[key]} onChange={e => change({ colors: { ...draft.colors, [key]: e.target.value } })} /><code>{draft.colors[key]}</code></span>
          </label>)}
        </div>
        <ul className="contrast" aria-label={t('Contrast checks')}>
          {PAIRS.map(([fg, bg, min, name]) => {
            const ratio = contrast(draft.colors[fg], draft.colors[bg])
            return <li key={name} className={ratio < min ? 'fail' : 'pass'}>{t(name)}: {ratio.toFixed(2)}:1 — {ratio < min ? t('fails, needs {min}:1', { min }) : t('passes')}</li>
          })}
        </ul>
      </fieldset>

      <fieldset className="card">
        <legend>{t('Type and shape')}</legend>
        {fontField('fontBody', 'Body font')}
        {fontField('fontDisplay', 'Heading font')}
        <label>{t('Text size: {n}%', { n: Math.round(draft.fontScale * 100) })}<input type="range" min="0.875" max="1.25" step="0.025" value={draft.fontScale} onChange={e => change({ fontScale: Number(e.target.value) })} /></label>
        <label>{t('Corner radius: {n}px', { n: draft.radius })}<input type="range" min="0" max="24" step="1" value={draft.radius} onChange={e => change({ radius: Number(e.target.value) })} /></label>
        <label>{t('Animation')}<select value={draft.motion} onChange={e => change({ motion: e.target.value as Config['motion'] })}>
          <option value="full">{t('Full')}</option><option value="reduced">{t('Reduced')}</option><option value="off">{t('Off')}</option>
        </select></label>
      </fieldset>

      <div className="save-bar">
        {error && <p className="alert" role="alert">{error}</p>}
        {failing.length > 0 && <p className="alert" role="alert">{t('Fix the colour contrast before saving.')}</p>}
        <p role="status">{notice || (dirty ? t('Unsaved changes') : '')}</p>
        <button className="primary" disabled={busy || !dirty || failing.length > 0}>{busy ? t('Saving…') : t('Save')}</button>
        <button type="button" disabled={busy || !dirty} onClick={() => { setDraft(saved); setError(''); setNotice('') }}>{t('Discard changes')}</button>
        <button type="button" className="danger" disabled={busy} onClick={reset}>{t('Reset to defaults')}</button>
      </div>
    </form>

    <Preview config={draft} savedScale={saved.fontScale} />
  </div>
}

function Preview({ config, savedScale }: { config: Config; savedScale: number }) {
  const vars = cssVars(config)
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Number(vars['--motion'])
  const style = {
    ...vars,
    '--motion': motion,
    // Durations are worked out on :root, so the preview needs its own.
    '--dur': `${250 * motion}ms`, '--dur-fast': `${150 * motion}ms`,
    colorScheme: scheme(config.colors.bg),
    fontSize: `${config.fontScale / savedScale}rem`,
  } as CSSProperties
  return <section className="preview" aria-label={t('Live preview')} style={style}>
    <p className="preview-label">{t('Live preview')}</p>
    <div className="preview-bar">
      {config.logoDataUrl ? <img src={config.logoDataUrl} alt="" /> : <span className="preview-mark">{[...config.appName][0]?.toUpperCase()}</span>}
      <b>{config.appName}</b><span>{config.city}</span>
    </div>
    <p className="preview-title">{config.tagline}</p>
    {/* Keyed by animation level, so changing it replays the entrance. */}
    <div className="preview-card" key={config.motion}>
      <b>{t('Chicken biryani')}</b>
      <small>{t('Spice Kitchen · 25 min')}</small>
      <div><strong>₹180</strong><span className="preview-button">{t('Add to cart')}</span></div>
    </div>
  </section>
}
