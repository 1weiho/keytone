import * as T from 'three'
import { night } from './lighting.ts'
import type { KeyDef, Layout, Point } from './types.ts'

interface Glyph {
  text: string
  width: number
  tag?: boolean
}
interface Typed extends Glyph {
  at: number
}
interface Modifiers {
  shift?: boolean
  caps?: boolean
}
interface Placement {
  board: Layout
  y: number
  yaw: number
  elevation: number
  share: number
}

// Sizes are in model units. The panel is hinged on its bottom edge, just behind the keyboard.
export const WIDTH = 192,
  HEIGHT = 25.5,
  COLS = 44,
  ROWS = 3
const DENSITY = 10,
  MARGIN = 5,
  CELL = (WIDTH - MARGIN * 2) / COLS,
  LEADING = 7,
  BASELINE = 19.4,
  POWER_MS = 320,
  STRIKE_MS = 460
const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
const INK = '#057783',
  NIGHT_INK = '#a6f6fb',
  GLOW = '#12d3dc'

const clamp = (v: number, a = 0, z = 1) => Math.min(z, Math.max(a, v))
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3)

const silent = ['ShiftLeft', 'ShiftRight', 'CapsLock', 'Knob']
const names: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  MetaLeft: 'META',
  MetaRight: 'META',
}

// What a key prints: a character, or a tag for keys that do not produce text.
export function glyph(key: KeyDef, shift = false, caps = false): Glyph | null {
  const { code, label } = key
  if (silent.includes(code)) return null
  if (code === 'Space') return { text: ' ', width: 1 }
  if (key.letter)
    return { text: shift === caps ? label.toLowerCase() : label.toUpperCase(), width: 1 }
  if (key.shift) return { text: shift ? key.shift : label, width: 1 }
  if (/^Numpad(\d|Divide|Multiply|Subtract|Add|Decimal)$/.test(code)) return { text: label, width: 1 }
  const text = names[code] ?? (code.startsWith('Emoji') ? 'EMOJI' : label.toUpperCase())
  return { text, width: text.length + 1, tag: true }
}

// The last rows of typed text, newest at the end.
export function createTranscript() {
  let rows: Typed[][] = [[]]
  function newRow() {
    rows = [...rows, []].slice(-ROWS)
  }
  return {
    get rows() {
      return rows
    },
    get empty() {
      return rows.every((row) => !row.length)
    },
    clear() {
      rows = [[]]
    },
    // Returns 'type', 'row' or 'erase', or null when the key prints nothing.
    strike(
      key: KeyDef,
      { shift, caps, at = 0 }: Modifiers & { at?: number } = {},
    ): 'type' | 'row' | 'erase' | null {
      if (key.code === 'Enter' || key.code === 'NumpadEnter') {
        newRow()
        return 'row'
      }
      if (key.code === 'Backspace') {
        if (rows.at(-1)!.length) rows.at(-1)!.pop()
        else if (rows.length > 1) rows.pop()
        return 'erase'
      }
      const item = glyph(key, shift, caps)
      if (!item) return null
      const used = rows.at(-1)!.reduce((sum, v) => sum + v.width, 0)
      // Leave one cell for the cursor.
      const wrap = used + item.width > COLS - 1
      if (wrap) newRow()
      rows.at(-1)!.push({ ...item, at })
      return wrap ? 'row' : 'type'
    },
  }
}

export function createHologram({ instant = false } = {}) {
  const canvas = document.createElement('canvas'),
    layer = document.createElement('canvas')
  canvas.width = layer.width = WIDTH * DENSITY
  canvas.height = layer.height = HEIGHT * DENSITY
  const c = canvas.getContext('2d')!,
    ink = layer.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.premultiplyAlpha = true
  map.anisotropy = 6
  const material = new T.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { map: { value: map }, power: { value: 0 } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float power;void main(){gl_FragColor=texture2D(map,v)*power;}`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(WIDTH, HEIGHT).translate(0, HEIGHT / 2, 0), material)
  mesh.rotation.order = 'YXZ'
  mesh.renderOrder = 1
  mesh.visible = false

  const transcript = createTranscript()
  let on = false,
    power = 0,
    from = 0,
    switchedAt = 0,
    struckAt = -Infinity,
    rowAt = -Infinity,
    stale = false,
    drawnNight = 0
  const inkColor = new T.Color(),
    nightInk = new T.Color(NIGHT_INK)
  const since = (now: number, at: number) => (instant ? Infinity : Math.max(0, now - at))

  function toggle(value: boolean) {
    on = value
    from = power
    switchedAt = performance.now()
    if (on) transcript.clear()
    stale = true
  }

  function type(key: KeyDef, modifiers: Modifiers) {
    if (!on) return
    const at = performance.now()
    const result = transcript.strike(key, { ...modifiers, at })
    if (!result) return
    struckAt = at
    if (result === 'row') rowAt = at
    stale = true
  }

  function clear() {
    transcript.clear()
    stale = true
  }

  function drawRow(row: Typed[], y: number, alpha: number, now: number) {
    let x = MARGIN
    ink.textBaseline = 'middle'
    for (const item of row) {
      const k = easeOut(clamp(since(now, item.at) / 220)),
        width = item.width * CELL,
        top = y + (1 - k) * 2.6
      ink.globalAlpha = alpha * k
      if (item.tag) {
        ink.lineWidth = 0.24
        ink.beginPath()
        ink.roundRect(x + 0.3, top - 2.6, width - 1.1, 5.2, 1.3)
        ink.stroke()
        ink.font = `600 3.5px ${FONT}`
        ink.textAlign = 'center'
        ink.fillText(item.text, x + width / 2 - 0.25, top + 0.1, width - 2.4)
      } else {
        ink.font = `600 5.9px ${FONT}`
        ink.textAlign = 'center'
        ink.fillText(item.text, x + CELL / 2, top)
      }
      x += width
    }
    return x
  }

  function draw(now: number) {
    const strike = 1 - clamp(since(now, struckAt) / STRIKE_MS),
      scroll = 1 - easeOut(clamp(since(now, rowAt) / 240))
    c.setTransform(DENSITY, 0, 0, DENSITY, 0, 0)
    ink.setTransform(DENSITY, 0, 0, DENSITY, 0, 0)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.clearRect(0, 0, WIDTH, HEIGHT)
    ink.clearRect(0, 0, WIDTH, HEIGHT)

    // Light cone rising from the projector line.
    const cone = c.createLinearGradient(0, HEIGHT, 0, 0)
    cone.addColorStop(0, `rgba(18,211,220,${0.3 + strike * 0.14})`)
    cone.addColorStop(0.35, 'rgba(18,211,220,.11)')
    cone.addColorStop(1, 'rgba(18,211,220,0)')
    c.fillStyle = cone
    c.fillRect(0, 0, WIDTH, HEIGHT)
    if (strike > 0) {
      const y = HEIGHT * strike,
        sweep = c.createLinearGradient(0, y - 5, 0, y + 5)
      sweep.addColorStop(0, 'rgba(18,211,220,0)')
      sweep.addColorStop(0.5, `rgba(18,211,220,${strike * 0.2})`)
      sweep.addColorStop(1, 'rgba(18,211,220,0)')
      c.fillStyle = sweep
      c.fillRect(0, y - 5, WIDTH, 10)
    }

    ink.fillStyle = ink.strokeStyle =
      '#' + inkColor.set(INK).lerp(nightInk, night.value).getHexString()
    if (transcript.empty && transcript.rows.length === 1) {
      ink.globalAlpha = 0.5
      ink.textBaseline = 'middle'
      ink.textAlign = 'left'
      ink.font = `500 5px ${FONT}`
      ink.fillText('Start typing', MARGIN + CELL * 1.4, BASELINE)
      ink.globalAlpha = 0.85
      ink.fillRect(MARGIN + 0.5, BASELINE - 2.8, CELL * 0.6, 5.6)
    } else {
      const { rows } = transcript
      rows.forEach((row, i) => {
        const age = rows.length - 1 - i,
          fade = [1, 0.66, 0.42]
        const alpha = fade[age] + ((fade[age - 1] ?? 1) - fade[age]) * scroll
        const end = drawRow(row, BASELINE - (age - scroll) * LEADING, alpha, now)
        if (age) return
        ink.globalAlpha = 0.85
        ink.fillRect(end + 0.5, BASELINE - 2.8, CELL * 0.6, 5.6)
      })
    }

    // Each strike briefly splits the image, like a projector settling.
    c.globalAlpha = 0.2 + strike * 0.2
    c.drawImage(layer, 0.35 + strike * 0.7, 0, WIDTH, HEIGHT)
    c.globalAlpha = 1
    c.shadowColor = GLOW
    c.shadowBlur = (1.5 + strike * 1.3) * DENSITY
    c.drawImage(layer, 0, 0, WIDTH, HEIGHT)
    c.shadowBlur = 0
    c.shadowColor = 'transparent'

    c.fillStyle = GLOW
    c.globalAlpha = 0.7 + strike * 0.3
    c.fillRect(0, HEIGHT - 0.45, WIDTH, 0.45)

    c.globalCompositeOperation = 'destination-out'
    c.globalAlpha = 0.2
    c.fillStyle = '#000'
    for (let y = 0; y < HEIGHT - 1; y += 1.1) c.fillRect(0, y, WIDTH, 0.4)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'destination-in'
    const sides = c.createLinearGradient(0, 0, WIDTH, 0)
    sides.addColorStop(0, '#0000')
    sides.addColorStop(0.03, '#000')
    sides.addColorStop(0.97, '#000')
    sides.addColorStop(1, '#0000')
    c.fillStyle = sides
    c.fillRect(0, 0, WIDTH, HEIGHT)
    c.globalCompositeOperation = 'source-over'
    map.needsUpdate = true
  }

  // Advances the animation. Returns true while there is something new to render.
  function step(now: number) {
    const goal = on ? 1 : 0
    if (!stale && drawnNight === night.value) return false
    drawnNight = night.value
    const progress = clamp(since(now, switchedAt) / POWER_MS)
    power = progress < 1 ? from + (goal - from) * easeOut(progress) : goal
    const busy = progress < 1 || since(now, struckAt) < STRIKE_MS
    mesh.visible = power > 0.001
    material.uniforms.power.value = power
    if (mesh.visible) draw(now)
    stale = busy
    return true
  }

  // Stand behind the far edge and lean back to face the camera, whichever side it is on.
  function place({ board, y, yaw, elevation, share }: Placement) {
    const behind = Math.cos(yaw) < 0,
      side = behind ? -1 : 1,
      size = (board.width * share) / WIDTH,
      rise = (board.depth / 2) * Math.sin((board.angle * Math.PI) / 180)
    // Start level with the keycaps so they never cover the text at low angles.
    mesh.position.set(
      0,
      y + board.deck + board.capHeight + 5 + side * rise,
      -side * (board.depth / 2 + 2),
    )
    mesh.rotation.set(-elevation, behind ? Math.PI : 0, 0)
    mesh.scale.set(size, size * (0.3 + 0.7 * power), 1)
    mesh.updateMatrixWorld()
  }

  // Projected version for the Canvas renderer.
  const point = new T.Vector3()
  function drawFlat(
    target: CanvasRenderingContext2D,
    w: number,
    h: number,
    camera: T.Camera,
  ) {
    if (!mesh.visible) return
    const corner = (x: number, y: number): Point => {
      point.set(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera)
      return [((point.x + 1) * w) / 2, ((1 - point.y) * h) / 2]
    }
    const o = corner(-WIDTH / 2, HEIGHT),
      r = corner(WIDTH / 2, HEIGHT),
      d = corner(-WIDTH / 2, 0)
    target.save()
    target.globalAlpha = power
    target.transform(
      (r[0] - o[0]) / WIDTH,
      (r[1] - o[1]) / WIDTH,
      (d[0] - o[0]) / HEIGHT,
      (d[1] - o[1]) / HEIGHT,
      ...o,
    )
    target.drawImage(canvas, 0, 0, WIDTH, HEIGHT)
    target.restore()
  }

  return {
    mesh,
    get power() {
      return power
    },
    toggle,
    type,
    clear,
    step,
    place,
    drawFlat,
    dispose() {
      map.dispose()
      material.dispose()
      mesh.geometry.dispose()
    },
  }
}
