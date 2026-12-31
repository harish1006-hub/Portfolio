import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sim } from '../sim'
import { additive, canvasTexture, COPPER, damp, edges, flash, glow, mats, mesh, PHOSPHOR, rng, std, tube, U, v, word, type Zone } from './kit'

/** Three stations between giant plated through-holes: gas sensor, degree, training. */
export function buildLog(z: number, stops: [number, number, number]): Zone {
  const group = new THREE.Group()
  group.position.z = z
  const gates: { ring: THREE.Group; lamp: THREE.MeshBasicMaterial; z: number }[] = []
  // A via barrel standing upright: gold inside and out, big enough to fly through.
  const profile = [v(8.4, -1.3, 0), v(8.4, 1.3, 0), v(10.4, 1.3, 0), v(10.4, 0.95, 0), v(8.9, 0.8, 0), v(8.9, -0.8, 0), v(10.4, -0.95, 0), v(10.4, -1.3, 0), v(8.4, -1.3, 0)].map((p) => new THREE.Vector2(p.x, p.y))
  const barrel = new THREE.LatheGeometry(profile, 96).rotateX(Math.PI / 2)
  for (const gz of [24, -14, -52, -90]) {
    const ring = new THREE.Group()
    const lamp = glow(PHOSPHOR, 2)
    ring.add(mesh(barrel, mats.gold), mesh(new THREE.TorusGeometry(8.36, 0.07, 8, 128), lamp, 0, 0, 0, false))
    ring.position.set(0, 7.4, gz)
    gates.push({ ring, lamp, z: gz })
    group.add(ring)
  }

  // Internship: gas sensor and buzzer
  const gas = new THREE.Group()
  gas.position.set(0, 0, stops[0])
  gas.add(mesh(new RoundedBoxGeometry(9, 0.4, 6.4, 3, 0.12), std('#0A4FA0', 0.4, 0.1, { clearcoat: 0.6 }), 0, 1.6, 0))
  gas.add(mesh(new THREE.CylinderGeometry(2, 2.1, 1.1, 48), mats.steel, -1.6, 2.4, 0))
  const meshTex = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#000'
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) c.fillRect(i * 12.8 + 2, j * 12.8 + 2, 8.5, 8.5)
  })
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping
  meshTex.repeat.set(3, 1)
  gas.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.9, 48, 1, true), std('#CDD5DC', 0.3, 1, { alphaMap: meshTex, alphaTest: 0.5, side: THREE.DoubleSide }), -1.6, 3.8, 0))
  gas.add(mesh(new THREE.CylinderGeometry(1.72, 1.72, 0.2, 48), mats.steel, -1.6, 4.8, 0))
  const coil = glow(COPPER, 3)
  gas.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 16).rotateZ(Math.PI / 2), coil, -1.6, 3.7, 0, false))
  const buzzer = mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.3, 36), mats.black, 2.6, 2.45, 0)
  gas.add(buzzer)
  const rings = Array.from({ length: 3 }, () => {
    const m = mesh(new THREE.TorusGeometry(1.1, 0.045, 6, 48).rotateX(Math.PI / 2), additive(COPPER, 0.5, 2.4), 2.6, 3, 0, false)
    gas.add(m)
    return m
  })
  const COUNT = 420
  const random = rng(77)
  const seeds = new Float32Array(COUNT * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = random()
  const cloudGeo = new THREE.BufferGeometry()
  cloudGeo.setAttribute('position', new THREE.BufferAttribute(seeds, 3))
  cloudGeo.boundingSphere = new THREE.Sphere(v(0, 0, 0), 60)
  const cloud = new THREE.Points(
    cloudGeo,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime },
      vertexShader: `uniform float uTime; varying float vA; void main(){ float t = fract(uTime * 0.11 + position.x); float a = position.y * 6.2831 + t * 5.0; float r = (1.0 - t) * (4.0 + position.z * 8.0);
        vec3 p = vec3(-1.6 + cos(a) * r, 3.8 + (1.0 - t) * (position.z * 6.0 - 1.0) + sin(uTime + position.y * 9.0) * 0.4, sin(a) * r); vA = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.85, t);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 90.0 / -mv.z * (0.5 + position.y); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(1.0, 0.55, 0.12) * 1.8, vA * (0.5 - d) * 1.5); }',
    }),
  )
  gas.add(cloud)
  group.add(gas)

  // Degree: the CGPA as a gold monument
  const grade = word('8.06', 5, 1.1, std('#EFA93A', 0.18, 1, { clearcoat: 0.4, envMapIntensity: 1.3 }))
  grade.group.position.set(0, 1.3, stops[1])
  grade.letters.forEach((l) => l.add(edges(l.geometry, PHOSPHOR, 1.2, 0.7, 40)))
  const plinth = mesh(new RoundedBoxGeometry(grade.width + 4, 1.1, 5, 3, 0.15), mats.black, 0, 0.6, stops[1] + 0.6)
  group.add(grade.group, plinth)

  // Training: a solar tracker feeding the grid
  const solar = new THREE.Group()
  solar.position.set(0, 0, stops[2])
  const cells = canvasTexture(1024, 640, (c) => {
    c.fillStyle = '#081A3C'
    c.fillRect(0, 0, 1024, 640)
    for (let x = 0; x < 8; x++) {
      for (let y = 0; y < 5; y++) {
        const g = c.createLinearGradient(x * 128, y * 128, x * 128 + 128, y * 128 + 128)
        g.addColorStop(0, '#17469A')
        g.addColorStop(1, '#0A2050')
        c.fillStyle = g
        c.fillRect(x * 128 + 5, y * 128 + 5, 118, 118)
        c.fillStyle = 'rgba(225,235,250,0.75)'
        for (const k of [38, 88]) c.fillRect(x * 128 + 5, y * 128 + k, 118, 3)
      }
    }
  })
  const panel = new THREE.Group()
  panel.add(mesh(new RoundedBoxGeometry(12.6, 0.4, 8, 2, 0.08), mats.steel))
  panel.add(mesh(new THREE.PlaneGeometry(12.2, 7.6).rotateX(-Math.PI / 2), std('#ffffff', 0.12, 0.5, { map: cells, clearcoat: 1, emissive: '#2A62C8', emissiveMap: cells, emissiveIntensity: 0.55 }), 0, 0.215, 0, false))
  panel.position.y = 5.2
  solar.add(panel, mesh(new THREE.CylinderGeometry(0.4, 0.6, 5, 24), mats.steel, 0, 2.5, 0))
  solar.add(tube([v(0, 0.6, 0.4), v(2.4, 0.4, 2), v(4.6, 0.4, 4.6)], 0.14, glow(COPPER, 1.4), 24))
  solar.add(mesh(new RoundedBoxGeometry(2.4, 1.8, 1.4, 3, 0.12), mats.black, 5.4, 1, 5))
  solar.add(mesh(new THREE.BoxGeometry(1.2, 0.5, 0.05), glow(PHOSPHOR, 2), 5.4, 1.3, 5.72, false))
  const sun = mesh(new THREE.SphereGeometry(1.1, 32, 20), glow('#FFC861', 3.4), 0, 0, 0, false)
  solar.add(sun)
  group.add(solar)

  return {
    group,
    z,
    reach: 130,
    update(_dt, time) {
      for (const g of gates) {
        g.ring.rotation.z = time * 0.08
        g.lamp.color.copy(PHOSPHOR).multiplyScalar(1.4 + Math.sin(time * 2 + g.z) * 0.8)
      }
      coil.color.copy(COPPER).multiplyScalar(2.4 + Math.sin(time * 9) * 0.6)
      rings.forEach((r, i) => {
        const k = (time * 0.9 + i / 3) % 1
        r.position.y = 3.1 + k * 3.4
        r.scale.setScalar(0.8 + k * 1.8)
        ;(r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6
      })
      grade.letters.forEach((l, i) => (l.position.y = Math.sin(time * 1.1 + i * 0.8) * 0.12 + 0.15))
      const a = time * 0.25
      sun.position.set(Math.sin(a) * 9, 12.5 + Math.cos(a * 2) * 0.8, -7)
      panel.rotation.set(0.62, 0, -Math.sin(a) * 0.35)
    },
  }
}

/** The end of the line: a serial cable that plugs itself in when you reach the contact section. */
export function buildPort(z: number): Zone & { plug: { v: number } } {
  const group = new THREE.Group()
  group.position.z = z
  const plug = { v: 0 }
  const shell = (w: number, h: number, d: number, t: number) => {
    const s = new THREE.Shape()
    const r = 0.5
    const rect = (p: THREE.Path, a: number, b: number, q: number) => {
      p.moveTo(-a + q, -b)
      p.lineTo(a - q, -b)
      p.quadraticCurveTo(a, -b, a, -b + q)
      p.lineTo(a, b - q)
      p.quadraticCurveTo(a, b, a - q, b)
      p.lineTo(-a + q, b)
      p.quadraticCurveTo(-a, b, -a, b - q)
      p.lineTo(-a, -b + q)
      p.quadraticCurveTo(-a, -b, -a + q, -b)
    }
    rect(s, w / 2, h / 2, r)
    const hole = new THREE.Path()
    rect(hole, w / 2 - t, h / 2 - t, r * 0.7)
    s.holes.push(hole)
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 8 })
  }
  const board = mesh(new RoundedBoxGeometry(15, 0.6, 11, 3, 0.15), std('#04261C', 0.35, 0.2, { clearcoat: 0.8 }), -5.6, 1.1, 0)
  group.add(board)
  const port = mesh(shell(5.4, 2.5, 5, 0.22).rotateY(Math.PI / 2), mats.steel, -1.4, 2.75, 0)
  group.add(port)
  group.add(mesh(new THREE.BoxGeometry(3.8, 0.45, 3.9), mats.black, 0.4, 2.55, 0))
  for (let i = 0; i < 4; i++) group.add(mesh(new THREE.BoxGeometry(3.6, 0.07, 0.4), mats.gold, 0.4, 2.81, (i - 1.5) * 0.92))
  const ic = mesh(new RoundedBoxGeometry(4, 0.8, 4, 3, 0.1), mats.black, -8, 1.85, 0)
  const icText = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#C8D0D6'
    c.textAlign = 'center'
    c.font = '700 96px "JetBrains Mono Variable", monospace'
    c.fillText('UART', 256, 230)
    c.font = '600 58px "JetBrains Mono Variable", monospace'
    c.fillText('115200 8N1', 256, 330)
  })
  ic.add(mesh(new THREE.PlaneGeometry(3.7, 3.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: icText, transparent: true, depthWrite: false }), 0, 0.41, 0, false))
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) ic.add(mesh(new THREE.BoxGeometry(0.18, 0.1, 0.7), mats.steel, (i - 4.5) * 0.36, -0.3, s * 2.25))
  group.add(ic)
  const lamps = [glow(PHOSPHOR, 1), glow(COPPER, 1)]
  lamps.forEach((m, i) => group.add(mesh(new RoundedBoxGeometry(0.8, 0.4, 0.5, 2, 0.08), m, -11.4, 1.6, i ? 1.4 : -1.4, false)))

  const cable = new THREE.Group()
  cable.add(mesh(shell(4.8, 1.95, 4.4, 0.16).rotateY(Math.PI / 2), mats.steel, 0, 0, 0))
  cable.add(mesh(new THREE.BoxGeometry(4, 0.5, 3.9), std('#E8ECEF', 0.5), 2.2, 0.5, 0))
  cable.add(mesh(new RoundedBoxGeometry(6, 3, 6, 5, 0.6), std('#0D1114', 0.55, 0.1, { clearcoat: 0.4 }), 7.4, 0, 0))
  cable.add(mesh(new THREE.TorusGeometry(1.1, 0.09, 10, 48).rotateX(Math.PI / 2), glow(PHOSPHOR, 2.2), 7.4, 1.53, 0, false))
  cable.add(tube([v(10.2, 0, 0), v(14, -0.2, 0.2), v(20, -1.6, 2), v(30, -2, -2), v(48, -2, 1)], 0.75, mats.rubber, 60))
  group.add(cable)

  let was = 0
  return {
    group,
    z,
    reach: 60,
    plug,
    update(dt, time) {
      cable.position.set(1 + (1 - plug.v) * 15, 2.75 + (1 - plug.v) * (0.8 + Math.sin(time * 1.4) * 0.25), 0)
      cable.rotation.z = (1 - plug.v) * 0.09
      if (plug.v > 0.985 && was <= 0.985) {
        U.uShock.value.set(1, z, 0, 1.2)
        U.uShockColor.value.copy(PHOSPHOR)
        flash.intensity = 260
      }
      was = plug.v
      flash.color.copy(PHOSPHOR)
      flash.position.set(2.5, 6, z)
      flash.intensity = damp(flash.intensity, plug.v > 0.98 ? 24 : 0, 3, dt)
      const since = (performance.now() - sim.tx) / 1000
      const linked = plug.v > 0.98 ? 1 : 0.15
      lamps[0].color.copy(PHOSPHOR).multiplyScalar(linked * (1.5 + 4 * Math.exp(-since * 9)))
      lamps[1].color.copy(COPPER).multiplyScalar(linked * (0.4 + 3 * Number(Math.sin(time * 3.1) > 0.75)))
    },
  }
}
