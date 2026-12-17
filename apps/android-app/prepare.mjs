// Run after `npx cap add android`: adds the location permission and the OORILO icon.
import { readFileSync, writeFileSync } from 'node:fs'

const app = 'android/app/src/main'
const manifest = `${app}/AndroidManifest.xml`
const permissions = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']
  .map(name => `    <uses-permission android:name="android.permission.${name}" />\n`).join('')
const xml = readFileSync(manifest, 'utf8')
if (!xml.includes('</manifest>')) throw new Error('Unexpected manifest')
if (!xml.includes('ACCESS_FINE_LOCATION')) writeFileSync(manifest, xml.replace('</manifest>', `${permissions}</manifest>`))

// The brand colour with a white ring, as vectors, so no image files are needed.
const vector = (body) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">${body}</vector>\n`
writeFileSync(`${app}/res/drawable/oorilo_mark.xml`, vector('<path android:strokeColor="#FFFFFF" android:strokeWidth="9" android:fillColor="#00000000" android:pathData="M54,34a17,20 0,1 0,0.1 0z"/>'))
writeFileSync(`${app}/res/drawable/oorilo_back.xml`, vector('<path android:fillColor="#C2421F" android:pathData="M0,0h108v108h-108z"/>'))
const icon = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/oorilo_back"/>
    <foreground android:drawable="@drawable/oorilo_mark"/>
</adaptive-icon>\n`
for (const name of ['ic_launcher', 'ic_launcher_round']) writeFileSync(`${app}/res/mipmap-anydpi-v26/${name}.xml`, icon)
console.log('Android project prepared')

// Plain brand start-up screen instead of the template's picture.
const { readdirSync, rmSync } = await import('node:fs')
for (const dir of readdirSync(`${app}/res`).filter(name => name.startsWith('drawable'))) rmSync(`${app}/res/${dir}/splash.png`, { force: true })
writeFileSync(`${app}/res/drawable/splash.xml`, `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@drawable/oorilo_back"/>
</layer-list>\n`)
