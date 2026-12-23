import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { layout, boards, banks } from '../src/layout.ts'
import { brands, catalog, groupByBrand, search } from '../src/catalog.ts'
import { initial, markUsed, parse, serialize } from '../src/recent.ts'
import { sliceRecording } from '../src/sampler.ts'
import { build, dispose } from '../src/model.ts'
import { createHologram, createTranscript, glyph, COLS, ROWS, WIDTH, HEIGHT } from '../src/hologram.ts'
import { plan } from '../src/typist.ts'
import { createHaze, COLS as TEXELS, ROWS as LINES } from '../src/haze.ts'
import { HIT_LIFE, ambient, barGlow, glow, lighting } from '../src/lighting.ts'
import type { Moment, Tint } from '../src/lighting.ts'
import type { Key } from '../src/types.ts'
import * as T from 'three'
// Geometry and hit tests need a texture surface but do not sample its pixels.
globalThis.document = {
  createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }),
} as unknown as Document
globalThis.Path2D = class {} as unknown as typeof Path2D
for (const b of [...boards.map((_, id) => layout(id)), layout(2, true)]) {
  const total = b.list.length,
    obj = build(b)
  const preview = readFileSync(new URL('../public/previews/' + b.id + '.webp', import.meta.url))
  assert.equal(preview.toString('ascii', 8, 12), 'WEBP')
  for (let i = 0; i < b.list.length; i++) {
    const k = b.list[i]
    for (const q of b.list.slice(i + 1)) {
      assert(
        Math.abs(q.x - k.x) >= 9.5 * (q.w + k.w) - 0.005 ||
          Math.abs(q.z - k.z) >= 9.5 * (q.h + k.h) - 0.005,
        b.name + ' ' + q.code + ' overlaps ' + k.code,
      )
    }
  }
  for (const bank of b.banks) assert(banks[bank] && banks[bank][4].startsWith('https://'))
  const codes = new Set(b.list.map((k) => k.code))
  assert.equal(total, codes.size)
  for (const code of ['Enter', 'Space', 'Escape', 'Backspace', 'KeyA', 'KeyZ'])
    assert(codes.has(code))
  obj.root.updateMatrixWorld()
  const colliders = obj.b.list.map((k) => k.pick)
  const camera = new T.PerspectiveCamera(19, 1.5, 2, 4000),
    ray = new T.Raycaster()
  for (const pitch of [56, 90]) {
    const p = ((pitch - b.angle) * Math.PI) / 180,
      d = 2.5 * b.width
    const y = obj.board.position.y + b.deck + 3.5
    const az = ((pitch === 90 ? 0 : 10) * Math.PI) / 180
    camera.position.set(
      -Math.sin(az) * Math.cos(p) * d,
      y + Math.sin(p) * d,
      Math.cos(az) * Math.cos(p) * d,
    )
    camera.lookAt(0, y, 0)
    camera.updateMatrixWorld()
    for (const k of obj.b.list) {
      assert(Math.abs(k.x) + 9.5 * k.w <= b.width / 2)
      assert(Math.abs(k.z) + 9.5 * k.h <= b.depth / 2)
      for (const v of k.body.geometry.attributes.position.array) assert(Number.isFinite(v))
      const point = k.node
        .localToWorld(new T.Vector3(0, k.pick.geometry.parameters.height, 0))
        .project(camera)
      ray.setFromCamera(new T.Vector2(point.x, point.y), camera)
      const touched: Key | undefined = ray.intersectObjects(colliders, false)[0]?.object.userData.key
      assert.equal(
        touched?.code,
        k.code,
        b.name + ' ' + k.code + ' hit ' + touched?.code + ' at ' + pitch,
      )
    }
  }
  dispose(obj.root)
  console.log('Layout, mesh and key hit tests passed for', b.name, b.size, total)
}
{
  assert.deepEqual(Object.keys(lighting).sort(), boards.map((b) => b.id).sort())
  const tint: Tint = { r: 0, g: 0, b: 0, v: 0 }
  const valid = (name: string, { r, g, b, v }: Tint) => {
    for (const n of [r, g, b, v]) assert(n >= 0 && n <= 1, name + ' ' + [r, g, b, v])
    return v
  }
  const looks = new Set<string>()
  for (const [i, board] of boards.entries()) {
    const { effects, note, ...lamps } = lighting[board.id]
    const b = layout(i),
      obj = build(b)
    assert(note.length < 110, board.id + ' note is too long')
    assert.equal(new Set(effects.map((e) => e.name)).size, effects.length)
    // Boards without LEDs stay dark. No two others share a look.
    assert.equal(effects.length === 0, ['pop', 'hh', 'cherry', 'magic'].includes(board.id))
    if (effects.length) looks.add(JSON.stringify([lamps, effects]))
    for (const cell of obj.cells) {
      assert(Math.abs(cell.x) + cell.w / 2 <= b.width / 2, board.id + ' light bar is too wide')
      assert(Math.abs(cell.z) + cell.h / 2 <= b.depth / 2, board.id + ' light bar is too deep')
    }
    assert.equal(Boolean(obj.aura), Boolean(lamps.aura))
    const key = obj.b.list.find((k) => k.code === 'KeyJ')!
    for (const e of effects) {
      const m: Moment = { t: 0, now: 0, width: b.width, hits: [], depth: 0, energy: 0 }
      const all = () => obj.b.list.map((k) => valid(e.name, glow(e, k, m, tint)))
      let peak = 0
      const frames = new Set<string>()
      for (let n = 0; n < 60; n++) {
        m.t = n * 0.37
        frames.add(obj.b.list.map((k) => JSON.stringify(glow(e, k, m, tint))).join())
        peak = Math.max(peak, ...all())
      }
      assert.equal(frames.size > 1, ambient(e), board.id + ' ' + e.name)
      // Typing always brings light, whether or not the effect shows any at rest.
      Object.assign(key, { aim: 1, press: 1, motion: 1, turn: 3, heat: 1 })
      Object.assign(m, { now: 60, depth: 1, energy: 1, hits: [{ x: key.x, z: key.z, at: 0, n: 3, key }] })
      peak = Math.max(peak, ...all())
      assert(peak > 0.5, board.id + ' ' + e.name + ' stays dark')
      for (const p of [...obj.cells, ...(obj.aura?.points ?? []), ...(obj.wash?.points ?? [])])
        valid(e.name, 'u' in p ? barGlow(e, p, m, tint) : glow(e, p, m, tint))
      Object.assign(key, { aim: 0, press: 0, motion: 0, heat: 0 })
      if (e.kind === 'reactive' && !e.under) {
        Object.assign(m, { now: HIT_LIFE, depth: 0, energy: 0 })
        assert(all().every((v) => v < 0.01), board.id + ' ' + e.name + ' does not fade')
      }
    }
    dispose(obj.root)
  }
  assert.equal(looks.size, boards.length - 4)
  console.log('Lighting tests passed for', looks.size, 'backlit keyboards')
}
{
  for (let i = 0; i < boards.length; i++) {
    const b = layout(i),
      haze = createHaze(b),
      areas = b.list.map((k) => ({ code: k.code, x: k.x, z: k.z, w: k.w * 19, h: k.h * 19 }))
    const texel = (c: number, r: number) => haze.data[(r * TEXELS + c) * 4]
    // Even light over the whole board must not clip, and must fade out before the edge.
    for (const area of areas) haze.add(area, 1, 1, 1, 0.85)
    haze.commit()
    const middle = texel(TEXELS / 2, LINES / 2)
    assert(middle > 140 && middle < 255, b.name + ' haze level is ' + middle)
    for (let c = 0; c < TEXELS; c++) assert(texel(c, 0) < 3 && texel(c, LINES - 1) < 3)
    for (let r = 0; r < LINES; r++) assert(texel(0, r) < 3 && texel(TEXELS - 1, r) < 3)
    // A single key glows where its cap is, not mirrored.
    const { x, z } = areas.find((v) => v.code === 'Escape')!
    haze.clear()
    haze.add(areas.find((v) => v.code === 'Escape')!, 1, 1, 1, 1)
    haze.commit()
    let peak = 0
    for (let n = 0; n < TEXELS * LINES; n++) if (haze.data[n * 4] > haze.data[peak * 4]) peak = n
    const { width, height } = haze.mesh.geometry.parameters
    haze.mesh.position.set(0, 0, 0)
    haze.mesh.updateMatrixWorld()
    const at = haze.mesh.localToWorld(
      new T.Vector3(
        (((peak % TEXELS) + 0.5) / TEXELS - 0.5) * width,
        ((Math.floor(peak / TEXELS) + 0.5) / LINES - 0.5) * height,
        0,
      ),
    )
    assert(Math.abs(at.x - x) < 14 && Math.abs(at.z - z) < 14, b.name + ' haze is misplaced')
    dispose(haze.mesh)
  }
  console.log('Night haze tests passed')
}
{
  const groups = groupByBrand(catalog)
  const flat = groups.flatMap((g) => g.items)
  assert.deepEqual(
    groups.map((g) => g.brand),
    brands,
  )
  assert.equal(new Set(brands).size, brands.length)
  assert.deepEqual(flat.map((b) => b.i).sort((a, b) => a - b), [...boards.keys()])
  for (const [n, g] of groups.entries()) {
    assert(g.items.every((b) => b.brand === g.brand))
    assert(!n || groups[n - 1].items.length >= g.items.length)
  }
  assert.deepEqual(search('', 'All'), catalog)
  assert.deepEqual(
    groupByBrand(search('wooting', 'All')).map((g) => [g.brand, g.items.length]),
    [['Wooting', 2]],
  )
  assert(search('', 'Optical').every((b) => b.tech === 'Optical'))
  assert.deepEqual(groupByBrand(search('no such keyboard', 'All')), [])
  console.log('Brand grouping and search tests passed')
}
{
  assert.equal(markUsed(initial, 0), initial)
  let recent = markUsed(initial, 2)
  assert.deepEqual(recent, { tabs: [0, 1, 2], used: [2, 0, 1] })
  recent = markUsed(recent, 7)
  assert.deepEqual(recent, { tabs: [0, 7, 2], used: [7, 2, 0] })
  recent = markUsed(recent, 9)
  assert.deepEqual(recent, { tabs: [9, 7, 2], used: [9, 7, 2] })
  assert.deepEqual(parse(serialize(recent)), recent)
  const [a, b, c] = boards.map((board) => board.id)
  for (const bad of [
    null,
    '',
    'null',
    '{}',
    JSON.stringify({ tabs: [a, b], used: [a, b] }),
    JSON.stringify({ tabs: [a, b, b], used: [a, b, b] }),
    JSON.stringify({ tabs: [a, b, 'gone'], used: [a, b, 'gone'] }),
    JSON.stringify({ tabs: [a, b, c], used: [a, b, b] }),
  ])
    assert.equal(parse(bad), initial)
  console.log('Recent keyboard tests passed')
}
{
  const keys = new Map(layout(0).list.map((k) => [k.code, k]))
  const screen = createTranscript()
  const type = (codes: string[], options?: { shift?: boolean; caps?: boolean }) =>
    codes.forEach((code) => screen.strike(keys.get(code)!, options))
  const text = () => screen.rows.map((row) => row.map((v) => v.text).join(''))
  type(['KeyH'], { shift: true })
  type(['KeyI', 'Space', 'Digit1', 'ShiftLeft', 'Knob'])
  type(['Digit1', 'KeyA'], { shift: true, caps: true })
  assert.deepEqual(text(), ['Hi 1!a'])
  type(['Backspace', 'Escape'])
  assert.deepEqual(text(), ['Hi 1!ESC'])
  type(['Enter', 'KeyA', 'Enter', 'Backspace'])
  assert.deepEqual(text(), ['Hi 1!ESC', 'a'])
  screen.clear()
  type(Array(COLS * 5).fill('KeyX'))
  assert.equal(screen.rows.length, ROWS)
  for (const row of screen.rows) assert(row.length < COLS)
  for (let i = 0; i < boards.length; i++)
    for (const k of layout(i).list) {
      screen.clear()
      screen.strike(k)
      for (const v of screen.rows[0]) assert(v.text.length && v.width < COLS)
    }
  console.log('Hologram text tests passed')
}
{
  // Plays the strokes back the way the studio does, and returns what the keyboard printed.
  const play = (text: string, b: ReturnType<typeof layout>) => {
    const { strokes, skipped } = plan(text, b.list)
    const keys = new Map(b.list.map((k) => [k.code, k])),
      held = new Map<string, string>()
    let out = '',
      last = 0
    for (const { at, id, code, down, shift } of strokes) {
      assert(at >= last, b.name + ' strokes are out of order')
      last = at
      if (!down) {
        assert.equal(held.get(id), code)
        held.delete(id)
        continue
      }
      assert(keys.has(code), b.name + ' has no ' + code)
      assert(!held.has(id) && ![...held.values()].includes(code), code + ' is already down')
      held.set(id, code)
      if (code === 'ShiftLeft') continue
      assert.equal([...held.values()].includes('ShiftLeft'), shift, code + ' has the wrong Shift')
      out += { Enter: '\n', Tab: '\t' }[code] ?? glyph(keys.get(code)!, shift)!.text
    }
    assert.equal(held.size, 0, b.name + ' leaves keys down')
    return { out, skipped }
  }
  const ascii = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => i + 32))
  const text = ascii + '\n\tHELLO  World!! Aa aA 11\n\n'
  for (const b of [...boards.map((_, id) => layout(id)), layout(2, true)]) {
    // Boards without a row of function keys have no key for these two.
    const whole = b.list.some((k) => k.code === 'Backquote')
    assert.deepEqual(play(text, b), {
      out: whole ? text : text.replace(/[`~]/g, ''),
      skipped: !whole,
    })
  }
  const b = layout(0)
  assert.deepEqual(play('a\r\nb\rc', b), { out: 'a\nb\nc', skipped: false })
  assert.deepEqual(play('“Café”—it’s…\u00a0ok！', b), { out: '"Cafe"-it\'s... ok!', skipped: false })
  assert.deepEqual(play('你好 hi 👋', b), { out: ' hi ', skipped: true })
  assert.deepEqual(plan('你好', b.list), { strokes: [], skipped: true })
  assert.deepEqual(plan('', b.list), { strokes: [], skipped: false })
  console.log('Automatic typing tests passed')
}
{
  // The display must stay behind the far edge and upright from either side.
  const holo = createHologram({ instant: true }),
    board = layout(0)
  for (const yaw of [0, 0.4, Math.PI, Math.PI - 0.4])
    for (const elevation of [0.3, 0.9, 1.5]) {
      const camera = new T.PerspectiveCamera(19, 1.5, 2, 4000)
      camera.position.set(
        -Math.sin(yaw) * Math.cos(elevation) * 800,
        Math.sin(elevation) * 800,
        Math.cos(yaw) * Math.cos(elevation) * 800,
      )
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld()
      holo.place({ board, y: 0, yaw, elevation, share: 0.54 })
      const at = (x: number, y: number) =>
        new T.Vector3(x, y, 0).applyMatrix4(holo.mesh.matrixWorld).project(camera)
      assert(at(-WIDTH / 2, 0).x < at(WIDTH / 2, 0).x)
      assert(at(0, 0).y < at(0, HEIGHT).y)
      assert(at(0, 0).y > 0)
    }
  holo.dispose()
  console.log('Hologram placement tests passed')
}
for (const name of Object.keys(banks)) {
  const buf = readFileSync(new URL('../public/audio/' + name + '.wav', import.meta.url))
  const rate = buf.readUInt32LE(24)
  const samples = new Int16Array(buf.buffer, buf.byteOffset + 44, (buf.length - 44) / 2)
  assert.equal(samples.length, 1.6 * rate)
  for (let n = 0; n < 16; n++) {
    const block = samples.subarray((n * rate) / 10, ((n + 1) * rate) / 10)
    assert(Math.max(...block) > 1000)
    assert(Math.max(...block) < 32767)
    assert.equal(block[0], 0)
    assert.equal(block.at(-1), 0)
  }
  const result = sliceRecording(
    Float32Array.from(samples, (v) => v / 32768),
    rate,
  )
  assert.equal(result.count, 16)
  assert.equal(result.data.length, samples.length)
  console.log('Sample and local import tests passed for', name)
}
