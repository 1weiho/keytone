// How each keyboard lights up: where its LEDs sit, what the caps let through,
// and the effects its firmware or software offers. No Three.js here, so both
// renderers and the tests can share it.

// Direction in which a wave travels across the board.
type Flow =
  | 'right'
  | 'left'
  | 'up'
  | 'down'
  | 'diagonal'
  | 'out'
  | 'in'
  | 'dual'
  | 'spiral'
  | 'wheel'
  | 'chevron'
// How far a keystroke reaches in a reactive effect.
type Shape = 'key' | 'ring' | 'splash' | 'cross' | 'wide' | 'aura'

export interface Effect {
  name: string
  kind:
    | 'solid'
    | 'gradient'
    | 'contrast'
    | 'breathe'
    | 'cycle'
    | 'wave'
    | 'water'
    | 'rain'
    | 'stars'
    | 'visor'
    | 'reactive'
    | 'heatmap'
    | 'analog'
    | 'actuation'
  // Defaults to the full color wheel.
  colors?: string[]
  // Below 1 the color wheel turns pastel.
  sat?: number
  level?: number
  // Cycles per second.
  speed?: number
  // Color cycles across the board.
  scale?: number
  flow?: Flow
  shape?: Shape
  density?: number
  // What a reactive effect shows between keystrokes.
  under?: Effect
  // What the light bar shows instead of following the keys.
  bar?: 'depth' | 'rhythm'
}

export interface Lighting {
  // Light through the legends. 0 means opaque caps.
  shine: number
  // Light that escapes between the caps.
  spill: number
  // Extra spill along the outer keys.
  edge?: number
  // Light carried by translucent cap walls.
  sheer?: number
  // LED position under the cap: -1 at the back, 0 centered, 1 at the front.
  led: -1 | 0 | 1
  // Light on the desk around the case.
  aura?: number
  // Light inside a translucent case.
  shell?: number
  // Turns off until a hand comes near.
  proximity?: boolean
  // Caps Lock lights its own key white.
  capsKey?: boolean
  // Legends that stay darker than the rest.
  dim?: string[]
  // Factory or signature effect first. Empty for keyboards without a backlight.
  effects: Effect[]
  note: string
}

export interface Tint {
  r: number
  g: number
  b: number
  v: number
}
export interface Hit {
  x: number
  z: number
  at: number
  n: number
  key?: { motion: number }
}
// Any point that can light up: a key, a light bar segment, or part of the glow.
export interface Spot {
  x: number
  z: number
  code?: string
  letter?: boolean
  shift?: string
  aim?: number
  motion?: number
  press?: number
  turn?: number
  heat?: number
}
export interface Moment {
  // Seconds, used by the ambient effects.
  t: number
  // Milliseconds on the same clock as Hit.at.
  now: number
  width: number
  hits: Hit[]
  // Travel of the deepest key, from 0 to 1.
  depth: number
  // Recent typing activity, from 0 to 1.
  energy: number
}

export const HIT_LIFE = 1200
// How dark the room is, from 0 for day to 1 for night. Every material shares this uniform.
export const night = { value: 0 }
const { PI, abs, floor, hypot, max, min, sin } = Math
const fract = (v: number) => v - floor(v)
const hash = (a: number, b: number) => fract(sin(a * 12.9898 + b * 78.233) * 43758.5453)

const parsed = new Map<string, [number, number, number]>()
function rgb(hex: string) {
  let value = parsed.get(hex)
  if (!value) {
    const n = parseInt(hex.slice(1), 16)
    value = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
    parsed.set(hex, value)
  }
  return value
}
// Keep the color at full strength and move its darkness into the level.
function set(out: Tint, r: number, g: number, b: number, level: number) {
  const top = max(r, g, b)
  if (top < 0.002 || level < 0.002) {
    out.r = out.g = out.b = 1
    out.v = 0
    return out
  }
  out.r = r / top
  out.g = g / top
  out.b = b / top
  out.v = min(1, top * level)
  return out
}
function between(out: Tint, a: string, b: string, k: number, level: number) {
  const p = rgb(a),
    q = rgb(b)
  return set(
    out,
    p[0] + (q[0] - p[0]) * k,
    p[1] + (q[1] - p[1]) * k,
    p[2] + (q[2] - p[2]) * k,
    level,
  )
}
// A color from the effect's palette, which wraps around at 1.
function around(out: Tint, e: Effect, phase: number, level: number) {
  const p = fract(phase)
  if (e.colors) {
    const at = p * e.colors.length,
      i = floor(at)
    return between(out, e.colors[i], e.colors[(i + 1) % e.colors.length], at - i, level)
  }
  const sat = e.sat ?? 1
  const channel = (n: number) =>
    1 - sat * (1 - min(1, max(0, abs(((p * 6 + n) % 6) - 3) - 1)))
  return set(out, channel(0), channel(4), channel(2), level)
}
// A color from the effect's palette, which stops at both ends.
function along(out: Tint, e: Effect, position: number, level: number) {
  if (!e.colors) return around(out, e, position * 0.84, level)
  const at = min(1, max(0, position)) * (e.colors.length - 1),
    i = min(e.colors.length - 2, floor(at))
  if (i < 0) return between(out, e.colors[0], e.colors[0], 0, level)
  return between(out, e.colors[i], e.colors[i + 1], at - i, level)
}

function phase(flow: Flow, x: number, z: number) {
  switch (flow) {
    case 'right':
      return x
    case 'left':
      return -x
    case 'down':
      return z * 2
    case 'up':
      return -z * 2
    case 'diagonal':
      return x + z * 1.1
    case 'out':
      return hypot(x, z) * 2
    case 'in':
      return -hypot(x, z) * 2
    case 'dual':
      return hypot(abs(x) - 0.25, z) * 2
    case 'spiral':
      return Math.atan2(z, x) / (2 * PI) + hypot(x, z) * 2
    case 'wheel':
      return Math.atan2(z, x) / (2 * PI)
    case 'chevron':
      return x + abs(z) * 1.3
  }
}

// Strength of one keystroke at a distance, age in seconds.
function reach(shape: Shape, dx: number, dz: number, age: number, hit: Hit) {
  const d = hypot(dx, dz)
  switch (shape) {
    case 'ring':
      return max(0, 1 - abs(d - age * 400) / 27) * max(0, 1 - age / 1.1)
    case 'splash':
      return d < 14 + age * 480 ? max(0, 1 - age / 0.95) * max(0, 1 - d / 210) : 0
    case 'cross': {
      const far = abs(dx) + abs(dz)
      return min(abs(dx), abs(dz)) < 9 && far < 14 + age * 900
        ? max(0, 1 - age / 0.8) * max(0, 1 - far / 280)
        : 0
    }
    case 'wide':
      return max(0, 1 - d / 58) * max(0, 1 - age / 0.7)
    case 'aura': {
      const deep = max(0, hit.key?.motion ?? 0)
      return deep * max(0, 1 - d / (16 + 74 * deep))
    }
    case 'key':
      return 0
  }
}

const below: Tint = { r: 1, g: 1, b: 1, v: 0 }
const number = (code = '') => (code.startsWith('Digit') ? +code.slice(5) || 10 : 0)

export function glow(e: Effect, s: Spot, m: Moment, out: Tint): Tint {
  const level = e.level ?? 0.85,
    speed = e.speed ?? 0.2,
    x = s.x / m.width,
    z = s.z / m.width,
    press = s.press ?? 0
  switch (e.kind) {
    case 'solid':
      return around(out, e, 0, level)
    case 'gradient':
      return along(out, e, x + 0.5, level)
    case 'contrast':
      return around(out, e, 0, s.letter || s.shift || s.code === 'Space' ? level : level * 0.3)
    case 'breathe': {
      const at = m.t * speed,
        n = floor(at),
        shade = e.colors ? n / e.colors.length : n * 0.17
      return around(out, e, shade, level * sin(PI * (at - n)) ** 2)
    }
    case 'cycle':
      return around(out, e, m.t * speed, level)
    case 'wave':
      return around(
        out,
        e,
        phase(e.flow ?? 'right', x, z) * (e.scale ?? 1) - m.t * speed,
        level,
      )
    case 'water': {
      const at = m.t * speed * 2 * PI
      const p = 0.5 + 0.27 * sin(x * 8 + at) + 0.23 * sin(z * 15 - at * 0.7 + x * 4)
      return along(out, e, p, level)
    }
    case 'rain': {
      const column = Math.round(s.x / 19),
        at = m.t * speed * (0.65 + 0.7 * hash(column, 3)) + hash(column, 8),
        n = floor(at)
      if (hash(column, n) > (e.density ?? 0.7)) return set(out, 1, 1, 1, 0)
      // The head falls past the front row so its tail can leave the board.
      const behind = (at - n) * 0.85 - (z + 0.22)
      const tail = behind >= 0 ? max(0, 1 - behind / 0.24) : 0
      return around(out, e, hash(n, column), level * tail * tail)
    }
    case 'stars': {
      const seed = hash(s.x, s.z),
        at = m.t * speed * (0.6 + 0.8 * seed) + seed * 9,
        n = floor(at)
      const on = hash(n, s.x + s.z * 3) < (e.density ?? 0.35)
      return around(out, e, hash(s.z, n), on ? level * sin(PI * (at - n)) ** 2 : 0)
    }
    case 'visor': {
      const at = fract(m.t * speed) * 2,
        head = (at < 1 ? at : 2 - at) - 0.5
      return around(out, e, m.t * speed * 0.5, level * max(0, 1 - abs(x - head) / 0.17))
    }
    case 'heatmap': {
      const heat = min(1, s.heat ?? 0)
      return along(out, e, heat, level * min(1, 0.12 + heat * 2.4))
    }
    case 'analog': {
      const n = number(s.code)
      if (n) {
        const on = m.depth * 10 >= n - 0.4
        return on ? along(out, e, (n - 1) / 9, 1) : around(out, e, 0, 0.08)
      }
      return along(out, e, s.motion ?? 0, 0.1 + 0.9 * max(0, s.motion ?? 0))
    }
    case 'actuation': {
      // Green once the key actuates, red after it resets.
      if (s.aim) return between(out, '#ffffff', '#1eff4e', min(1, (s.motion ?? 0) * 2), 1)
      if (press > 0.02) return between(out, '#ff2a1e', '#ff2a1e', 0, press)
      return around(out, e, 0, level)
    }
    case 'reactive': {
      const shape = e.shape ?? 'key'
      let strength = press,
        turn = s.turn ?? 0
      if (shape !== 'key')
        for (const hit of m.hits) {
          const age = (m.now - hit.at) / 1000
          if (age < 0) continue
          const v = reach(shape, s.x - hit.x, s.z - hit.z, age, hit)
          if (v > strength) {
            strength = v
            turn = hit.n
          }
        }
      if (e.under) glow(e.under, s, m, below)
      else below.v = 0
      around(out, e, e.colors ? turn / e.colors.length : turn * 0.13, 1)
      const a = below.v * (1 - strength),
        c = strength * level
      return set(
        out,
        below.r * a + out.r * c,
        below.g * a + out.g * c,
        below.b * a + out.b * c,
        1,
      )
    }
  }
}

// Light bars follow the keys unless the effect gives them their own job.
export function barGlow(
  e: Effect,
  cell: Spot & { u: number; meter?: boolean },
  m: Moment,
  out: Tint,
): Tint {
  if (e.bar) {
    const value = e.bar === 'depth' ? m.depth : m.energy
    const on = value > 0.03 && cell.u <= value
    if (e.bar === 'depth' && cell.meter) return between(out, '#1eff4e', '#1eff4e', 0, on ? 1 : 0)
    return along(out, e, cell.u, on ? 1 : cell.meter ? 0 : 0.14)
  }
  if (cell.meter) return set(out, 1, 1, 1, 0)
  return glow(e, cell, m, out)
}

// Whether the effect changes on its own, without typing.
export function ambient(e: Effect): boolean {
  if (e.kind === 'reactive') return Boolean(e.under && ambient(e.under))
  return !['solid', 'gradient', 'contrast', 'heatmap', 'analog', 'actuation'].includes(e.kind)
}

const white = '#eaf2ff',
  cyan = '#00b8fc',
  razer = '#44ff2e',
  rog = '#ff1f38',
  ember = '#ff3322'
const solid = (name: string, color: string, level = 0.85): Effect => ({
  name,
  kind: 'solid',
  colors: [color],
  level,
})
const wave = (name: string, extra: Partial<Effect> = {}): Effect => ({
  name,
  kind: 'wave',
  ...extra,
})
const cycle = (name: string, extra: Partial<Effect> = {}): Effect => ({
  name,
  kind: 'cycle',
  speed: 0.09,
  ...extra,
})
const breathe = (name: string, colors?: string[], speed = 0.27): Effect => ({
  name,
  kind: 'breathe',
  colors,
  speed,
})
const react = (name: string, shape: Shape, extra: Partial<Effect> = {}): Effect => ({
  name,
  kind: 'reactive',
  shape,
  level: 1,
  ...extra,
})
// Effects stored on Logitech G keyboards, in the order of their shortcuts.
const lightsync = [
  wave('Rainbow right', { speed: 0.24 }),
  wave('Rainbow left', { flow: 'left', speed: 0.24 }),
  wave('Rainbow center out', { flow: 'out', speed: 0.24 }),
  wave('Rainbow up', { flow: 'up', speed: 0.24 }),
  cycle('Color cycle'),
  react('Keystroke ripple', 'ring', { colors: [cyan] }),
  breathe('Breathing cyan', [cyan]),
]

export const lighting: Record<string, Lighting> = {
  air75: {
    shine: 0,
    spill: 1,
    led: -1,
    effects: [
      wave('Wave', { sat: 0.86, speed: 0.16 }),
      react('Typing rhythm', 'wide', {
        colors: ['#17e6c0', '#2f9bff', '#ffd23a'],
        under: solid('', '#17d6b6', 0.3),
        bar: 'rhythm',
      }),
      react('Ripple', 'ring', { colors: ['#17e6c0', '#5fddff'] }),
      wave('Pinwheel', { flow: 'wheel', sat: 0.86 }),
      cycle('Color cycle', { sat: 0.86 }),
      breathe('Breathing', ['#17e6c0', '#ffda37']),
      solid('Static white', white),
    ],
    note: 'RGB sits at the back of each opaque cap. Two side bars follow the keys or react to typing.',
  },
  k3max: {
    shine: 0,
    spill: 0.42,
    edge: 2.3,
    led: -1,
    effects: [
      wave('Cycle left right', { speed: 0.18 }),
      wave('Cycle up down', { flow: 'down', speed: 0.18 }),
      wave('Dual beacon', { flow: 'wheel', scale: 2, speed: 0.24 }),
      { name: 'Jellybean raindrops', kind: 'stars', speed: 0.5, density: 0.55 },
      react('Reactive wide', 'wide'),
      breathe('Breathing', ['#ff7631']),
      solid('Solid white', white),
    ],
    note: 'Opaque caps sit close together, so most of the light escapes around the edge.',
  },
  one3pro: {
    shine: 0,
    spill: 0.85,
    led: 1,
    effects: [
      wave('Wave', { speed: 0.26 }),
      cycle('Color cycle'),
      { name: 'Rain drop', kind: 'rain', colors: ['#f5af45', '#6fa8ff'], speed: 0.5 },
      react('Ripple', 'ring', { colors: ['#f5af45', '#ffffff'] }),
      breathe('Breathing', ['#f5af45']),
      solid('Static white', white),
    ],
    note: 'RGB faces the typist and lights the deck in front of each opaque cap.',
  },
  azoth: {
    shine: 0.9,
    spill: 0.6,
    led: -1,
    effects: [
      wave('Rainbow', { flow: 'diagonal', speed: 0.2 }),
      { name: 'Starry night', kind: 'stars', colors: [white, '#5f8dff'], speed: 0.4 },
      react('Ripple', 'ring', { colors: [rog], under: solid('', '#3a0a12', 0.7) }),
      react('Reactive', 'key', { colors: [rog] }),
      cycle('Color cycle'),
      breathe('Breathing', [rog], 0.32),
    ],
    note: 'Aura lighting through the legends, with a softer glow on the plate.',
  },
  woot: {
    shine: 0.95,
    spill: 0.6,
    led: -1,
    effects: [
      wave('Rainbow wave', { speed: 0.22 }),
      react('Key aura', 'aura', {
        colors: ['#ffc21a', '#ff7a1a'],
        under: solid('', '#1c3f8f', 0.55),
        bar: 'depth',
      }),
      react('Reactive', 'key', { colors: ['#ffc21a'] }),
      react('Ripple', 'ring'),
      cycle('Color cycle'),
      breathe('Breathing', ['#45a7dd']),
    ],
    note: 'The light bar follows the keys. With Key aura it shows how far you press.',
  },
  pop: {
    shine: 0,
    spill: 0,
    led: 0,
    effects: [],
    note: 'POP Keys has no backlight. Its LEDs only show battery, pairing, and Caps Lock.',
  },
  k2: {
    shine: 0,
    spill: 0.72,
    led: -1,
    effects: [
      wave('Band spiral', {
        flow: 'spiral',
        colors: ['#ff8a3d', '#ff8a3d', '#1a0a02', '#1a0a02'],
        speed: 0.3,
      }),
      wave('Cycle pinwheel', { flow: 'wheel' }),
      {
        name: 'Typing heatmap',
        kind: 'heatmap',
        colors: ['#1537ff', '#17d67a', '#ffd21a', '#ff2a12'],
        level: 1,
      },
      react('Solid splash', 'splash', { colors: ['#ff9969'] }),
      wave('Cycle out in', { flow: 'in' }),
      breathe('Breathing', ['#ff9969']),
    ],
    note: 'The Special Edition has opaque caps, so the RGB works as ambient light between them.',
  },
  mk: {
    shine: 0.3,
    spill: 0.85,
    led: -1,
    effects: [
      wave('Wave', { sat: 0.62, speed: 0.16 }),
      react('Two-tone reactive', 'wide', {
        colors: ['#52ffd6'],
        under: solid('', '#ff86b4', 0.7),
      }),
      react('Ripple', 'ring', { colors: ['#ff7fae', '#5dffd8', '#ffc86b'] }),
      cycle('Color cycle', { sat: 0.62 }),
      breathe('Breathing', ['#ff86b4', '#5dffd8', '#ffc86b']),
    ],
    note: 'Bright at the back of each cap and weaker at the front. Effects pair two colors.',
  },
  hh: {
    shine: 0,
    spill: 0,
    led: 0,
    effects: [],
    note: 'The HHKB has no backlight.',
  },
  q5: {
    shine: 0,
    spill: 0.7,
    led: 1,
    capsKey: true,
    effects: [
      wave('Rainbow moving chevron', { flow: 'chevron', scale: 1.4, speed: 0.3 }),
      { name: 'Digital rain', kind: 'rain', colors: ['#1cff5a'], speed: 0.55, density: 0.8 },
      wave('Rainbow beacon', { flow: 'wheel', speed: 0.3 }),
      react('Reactive multi nexus', 'cross'),
      { name: 'Pixel rain', kind: 'stars', speed: 0.9, density: 0.3 },
      cycle('Cycle all'),
      breathe('Breathing', ['#3bbeb6']),
    ],
    note: 'LEDs light the plate, not the opaque legends. Caps Lock lights its own key white.',
  },
  apex: {
    shine: 1,
    spill: 0.45,
    led: -1,
    effects: [
      wave('ColorShift', {
        flow: 'diagonal',
        colors: ['#ff5a00', '#ff1f6b', '#7a35ff', '#19b4ff'],
        scale: 0.6,
        speed: 0.08,
      }),
      {
        name: 'Gradient',
        kind: 'gradient',
        colors: ['#ff5a00', '#ff1f6b', '#5a3cff'],
      },
      react('Reactive', 'key', {
        colors: ['#ffffff'],
        under: solid('', '#ff4a00', 0.6),
      }),
      breathe('Breathe', ['#ff5a00', '#19b4ff']),
      solid('Solid', '#ff4a00'),
    ],
    note: 'Bright legends with little spill. A color layer runs under a separate reactive layer.',
  },
  mx: {
    shine: 0.95,
    spill: 0.5,
    led: -1,
    proximity: true,
    effects: [
      solid('Static', white),
      { name: 'Contrast', kind: 'contrast', colors: [white], level: 1 },
      breathe('Breathing', [white]),
      wave('Wave', { colors: [white, '#10151d'], speed: 0.35 }),
      react('Reaction', 'key', { colors: [white], under: solid('', white, 0.16) }),
      { name: 'Random', kind: 'stars', colors: [white], speed: 0.6, density: 0.5 },
    ],
    note: 'White only. The light fades out when idle and returns when your hands come near.',
  },
  akko: {
    shine: 0,
    spill: 0.95,
    led: 1,
    effects: [
      solid('Constant', white, 0.8),
      breathe('Breath', ['#f4c86c']),
      cycle('Neon', { speed: 0.12 }),
      wave('Wave', { flow: 'left' }),
      react('Reactive', 'key', { colors: ['#f4c86c'] }),
    ],
    note: 'Opaque double-shot caps with light around each key. Constant is white by default.',
  },
  dragon: {
    shine: 0,
    spill: 0.45,
    led: 1,
    effects: [
      wave('Wave', {
        flow: 'diagonal',
        colors: ['#12d6e0', '#1f6bff', '#12d6e0', '#ffc65a'],
        speed: 0.14,
      }),
      react('Ripple', 'ring', { colors: ['#ffc65a', '#27e8ff'] }),
      react('Reactive', 'key', { colors: ['#27e8ff'] }),
      cycle('Color cycle'),
      breathe('Breathing', ['#27e8ff', '#ffc65a']),
    ],
    note: 'Faint light between dye-sublimated caps. The colors here match the dragon theme.',
  },
  k70: {
    shine: 1,
    spill: 0.8,
    led: -1,
    effects: [
      wave('Spiral rainbow', { flow: 'spiral', speed: 0.3 }),
      { name: 'Rain', kind: 'rain', speed: 0.6 },
      wave('Rainbow wave', { speed: 0.3 }),
      { name: 'Visor', kind: 'visor', speed: 0.42, level: 1 },
      react('Type lighting (key)', 'key'),
      react('Type lighting (ripple)', 'ring'),
      cycle('Color shift'),
      breathe('Color pulse'),
    ],
    note: 'Bright legends and strong spill on the open deck. These are the onboard FN effects.',
  },
  razer: {
    shine: 0.95,
    spill: 0.65,
    led: -1,
    effects: [
      cycle('Spectrum cycling', { speed: 0.1 }),
      wave('Wave', { speed: 0.32 }),
      { name: 'Starlight', kind: 'stars', colors: [razer], speed: 0.6 },
      react('Reactive', 'key', { colors: [razer] }),
      breathe('Breathing', [razer]),
      solid('Static', razer),
    ],
    note: 'Chroma presets stored on the keyboard, from Static to Starlight.',
  },
  g713: {
    shine: 0.85,
    spill: 0.8,
    sheer: 0.12,
    led: -1,
    aura: 1,
    effects: [
      wave('Aurora', {
        flow: 'diagonal',
        colors: ['#ff8ed0', '#b69bff', '#7cc4ff', '#b69bff'],
        scale: 0.8,
        speed: 0.09,
      }),
      ...lightsync,
      solid('Solid cyan', cyan),
    ],
    note: 'Per-key RGB plus a light ring under the case. The Aurora default blends pink and blue.',
  },
  k65: {
    shine: 0,
    spill: 0.85,
    led: 0,
    effects: [
      {
        name: 'Water color',
        kind: 'water',
        colors: ['#27d7ff', '#3f7dff', '#a45bff', '#ff6fb1', '#ffb36b'],
        speed: 0.1,
      },
      wave('Spiral rainbow', { flow: 'spiral' }),
      { name: 'Rain', kind: 'rain', speed: 0.5 },
      wave('Rainbow wave'),
      solid('Static color', '#ff3b30'),
    ],
    note: 'Light stays around the opaque caps. The first four effects are the onboard profiles.',
  },
  fal: {
    shine: 1,
    spill: 0.7,
    led: 0,
    dim: ['Enter'],
    effects: [
      wave('Rainbow', { speed: 0.2 }),
      { name: 'Starry night', kind: 'stars', colors: ['#7fb4ff', white], speed: 0.4 },
      react('Ripple', 'ring', { colors: [rog, '#ff8a3d'] }),
      react('Reactive', 'key', { colors: [rog] }),
      cycle('Color cycle'),
      breathe('Breathing', [rog, '#8a4dff']),
    ],
    note: 'LEDs in the center of each switch light the legends evenly. The rear lettering glows too.',
  },
  w60: {
    shine: 1,
    spill: 0.55,
    led: -1,
    effects: [
      wave('Rainbow wave', { flow: 'left', speed: 0.22 }),
      {
        name: 'Analog depth',
        kind: 'analog',
        colors: ['#1fd6ff', '#33ff7a', '#ffd21a', '#ff3a1f'],
      },
      react('Reactive', 'key', { colors: ['#f5c828'] }),
      react('Ripple', 'ring', { colors: ['#f5c828', '#46a2cb'] }),
      cycle('Color cycle'),
      breathe('Breathing', ['#f5c828']),
    ],
    note: 'With Analog depth, the number row shows how far you press a key.',
  },
  mon: {
    shine: 0,
    spill: 0.9,
    led: 1,
    capsKey: true,
    effects: [
      wave('Wave', { flow: 'out', speed: 0.18 }),
      react('Ripple', 'ring', { colors: ['#4dc3ff', '#b06bff'] }),
      react('Reactive', 'key'),
      cycle('Color cycle'),
      breathe('Breathing', ['#4dc3ff']),
      solid('Static white', white),
    ],
    note: 'Opaque caps leave a glow on the plate. Caps Lock stays white while it is on.',
  },
  sf: {
    shine: 0,
    spill: 0.8,
    led: 0,
    effects: [
      wave('Wave', { flow: 'left', speed: 0.24 }),
      cycle('Color cycle'),
      { name: 'Rain drop', kind: 'rain', colors: ['#ffffff', '#ff9d1a'], speed: 0.5 },
      react('Ripple', 'ring', { colors: ['#ff5a1f'] }),
      breathe('Breathing', ['#ff7a1a']),
    ],
    note: 'Opaque caps, so the light only shows around the keys. Starts with a rainbow wave.',
  },
  cherry: {
    shine: 0,
    spill: 0,
    led: 0,
    effects: [],
    note: 'The KC 200 MX has status LEDs but no backlight.',
  },
  rv3: {
    shine: 0.95,
    spill: 0.55,
    led: -1,
    effects: [
      wave('Wave', { speed: 0.34 }),
      wave('Wheel', { flow: 'wheel', speed: 0.3 }),
      cycle('Spectrum cycling', { speed: 0.1 }),
      react('Ripple', 'ring', { colors: [razer] }),
      react('Reactive', 'key', { colors: [razer] }),
      { name: 'Starlight', kind: 'stars', colors: [razer, '#ffffff'], speed: 0.6 },
      breathe('Breathing', [razer]),
      {
        name: 'Actuation test',
        kind: 'actuation',
        colors: [white],
        level: 0.14,
        bar: 'depth',
      },
    ],
    note: 'In Actuation test, ten LEDs above the arrows show key travel. Keys turn green, then red.',
  },
  g515: {
    shine: 1,
    spill: 0.45,
    led: 0,
    effects: [
      wave('Blue and pink', { colors: ['#1f86ff', '#ff45b4'], scale: 0.7, speed: 0.12 }),
      ...lightsync,
    ],
    note: 'Each legend sits right above its LED, so it lights evenly with little spill.',
  },
  glorious: {
    shine: 0.75,
    spill: 0.85,
    sheer: 0.5,
    led: -1,
    effects: [
      wave('Glorious mode', { flow: 'up', scale: 1.3, speed: 0.22 }),
      wave('Wave', { sat: 0.75 }),
      react('Ripple', 'ring', { colors: ['#ff5f86', '#ffffff'] }),
      react('Reactive', 'key', { colors: ['#ff5f86'] }),
      cycle('Color cycle'),
      breathe('Breathing', ['#ff5f86']),
    ],
    note: 'Translucent cap walls glow with the keys. The side lights and badge are extra zones.',
  },
  gpro: {
    shine: 0.9,
    spill: 0.65,
    led: -1,
    effects: lightsync,
    note: 'Seven effects stored on the keyboard, in the order of the brightness key shortcuts.',
  },
  v5: {
    shine: 0.85,
    spill: 0.9,
    sheer: 0.3,
    led: -1,
    aura: 0.55,
    shell: 0.7,
    effects: [
      wave('Wave', { speed: 0.2 }),
      react('Wave with typing', 'wide', {
        colors: ['#ffffff'],
        under: wave('', { speed: 0.12, level: 0.55 }),
      }),
      react('Reactive', 'key', { colors: ['#ff4fa0', '#3f8bff'] }),
      cycle('Color cycle'),
      breathe('Breathing', ['#3f8bff', '#ff4fa0']),
    ],
    note: 'The translucent case picks up the backlight. Typing effects can run over a base effect.',
  },
  x60: {
    shine: 1,
    spill: 0.5,
    led: -1,
    effects: [
      solid('Static cyan', cyan),
      breathe('Breathing', [cyan]),
      wave('Wave', { flow: 'out', speed: 0.22 }),
      react('Reactive', 'key', { colors: [cyan, '#ffffff'] }),
      cycle('Color cycle'),
    ],
    note: 'Starts with one steady color. Legends are bright and need the light to stay readable.',
  },
  raycast: {
    shine: 0,
    spill: 1,
    led: -1,
    effects: [
      solid('Raycast red', ember, 0.9),
      react('Typing rhythm', 'wide', {
        colors: [ember, '#ff7a4d'],
        under: solid('', ember, 0.3),
        bar: 'rhythm',
      }),
      react('Ripple', 'ring', { colors: [ember, '#ffb199'] }),
      breathe('Breathing', [ember]),
      wave('Wave', { sat: 0.86, speed: 0.16 }),
      cycle('Color cycle', { sat: 0.86 }),
      solid('Static white', white),
    ],
    note: 'Red light escapes behind the opaque black caps. Two side bars follow it or react to typing.',
  },
}
