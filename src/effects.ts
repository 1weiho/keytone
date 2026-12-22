import type { Effect } from './lighting.ts'

// Shorthand for the effects most keyboards share.
export const white = '#eaf2ff',
  cyan = '#00b8fc',
  razer = '#44ff2e',
  rog = '#ff1f38',
  ember = '#ff3322'

export const solid = (name: string, color: string, level = 0.85): Effect => ({
  name,
  kind: 'solid',
  colors: [color],
  level,
})
export const wave = (name: string, extra: Partial<Effect> = {}): Effect => ({
  name,
  kind: 'wave',
  ...extra,
})
export const cycle = (name: string, extra: Partial<Effect> = {}): Effect => ({
  name,
  kind: 'cycle',
  speed: 0.09,
  ...extra,
})
export const breathe = (name: string, colors?: string[], speed = 0.27): Effect => ({
  name,
  kind: 'breathe',
  colors,
  speed,
})
export const react = (
  name: string,
  shape: Effect['shape'],
  extra: Partial<Effect> = {},
): Effect => ({
  name,
  kind: 'reactive',
  shape,
  level: 1,
  ...extra,
})

// Effects stored on Logitech G keyboards, in the order of their shortcuts.
export const lightsync = [
  wave('Rainbow right', { speed: 0.24 }),
  wave('Rainbow left', { flow: 'left', speed: 0.24 }),
  wave('Rainbow center out', { flow: 'out', speed: 0.24 }),
  wave('Rainbow up', { flow: 'up', speed: 0.24 }),
  cycle('Color cycle'),
  react('Keystroke ripple', 'ring', { colors: [cyan] }),
  breathe('Breathing cyan', [cyan]),
]
