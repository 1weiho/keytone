import {
  arc, blend, dots, dragon, duckyMark, eye, fill, inside, layers, notches, outline, palm, polygon, ridges, rings,
  spun, symbol, symbols, text,
} from './art.ts'
import { engrave as alto } from './alto.ts'
import { engrave as magic } from './magic.ts'
import type {
  AddRow, Art, Bank, KeyDef, Layout, LegendStyle, Look, Model, RowItem, Strip, SwitchType, Trim,
} from './types.ts'

// Keyboards measured from review photographs. Each one lists its keys, colors, and the parts on
// its deck. Lengths on the key grid are in key units, everything else is in model units, which
// match millimetres.

interface PartOptions {
  // Corner radius and thickness.
  r?: number
  lift?: number
  // Extra height above the deck.
  rise?: number
  draw?: Art
  kind?: Trim['kind']
}
// Positions on one keyboard. X and Z count from the center of the case.
export interface Bench {
  // From the left edge, right edge, back edge and front edge of the case.
  left: (mm: number) => number
  right: (mm: number) => number
  back: (mm: number) => number
  front: (mm: number) => number
  // From the top left corner of the key area.
  col: (units: number) => number
  line: (units: number) => number
}
interface PartKit extends Bench {
  add: (x: number, z: number, w: number, h: number, color: string, options?: PartOptions) => void
}
interface BarKit extends Bench {
  width: number
  depth: number
  bar: (count: number, cell: (u: number, i: number) => Omit<Strip, 'u'>) => void
  // Lights along the sides of the case, on top of it or tucked under its lip.
  edge: (sides: string, options: EdgeOptions) => void
  // A closed ring of lights around a point.
  ring: (x: number, z: number, radius: number, rise: number, options: { off: string; thick?: number }) => void
}
interface EdgeOptions {
  off: string
  // Distance between lights, distance from the edge, and thickness.
  step?: number
  inset?: number
  thick?: number
  under?: boolean
}
interface Plan {
  keys: (row: AddRow, rows: number) => void
  tint?: (k: KeyDef) => void
  parts?: (kit: PartKit) => void
  bars?: (kit: BarKit) => void
}

export const lineup: Model[] = []
export const recordings: Record<string, Bank> = {}
export const plans: Record<string, Plan> = {}

const review = (path: string) => 'https://www.computerbase.de/artikel/tastaturen/' + path + '/'
const units = (n: number, name: (i: number) => string) => Array.from({ length: n }, (_, i) => name(i))
const letters = (s: string) => [...s].map((c) => 'Key' + c)
const F = units(12, (i) => 'F' + (i + 1))
const arrows = ['ArrowLeft', 'ArrowDown', 'ArrowRight']
const media = ['MediaStop', 'MediaTrackPrevious', 'MediaPlayPause', 'MediaTrackNext']
const digits = [...'1234567890'].map((c) => 'Digit' + c)

// The alphanumeric block without its bottom row, 15 units wide.
function block(row: AddRow, x: number, y: number, first: string, shift: RowItem[], start = 2.25) {
  row(x, y, [first, ...digits, 'Minus', 'Equal', ['Backspace', 2]])
  row(x, y + 1, [['Tab', 1.5], ...letters('QWERTYUIOP'), 'BracketLeft', 'BracketRight', ['Backslash', 1.5]])
  row(x, y + 2, [['CapsLock', 1.75], ...letters('ASDFGHJKL'), 'Semicolon', 'Quote', ['Enter', 2.25]])
  row(x, y + 3, [['ShiftLeft', start], ...letters('ZXCVBNM'), 'Comma', 'Period', 'Slash', ...shift])
}
const left: RowItem[] = [['ControlLeft', 1.25], ['MetaLeft', 1.25], ['AltLeft', 1.25], ['Space', 6.25]]
const wide = (...codes: string[]): RowItem[] => codes.map((c) => [c, 1.25])
const right = wide('AltRight', 'Fn', 'ContextMenu', 'ControlRight')
function functions(row: AddRow, x: number, starts: number[]) {
  row(x, 0, ['Escape'])
  starts.forEach((s, i) => row(x + s, 0, F.slice(i * 4, i * 4 + 4)))
}
const spread = [2, 6.5, 11]
function navigation(row: AddRow, x: number, y: number, first = true) {
  if (first) row(x, 0, ['PrintScreen', 'ScrollLock', 'Pause'])
  row(x, y, ['Insert', 'Home', 'PageUp'])
  row(x, y + 1, ['Delete', 'End', 'PageDown'])
  row(x + 1, y + 3, ['ArrowUp'])
  row(x, y + 4, arrows)
}
function numpad(row: AddRow, x: number, y: number, tight = false) {
  row(x, y, ['NumLock', 'NumpadDivide', 'NumpadMultiply', 'NumpadSubtract'])
  for (let n = 0; n < 3; n++) row(x, y + 1 + n, units(3, (i) => 'Numpad' + (7 - 3 * n + i)))
  row(x + 3, y + 1, [['NumpadAdd', 1, 2]])
  row(x + 3, y + 3, [['NumpadEnter', 1, 2]])
  if (tight) row(x + 1, y + 4, ['Numpad0', 'NumpadDecimal'])
  else row(x, y + 4, [['Numpad0', 2], 'NumpadDecimal'])
}
function fullSize(row: AddRow, x: number, y: number, gap = 0.25) {
  functions(row, x, spread)
  block(row, x, y, 'Backquote', [['ShiftRight', 2.75]])
  row(x, y + 4, [...left, ...right])
  navigation(row, x + 15 + gap, y)
}
// A 65% block whose last column and arrows touch the main keys.
function compact(row: AddRow, column: string[], bottom: RowItem[], start = 13, gap = 0) {
  block(row, 0, 0, 'Escape', [['ShiftRight', 1.75], 'ArrowUp'])
  row(0, 4, [...left, ...bottom])
  row(start, 4, arrows.slice(0, 2))
  row(start + 2 + gap, 4, ['ArrowRight'])
  column.forEach((code, i) => code && row(15 + gap, i, [code]))
}
// Function keys printed on the front of the number row.
function layered(k: KeyDef) {
  const at = [...digits, 'Minus', 'Equal'].indexOf(k.code)
  if (at >= 0) k.front = 'F' + (at + 1)
}
const macro = /^(G\d|S\d|M\d)$/
const alpha = (k: KeyDef) =>
  k.letter || Boolean(k.shift) || k.code === 'Space' || /^Numpad[0-9D]/.test(k.code)
// The four keys that usually change color together in the middle of the function row.
const middle = (k: KeyDef) => /^F[5-8]$/.test(k.code)

interface Entry {
  id: string
  brand: string
  name: string
  color: string
  size: string
  // Case in millimetres, key area in units, and how far the keys sit toward the front.
  body: [width: number, depth: number]
  grid: [columns: number, rows: number]
  offset?: number
  // Enclosure, alphas, modifiers, Escape, ink, ink on Escape.
  palette: string
  tech: SwitchType
  // Name, feel and color of the recorded switch.
  sw: [name: string, feel: string, color: string]
  // Path of the ComputerBase review, or the credit and address of another recording.
  review: string | [credit: string, link: string]
  look: Look
  extra?: Partial<Model>
}
function add(entry: Entry, plan: Plan) {
  const { id, body, grid, palette, sw, look, extra } = entry
  const [shell, alpha, mod, accent, ink, altInk] = palette.split(' ').map((s) => '#' + s)
  // Model units shrink a little on boards whose switches sit closer than usual.
  const mm = Math.min(1, body[0] / (grid[0] * 19 + 5))
  const low = Boolean(extra?.low)
  const [credit, link] =
    typeof entry.review === 'string' ? ['ComputerBase · ' + entry.name, review(entry.review)] : entry.review
  lineup.push({
    id,
    brand: entry.brand,
    name: entry.name,
    color: entry.color,
    size: entry.size,
    form: 'custom',
    units: grid[0],
    rows: grid[1],
    widthMM: body[0],
    depthMM: body[1],
    width: body[0] / mm,
    depth: body[1] / mm,
    offset: entry.offset ?? 0,
    shell,
    alpha,
    mod,
    accent,
    ink,
    altInk: altInk ?? ink,
    tech: entry.tech,
    profile: low ? 'low' : 'high',
    angle: low ? 3.6 : 5.6,
    deck: low ? 8.2 : 13,
    travel: low ? 3.2 : 4,
    capHeight: low ? 6.6 : 10.7,
    radius: 4,
    banks: [id],
    link,
    look,
    ...extra,
  })
  recordings[id] = [sw[0], sw[1], '#' + sw[2], credit, link]
  plans[id] = plan
}

function bench(b: Layout): Bench {
  return {
    left: (mm) => -b.width / 2 + mm,
    right: (mm) => b.width / 2 - mm,
    back: (mm) => -b.depth / 2 + mm,
    front: (mm) => b.depth / 2 - mm,
    col: (u) => 19 * u - b.W / 2,
    line: (u) => 19 * u - b.D / 2 + (b.offset ?? 0),
  }
}
export function planTrim(b: Layout): Trim[] {
  const out: Trim[] = [],
    deck = b.look?.rim ?? 0
  plans[b.id].parts?.({
    ...bench(b),
    add: (x, z, w, h, color, { r = 1, lift = 0.5, rise = 0, draw, kind } = {}) =>
      out.push({ x, z, w, h, r, color, lift, rise: deck + rise, draw, kind, label: '', ink: '' }),
  })
  return out
}
export function planStrips(b: Layout): Strip[] {
  const out: Strip[] = [],
    deck = b.look?.rim ?? 0,
    { width, depth } = b
  const bar: BarKit['bar'] = (count, cell) => {
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) : 0,
        s = cell(u, i)
      out.push({ ...s, rise: s.rise + deck, u })
    }
  }
  // Heights in strips() count from just above the deck. The lip sits at half the case height.
  const lip = -(b.deck * 0.7 + 1.9) - deck
  const edge: BarKit['edge'] = (sides, { off, step = 11, inset = 1.4, thick = 1.5, under }) => {
    const rise = under ? lip : -0.12,
      lift = under ? 1.7 : 0.5
    for (const side of sides) {
      const across = side === 'f' || side === 'b',
        length = (across ? width : depth) - Math.max(14, inset * 2 - thick),
        n = Math.round(length / step),
        // Neighbors overlap a little, so the strip looks like one diffuser.
        size = length / n + 0.7,
        sign = side === 'r' || side === 'f' ? 1 : -1
      bar(n, (u, i) => {
        const along = (u - 0.5) * (length - size),
          y = rise + (i % 2) * 0.015,
          out = sign * ((across ? depth : width) / 2 - inset)
        return across
          ? { x: along, z: out, w: size, h: thick, r: 0.2, rise: y, lift, off }
          : { x: out, z: along, w: thick, h: size, r: 0.2, rise: y, lift, off }
      })
    }
  }
  const ring: BarKit['ring'] = (x, z, radius, rise, { off, thick = 1.3 }) => {
    const n = Math.round(radius * 5.2)
    bar(n, (_, i) => {
      const a = (i / n) * Math.PI * 2
      return {
        x: x + Math.cos(a) * radius, z: z + Math.sin(a) * radius, w: thick, h: thick, r: thick / 2,
        rise: rise + (i % 2) * 0.01, lift: 0.3, off,
      }
    })
  }
  plans[b.id].bars?.({ ...bench(b), width, depth, bar, edge, ring })
  return out
}

// Colors and legends for keyboards that come from a plan.
export function finishPlan(b: Model, list: KeyDef[]) {
  for (const k of list) {
    const c = k.code
    k.z += b.offset
    k.row = Math.max(0, Math.min(5, Math.round(5.5 + (k.z - b.offset) / 19 - b.rows / 2 - (k.h - 1) * 0.5)))
    k.brand = b.id
    k.ink = b.ink
    k.color = alpha(k) || /^F\d/.test(c) || macro.test(c) ? b.alpha : b.mod
    k.legend = b.look!.legend
    if (c === 'Escape') {
      k.color = b.accent
      k.ink = b.altInk
    }
    plans[b.id].tint?.(k)
    if (c === 'Knob') {
      k.color = b.knob!
      k.corner = 8.96
    }
  }
}

// Low bars or small round buttons instead of full keycaps.
function flatten(k: KeyDef, height: number, color?: string) {
  k.height = height
  k.legend = { ...k.legend!, place: 'center' }
  if (color) k.color = color
}

const corsair: LegendStyle = { place: 'top', words: 'upper', font: 'wide', arrows: 'solid' }
const corsairInline: LegendStyle = { ...corsair, inline: true, arrows: 'chevron' }
const corsairNew: LegendStyle = {
  place: 'top', words: 'upper', inline: true, size: 0.94, arrows: 'chevron',
}
const steel = '#8d8d90'
const roller = ridges()

// The strip above the keys on the K95 and K70 MK.2: three buttons, the logo, a mute key and a
// metal volume roller.
function corsairStrip({ add, back, right, left }: PartKit, buttons: number) {
  add(0, back(9.6), 92, 15.4, '#2c2c2e', {
    r: 0.3,
    lift: 0.25,
    draw: layers(
      polygon([[0, 0], [1, 0], [0.9, 0.96], [0.1, 0.96]], '#17181a'),
      inside(0.26, 0.1, 0.14, 0.84, symbol('Sail', '#f1f2f4', 0.72)),
      inside(0.4, 0.14, 0.4, 0.84, text('CORSAIR', '#f1f2f4', { size: 0.48, serif: true, weight: 600, align: 'left' })),
    ),
  })
  add(left(buttons), back(17), 41, 9, '#17181a', {
    draw: symbols(['Profile', 'Sun', 'Lock'], '#d9dce0', 0.55, '#8a7f7a'),
  })
  add(right(70), back(17), 13, 9.4, '#17181a', { draw: symbol('AudioVolumeMute', '#cfd2d6', 0.55) })
  add(right(46), back(17), 33, 9.4, '#121315', { lift: 0.4 })
  add(right(46), back(17), 30, 7.6, steel, { lift: 2.4, r: 2.6, draw: roller })
  add(right(134), back(15), 28, 3, '#26272a', { lift: 0.2, draw: dots(3, '#8f959d', 0.55) })
}

add(
  {
    id: 'k95', brand: 'Corsair', name: 'K95 RGB PLATINUM', color: 'Black', size: '100%',
    body: [465, 170], grid: [23.75, 6.25], offset: 12,
    palette: '2b2b2d 28292b 28292b 28292b e4e6ea',
    tech: 'Mechanical', sw: ['MX Speed Silver', 'Linear silver', 'a7adb7'],
    review: 'corsair-k95-rgb-platinum-test.58397',
    look: { legend: corsair, brushed: true, stem: '#b9bcc2', housing: '#cfd2d4', lift: 0.6 },
    extra: { deck: 11.4, travel: 3.4, radius: 2.6 },
  },
  {
    keys(row) {
      units(6, (i) => 'G' + (i + 1)).forEach((code, i) => row(0, i * 1.05, [code]))
      fullSize(row, 1.25, 1.25)
      row(19.75, 0.42, media.map((code) => [code, 1, 0.58]))
      numpad(row, 19.75, 1.25)
    },
    tint(k) {
      if (macro.test(k.code)) k.color = '#a3a5a8'
      if (k.code.startsWith('Media')) flatten(k, 4.2, '#1f2022')
    },
    parts: (kit) => corsairStrip(kit, 76),
    bars({ bar, width, back }) {
      // The 19-zone light bar along the back edge.
      const w = (width - 14) / 19
      bar(19, (u) => ({
        x: (u - 0.5) * (width - 14 - w), z: back(1.7), w: w + 0.4, h: 1.9, r: 0.2, rise: -0.1,
        lift: 0.6, off: '#5b5d61',
      }))
    },
  },
)

add(
  {
    id: 'k70mk2', brand: 'Corsair', name: 'K70 RGB MK.2', color: 'Black', size: '100%',
    body: [438, 166], grid: [22.5, 6.25], offset: 11,
    palette: '2c2c2e 27282a 27282a 27282a e4e6ea',
    tech: 'Mechanical', sw: ['MX Brown', 'Tactile brown', '9b673f'],
    review: 'corsair-k70-mk2.63932',
    look: { legend: corsair, brushed: true, stem: '#7a4d2e', housing: '#cfd2d4', lift: 0.6 },
    extra: { deck: 11.2, radius: 2.4 },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.25)
      row(18.5, 0.42, media.map((code) => [code, 1, 0.58]))
      numpad(row, 18.5, 1.25)
    },
    tint(k) {
      if (k.code.startsWith('Media')) flatten(k, 4.2, '#1f2022')
    },
    parts: (kit) => corsairStrip(kit, 82),
  },
)

add(
  {
    id: 'k100', brand: 'Corsair', name: 'K100 RGB', color: 'Black', size: '100%',
    body: [470, 165], grid: [23.75, 6.25], offset: 11,
    palette: '292a2e 26272b 26272b 26272b e9ebef',
    tech: 'Optical', sw: ['Corsair OPX', 'Linear optical', 'c9ccd2'],
    review: 'corsair-k100-rgb-test.73159',
    look: {
      legend: corsairInline, brushed: true, stem: '#d9dce0', housing: '#c9ccd0', lift: 0.6,
      dial: [25, 8.4],
      face: layers(spun('#8f8b88'), rings([0.9, '#d9dce0'], [0.8, '#1a1b1d'], [0.62, '#232427'], [0.46, '#101113']), symbol('Swirl', '#c9ccd1', 0.3)),
    },
    extra: { deck: 11.2, travel: 3.2, radius: 2.4, knob: '#1d1e21' },
  },
  {
    keys(row) {
      units(6, (i) => 'G' + (i + 1)).forEach((code, i) => row(0, i * 1.05, [code]))
      row(2.55, -1.42, ['Knob'])
      fullSize(row, 1.25, 1.25)
      row(19.75, 0.42, media.map((code) => [code, 1, 0.58]))
      numpad(row, 19.75, 1.25)
    },
    tint(k) {
      if (macro.test(k.code)) k.color = '#a7a5ab'
      if (k.code.startsWith('Media')) flatten(k, 4.2, '#1d1e21')
    },
    parts({ add, back, right, col }) {
      add(0, back(12), 168, 17, '#0d0e10', { r: 0.8, lift: 0.8, draw: symbol('Sail', '#f1e6b4', 0.62) })
      add(66, back(12), 26, 3, '#0d0e10', { lift: 1, draw: dots(3, '#c9ccd0', 0.5) })
      for (const [x, name] of [[1.75, 'Profile'], [4.35, 'Lock']] as const)
        add(col(x), back(17), 14, 9.4, '#191a1d', { draw: symbol(name, '#cfd2d6', 0.5) })
      add(right(66), back(17), 13, 9.4, '#17181a', { draw: symbol('AudioVolumeMute', '#cfd2d6', 0.55) })
      add(right(43), back(17), 31, 9.4, '#111214', { lift: 0.4 })
      add(right(43), back(17), 28, 7.6, steel, { lift: 2.4, r: 2.6, draw: roller })
    },
    bars({ edge, ring, col, line }) {
      // LightEdge runs along three sides, and a ring sits around the control wheel.
      edge('lrb', { off: '#54565b', step: 10.5, inset: 1.1, thick: 1.5 })
      ring(col(3.05), line(-0.92), 10.4, 8.05, { off: '#e3e6ea', thick: 1.2 })
    },
  },
)

add(
  {
    id: 'k70mini', brand: 'Corsair', name: 'K70 PRO MINI WIRELESS', color: 'Black', size: '60%',
    body: [293, 109], grid: [15, 5],
    palette: '232427 252629 252629 252629 dfe2e8',
    tech: 'Mechanical', sw: ['MX Speed Silver', 'Linear silver', 'b1b6bf'],
    review: 'corsair-k70-rgb-pro-mini-test.81031',
    look: { legend: corsairInline, stem: '#b9bcc2', housing: '#d5d8da' },
    extra: { deck: 13.6, travel: 3.4, radius: 3.4, plate: '#111215' },
  },
  {
    keys(row) {
      block(row, 0, 0, 'Escape', [['ShiftRight', 2.75]])
      row(0, 4, [...left, ...right])
    },
    tint: layered,
    bars: ({ edge }) => edge('lrfb', { off: '#7d8085', step: 9.6, under: true, inset: 1.5, thick: 2 }),
  },
)

add(
  {
    id: 'k65mini', brand: 'Corsair', name: 'K65 PRO MINI', color: 'Black', size: '65%',
    body: [315, 105], grid: [16, 5],
    palette: '2b2c2f 252628 252628 252628 dfe2e8',
    tech: 'Optical', sw: ['Corsair OPX', 'Linear optical', 'ced1d6'],
    review: 'corsair-k65-pro-mini-test.84715',
    look: { legend: corsairInline, stem: '#d9dce0', housing: '#c9ccd0', brushed: true },
    extra: { deck: 12.6, travel: 3.2, radius: 4.4, plate: '#303135' },
  },
  {
    keys: (row) => compact(row, ['Sail', 'Delete', 'PageUp', 'PageDown'], wide('AltRight', 'Fn')),
    tint(k) {
      layered(k)
      const at = ['Sail', 'Delete', 'PageUp', 'PageDown'].indexOf(k.code)
      if (at >= 0) k.front = 'G' + (at + 1)
      if (k.code === 'Sail') k.color = '#1e1f21'
    },
    parts({ add, col, line }) {
      add(col(12.75), line(4.5), 5, 14, '#303135', {
        lift: 0.75, rise: 0.3, draw: text('CORSAIR', '#8b8f96', { size: 0.42, turn: -Math.PI / 2 }),
      })
    },
  },
)

add(
  {
    id: 'k70core', brand: 'Corsair', name: 'K70 CORE RGB', color: 'Black', size: '100%',
    body: [448, 134], grid: [22.5, 6.25],
    palette: '27282a 2a2b2d 2a2b2d 2a2b2d d6d9de',
    tech: 'Mechanical', sw: ['Corsair MLX Red', 'Linear red', 'e2473d'],
    review: 'corsair-k70-core-rgb-test.85463',
    look: {
      legend: { place: 'top', words: 'icons', font: 'light', size: 0.96, arrows: 'solid' },
      stem: '#c63a35', housing: '#d5d8da', lift: 0.4, dial: [15.6, 15.4],
      face: layers(spun('#26272a'), notches('#dcf01e')), marks: '#dcf01e',
    },
    extra: { deck: 12.4, radius: 4.6, knob: '#17181a' },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.25)
      row(21.4, 0.05, ['Knob'])
      numpad(row, 18.5, 1.25)
    },
    tint(k) {
      if (k.code === 'CapsLock') k.legend = { ...k.legend!, words: 'upper' }
    },
    parts({ add, col, line }) {
      add(col(16.75), line(3.72), 14, 13, '#27282a', { lift: 0.12, kind: 'decal', draw: symbol('Sail', '#f4f5f6', 0.85) })
      add(col(18.98), line(0.55), 14, 9, '#1b1c1e', { lift: 1.1, r: 1.6, draw: symbol('Swirl', '#d6d9de', 0.66) })
      add(col(20.4), line(0.55), 24, 2.6, '#1d1e20', { lift: 0.2, draw: dots(4, '#aeb3ba', 0.5) })
    },
  },
)

add(
  {
    id: 'k70tkl', brand: 'Corsair', name: 'K70 PRO TKL', color: 'Black', size: 'TKL',
    body: [366, 135], grid: [18.25, 6.2],
    palette: '303134 27282b 27282b 27282b dfe2e8',
    tech: 'Magnetic', sw: ['MGX Hyperdrive', 'Adjustable magnetic', 'd7c23b'],
    review: 'corsair-k70-pro-tkl-test.92125',
    look: {
      legend: corsairInline, brushed: true, stem: '#d8c43e', housing: '#c5c8cb', lift: 0.5,
      dial: [15.8, 14.4], face: layers(spun('#8d8785'), notches('#eceef0')), marks: '#d5d8dc',
    },
    extra: { deck: 12.2, radius: 5, knob: '#1f2023' },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.2, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.2, [...left, ...right])
      navigation(row, 15.25, 1.2, false)
      row(17.25, 0, ['Knob'])
    },
    parts({ add, col, line }) {
      for (const [x, name] of [[15.75, 'Gauge'], [16.75, 'Swirl']] as const)
        add(col(x), line(0.52), 13.4, 13.4, '#232427', { lift: 8.6, kind: 'dial', draw: layers(fill('#2b2c2f'), symbol(name, '#cfd3d9', 0.56)) })
      add(col(16.75), line(3.7), 14, 13, '#303134', { lift: 0.12, kind: 'decal', draw: symbol('Sail', '#77797d', 0.85) })
    },
  },
)

add(
  {
    id: 'makr', brand: 'Corsair', name: 'MAKR 75', color: 'Black · White · Yellow', size: '75%',
    body: [330, 143], grid: [16.25, 6.35],
    palette: '35363a f3f3f2 27282b eee62c c9d0bd c4bb1f',
    tech: 'Mechanical', sw: ['MLX Pulse', 'Linear, thocky', 'e6c62f'],
    review: 'corsair-makr-75-test.92860',
    look: { legend: corsairNew, stem: '#e6c62f', housing: '#2c2d30', rim: 4.6, dial: [17, 11.4], face: layers(spun('#2b2c30'), notches('#55575c')) },
    extra: { deck: 11.6, radius: 4.4, plate: '#1b1c1f', knob: '#1c1d20' },
  },
  {
    keys(row) {
      functions(row, 0, [1.25, 5.4, 9.55])
      row(13.75, 0, ['Delete'])
      row(15.25, 0, ['Knob'])
      block(row, 0, 1.35, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.35, [...left, ...wide('AltRight', 'Fn')])
      row(14.25, 4.35, ['ArrowUp'])
      row(13.25, 5.35, arrows)
      ;['Home', 'PageUp', 'PageDown', 'End'].forEach((code, i) => row(15.25, 1.35 + i, [code]))
    },
    tint(k) {
      if (/^F\d/.test(k.code)) k.color = '#27282b'
      if (k.color === '#27282b') k.ink = '#8b8f8c'
      if (k.code === 'Enter') {
        k.color = '#eee62c'
        k.ink = '#c4bb1f'
      }
    },
    parts({ add, back, front, col, line }) {
      add(col(7.7), back(4.6), 46, 4, '#35363a', { lift: 0.1, kind: 'decal', draw: text('CORSAIR', '#17181a', { size: 0.92, spacing: 0.32, weight: 700 }) })
      add(0, front(4.4), 8, 6, '#35363a', { lift: 0.1, kind: 'decal', draw: symbol('Sail', '#a9acb1', 0.94) })
      // Status lights on the piece between Fn and the arrows.
      add(col(12.12), line(5.85), 5, 15, '#1f2023', { r: 0.8, lift: 0.12, draw: layers(...[0.14, 0.38, 0.62, 0.86].map((y) => inside(0.3, y - 0.07, 0.4, 0.14, dots(1, '#aeb3b9', 0.7)))) })
    },
  },
)

add(
  {
    id: 'van96', brand: 'Corsair', name: 'VANGUARD PRO 96', color: 'Black', size: '96%',
    body: [387, 140], grid: [19.25, 6.1],
    palette: '343538 28292c 28292c 28292c dfe2e8',
    tech: 'Magnetic', sw: ['MGX Hyperdrive', 'Adjustable magnetic', 'd7c23b'],
    review: 'corsair-vanguard-pro-96-test.94161',
    look: { legend: corsairNew, stem: '#d8c43e', housing: '#c5c8cb', dial: [15.6, 13.4],
      face: layers(spun('#8b8685'), notches('#3a3a3d')) },
    extra: { deck: 13.6, radius: 6.5, plate: '#161719', knob: '#1f2023' },
  },
  {
    keys(row) {
      row(0, 0, ['Escape', ...F, 'PrintScreen', 'Delete'])
      row(18.25, 0, ['Knob'])
      block(row, 0, 1.1, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.1, [...left, 'AltRight', 'Fn', 'Hexagon'])
      row(14.15, 4.1, ['ArrowUp'])
      row(13.15, 5.1, arrows)
      numpad(row, 15.25, 1.1, true)
    },
    tint(k) {
      if (/^F\d/.test(k.code)) k.front = ['▸', '◂', '☼'][Number(k.code.slice(1)) % 3]
    },
    parts({ add, col, line, left, front }) {
      add(col(16.6), line(0.5), 50, 19, '#050607', {
        lift: 1.2, kind: 'screen',
        draw: layers(
          fill('#07080a'),
          inside(0.04, 0.08, 0.92, 0.84, blend('#0c1522', '#1d3a6e', '#6b2f86')),
          inside(0.34, 0.1, 0.32, 0.8, symbol('Sail', '#ffffff', 0.72)),
        ),
      })
      // Six buttons along the left side of the case.
      for (let i = 0; i < 6; i++) add(left(1.9), line(0.55 + i), 3, 17.4, '#232427', { r: 0.7, lift: 0.35 })
      add(left(25), front(4.2), 34, 4, '#343538', {
        lift: 0.1, draw: text('//VANGUARD', '#d2d5d9', { size: 0.72, align: 'left', spacing: 0.08 }),
      })
    },
  },
)

add(
  {
    id: 'galleon', brand: 'Corsair', name: 'GALLEON 100 SD', color: 'Black', size: '100%',
    body: [448, 159], grid: [22.3, 6.3], offset: 5,
    palette: '232426 27282b 27282b 27282b e3e5e9',
    tech: 'Mechanical', sw: ['MLX Pulse', 'Linear, thocky', 'e6c62f'],
    review: 'corsair-galleon-100-sd-test.95879',
    look: { legend: corsairNew, stem: '#e6c62f', housing: '#2c2d30', lift: 0.4, dial: [15.4, 14], face: spun('#8d8987') },
    extra: { deck: 12.4, radius: 6, knob: '#1b1c1f' },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.3)
      row(20.95, -0.38, ['Knob'])
    },
    tint(k) {
      if (k.code === 'ContextMenu') k.front = 'Menu'
    },
    parts({ add, col, line }) {
      const x = col(20.32)
      // A gunmetal plate inside the black case.
      add(0, 0, 434, 145, '#4b4b4d', { lift: 0.2, r: 3 })
      // The Stream Deck panel: two dials, a display and twelve keys with their own screens.
      add(x, line(3.05), 67, 141, '#08090a', { r: 4, lift: 0.7 })
      add(col(19.2), line(0.12), 15.4, 15.4, '#1b1c1f', { lift: 13.3, rise: 0.7, kind: 'dial', draw: spun('#8d8987') })
      add(x, line(1.68), 60, 31, '#0a0b0d', {
        r: 1, lift: 0.4, rise: 0.7, kind: 'screen',
        draw: layers(
          blend('#262b52', '#8a7bd8', '#d9d4f2', '#5b4aa6', '#1d1b3f'),
          symbol('Sail', '#ffffff', 0.6),
        ),
      })
      const icons = [
        'MediaTrackPrevious', 'MediaPlayPause', 'MediaTrackNext', 'AudioVolumeDown', 'Hexagon',
        'AudioVolumeUp', 'Tab', 'Calculator', 'ShiftLeft', 'ContextMenu', 'MetaLeft', 'Enter',
      ]
      icons.forEach((name, i) =>
        add(x + ((i % 3) - 1) * 20.4, line(3.18) + Math.floor(i / 3) * 18.4, 15.6, 15, '#5d6064', {
          r: 2.6, lift: 2.4, rise: 0.7, kind: 'screen',
          draw: layers(fill('#74777b', 0.14), symbol(name, '#ffffff', 0.5)),
        }),
      )
    },
    bars({ bar, ring, col, line, back }) {
      for (const x of [19.2, 21.45]) ring(col(x), line(0.12), 8.8, 0.6, { off: '#2a2b2e', thick: 1.1 })
      bar(36, (u) => ({
        x: col(9.12) + (u - 0.5) * 338, z: back(9.5), w: 10.2, h: 3, r: 0.2, rise: 0, lift: 0.4,
        off: '#1a1b1d',
      }))
    },
  },
)

add(
  {
    id: 'k100air', brand: 'Corsair', name: 'K100 AIR WIRELESS', color: 'Black', size: '100%',
    body: [436, 157], grid: [22.5, 6.25], offset: 13,
    palette: '3a3a3d 2a2b2d 2a2b2d 2a2b2d dfe1e5',
    tech: 'Mechanical', sw: ['MX Ultra Low Profile Tactile', 'Ultra-low tactile', '6f7f94'],
    review: 'corsair-k100-rgb-air-test.81827',
    look: {
      legend: { ...corsair, words: 'icons', place: 'top', size: 0.92, arrows: 'chevron' },
      cap: 'thin', brushed: true, stem: '#c9ccd0', housing: '#8d9094',
    },
    extra: { low: true, deck: 4.6, angle: 1.9, travel: 1.8, capHeight: 3.3, radius: 2.4 },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.25)
      row(18.5, 0, ['G1', 'G2', 'G3', 'G4'])
      numpad(row, 18.5, 1.25)
    },
    tint(k) {
      if (/^(Control|Alt|Fn)/.test(k.code)) k.legend = { ...k.legend!, words: 'upper' }
    },
    parts({ add, back, col, right }) {
      add(col(10.6), back(12.5), 141, 22.5, '#0a0a0b', { r: 0.5, lift: 0.35, draw: symbol('Sail', '#f0f1f3', 0.5) })
      const button = { r: 1.4, lift: 1.1 }
      ;['Profile', 'Sun', 'Lock'].forEach((name, i) =>
        add(col(2.55 + i), back(14), 14.5, 8.6, '#242527', { ...button, draw: symbol(name, '#d5d8dc', 0.5) }),
      )
      ;['MediaTrackPrevious', 'MediaPlayPause', 'MediaTrackNext'].forEach((name, i) =>
        add(col(15.75 + i), back(14), 14.5, 8.6, '#242527', { ...button, draw: symbol(name, '#d5d8dc', 0.45) }),
      )
      add(right(63), back(14), 13.5, 8.6, '#242527', { ...button, draw: symbol('AudioVolumeMute', '#d5d8dc', 0.55) })
      add(right(32), back(14), 36, 8, '#151617', { r: 1.6, lift: 1.7, draw: ridges(false, 5) })
    },
  },
)

add(
  {
    id: 'van99', brand: 'Corsair', name: 'VANGUARD AIR 99 WIRELESS', color: 'Black', size: '96%',
    body: [425, 138], grid: [21.45, 6], offset: 2,
    palette: '3b3c3f 2c2d30 2c2d30 2c2d30 d5d8dd',
    tech: 'Optical', sw: ['OPX Low Profile', 'Low-profile linear optical', 'dfe2e6'],
    review: 'corsair-vanguard-air-99-wireless-review.96325',
    look: {
      legend: { ...corsairNew, size: 0.86 }, cap: 'soft', stem: '#dcdfe3', housing: '#b9bcc0',
      dial: [15.8, 9.6], face: layers(spun('#9b9694'), notches('#6d6b6b')),
    },
    extra: { low: true, deck: 8.6, travel: 2.8, capHeight: 6, radius: 5.5, plate: '#17181a', knob: '#17181a' },
  },
  {
    keys(row) {
      units(6, (i) => 'S' + (i + 1)).forEach((code, i) => row(0, i, [code]))
      row(1.2, 0, ['Escape', ...F, 'Hexagon', 'Calculator', 'Delete'])
      row(20.45, 0, ['Knob'])
      block(row, 1.2, 1, 'Backquote', [['ShiftRight', 1.75], 'ArrowUp'])
      row(1.2, 5, [...left, 'AltRight', 'Fn', 'ContextMenu', ...arrows])
      ;['Home', 'PageUp', 'PageDown', 'End'].forEach((code, i) => row(16.2, 1 + i, [code]))
      numpad(row, 17.45, 1)
    },
    tint(k) {
      if (/^S\d/.test(k.code)) {
        k.color = '#2450b2'
        k.clear = true
        k.ink = '#eef3ff'
        k.legend = { ...k.legend!, place: 'center' }
      }
      if (k.code.startsWith('Arrow')) k.legend = { ...k.legend!, place: 'center' }
    },
    parts({ add, col, line, back }) {
      add(col(19.45), line(0.44), 74, 20, '#060708', { r: 1.5, lift: 0.5 })
      add(col(18.72), line(0.44), 48, 17, '#07080a', {
        lift: 0.3, rise: 0.5, kind: 'screen',
        draw: layers(
          fill('#08090b'),
          inside(0.42, 0.08, 0.3, 0.84, symbol('Sail', '#e9f06a', 0.62)),
          inside(0.12, 0.2, 0.18, 0.6, dots(1, '#f1f3f5', 0.35)),
          inside(0.8, 0.14, 0.12, 0.7, text('99', '#ffffff', { size: 0.6 })),
        ),
      })
      add(col(9.4), back(3), 36, 3, '#3b3c3f', { lift: 0.12, kind: 'decal', draw: text('CORSAIR', '#0f1012', { size: 0.9, spacing: 0.3 }) })
    },
    bars: ({ ring, col, line }) => ring(col(20.95), line(0.5), 9, 0.6, { off: '#26282c', thick: 1.1 }),
  },
)

const chroma: LegendStyle = { place: 'top', words: 'lower', font: 'light', inline: true, arrows: 'chevron' }

add(
  {
    id: 'elite', brand: 'Razer', name: 'Huntsman Elite', color: 'Black', size: '100%',
    body: [445, 139], grid: [22.5, 6.3],
    palette: '323336 27282b 27282b 27282b e2e5ea',
    tech: 'Optical', sw: ['Razer Purple', 'Clicky optical', 'ad5fda'],
    review: 'razer-huntsman-elite-test.64199',
    look: { legend: chroma, stem: '#8b5bb5', housing: '#2b2c2f', lift: 0.5, dial: [21, 8.6],
      face: layers(fill('#2b2c30'), rings([0.66, '#3a3b40']), symbol('AudioVolumeMute', '#1b1c1f', 0.2)) },
    extra: { deck: 11.4, travel: 3.5, radius: 2.4, knob: '#212226' },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.3)
      row(21.5, 0, ['Knob'])
      numpad(row, 18.5, 1.3)
    },
    parts({ add, col, line }) {
      ;['MediaTrackPrevious', 'MediaPlayPause', 'MediaTrackNext'].forEach((name, i) =>
        add(col(18.98 + i * 0.88), line(0.5), 12.6, 12.6, '#2a2b2e', { kind: 'dial', lift: 4.6, draw: layers(fill('#303135'), symbol(name, '#8b8f96', 0.46)) }),
      )
    },
    bars({ edge, ring, col, line }) {
      // Underglow on three sides, with the dial ring as its own light.
      edge('lrf', { off: '#6e7074', step: 12, under: true, inset: 1.5, thick: 2 })
      ring(col(22), line(0.5), 7.3, 8.25, { off: '#4a4c52', thick: 1.1 })
    },
  },
)

add(
  {
    id: 'hte', brand: 'Razer', name: 'Huntsman Tournament Edition', color: 'Black', size: 'TKL',
    body: [362, 140], grid: [18.25, 6.3],
    palette: '333436 27282a 27282a 27282a dfe2e7',
    tech: 'Optical', sw: ['Razer Red', 'Linear optical', 'd8483f'],
    review: 'razer-huntsman-tournament-edition-test.69554',
    look: { legend: { ...chroma, size: 0.96 }, stem: '#c0382f', housing: '#2b2c2f', lift: 0.5 },
    extra: { deck: 11.4, travel: 3, radius: 4.6 },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.3, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.3, [...left, ...right])
      navigation(row, 15.25, 1.3)
    },
    parts({ add, col, line }) {
      add(col(16.75), line(3.82), 40, 6, '#333436', { lift: 0.12, kind: 'decal', draw: text('RAZER', '#1f2021', { size: 0.72, spacing: 0.42, weight: 600 }) })
    },
  },
)

const ducky: LegendStyle = { place: 'corner', words: 'icons', inline: true, size: 0.86, arrows: 'solid' }

add(
  {
    id: 'sf2', brand: 'Ducky', name: 'One 2 SF', color: 'Black · White', size: '65%',
    body: [325, 108], grid: [16.3, 5],
    palette: '202124 2a2b2e 2a2b2e 2a2b2e d9dce1',
    tech: 'Mechanical', sw: ['MX Silent Red', 'Silent red', 'ed8f92'],
    review: 'ducky-one-2-sf-test.70633',
    look: { legend: ducky, stem: '#e79a9c', housing: '#eceded', rim: 3.6 },
    extra: { deck: 11.6, travel: 3.7, radius: 1.6, plate: '#e9eaeb', base: '#ececed' },
  },
  {
    keys: (row) =>
      compact(row, ['Delete', 'PageUp', 'PageDown'], ['AltRight', 'Fn', 'ControlRight'], 13, 0.3),
    tint(k) {
      layered(k)
      if (k.code === 'Enter') {
        k.color = '#d8202f'
        k.ink = '#f6c9cc'
      }
      if (/^(Page|Delete|Escape|Control|Alt|Fn)/.test(k.code)) k.legend = { ...ducky, words: undefined }
      if (k.code === 'PageUp') k.front = 'Home'
      if (k.code === 'PageDown') k.front = 'End'
      if (k.code === 'Space') k.front = inside(0.72, 0.26, 0.18, 0.5, duckyMark('#c98a72'))
    },
  },
)

add(
  {
    id: 'onex', brand: 'Ducky', name: 'One X', color: 'Classic Black', size: '60%',
    body: [308, 124], grid: [15, 5], offset: -3,
    palette: '2f343a 26282c 26282c 26282c cfd3d9',
    tech: 'Inductive', sw: ['Ducky Inductive', 'Adjustable inductive', 'f0c32f'],
    review: 'ducky-one-x-test.90175',
    look: { legend: ducky, stem: '#f0b429', housing: '#ecebe2', rim: 4.8 },
    extra: { deck: 11.8, radius: 1.8, angle: 8, plate: '#e8e9ea' },
  },
  {
    keys(row) {
      block(row, 0, 0, 'Escape', [['ShiftRight', 2.75]])
      row(0, 4, [...left, ...wide('AltRight', 'MetaRight', 'Fn', 'ControlRight')])
    },
    tint(k) {
      layered(k)
      if (k.code === 'Enter') {
        k.color = '#f2b283'
        k.ink = '#fff2e6'
      }
      if (/^(Escape|Control|Alt|Fn)/.test(k.code)) k.legend = { ...ducky, words: undefined }
      const layer: Record<string, string> = {
        KeyQ: 'BT1', KeyW: 'BT2', KeyE: 'BT3', KeyP: 'Pause', KeyJ: 'Ins', KeyN: 'Home', KeyM: 'End',
        Backspace: 'Del', MetaLeft: 'Lock',
      }
      if (layer[k.code]) k.front = layer[k.code]
    },
  },
)

add(
  {
    id: 'outlaw', brand: 'Ducky', name: 'ProjectD Outlaw65', color: 'Black · White', size: '65%',
    body: [333, 128], grid: [16, 5],
    palette: '1b1c1e f3f2ef f3f2ef f3f2ef 2b2c2f',
    tech: 'Mechanical', sw: ['MX2A Red · FR4', 'Linear red, FR4 plate', 'dc4a42'],
    review: 'ducky-project-d-outlaw-65-test.87000',
    look: {
      legend: { place: 'corner', words: undefined, inline: true, size: 0.82, arrows: 'solid' },
      stem: '#c9372f', housing: '#cfd2d4', rim: 5.4,
    },
    extra: { deck: 15, radius: 1.4, angle: 6.5, capHeight: 9.6, plate: '#101113' },
  },
  {
    keys: (row) => compact(row, ['Delete', 'PageUp', 'PageDown', 'End'], wide('AltRight', 'Fn')),
    tint(k) {
      // Letters, digits and arrows are printed in red.
      if (k.letter || k.shift || k.code.startsWith('Arrow')) k.ink = '#d8433f'
      if (/^(Shift|Tab|Backspace|Enter|Meta|Caps)/.test(k.code)) k.legend = { ...k.legend!, words: 'icons' }
      if (k.code === 'Escape') {
        k.icon = 'Duck'
        k.front = 'Esc'
      }
    },
    parts({ add, back }) {
      add(38, back(6), 60, 4.6, '#1b1c1e', { lift: 0.12, kind: 'decal', draw: text('ProjectD | Outlaw', '#d9dadc', { size: 0.86, italic: true }) })
    },
  },
)
lineup.at(-1)!.banks.push('outlaw1')
recordings.outlaw1 = [
  'MX2A Red · POM', 'Linear red, POM plate', '#e9776f', 'ComputerBase · ProjectD Outlaw65',
  recordings.outlaw[4],
]

add(
  {
    id: 'extreme', brand: 'ASUS', name: 'ROG Azoth Extreme', color: 'Gunmetal', size: '75%',
    body: [332, 139], grid: [16.25, 6.32],
    palette: '4a4746 2a2a2c 2a2a2c 2a2a2c cfd2d8',
    tech: 'Mechanical', sw: ['ROG NX Snow', 'Linear', 'dfe6ee'],
    review: 'asus-rog-azoth-extreme-test.89026',
    look: {
      legend: { place: 'corner', inline: true, size: 0.84, arrows: 'chevron' }, stem: '#e6ebf0',
      housing: '#b9bdc2', rim: 4.6,
    },
    extra: { deck: 11.8, radius: 3, plate: '#161618', base: '#2a2a2c' },
  },
  {
    keys(row) {
      functions(row, 0, [1.35, 5.5, 9.65])
      block(row, 0, 1.32, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.32, [...left, 'AltRight', 'Fn', 'ControlRight'])
      row(14.15, 4.32, ['ArrowUp'])
      row(13.15, 5.32, arrows)
      ;['Insert', 'Delete', 'PageUp', 'PageDown'].forEach((code, i) => row(15.25, 1.32 + i, [code]))
    },
    tint(k) {
      const under: Record<string, string> = { Insert: 'Pause', Delete: 'ScrLk', PageUp: 'Home', PageDown: 'End', Tab: 'PC/Mac', MetaLeft: 'Lock' }
      if (under[k.code]) k.front = under[k.code]
      if (/^(Tab|Shift|Enter|Backspace)/.test(k.code)) k.legend = { ...k.legend!, words: 'icons' }
    },
    parts({ add, col, line, right }) {
      // A color OLED, and a three-way knob mounted on the right side.
      add(col(15), line(0.5), 40, 18.4, '#0b0b0c', {
        r: 1.6, lift: 1.2, kind: 'screen',
        draw: layers(
          fill('#070708'),
          inside(0.04, 0.14, 0.4, 0.72, eye('#e8322f')),
          inside(0.46, 0.14, 0.5, 0.4, text('14:28', '#f4f5f7', { size: 0.9 })),
          inside(0.46, 0.56, 0.5, 0.26, text('2.4G  100%', '#a7adb5', { size: 0.82 })),
        ),
      })
      add(right(5.6), line(0.62), 9.4, 24, '#29292b', { r: 0.8, lift: 1.6 })
      add(right(5.2), line(0.62), 6.2, 14, '#1a1a1c', { r: 2.6, lift: 3.4, draw: ridges(true, 5) })
    },
  },
)

add(
  {
    id: 'morph', brand: 'ASUS', name: 'ROG Strix Morph 96 Wireless', color: 'Black', size: '96%',
    body: [398, 134], grid: [19.25, 6.2],
    palette: '575358 2a2b2e 2a2b2e 2a2b2e e0e3e8',
    tech: 'Mechanical', sw: ['ROG NX Snow V2', 'Linear', 'd5dde8'],
    review: 'asus-strix-morph-96-wireless-review.96701',
    look: {
      legend: { place: 'corner', size: 1.04, arrows: 'chevron' }, stem: '#e6ebf0', housing: '#d5d8dc',
      rim: 4.2,
    },
    extra: { deck: 12, radius: 3, plate: '#d8d9db', base: '#2b2b2e' },
  },
  {
    keys(row) {
      functions(row, 0, [1.25, 5.4, 9.55])
      row(13.85, 0, ['Home'])
      row(15.25, 0, ['Insert', 'Delete', 'PageUp', 'PageDown'])
      block(row, 0, 1.2, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.2, [...left, 'AltRight', 'Fn', 'ControlRight'])
      row(14.12, 4.2, ['ArrowUp'])
      row(13.12, 5.2, arrows)
      numpad(row, 15.25, 1.2, true)
    },
    tint(k) {
      const under: Record<string, string> = {
        Home: 'End', Insert: 'ScrLk', Delete: 'Pause', ArrowLeft: 'Mode', ArrowUp: 'Light', ArrowDown: 'Light',
        ArrowRight: 'Mode', Tab: 'PC/Mac', MetaLeft: 'Lock', AltLeft: 'Macro',
      }
      if (under[k.code]) k.front = under[k.code]
      if (/^(Tab|Shift|Enter|Backspace|NumpadEnter)/.test(k.code)) k.legend = { ...k.legend!, words: 'icons' }
      if (k.code === 'Space')
        k.draw = layers(
          inside(0.05, 0.4, 0.36, 0.2, text('REPUBLIC OF GAMERS', '#e8ebef', { size: 0.86, stretch: 1.15, align: 'left', weight: 700 })),
          inside(0.46, 0.2, 0.08, 0.05, fill('#e8ebef')),
          inside(0.77, 0.1, 0.16, 0.8, eye('#dfe2e6', 6)),
          polygon([[0.045, 0.1], [0.066, 0.1], [0.045, 0.22]], '#e8ebef'),
        )
    },
    parts({ add, left, col, line }) {
      // The volume wheel sticks out of the left side.
      add(left(-0.4), line(0.75), 6.4, 15, '#161618', { r: 2.4, lift: 5, rise: -6.4, draw: ridges(true, 5) })
      add(col(15.125), line(2.75), 3.2, 54, '#3b3a3e', {
        r: 0.4, lift: 0.3, draw: text('IN ME I TRUST', '#a9a7ad', { size: 0.62, spacing: 0.9, turn: Math.PI / 2 }),
      })
    },
    bars: ({ edge }) => edge('lr', { off: '#6d6c71', step: 11, under: true, inset: 1.5, thick: 2 }),
  },
)

const slim: LegendStyle = { place: 'top', words: 'upper', font: 'light', size: 0.98, arrows: 'chevron' }

add(
  {
    id: 'sk621', brand: 'Cooler Master', name: 'SK621', color: 'Gunmetal', size: '65%',
    body: [293, 103], grid: [15, 5],
    palette: '8b8582 34363a 34363a 34363a e3e6ea',
    tech: 'Mechanical', sw: ['MX Low Profile Red', 'Low-profile red', 'dd443b'],
    review: 'cooler-master-sk621-630-test.67406',
    look: { legend: slim, cap: 'flat', brushed: true, stem: '#c43a33', housing: '#33353a' },
    extra: { low: true, deck: 7.2, angle: 1.2, capHeight: 5.6, radius: 2.2, base: '#5e5a58' },
  },
  {
    keys(row) {
      block(row, 0, 0, 'Escape', ['ShiftRight', 'ArrowUp', 'Delete'], 2)
      row(0, 4, [...left, 'Hexagon', 'ContextMenu', ...arrows])
    },
    tint(k) {
      if (k.code === 'ShiftRight') k.legend = { ...k.legend!, words: 'icons' }
    },
  },
)

add(
  {
    id: 'sk630', brand: 'Cooler Master', name: 'SK630', color: 'Gunmetal', size: 'TKL',
    body: [354, 126], grid: [18.25, 6.35],
    palette: 'a19c99 303236 303236 303236 e3e6ea',
    tech: 'Mechanical', sw: ['MX Low Profile Red', 'Low-profile red', 'dd443b'],
    review: 'cooler-master-sk621-630-test.67406',
    look: { legend: slim, cap: 'flat', brushed: true, stem: '#c43a33', housing: '#33353a' },
    extra: { low: true, deck: 7.4, angle: 1.4, capHeight: 5.6, radius: 2.2, base: '#6a6664' },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.35, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.35, [...left, ...wide('AltRight', 'MetaRight', 'Hexagon', 'ControlRight')])
      navigation(row, 15.25, 1.35)
    },
  },
)

add(
  {
    id: 'vulcan', brand: 'ROCCAT', name: 'Vulcan 120 AIMO', color: 'Silver', size: '100%',
    body: [462, 160], grid: [22.7, 6.35], offset: 5,
    palette: '9c9c9e 2b2c2e 2b2c2e 2b2c2e e6e9ed',
    tech: 'Mechanical', sw: ['ROCCAT Titan', 'Tactile', '8d6a4f'],
    review: 'roccat-vulcan-120-aimo-test.64154',
    look: {
      legend: { place: 'top', words: 'upper', font: 'wide', size: 0.86, arrows: 'chevron' }, cap: 'chip',
      brushed: true, lift: 3.6, stem: '#a9764c', housing: '#d9dcde', dial: [18, 13], grip: 'ribs', face: fill('#222326'),
    },
    extra: { low: true, deck: 8.4, angle: 5, travel: 3.6, capHeight: 3.7, radius: 3.6, base: '#1c1d1f', knob: '#1a1b1d' },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.35, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.35, [...left, ...right])
      navigation(row, 15.35, 1.35)
      row(21.5, -0.35, ['Knob'])
      numpad(row, 18.7, 1.35)
    },
    tint(k) {
      if (/^(Shift|Tab|Caps|Enter|Backspace)/.test(k.code)) k.legend = { ...k.legend!, words: 'icons' }
    },
    parts({ add, col, line, back, front }) {
      add(col(20.05), back(10.5), 58, 8.6, '#9c9c9e', { lift: 0.15, kind: 'decal', draw: text('ROCCAT', '#232426', { size: 0.96, stretch: 1.35, spacing: 0.08, italic: true, weight: 800 }) })
      ;['AudioVolumeMute', 'Hexagon', 'AudioVolumeUp'].forEach((name, i) =>
        add(col(19.15 + i * 0.86), line(0.26), 9.6, 9.6, '#2a2b2d', { lift: 1.6, r: 1.4, draw: symbol(name, '#dfe2e6', 0.62) }),
      )
      add(col(22), line(0.15), 26, 26, '#9c9c9e', { r: 13, lift: 0.1, kind: 'decal', draw: arc(0.94, '#3a3b3d', 0.7, 2.44) })
      for (const x of [2, 5]) add(col(x), line(-0.24), 4.6, 4.6, '#29292b', { r: 2.3, lift: 0.3 })
      // The dark lip that the palm rest snaps onto.
      add(0, front(3.4), 458, 6, '#1a1b1d', { r: 1.6, lift: 0.7 })
      add(0, front(6.6), 236, 3.4, '#1a1b1d', { r: 0.8, lift: 0.7 })
    },
  },
)

add(
  {
    id: 'gk50', brand: 'MSI', name: 'Vigor GK50 Low Profile', color: 'Black', size: '100%',
    body: [435, 141], grid: [22.5, 6.3],
    palette: '4a4a52 26272a 26272a 26272a e8ebef',
    tech: 'Mechanical', sw: ['Kailh Low Profile White', 'Low-profile clicky', 'eceef1'],
    review: 'msi-vigor-gk50-low-profile-test.69613',
    look: {
      legend: { place: 'center', words: 'upper', font: 'wide', size: 0.88, arrows: 'solid' }, cap: 'bevel',
      brushed: true, stem: '#eceef1', housing: '#2b2c2f', lift: 0.4,
    },
    extra: { low: true, deck: 9, angle: 3.6, travel: 3, capHeight: 6, radius: 6 },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.3)
      numpad(row, 18.5, 1.3)
    },
    parts({ add, col, line, front, right }) {
      add(col(16.35), line(4.12), 48, 40, '#4a4a52', { lift: 0.12, kind: 'decal', draw: dragon('#33333a') })
      add(right(44), line(0.05), 82, 7, '#101113', { r: 0.6, lift: 1.4, draw: polygon([[0, 0], [0.12, 1], [0, 1]], '#4a4a52') })
      add(right(44), line(0.72), 60, 4, '#4a4a52', { lift: 0.12, kind: 'decal', draw: text('1        A        G', '#25262a', { size: 0.95 }) })
      add(-54, front(3.6), 290, 5.4, '#121315', { r: 1, lift: 0.6 })
      add(152, front(2.4), 116, 2.6, '#121315', { r: 0.6, lift: 0.6 })
    },
  },
)

// The NZXT layout: seventeen columns with no gaps.
function dense(row: AddRow, x = 0) {
  row(x, 0, ['Escape', ...F, 'F13', 'PrintScreen', 'ScrollLock', 'Pause'])
  block(row, x, 1, 'Backquote', [['ShiftRight', 2.75]])
  row(x + 15, 1, ['Insert', 'Home'])
  row(x + 15, 2, ['Delete', 'End'])
  row(x + 15, 3, ['NZXT', 'PageUp'])
  row(x + 15, 4, ['ArrowUp', 'PageDown'])
  row(x, 5, [...left, ...wide('AltRight', 'Fn', 'ControlRight')])
  row(x + 14, 5, arrows)
}
const nzxt: LegendStyle = { place: 'top', words: 'icons', inline: true, size: 0.86, arrows: 'solid' }
function nzxtSide({ add, left, line }: PartKit, dark: string, tone: string) {
  add(left(4), line(0.55), 6.4, 16, dark, { r: 1.4, lift: 1.6, draw: ridges(true, 6) })
  for (let i = 0; i < 3; i++) add(left(4), line(1.9 + i * 0.85), 1.3, 1.3, tone, { r: 0.6, lift: 0.14 })
}
function nzxtWords(k: KeyDef) {
  if (/^(Meta|Shift|Tab|Caps|Enter|Backspace|Arrow)/.test(k.code)) return
  k.legend = { ...k.legend!, words: k.brand === 'fmini' ? 'upper' : undefined }
}

add(
  {
    id: 'fmini', brand: 'NZXT', name: 'Function MiniTKL', color: 'White · Black', size: '75%',
    body: [339, 123], grid: [17.3, 6],
    palette: 'f1f1f2 252527 252527 252527 cfd2d7',
    tech: 'Mechanical', sw: ['Gateron Red', 'Linear red', 'd9413a'],
    review: 'nzxt-function-minitkl-test.79908',
    look: { legend: { ...nzxt, arrows: 'line' }, stem: '#d9413a', housing: '#e6e7e9', lift: 0.6 },
    extra: { deck: 12.4, radius: 1.2, base: '#1c1c1e', plate: '#f4f4f5' },
  },
  {
    keys: (row) => dense(row, 0.3),
    tint: nzxtWords,
    parts: (kit) => nzxtSide(kit, '#222224', '#9b9da1'),
  },
)

add(
  {
    id: 'func2', brand: 'NZXT', name: 'Function 2', color: 'Black', size: '100%',
    body: [445, 128], grid: [22.7, 6.25],
    palette: '3b3634 2b2b2c 2b2b2c 2b2b2c d3d6da',
    tech: 'Optical', sw: ['NZXT Swift Optical', 'Linear optical', 'dc4c42'],
    review: 'nzxt-function-2-test.86885',
    look: { legend: nzxt, stem: '#cf443b', housing: '#dfe1e3', lift: 0.6 },
    extra: { deck: 12, travel: 4, radius: 1.4, base: '#1f1e1e' },
  },
  {
    keys(row) {
      functions(row, 0.3, spread)
      block(row, 0.3, 1.25, 'Backquote', [['ShiftRight', 2.75]])
      row(0.3, 5.25, [...left, ...right])
      navigation(row, 15.5, 1.25)
      numpad(row, 18.7, 1.25)
    },
    tint: nzxtWords,
    parts(kit) {
      nzxtSide(kit, '#1d1d1e', '#a5a7aa')
      const { add, col, line } = kit
      add(col(21.4), line(0.46), 44, 11, '#3b3634', { lift: 0.12, kind: 'decal', draw: text('NZXT', '#161414', { size: 0.94, stretch: 1.25, weight: 850 }) })
      add(col(19.35), line(0.46), 18, 2, '#3b3634', { lift: 0.12, kind: 'decal', draw: dots(3, '#c8c9cb', 0.7) })
    },
  },
)

add(
  {
    id: 'felite', brand: 'NZXT', name: 'Function Elite MiniTKL', color: 'Black', size: '75%',
    body: [348, 133], grid: [17, 6],
    palette: '5b565c 2c2c2e 2c2c2e 2c2c2e d3d6da',
    tech: 'Magnetic', sw: ['NZXT Magnetic', 'Adjustable magnetic', '9a6fd0'],
    review: 'nzxt-function-elite-minitkl-test.91085',
    look: { legend: nzxt, stem: '#8f6bc0', housing: '#d5d7da', rim: 4 },
    extra: { deck: 12.2, radius: 6, plate: '#141416', base: '#232325' },
  },
  {
    keys: (row) => dense(row),
    tint: nzxtWords,
    parts({ add, right, front }) {
      add(right(60), front(5.6), 34, 5.6, '#2a282b', { r: 0.6, lift: 0.3, draw: text('NZXT', '#8d8a90', { size: 0.7, stretch: 1.3, weight: 800 }) })
    },
    bars: ({ edge }) => edge('lrfb', { off: '#7b767d', step: 9.5, inset: 10.4, thick: 1.5 }),
  },
)

const xtrfy: LegendStyle = { place: 'top', words: 'icons', font: 'wide', size: 0.82, arrows: 'solid' }

add(
  {
    id: 'mx31', brand: 'CHERRY', name: 'MX 3.1', color: 'White', size: '100%',
    body: [435, 138], grid: [22.5, 6.1], offset: -4,
    palette: 'e4dedc f7f7f8 f7f7f8 f7f7f8 77797d',
    tech: 'Mechanical', sw: ['MX2A Red', 'Linear red', 'e34d43'],
    review: 'cherry-xtrfy-mx-3-1-test.89793',
    look: { legend: xtrfy, stem: '#d2433b', housing: '#dfe1e3', rim: 5.6 },
    extra: { deck: 11.4, radius: 1.8, plate: '#d9d5d4', angle: 4.4 },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.1, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.1, [...left, ...right])
      navigation(row, 15.25, 1.1)
      row(18.5, 0, ['Calculator', 'MediaTrackPrevious', 'MediaPlayPause', 'MediaTrackNext'])
      numpad(row, 18.5, 1.1)
    },
    tint(k) {
      if (/^(Control|Alt|Fn|Print|Scroll|Pause|Insert|Home|Page|Delete|End|Num)/.test(k.code))
        k.legend = { ...k.legend!, words: 'lower' }
      const at = F.indexOf(k.code)
      if (at >= 0) k.front = ['Mute', 'Vol−', 'Vol+', 'Light', 'Light', 'Mode'][at % 6]
    },
    parts({ add, left, right, front, col, line }) {
      // Raised rails along both sides of the aluminum case.
      for (const x of [left(2.1), right(2.1)]) add(x, 0, 3.4, 136, '#efeae8', { r: 0.7, lift: 1.3 })
      add(0, front(4.6), 96, 6.4, '#e9e4e2', { r: 1.6, lift: 0.5, draw: text('CHERRY', '#b9b2b0', { size: 0.72, stretch: 1.3, weight: 750 }) })
      add(col(16.75), line(3.55), 44, 2.4, '#dcd6d4', { lift: 0.2, rise: -5, draw: dots(3, '#4d4b4b', 0.75) })
    },
    bars: ({ edge }) => edge('lr', { off: '#f0ecea', step: 10, under: true, inset: 1.5, thick: 2 }),
  },
)

add(
  {
    id: 'mx83', brand: 'CHERRY XTRFY', name: 'MX 8.3 TKL Wireless', color: 'Slate', size: 'TKL',
    body: [365, 156], grid: [18.25, 6.3], offset: 9,
    palette: '26272b 717f83 2e343b 2e343b 3a454a 59636b',
    tech: 'Mechanical', sw: ['MX2A Red RGB', 'Linear red', 'dd473e'],
    review: 'cherry-mx-8-3-tkl-test.93288',
    look: { legend: xtrfy, stem: '#d2433b', housing: '#d5d8da', lift: 0.5, dial: [18, 7], grip: 'cross' },
    extra: { deck: 12.4, radius: 3.2, knob: '#2c2e33', base: '#1c1d20' },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      row(17.25, 0, ['Knob'])
      block(row, 0, 1.3, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.3, [...left, ...right])
      navigation(row, 15.25, 1.3, false)
    },
    tint(k) {
      if (middle(k)) k.color = '#2e343b'
      if (k.color === '#2e343b') k.ink = '#59636b'
      if (/^(Control|Alt|Fn|Insert|Home|Page|Delete|End|Escape)/.test(k.code))
        k.legend = { ...k.legend!, words: 'upper' }
    },
    parts({ add, back, col, line, left, right }) {
      // The hinge along the back holds the battery.
      add(0, back(7.4), 363, 14, '#202124', { r: 5, lift: 5.6 })
      for (const x of [left(31), right(31)]) add(x, back(7.4), 0.7, 13.2, '#0d0e0f', { r: 0.2, lift: 0.1, rise: 5.62 })
      add(col(16), line(0.5), 32, 18, '#111214', { r: 1.2, lift: 0.7 })
      add(col(16), line(0.5), 26, 14.6, '#b3b7bb', {
        r: 0.6, lift: 0.3, rise: 0.7, kind: 'screen',
        draw: layers(
          fill('#c3c8cc'),
          inside(0.06, 0.1, 0.88, 0.45, text('14:28', '#1d2024', { size: 0.95 })),
          inside(0.06, 0.6, 0.88, 0.28, text('USB   RGB', '#3b4046', { size: 0.8 })),
        ),
      })
      add(col(16.75), line(3.6), 27, 13.4, '#26272b', {
        lift: 0.12,
        draw: layers(
          outline([[0.02, 0.34], [0.14, 0.06], [0.86, 0.06], [0.98, 0.34]], '#f1f2f4', 0.055, false),
          outline([[0.02, 0.66], [0.14, 0.94], [0.86, 0.94], [0.98, 0.66]], '#f1f2f4', 0.055, false),
          inside(0.05, 0.16, 0.9, 0.36, text('CHERRY', '#f1f2f4', { size: 0.98, stretch: 1.12, weight: 850 })),
          inside(0.05, 0.52, 0.9, 0.34, text('XTRFY', '#f1f2f4', { size: 0.94, stretch: 1.25, weight: 420, spacing: 0.06 })),
        ),
      })
    },
  },
)

add(
  {
    id: 'mx82', brand: 'CHERRY XTRFY', name: 'MX 8.2 PRO TMR', color: 'Black', size: 'TKL',
    body: [350, 120], grid: [18.25, 6.1],
    palette: '3c3b49 2a2b2e 2a2b2e 2a2b2e d8dbe0',
    tech: 'Magnetic', sw: ['MK Crystal Magnetic', 'Linear TMR', 'c9e0ec'],
    review: 'cherry-mx-8-2-pro-tmr-test.96180',
    look: { legend: { ...xtrfy, font: undefined, size: 0.88 }, stem: '#d8e8f0', housing: '#cfdde6', lift: 0.5 },
    extra: { deck: 11.8, radius: 2.4, base: '#24242c' },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.1, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.1, [...left, ...right])
      navigation(row, 15.25, 1.1)
    },
    tint(k) {
      if (/^(Control|Alt|Fn|Insert|Home|Page|Delete|End|Escape|Print|Scroll|Pause)/.test(k.code))
        k.legend = { ...k.legend!, words: 'upper' }
      if (k.code === 'AltLeft' || k.code === 'AltRight') k.under = 'CMD'
      if (k.code === 'ContextMenu') k.under = 'OPT'
      if (k.code === 'Space') {
        k.draw = layers(
          outline([[0.03, 1.1], [0.03, 0.34], [0.045, 0.2], [0.74, 0.2]], '#cf5068', 0.055, false),
          inside(0.75, 0.07, 0.21, 0.27, text('DUALMASTER', '#e9ebee', { size: 0.94, italic: true, weight: 800 })),
        )
      }
    },
    parts({ add, col, line }) {
      add(col(16.75), line(3.6), 52, 7, '#3c3b49', {
        lift: 0.12,
        draw: layers(
          inside(0, 0, 0.56, 1, text('CHERRY', '#f3f4f6', { size: 0.8, stretch: 1.2, weight: 850 })),
          inside(0.58, 0, 0.42, 1, text('XTRFY', '#f3f4f6', { size: 0.8, stretch: 1.25, weight: 420 })),
        ),
      })
    },
  },
)

const logitech: LegendStyle = { place: 'top', words: 'icons', inline: true, size: 0.88, arrows: 'solid' }

add(
  {
    id: 'g515r', brand: 'Logitech', name: 'G515 RAPID TKL', color: 'Black', size: 'TKL',
    body: [368, 150], grid: [18.4, 6.4], offset: 8,
    palette: '323336 2b2c2f 2b2c2f 2b2c2f 8f949b',
    tech: 'Magnetic', sw: ['Low-profile Analog', 'Low-profile magnetic', '8f77c9'],
    review: 'logitech-g515-rapid-tkl-test.94472',
    look: { legend: logitech, stem: '#8f77c9', housing: '#33343a' },
    extra: { low: true, deck: 8, angle: 3, travel: 3, radius: 3, plate: '#222326', capHeight: 6.4 },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.4, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.4, [...left, ...right])
      navigation(row, 15.4, 1.4)
    },
    tint(k) {
      if (/^Key[WASD]$/.test(k.code)) k.color = '#7b7e84'
      if (/^(Control|Alt|Fn|Insert|Home|Page|Delete|End|Escape|Print|Scroll|Pause)/.test(k.code))
        k.legend = { ...k.legend!, words: 'upper' }
    },
    parts({ add, back, left, right }) {
      add(0, back(9), 366, 17, '#4a4b51', { r: 2.6, lift: 1.6 })
      add(left(22), back(9), 9.4, 9.4, '#17181a', { r: 4.7, lift: 1, rise: 1.6, draw: symbol('Gauge', '#aeb2b9', 0.62) })
      add(left(31), back(9), 1.6, 1.6, '#202124', { r: 0.8, lift: 0.1, rise: 1.6 })
      add(right(40), back(9), 22, 4, '#4a4b51', { lift: 0.1, rise: 1.58, kind: 'decal', draw: text('CAPS LOCK', '#a5a8ae', { size: 0.62, spacing: 0.08, weight: 500 }) })
      add(right(53.5), back(9), 1.6, 1.6, '#202124', { r: 0.8, lift: 0.1, rise: 1.6 })
    },
  },
)

add(
  {
    id: 'gx2', brand: 'Logitech', name: 'PRO X2 RAPID', color: 'Black', size: 'TKL',
    body: [363, 144], grid: [18.25, 6.3], offset: 2,
    palette: '414245 27282a 27282a f1f2f3 d7dade 1c1d1f',
    tech: 'Magnetic', sw: ['Gateron KS-20', 'Adjustable magnetic', 'e4e6ea'],
    review: 'logitech-g-pro-x2-rapid-test.99375',
    look: { legend: { ...logitech, size: 0.94 }, stem: '#e8eaee', housing: '#d5d8da', lift: 0.5 },
    extra: { deck: 12, travel: 4.1, radius: 1.8, base: '#252628' },
  },
  {
    keys(row) {
      functions(row, 0, spread)
      block(row, 0, 1.3, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.3, [...left, ...right])
      row(15.3, 0, ['PrintScreen', 'ScrollLock'])
      row(15.3, 1.3, ['Insert', 'Home'])
      row(15.3, 2.3, ['Delete', 'End'])
      row(16.25, 4.3, ['ArrowUp'])
      row(15.25, 5.3, arrows)
    },
    tint(k) {
      if (!/^(Meta|Context|Enter|Backspace|Arrow)/.test(k.code)) k.legend = { ...k.legend!, words: 'upper' }
      if (k.code === 'Escape') {
        k.icon = 'LogiG'
        k.legend = { ...k.legend!, place: 'center' }
      }
    },
    parts({ add, col, line }) {
      // A narrow upright display above a roller and one button.
      const x = col(17.86)
      add(x, line(1.42), 15.4, 57, '#55575b', { r: 2.4, lift: 0.7 })
      add(x, line(1), 11.6, 38, '#0c0d0f', {
        r: 1, lift: 0.3, rise: 0.7, kind: 'screen',
        draw: layers(
          fill('#0a0b0d'),
          inside(0.1, 0.05, 0.8, 0.2, symbol('LogiG', '#ffffff', 0.7)),
          inside(0.1, 0.32, 0.8, 0.16, text('1.2', '#ffffff', { size: 0.95 })),
          inside(0.1, 0.48, 0.8, 0.1, text('mm', '#9aa1ab', { size: 0.95 })),
          inside(0.3, 0.64, 0.4, 0.3, blend('#00b8fc', '#7b5cff')),
        ),
      })
      add(x, line(2.32), 11.6, 9.4, '#2c2d30', { r: 1.4, lift: 2, rise: 0.7, draw: ridges(true, 6) })
      add(x, line(2.8), 11.6, 6, '#a7aaae', { r: 0.8, lift: 1, rise: 0.7 })
    },
  },
)

add(
  {
    id: 'mod007b', brand: 'Akko', name: 'MOD 007B HE', color: 'Cream · White', size: '75%',
    body: [333, 141], grid: [16.25, 6.4],
    palette: 'e4d8c6 f7f7f6 f7f7f6 f7f7f6 26272a',
    tech: 'Magnetic', sw: ['Cream Yellow Magnetic', 'Linear magnetic', 'f0d873'],
    review: 'akko-mod-007b-he-test.87947',
    look: {
      legend: { place: 'corner', size: 0.8, arrows: 'line' }, stem: '#f0d873', housing: '#efe9dc', rim: 5.2,
      dial: [18.6, 11], grip: 'smooth',
    },
    extra: { deck: 13, radius: 3.4, angle: 6, plate: '#d9cdba', knob: '#e6dac9' },
  },
  {
    keys(row) {
      functions(row, 0, [1.3, 5.5, 9.7])
      row(13.95, 0, ['Delete'])
      row(15.25, 0, ['Knob'])
      block(row, 0, 1.4, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.4, [...left, 'AltRight', 'Fn', 'ControlRight'])
      row(14.2, 4.4, ['ArrowUp'])
      row(13.2, 5.4, arrows)
      ;['Home', 'PageUp', 'PageDown', 'End'].forEach((code, i) => row(15.25, 1.4 + i, [code]))
    },
  },
)

add(
  {
    id: 'mod68', brand: 'Akko', name: 'MOD68 HE', color: 'Transparent White', size: '65%',
    body: [316, 106], grid: [16, 5],
    palette: 'ededee eef3f4 eef3f4 eef3f4 ffffff',
    tech: 'Magnetic', sw: ['Akko AstroAim', 'Linear magnetic', 'dfe9e6'],
    review: 'akko-mod68-he-magnetic-keyboard-test.94880',
    look: {
      legend: { place: 'corner', size: 0.7, arrows: 'line' }, clear: true, stem: '#cfe0dc', housing: '#c3d0ce',
      rim: 3.4,
    },
    extra: { deck: 11.6, travel: 3.4, radius: 5, plate: '#f4f4f5' },
  },
  {
    keys: (row) =>
      compact(row, ['Home', 'Delete', 'PageUp', 'PageDown'], ['AltRight', 'Fn', 'ControlRight']),
  },
)

add(
  {
    id: 'fun60', brand: 'MonsGeek', name: 'FUN60 Pro HE', color: 'Black', size: '60%',
    body: [293, 103], grid: [15, 5],
    palette: '252628 2c2d2f 2c2d2f 2c2d2f c9cdd3',
    tech: 'Magnetic', sw: ['Akko Glare', 'Linear magnetic', 'e8d9f0'],
    review: 'akko-monsgeek-fun-60-pro-test.92933',
    look: { legend: { place: 'front' }, stem: '#e4d6ee', housing: '#d5d8da', rim: 2.6 },
    extra: { deck: 12.4, travel: 3.4, radius: 2.6, plate: '#121315' },
  },
  {
    keys(row) {
      block(row, 0, 0, 'Escape', [['ShiftRight', 2.75]])
      row(0, 4, [...left, ...right])
    },
    parts({ add, right, front }) {
      add(right(25), front(1.9), 38, 2.7, '#252628', { lift: 0.1, kind: 'decal', draw: text('MONSGEEK', '#6b6880', { size: 0.95, stretch: 1.4, weight: 800 }) })
    },
  },
)

add(
  {
    id: 'k98m', brand: 'Logitech', name: 'Alto Keys K98M', color: 'Lilac', size: '98%',
    body: [401, 147], grid: [19.5, 6.47], offset: 3.3,
    palette: 'e3e5ee 7f8cc9 7f8cc9 c9cacd ffffff',
    tech: 'Mechanical', sw: ['Marble', 'Linear', 'd9dbe6'],
    review: ['GIGAZINE · Alto Keys K98M', 'https://www.youtube.com/watch?v=k_BzQQ0TUq4'],
    look: {
      legend: { place: 'top' }, stem: '#eceef5', housing: '#dfe3f0', rim: 4, printed: true, port: 0.154,
      openings: [[-0.16, -0.18, 19.66, 6.36], [13.12, 5, 16.4, 6.6]],
    },
    extra: {
      deck: 15.6, angle: 3.6, travel: 4, radius: 15, base: '#8a95d3', plate: '#d5dbea',
      link: 'https://www.logitech.com/zh-tw/shop/p/alto-keys-k98m.920-013580',
    },
  },
  {
    keys(row) {
      functions(row, 0, [1.67, 6.33, 11])
      row(15.5, 0, ['Delete', 'End', 'PageUp', 'PageDown'])
      block(row, 0, 1.23, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.23, [...left, 'AltRight', 'Fn', 'ControlRight'])
      row(14.26, 4.47, ['ArrowUp'])
      row(13.26, 5.47, arrows)
      numpad(row, 15.5, 1.23, true)
    },
    tint: alto,
    parts({ add, left, right, back, front, col, line }) {
      // Screws show through the clear top cover, five along the back and four along the front.
      const screw = (x: number, z: number) => {
        add(x, z, 4.8, 4.8, '#7f86b4', { r: 2.4, lift: 0.14 })
        add(x, z, 2, 2, '#c6cae0', { r: 1, lift: 0.1, rise: 0.12 })
      }
      for (const x of [left(26), left(113), 0, right(113), right(26)]) screw(x, back(7.8))
      for (const x of [left(26), left(113), 0, right(26)]) screw(x, front(6.2))
      add(col(15.25), line(1.12), 2.4, 2.4, '#35e06a', { r: 1.2, lift: 0.2, rise: -4 })
    },
  },
)

add(
  {
    id: 'magic', brand: 'Apple', name: 'Magic Keyboard', color: 'White · Touch ID', size: '75%',
    body: [278.9, 114.9], grid: [14.5, 5.844],
    palette: 'c4c5c7 f5f6f9 f5f6f9 f5f6f9 85868c',
    tech: 'Scissor', sw: ['Scissor', 'Quiet tactile', 'c3c6cd'],
    // Four of the sixteen samples come from https://freesound.org/people/MinecraftM153/sounds/634107/.
    // Both recordings are in the public domain (CC0).
    review: ['Freesound · Magic Keyboard', 'https://freesound.org/people/muffinrealsound/sounds/521678/'],
    look: {
      legend: { place: 'center' }, cap: 'island', stand: 1.1, rim: 2.6, openings: 'keys', wedge: true, port: 0,
    },
    extra: {
      low: true, deck: 0.8, angle: 3.4, travel: 1, capHeight: 2.7, radius: 9, plate: '#38393c',
      link: 'https://support.apple.com/en-us/121954',
    },
  },
  {
    keys(row) {
      // Rows sit 18.5 mm apart, a little closer than the columns.
      const h = 0.974
      const keys = (x: number, n: number, items: RowItem[]) =>
        row(x, n * h, items.map((item) => (typeof item === 'string' ? [item, 1, h] : [item[0], item[1], h])))
      keys(0, 0, [['Escape', 1.5], ...F, 'TouchID'])
      keys(0, 1, ['Backquote', ...digits, 'Minus', 'Equal', ['Backspace', 1.5]])
      keys(0, 2, [['Tab', 1.5], ...letters('QWERTYUIOP'), 'BracketLeft', 'BracketRight', 'Backslash'])
      keys(0, 3, [['CapsLock', 1.75], ...letters('ASDFGHJKL'), 'Semicolon', 'Quote', ['Enter', 1.75]])
      keys(0, 4, [['ShiftLeft', 2.25], ...letters('ZXCVBNM'), 'Comma', 'Period', 'Slash', ['ShiftRight', 2.25]])
      keys(0, 5, ['Fn', 'ControlLeft', 'AltLeft', ['MetaLeft', 1.25], ['Space', 5], ['MetaRight', 1.25], 'AltRight', 'ArrowLeft'])
      row(12.5, 5 * h + 0.054, [['ArrowUp', 1, 0.433]])
      row(12.5, 5 * h + 0.487, [['ArrowDown', 1, 0.433]])
      keys(13.5, 5, ['ArrowRight'])
    },
    tint(k) {
      const corners: Record<string, KeyDef['bend']> = { TouchID: 0, ArrowRight: 1, Fn: 2, Escape: 3 }
      k.bend = corners[k.code]
      magic(k)
    },
  },
)

const quiet: LegendStyle = { place: 'top', size: 0.88, inline: true, arrows: 'solid' }

add(
  {
    id: 'dark', brand: 'be quiet!', name: 'Dark Mount', color: 'Black', size: '100%',
    body: [456, 152], grid: [23.1, 6.3], offset: 9,
    palette: '33302f 2a2b2d 2a2b2d 2a2b2d d5d8dc',
    tech: 'Mechanical', sw: ['be quiet! Orange', 'Silent linear', 'ef7d25'],
    review: 'be-quiet-dark-mount-light-mount-test.91991',
    look: { legend: quiet, brushed: true, stem: '#ef7d25', housing: '#2a2b2d', lift: 0.5 },
    extra: { deck: 11.8, radius: 2.6, depthMM: 174 },
  },
  {
    keys(row) {
      fullSize(row, 0, 1.3)
      numpad(row, 19.1, 1.3)
    },
    parts({ add, col, line, back }) {
      add(col(7.5), back(9), 40, 7, '#33302f', { lift: 0.12, kind: 'decal', draw: text('be quiet!', '#121111', { size: 0.92, weight: 700 }) })
      // The seam between the keyboard and its detachable number pad.
      add(col(18.68), 0, 1.5, 151, '#0b0b0c', { r: 0.2, lift: 0.3 })
      const pad = col(21.1)
      add(pad, line(0.16), 83, 40, '#1a1a1c', { r: 2, lift: 0.8 })
      const icons = [
        'MediaPlayPause', 'AudioVolumeMute', 'Calculator', 'Hexagon', 'MetaLeft', 'Tab', 'ContextMenu', 'ShiftLeft',
      ]
      icons.forEach((name, i) =>
        add(pad + ((i % 4) - 1.5) * 19, line(-0.38) + Math.floor(i / 4) * 18, 14.4, 13, '#3a2f28', {
          r: 1.4, lift: 1.7, rise: 0.8, kind: 'screen',
          draw: layers(fill('#33261e', 0.12), symbol(name, i % 3 ? '#f5f1ee' : '#ff8a2b', 0.56)),
        }),
      )
      // The media dock clips onto the back edge.
      add(col(13.6), back(0.5), 98, 27, '#29292b', { r: 1.4, lift: 5 })
      add(col(11.65), back(0.5), 20, 7.4, '#6c6d70', { r: 2.4, lift: 1.8, rise: 5, draw: ridges() })
      add(col(13.05), back(0.5), 27, 23, '#1d1d1f', {
        r: 1, lift: 0.5, rise: 5,
        draw: layers(
          inside(0.36, 0.34, 0.28, 0.32, fill('#3b3b3e', 0.2)),
          inside(0.02, 0.36, 0.3, 0.28, symbol('MediaTrackPrevious', '#b9bcc0', 0.9)),
          inside(0.68, 0.36, 0.3, 0.28, symbol('MediaTrackNext', '#b9bcc0', 0.9)),
          inside(0.35, 0.04, 0.3, 0.26, symbol('AudioVolumeUp', '#b9bcc0', 0.9)),
          inside(0.35, 0.7, 0.3, 0.26, symbol('AudioVolumeDown', '#b9bcc0', 0.9)),
        ),
      })
      add(col(15.05), back(0.5), 41, 24, '#1b1310', {
        r: 1, lift: 0.5, rise: 5, kind: 'screen',
        draw: layers(
          fill('#17100c'),
          inside(0.08, 0.1, 0.84, 0.44, text('be quiet!', '#ff7f1f', { size: 0.72, weight: 700 })),
          inside(0.08, 0.6, 0.84, 0.26, text('14:28   48%', '#d9d3cf', { size: 0.86 })),
        ),
      })
    },
    bars: ({ edge }) => edge('lrfb', { off: '#595554', step: 11, under: true, inset: 1.5, thick: 2 }),
  },
)

add(
  {
    id: 'light', brand: 'be quiet!', name: 'Light Mount', color: 'Black', size: '100%',
    body: [461, 132], grid: [23.75, 6.25],
    palette: '4b4b4d 2b2c2e 2b2c2e 2b2c2e d5d8dc',
    tech: 'Mechanical', sw: ['be quiet! Orange', 'Silent linear', 'ef7d25'],
    review: 'be-quiet-dark-mount-light-mount-test.91991',
    look: { legend: quiet, brushed: true, stem: '#ef7d25', housing: '#d5d8da', lift: 0.5, dial: [20, 16.4],
      face: layers(fill('#2b2c2f'), rings([0.8, '#1f2022'], [0.77, '#303134'], [0.58, '#0d0d0f'], [0.5, '#2b2c2f']), symbol('AudioVolumeMute', '#4a4c50', 0.22)) },
    extra: { deck: 11.6, radius: 1.8, base: '#1c1c1e', knob: '#2a2b2e' },
  },
  {
    keys(row) {
      row(0, 0, ['Knob'])
      units(5, (i) => 'M' + (i + 1)).forEach((code, i) => row(0, 1.25 + i, [code]))
      fullSize(row, 1.25, 1.25)
      numpad(row, 19.75, 1.25)
    },
    parts({ add, col, line }) {
      add(col(21.75), line(0.42), 44, 8, '#4b4b4d', { lift: 0.12, kind: 'decal', draw: text('be quiet!', '#1b1b1c', { size: 0.94, weight: 700 }) })
    },
    bars({ bar, edge, width, back }) {
      bar(40, (u) => ({
        x: (u - 0.5) * (width - 14 - 11.1), z: back(2), w: 11.8, h: 2.8, r: 0.2, rise: 0, lift: 0.7, off: '#d3d6d9',
      }))
      edge('lr', { off: '#b4b7ba', step: 11, under: true, inset: 1.5, thick: 2 })
    },
  },
)

add(
  {
    id: 'kb65', brand: 'Endgame Gear', name: 'KB65HE', color: 'Black', size: '65%',
    body: [315, 108], grid: [16, 5],
    palette: '2a2a2c 2c2d2f 2c2d2f 2c2d2f dde0e5',
    tech: 'Magnetic', sw: ['Gateron KS-37B', 'Adjustable magnetic', 'f0f1f3'],
    review: 'endgame-gear-kb65he-test.87896',
    look: { legend: { ...ducky, size: 0.9 }, stem: '#f0f1f3', housing: '#e4e6e8', rim: 3.8 },
    extra: { deck: 11.4, radius: 3.4, plate: '#f1f2f2' },
  },
  {
    keys: (row) =>
      compact(row, ['Delete', 'PageUp', 'PageDown', 'End'], ['AltRight', 'Fn', 'ControlRight']),
    tint(k) {
      if (/^(Page|Delete|End|Escape|Control|Alt|Fn)/.test(k.code)) k.legend = { ...k.legend!, words: undefined }
    },
  },
)

add(
  {
    id: 'h75', brand: 'Sony', name: 'INZONE KBD-H75', color: 'Black', size: '75%',
    body: [319, 132], grid: [16.2, 6.25],
    palette: '3d3d3e 29292b 29292b 29292b d3d6db',
    tech: 'Magnetic', sw: ['Gateron Magnetic', 'Adjustable magnetic', '8f86c9'],
    review: 'sony-inzone-kbd-h75-test.94162',
    look: { legend: { place: 'top', inline: true, size: 0.92, arrows: 'chevron' }, stem: '#8f86c9', housing: '#2c2d30', rim: 4.6, dial: [17.4, 8.6] },
    extra: { deck: 11.6, radius: 6, plate: '#151517', knob: '#1f1f21', base: '#262628' },
  },
  {
    keys(row) {
      functions(row, 0, [1.4, 5.7, 10])
      row(15.2, 0, ['Knob'])
      block(row, 0, 1.25, 'Backquote', [['ShiftRight', 1.75]])
      row(0, 5.25, [...left, 'AltRight', 'Fn', 'ControlRight'])
      row(14.1, 4.25, ['ArrowUp'])
      row(13.15, 5.25, arrows)
      ;['Delete', 'Insert', 'PageUp', 'PageDown'].forEach((code, i) => row(15.2, 1.25 + i, [code]))
    },
    tint(k) {
      if (k.code === 'Backspace') k.legend = { ...k.legend!, words: 'icons' }
    },
  },
)

add(
  {
    id: 'kb7', brand: 'Turtle Beach', name: 'Command Series KB7', color: 'Black · Copper', size: 'TKL',
    body: [399, 173], grid: [19.7, 6.3], offset: 15,
    palette: '1b1b1d 27282b 27282b 27282b d9dce1',
    tech: 'Magnetic', sw: ['Titan HE', 'Low-profile magnetic', 'e07a3a'],
    review: 'turtle-beach-kb7-kp7-review.97611',
    look: {
      legend: { place: 'top', words: 'icons', font: 'light', size: 0.94, arrows: 'chevron' },
      stem: '#e07a3a', housing: '#d5d8da', dial: [22, 9],
      face: layers(rings([1, '#9b9a9b'], [0.9, '#1d1e20']), symbol('MediaPlayPause', '#e6e8ea', 0.2)),
    },
    extra: { low: true, deck: 9, travel: 3, capHeight: 6.4, radius: 2, base: '#161618', knob: '#232427' },
  },
  {
    keys(row) {
      row(1.35, -1.6, ['Knob'])
      functions(row, 0, spread)
      block(row, 0, 1.3, 'Backquote', [['ShiftRight', 2.75]])
      row(0, 5.3, [...left, ...right])
      row(16.75, 4.3, ['ArrowUp'])
      row(15.75, 5.3, arrows)
    },
    tint(k) {
      const under: Record<string, string> = {
        F4: 'PrtSc', F5: 'ScrLk', F6: 'Pause', F7: 'PgUp', F8: 'PgDn', F9: 'Ins', F10: 'Home', F11: 'End', F12: 'Del',
      }
      if (under[k.code]) k.front = under[k.code]
      if (/^(Control|Alt|Fn)/.test(k.code)) k.legend = { ...k.legend!, words: 'upper' }
    },
    parts({ add, left, right, back, col, line, front }) {
      // The black tray shows as a thin rim around the brushed plate.
      add(0, 0, 391, 165.5, '#78737a', { r: 1.6, lift: 0.1, kind: 'metal' })
      add(left(25.6), back(27.4), 44, 47, '#78737a', { r: 0.6, lift: 0.14, kind: 'decal', draw: polygon([[0, 0], [1, 0], [0.62, 0.34], [0.3, 1], [0, 1]], '#c9774c') })
      add(col(8.6), back(20), 248, 23, '#1f1f20', { r: 3, lift: 0.8 })
      ;[[3.35, 'MediaTrackPrevious'], [4.2, 'MediaTrackNext']].forEach(([x, name]) =>
        add(col(Number(x)), back(20), 10, 10, '#2c2d30', { r: 5, lift: 1.2, rise: 0.8, draw: symbol(String(name), '#8b8d92', 0.5) }),
      )
      ;[6.9, 8.25, 9.6, 10.95].forEach((x, i) =>
        add(col(x), back(20), 19, 16, '#1f1f20', {
          r: 1, lift: 0.7, rise: 0.8,
          draw: polygon(i % 2 ? [[0.04, 0.96], [0.5, 0.06], [0.96, 0.96]] : [[0.04, 0.04], [0.96, 0.04], [0.5, 0.94]], '#3a3b3f'),
        }),
      )
      add(col(14.4), back(20), 15, 14, '#1f1f20', { r: 1, lift: 0.2, rise: 0.8, draw: palm('#d9936c') })
      // The touchscreen, set in a dark frame.
      const x = col(17.4)
      add(x, line(1.02), 80, 110, '#151517', { r: 2.6, lift: 1.8 })
      const tiles = ['Hexagon', 'AudioVolumeMute', 'Calculator', 'MediaPlayPause', 'MetaLeft', 'ContextMenu']
      add(x, line(1.02), 72, 101, '#0a0c12', {
        r: 1, lift: 0.3, rise: 1.8, kind: 'screen',
        draw: layers(
          fill('#0a0c14'),
          inside(0.06, 0.05, 0.88, 0.14, text('14:28', '#f4f5f8', { size: 0.86, align: 'left' })),
          inside(0.06, 0.21, 0.88, 0.06, text('CPU 41%   GPU 63%   58°C', '#8d95a8', { size: 0.72, align: 'left' })),
          ...tiles.map((name, i) =>
            inside(0.06 + (i % 2) * 0.46, 0.31 + Math.floor(i / 2) * 0.22, 0.42, 0.19,
              layers(fill(i === 3 ? '#c9774c' : '#262c46', 0.16), symbol(name, '#ffffff', 0.5))),
          ),
        ),
      })
      for (const sx of [left(6), right(6)])
        for (const sz of [back(7), front(7)])
          add(sx, sz, 4.4, 4.4, '#252527', { r: 2.2, lift: 0.4, draw: symbol('Hexagon', '#6d6e72', 0.7) })
      add(right(21), front(9), 24, 5, '#78737a', { lift: 0.14, kind: 'decal', draw: text('KB7', '#2a282c', { size: 0.86, stretch: 1.2 }) })
    },
  },
)
