// The ring for a new notice: two short chimes made in the browser, so there is no sound file.
// Browsers stay silent until the person has tapped or clicked the page once.
let audio: AudioContext | undefined
const unlock = () => { audio ??= new AudioContext(); void audio.resume() }
window.addEventListener('pointerdown', unlock)
window.addEventListener('keydown', unlock)

export function ring() {
  navigator.vibrate?.([200, 100, 200])
  if (!audio || audio.state !== 'running') return
  for (const [start, pitch] of [[0, 880], [.18, 1175], [.55, 880], [.73, 1175]]) {
    const tone = audio.createOscillator(), volume = audio.createGain()
    const at = audio.currentTime + start
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(.3, at)
    volume.gain.exponentialRampToValueAtTime(.001, at + .3)
    tone.connect(volume).connect(audio.destination)
    tone.start(at); tone.stop(at + .3)
  }
}
