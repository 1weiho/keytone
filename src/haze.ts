import * as T from 'three'
import { night } from './lighting.ts'
import type { Layout } from './types.ts'

// The soft bloom that hangs over the keys at night. Every light is blurred into a small
// texture, which is much cheaper than a full-screen bloom pass and keeps the canvas transparent.
export const COLS = 64,
  ROWS = 32
const REACH = 60,
  SOFT = 15,
  SPREAD = SOFT * Math.sqrt(2 * Math.PI)

// A rectangle of light on the board, in model units.
interface Source {
  x: number
  z: number
  w: number
  h: number
}
interface Footprint {
  cols: Float32Array
  rows: Float32Array
  gain: number
}

// Weight of a source in each texel along one axis.
function falloff(at: number, length: number, size: number, count: number) {
  return Float32Array.from({ length: count }, (_, i) => {
    const d = Math.max(0, Math.abs(((i + 0.5) / count - 0.5) * size - at) - length / 2)
    return Math.exp((-d * d) / (2 * SOFT * SOFT))
  })
}

export function createHaze(b: Layout) {
  const width = b.width + REACH * 2,
    depth = b.depth + REACH * 2
  const sum = new Float32Array(COLS * ROWS * 3),
    data = new Uint8Array(COLS * ROWS * 4),
    footprints = new Map<Source, Footprint>()
  const map = new T.DataTexture(data, COLS, ROWS)
  map.minFilter = map.magFilter = T.LinearFilter
  const material = new T.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { haze: { value: map }, night },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D haze;uniform float night;
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    void main(){
    vec3 c=texture2D(haze,v).rgb*.17*night;
    float m=max(c.r,max(c.g,c.b));
    // Dither, because a dark gradient this wide shows bands.
    c=max(vec3(0.),c+(hash(gl_FragCoord.xy)-.5)*.008*smoothstep(0.,.01,m));
    gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
    }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = b.deck + b.capHeight + 4
  mesh.renderOrder = 2
  mesh.visible = false

  function footprint(s: Source) {
    let known = footprints.get(s)
    if (!known) {
      known = {
        cols: falloff(s.x, s.w, width, COLS),
        // The first row of the texture is the front edge.
        rows: falloff(-s.z, s.h, depth, ROWS),
        // Neighboring keys at full level add up to 1.
        gain: (s.w * s.h) / ((s.w + SPREAD) * (s.h + SPREAD)),
      }
      footprints.set(s, known)
    }
    return known
  }

  return {
    mesh,
    data,
    clear() {
      sum.fill(0)
    },
    // The source object is the cache key, so pass the same one every frame.
    add(source: Source, red: number, green: number, blue: number, level: number) {
      if (level < 0.004) return
      const { cols, rows, gain } = footprint(source)
      for (let r = 0; r < ROWS; r++) {
        const row = rows[r] * gain * level
        if (row < 0.0005) continue
        for (let c = 0; c < COLS; c++) {
          const v = row * cols[c],
            i = (r * COLS + c) * 3
          sum[i] += red * v
          sum[i + 1] += green * v
          sum[i + 2] += blue * v
        }
      }
    },
    commit() {
      for (let i = 0; i < COLS * ROWS; i++)
        for (let j = 0; j < 3; j++) data[i * 4 + j] = Math.min(255, sum[i * 3 + j] * 255)
      map.needsUpdate = true
    },
  }
}
