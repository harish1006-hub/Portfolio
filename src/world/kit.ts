import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { glyphs } from './glyphs'

export const PHOSPHOR = new THREE.Color('#00FF9D')
export const COPPER = new THREE.Color('#F59E0B')
export const TRIP = new THREE.Color('#FF4D4D')

/** Uniforms shared by every patched material, so one write animates the whole board. */
export const U = {
  uTime: { value: 0 },
  /** Distance travelled by the pulses on the main road. */
  uRoad: { value: 0 },
  /** Everything nearer than this z is assembled; parts beyond it are still in the air. */
  uFront: { value: 60 },
  /** Shockwave: origin x, origin z, age in seconds, strength. */
  uShock: { value: new THREE.Vector4(0, 0, 99, 0) },
  uShockColor: { value: new THREE.Color('#00FF9D') },
  /** Cursor position on the board. */
  uProbe: { value: new THREE.Vector2(0, 999) },
}

/** Where the camera is, for parts that turn to face it. */
export const viewer = new THREE.Vector3()
/** The one movable lamp. The number of lights must never change, or every shader recompiles mid-scroll. */
export const flash = new THREE.PointLight('#FF3030', 0, 40, 1.6)

const HEAD = /* glsl */ `
uniform float uTime; uniform float uRoad; uniform float uFront; uniform vec4 uShock; uniform vec3 uShockColor; uniform vec2 uProbe;
float shockRing(vec2 p, float sharp){ float k = distance(p, uShock.xy) - uShock.z * 30.0; return exp(-k * k * sharp) * uShock.w * exp(-uShock.z * 1.15); }
`

type Patch = { key: string; vertexHead?: string; vertex?: string; fragmentHead?: string; emissive?: string; color?: string }

/** Injects code into a standard material while keeping its lighting, fog and shadows. */
export function patch<T extends THREE.MeshStandardMaterial>(mat: T, p: Patch): T {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}${p.vertexHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vertex ?? ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}${p.fragmentHead ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${p.color ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${p.emissive ?? ''}`)
  }
  mat.customProgramCacheKey = () => p.key
  return mat
}

/** Instanced parts fall into place as the assembly front passes, and hop when a shockwave does. */
export const dropIn = (key: string): Patch => ({
  key,
  vertex: /* glsl */ `
    #ifdef USE_INSTANCING
      vec3 iw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float rnd = fract(sin(dot(iw.xz, vec2(12.9898, 78.233))) * 43758.5453);
      float seat = clamp((iw.z - uFront - rnd * 14.0) / 10.0, 0.0, 1.0);
      float eased = 1.0 - pow(1.0 - seat, 3.0);
      transformed *= step(0.001, seat);
      transformed.y += (1.0 - eased) * (9.0 + rnd * 12.0);
      transformed.y += shockRing(iw.xz, 0.09) * 2.2;
    #endif`,
})

export const std = (color: THREE.ColorRepresentation, roughness = 0.5, metalness = 0, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra })

/** Unlit colour pushed past 1 so the bloom pass picks it up. */
export const glow = (color: THREE.Color | string, k = 2, extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...extra })

export const additive = (color: THREE.Color | string, opacity: number, k = 1) =>
  glow(color, k, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })

/** Light shaft that fades out along its length. Set uOpacity to dim it. */
export const shaft = (color: THREE.Color | string, k: number) =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(k) }, uOpacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity; void main(){ gl_FragColor = vec4(uColor, uOpacity * pow(max(vUv.y, 0.0), 1.8)); }',
  })

export const mats = {
  gold: std('#E8A33D', 0.24, 1),
  steel: std('#C9D1DA', 0.28, 1),
  black: std('#14181D', 0.5, 0.1),
  rubber: std('#0B0D10', 0.85, 0),
  glass: std('#0F3B2E', 0.14, 0.1, { transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 }),
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = shadow
  m.receiveShadow = shadow
  return m
}

/** Box with a flat vertex colour, positioned, ready to merge. */
export function cbox(w: number, h: number, d: number, x: number, y: number, z: number, color = '#ffffff') {
  return tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
}
export function tint(geo: THREE.BufferGeometry, color: string) {
  const c = new THREE.Color(color)
  const n = geo.attributes.position.count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return geo
}
export const merge = (list: THREE.BufferGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!

/** Round bar between two points. */
export function limb(a: THREE.Vector3Like, b: THREE.Vector3Like, r: number, mat: THREE.Material, r2 = r) {
  const from = new THREE.Vector3().copy(a)
  const dir = new THREE.Vector3().copy(b).sub(from)
  const geo = r === r2 ? new THREE.CapsuleGeometry(r, dir.length(), 5, 14) : new THREE.CylinderGeometry(r2, r, dir.length(), 16)
  const m = mesh(geo, mat)
  m.position.copy(from).addScaledVector(dir, 0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return m
}
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function tube(points: THREE.Vector3[], r: number, mat: THREE.Material, segments = 48) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, r, 8), mat)
}

/** Glowing outline of a shape's hard edges, in screen-space pixels. */
export function edges(geo: THREE.BufferGeometry, color: THREE.Color | string, width = 1.6, k = 1.6, angle = 24) {
  const g = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, angle))
  const m = new LineMaterial({ linewidth: width, color: 0xffffff, fog: true })
  m.color.copy(new THREE.Color(color)).multiplyScalar(k)
  return new LineSegments2(g, m)
}

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Silkscreen lettering printed flat on the board. */
export function silkscreen(lines: string[], width: number, x: number, z: number, color = '#DDE6E2', opacity = 0.75) {
  const H = 90 * lines.length + 20
  const map = canvasTexture(1024, H, (c) => {
    c.fillStyle = color
    c.textBaseline = 'middle'
    lines.forEach((t, i) => {
      c.font = `${i ? 500 : 700} ${i ? 46 : 74}px "JetBrains Mono Variable", monospace`
      c.fillText(t, 4, 55 + i * 86)
    })
  })
  const m = mesh(new THREE.PlaneGeometry(width, (width * H) / 1024).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }), x, 0.06, z, false)
  return m
}

function contours(d: string) {
  const paths: THREE.Path[] = []
  let p = new THREE.Path()
  for (const cmd of d.match(/[MLQC][^MLQCZ]*/g) ?? []) {
    const n = cmd.slice(1).trim().split(/\s+/).map(Number)
    if (cmd[0] === 'M') paths.push((p = new THREE.Path().moveTo(n[0], n[1]) as THREE.Path))
    else if (cmd[0] === 'L') {
      if (Math.hypot(n[0] - p.currentPoint.x, n[1] - p.currentPoint.y) > 1e-5) p.lineTo(n[0], n[1])
    } else if (cmd[0] === 'Q') p.quadraticCurveTo(n[0], n[1], n[2], n[3])
    else p.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5])
  }
  return paths.sort((a, b) => Math.abs(THREE.ShapeUtils.area(b.getPoints(6))) - Math.abs(THREE.ShapeUtils.area(a.getPoints(6))))
}

export function glyphShape(char: string) {
  const [outer, ...holes] = contours(glyphs[char].d)
  const shape = new THREE.Shape()
  shape.curves = outer.curves
  shape.currentPoint.copy(outer.currentPoint)
  shape.holes.push(...holes)
  return shape
}

/** Extruded lettering, one mesh per character, standing upright and centred on x. */
export function word(text: string, size: number, depth: number, mat: THREE.Material | THREE.Material[], tracking = -0.02) {
  const group = new THREE.Group()
  const letters: THREE.Mesh[] = []
  let x = 0
  for (const ch of text) {
    if (ch === ' ') {
      x += 0.24
      continue
    }
    const { w } = glyphs[ch]
    const geo = new THREE.ExtrudeGeometry(glyphShape(ch), { depth: depth / size, bevelThickness: 0.016, bevelSize: 0.011, bevelSegments: 3, curveSegments: 9 })
    geo.translate(-w / 2, 0, 0).scale(size, size, size)
    const m = mesh(geo, Array.isArray(mat) ? mat[0] : mat, (x + w / 2) * size)
    m.userData.char = ch
    letters.push(m)
    group.add(m)
    x += w + tracking
  }
  const width = x * size
  letters.forEach((l) => (l.position.x -= width / 2))
  return { group, letters, width }
}

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** One stretch of the journey: its objects, where it sits, and what it does each frame. */
export type Zone = { group: THREE.Group; z: number; reach?: number; update: (dt: number, time: number) => void }
