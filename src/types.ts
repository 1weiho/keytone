import type { Spot } from './lighting.ts'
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
  Vector2,
} from 'three'

export type Point = [x: number, y: number]
export type Timer = ReturnType<typeof setTimeout>
export type Toast = (text: string, ms?: number) => void

export type SwitchType =
  | 'Mechanical'
  | 'Magnetic'
  | 'Optical'
  | 'Capacitive'
  | 'Inductive'
  | 'Scissor'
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
  | 'custom'

// A sound bank as shown in the switch menu.
export type Bank = [name: string, feel: string, color: string, source: string, link: string]

// Keycap shapes other than the sculpted and low-profile defaults: half-height tiles on exposed
// switches, flat tiles, thin scissor-style keys, cut corners, soft rounded squares, and islands
// that each sit in a cutout of their own.
export type CapShape = 'chip' | 'flat' | 'thin' | 'bevel' | 'soft' | 'island'

export interface LegendStyle {
  // Where legends sit on the cap. Front legends face the typist.
  place: 'top' | 'corner' | 'center' | 'front'
  // Defaults to capitalized words such as Shift.
  words?: 'upper' | 'lower' | 'icons'
  // Defaults to Inter at its normal width.
  font?: 'wide' | 'light'
  // Letter size relative to the default.
  size?: number
  // Symbols share a line with their digit instead of sitting above it.
  inline?: boolean
  arrows?: 'chevron' | 'solid' | 'line'
}

// What sets the build of a keyboard apart from the defaults.
export interface Look {
  legend: LegendStyle
  cap?: CapShape
  // Transparent caps with visible switches.
  clear?: boolean
  // Extra height between the deck and the caps, which exposes the switches.
  lift?: number
  // Switch stem and housing.
  stem?: string
  housing?: string
  // Brushed metal on top.
  brushed?: boolean
  // Height of a frame that surrounds every group of keys. Without one the keys float on the deck.
  rim?: number
  // Openings in that frame, in key units, instead of one around every group of keys: a list of
  // overlapping rectangles, or a separate cutout for each key.
  openings?: [left: number, back: number, right: number, front: number][] | 'keys'
  // Distance from the deck to the caps, for keys that hide their switches.
  stand?: number
  // The case fills the space down to the desk.
  wedge?: boolean
  // Position of the USB port along the back, as a share of the width from the center.
  port?: number
  // Dark legends are printed on opaque plastic, so only the light ones let light through.
  printed?: boolean
  // Knob diameter, and its height above the surface it stands on.
  dial?: [diameter: number, height: number]
  // Artwork on top of the knob, and marks that run down its side.
  face?: Art
  marks?: string
  // Side of the knob. Defaults to fine knurling.
  grip?: 'smooth' | 'ribs' | 'cross'
}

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
  // Case geometry shared by NuPhy boards, with side light bars and a knob.
  chassis?: 'air75'
  shell?: string
  base?: string
  plate?: string
  knob?: string
  // Colored inset on a scalloped knob.
  knobFace?: string
  profile?: 'low' | 'high' | 'round'
  low?: boolean
  round?: boolean
  look?: Look
}

// The first three boards and the Raycast Keyboard have hand-written layouts and materials.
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
  // The one corner that follows the case: back right, front right, front left or back left.
  bend?: 0 | 1 | 2 | 3
  legend?: LegendStyle
  // Printed on the front wall of the cap.
  front?: string | Art
  // A second word below the label.
  under?: string
  // Artwork that covers the top of the cap, in place of the label.
  draw?: Art
  // Tinted clear plastic on an otherwise opaque set.
  clear?: boolean
  // Shown instead of the label.
  icon?: string
  // Cap height where it differs from the rest of the board.
  height?: number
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
  shine: IUniform<number>
  sheer: IUniform<number>
  led: IUniform<number>
  // How much of the base color is light rather than paint.
  emit: IUniform<number>
  night: IUniform<number>
  // Legend on the front wall, and the size of that wall.
  front?: IUniform<Texture | null>
  wall?: IUniform<Vector2>
}
export type HaloUniforms = {
  clr: IUniform<Color>
  amount: IUniform<number>
  side: IUniform<number>
  night: IUniform<number>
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
  hit: number
  freed: number
  // Backlight state. Turn counts keystrokes, so effects can step through colors.
  press: number
  turn: number
  heat: number
  spill: number
}

export type Art = (c: CanvasRenderingContext2D, W: number, H: number) => void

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
  // Draws the artwork in place of the label.
  draw?: Art
  // Height above the deck.
  rise?: number
  // A decal is ink alone, straight on the deck.
  kind?: 'dial' | 'screen' | 'metal' | 'decal'
}

// One segment of a light bar or light zone. U runs along the bar from 0 to 1.
export interface Strip {
  x: number
  z: number
  w: number
  h: number
  r: number
  // Height above the deck, and thickness.
  rise: number
  lift: number
  u: number
  off: string
  // Lights only when an effect uses the bar as a meter.
  meter?: boolean
}
export interface Cell extends Strip {
  mat: PaintMaterial
}
// Colors sampled from the current effect, as RGB triplets multiplied by their level.
export interface Zone {
  points: Spot[]
  colors: Float32Array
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
  cells: Cell[]
  // Glow on the desk, clockwise from the right.
  aura?: Zone
  // Light in the case or its lettering, from left to right.
  wash?: Zone
}

// What the interface needs to know about the selected keyboard.
export type Spec = Omit<Layout, 'list'> & { keyCount: number }
