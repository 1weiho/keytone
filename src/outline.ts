type Rect = [left: number, back: number, right: number, front: number]
type Loop = [x: number, z: number][]

// Traces the union of overlapping rectangles. Outer edges run clockwise as seen from above, and
// gaps fully enclosed by the union run the other way.
export function outline(rects: Rect[]): { outer: Loop[]; islands: Loop[] } {
  const near = (v: number) => Math.round(v * 100) / 100
  const sorted = (values: number[]) => [...new Set(values.map(near))].sort((a, b) => a - b)
  const xs = sorted(rects.flatMap((r) => [r[0], r[2]])),
    zs = sorted(rects.flatMap((r) => [r[1], r[3]]))
  const filled = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false
    const x = (xs[i] + xs[i + 1]) / 2,
      z = (zs[j] + zs[j + 1]) / 2
    return rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3])
  }
  const next = new Map<string, [number, number][]>()
  const edge = (a: number, b: number, c: number, d: number) => {
    const key = a + ',' + b
    next.set(key, [...(next.get(key) ?? []), [c, d]])
  }
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++) {
      if (!filled(i, j)) continue
      if (!filled(i, j - 1)) edge(i, j, i + 1, j)
      if (!filled(i + 1, j)) edge(i + 1, j, i + 1, j + 1)
      if (!filled(i, j + 1)) edge(i + 1, j + 1, i, j + 1)
      if (!filled(i - 1, j)) edge(i, j + 1, i, j)
    }
  const outer: Loop[] = [],
    islands: Loop[] = []
  for (const [start, exits] of next)
    while (exits.length) {
      const from = start.split(',').map(Number) as [number, number]
      const path: [number, number][] = [from]
      let at = from,
        [dx, dz] = [0, 0]
      do {
        const options = next.get(at.join())!
        // Where two corners touch, turn right so that the loops stay separate.
        const turn = ([x, z]: [number, number]) => dx * (z - at[1]) - dz * (x - at[0])
        options.sort((a, b) => turn(b) - turn(a))
        const to = options.shift()!
        dx = Math.sign(to[0] - at[0])
        dz = Math.sign(to[1] - at[1])
        path.push((at = to))
      } while (at[0] !== from[0] || at[1] !== from[1])
      path.pop()
      // Drop points in the middle of straight edges.
      const corners = path.filter((p, i) => {
        const a = path.at(i - 1)!,
          b = path[(i + 1) % path.length]
        return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]))
      })
      const loop = corners.map(([i, j]) => [xs[i], zs[j]]) as Loop
      const area = loop.reduce((sum, [x, z], i) => {
        const [u, v] = loop[(i + 1) % loop.length]
        return sum + x * v - u * z
      }, 0)
      ;(area > 0 ? outer : islands).push(loop)
    }
  return { outer, islands }
}
