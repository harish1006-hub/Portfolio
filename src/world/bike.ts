import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { riderStates } from '../lib/rider'
import { sim } from '../sim'
import { additive, clamp01, COPPER, damp, glow, limb, mats, mesh, PHOSPHOR, shaft, silkscreen, smooth, std, TRIP, tube, U, v, type Zone } from './kit'

function buildPhone() {
  const group = new THREE.Group()
  group.add(mesh(new RoundedBoxGeometry(3.9, 7.6, 0.36, 5, 0.17), std('#0C0F12', 0.25, 0.7, { clearcoat: 1 })))
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const c = canvas.getContext('2d')!
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  group.add(mesh(new THREE.PlaneGeometry(3.6, 7.2), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.2, 1.2, 1.2) }), 0, 0, 0.19, false))
  let shown = -1
  const wrap = (text: string, x: number, y: number, max: number, lh: number) => {
    let line = ''
    for (const w of text.split(' ')) {
      if (c.measureText(line + w).width > max) {
        c.fillText(line.trim(), x, y)
        y += lh
        line = ''
      }
      line += `${w} `
    }
    c.fillText(line.trim(), x, y)
  }
  const draw = (alert: boolean) => {
    if (shown === Number(alert)) return
    shown = Number(alert)
    c.fillStyle = '#080C0F'
    c.fillRect(0, 0, 512, 1024)
    c.textAlign = 'center'
    c.fillStyle = '#F3F4F6'
    c.font = '600 110px "Space Grotesk Variable", sans-serif'
    c.fillText('09:41', 256, 230)
    c.font = '500 30px "Inter Variable", sans-serif'
    c.fillStyle = '#9CA3AF'
    c.fillText('Emergency contact', 256, 285)
    if (alert) {
      c.fillStyle = '#2A1012'
      c.beginPath()
      c.roundRect(28, 380, 456, 400, 36)
      c.fill()
      c.strokeStyle = '#FF4D4D'
      c.lineWidth = 4
      c.stroke()
      c.textAlign = 'left'
      c.fillStyle = '#FF7A7A'
      c.font = '700 40px "Space Grotesk Variable", sans-serif'
      c.fillText('Accident detected', 60, 450)
      c.fillStyle = '#F3F4F6'
      c.font = '500 33px "Inter Variable", sans-serif'
      wrap('Rider may need help. Location attached from GPS.', 60, 512, 390, 46)
      c.fillStyle = '#00FF9D'
      c.font = '600 34px "JetBrains Mono Variable", monospace'
      c.fillText('13.0827, 80.2707', 60, 720)
    } else {
      c.fillStyle = '#4B5563'
      c.fillText('No alerts', 256, 560)
    }
    map.needsUpdate = true
  }
  draw(false)
  return { group, draw }
}

const PHONE = [-2.4, 5.4, -8.2] as const

/** Rider and motorcycle on the data bus. Crashing it walks the ESP32 state machine through to the SMS. */
export function buildBike(z: number): Zone {
  const group = new THREE.Group()
  group.position.z = z
  const bike = new THREE.Group()
  const lean = new THREE.Group()
  lean.add(bike)
  group.add(lean)

  const paint = std('#06382A', 0.22, 0.4, { clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#00FF9D', emissiveIntensity: 0.05 })
  const suit = std('#1A2027', 0.6, 0.1)
  const trim = glow(PHOSPHOR, 1.8)
  const rims: THREE.Group[] = []
  for (const wz of [-3, 3]) {
    const w = new THREE.Group()
    w.add(mesh(new THREE.TorusGeometry(1.5, 0.36, 18, 56).rotateY(Math.PI / 2), mats.rubber))
    for (const s of [-1, 1]) w.add(mesh(new THREE.TorusGeometry(1.19, 0.035, 8, 56).rotateY(Math.PI / 2), trim, s * 0.2, 0, 0, false))
    w.add(mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 32).rotateZ(Math.PI / 2), mats.steel, 0.24))
    w.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 16).rotateZ(Math.PI / 2), mats.steel))
    for (let i = 0; i < 6; i++) {
      const s = mesh(new THREE.BoxGeometry(0.12, 1.2, 0.18).translate(0, 0.62, 0), mats.steel)
      s.rotation.x = (i / 6) * Math.PI * 2
      w.add(s)
    }
    w.position.set(0, 1.86, wz)
    rims.push(w)
    bike.add(w)
  }
  // Chassis
  const head = v(0, 4.7, -1.75)
  for (const s of [-1, 1]) {
    bike.add(limb(v(s * 0.36, 1.86, -3), v(s * 0.36, 4.9, -1.85), 0.12, mats.steel))
    bike.add(limb(v(s * 0.32, 1.86, 3), v(s * 0.34, 2.5, 0.7), 0.14, mats.steel))
    bike.add(tube([v(s * 0.2, 4.5, -1.7), v(s * 0.55, 3.6, -0.6), v(s * 0.45, 2.4, 0.7)], 0.11, mats.steel, 20))
    bike.add(limb(v(s * 0.3, 2.6, 0.9), v(s * 0.24, 4.35, 2.9), 0.09, mats.steel))
    bike.add(limb(v(s * 0.2, 5.05, -1.95), v(s * 1.25, 5.2, -1.5), 0.08, mats.black))
    bike.add(limb(v(s * 1.02, 5.17, -1.6), v(s * 1.42, 5.22, -1.42), 0.13, mats.rubber))
  }
  bike.add(limb(v(0, 4.3, -1.7), head, 0.2, mats.steel))
  const block = mesh(new RoundedBoxGeometry(1.15, 1.5, 1.7, 3, 0.2), std('#23292F', 0.35, 0.8), 0, 2.45, -0.35)
  for (let i = 0; i < 6; i++) block.add(mesh(new RoundedBoxGeometry(1.35, 0.07, 1.1, 1, 0.03), mats.steel, 0, 0.1 + i * 0.15, -0.35))
  bike.add(block)
  const tank = mesh(new THREE.SphereGeometry(1, 32, 24), paint, 0, 4.15, -0.55)
  tank.scale.set(0.68, 0.62, 1.3)
  tank.rotation.x = 0.16
  bike.add(tank)
  const cowl = mesh(new THREE.SphereGeometry(1, 32, 20), paint, 0, 4.55, -2.2)
  cowl.scale.set(0.62, 0.72, 0.62)
  const seat = mesh(new RoundedBoxGeometry(0.9, 0.36, 2.5, 4, 0.16), mats.rubber, 0, 4.1, 1.7)
  seat.rotation.x = -0.1
  const tail = mesh(new THREE.ConeGeometry(0.42, 1.7, 20).rotateX(Math.PI / 2), paint, 0, 4.4, 3.2)
  bike.add(cowl, seat, tail, mesh(new THREE.BoxGeometry(0.6, 0.12, 0.1), glow(TRIP, 3), 0, 4.32, 3.4, false))
  bike.add(tube([v(0.5, 2, -0.8), v(0.75, 1.3, 0), v(0.75, 1.35, 1.6), v(0.8, 2.1, 3.3)], 0.2, mats.steel, 30))
  const lampMat = glow('#FFF1C9', 4)
  bike.add(mesh(new THREE.SphereGeometry(0.3, 20, 14), lampMat, 0, 4.55, -2.62, false))
  const beamLight = shaft('#FFF1C9', 1.4)
  const beam = mesh(new THREE.ConeGeometry(2.6, 14, 32, 1, true).translate(0, -7, 0).rotateX(Math.PI / 2 - 0.1), beamLight, 0, 4.55, -2.7, false)
  bike.add(beam)

  // ESP32 with its sensors, bolted behind the seat
  const esp = mesh(new RoundedBoxGeometry(1.1, 0.12, 1.5, 2, 0.04), mats.black, 0, 4.72, 2.6)
  esp.rotation.x = -0.1
  esp.add(mesh(new RoundedBoxGeometry(0.85, 0.14, 0.8, 2, 0.03), mats.steel, 0, 0.12, 0.2))
  const espLamp = glow(PHOSPHOR, 4)
  esp.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), espLamp, 0.35, 0.12, -0.45, false))
  bike.add(esp)

  // Rider
  const rider = new THREE.Group()
  const hip = v(0, 4.65, 1.15)
  const chest = v(0, 6.35, -0.1)
  const torso = limb(hip, chest, 0.56, suit)
  torso.scale.x = 1.15
  rider.add(torso, limb(v(-0.62, 6.42, -0.12), v(0.62, 6.42, -0.12), 0.34, suit))
  for (const s of [-1, 1]) {
    const shoulder = v(s * 0.72, 6.4, -0.15)
    const elbow = v(s * 1.18, 5.55, -0.75)
    const knee = v(s * 0.8, 3.95, -0.45)
    const foot = v(s * 0.62, 2.3, 0.75)
    rider.add(limb(shoulder, elbow, 0.24, suit), limb(elbow, v(s * 1.18, 5.2, -1.48), 0.2, suit))
    rider.add(mesh(new THREE.SphereGeometry(0.24, 14, 10), mats.rubber, s * 1.2, 5.24, -1.52))
    rider.add(limb(v(s * 0.35, 4.6, 1.05), knee, 0.34, suit), limb(knee, foot, 0.25, suit))
    rider.add(mesh(new RoundedBoxGeometry(0.4, 0.34, 1, 3, 0.13), mats.rubber, s * 0.64, 2.15, 0.5))
    rider.add(limb(v(s * 0.52, 4.95, 1.42), v(s * 0.6, 6.2, 0.42), 0.035, trim))
  }
  const helmet = mesh(new THREE.SphereGeometry(0.62, 32, 24), paint, 0, 7.35, -0.5)
  helmet.scale.set(0.95, 1.05, 1.1)
  helmet.add(mesh(new THREE.SphereGeometry(0.64, 32, 16, Math.PI * 1.12, Math.PI * 0.76, 1.1, 0.72), std('#04100C', 0.05, 0.9, { emissive: '#00FF9D', emissiveIntensity: 0.55, clearcoat: 1 }), 0, 0, 0, false))
  rider.add(helmet)
  bike.add(rider)

  // GPS lock
  const gps = new THREE.Group()
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uOn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform float uOn; void main(){ float bands = 0.55 + 0.45 * sin(vUv.y * 60.0 - uTime * 9.0); gl_FragColor = vec4(vec3(1.0, 0.55, 0.08) * 1.6 * bands, uOn * pow(max(1.0 - vUv.y, 0.0), 1.3) * 0.5); }',
  })
  gps.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 40, 32, 1, true).translate(0, 20, 0), beamMat, 0, 0, 0, false))
  const pinMat = glow(COPPER, 1.6)
  const pin = new THREE.Group()
  pin.add(mesh(new THREE.TorusGeometry(0.72, 0.3, 16, 36), pinMat, 0, 1.75, 0, false), mesh(new THREE.ConeGeometry(0.66, 1.4, 24).rotateX(Math.PI), pinMat, 0, 0.62, 0, false))
  gps.add(pin)
  const rings = [2.4, 3.7, 5].map((r) => {
    const m = mesh(new THREE.TorusGeometry(r, 0.045, 6, 72, Math.PI * 1.6).rotateX(Math.PI / 2), additive(COPPER, 0, 2), 0, 0.15, 0, false)
    gps.add(m)
    return m
  })
  group.add(gps)

  const phone = buildPhone()
  phone.group.position.set(...PHONE)
  phone.group.rotation.set(-0.06, -0.55, 0, 'YXZ')
  group.add(phone.group)
  const waves = Array.from({ length: 3 }, () => {
    const m = mesh(new THREE.TorusGeometry(1, 0.011, 6, 64), additive(PHOSPHOR, 0, 2.4), ...PHONE, false)
    m.rotation.y = -0.55
    group.add(m)
    return m
  })
  const sms = mesh(new RoundedBoxGeometry(0.8, 0.5, 0.08, 2, 0.04), glow(PHOSPHOR, 4), 0, 0, 0, false)
  group.add(sms)
  group.add(silkscreen(['RIDER SAFETY', 'ESP32 / GPS / GSM'], 11, 14, 9))

  let slide = 0
  let raised = 0
  let speed = 1
  let last = sim.rider.state
  const from = v(0, 0, 0)
  return {
    group,
    z,
    update(dt, time) {
      const step = riderStates.indexOf(sim.rider.state)
      const down = step > 0
      const age = time - sim.rider.since / 1000
      if (sim.rider.state !== last) {
        if (last === 'MONITORING') {
          U.uShock.value.set(0, z - 1, 0, 1.4)
          U.uShockColor.value.copy(TRIP)
        }
        last = sim.rider.state
      }
      speed = damp(speed, down ? 0 : 1, down ? 4.5 : 1.6, dt)
      rims.forEach((r) => (r.rotation.x -= dt * 13 * speed))
      const fall = down ? 1 : 0
      slide = damp(slide, fall, down ? 3.2 : 2.6, dt)
      const bounce = down ? Math.abs(Math.sin(Math.min(slide, 0.999) * Math.PI * 2.5)) * (1 - slide) : 0
      lean.rotation.z = -slide * 1.38 + (1 - slide) * Math.sin(time * 1.1) * 0.09 + bounce * 0.2
      lean.rotation.y = slide * 0.55 + (1 - slide) * Math.cos(time * 1.1) * 0.025
      lean.position.set(slide * 1.4 + (1 - slide) * Math.sin(time * 1.1) * 0.35, slide * 0.42 + bounce * 0.9 + speed * Math.abs(Math.sin(time * 15)) * 0.025, -slide * 2.2)
      lampMat.color.set('#FFF1C9').multiplyScalar(down ? 0.6 + (Math.sin(time * 23) > 0.6 ? 1.5 : 0) : 4)
      beamLight.uniforms.uOpacity.value = 0.3 * speed
      espLamp.color.copy(down ? TRIP : PHOSPHOR).multiplyScalar(2 + 3 * (Math.sin(time * (down ? 14 : 4)) > 0 ? 1 : 0))

      const locked = step >= 2 ? 1 : 0
      beamMat.uniforms.uOn.value = damp(beamMat.uniforms.uOn.value, locked, 4, dt)
      const on = beamMat.uniforms.uOn.value as number
      gps.visible = on > 0.01
      gps.position.set(1.4, 0, -2.2)
      pin.position.y = 6.6 + (1 - on) * 18 + Math.sin(time * 2) * 0.2
      pin.rotation.y = time * 1.4
      rings.forEach((r, i) => {
        r.rotation.y = time * (0.7 + i * 0.35) * (i % 2 ? -1 : 1)
        ;(r.material as THREE.MeshBasicMaterial).opacity = on * 0.8
        r.scale.setScalar(0.4 + on * 0.6)
      })

      const sent = step >= 3
      const t = sent ? clamp01(age / 0.9) : -1
      sms.visible = sent && t < 1
      if (sms.visible) {
        from.set(1.4, 2.5, 0)
        sms.position.lerpVectors(from, phone.group.position, t)
        sms.position.y += Math.sin(t * Math.PI) * 7
        sms.rotation.y = t * 9
      }
      phone.draw(sent && t >= 1)
      const buzz = sent && t >= 1 && age < 2.4 ? Math.sin(time * 70) * 0.05 : 0
      phone.group.position.x = PHONE[0] + buzz
      // The phone only comes into the story once there is something to report.
      raised = damp(raised, step >= 1 ? 1 : 0, 3.5, dt)
      phone.group.visible = raised > 0.01
      phone.group.position.y = PHONE[1] - (1 - raised) * 11 + Math.sin(time * 1.2) * 0.1
      waves.forEach((w, i) => {
        const k = (time * 0.7 + i / 3) % 1
        w.scale.setScalar(2.5 + k * 4)
        ;(w.material as THREE.MeshBasicMaterial).opacity = sent && t >= 1 ? smooth(1, 0, k) * 0.5 : 0
      })
    },
  }
}
