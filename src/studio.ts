import * as T from 'three'
import { layout, banks, boards } from './layout.ts'
import { build, dispose } from './model.ts'
import { software } from './software.ts'
import { createHologram } from './hologram.ts'
import { createHaze } from './haze.ts'
import { HIT_LIFE, ambient, barGlow, glow, lighting, night } from './lighting.ts'
import type { Effect, Lighting, Moment, Tint } from './lighting.ts'
import { plan } from './typist.ts'
import { start, preload, sample, setVolume, getVolume, mute, importBank } from './sound.ts'
import type { BuiltBoard, Key, Layout, Spec, Timer, Toast, Zone } from './types.ts'

interface StudioOptions {
  onSpec: (board: Spec, bank: string) => void
  onView: (view: number) => void
  onPlaying: (playing: boolean) => void
  onLight: (light: number) => void
  onHologram: (on: boolean) => void
  toast: Toast
}
type Pose = [yaw: number, pitch: number, zoom: number, px: number, py: number]
// A pointer on the canvas, with its latest (x, y) and first (u, v) positions.
interface Drag {
  x: number
  y: number
  u: number
  v: number
  k: Key | null | undefined
  mode: 'pan' | 'wheel' | 'rotate'
  angle: number
  volume: number
  moved?: boolean
}
// Physical keys are held by code, pointers by ID.
type HoldId = string | number

export type Studio = ReturnType<typeof createStudio>

export function createStudio(
  canvas: HTMLCanvasElement,
  { onSpec, onView, onPlaying, onLight, onHologram, toast }: StudioOptions,
) {
  const controller = new AbortController()
  const { signal } = controller
  function listen<E extends keyof HTMLElementEventMap>(
    target: HTMLElement | Window,
    event: E,
    listener: (e: HTMLElementEventMap[E]) => void,
  ) {
    target.addEventListener(event, listener as EventListener, { signal })
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(19, 1, 2, 4000),
    ray = new T.Raycaster()
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  })
  const renderer = gl
    ? new T.WebGLRenderer({ canvas, alpha: true, antialias: true, context: gl })
    : null
  const fallback = renderer ? null : software(canvas, camera)
  const easeOff = matchMedia('(prefers-reduced-motion: reduce)').matches
  const hologram = createHologram({ instant: easeOff })
  scene.add(hologram.mesh)
  // The first five are unset until the first select().
  let obj!: BuiltBoard,
    haze: ReturnType<typeof createHaze> | undefined,
    lamps!: Lighting,
    b!: Layout<Key>,
    byCode!: Map<string, Key>,
    bank!: string,
    full = false,
    // Position in the keyboard's list of effects, where 0 is off.
    lights: number[] = boards.map((b) => (lighting[b.id].effects.length ? 1 : 0)),
    switches = boards.map((b) => b.banks[0])
  let w: number,
    h: number,
    zoom = 1,
    yaw = 0,
    pitch = 1,
    px = 0,
    py = 0,
    view = 0,
    target: { t: number; a: Pose; z: Pose } | null = null,
    nightfall: { t: number; a: number; z: number } | null = null,
    hov: Key | null | undefined = null,
    raf = 0,
    tick = 0,
    dirty = true,
    litAt = 0,
    strokes = 0,
    near = 1,
    wokeAt = 0,
    dozing: Timer | undefined,
    knobAngle = 0,
    caps = false
  const touches = new Map<number, Drag>(),
    held = new Map<HoldId, Key>()
  const clamp = (v: number, a: number, z: number) => Math.min(z, Math.max(a, v)),
    rad = Math.PI / 180,
    stage = canvas.parentElement!
  function size() {
    w = stage.clientWidth
    h = stage.clientHeight
    if (renderer) {
      renderer.setPixelRatio(
        Math.min(2.35, Math.max(devicePixelRatio, 1.55), Math.sqrt(4900000 / (w * h))),
      )
      renderer.setSize(w, h, false)
    } else fallback!.size(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    dirty = true
    if (b) reset(view < 0 ? 0 : view, true)
  }
  function aim() {
    const mob = w <= 720 && h >= w,
      small = h <= 540 && w > h
    const width = Math.min(
      w * (mob ? 0.89 : small ? 0.76 : 0.787),
      h * (mob ? 1.8 : small ? 1.38 : 1.47),
      1780,
    )
    // Make room for the hologram between the keyboard and the header.
    const room = mob ? 0 : hologram.power
    const scale = (width / b.width) * zoom * (1 - 0.1 * room)
    const d = h / (2 * Math.tan((camera.fov * rad) / 2) * scale)
    const lookY = obj.board.position.y + b.deck + 3.5
    const realPitch = pitch - b.angle * rad
    camera.position.set(
      -Math.sin(yaw) * Math.cos(realPitch) * d,
      lookY + Math.sin(realPitch) * d,
      Math.cos(yaw) * Math.cos(realPitch) * d,
    )
    camera.lookAt(0, lookY, 0)
    camera.setViewOffset(
      w,
      h,
      -px + (mob ? 3 : small ? 5 : 10),
      -py + (mob ? 16 : small ? 14 : h * 0.036) - h * 0.035 * room,
      w,
      h,
    )
    camera.updateMatrixWorld()
    hologram.place({
      board: b,
      y: obj.board.position.y,
      yaw,
      elevation: realPitch,
      share: mob ? 0.92 : 0.54,
    })
  }
  function render() {
    if (!b) return
    aim()
    scene.updateMatrixWorld()
    if (renderer) renderer.render(scene, camera)
    else fallback!.draw(obj, knobAngle, (c) => hologram.drawFlat(c, w, h, camera))
    dirty = false
  }
  const tint: Tint = { r: 1, g: 1, b: 1, v: 0 },
    moment: Moment = { t: 0, now: 0, width: 1, hits: [], depth: 0, energy: 0 },
    // Ambient effects run at about 30 frames per second, or 15 without WebGL.
    pace = renderer ? 30 : 62,
    idleAfter = 9000
  const effect = (): Effect | undefined => lamps.effects[lights[b.idx] - 1]
  const awake = (t: number) => !lamps.proximity || t - wokeAt < idleAfter
  // Keyboards with a proximity sensor light up again when a hand returns.
  function wake() {
    if (!lamps?.proximity) return
    const asleep = near < 1
    wokeAt = performance.now()
    clearTimeout(dozing)
    dozing = setTimeout(update, idleAfter + 50)
    if (asleep) update()
  }
  function fill(zone: Zone | undefined, e: Effect | undefined) {
    zone?.points.forEach((p, i) => {
      if (e) glow(e, p, moment, tint)
      const v = e ? tint.v * near : 0
      zone.colors.set([tint.r * v, tint.g * v, tint.b * v], i * 3)
    })
  }
  function relight(t: number) {
    const e = effect(),
      dt = Math.min(0.1, (t - litAt) / 1000)
    litAt = t
    moment.now = t
    moment.t = easeOff ? 1.7 : t / 1000
    moment.width = b.width
    moment.hits = moment.hits.filter((v) => t - v.at < HIT_LIFE || held.size)
    moment.depth = b.list.reduce((v, k) => Math.max(v, k.wheel ? 0 : k.motion), 0)
    moment.energy = Math.max(0, moment.energy - dt * 0.55)
    const goal = Number(awake(t))
    near = easeOff ? goal : clamp(near + Math.sign(goal - near) * dt * 2.4, 0, 1)
    if (Math.abs(goal - near) < 0.02) near = goal
    const hazy = haze && night.value > 0 ? haze : null
    if (haze) haze.mesh.visible = Boolean(hazy)
    hazy?.clear()
    for (const k of b.list) {
      const u = k.mat.uniforms,
        hu = k.halo.material.uniforms
      k.press = k.aim ? 1 : clamp(1 - (t - k.freed) / 420, 0, 1)
      k.heat = Math.max(0, k.heat - dt * 0.07)
      tint.v = 0
      if (e && !k.wheel) glow(e, k, moment, tint)
      if (lamps.capsKey && caps && k.code === 'CapsLock') tint.r = tint.g = tint.b = tint.v = 1
      const v = tint.v * near
      u.lit.value.setRGB(tint.r, tint.g, tint.b)
      u.hovering.value = k === hov ? 1 : 0
      u.pressure.value = Math.max(0, k.motion)
      u.glow.value = Math.min(1, v * k.spill)
      u.shine.value = v * lamps.shine * (lamps.opaque?.includes(k.code) ? 0 : lamps.dim?.includes(k.code) ? 0.6 : 1)
      u.sheer.value = v * (lamps.sheer ?? 0)
      hu.amount.value = u.glow.value * 0.89
      hu.clr.value.copy(u.lit.value)
      k.halo.visible = hu.amount.value > 0.001
      if (k.wheel) k.wheel.rotation.y = knobAngle
      const level = Math.max(u.glow.value, u.shine.value * 0.45, u.sheer.value)
      hazy?.add(footprint(k), tint.r, tint.g, tint.b, level)
    }
    for (const cell of obj.cells) {
      if (e) barGlow(e, cell, moment, tint)
      const v = e ? tint.v * near : 0,
        off = shades.get(cell.off) ?? new T.Color(cell.off).convertLinearToSRGB()
      shades.set(cell.off, off)
      cell.mat.uniforms.emit.value = v
      // Bars are thin but bright, so they count for more than their area.
      hazy?.add(cell, tint.r, tint.g, tint.b, v * 4)
      cell.mat.uniforms.base.value.setRGB(
        off.r + (tint.r - off.r) * v,
        off.g + (tint.g - off.g) * v,
        off.b + (tint.b - off.b) * v,
      )
    }
    fill(obj.aura, e)
    fill(obj.wash, e)
    hazy?.commit()
  }
  // Keys measure their size in key units, the haze in model units.
  const footprints = new WeakMap<Key, { x: number; z: number; w: number; h: number }>()
  function footprint(k: Key) {
    let area = footprints.get(k)
    if (!area) footprints.set(k, (area = { x: k.x, z: k.z, w: k.w * 19, h: k.h * 19 }))
    return area
  }
  const shades = new Map<string, T.Color>()
  // Whether the light still changes without new input.
  function glowing(t: number) {
    if (near !== (awake(t) ? 1 : 0)) return true
    const e = effect()
    if (!e || !near) return false
    return (
      (!easeOff && ambient(e)) ||
      t - strokeAt < HIT_LIFE + 50 ||
      (e.bar === 'rhythm' && moment.energy > 0) ||
      (e.kind === 'heatmap' && b.list.some((k) => k.heat > 0))
    )
  }
  function frame(t: number) {
    raf = 0
    const dt = Math.min(0.05, (t - tick) / 1000 || 1 / 60)
    tick = t
    let animate = false
    if (target) {
      const { t: from, a, z } = target
      const k = 1 - Math.pow(1 - clamp((t - from) / 360, 0, 1), 4)
      ;[yaw, pitch, zoom, px, py] = a.map((v, i) => v + (z[i] - v) * k)
      if (k >= 1) target = null
      animate = dirty = true
    }
    if (nightfall) {
      const { t: from, a, z } = nightfall
      const k = clamp((t - from) / 600, 0, 1)
      night.value = a + (z - a) * k * k * (3 - 2 * k)
      if (k >= 1) nightfall = null
      animate = dirty = true
    }
    if (b) {
      for (const k of b.list) {
        const age = t - k.hit
        const down = k.aim || age < 90
        if (Math.abs(k.motion - +down) > 0.001 || Math.abs(k.speed) > 0.01) {
          const d = dt / 6
          for (let i = 0; i < 6; i++) {
            const stiffness = down ? 8200 : 2950,
              damping = down ? 153 : 74
            k.speed += ((+down - k.motion) * stiffness - k.speed * damping) * d
            k.motion = clamp(k.motion + k.speed * d, -0.08, 1)
          }
          if (Math.abs(k.speed) < 0.01 && Math.abs(k.motion - +down) < 0.001) {
            k.motion = +down
            k.speed = 0
          }
          k.node.position.y = k.rest - k.motion * (k.wheel ? 1.35 : b.travel)
          animate = dirty = true
        }
        if (age < 90) animate = true
      }
    }
    if (hologram.step(t)) animate = dirty = true
    if (b) {
      if (glowing(t)) {
        animate = true
        if (t - litAt >= pace || t - strokeAt < HIT_LIFE) dirty = true
      }
      if (dirty) relight(t)
    }
    if (dirty) render()
    if (animate) raf = requestAnimationFrame(frame)
  }
  function update() {
    dirty = true
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function indicate(i: number) {
    if (i === view) return
    view = i
    onView(i)
  }
  function reset(i = 0, immediate = false) {
    if (!b) return
    const pitch0 = w <= 720 && h > w ? 66 : h < 540 ? 57 : 56
    const a: Pose = [yaw, pitch, zoom, px, py],
      z: Pose = [
        [(h < 540 ? 7.8 : 10) * rad, 0, 19 * rad][i],
        [pitch0 * rad, Math.PI / 2, 24 * rad][i],
        1,
        0,
        0,
      ]
    if (immediate || easeOff) {
      target = null
      ;[yaw, pitch, zoom, px, py] = z
    } else {
      a[0] = z[0] + Math.atan2(Math.sin(a[0] - z[0]), Math.cos(a[0] - z[0]))
      target = { t: performance.now(), a, z }
    }
    indicate(i)
    update()
  }
  function specs() {
    const { list, ...board } = b
    onSpec({ ...board, keyCount: list.length }, bank)
    onLight(lights[b.idx])
  }
  function setBank(id: string) {
    start()
    bank = switches[b.idx] = id
    specs()
    testKey()
  }
  function testKey() {
    press(byCode.get('KeyJ'), 'test')
    later(() => release('test'), 120)
  }
  async function importRecording(file: File | undefined) {
    if (!file) return
    const idx = b.idx,
      id = 'custom' + idx
    try {
      stop()
      toast('Extracting keystrokes…', 1800)
      const count = await importBank(file, id)
      if (signal.aborted) return
      banks[id] = ['Custom recording', 'Local', '#21ad99', 'Local recording', '']
      switches[idx] = id
      if (b.idx === idx) {
        if (!b.banks.includes(id)) b.banks.push(id)
        bank = id
        specs()
        testKey()
      }
      toast(`Detected ${count} ${count === 1 ? 'keystroke' : 'keystrokes'}`)
    } catch (e) {
      if (!signal.aborted) toast((e as Error).message, 2600)
    }
  }
  function select(i: number, force = false) {
    if (i === b?.idx && !force) return
    stop()
    clearKeys()
    hov = null
    touches.clear()
    if (obj) {
      scene.remove(obj.root)
      dispose(obj.root)
    }
    const next = layout(i, full)
    bank = switches[i]
    preload(bank)
    next.banks = next.banks.slice()
    if (banks['custom' + i]) next.banks.push('custom' + i)
    obj = build(next)
    b = obj.b
    if (renderer) {
      haze = createHaze(b)
      obj.board.add(haze.mesh)
    }
    lamps = lighting[b.id]
    moment.hits = []
    moment.energy = 0
    near = 1
    wake()
    scene.add(obj.root)
    byCode = new Map(b.list.map((k) => [k.code, k]))
    specs()
    strokeAt = -Infinity
    reset(view < 0 ? 0 : view, true)
    if (!easeOff)
      transition = canvas.animate(
        [
          { opacity: 0.47, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 260, easing: 'ease-out' },
      )
  }
  let strokeAt = -Infinity,
    transition: Animation | undefined
  const pending = new Set<Timer>()
  function later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      pending.delete(timer)
      fn()
    }, ms)
    pending.add(timer)
  }
  function playNote(k: Key, up: boolean) {
    sample(k, b, bank, up).catch(
      () => !signal.aborted && toast('Could not play audio. Check your browser’s sound settings.'),
    )
  }
  // Automatic typing passes its own Shift state, so the text comes out as written.
  function project(k: Key, typed?: boolean) {
    const shift = typed ?? [...held.values()].some((v) => v.code.startsWith('Shift'))
    hologram.type(k, { shift, caps: typed === undefined && caps })
    update()
  }
  function press(k: Key | null | undefined, id: HoldId, shift?: boolean) {
    if (!k || held.has(id)) return
    held.set(id, k)
    if (k.aim) return
    if (id !== 'test') project(k, shift)
    k.aim = 1
    k.hit = strokeAt = performance.now()
    k.turn = ++strokes
    k.heat = Math.min(1, k.heat + 0.24)
    moment.energy = Math.min(1, moment.energy + 0.17)
    moment.hits.push({ x: k.x, z: k.z, at: k.hit, n: k.turn, key: k })
    if (moment.hits.length > 16) moment.hits.shift()
    wake()
    k.motion = 0.19
    k.speed = 18
    playNote(k, false)
    update()
  }
  function release(id: HoldId) {
    const k = held.get(id)
    if (!k) return
    held.delete(id)
    if ([...held.values()].includes(k)) return
    k.aim = 0
    k.freed = strokeAt = performance.now()
    const remaining = 42 - (performance.now() - k.hit)
    if (remaining > 0)
      later(() => {
        if (!k.aim && byCode.get(k.code) === k) playNote(k, true)
      }, remaining)
    else playNote(k, true)
    update()
  }
  function clearKeys() {
    for (const k of held.values()) {
      k.aim = 0
      k.hit = 0
    }
    held.clear()
    update()
  }
  let playing = false,
    typing: Timer | undefined
  function stop() {
    playing = false
    clearTimeout(typing)
    for (const id of [...held.keys()]) if (String(id).startsWith('auto')) release(id)
    onPlaying(false)
  }
  // Types the text by itself. Returns false when this keyboard has none of its characters.
  function type(text: string) {
    const { strokes: queue, skipped } = plan(text, b.list)
    if (!queue.length) return false
    start()
    stop()
    if (!getVolume()) mute()
    playing = true
    onPlaying(true)
    hologram.clear()
    if (skipped) toast('Skipped characters that this keyboard cannot type.', 2600)
    const began = performance.now()
    let i = 0
    function step() {
      const now = performance.now() - began
      for (; i < queue.length && queue[i].at <= now; i++) {
        const { id, code, down, shift } = queue[i]
        if (down) press(byCode.get(code), 'auto-' + id, shift)
        else release('auto-' + id)
      }
      if (i < queue.length) typing = setTimeout(step, queue[i].at - now)
      else stop()
    }
    step()
    return true
  }
  function demo() {
    if (playing) stop()
    else type('hello world\nkeytone   asdf jkl;\nmechanical keyboards\n')
  }
  function hit(e: MouseEvent): Key | undefined {
    if (!b) return
    ray.setFromCamera(new T.Vector2((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2), camera)
    return ray.intersectObjects(
      b.list.map((k) => k.pick),
      false,
    )[0]?.object.userData.key
  }
  let pinch: ReturnType<typeof delta> | null = null
  function delta() {
    const [a, c] = [...touches.values()]
    return {
      x: (a.x + c.x) / 2,
      y: (a.y + c.y) / 2,
      d: Math.max(4, Math.hypot(a.x - c.x, a.y - c.y)),
    }
  }
  function custom() {
    target = null
    indicate(-1)
    update()
  }
  function pan(dx: number, dy: number) {
    px = clamp(px + dx, -w * (0.3 + 0.34 * zoom), w * (0.3 + 0.34 * zoom))
    py = clamp(py + dy, -h * (0.32 + 0.3 * zoom), h * (0.32 + 0.3 * zoom))
  }
  listen(canvas, 'pointerdown', (e) => {
    e.preventDefault()
    ;(document.activeElement as HTMLElement | null)?.blur()
    start()
    const id = e.pointerId,
      k = e.button === 0 ? hit(e) : null
    canvas.setPointerCapture(id)
    const p: Drag = {
      x: e.clientX,
      y: e.clientY,
      u: e.clientX,
      v: e.clientY,
      k,
      mode: e.button !== 0 ? 'pan' : k?.wheel ? 'wheel' : 'rotate',
      angle: knobAngle,
      volume: getVolume(),
    }
    touches.set(id, p)
    if (touches.size === 2) {
      pinch = null
    }
    if (k?.code === 'CapsLock') caps = !caps
    if (k) press(k, id)
    canvas.style.cursor = k ? 'pointer' : 'grabbing'
  })
  listen(canvas, 'pointermove', (e) => {
    wake()
    const id = e.pointerId,
      p = touches.get(id)
    if (!p) {
      if (e.pointerType === 'touch') return
      const key = hit(e)
      if (hov !== key) {
        hov = key
        update()
      }
      canvas.style.cursor = hov?.wheel ? 'ns-resize' : hov ? 'pointer' : 'grab'
      return
    }
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    if (touches.size >= 2) {
      const d = delta()
      if (!pinch && [...touches.values()].some((v) => Math.hypot(v.x - v.u, v.y - v.v) > 7))
        pinch = d
      if (!pinch) return
      for (const [t, s] of touches) {
        s.moved = true
        release(t)
      }
      zoom = clamp((zoom * d.d) / pinch.d, 0.55, 3.8)
      pan(d.x - pinch.x, d.y - pinch.y)
      pinch = d
      custom()
      return
    }
    if (!p.moved && Math.hypot(p.x - p.u, p.y - p.v) < (e.pointerType === 'touch' ? 9 : 5)) return
    p.moved = true
    if (p.mode === 'wheel') {
      const v = (p.x - p.u - p.y + p.v) / 160
      knobAngle = p.angle - v * 4
      setVolume(p.volume + v)
      toast('Volume: ' + Math.round(getVolume() * 100) + '%', 600)
      update()
    } else {
      release(id)
      if (p.mode === 'pan') pan(dx, dy)
      else {
        yaw += dx * 0.006
        pitch = clamp(pitch + dy * 0.0055, rad * 15, Math.PI * 0.5)
      }
      custom()
    }
  })
  function end(e: PointerEvent) {
    const p = touches.get(e.pointerId)
    if (!p) return
    const tap = !p.moved && e.type === 'pointerup'
    release(e.pointerId)
    touches.delete(e.pointerId)
    pinch = null
    canvas.style.cursor = 'grab'
    if (tap && p.mode === 'wheel') {
      mute()
      toast(getVolume() ? 'Sound on' : 'Muted')
    }
    if (tap && p.k?.code === 'Light') {
      setLight((lights[b.idx] + 1) % (lamps.effects.length + 1))
      toast('Backlight: ' + (effect()?.name ?? 'Off'), 900)
    }
  }
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    listen(canvas, ev, end)
  listen(canvas, 'pointerleave', () => {
    hov = null
    update()
  })
  listen(canvas, 'contextmenu', (e) => e.preventDefault())
  listen(canvas, 'dblclick', (e) => {
    if (!hit(e)) reset()
  })
  listen(canvas, 'wheel', (e) => {
    e.preventDefault()
    const key = hit(e)
    if (key?.wheel) {
      knobAngle += 0.1 * Math.sign(e.deltaY)
      setVolume(getVolume() - 0.04 * Math.sign(e.deltaY))
      toast('Volume: ' + Math.round(getVolume() * 100) + '%', 650)
      update()
      return
    }
    const z = zoom
    zoom = clamp(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.00125)), 0.55, 3.8)
    pan((e.clientX - w / 2 - px) * (1 - zoom / z), (e.clientY - h / 2 - py) * (1 - zoom / z))
    custom()
  })
  listen(window, 'keydown', (e) => {
    if (!b || e.defaultPrevented || document.querySelector('dialog[open]')) return
    if (e.code === 'Escape' && document.body.classList.contains('focus')) {
      document.body.classList.remove('focus')
      return
    }
    if (e.code === 'Escape' && playing) {
      stop()
      return
    }
    if (e.code === 'Escape' && document.fullscreenElement) return
    if ((e.metaKey || e.ctrlKey || e.altKey) && !['Meta', 'Alt', 'Control'].includes(e.key)) return
    const el = e.target as HTMLElement
    if (
      document.activeElement?.matches(':focus-visible') &&
      (e.code === 'Tab' ||
        (['Enter', 'Space'].includes(e.code) && el.closest('button,a')) ||
        (el.id === 'volume' && e.code.startsWith('Arrow')))
    )
      return
    const key = byCode.get(e.code)
    if (!key) return
    if (e.code !== 'Tab') e.preventDefault()
    if (!e.repeat) {
      caps = e.getModifierState('CapsLock')
      start()
      press(key, e.code)
    } else if (e.code === 'Backspace') project(key)
  })
  listen(window, 'keyup', (e) => {
    // macOS reports turning Caps Lock off as a key release.
    if (e.code === 'CapsLock') caps = e.getModifierState('CapsLock')
    release(e.code)
    if (e.code === 'CapsLock') update()
  })
  listen(window, 'blur', () => {
    clearKeys()
    touches.clear()
    stop()
  })
  function setLight(i: number) {
    lights[b.idx] = i
    onLight(i)
    // Preview effects that otherwise wait for a keystroke.
    if (effect()?.kind === 'reactive') {
      strokeAt = performance.now()
      moment.hits.push({ x: 0, z: 0, at: strokeAt, n: ++strokes })
    }
    wake()
    update()
  }

  function setHologram(on: boolean) {
    hologram.toggle(on)
    onHologram(on)
    update()
  }

  function setNight(on: boolean) {
    const goal = Number(on)
    // The first scene appears at once. The Canvas renderer would have to redraw every key per frame.
    if (!b || easeOff || !renderer) {
      nightfall = null
      night.value = goal
    } else nightfall = { t: performance.now(), a: night.value, z: goal }
    wake()
    update()
  }

  listen(window, 'resize', size)
  size()

  function pause() {
    stop()
    clearKeys()
    touches.clear()
  }

  function destroy() {
    controller.abort()
    clearTimeout(typing)
    pending.forEach(clearTimeout)
    clearTimeout(dozing)
    cancelAnimationFrame(raf)
    transition?.cancel()
    if (obj) dispose(obj.root)
    hologram.dispose()
    renderer?.dispose()
  }

  return {
    select,
    setBank,
    importRecording,
    reset,
    setLight,
    setHologram,
    setNight,
    demo,
    type,
    pause,
    destroy,
    setFull(value: boolean) {
      full = value
      select(2, true)
    },
  }
}
