import { pen } from './art.ts'
import type { KeyDef } from './types.ts'

// Legends of the Logitech Alto Keys K98M as sold in Taiwan, with Zhuyin below each letter. White
// legends let the backlight through. Indigo and gray ones are printed on top.
const white = '#ffffff',
  indigo = '#3a3eae',
  gray = '#8d8f95'
const pale = '#c9cacd'

const zhuyin: Record<string, string> = {}
'1ㄅ2ㄉ3ˇ4ˋ5ㄓ6ˊ7˙8ㄚ9ㄞ0ㄢ-ㄦqㄆwㄊeㄍrㄐtㄔyㄗuㄧiㄛoㄟpㄣaㄇsㄋdㄎfㄑgㄕhㄘjㄨkㄜlㄠ;ㄤzㄈxㄌcㄏvㄒbㄖnㄙmㄩ,ㄝ.ㄡ/ㄥ'
  .match(/../gu)!
  .forEach(([key, symbol]) => (zhuyin[key] = symbol))

const laptop = 'M-2-10h24v15h-24zM-7 10h34'
const speaker = 'M-24-6h7l10-9v30l-10-9h-7z'
const icons: Record<string, string> = {
  F4: 'M-13 9a13 13 0 0 1 26 0M-24 9h4M20 9h4M-17-8l-4-4M17-8l4-4M0-13v-6M-9-12l-2-5M9-12l2-5',
  // Dictation, emoji, screenshot and microphone mute.
  F5: 'M-7-7a7 7 0 1 1 14 0a7 7 0 1 1-14 0M-12 14q12-14 24 0M-15-15a13 13 0 0 0 0 16M15-15a13 13 0 0 1 0 16',
  F6: 'M17 0a17 17 0 1 1-34 0a17 17 0 1 1 34 0M-6-6v3M6-6v3M-9 4a9 9 0 0 0 18 0z',
  F7: 'M-20-9h8l3-5h12M20 2v13h-40v-24M5 3a6 6 0 1 1-12 0a6 6 0 1 1 12 0M16-17v14M9-10h14',
  F8: 'M-12-12a6 6 0 0 1 12 0v8a6 6 0 0 1-12 0zM-18-4a12 12 0 0 0 24 0M-6 8v8M13-7l9 9M22-7l-9 9',
  F9: 'M-20-11v22l18-11zM7-11v22M17-11v22',
  F10: speaker + 'M4-6l12 12M16-6l-12 12',
  F11: speaker + 'M2-6a9 9 0 0 1 0 12',
  F12: speaker + 'M2-6a9 9 0 0 1 0 12M9-11a16 16 0 0 1 0 22M16-16a23 23 0 0 1 0 32',
  Backspace: 'M28 0h-54M-13-12l-13 12l13 12',
  Enter: 'M28-14v18h-52M-12-8l-12 12l12 12',
  NumpadEnter: 'M28-14v18h-52M-12-8l-12 12l12 12',
  // The three action keys.
  End: 'M-6-16a17 17 0 0 0 0 32M6-16a17 17 0 0 1 0 32',
  PageUp: 'M0-17l17 17l-17 17l-17-17z',
  PageDown: 'M0-18l5.300 11.200l12.200 1.600l-9 8.500l2.300 12.200l-10.800-6l-10.800 6l2.300-12.200l-9-8.500l12.200-1.600z',
}
const words: Record<string, string> = {
  Escape: 'esc', Tab: 'tab', CapsLock: 'caps', ShiftLeft: 'shift', ShiftRight: 'shift', Fn: 'fn',
  ControlLeft: 'ctrl', ControlRight: 'ctrl', MetaLeft: 'start', AltLeft: 'alt', AltRight: 'alt',
  Delete: 'del', NumLock: 'num',
}
// Second functions, some of them behind a dividing line.
const seconds: Record<string, string> = {
  Escape: 'fn', Delete: 'home', End: 'end', PageUp: 'pg ▲', PageDown: 'pg ▼', Numpad7: 'home',
  Numpad9: 'pg ▲', Numpad1: 'end', Numpad3: 'pg ▼', Numpad0: 'ins', NumpadDecimal: 'del',
}
const macs: Record<string, string> = {
  MetaLeft: 'opt', AltLeft: 'cmd', AltRight: 'cmd', ControlRight: 'opt', NumLock: 'clear',
}
const triangle = 'M-9-10l18 10l-18 10z'
const turns: Record<string, number> = {
  ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3, Numpad6: 0, Numpad2: 1, Numpad4: 2, Numpad8: 3,
}

export function engrave(k: KeyDef) {
  const { code, label, shift, letter } = k,
    accent = /^(Escape|Delete|End|PageUp|PageDown|Enter|Space)$/.test(code),
    second = accent ? gray : indigo
  if (accent) k.color = pale
  k.draw = (c, W, H) => {
    const { write, path } = pen(c, W, H, white),
      top = 63 - H / 2,
      low = top + 64,
      bold = { weight: 640 },
      small = { weight: 560, color: second }
    if (code === 'Space') write('logi', 0, -20, 66, { weight: 700, color: indigo })
    else if (code.startsWith('Arrow')) path(triangle, 0, top, { fill: true, turn: turns[code] })
    else if (letter) write(label, 0, top, 40, bold)
    else if (shift) {
      write(label, -20, top, 40, bold)
      write(shift, 21, top, 36, bold)
    } else if (/^F\d/.test(code)) {
      if (/^F[1-3]$/.test(code)) {
        write(code[1], -18, top, 34, bold)
        path(laptop, 8, top, { width: 4, scale: 0.9 })
      } else path(icons[code], 0, top, { width: 4.4, scale: 0.88 })
      write(code, 0, low, 34, small)
    } else if (icons[code]) path(icons[code], 0, code === 'NumpadEnter' ? -40 : top, { width: 5 })
    else if (words[code]) write(words[code], 0, top, 36, bold)
    else write(label, 0, code === 'NumpadAdd' ? -46 : top, 42, bold)

    const symbol = zhuyin[label.toLowerCase()]
    if (symbol && !code.startsWith('Numpad')) {
      // Tone marks are small and sit high in their box.
      const tone = 'ˇˋˊ˙'.includes(symbol)
      write(symbol, letter ? 0 : 22, tone ? low + 14 : low - 2, tone ? 66 : 38)
    }
    if (code.startsWith('Numpad') && code in turns)
      path(triangle, 0, low, { fill: true, turn: turns[code], scale: 0.8, color: second })
    if (seconds[code]) write(seconds[code], 0, low, 33, small)
    if (code === 'NumpadEnter') write('=', 0, H / 2 - 66, 40, small)
    if (macs[code]) {
      path('M-32 0h64', 0, top + 32, { color: second })
      write(macs[code], 0, low, 33, small)
    }
  }
}
