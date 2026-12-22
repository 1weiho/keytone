import type { KeyDef } from './types.ts'

// Legends for keyboards that describe their own print style. Sizes are in canvas pixels, at 192
// per key unit.
type Ctx = CanvasRenderingContext2D
type Line = [x: number, y: number][]

const words: Record<string, string> = {
  Escape: 'Esc', Backspace: 'Backspace', Tab: 'Tab', CapsLock: 'Caps', Enter: 'Enter',
  ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  AltLeft: 'Alt', AltRight: 'Alt', Fn: 'Fn', PageUp: 'PgUp', PageDown: 'PgDn', Home: 'Home',
  End: 'End', Insert: 'Ins', Delete: 'Del', PrintScreen: 'PrtSc', ScrollLock: 'ScrLk',
  Pause: 'Pause', NumLock: 'Num', NumpadEnter: 'Enter',
}

function strokes(c: Ctx, lines: Line[], width = 4.4) {
  c.lineWidth = width
  for (const line of lines) {
    c.beginPath()
    line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
  }
}
function shape(c: Ctx, points: Line, solid = true) {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  if (solid) c.fill()
  else {
    c.lineWidth = 4.2
    c.stroke()
  }
}
const sails: [x: number, y: number, u?: number, v?: number][][] = [
  [[-24, 0], [-20, 13, -22, 26], [-15, 20, -9.5, 18], [-9, 7, -13.5, 0], [-19, -1.5, -24, 0]],
  [[-14, -7], [-9, 4, -8, 17], [-3, 14, 2, 13.5], [2, 1, -4.5, -7.5], [-9.5, -8, -14, -7]],
  [[-7, -15], [2, -3, 3.4, 13], [12, 10.5, 21, 11], [25.5, 8, 23.5, 4.5], [19, -6, 10, -9.5], [1.5, -12, -7, -15]],
  [[-4.5, -25], [11, -22.5, 14, -8], [8, -12, 0, -13], [0, -19, -4.5, -25]],
  [[-15, -12.4], [-11, -14, -9.7, -13.8], [-7, -12, -5, -9.5], [-11, -9.5, -15, -12.4]],
  [[-21, -6.4], [-18, -7.6, -16, -7.4], [-14, -5, -13, -2], [-18, -3, -21, -6.4]],
]
const house: Line = [[0, -21], [21, 1], [10, 1], [10, 19], [-10, 19], [-10, 1], [-21, 1]]

// Icons are about 44 pixels tall and centered on the origin.
export function icon(c: Ctx, name: string): boolean {
  switch (name) {
    case 'Backspace':
      strokes(c, [[[30, 0], [-29, 0]], [[-13, -14], [-29, 0], [-13, 14]]])
      return true
    case 'Tab':
      strokes(c, [[[-28, 0], [22, 0]], [[8, -13], [22, 0], [8, 13]], [[30, -14], [30, 14]]])
      return true
    case 'CapsLock':
      shape(c, house.map(([x, y]) => [x, y * 0.78 - 5]), false)
      strokes(c, [[[-10, 21], [10, 21]]])
      return true
    case 'ShiftLeft':
    case 'ShiftRight':
      shape(c, house, false)
      return true
    case 'Enter':
    case 'NumpadEnter':
      strokes(c, [[[28, -18], [28, 5], [-27, 5]], [[-13, -8], [-27, 5], [-13, 18]]])
      return true
    case 'MetaLeft':
    case 'MetaRight':
      for (const x of [-20, 2]) for (const y of [-20, 2]) c.fillRect(x, y, 18, 18)
      return true
    case 'ContextMenu':
      c.lineWidth = 3.6
      c.strokeRect(-15, -19, 30, 38)
      strokes(c, [[[-7, -8], [7, -8]], [[-7, 0], [7, 0]], [[-7, 8], [7, 8]]], 3.2)
      return true
    case 'MediaStop':
      c.fillRect(-13, -13, 26, 26)
      return true
    case 'MediaPlayPause':
      shape(c, [[-22, -15], [2, 0], [-22, 15]])
      c.fillRect(6, -15, 6, 30)
      c.fillRect(16, -15, 6, 30)
      return true
    case 'MediaTrackNext':
    case 'MediaTrackPrevious': {
      const s = name === 'MediaTrackNext' ? 1 : -1
      for (const x of [-20, -1]) shape(c, [[x * s, -14], [(x + 19) * s, 0], [x * s, 14]])
      c.fillRect(s > 0 ? 18 : -23, -14, 5, 28)
      return true
    }
    case 'AudioVolumeMute':
    case 'AudioVolumeDown':
    case 'AudioVolumeUp':
      shape(c, [[-24, -7], [-14, -7], [-2, -18], [-2, 18], [-14, 7], [-24, 7]])
      if (name.endsWith('Mute')) strokes(c, [[[8, -9], [24, 9]], [[24, -9], [8, 9]]])
      else {
        strokes(c, [[[8, 0], [26, 0]]])
        if (name.endsWith('Up')) strokes(c, [[[17, -9], [17, 9]]])
      }
      return true
    case 'Calculator':
      c.lineWidth = 3.8
      c.strokeRect(-15, -20, 30, 40)
      c.fillRect(-9, -14, 18, 8)
      for (const x of [-9, -2, 5]) for (const y of [0, 8]) c.fillRect(x, y, 4, 4)
      return true
    case 'Sail':
      // Three stacked sails with small flags above them.
      for (const path of sails) {
        c.beginPath()
        path.forEach(([x, y, u, v], i) =>
          i ? c.quadraticCurveTo(x, y, u!, v!) : c.moveTo(x, y),
        )
        c.closePath()
        c.fill()
      }
      return true
    case 'Profile':
      c.beginPath()
      c.arc(0, -8, 9, 0, 7)
      c.fill()
      shape(c, [[-17, 2], [17, 2], [11, 19], [-11, 19]])
      return true
    case 'Sun':
      c.beginPath()
      c.arc(0, 0, 8, 0, 7)
      c.fill()
      for (let i = 0; i < 8; i++) {
        const x = Math.cos((i * Math.PI) / 4),
          y = Math.sin((i * Math.PI) / 4)
        strokes(c, [[[x * 14, y * 14], [x * 20, y * 20]]], 4)
      }
      return true
    case 'Lock':
      c.fillRect(-14, -3, 28, 21)
      c.lineWidth = 5
      c.beginPath()
      c.arc(0, -5, 9, Math.PI, 0)
      c.stroke()
      return true
    case 'Swirl':
      // The iris inside a hexagon on Corsair's control keys.
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3)
        strokes(c, [[[-12, -21], [12, -21], [19, -11]], [[-6, -14], [11, -9]]], 3.4)
      }
      c.lineWidth = 3.6
      c.beginPath()
      c.arc(0, 0, 7, -1.1, 4.2)
      c.stroke()
      strokes(c, [[[0, -10], [0, -1]]], 3.6)
      return true
    case 'Gauge':
      c.lineWidth = 4
      c.beginPath()
      c.arc(0, 3, 21, 2.5, 6.93)
      c.stroke()
      for (let i = 0; i < 5; i++) {
        const a = 2.75 + i * 0.94
        strokes(c, [[[Math.cos(a) * 12, 3 + Math.sin(a) * 12], [Math.cos(a) * 17, 3 + Math.sin(a) * 17]]], 3)
      }
      strokes(c, [[[-2, 6], [11, -8]]], 5)
      return true
    case 'Hexagon':
      shape(c, [[-26, 0], [-14, -17], [14, -17], [26, 0], [14, 17], [-14, 17]], false)
      return true
    case 'LogiG':
      c.lineWidth = 11
      c.lineCap = 'butt'
      c.beginPath()
      c.arc(0, 0, 22, -Math.PI / 2, Math.PI / 2, true)
      c.stroke()
      shape(c, [[4, -5.5], [31, -5.5], [31, 21], [20, 21], [20, 5.5], [4, 5.5]])
      return true
    case 'Duck':
      c.beginPath()
      c.ellipse(-4, 8, 25, 14, 0, 0, 7)
      c.arc(14, -11, 11, 0, 7)
      c.fill()
      shape(c, [[23, -15], [36, -9], [23, -5]])
      return true
  }
  return false
}

const turns: Record<string, number> = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 }

function canvas(W: number, H: number, ink: string) {
  const node = document.createElement('canvas')
  node.width = W
  node.height = H
  const c = node.getContext('2d')!
  c.translate(W / 2, H / 2)
  c.lineCap = c.lineJoin = 'round'
  c.strokeStyle = c.fillStyle = ink
  c.textBaseline = 'middle'
  return { node, c }
}

function writer(c: Ctx, k: KeyDef, limit: number) {
  const wide = k.legend!.font === 'wide' ? 1.2 : 1,
    weight = k.legend!.font === 'light' ? 380 : k.legend!.font === 'wide' ? 600 : 530
  return (text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center') => {
    c.save()
    c.translate(x, y + size * 0.035)
    c.scale(wide, 1)
    c.font = weight + ' ' + size + 'px Inter, Arial, sans-serif'
    c.textAlign = align
    c.fillText(text, 0, 0, limit / wide)
    c.restore()
  }
}

function word(k: KeyDef) {
  const style = k.legend!.words
  const text = words[k.code] ?? k.label
  if (style === 'upper') return text.toUpperCase()
  return style === 'lower' && !/^F\d/.test(k.code) ? text.toLowerCase() : text
}

export function print(k: KeyDef) {
  const { place, words: style, size = 1, inline, arrows = 'line' } = k.legend!,
    { code, label, shift } = k
  const W = Math.round(k.w * 192),
    H = Math.round(k.h * 192)
  const { node, c } = canvas(W, H, k.ink!)
  if (code === 'Knob' || place === 'front') return node
  if (k.draw) {
    c.translate(-W / 2, -H / 2)
    k.draw(c, W, H)
    return node
  }
  const write = writer(c, k, W - 50)
  const corner = place === 'corner',
    align = corner ? 'left' : 'center',
    x = corner ? -W / 2 + 41 : 0,
    // Flat keys such as media buttons only have room for a centered legend.
    y = k.h < 1 || place === 'center' ? 0 : -H / 2 + (corner ? 62 : 60)
  const at = (name: string, scale = 1) => {
    c.save()
    c.translate(corner ? x + 28 * scale : 0, y)
    c.scale(scale, scale)
    const drawn = icon(c, name)
    c.restore()
    return drawn
  }
  if (k.under) {
    const low = H / 2 - 66
    c.globalAlpha = 0.6
    strokes(c, [[[-34, (y + low) / 2], [34, (y + low) / 2]]], 2.4)
    c.globalAlpha = 1
    write(k.under, x, low, 28 * size, align)
  }
  if (k.icon) at(k.icon, place === 'center' ? 1.75 : 1.1)
  else if (code === 'Space') {
    if (place === 'top') strokes(c, [[[-22, y], [22, y]]], 5)
  } else if (code.startsWith('Arrow')) {
    c.translate(corner ? x + 20 : 0, y)
    c.rotate((turns[code] * Math.PI) / 2)
    if (arrows === 'solid') shape(c, [[-10, -15], [15, 0], [-10, 15]])
    else {
      strokes(c, [arrows === 'line' ? [[-1, -13], [17, 0], [-1, 13]] : [[-7, -14], [8, 0], [-7, 14]]])
      if (arrows === 'line') strokes(c, [[[-19, 0], [17, 0]]])
    }
  } else if (shift) {
    const low = place === 'center' ? 27 : y + 48
    if (inline) {
      const gap = corner ? 34 : 19
      write(label, corner ? x : -gap, y, 40 * size, align)
      write(shift, corner ? x + gap : gap, y, 35 * size, align)
    } else {
      write(shift, x, place === 'center' ? -27 : y - 4, 36 * size, align)
      write(label, x, low, 38 * size, align)
    }
  } else if (k.letter || /^Numpad[0-9]$/.test(code)) write(label, x, y, 45 * size, align)
  else if (code.startsWith('Numpad') && label.length < 3) write(label, x, y, 40 * size, align)
  else if (/^(Meta|Context|Media|Audio|Calc|Sail|Hexagon)/.test(code)) at(code, 0.92)
  else if (style !== 'icons' || !at(code, 0.92)) {
    const text = word(k)
    write(text, x, y, (text.length > 4 ? 29 : 33) * Math.min(1.12, size), align)
  }
  return node
}

// The front wall is drawn at the same scale as the top of the cap.
export function printFront(k: KeyDef, height: number) {
  const W = Math.round(k.w * 192),
    H = Math.round(height * 10.1)
  const { node, c } = canvas(W, H, k.ink!)
  if (typeof k.front === 'function') {
    c.translate(-W / 2, -H / 2)
    k.front(c, W, H)
    return node
  }
  const write = writer(c, k, W - 60)
  const main = k.legend!.place === 'front'
  c.translate(0, 4)
  if (main && k.code.startsWith('Arrow')) {
    c.rotate((turns[k.code] * Math.PI) / 2)
    strokes(c, [[[-8, -13], [8, 0], [-8, 13]]])
  } else if (main && k.shift) {
    write(k.label, -18, 0, 36)
    write(k.shift, 18, 0, 32)
  } else if (main && k.code === 'Space') strokes(c, [[[-26, 0], [26, 0]]], 6)
  else if (main && k.letter) write(k.label, 0, 0, 40)
  else if (main && /^(Meta|Context)/.test(k.code)) {
    c.scale(0.8, 0.8)
    icon(c, k.code)
  } else write(main ? word(k) : k.front!, 0, 0, 29)
  return node
}
