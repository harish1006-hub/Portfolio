import * as THREE from 'three'
import { cbox, dropIn, merge, patch, rng, tint } from './kit'

export type Rect = { x: number; z: number; w: number; d: number }
type Point = [number, number]
type Ribbon = { points: Point[]; width: number; kind: number }

const PITCH = 0.62
const HALF_X = 48
/** Half width of the main road, the bus every section of the site is built along. */
export const ROAD = 4.4

/** Flat copper with mitred 45° corners. Each vertex knows how far along its trace it is. */
function ribbonGeometry(ribbons: Ribbon[], random: () => number) {
  const pos: number[] = []
  const info: number[] = []
  const index: number[] = []
  for (const r of ribbons) {
    const pts = r.points
    let total = 0
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    const seed = random()
    let along = 0
    const base = pos.length / 3
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      const inDir = i ? norm(p[0] - a[0], p[1] - a[1]) : norm(b[0] - p[0], b[1] - p[1])
      const outDir = i < pts.length - 1 ? norm(b[0] - p[0], b[1] - p[1]) : inDir
      if (i) along += Math.hypot(p[0] - a[0], p[1] - a[1])
      const t = norm(inDir[0] + outDir[0], inDir[1] + outDir[1])
      const miter = r.width / 2 / Math.max(0.5, t[0] * inDir[0] + t[1] * inDir[1])
      const y = 0.03 + r.kind * 0.004
      pos.push(p[0] - t[1] * miter, y, p[1] + t[0] * miter, p[0] + t[1] * miter, y, p[1] - t[0] * miter)
      info.push(along, total, seed, r.kind, along, total, seed, r.kind)
      if (i) {
        const k = base + (i - 1) * 2
        index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4))
  g.setIndex(index)
  return g
}
const norm = (x: number, z: number): Point => {
  const l = Math.hypot(x, z) || 1
  return [x / l, z / l]
}

/** kind 0: under solder mask, 1: bare copper, 2: road, 3: silkscreen */
const traceMaterial = patch(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.36, metalness: 0.75, side: THREE.DoubleSide }), {
  key: 'traces',
  vertexHead: 'attribute vec4 aInfo; varying vec4 vInfo; varying vec3 vW;',
  vertex: 'vInfo = aInfo; vW = (modelMatrix * vec4(position, 1.0)).xyz;',
  fragmentHead: 'varying vec4 vInfo; varying vec3 vW;',
  color: /* glsl */ `
    if (vW.z < uFront + vInfo.z * 10.0) discard;
    vec3 mask = vec3(0.022, 0.12, 0.085), bare = vec3(0.86, 0.47, 0.13), road = vec3(0.3, 0.19, 0.07), silk = vec3(0.62, 0.68, 0.66);
    diffuseColor.rgb = vInfo.w < 0.5 ? mask : vInfo.w < 1.5 ? bare : vInfo.w < 2.5 ? road : silk * 0.5;`,
  emissive: /* glsl */ `
    if (vInfo.w < 2.6) {
      bool isRoad = vInfo.w > 1.5;
      float span = isRoad ? 46.0 : max(vInfo.y + 16.0, 34.0);
      float travel = isRoad ? uRoad * (0.8 + vInfo.z * 0.5) + vInfo.z * 211.0 : uTime * (7.0 + vInfo.z * 13.0) + vInfo.z * 97.0;
      float behind = mod(travel - vInfo.x, span);
      float pulse = exp(-behind * (isRoad ? 0.34 : 0.6));
      vec3 hue = (vInfo.w > 0.5 && vInfo.w < 1.5) || (isRoad && vInfo.z > 0.55) ? vec3(1.0, 0.5, 0.06) : vec3(0.0, 1.0, 0.56);
      totalEmissiveRadiance += hue * pulse * (isRoad ? 2.6 : 2.0);
      totalEmissiveRadiance += hue * 0.055;
      float edge = vW.z - uFront - vInfo.z * 10.0;
      totalEmissiveRadiance += hue * exp(-edge * 0.8) * 3.0;
      vec2 q = vW.xz - uProbe;
      totalEmissiveRadiance += hue * exp(-dot(q, q) * 0.035) * 0.9;
      totalEmissiveRadiance += uShockColor * shockRing(vW.xz, 0.12) * 5.0;
    }`,
})

const floorMaterial = patch(new THREE.MeshStandardMaterial({ color: '#081512', roughness: 0.58, metalness: 0.2, envMapIntensity: 0.9 }), {
  key: 'floor',
  vertexHead: 'varying vec3 vW;',
  vertex: 'vW = (modelMatrix * vec4(position, 1.0)).xyz;',
  fragmentHead: 'varying vec3 vW;',
  // Glass-fibre weave showing faintly through the mask
  color: 'vec2 weave = sin(vW.xz * 21.0); diffuseColor.rgb *= 0.92 + 0.08 * weave.x * weave.y;',
  emissive: /* glsl */ `
    totalEmissiveRadiance += uShockColor * shockRing(vW.xz, 0.05) * 0.16;
    float edge = vW.z - uFront;
    totalEmissiveRadiance += vec3(0.0, 0.5, 0.3) * exp(-abs(edge) * 0.7) * 0.35;
    vec2 q = vW.xz - uProbe;
    totalEmissiveRadiance += vec3(0.0, 0.16, 0.1) * exp(-dot(q, q) * 0.02) * 0.5;`,
})

const plastic = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), dropIn('plastic'))
const metal = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 1 }), dropIn('metal'))
const lamp = patch(new THREE.MeshStandardMaterial({ color: '#04110c', roughness: 0.3 }), {
  ...dropIn('lamp'),
  vertexHead: 'varying float vRnd;',
  vertex: `${dropIn('').vertex}\n#ifdef USE_INSTANCING\nvRnd = rnd;\n#endif`,
  fragmentHead: 'varying float vRnd;',
  emissive: 'totalEmissiveRadiance += (vRnd > 0.62 ? vec3(1.0, 0.42, 0.04) : vec3(0.0, 1.0, 0.5)) * (0.35 + 2.6 * step(0.45, fract(uTime * (0.25 + vRnd * 0.5) + vRnd * 7.0)));',
})

const legs = (n: number, span: number, y: number, edge: number) =>
  Array.from({ length: n }, (_, i) => {
    const x = (i - (n - 1) / 2) * (span / n)
    return [1, -1].flatMap((s) => [cbox(0.16, 0.08, 0.36, x, y, s * (edge + 0.12), '#D5DBE2'), cbox(0.16, y, 0.08, x, y / 2, s * (edge + 0.28), '#D5DBE2'), cbox(0.18, 0.06, 0.3, x, 0.05, s * (edge + 0.4), '#D5DBE2')])
  }).flat()

/** Small parts scattered over the board. `w` and `d` are the footprint. */
const parts: { w: number; d: number; weight: number; plastic?: THREE.BufferGeometry; metal?: THREE.BufferGeometry; lamp?: THREE.BufferGeometry }[] = [
  { w: 1.9, d: 1, weight: 9, plastic: cbox(0.9, 0.34, 0.62, 0, 0.21, 0, '#15181C'), metal: merge([cbox(0.28, 0.36, 0.64, -0.56, 0.21, 0, '#DDE3E8'), cbox(0.28, 0.36, 0.64, 0.56, 0.21, 0, '#DDE3E8')]) },
  { w: 1.9, d: 1.1, weight: 9, plastic: cbox(0.9, 0.6, 0.76, 0, 0.33, 0, '#8F6B43'), metal: merge([cbox(0.28, 0.62, 0.78, -0.56, 0.33, 0, '#DDE3E8'), cbox(0.28, 0.62, 0.78, 0.56, 0.33, 0, '#DDE3E8')]) },
  {
    w: 2.4, d: 2.4, weight: 4,
    plastic: merge([cbox(1.9, 0.3, 1.9, 0, 0.18, 0, '#101316'), tint(new THREE.CylinderGeometry(0.8, 0.8, 0.03, 28, 1, false, 0, 2).translate(0, 1.96, 0), '#101316')]),
    metal: tint(new THREE.CylinderGeometry(0.86, 0.88, 1.62, 20).translate(0, 1.13, 0), '#C6CED7'),
  },
  { w: 3.6, d: 3, weight: 4, plastic: merge([cbox(3, 0.72, 1.7, 0, 0.48, 0, '#121519'), tint(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 12).translate(-1.2, 0.85, 0.55), '#3A4149')]), metal: merge(legs(8, 3, 0.4, 0.85)) },
  {
    w: 4.6, d: 4.6, weight: 2,
    plastic: merge([cbox(3.2, 0.55, 3.2, 0, 0.42, 0, '#111418'), tint(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14).translate(-1.25, 0.71, 1.25), '#3A4149')]),
    metal: merge([...legs(10, 3, 0.3, 1.6), ...legs(10, 3, 0.3, 1.6).map((g) => g.rotateY(Math.PI / 2))]),
  },
  { w: 2.6, d: 1.4, weight: 3, metal: tint(new THREE.CapsuleGeometry(0.42, 1.1, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.4, 0), '#D9DFE5') },
  { w: 2.6, d: 2.6, weight: 2, plastic: cbox(2, 0.3, 2, 0, 0.18, 0, '#16191E'), metal: tint(new THREE.TorusGeometry(0.68, 0.3, 10, 22).rotateX(Math.PI / 2).translate(0, 0.62, 0), '#D98A35') },
  { w: 1.3, d: 0.9, weight: 5, metal: merge([cbox(0.2, 0.2, 0.5, -0.42, 0.13, 0, '#E8A33D'), cbox(0.2, 0.2, 0.5, 0.42, 0.13, 0, '#E8A33D')]), lamp: new THREE.BoxGeometry(0.62, 0.34, 0.5).translate(0, 0.2, 0) },
  {
    w: 6, d: 2, weight: 2,
    plastic: cbox(5.4, 0.7, 1.4, 0, 0.38, 0, '#0E1114'),
    metal: merge(Array.from({ length: 16 }, (_, i) => cbox(0.17, 1.5, 0.17, ((i % 8) - 3.5) * 0.66, 1.05, i < 8 ? 0.33 : -0.33, '#E8A33D'))),
  },
]
const weightSum = parts.reduce((s, p) => s + p.weight, 0)

/** Routes one stretch of board: places parts, then runs 45° traces through whatever space is left. */
function route(zTop: number, zBottom: number, keep: Rect[], density: number, random: () => number, placed: THREE.Matrix4[][], vias: THREE.Vector3[], ribbons: Ribbon[]) {
  const cols = Math.floor((HALF_X * 2) / PITCH)
  const rows = Math.floor((zTop - zBottom) / PITCH)
  const used = new Uint8Array(cols * rows)
  const px = (c: number) => -HALF_X + (c + 0.5) * PITCH
  const pz = (r: number) => zTop - (r + 0.5) * PITCH
  const block = (x: number, z: number, w: number, d: number, test = false) => {
    const c0 = Math.floor((x - w / 2 + HALF_X) / PITCH)
    const c1 = Math.floor((x + w / 2 + HALF_X) / PITCH)
    const r0 = Math.floor((zTop - z - d / 2) / PITCH)
    const r1 = Math.floor((zTop - z + d / 2) / PITCH)
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const inside = c >= 0 && r >= 0 && c < cols && r < rows
        if (test && (!inside || used[r * cols + c])) return false
        if (!test && inside) used[r * cols + c] = 1
      }
    }
    return true
  }
  block(0, (zTop + zBottom) / 2, ROAD * 2, zTop - zBottom)
  keep.forEach((k) => block(k.x, k.z, k.w, k.d))

  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < density; i++) {
    let pick = random() * weightSum
    const type = parts.findIndex((p) => (pick -= p.weight) < 0)
    const p = parts[type]
    const turned = random() < 0.5
    const [w, d] = turned ? [p.d, p.w] : [p.w, p.d]
    // Neat rows of two or three, the way a real layout groups passives.
    const copies = p.w < 2 ? 1 + Math.floor(random() * 4) : 1
    const x0 = (random() * 2 - 1) * (HALF_X - 4)
    const z0 = zBottom + 2 + random() * (zTop - zBottom - 4)
    for (let n = 0; n < copies; n++) {
      const x = x0 + (turned ? n * (w + 0.5) : 0)
      const z = z0 + (turned ? 0 : n * (d + 0.5))
      if (!block(x, z, w + 0.7, d + 0.7, true)) break
      block(x, z, w + 0.3, d + 0.3)
      placed[type].push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(up, turned ? Math.PI / 2 : 0), new THREE.Vector3(1, 1, 1)))
      if (p.w > 2.2) {
        const [a, b] = [w / 2, d / 2]
        ribbons.push({ points: [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b], [x - a, z - b]], width: 0.07, kind: 3 })
      }
    }
  }

  const dirs: Point[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
  for (let i = 0; i < density * 3; i++) {
    const size = [1, 1, 2, 3, 4, 6][Math.floor(random() * 6)]
    const base = Math.floor(random() * 4) * 2
    const side = dirs[(base + 2) % 8]
    let c = Math.floor(random() * cols)
    let r = Math.floor(random() * rows)
    const free = (cc: number, rr: number) => {
      for (let k = 0; k < size; k++) {
        const x = cc + side[0] * k
        const y = rr + side[1] * k
        if (x < 0 || y < 0 || x >= cols || y >= rows || used[y * cols + x]) return false
      }
      return true
    }
    if (!free(c, r)) continue
    const cells: Point[] = [[c, r]]
    const bends: Point[] = [[c, r]]
    let heading = base
    const length = 10 + random() * 70
    for (let s = 0; s < length; s++) {
      if (random() < 0.09) heading = heading === base ? (base + (random() < 0.5 ? 1 : 7)) % 8 : base
      let ok = false
      for (const h of [heading, base, (base + 1) % 8, (base + 7) % 8]) {
        const [dc, dr] = dirs[h]
        // A diagonal step also needs both cells it squeezes between.
        if (!free(c + dc, r + dr) || (dc && dr && (!free(c + dc, r) || !free(c, r + dr)))) continue
        if (h !== heading || (cells.length > 1 && (c - cells.at(-2)![0] !== dc || r - cells.at(-2)![1] !== dr))) bends.push([c, r])
        heading = h
        c += dc
        r += dr
        cells.push([c, r])
        ok = true
        break
      }
      if (!ok) break
    }
    if (cells.length < 6) continue
    bends.push([c, r])
    const bare = random() < 0.16 ? 1 : 0
    for (let k = 0; k < size; k++) {
      for (const [cc, rr] of cells) used[(rr + side[1] * k) * cols + cc + side[0] * k] = 1
      const points = bends.map(([cc, rr]): Point => [px(cc + side[0] * k), pz(rr + side[1] * k)]).filter((p, n, all) => !n || p[0] !== all[n - 1][0] || p[1] !== all[n - 1][1])
      ribbons.push({ points: random() < 0.5 ? points : points.reverse(), width: size > 3 ? 0.17 : 0.22, kind: bare })
      for (const e of [points[0], points.at(-1)!]) vias.push(new THREE.Vector3(e[0], 0, e[1]))
    }
  }
}

const pad = tint(new THREE.RingGeometry(0.12, 0.3, 10).rotateX(-Math.PI / 2).translate(0, 0.055, 0), '#E8A33D')
const STEP = 38

/** Built in sections so only the stretch in front of the camera is ever drawn. */
export function buildBoard(zStart: number, zEnd: number, keep: Rect[]) {
  const random = rng(2129)
  const group = new THREE.Group()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, zStart - zEnd + 260).rotateX(-Math.PI / 2), floorMaterial)
  floor.position.z = (zStart + zEnd) / 2
  floor.receiveShadow = true
  group.add(floor)

  const sections: { group: THREE.Group; top: number; bottom: number }[] = []
  for (let top = zStart; top > zEnd; top -= STEP) {
    const bottom = top - STEP
    const section = new THREE.Group()
    const placed: THREE.Matrix4[][] = parts.map(() => [])
    const vias: THREE.Vector3[] = []
    const ribbons: Ribbon[] = []
    route(top, bottom, keep.filter((k) => k.z - k.d / 2 < top && k.z + k.d / 2 > bottom), 85, random, placed, vias, ribbons)
    const traces = new THREE.Mesh(ribbonGeometry(ribbons, random), traceMaterial)
    traces.receiveShadow = true
    traces.frustumCulled = false
    section.add(traces)

    const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((mx, i) => m.setMatrixAt(i, mx))
      m.frustumCulled = false
      section.add(m)
    }
    parts.forEach((p, i) => {
      if (!placed[i].length) return
      if (p.plastic) instanced(p.plastic, plastic, placed[i])
      if (p.metal) instanced(p.metal, metal, placed[i])
      if (p.lamp) instanced(p.lamp, lamp, placed[i])
    })
    instanced(pad, metal, vias.map((p) => new THREE.Matrix4().setPosition(p)))
    sections.push({ group: section, top, bottom })
    group.add(section)
  }

  // The road: fourteen data lines between two solid copper shoulders, unbroken end to end.
  const road: Ribbon[] = []
  for (let i = 0; i < 14; i++) road.push({ points: [[(i - 6.5) * 0.52, zStart + 40], [(i - 6.5) * 0.52, zEnd - 40]], width: 0.15, kind: 2 })
  for (const s of [-1, 1]) road.push({ points: [[s * 4.05, zStart + 40], [s * 4.05, zEnd - 40]], width: 0.42, kind: 2 })
  const lanes = new THREE.Mesh(ribbonGeometry(road, random), traceMaterial)
  lanes.receiveShadow = true
  lanes.frustumCulled = false
  group.add(lanes)

  /** Shows the sections between just behind the camera and where the fog closes in. */
  const cull = (z: number, far: number) => sections.forEach((q) => (q.group.visible = q.bottom < z + 6 && q.top > z - far))
  return { group, sections, cull }
}
