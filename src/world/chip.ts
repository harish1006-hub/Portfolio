import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sim } from '../sim'
import { additive, canvasTexture, cbox, COPPER, damp, edges, merge, mesh, PHOSPHOR, smooth, std, v, viewer, type Zone } from './kit'

const S = 14 // package edge
const PINS = 16 // LPC2129 ships in a 64-pin LQFP

const side = (i: number) => new THREE.Matrix4().makeRotationY((i * Math.PI) / 2)

function dieTexture() {
  const blocks: [string, number, number, number, number, string][] = [
    ['ARM7TDMI-S', 60, 60, 420, 330, '#00FF9D'],
    ['FLASH 256K', 500, 60, 464, 210, '#F59E0B'],
    ['SRAM 16K', 500, 290, 464, 100, '#F59E0B'],
    ['CAN 1', 60, 410, 210, 150, '#00FF9D'],
    ['CAN 2', 290, 410, 190, 150, '#00FF9D'],
    ['UART', 500, 410, 222, 150, '#7CE7FF'],
    ['SPI', 742, 410, 222, 150, '#7CE7FF'],
    ['I2C', 60, 580, 210, 150, '#7CE7FF'],
    ['ADC', 290, 580, 190, 150, '#F59E0B'],
    ['TIMERS', 500, 580, 222, 150, '#00FF9D'],
    ['GPIO', 742, 580, 222, 150, '#00FF9D'],
    ['VIC / INTERRUPTS', 60, 750, 904, 214, '#F59E0B'],
  ]
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#020605'
    c.fillRect(0, 0, 1024, 1024)
    for (const [name, x, y, w, h, color] of blocks) {
      c.save()
      c.beginPath()
      c.rect(x, y, w, h)
      c.clip()
      c.globalAlpha = 0.16
      c.fillStyle = color
      c.fillRect(x, y, w, h)
      c.globalAlpha = 0.5
      c.strokeStyle = color
      c.lineWidth = 1
      // Standard-cell rows, denser in the memories
      const step = name.includes('K') ? 7 : 12
      for (let k = y; k < y + h; k += step) {
        c.beginPath()
        for (let q = x; q < x + w; ) {
          const run = 8 + ((q * 31 + k * 17) % 60)
          c.moveTo(q, k)
          c.lineTo(q + run, k)
          q += run + 6
        }
        c.stroke()
      }
      c.restore()
      c.strokeStyle = color
      c.lineWidth = 4
      c.strokeRect(x, y, w, h)
      const px = Math.min(46, (w / name.length) * 1.45)
      c.font = `700 ${px}px "JetBrains Mono Variable", monospace`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const tw = c.measureText(name).width
      c.fillStyle = '#020605'
      c.fillRect(x + w / 2 - tw / 2 - 12, y + h / 2 - px * 0.7, tw + 24, px * 1.4)
      c.fillStyle = color
      c.fillText(name, x + w / 2, y + h / 2)
    }
  })
}

/** A 64-pin LQFP that comes apart in mid-air. Each layer carries one group of skills. */
export function buildChip(z: number): Zone & { explode: { v: number } } {
  const group = new THREE.Group()
  group.position.z = z
  const explode = { v: 0 }

  // Lid: laser-etched top half of the package
  const lid = new THREE.Group()
  const lidMat = std('#101418', 0.42, 0.1, { clearcoat: 0.3, clearcoatRoughness: 0.5 })
  const lidGeo = new RoundedBoxGeometry(S, 0.9, S, 4, 0.22)
  lid.add(mesh(lidGeo, lidMat, 0, 0.45))
  const etched = canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#C8D0D6'
    c.textAlign = 'center'
    c.font = '700 132px "Space Grotesk Variable", sans-serif'
    c.fillText('HARISH M', 512, 330)
    c.font = '600 74px "JetBrains Mono Variable", monospace'
    ;['C  ·  EMBEDDED C', 'C++  ·  LINUX', 'CHENNAI IN 2026'].forEach((t, i) => c.fillText(t.replaceAll('·', '/'), 512, 500 + i * 116))
    c.lineWidth = 8
    c.strokeStyle = '#C8D0D6'
    c.beginPath()
    c.arc(130, 890, 44, 0, 7)
    c.stroke()
  })
  const etch = mesh(new THREE.PlaneGeometry(S * 0.92, S * 0.92).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: etched, transparent: true, roughness: 0.8, depthWrite: false, emissive: '#ffffff', emissiveMap: etched, emissiveIntensity: 0.25 }), 0, 0.915, 0, false)
  lid.add(etch)

  // Die: the silicon itself on its paddle
  const die = new THREE.Group()
  die.add(mesh(new THREE.BoxGeometry(7.4, 0.16, 7.4), std('#D8DEE4', 0.25, 1), 0, 0.08))
  const dieTex = dieTexture()
  const dieMat = std('#26303A', 0.16, 0.75, { emissive: '#ffffff', emissiveMap: dieTex, emissiveIntensity: 1.1, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520, clearcoat: 1 })
  die.add(mesh(new THREE.BoxGeometry(6.4, 0.28, 6.4).toNonIndexed(), [dieMat, dieMat, dieMat, dieMat, dieMat, dieMat][0], 0, 0.3))

  // Leads and bond wires: how the chip reaches the outside world
  const leads = new THREE.Group()
  const lead = merge([
    cbox(0.36, 0.14, 2.6, 0, 0, S / 2 - 0.9),
    cbox(0.36, 0.14, 0.9, 0, 0, S / 2 + 0.75),
    cbox(0.36, 1.05, 0.14, 0, -0.48, S / 2 + 1.2),
    cbox(0.36, 0.14, 0.95, 0, -0.96, S / 2 + 1.6),
  ])
  const leadMat = std('#9DAAB4', 0.42, 0.85, { emissive: '#8FA0AA', emissiveIntensity: 0.1 })
  const leadMesh = new THREE.InstancedMesh(lead, leadMat, PINS * 4)
  const wires: THREE.BufferGeometry[] = []
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < PINS; i++) {
      const x = (i - (PINS - 1) / 2) * 0.8
      leadMesh.setMatrixAt(s * PINS + i, side(s).multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)))
      const curve = new THREE.QuadraticBezierCurve3(v(x * 0.46, 0.55, 3), v(x * 0.7, 2.1, 3.7), v(x, 0.1, S / 2 - 2))
      wires.push(new THREE.TubeGeometry(curve, 12, 0.045, 6).applyMatrix4(side(s)))
    }
  }
  leadMesh.castShadow = true
  const wireMat = std('#FFB73D', 0.2, 1, { emissive: '#F59E0B', emissiveIntensity: 0.3 })
  const bond = mesh(merge(wires), wireMat)
  leads.add(leadMesh, bond)
  leads.position.y = 1

  // Base: the moulded underside with its peripheral ring
  const base = new THREE.Group()
  const baseMat = std('#101418', 0.5, 0.1)
  const baseGeo = new RoundedBoxGeometry(S, 0.9, S, 4, 0.22)
  base.add(mesh(baseGeo, baseMat, 0, 0.5))
  const ringTex = canvasTexture(1024, 1024, (c) => {
    c.strokeStyle = '#F59E0B'
    c.fillStyle = '#F59E0B'
    c.font = '700 58px "JetBrains Mono Variable", monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    ;['GPIO', 'ADC', 'INTERRUPTS', 'TIMERS'].forEach((t, i) => {
      c.save()
      c.translate(512, 512)
      c.rotate((i * Math.PI) / 2)
      c.fillText(t, 0, 420)
      c.lineWidth = 5
      c.strokeRect(-400, 372, 800, 96)
      for (let k = -7; k <= 7; k++) {
        c.beginPath()
        c.moveTo(k * 50, 366)
        c.lineTo(k * 34, 300)
        c.stroke()
      }
      c.restore()
    })
  })
  const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false })
  base.add(mesh(new THREE.PlaneGeometry(S * 0.94, S * 0.94).rotateX(-Math.PI / 2), ringMat, 0, 0.965, 0, false))

  const layers = [lid, die, leads, base]
  const rest = [1.35, 0.95, 1, 0]
  const apart = [12.4, 8.6, 4.8, 1.2]
  const halo = [
    edges(lidGeo, PHOSPHOR, 1.8, 1.4, 30),
    edges(new THREE.BoxGeometry(6.4, 0.28, 6.4), PHOSPHOR, 2.2, 2),
    null,
    edges(baseGeo, COPPER, 1.8, 1.4, 30),
  ]
  halo.forEach((h, i) => {
    if (!h) return
    h.position.y = [0.45, 0.3, 0, 0.5][i]
    layers[i].add(h)
  })
  group.add(...layers)

  // Alignment beam through the middle, visible once the layers part
  const beam = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), additive(PHOSPHOR, 0.9, 2), 0, 0, 0, false)
  group.add(beam)

  const on = [1, 0, 0, 0]
  const axis = new THREE.Vector3()
  return {
    group,
    z,
    explode,
    update(dt, time) {
      const e = explode.v
      layers.forEach((l, i) => {
        const focus = e > 0.25 && sim.layer === i ? 1 : 0
        on[i] = damp(on[i], focus, 6, dt)
        l.position.y = rest[i] + (apart[i] - rest[i]) * e + Math.sin(time * 0.8 + i * 1.3) * 0.12 * e
        // The chosen layer slides out of the stack and tips up to face the viewer.
        const a = Math.atan2(viewer.x, viewer.z - z) - group.rotation.y
        l.position.x = Math.sin(a) * on[i] * 3 * e
        l.position.z = Math.cos(a) * on[i] * 3 * e
        l.quaternion.setFromAxisAngle(axis.set(Math.cos(a), 0, -Math.sin(a)), on[i] * e * 0.42)
        l.scale.setScalar(1 + on[i] * 0.05)
        const h = halo[i]
        if (h) h.visible = on[i] > 0.04
      })
      const dim = (i: number) => 1 - e * 0.72 * (1 - on[i])
      dieMat.emissiveIntensity = (0.5 + on[1] * 1.7) * dim(1) * (0.92 + 0.08 * Math.sin(time * 5))
      // Folded flat while the package is closed
      bond.scale.y = 0.05 + smooth(0.1, 0.8, e) * 0.95
      wireMat.emissiveIntensity = 0.25 + on[2] * 1.5
      leadMat.color.set('#9DAAB4').multiplyScalar(dim(2))
      leadMat.emissiveIntensity = 0.06 + on[2] * 0.16
      ringMat.opacity = 0.35 + on[3] * 0.65
      ringMat.color.setScalar(0.6 + on[3] * 1.6)
      ;(etch.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + on[0] * 0.6
      beam.scale.y = apart[0] * e + 0.01
      beam.position.y = (apart[0] * e) / 2
      group.rotation.y = e * (0.5 + Math.sin(time * 0.22) * 0.12)
    },
  }
}
