import { icon } from './print.ts'
import type { Art } from './types.ts'

// Artwork for logos, buttons and displays on the deck. Every piece draws from its center, except
// for screens, which fill their whole canvas.
interface TextStyle {
  // Letter height as a share of the part's height.
  size?: number
  weight?: number
  stretch?: number
  spacing?: number
  italic?: boolean
  align?: CanvasTextAlign
  turn?: number
  serif?: boolean
}

export const text =
  (value: string, ink: string, style: TextStyle = {}): Art =>
  (c, W, H) => {
    const { size = 0.6, weight = 650, stretch = 1, spacing = 0, italic, align = 'center', turn = 0, serif } = style
    c.save()
    c.translate(align === 'left' ? 0 : align === 'right' ? W : W / 2, H / 2)
    c.rotate(turn)
    c.scale(stretch, 1)
    c.fillStyle = ink
    c.textAlign = align
    c.textBaseline = 'middle'
    const px = (turn ? W : H) * size
    c.font = (italic ? 'italic ' : '') + weight + ' ' + px + (serif ? 'px Georgia, serif' : 'px Inter, sans-serif')
    c.letterSpacing = spacing * px + 'px'
    c.fillText(value, 0, px * 0.04, (turn ? H : W) / stretch)
    c.restore()
  }

export const symbol =
  (name: string, ink: string, size = 0.6): Art =>
  (c, W, H) => {
    c.save()
    c.translate(W / 2, H / 2)
    const s = (Math.min(W, H) * size) / 44
    c.scale(s, s)
    c.lineCap = c.lineJoin = 'round'
    c.fillStyle = c.strokeStyle = ink
    icon(c, name)
    c.restore()
  }

interface Stroke {
  scale?: number
  width?: number
  // Quarter turns clockwise.
  turn?: number
  fill?: boolean
  color?: string
}
interface Word {
  weight?: number
  align?: CanvasTextAlign
  color?: string
}
// Text and SVG paths on a keycap, placed in canvas pixels from its center.
export function pen(c: CanvasRenderingContext2D, W: number, H: number, ink: string) {
  c.translate(W / 2, H / 2)
  c.lineCap = c.lineJoin = 'round'
  return {
    write(value: string, x: number, y: number, size: number, { weight = 400, align = 'center', color = ink }: Word = {}) {
      c.font = weight + ' ' + size + 'px Inter, "PingFang TC", "Microsoft JhengHei", sans-serif'
      c.textAlign = align
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(value, x, y + size * 0.035)
    },
    path(d: string, x: number, y: number, { scale = 1, width = 3.2, turn = 0, fill, color = ink }: Stroke = {}) {
      c.save()
      c.translate(x, y)
      c.rotate((turn * Math.PI) / 2)
      c.scale(scale, scale)
      c.lineWidth = width / scale
      c.fillStyle = c.strokeStyle = color
      if (fill) c.fill(new Path2D(d))
      else c.stroke(new Path2D(d))
      c.restore()
    },
  }
}

// Several icons in a row, separated by thin lines.
export const symbols =
  (names: string[], ink: string, size = 0.5, line = ''): Art =>
  (c, W, H) =>
    names.forEach((name, i) => {
      const w = W / names.length
      c.save()
      c.translate(i * w, 0)
      symbol(name, ink, size)(c, w, H)
      c.restore()
      if (line && i) {
        c.fillStyle = line
        c.fillRect(i * w - 1, H * 0.15, 2, H * 0.7)
      }
    })

export const layers =
  (...arts: Art[]): Art =>
  (c, W, H) =>
    arts.forEach((art) => art(c, W, H))

// Draws inside a part of the canvas given in shares of its size.
export const inside =
  (x: number, y: number, w: number, h: number, art: Art): Art =>
  (c, W, H) => {
    c.save()
    c.translate(x * W, y * H)
    art(c, w * W, h * H)
    c.restore()
  }

export const fill =
  (color: string, radius = 0): Art =>
  (c, W, H) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(0, 0, W, H, radius * Math.min(W, H))
    c.fill()
  }

// Ridges of a scroll wheel whose axis runs along the wider side.
export const ridges =
  (upright = false, gap = 7): Art =>
  (c, W, H) => {
    const length = upright ? H : W
    for (let at = 1; at < length; at += gap) {
      for (const [color, shift] of [['#00000078', 0], ['#ffffff30', gap * 0.45]] as const) {
        c.fillStyle = color
        if (upright) c.fillRect(0, at + shift, W, gap * 0.4)
        else c.fillRect(at + shift, 0, gap * 0.4, H)
      }
    }
    // The barrel is darker toward both edges.
    const side = upright ? W : H
    for (let i = 0; i < 12; i++) {
      c.fillStyle = 'rgba(0,0,0,' + 0.055 * Math.abs(i - 5) + ')'
      if (upright) c.fillRect((i * side) / 12, 0, side / 12 + 1, H)
      else c.fillRect(0, (i * side) / 12, W, side / 12 + 1)
    }
  }

// Blends colors from left to right in thin slices.
export const blend =
  (...colors: string[]): Art =>
  (c, W, H) => {
    const rgb = colors.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))
    for (let x = 0; x < W; x += 2) {
      const at = (x / W) * (rgb.length - 1),
        i = Math.min(rgb.length - 2, Math.floor(at))
      const mixed = rgb[i].map((v, n) => Math.round(v + (rgb[i + 1][n] - v) * (at - i)))
      c.fillStyle = 'rgb(' + mixed.join() + ')'
      c.fillRect(x, 0, 3, H)
    }
  }

export const polygon =
  (points: [number, number][], color: string): Art =>
  (c, W, H) => {
    c.fillStyle = color
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x * W, y * H) : c.moveTo(x * W, y * H)))
    c.closePath()
    c.fill()
  }

export const dots =
  (count: number, color: string, size = 0.4): Art =>
  (c, W, H) => {
    c.fillStyle = color
    for (let i = 0; i < count; i++) {
      c.beginPath()
      c.arc(((i + 0.5) * W) / count, H / 2, (H * size) / 2, 0, 7)
      c.fill()
    }
  }

// Lathe-turned metal on top of a knob. Its shine runs outward from the center.
export const spun =
  (color: string): Art =>
  (c, W, H) => {
    c.fillStyle = color
    c.fillRect(0, 0, W, H)
    const slices = 120
    for (let i = 0; i < slices; i++) {
      const a = (i / slices) * Math.PI * 2,
        light = Math.cos(a * 2 - 0.9) ** 3 * 0.42 + Math.sin(a * 23) * 0.03
      c.fillStyle = light > 0 ? 'rgba(255,255,255,' + light * 0.9 + ')' : 'rgba(0,0,0,' + -light + ')'
      c.beginPath()
      c.moveTo(W / 2, H / 2)
      c.arc(W / 2, H / 2, W, a, a + (Math.PI * 2) / slices + 0.01)
      c.closePath()
      c.fill()
    }
  }

// Three marks at the rim of a knob.
export const notches =
  (color: string): Art =>
  (c, W, H) => {
    c.fillStyle = color
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(W / 2, H / 2)
      c.rotate((i * Math.PI * 2) / 3)
      c.beginPath()
      c.roundRect(-W * 0.045, -H * 0.5, W * 0.09, H * 0.19, W * 0.04)
      c.fill()
      c.restore()
    }
  }

// Rings from the outside in, as shares of the radius.
export const rings =
  (...list: [radius: number, color: string][]): Art =>
  (c, W, H) => {
    for (const [radius, color] of list) {
      c.fillStyle = color
      c.beginPath()
      c.arc(W / 2, H / 2, (W / 2) * radius, 0, 7)
      c.fill()
    }
  }

export const outline =
  (points: [number, number][], color: string, width: number, closed = true): Art =>
  (c, W, H) => {
    c.strokeStyle = color
    c.lineWidth = width * Math.min(W, H)
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x * W, y * H) : c.moveTo(x * W, y * H)))
    if (closed) c.closePath()
    c.stroke()
  }

// Fills an outline given in the units of a 100 x 100 box, fitted to the height of the part.
const traced =
  (draw: (c: CanvasRenderingContext2D) => void, ink: string): Art =>
  (c, W, H) => {
    c.save()
    c.translate(W / 2, H / 2)
    c.scale(H / 100, H / 100)
    c.translate(-50, -50)
    c.fillStyle = c.strokeStyle = ink
    c.lineJoin = c.lineCap = 'round'
    draw(c)
    c.restore()
  }

// The slanted eye of the ROG logo, optionally cut into fine diagonal stripes.
export const eye = (ink: string, stripes = 0): Art =>
  traced((c) => {
    c.save()
    c.beginPath()
    // Lower lid with its lash, upper lid, and the pupil between them.
    c.moveTo(-14, 46)
    c.lineTo(2, 58)
    c.lineTo(34, 72)
    c.lineTo(20, 74)
    c.lineTo(-6, 58)
    c.closePath()
    c.moveTo(8, 50)
    c.quadraticCurveTo(50, 30, 112, 10)
    c.quadraticCurveTo(70, 28, 34, 54)
    c.lineTo(22, 60)
    c.closePath()
    c.moveTo(38, 58)
    c.quadraticCurveTo(76, 36, 124, 22)
    c.quadraticCurveTo(92, 78, 58, 88)
    c.quadraticCurveTo(48, 88, 36, 72)
    c.lineTo(52, 66)
    c.quadraticCurveTo(60, 74, 76, 62)
    c.quadraticCurveTo(88, 52, 96, 40)
    c.quadraticCurveTo(70, 48, 48, 64)
    c.closePath()
    if (!stripes) c.fill()
    else {
      c.clip()
      c.lineWidth = stripes * 0.55
      for (let x = -120; x < 160; x += stripes) {
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x + 100, 100)
        c.stroke()
      }
    }
    c.restore()
  }, ink)

// The dragon on MSI keyboards. Its body curls below a horned head that faces right.
export const dragon = (ink: string): Art =>
  traced((c) => {
    c.beginPath()
    // Horns and head.
    c.moveTo(26, 6)
    c.quadraticCurveTo(44, 20, 66, 18)
    c.quadraticCurveTo(80, 18, 88, 26)
    c.lineTo(100, 30)
    c.lineTo(101, 37)
    c.lineTo(96, 35)
    c.lineTo(95, 41)
    c.lineTo(89, 36)
    c.lineTo(82, 38)
    c.lineTo(86, 44)
    c.lineTo(95, 46)
    c.quadraticCurveTo(90, 54, 78, 52)
    c.quadraticCurveTo(66, 48, 56, 50)
    // Inner side of the neck and the body.
    c.quadraticCurveTo(34, 56, 32, 76)
    c.quadraticCurveTo(32, 92, 46, 100)
    c.lineTo(24, 100)
    c.quadraticCurveTo(10, 84, 14, 64)
    c.quadraticCurveTo(20, 42, 44, 32)
    c.quadraticCurveTo(24, 32, 14, 40)
    c.quadraticCurveTo(24, 24, 44, 24)
    c.quadraticCurveTo(32, 18, 26, 6)
    c.closePath()
    c.fill()
    // Fins behind the neck.
    for (const [x, y, s] of [[10, 52, 1], [4, 68, 1.1], [6, 86, 1]]) {
      c.beginPath()
      c.moveTo(x + 6, y)
      c.quadraticCurveTo(x - 8 * s, y - 4, x - 14 * s, y - 14 * s)
      c.quadraticCurveTo(x - 12 * s, y + 4, x + 3, y + 13)
      c.closePath()
      c.fill()
    }
    // The wing folds out from the chest.
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.moveTo(38, 74 + i * 4)
      c.quadraticCurveTo(56 + i * 2, 66 + i * 7, 82 - i * 3, 72 + i * 8)
      c.quadraticCurveTo(60, 74 + i * 7, 40, 80 + i * 4)
      c.closePath()
      c.fill()
    }
  }, ink)

// Ducky's mark: a duck head with a feathered crest, followed by the name.
export const duckyMark = (ink: string): Art =>
  traced((c) => {
    c.lineWidth = 7
    for (let i = 0; i < 6; i++) {
      const a = 2.1 + i * 0.42
      c.beginPath()
      c.moveTo(-42 + Math.cos(a) * 24, 54 + Math.sin(a) * 24)
      c.lineTo(-42 + Math.cos(a) * 43, 54 + Math.sin(a) * 43)
      c.stroke()
    }
    c.beginPath()
    c.arc(-42, 54, 20, 0, 7)
    c.fill()
    c.beginPath()
    c.moveTo(-30, 46)
    c.lineTo(10, 40)
    c.lineTo(-6, 54)
    c.lineTo(12, 66)
    c.lineTo(-30, 66)
    c.closePath()
    c.fill()
    c.font = 'italic 750 74px Inter, sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillText('Ducky', 22, 56)
  }, ink)

// The palm in a triangle that marks Turtle Beach parts.
export const palm = (ink: string): Art =>
  traced((c) => {
    c.lineWidth = 7
    c.beginPath()
    c.moveTo(12, 10)
    c.quadraticCurveTo(50, 2, 88, 10)
    c.quadraticCurveTo(100, 14, 94, 26)
    c.lineTo(58, 90)
    c.quadraticCurveTo(50, 100, 42, 90)
    c.lineTo(6, 26)
    c.quadraticCurveTo(0, 14, 12, 10)
    c.stroke()
    c.lineWidth = 6
    c.beginPath()
    c.moveTo(48, 30)
    c.quadraticCurveTo(50, 56, 40, 80)
    c.stroke()
    for (const [x, y] of [[24, 30], [28, 46], [42, 52], [60, 50], [74, 42], [76, 28]]) {
      c.beginPath()
      c.moveTo(48, 28)
      c.quadraticCurveTo((48 + x) / 2, 14 + (y - 28) * 0.3, x, y)
      c.quadraticCurveTo((48 + x) / 2 + 2, 28 + (y - 28) * 0.4, 48, 34)
      c.fill()
    }
  }, ink)

// An open ring. The gap runs between two angles, clockwise from the right.
export const arc = (size: number, color: string, from: number, to: number): Art => (c, w, h) => {
  c.strokeStyle = color
  c.lineWidth = w * 0.025
  c.beginPath()
  c.arc(w / 2, h / 2, (w / 2) * size, to, from + Math.PI * 2)
  c.stroke()
}
