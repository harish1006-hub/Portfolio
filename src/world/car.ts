import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canNodes, lcdLines, type NodeKey } from '../lib/can'
import { FONT } from '../lib/lcdFont'
import { sim } from '../sim'
import { additive, clamp01, COPPER, damp, edges, glow, mats, mesh, PHOSPHOR, shaft, silkscreen, std, TRIP, tube, v, type Zone } from './kit'

/** Real 16x2 character module: every dot is drawn, and it only changes when a CAN frame arrives. */
export function buildLcd() {
  const group = new THREE.Group()
  group.add(mesh(new RoundedBoxGeometry(8.6, 3.9, 0.3, 3, 0.1), std('#0B4A33', 0.4, 0.1, { clearcoat: 0.5 })))
  group.add(mesh(new RoundedBoxGeometry(7.7, 2.7, 0.5, 3, 0.12), std('#0A0C0F', 0.45, 0.4), 0, 0, 0.2))
  for (const [x, y] of [[-4, 1.65], [4, 1.65], [-4, -1.65], [4, -1.65]]) group.add(mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 18), mats.gold, x, y, 0.17))
  for (let i = 0; i < 16; i++) group.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 10).rotateX(Math.PI / 2), mats.gold, -3.2 + i * 0.36, 1.65, 0.1, false))
  const canvas = document.createElement('canvas')
  canvas.width = 1010
  canvas.height = 250
  const ctx = canvas.getContext('2d')!
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const screen = mesh(new THREE.PlaneGeometry(6.9, 1.72), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.15) }), 0, 0, 0.47, false)
  group.add(screen)
  let shown = ''
  const draw = (lines: [string, string]) => {
    const key = lines.join('|')
    if (key === shown) return
    shown = key
    const g = ctx.createRadialGradient(505, 125, 30, 505, 125, 560)
    g.addColorStop(0, '#B9F03E')
    g.addColorStop(1, '#6FAE1C')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1010, 250)
    lines.forEach((line, row) => {
      for (let col = 0; col < 16; col++) {
        const glyph = FONT[line[col]] ?? FONT[' ']
        for (let x = 0; x < 5; x++) {
          for (let y = 0; y < 8; y++) {
            ctx.fillStyle = (glyph[x] >> y) & 1 ? '#10210A' : 'rgba(30,60,10,0.09)'
            ctx.fillRect(28 + col * 60 + x * 10, 32 + row * 100 + y * 11, 9, 10)
          }
        }
      }
    })
    map.needsUpdate = true
  }
  return { group, draw }
}

/** An X-ray car on the data bus. Sensors, wiring and the LCD node are all visible inside the shell. */
export function buildCar(z: number): Zone {
  const group = new THREE.Group()
  group.position.z = z
  const car = new THREE.Group()
  group.add(car)

  // Side profile, nose at -x in shape space, extruded across the width.
  const body = new THREE.Shape()
  body.moveTo(-7.1, 1.1)
  body.bezierCurveTo(-7.3, 1.9, -7.1, 2.5, -6.3, 2.75)
  body.lineTo(-3.1, 3.25)
  body.lineTo(5.6, 3.35)
  body.bezierCurveTo(6.6, 3.3, 7, 2.9, 7, 2.1)
  body.lineTo(6.9, 1.1)
  body.lineTo(6.2, 0.95)
  body.absarc(4.4, 1.15, 1.75, -0.1, Math.PI + 0.1, false)
  body.lineTo(-2.6, 0.95)
  body.absarc(-4.4, 1.15, 1.75, -0.1, Math.PI + 0.1, false)
  body.closePath()
  const width = 5.6
  const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: width - 0.7, bevelThickness: 0.35, bevelSize: 0.28, bevelSegments: 4, curveSegments: 14 })
  bodyGeo.translate(0, 0, -(width - 0.7) / 2).rotateY(-Math.PI / 2)
  car.add(mesh(bodyGeo, mats.glass, 0, 0, 0, false), edges(bodyGeo, PHOSPHOR, 2.4, 1.25, 30))

  const cabin = new THREE.Shape()
  cabin.moveTo(-3.2, 3.25)
  cabin.bezierCurveTo(-1.8, 4.3, -1.2, 5.05, 0.2, 5.15)
  cabin.lineTo(2.9, 5.1)
  cabin.bezierCurveTo(4.1, 4.95, 4.9, 4.1, 5.5, 3.35)
  cabin.closePath()
  const cabinGeo = new THREE.ExtrudeGeometry(cabin, { depth: width - 1.6, bevelThickness: 0.42, bevelSize: 0.05, bevelSegments: 3, curveSegments: 14 })
  cabinGeo.translate(0, 0, -(width - 1.6) / 2).rotateY(-Math.PI / 2)
  car.add(mesh(cabinGeo, mats.glass, 0, 0, 0, false), edges(cabinGeo, PHOSPHOR, 2.4, 1.25, 30))

  // rotateY(-90°) sends shape x to world z, so the nose points down the road at -z.
  const wheels: THREE.Group[] = []
  for (const [x, wz] of [[-2.55, -4.4], [2.55, -4.4], [-2.55, 4.4], [2.55, 4.4]]) {
    const wheel = new THREE.Group()
    wheel.add(mesh(new THREE.TorusGeometry(1.02, 0.38, 16, 40).rotateY(Math.PI / 2), mats.rubber))
    wheel.add(mesh(new THREE.TorusGeometry(0.78, 0.05, 8, 40).rotateY(Math.PI / 2), glow(PHOSPHOR, 1.6), Math.sign(x) * 0.24, 0, 0, false))
    for (let i = 0; i < 5; i++) {
      const spoke = mesh(new THREE.BoxGeometry(0.16, 0.74, 0.2).translate(0, 0.38, 0), mats.steel)
      spoke.rotation.x = (i / 5) * Math.PI * 2
      wheel.add(spoke)
    }
    wheel.position.set(x, 1.4, wz)
    wheels.push(wheel)
    car.add(wheel)
  }

  // Four sensor nodes on a twisted pair
  const engineMat = std('#1B2127', 0.4, 0.7, { emissive: '#00FF9D' })
  const engine = mesh(new RoundedBoxGeometry(2.6, 1.3, 2, 3, 0.15), engineMat, 0, 2, -4.6)
  for (let i = 0; i < 5; i++) engine.add(mesh(new THREE.BoxGeometry(2.2, 0.35, 0.14), mats.steel, 0, 0.75, -0.7 + i * 0.35))
  const tank = mesh(new RoundedBoxGeometry(3.4, 1.3, 2, 3, 0.2), std('#8FA3AD', 0.1, 0, { transparent: true, opacity: 0.22, depthWrite: false }), 0, 1.85, 4.7, false)
  const fuelMat = glow(COPPER, 1.25)
  const fuel = mesh(new THREE.BoxGeometry(3.15, 1.1, 1.75).translate(0, 0.55, 0), fuelMat, 0, 1.3, 4.7, false)
  const sonar = new THREE.Group()
  for (const s of [-1, 1]) sonar.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 24).rotateX(Math.PI / 2), mats.steel, s * 0.5, 0, 0))
  sonar.add(mesh(new THREE.BoxGeometry(2, 0.9, 0.12), std('#0B4A33', 0.5), 0, 0, 0.2))
  sonar.position.set(0, 1.9, -7.35)
  const eye = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 20), glow('#FFE7A8', 1.6), 0, 3.42, -2.7, false)
  car.add(engine, tank, fuel, sonar, eye)

  const nodeAt: Record<NodeKey, THREE.Vector3> = { temp: v(1.15, 2.9, -4.2), fuel: v(1.15, 2.75, 4), dist: v(1.15, 2.1, -6.6), light: v(1.15, 3.35, -2.5) }
  const lights: Partial<Record<NodeKey, THREE.MeshBasicMaterial>> = {}
  const TRUNK = 1.55
  for (const n of canNodes) {
    const p = nodeAt[n.key]
    const box = mesh(new RoundedBoxGeometry(0.8, 0.34, 0.8, 2, 0.06), mats.black, p.x, p.y, p.z)
    const m = glow(COPPER, 1)
    lights[n.key] = m
    box.add(mesh(new THREE.SphereGeometry(0.12, 12, 10), m, 0, 0.2, 0, false))
    car.add(box)
    car.add(tube([p.clone(), v(p.x + 0.35, p.y - 0.2, p.z), v(TRUNK, 1.25, p.z)], 0.045, mats.gold, 16))
  }
  // CAN_H and CAN_L wound round each other
  const twist = (phase: number) => Array.from({ length: 90 }, (_, i) => v(TRUNK + Math.cos(i * 0.9 + phase) * 0.09, 1.25 + Math.sin(i * 0.9 + phase) * 0.09, -7 + (i / 89) * 12.6))
  car.add(tube(twist(0), 0.05, glow(PHOSPHOR, 0.9), 260), tube(twist(Math.PI), 0.05, glow(COPPER, 0.9), 260))

  // Display node, held up behind the car so the car stays in clear view
  const lcd = buildLcd()
  lcd.group.position.set(-2.6, 8.7, -3.4)
  lcd.group.rotation.set(-0.06, 0.7, 0, 'YXZ')
  lcd.group.scale.setScalar(1.14)
  for (const s of [-1, 1]) {
    const post = mesh(new THREE.CylinderGeometry(0.1, 0.1, 7, 12), mats.gold, -2.6 + s * 2.9, 3.5, -3.6 - s * 2.45)
    group.add(post)
  }
  group.add(lcd.group)
  const cable = [v(TRUNK, 1.25, 1), v(3.7, 1.9, 0.4), v(4.1, 4.2, -1.4), v(2.8, 6, -3.2), v(0.4, 6.9, -4.6)]
  group.add(tube(cable, 0.07, glow(PHOSPHOR, 0.55), 40))
  const cableCurve = new THREE.CatmullRomCurve3(cable)

  const packet = mesh(new THREE.IcosahedronGeometry(0.26, 2), glow(PHOSPHOR, 6), 0, 0, 0, false)
  const trail = Array.from({ length: 7 }, (_, i) => mesh(new THREE.IcosahedronGeometry(0.2 - i * 0.022, 1), additive(PHOSPHOR, 0.7 - i * 0.09, 3), 0, 0, 0, false))
  group.add(packet, ...trail)
  const at = (key: NodeKey, t: number, out: THREE.Vector3) => {
    const p = nodeAt[key]
    if (t < 0.18) return out.copy(p).lerp(v(TRUNK, 1.25, p.z), t / 0.18)
    if (t < 0.55) return out.set(TRUNK, 1.25, p.z + (1 - p.z) * ((t - 0.18) / 0.37))
    return cableCurve.getPoint((t - 0.55) / 0.45, out)
  }

  // Obstacle, sonar pings and headlights
  const wall = new THREE.Group()
  const wallGeo = new RoundedBoxGeometry(7, 2.8, 0.7, 3, 0.12)
  wall.add(mesh(wallGeo, std('#1A1012', 0.5)), edges(wallGeo, TRIP, 2, 1.4))
  for (let i = -2; i <= 2; i++) wall.add(mesh(new THREE.BoxGeometry(0.5, 2.5, 0.05).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.25, 0, 0, 0)), glow(TRIP, 0.8), i * 1.35, 0, 0.37, false))
  wall.position.y = 1.5
  group.add(wall)
  const pings = Array.from({ length: 4 }, () => {
    const m = mesh(new THREE.TorusGeometry(1, 0.035, 6, 40, Math.PI * 0.7).rotateZ(Math.PI * 0.15).rotateX(-Math.PI / 2), additive('#7CE7FF', 0.8, 2), 0, 1.9, 0, false)
    group.add(m)
    return m
  })
  const beamMat = shaft('#FFF1C9', 1.5)
  const headMat = glow('#FFF1C9', 0.4)
  for (const s of [-1, 1]) {
    car.add(mesh(new RoundedBoxGeometry(1.1, 0.35, 0.3, 2, 0.1), headMat, s * 2, 2.25, -6.9, false))
    const cone = mesh(new THREE.ConeGeometry(2.6, 13, 32, 1, true).translate(0, -6.5, 0).rotateX(Math.PI / 2), beamMat, s * 2, 2.1, -7, false)
    cone.scale.set(1, 0.55, 1)
    car.add(cone)
    car.add(mesh(new RoundedBoxGeometry(1.3, 0.28, 0.2, 2, 0.08), glow(TRIP, 2.2), s * 1.9, 2.75, 7.05, false))
  }

  group.add(silkscreen(['DRIVESENSE', 'ARM7 LPC2129 / CAN 2.0'], 12, -13.5, 8))

  const show = { temp: 42, fuel: 75, dist: 120, light: 64 }
  const heat = new THREE.Color()
  const q = new THREE.Vector3()
  return {
    group,
    z,
    update(dt, time) {
      for (const n of canNodes) show[n.key] = damp(show[n.key], sim.readings[n.key], 8, dt)
      wheels.forEach((w) => (w.rotation.x -= dt * 7))
      car.position.y = Math.sin(time * 7) * 0.02
      heat.copy(PHOSPHOR).lerp(TRIP, clamp01((show.temp - 45) / 60))
      engineMat.emissive.copy(heat).multiplyScalar(0.15 + clamp01(show.temp / 125) * 1.7)
      fuel.scale.y = Math.max(0.03, show.fuel / 100)
      fuelMat.color.copy(show.fuel <= 15 ? TRIP : COPPER).multiplyScalar(show.fuel <= 15 ? 1.2 + Math.sin(time * 7) * 0.5 : 1.25)
      const gap = -8.6 - (show.dist / 400) * 20
      wall.position.z = gap
      pings.forEach((p, i) => {
        const t = (time * 0.8 + i / 4) % 1
        p.position.z = -7.6 + (gap + 8) * t
        p.scale.setScalar(0.5 + t * 2)
        ;(p.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8
      })
      const dark = 1 - clamp01(show.light / 55)
      beamMat.uniforms.uOpacity.value = damp(beamMat.uniforms.uOpacity.value, dark * 0.55, 6, dt)
      headMat.color.set('#FFF1C9').multiplyScalar(0.3 + dark * 5)

      const now = performance.now()
      const p = sim.packet
      const t = p ? (now - p.start) / p.duration : 2
      packet.visible = t >= 0 && t <= 1
      trail.forEach((m, i) => {
        const k = t - (i + 1) * 0.028
        m.visible = packet.visible && k > 0
        if (p && m.visible) at(p.key, k, m.position)
      })
      if (p && packet.visible) packet.position.copy(at(p.key, t, q))
      for (const n of canNodes) lights[n.key]!.color.copy(p?.key === n.key && t < 1 ? PHOSPHOR : COPPER).multiplyScalar(p?.key === n.key && t < 1 ? 5 : 1.2)
      lcd.draw(lcdLines(sim.received))
      lcd.group.position.y = 8.7 + Math.sin(time * 1.1) * 0.05
    },
  }
}
