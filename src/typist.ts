import { glyph } from './hologram.ts'
import type { KeyDef } from './types.ts'

// A key going down or up, in milliseconds from the start. Each press and its release share an ID.
export interface Stroke {
  at: number
  id: string
  code: string
  down: boolean
  shift: boolean
}
interface Typeable {
  code: string
  shift: boolean
}

// Common in pasted text, and not covered by Unicode normalization.
const lookalikes: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '。': '.',
  '、': ',',
}

// The characters that a keyboard can type, with the key for each.
function characters(list: KeyDef[]) {
  const keys = new Map<string, Typeable>([
    ['\n', { code: 'Enter', shift: false }],
    ['\t', { code: 'Tab', shift: false }],
  ])
  for (const key of list) {
    // The main block has the same characters, and typing stays there.
    if (key.code.startsWith('Numpad')) continue
    for (const shift of [false, true]) {
      const item = glyph(key, shift)
      if (item && !item.tag && !keys.has(item.text)) keys.set(item.text, { code: key.code, shift })
    }
  }
  return keys
}

// Turns text into keystrokes with an even rhythm that is the same on every keyboard.
export function plan(text: string, list: KeyDef[]): { strokes: Stroke[]; skipped: boolean } {
  const keys = characters(list),
    typed: Typeable[] = [],
    strokes: Stroke[] = []
  let skipped = false
  for (const char of text.replace(/\r\n?/g, '\n')) {
    // Splits accents from their letters and full-width forms into plain ones.
    const plain = (lookalikes[char] ?? char).normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '')
    for (const c of plain) {
      const key = keys.get(c)
      if (key) typed.push(key)
      else skipped = true
    }
  }
  let clock = 0,
    shifted = false
  typed.forEach(({ code, shift }, i) => {
    const next = typed[i + 1],
      repeat = next?.code === code
    if (shift && !shifted) {
      strokes.push({ at: clock, id: 'shift', code: 'ShiftLeft', down: true, shift })
      shifted = true
      clock += 60
    }
    const gap =
      (code === 'Enter' ? 465 : code === 'Space' ? 171 : 85 + ((i * 37) % 9) * 7) + (repeat ? 45 : 0)
    // A key has to come up before it can go down again. Others may overlap.
    const hold = Math.min(68 + ((i * 7) % 54), repeat ? gap - 45 : Infinity)
    strokes.push({ at: clock, id: 'key' + i, code, down: true, shift })
    strokes.push({ at: clock + hold, id: 'key' + i, code, down: false, shift })
    if (shifted && !next?.shift) {
      strokes.push({ at: clock + gap - 25, id: 'shift', code: 'ShiftLeft', down: false, shift: false })
      shifted = false
    }
    clock += gap
  })
  return { strokes: strokes.sort((a, b) => a.at - b.at), skipped }
}
