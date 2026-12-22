import type {
  BoxGeometry,
  BufferGeometry,
  Color,
  Group,
  IUniform,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Texture,
} from 'three'

export type Point = [x: number, y: number]
export type Timer = ReturnType<typeof setTimeout>
export type Toast = (text: string, ms?: number) => void

export type SwitchType = 'Mechanical' | 'Magnetic' | 'Optical' | 'Capacitive'
export type Form =
  | 'mini'
  | 'hh'
  | 'small'
  | 'compact'
  | 'spaced'
  | 'rog'
  | 'eighty'
  | 'tkl'
  | 'full'
  | 'wide'
  | 'mac'

// A sound bank as shown in the switch menu.
export type Bank = [name: string, feel: string, color: string, source: string, link: string]

interface BoardBase {
  id: string
  brand: string
  name: string
  color: string
  size: string
  tech: SwitchType
  // Model units, which match millimetres on boards with standard switch spacing.
  width: number
  depth: number
  angle: number
  travel: number
  capHeight: number
  deck: number
  banks: string[]
  accent: string
  link: string
  units?: number
  rows?: number
  widthMM?: number
  depthMM?: number
  radius?: number
  offset?: number
  lights?: number
  shell?: string
  base?: string
  plate?: string
  knob?: string
  profile?: 'low' | 'high' | 'round'
  low?: boolean
  round?: boolean
}

// The first three boards have hand-written layouts and materials.
export interface OriginalBoard extends BoardBase {
  form?: undefined
}

// The rest are generated from a form factor and a palette.
export interface Model extends BoardBase {
  form: Form
  units: number
  rows: number
  offset: number
  shell: string
  alpha: string
  mod: string
  ink: string
  altInk: string
}

export type Board = OriginalBoard | Model

// A key code, optionally with its width and height in key units.
export type RowItem = string | [code: string, w?: number, h?: number]
export type AddRow = (x: number, z: number, items: RowItem[]) => void

export interface KeyDef {
  x: number
  z: number
  w: number
  h: number
  code: string
  label: string
  shift: string
  letter: boolean
  color: string
  row: number
  ink?: string
  brand?: string
  corner?: number
}

// Type aliases, because interfaces are not assignable to the index signature in ShaderMaterial.
export type PaintUniforms = {
  base: IUniform<Color>
  lit: IUniform<Color>
  metal: IUniform<number>
  mark: IUniform<number>
  label: IUniform<Texture | null>
  glow: IUniform<number>
  hovering: IUniform<number>
  pressure: IUniform<number>
}
export type HaloUniforms = {
  clr: IUniform<Color>
  amount: IUniform<number>
}
export interface PaintMaterial extends ShaderMaterial {
  uniforms: PaintUniforms
}
export interface HaloMaterial extends ShaderMaterial {
  uniforms: HaloUniforms
}

// A key after build() has added its meshes and animation state.
export interface Key extends KeyDef {
  node: Group
  body: Mesh<BufferGeometry, PaintMaterial>
  halo: Mesh<PlaneGeometry, HaloMaterial>
  pick: Mesh<BoxGeometry, MeshBasicMaterial>
  wheel?: Group
  art: HTMLCanvasElement
  mat: PaintMaterial
  rest: number
  motion: number
  speed: number
  aim: number
  flash: number
  hit: number
}

// A decorative part on the deck.
export interface Trim {
  x: number
  z: number
  w: number
  h: number
  r: number
  label: string
  color: string
  lift: number
  ink: string
  art?: HTMLCanvasElement
}

export type Layout<K extends KeyDef = KeyDef> = Board & {
  idx: number
  list: K[]
  W: number
  D: number
  pieces?: Trim[]
}

export interface BuiltBoard {
  root: Group
  board: Group
  b: Layout<Key>
}

// What the interface needs to know about the selected keyboard.
export type Spec = Omit<Layout, 'list'> & { keyCount: number }
