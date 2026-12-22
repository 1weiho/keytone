import type { KeyDef, Layout } from './types.ts'

// Rows of a sculpted keyboard differ in height and lean toward the home row.
const heights = [1.25, 1.25, 0.35, 0, 0.4, 0.85],
  tilts = [0.125, 0.125, 0.047, -0.035, -0.105, -0.118]

// Outer size, height, corner radius, inset of the top, and dish of one keycap. Shared by both
// renderers.
export function capForm(k: KeyDef, b: Layout) {
  const nuphy = b.chassis === 'air75',
    bar = k.code === 'Space',
    shape = b.look?.cap,
    small = k.height !== undefined,
    knob = k.code === 'Knob' && Boolean(b.knob)
  const sculpted = (b.idx === 2 || b.profile === 'high') && !shape && !knob && !small
  const gap = sculpted ? 1.1 : nuphy ? 0.95 : 1.05
  const form = {
    w: k.w * 19 - gap,
    h: k.h * 19 - gap,
    H: k.height ?? b.capHeight + (sculpted ? heights[k.row] : 0),
    R: k.corner || (sculpted ? 1.62 : nuphy ? 3.95 : 2.9),
    top: sculpted ? 2.37 : nuphy ? 0.82 : 1.28,
    tilt: sculpted ? tilts[k.row] : 0,
    dish: bar ? -0.29 : sculpted ? 0.79 : nuphy ? 0.55 : 0.47,
    cyl: sculpted && !bar,
    steps: 5,
  }
  if (small) return { ...form, R: k.corner || 1.1, top: 0.6, dish: 0.08 }
  if (knob || !shape) return form
  switch (shape) {
    case 'chip':
      return { ...form, w: form.w - 2.5, h: form.h - 3, R: 1.7, top: 0.95, dish: bar ? 0 : 0.42 }
    case 'flat':
      return { ...form, w: form.w - 0.5, h: form.h - 0.5, R: 1.5, top: 0.72, dish: 0.04 }
    case 'thin':
      return { ...form, w: form.w - 1.9, h: form.h - 1.9, R: 1.3, top: 0.5, dish: bar ? 0 : 0.22 }
    case 'bevel':
      return { ...form, R: 2.9, top: 1.7, dish: bar ? 0 : 0.3, steps: 1 }
    case 'soft':
      return { ...form, R: 4.4, top: 1.5, dish: bar ? -0.2 : 0.55 }
    case 'island':
      // Half-height arrow keys share one cutout, with a thin line between them.
      return { ...form, w: form.w - 1.85, h: form.h + (k.h < 0.5 ? 0.2 : -1.85), R: 1.9, top: 0.42, dish: 0 }
  }
}

// Distance from the deck up to the bottom of a resting cap.
export const stemHeight = (b: Layout) =>
  b.look?.stand ?? (b.idx === 2 || b.profile === 'high' ? 4.45 : 3.7) + (b.look?.lift ?? 0)
