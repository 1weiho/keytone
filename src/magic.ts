import { pen } from './art.ts'
import type { KeyDef } from './types.ts'

// Legends of the Apple Magic Keyboard, measured from a straight product photograph. Lengths are in
// canvas pixels from the center of a key.
const sun = (ray: number) =>
  'M7.5 0a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0' +
  Array.from({ length: 8 }, (_, i) => {
    const x = Math.cos((i * Math.PI) / 4),
      y = Math.sin((i * Math.PI) / 4)
    return `M${x * 14} ${y * 14}L${x * (14 + ray)} ${y * (14 + ray)}`
  }).join('')
const speaker = 'M-22-6h7l11-9v30l-11-9h-7z'

const icons: Record<string, string> = {
  // Display brightness, Mission Control, Spotlight, Dictation and Do Not Disturb.
  F1: sun(0.4),
  F2: sun(5),
  F3: 'M-26-14h25v12h-25zM-20 4h19v11h-19zM6-14h19v29h-19z',
  F4: 'M8-4a12 12 0 1 1-24 0a12 12 0 1 1 24 0M5 5L17 17',
  F5: 'M-6-13a6 6 0 0 1 12 0v12a6 6 0 0 1-12 0zM-12-3v3a12 12 0 0 0 24 0v-3M0 12v7M-7 19h14',
  F6: 'M-4-17a17 17 0 1 0 20 22a14 14 0 0 1-20-22z',
  F7: 'M-2-11v22l-21-11zM22-11v22l-21-11z',
  F8: 'M-24-12v24l21-12zM8-12v24M19-12v24',
  F9: 'M2-11v22l21-11zM-22-11v22l21-11z',
  F10: speaker + 'M-20-17L10 17',
  F11: speaker + 'M4-6a9 9 0 0 1 0 12',
  F12: speaker + 'M4-6a9 9 0 0 1 0 12M10-10a15 15 0 0 1 0 20M16-14a21 21 0 0 1 0 28',
  Tab: 'M-21 0h36M4-11l11 11l-11 11M21-13v26',
  Backspace: 'M-9-14h29v28h-29l-13-14zM0-6l12 12M12-6l-12 12',
  Enter: 'M20-14v15h-39M-9-9l-10 10l10 10',
  Shift: 'M0-19l19 19h-9v15h-20v-15h-9z',
  CapsLock: 'M0-22l18 17h-9v10h-18v-10h-9zM-9 11h18v7h-18z',
  Globe:
    'M21 0a21 21 0 1 1-42 0a21 21 0 1 1 42 0M9 0a9 21 0 1 1-18 0a9 21 0 1 1 18 0M-21 0h42M0-21v42M-18-11q18 7 36 0M-18 11q18-7 36 0',
  Control: 'M-15 6l15-14l15 14',
  Alt: 'M-20-13h12l15 26h13M5-13h15',
  Meta:
    'M-7-7h14v14h-14zM-7-7h-6a6 6 0 1 1 6-6zM7-7v-6a6 6 0 1 1 6 6zM7 7h6a6 6 0 1 1-6 6zM-7 7v6a6 6 0 1 1-6-6z',
}
const words: Record<string, string> = { Control: 'control', Alt: 'option', Meta: 'command' }
const turns: Record<string, number> = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 }

export function engrave(k: KeyDef) {
  const { code, label, shift, letter } = k,
    ink = k.ink!
  k.draw = (c, W, H) => {
    const { write, path } = pen(c, W, H, ink)
    const [, name, side] = /^(.+?)(Left|Right)?$/.exec(code)!,
      left = side !== 'Right' && code !== 'Backspace' && code !== 'Enter',
      edge = (left ? -1 : 1) * (W / 2 - 34),
      align = left ? 'left' : 'right',
      inset = edge - Math.sign(edge) * 21
    if (code === 'Space') return
    if (code === 'TouchID') {
      c.lineWidth = 3
      c.strokeStyle = '#a3a5ab'
      c.fillStyle = '#70727a1a'
      c.beginPath()
      c.arc(0, 0, 56, 0, 7)
      c.fill()
      c.stroke()
    } else if (code in turns) path('M-10-10l19 10l-19 10z', 0, 0, { fill: true, turn: turns[code], scale: 0.9 })
    else if (letter) write(label, 0, 0, 64, { weight: 350 })
    else if (shift) {
      const digit = code.startsWith('Digit')
      write(shift, 0, -40, digit ? 38 : 50, { weight: 350 })
      write(label, 0, 38, digit ? 60 : 50, { weight: 350 })
    } else if (/^F\d/.test(code)) {
      path(icons[code], 0, -26)
      write(code, 0, 50, 25, { weight: 480 })
    } else if (code === 'Escape') write('esc', edge, 47, 37, { align })
    else if (code === 'Fn') path(icons.Globe, edge + 25, 34)
    else if (words[name]) {
      path(icons[name], inset, -42)
      write(words[name], edge, 46, 37, { align })
    } else {
      path(icons[name], inset, 42)
      if (code === 'CapsLock') path('M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0', edge + 7, -48, { fill: true })
    }
  }
}
