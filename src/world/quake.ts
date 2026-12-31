import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ALERT_THRESHOLD, amplitude, groundMotion } from '../lib/seismic'
import { sim } from '../sim'
import { additive, canvasTexture, cbox, COPPER, damp, flash, glow, mats, merge, mesh, patch, PHOSPHOR, silkscreen, std, TRIP, tint, tube, v, type Zone } from './kit'

function buildUno() {
  const g = new THREE.Group()
  const W = 13.6
  const D = 10.6
  const board = new THREE.Shape()
  board.moveTo(-W / 2, -D / 2)
  board.lineTo(W / 2 - 0.6, -D / 2)
  board.lineTo(W / 2 - 0.6, -D / 2 + 1)
  board.lineTo(W / 2, -D / 2 + 1.5)
  board.lineTo(W / 2, D / 2 - 1.6)
  board.lineTo(W / 2 - 0.6, D / 2 - 1)
  board.lineTo(W / 2 - 0.6, D / 2)
  board.lineTo(-W / 2, D / 2)
  board.closePath()
  g.add(mesh(new THREE.ExtrudeGeometry(board, { depth: 0.24, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#04707A', 0.35, 0.1, { clearcoat: 0.7 })))
  const silk = canvasTexture(1360, 1060, (c) => {
    c.strokeStyle = '#EAF6F4'
    c.fillStyle = '#EAF6F4'
    c.lineWidth = 5
    c.font = '700 96px "Space Grotesk Variable", sans-serif'
    c.fillText('UNO', 700, 420)
    c.font = '700 52px "Space Grotesk Variable", sans-serif'
    c.fillText('ARDUINO', 700, 500)
    c.font = '600 30px "JetBrains Mono Variable", monospace'
    c.fillText('DIGITAL (PWM~)', 720, 150)
    c.fillText('POWER', 560, 930)
    c.fillText('ANALOG IN', 900, 930)
    c.strokeStyle = '#0A8A94'
    for (let i = 0; i < 14; i++) {
      c.beginPath()
      c.moveTo(480 + i * 56, 170)
      c.lineTo(480 + i * 56, 260 + i * 6)
      c.lineTo(620 + i * 40, 560 + i * 4)
      c.stroke()
    }
  })
  g.add(mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: silk, transparent: true, depthWrite: false, roughness: 0.6 }), 0, 0.25, 0, false))
  g.add(mesh(new RoundedBoxGeometry(3.2, 2.1, 2.4, 3, 0.08), mats.steel, -W / 2 + 0.9, 1.3, -2.7)) // USB-B
  g.add(mesh(new RoundedBoxGeometry(2.8, 2.2, 1.8, 3, 0.12), mats.black, -W / 2 + 0.8, 1.35, 3.5)) // barrel jack
  const chip = merge([cbox(7, 0.75, 1.5, 0, 0.75, 0, '#14171B'), ...Array.from({ length: 28 }, (_, i) => cbox(0.16, 0.8, 0.1, ((i % 14) - 6.5) * 0.5, 0.42, i < 14 ? 0.85 : -0.85, '#D5DBE2'))])
  g.add(mesh(chip, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 }), 2, 0.24, 2.1))
  const header = (n: number, x: number, z: number) => {
    const h = mesh(new THREE.BoxGeometry(n * 0.5, 1.6, 0.5), mats.black, x, 1.04, z)
    const holes = Array.from({ length: n }, (_, i) => cbox(0.24, 0.02, 0.24, (i - (n - 1) / 2) * 0.5, 0.81, 0, '#C08A35'))
    h.add(mesh(merge(holes), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.4 }), 0, 0, 0, false))
    g.add(h)
  }
  header(10, -0.2, -4.9)
  header(8, 4.6, -4.9)
  header(8, 0.7, 4.9)
  header(6, 4.7, 4.9)
  g.add(mesh(new RoundedBoxGeometry(1.1, 0.5, 1.1, 2, 0.06), mats.steel, -W / 2 + 1, 0.5, -4.6))
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 18), glow(TRIP, 0.6), -W / 2 + 1, 0.8, -4.6))
  for (const z of [0.6, 1.9]) g.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 24), mats.steel, -3.6, 0.8, z))
  const on = glow(PHOSPHOR, 4)
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.16, 0.18), on, 5.6, 0.34, -1.8, false))
  for (const [x, z] of [[-4.6, 4.9], [6, 2.6], [6, -2.9], [-3.4, -4.9]]) g.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.9, 14), mats.gold, x, -0.95, z))
  return g
}

/** A field of ground pillars that carries the seismic wave, with the whole alarm chain riding on top. */
export function buildQuake(z: number): Zone {
  const group = new THREE.Group()
  group.position.z = z
  const uAmp = { value: 0 }
  const uAlarm = { value: 0 }
  const N = 46
  const pillarMat = patch(new THREE.MeshPhysicalMaterial({ color: '#0B1A15', roughness: 0.42, metalness: 0.35, clearcoat: 0.4 }), {
    key: 'pillars',
    vertexHead: 'uniform float uAmp; varying float vH; varying float vTop;',
    vertex: /* glsl */ `
      vec2 pc = instanceMatrix[3].xz;
      float r = length(pc + vec2(0.0, 6.0));
      float w1 = sin(r * 0.72 - uTime * 6.5), w2 = sin(r * 1.35 - uTime * 9.7 + 1.0), w3 = sin(pc.x * 0.9 + uTime * 4.0) * sin(pc.y * 0.8 - uTime * 5.2);
      vH = uAmp * max(0.0, 0.55 + w1 * 0.55 + w2 * 0.28 + w3 * 0.3) * exp(-r * 0.028);
      // The platform in the middle moves as one slab
      vH *= smoothstep(8.0, 12.5, max(abs(pc.x), abs(pc.y) * 1.15)) * 0.94 + 0.06;
      vTop = step(0.5, normal.y);
      transformed.y += vH * 4.4 * (position.y > 0.0 ? 1.0 : 0.0) + 0.02;
      vec3 iw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float seat = clamp((iw.z - uFront) / 12.0, 0.0, 1.0);
      transformed.y -= (1.0 - seat) * 4.0;`,
    fragmentHead: 'uniform float uAlarm; varying float vH; varying float vTop;',
    emissive: /* glsl */ `
      vec3 calm = vec3(0.0, 0.62, 0.38), hot = vec3(1.0, 0.07, 0.035);
      float crest = smoothstep(0.08, 0.95, vH);
      totalEmissiveRadiance += mix(calm, hot, uAlarm) * (vTop * (crest * crest * 1.25 + 0.02) + (1.0 - vTop) * crest * 0.22);`,
  })
  const inner = pillarMat.onBeforeCompile
  pillarMat.onBeforeCompile = (s, r) => {
    inner.call(pillarMat, s, r)
    s.uniforms.uAmp = uAmp
    s.uniforms.uAlarm = uAlarm
  }
  const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.5, 1.02).translate(0, -0.18, 0), pillarMat, N * N)
  const m4 = new THREE.Matrix4()
  for (let i = 0; i < N * N; i++) pillars.setMatrixAt(i, m4.makeTranslation(((i % N) - (N - 1) / 2) * 1.12, 0, (Math.floor(i / N) - (N - 1) / 2) * 1.12))
  pillars.frustumCulled = false
  pillars.receiveShadow = true
  group.add(pillars)

  const rig = new THREE.Group()
  group.add(rig)
  const uno = buildUno()
  uno.position.set(0, 2.3, 0)
  rig.add(uno)

  const pcb = (w: number, d: number, color: string) => mesh(new RoundedBoxGeometry(w, 0.22, d, 2, 0.08), std(color, 0.4, 0.1, { clearcoat: 0.5 }))
  // Accelerometer breakout, buzzer, LED and the SIM800C modem
  const accel = pcb(2.6, 2.2, '#1B3FA0')
  accel.position.set(-10.5, 1.5, 5)
  accel.add(mesh(new THREE.BoxGeometry(0.9, 0.2, 0.9), mats.black, 0, 0.2, 0))
  const buzzer = new THREE.Group()
  buzzer.add(mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.7, 40), mats.black, 0, 0.85, 0), mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), std('#000', 1), 0, 1.72, 0))
  buzzer.position.set(-10.4, 1.4, -2.4)
  const ledMat = std('#5A0F12', 0.15, 0, { transparent: true, opacity: 0.86, emissive: '#FF2A2A', emissiveIntensity: 0, clearcoat: 1 })
  const led = new THREE.Group()
  led.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.5, 32), ledMat, 0, 1.5, 0), mesh(new THREE.SphereGeometry(0.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), ledMat, 0, 2.25, 0), mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.24, 32), ledMat, 0, 0.75, 0))
  for (const s of [-1, 1]) led.add(mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), mats.steel, s * 0.3, 0.2, 0))
  led.position.set(-6, 1.4, -8)
  led.scale.setScalar(1.35)
  const gsm = pcb(4.4, 4.4, '#8E1B22')
  gsm.position.set(10.8, 1.6, -1)
  gsm.add(mesh(new RoundedBoxGeometry(2.7, 0.36, 2.7, 2, 0.06), mats.steel, -0.2, 0.28, 0.2))
  const label = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#20262C'
    c.font = '700 84px "JetBrains Mono Variable", monospace'
    c.textAlign = 'center'
    c.fillText('SIM800C', 256, 120)
    c.font = '600 48px "JetBrains Mono Variable", monospace'
    c.fillText('GSM / GPRS', 256, 195)
  })
  gsm.add(mesh(new THREE.PlaneGeometry(2.5, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false }), -0.2, 0.47, 0.2, false))
  gsm.add(limbAntenna())
  rig.add(accel, buzzer, led, gsm)

  const jumper = (pts: THREE.Vector3[], color: string) => rig.add(tube(pts, 0.11, std(color, 0.5), 40))
  jumper([v(-9.4, 1.7, 4.8), v(-7.4, 4.8, 5.4), v(-2, 5.6, 5.6), v(0.4, 4.1, 4.9)], '#F59E0B')
  jumper([v(-9.4, 1.7, 5.4), v(-7, 4.4, 6.8), v(-1, 5, 6.9), v(1.4, 4.1, 4.9)], '#00C27A')
  jumper([v(-10, 1.7, -3.4), v(-8.4, 5.2, -5.6), v(-3.6, 6, -6.2), v(-1.7, 4.1, -4.9)], '#FF4D4D')
  jumper([v(-5.7, 1.4, -8), v(-3.6, 1.7, -8.2), v(-1, 5.4, -7), v(0.8, 4.1, -4.9)], '#E5E7EB')
  jumper([v(9, 1.8, -2), v(8.2, 5, -4.4), v(6.4, 5.4, -5.6), v(4.8, 4.1, -4.9)], '#F59E0B')
  jumper([v(9, 1.8, -1.2), v(8.6, 5.8, -3.4), v(6.8, 6.2, -5), v(5.8, 4.1, -4.9)], '#00C27A')

  const sound = Array.from({ length: 4 }, () => mesh(new THREE.TorusGeometry(1.4, 0.05, 6, 48).rotateX(Math.PI / 2), additive(TRIP, 0, 2.5), -10.4, 3, -2.4, false))
  const radio = Array.from({ length: 4 }, () => mesh(new THREE.TorusGeometry(1, 0.04, 6, 48), additive(COPPER, 0, 2.5), 12.4, 7.4, -2.6, false))
  rig.add(...sound, ...radio)
  group.add(silkscreen(['SEISMIC ALERT', 'ARDUINO UNO / SIM800C'], 12, -20, 27.6))

  let amp = 0
  let alarm = 0
  return {
    group,
    z,
    reach: 60,
    update(dt, time) {
      amp = damp(amp, amplitude(sim.magnitude), 5, dt)
      const firing = sim.magnitude >= ALERT_THRESHOLD
      alarm = damp(alarm, firing ? 1 : 0, 7, dt)
      uAmp.value = amp
      uAlarm.value = alarm
      const s = Math.pow(amp, 1.15) * 1.5
      rig.position.set(groundMotion(time) * s, Math.abs(groundMotion(time + 40)) * s * 0.7, groundMotion(time + 80) * s)
      rig.rotation.set(groundMotion(time + 11) * s * 0.05, groundMotion(time + 23) * s * 0.04, groundMotion(time + 37) * s * 0.05)
      const lit = firing && (time * 1.25) % 1 < 0.6 ? 1 : 0
      ledMat.emissiveIntensity = damp(ledMat.emissiveIntensity, lit * 5, 18, dt)
      flash.color.set('#FF3030')
      flash.position.set(-5, 8, z - 5)
      flash.intensity = damp(flash.intensity, lit * 420, 18, dt)
      sound.forEach((r, i) => {
        const k = (time * 1.1 + i / 4) % 1
        r.position.y = 3 + k * 5
        r.scale.setScalar(0.7 + k * 2.4)
        ;(r.material as THREE.MeshBasicMaterial).opacity = alarm * (1 - k)
      })
      radio.forEach((r, i) => {
        const k = (time * 0.7 + i / 4) % 1
        r.scale.setScalar(0.4 + k * 6)
        ;(r.material as THREE.MeshBasicMaterial).opacity = alarm * (1 - k) * 0.7
      })
    },
  }
}

function limbAntenna() {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 18), mats.gold, 1.6, 0.4, -1.6))
  g.add(mesh(tint(new THREE.CapsuleGeometry(0.2, 4.6, 6, 16), '#0B0D10'), mats.rubber, 1.6, 3.2, -1.6))
  return g
}
