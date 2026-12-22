import { sliceRecording } from './sampler.ts'
import type { KeyDef } from './types.ts'

const listeners = new Set<() => void>()
let ac: AudioContext | undefined,
  output: GainNode | undefined,
  analyser: AnalyserNode | undefined,
  meter: HTMLElement | null = null,
  volume = 0.74,
  prev = 0.74,
  last = 0
const amplitudes: Record<string, number> = {
  red: 1,
  brown: 0.99,
  blush: 0.39,
  raycast: 0.42,
  k3: 0.79,
  ducky: 0.53,
  cherry: 0.5,
  hh: 0.73,
  mx: 0.7,
  // From the loudness of each original recording.
  dark: 0.79,
  elite: 0.66,
  extreme: 0.93,
  felite: 0.93,
  fmini: 0.72,
  fun60: 0.76,
  func2: 0.81,
  g515r: 0.89,
  galleon: 0.81,
  gk50: 0.64,
  gx2: 0.78,
  h75: 0.86,
  hte: 0.55,
  k100: 0.59,
  k100air: 0.78,
  k65mini: 0.72,
  k70core: 0.73,
  k70mini: 0.7,
  k70mk2: 0.58,
  k70tkl: 0.71,
  k95: 0.83,
  kb65: 0.64,
  kb7: 0.82,
  k98m: 0.62,
  light: 0.59,
  magic: 0.5,
  makr: 0.93,
  mod007b: 0.91,
  mod68: 1,
  morph: 0.9,
  mx31: 0.59,
  mx82: 0.77,
  mx83: 0.86,
  onex: 0.93,
  outlaw: 1.06,
  outlaw1: 1.1,
  sf2: 0.63,
  sk621: 0.78,
  sk630: 0.74,
  van96: 0.87,
  van99: 0.69,
  vulcan: 0.79,
}
const audio: Partial<Record<string, Promise<ArrayBuffer>>> = {},
  decoded: Partial<Record<string, Promise<AudioBuffer>>> = {}
function download(name: string) {
  return (audio[name] ??= fetch('audio/' + name + '.wav').then((r) => {
    if (!r.ok) throw Error(String(r.status))
    return r.arrayBuffer()
  }))
}
function decode(name: string, context: AudioContext) {
  const known = decoded[name]
  if (known) return known
  const buffer = (decoded[name] = download(name).then((bytes) => context.decodeAudioData(bytes)))
  buffer.catch(() => {
    delete audio[name]
    delete decoded[name]
  })
  return buffer
}
// Before the first gesture there is no audio context, so only fetch the file.
export function preload(name: string): Promise<unknown> {
  if (ac) return decode(name, ac)
  const raw = download(name)
  raw.catch(() => delete audio[name])
  return raw
}
export function start() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })
    output = ac.createGain()
    output.gain.value = volume
    analyser = ac.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.48
    const limit = ac.createDynamicsCompressor()
    limit.threshold.value = -8
    limit.ratio.value = 6
    limit.attack.value = 0.002
    limit.release.value = 0.08
    output.connect(limit).connect(analyser).connect(ac.destination)
  }
  if (ac.state !== 'running') ac.resume()
  return ac
}
export function setVolume(v: number) {
  volume = Math.min(1, Math.max(0, v))
  if (volume > 0) prev = volume
  for (const notify of listeners) notify()
  if (ac && output) output.gain.setTargetAtTime(volume, ac.currentTime, 0.008)
}
export const getVolume = () => volume
export const mute = () => setVolume(volume ? 0 : prev)
export function subscribeVolume(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

export function attachMeter(node: HTMLElement | null) {
  meter = node
}
let animating = false
const bins = new Uint8Array(128)
function update() {
  if (!meter || !analyser) {
    animating = false
    return
  }
  analyser.getByteFrequencyData(bins)
  const age = performance.now() - last
  Array.from(meter.children as HTMLCollectionOf<HTMLElement>).forEach((el, i) => {
    const h = +el.dataset.h!
    // Silent bars fall back to the flat height in style.css.
    el.style.height =
      age > 310 ? '' : 3 + (bins[1 + i * 2] * 0.15 + h * 0.38) * (1 - age / 420) + 'px'
    el.style.background = age > 310 ? '' : 'var(--ink)'
  })
  if (age < 330) requestAnimationFrame(update)
  else animating = false
}
export async function sample(k: KeyDef, b: { width: number }, bank: string, up = false) {
  if (!volume) return
  const context = start()
  const buffer = await decode(bank, context)
  const hash = k.code.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 0) >>> 0
  const wide = k.w >= 1.7 || k.h > 1,
    space = k.code === 'Space'
  const index = up
    ? 8 + ((hash + ((Math.random() * 4) | 0)) % 4)
    : space
      ? 14 + Math.floor(Math.random() * 2)
      : wide
        ? 12 + ((Math.random() * 2) | 0)
        : (hash + Math.floor(Math.random() * 3)) % 8
  const node = context.createBufferSource(),
    gain = context.createGain(),
    pan = context.createStereoPanner()
  node.buffer = buffer
  node.playbackRate.value =
    (space ? 0.9 : wide ? 0.952 : 1) +
    ((hash % 19) - 9) * 0.004 +
    (Math.random() - 0.5) * 0.044 +
    (up ? 0.065 : 0)
  gain.gain.value =
    (amplitudes[bank] ?? 0.83) * (up ? 0.32 : space ? 1.06 : 0.9) * (0.94 + Math.random() * 0.11)
  pan.pan.value = (k.x / b.width) * 0.8
  node.connect(gain).connect(pan).connect(output!)
  node.start(0, index * 0.1, 0.096)
  last = performance.now()
  if (!animating) {
    animating = true
    requestAnimationFrame(update)
  }
}

export async function importBank(file: File, id: string) {
  const context = start()
  if (file.size > 24000000) throw Error('Choose a recording up to 24 MB.')
  let buf: AudioBuffer
  try {
    buf = await context.decodeAudioData(await file.arrayBuffer())
  } catch {
    throw Error('Could not read the audio. Try a WAV or MP3 file.')
  }
  const { data, count } = sliceRecording(
    buf.getChannelData(0).subarray(0, buf.sampleRate * 45),
    buf.sampleRate,
  )
  const samples = context.createBuffer(1, data.length, buf.sampleRate)
  samples.copyToChannel(data, 0)
  decoded[id] = Promise.resolve(samples)
  amplitudes[id] = 0.74
  return count
}
