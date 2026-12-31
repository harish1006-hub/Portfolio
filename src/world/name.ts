import * as THREE from 'three'
import { clamp01, COPPER, damp, edges, PHOSPHOR, smooth, std, U, word, type Zone } from './kit'

/** The name as gold hardware: each letter rises out of the board still glowing from the solder. */
export function buildName(intro: { t: number }, portrait: boolean): Zone & { bounds: { w: number; d: number }; hit: THREE.Mesh[] } {
  const group = new THREE.Group()
  const size = 7.4
  const rows = portrait ? ['HARISH', 'M'] : ['HARISH M']
  const all: { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; x: number; z: number; lift: number }[] = []
  let width = 0
  rows.forEach((text, row) => {
    const base = std('#F6B343', 0.24, 1, { envMapIntensity: 2.1 })
    const w = word(text, size, 1.5, base)
    // Lie flat, face up, tops of the letters pointing away from the camera.
    w.group.rotation.x = -Math.PI / 2
    const z = size * 0.35 + (row - (rows.length - 1) / 2) * size * 0.92
    w.group.position.set(rows.length > 1 ? (row ? (w.width - width) / 2 : 0) : 0, 0, z)
    if (!row) width = w.width
    w.letters.forEach((m) => {
      const mat = base.clone()
      m.material = mat
      const outline = edges(m.geometry, PHOSPHOR, 1.2, 0.9, 40)
      outline.position.z = -1.46
      outline.scale.set(1.045, 1.045, 1)
      outline.position.y = -size * 0.016
      m.add(outline)
      all.push({ mesh: m, mat, x: w.group.position.x + m.position.x, z: z - size * 0.35, lift: 0 })
    })
    group.add(w.group)
  })

  const heat = new THREE.Color()
  return {
    group,
    z: 0,
    reach: 60,
    bounds: { w: width + 3, d: rows.length * size * 0.9 + 3 },
    hit: all.map((l) => l.mesh),
    update(dt, time) {
      all.forEach((l, i) => {
        const t = clamp01((intro.t - 0.25 - i * 0.07) / 0.45)
        const rise = 1 - Math.pow(1 - t, 4)
        const d = Math.hypot(l.x - U.uProbe.value.x, l.z - U.uProbe.value.y)
        const shock = U.uShock.value
        const ring = Math.exp(-Math.pow(Math.hypot(l.x - shock.x, l.z - shock.y) - shock.z * 30, 2) * 0.06) * shock.w * Math.exp(-shock.z)
        l.lift = damp(l.lift, smooth(6.5, 0.5, d) * 1.6, 7, dt)
        l.mesh.position.z = -2.4 * (1 - rise) + l.lift + ring * 2.4 + Math.sin(time * 0.9 + i * 0.7) * 0.03
        l.mesh.scale.z = Math.max(0.02, rise)
        // Molten orange cooling to gold, then phosphor warmth under the cursor.
        const hot = Math.pow(1 - clamp01((intro.t - 0.3 - i * 0.07) / 0.8), 2) * (t > 0 ? 1 : 0)
        heat.copy(COPPER).multiplyScalar(hot * 2.2)
        heat.r += PHOSPHOR.r * l.lift * 0.12
        heat.g += PHOSPHOR.g * l.lift * 0.12
        heat.b += PHOSPHOR.b * l.lift * 0.12
        l.mat.emissive.copy(heat)
      })
    },
  }
}
