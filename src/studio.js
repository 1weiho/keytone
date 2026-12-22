import * as T from 'three'
import { layout, banks, boards } from './layout.js'
import { build, dispose } from './model.js'
import { software } from './software.js'
import { createHologram } from './hologram.js'
import { start, preload, sample, setVolume, getVolume, mute, importBank } from './sound.js'

export function createStudio(canvas, { onSpec, onView, onPlaying, onLight, onHologram, toast }) {
  const controller = new AbortController()
  const { signal } = controller
  function listen(target, event, listener) {
    target.addEventListener(event, listener, { signal })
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
  let obj,
    b,
    byCode,
    bank,
    full = false,
    lights = boards.map((b, i) => b.lights ?? (i === 2 ? 2 : 1)),
    switches = boards.map((b) => b.banks[0])
  let w,
    h,
    zoom = 1,
    yaw = 0,
    pitch = 1,
    px = 0,
    py = 0,
    view = 0,
    target = null,
    hov = null,
    raf = 0,
    tick = 0,
    dirty = true,
    flashAt = -1000,
    knobAngle = 0,
    caps = false
  const touches = new Map(),
    held = new Map()
  const clamp = (v, a, z) => Math.min(z, Math.max(a, v)),
    rad = Math.PI / 180,
    stage = canvas.parentElement
  function size() {
    w = stage.clientWidth
    h = stage.clientHeight
    if (renderer) {
      renderer.setPixelRatio(
        Math.min(2.35, Math.max(devicePixelRatio, 1.55), Math.sqrt(4900000 / (w * h))),
      )
      renderer.setSize(w, h, false)
    } else fallback.size(w, h)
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
    else fallback.draw(obj, lights[b.idx], knobAngle, (c) => hologram.drawFlat(c, w, h, camera))
    dirty = false
  }
  function frame(t) {
    raf = 0
    const dt = Math.min(0.05, (t - tick) / 1000 || 1 / 60)
    tick = t
    let animate = false
    if (target) {
      const k = 1 - Math.pow(1 - clamp((t - target.t) / 360, 0, 1), 4)
      ;[yaw, pitch, zoom, px, py] = target.a.map((v, i) => v + (target.z[i] - v) * k)
      if (k >= 1) target = null
      animate = dirty = true
    }
    if (b) {
      const light = lights[b.idx]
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
        let v = light === 2 ? 0.79 : light === 3 ? 0.56 : 0
        if (light === 1 && t - flashAt < 570) {
          const time = t - flashAt - Math.hypot(k.x - lastX, k.z - lastZ) * 1.42
          if (time > 0) v = Math.max(0, 1 - time / 290)
          animate = dirty = true
        }
        if (k.aim || age < 320) {
          v = light ? Math.max(v, k.aim ? 1 : Math.max(0, 1 - age / 320)) : 0
          if (age < 340) animate = dirty = true
        }
        const u = k.mat.uniforms,
          hu = k.halo.material.uniforms
        if (light === 2)
          u.lit.value
            .setHSL(((k.x / b.width + 0.53) * 0.93 + 0.935) % 1, 0.95, 0.56, T.SRGBColorSpace)
            .convertLinearToSRGB()
        else
          u.lit.value
            .set(light === 3 ? '#d0e7ff' : b.idx === 2 ? '#53adff' : '#29f5d1')
            .convertLinearToSRGB()
        u.hovering.value = k === hov ? 1 : 0
        u.pressure.value = Math.max(0, k.motion)
        if (Math.abs(k.flash - v) > 0.001) dirty = true
        k.flash = v
        u.glow.value = v
        hu.amount.value = v * 0.89
        hu.clr.value.copy(u.lit.value)
        k.halo.visible = v > 0.001
        if (k.wheel) k.wheel.rotation.y = knobAngle
      }
    }
    if (hologram.step(t)) animate = dirty = true
    if (dirty) render()
    if (animate) raf = requestAnimationFrame(frame)
  }
  function update() {
    dirty = true
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function indicate(i) {
    if (i === view) return
    view = i
    onView(i)
  }
  function reset(i = 0, immediate = false) {
    if (!b) return
    const pitch0 = w <= 720 && h > w ? 66 : h < 540 ? 57 : 56
    const a = [yaw, pitch, zoom, px, py],
      z = [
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
  function setBank(id) {
    start()
    bank = switches[b.idx] = id
    specs()
    testKey()
  }
  function testKey() {
    press(byCode.get('KeyJ'), 'test')
    later(() => release('test'), 120)
  }
  async function importRecording(file) {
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
      if (!signal.aborted) toast(e.message, 2600)
    }
  }
  function select(i, force = false) {
    if (i === b?.idx && !force) return
    stop()
    clearKeys()
    hov = null
    touches.clear()
    if (obj) {
      scene.remove(obj.root)
      dispose(obj.root)
    }
    b = layout(i, full)
    bank = switches[i]
    preload(bank)
    b.banks = b.banks.slice()
    if (banks['custom' + i]) b.banks.push('custom' + i)
    obj = build(b)
    scene.add(obj.root)
    byCode = new Map(b.list.map((k) => [k.code, k]))
    specs()
    flashAt = -1000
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
  let lastX = 0,
    lastZ = 0,
    transition
  const pending = new Set()
  function later(fn, ms) {
    const timer = setTimeout(() => {
      pending.delete(timer)
      fn()
    }, ms)
    pending.add(timer)
  }
  function playNote(k, up) {
    sample(k, b, bank, up).catch(
      () => !signal.aborted && toast('Could not play audio. Check your browser’s sound settings.'),
    )
  }
  function project(k) {
    const shift = [...held.values()].some((v) => v.code.startsWith('Shift'))
    hologram.type(k, { shift, caps })
    update()
  }
  function press(k, id) {
    if (!k || held.has(id)) return
    held.set(id, k)
    if (k.aim) return
    if (id !== 'test') project(k)
    k.aim = 1
    k.hit = flashAt = performance.now()
    k.motion = 0.19
    k.speed = 18
    lastX = k.x
    lastZ = k.z
    playNote(k, false)
    update()
  }
  function release(id) {
    const k = held.get(id)
    if (!k) return
    held.delete(id)
    if ([...held.values()].includes(k)) return
    k.aim = 0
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
    demos = []
  function stop() {
    playing = false
    demos.forEach(clearTimeout)
    demos = []
    for (const id of [...held.keys()]) if (String(id).startsWith('demo')) release(id)
    onPlaying(false)
  }
  function demo() {
    start()
    if (playing) return stop()
    if (!getVolume()) mute()
    playing = true
    onPlaying(true)
    hologram.clear()
    let clock = 0
    const phrase = 'hello world\nkeytone   asdf jkl;\nmechanical keyboards\n'
    for (let i = 0; i < phrase.length; i++) {
      const ch = phrase[i],
        id = 'demo' + i,
        code = { ' ': 'Space', '\n': 'Enter', ';': 'Semicolon' }[ch] || 'Key' + ch.toUpperCase()
      const key = byCode.get(code)
      demos.push(
        setTimeout(() => press(key, id), clock),
        setTimeout(() => release(id), clock + 68 + ((i * 7) % 54)),
      )
      clock += ch === '\n' ? 465 : ch === ' ' ? 171 : 85 + ((i * 37) % 9) * 7
    }
    demos.push(setTimeout(stop, clock + 80))
  }
  function hit(e) {
    if (!b) return
    ray.setFromCamera(new T.Vector2((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2), camera)
    return ray.intersectObjects(
      b.list.map((k) => k.pick),
      false,
    )[0]?.object.userData.key
  }
  let pinch = null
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
  function pan(dx, dy) {
    px = clamp(px + dx, -w * (0.3 + 0.34 * zoom), w * (0.3 + 0.34 * zoom))
    py = clamp(py + dy, -h * (0.32 + 0.3 * zoom), h * (0.32 + 0.3 * zoom))
  }
  listen(canvas, 'pointerdown', (e) => {
    e.preventDefault()
    document.activeElement.blur()
    start()
    const id = e.pointerId,
      k = e.button === 0 ? hit(e) : null
    canvas.setPointerCapture(id)
    const p = {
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
  function end(e) {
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
    if (tap && p.k?.code === 'Light') setLight((lights[b.idx] + 1) % 4)
  }
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, ev, end)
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
    if (
      document.activeElement?.matches(':focus-visible') &&
      (e.code === 'Tab' ||
        (['Enter', 'Space'].includes(e.code) && e.target.closest('button,a')) ||
        (e.target.id === 'volume' && e.code.startsWith('Arrow')))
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
  listen(window, 'keyup', (e) => release(e.code))
  listen(window, 'blur', () => {
    clearKeys()
    touches.clear()
    stop()
  })
  function setLight(i) {
    lights[b.idx] = i
    onLight(i)
    if (i === 1) {
      lastX = lastZ = 0
      flashAt = performance.now()
    }
    update()
  }

  function setHologram(on) {
    hologram.toggle(on)
    onHologram(on)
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
    demos.forEach(clearTimeout)
    pending.forEach(clearTimeout)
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
    demo,
    pause,
    destroy,
    setFull(value) {
      full = value
      select(2, true)
    },
  }
}
