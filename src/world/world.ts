import * as THREE from 'three'
import { sim } from '../sim'
import { buildBike } from './bike'
import { buildBoard, type Rect } from './board'
import { buildCar } from './car'
import { buildChip } from './chip'
import { buildLog, buildPort } from './journey'
import { clamp01, damp, flash, PHOSPHOR, smooth, U, viewer, type Zone } from './kit'
import { buildName } from './name'
import { Post } from './post'
import { buildQuake } from './quake'

const Z = { name: 0, chip: -78, car: -156, bike: -234, quake: -318, log: -404, port: -548 }
const LOG_STOPS: [number, number, number] = [5, -38, -71]

type V3 = [number, number, number]
type Shot = { at: number; pos: V3; look: V3; /** Subject offset as a fraction of the screen, right and up. */ shift?: [number, number]; explode?: number; plug?: number; layer?: number; lift?: number }

/** Camera positions, relative to a zone. The page marks where each one belongs with data-shot. */
const shots: Record<string, Shot> = {
  hero: { at: Z.name, pos: [0, 32, 27], look: [0, 0, 1], shift: [0, 0.14] },
  'arch-1': { at: Z.name, pos: [9, 9, -15], look: [-3, 0, -42], shift: [0.16, 0] },
  'arch-2': { at: Z.name, pos: [-9, 19, -38], look: [0, 0, -76], shift: [0.2, 0] },
  chip: { at: Z.chip, pos: [0, 21, 23], look: [0, 0, 0], shift: [-0.2, 0] },
  'chip-0': { at: Z.chip, pos: [8, 21, 31], look: [0, 6.6, 0], shift: [-0.21, 0], explode: 1, layer: 0 },
  'chip-1': { at: Z.chip, pos: [14, 20, 28], look: [0, 6.6, 0], shift: [-0.21, 0], explode: 1, layer: 1 },
  'chip-2': { at: Z.chip, pos: [20, 18, 25], look: [0, 6.4, 0], shift: [-0.21, 0], explode: 1, layer: 2 },
  'chip-3': { at: Z.chip, pos: [24, 21, 20], look: [0, 5.8, 0], shift: [-0.21, 0], explode: 1, layer: 3 },
  'car-1': { at: Z.car, pos: [20, 11, 19], look: [0, 4.2, 0], shift: [0.2, 0] },
  'car-2': { at: Z.car, pos: [16, 9.5, 20], look: [0, 4.4, 0], shift: [0.21, 0] },
  'bike-1': { at: Z.bike, pos: [-18, 6.5, 13], look: [-0.5, 3.8, -1], shift: [-0.2, 0], lift: 7 },
  'bike-2': { at: Z.bike, pos: [-15, 8.5, 17], look: [-1, 3.8, -1.5], shift: [-0.21, 0] },
  'quake-1': { at: Z.quake, pos: [19, 17, 25], look: [0, 1.8, 0], shift: [0.2, 0], lift: 6 },
  'quake-2': { at: Z.quake, pos: [9, 21, 32], look: [0, 1.6, 0], shift: [0.2, 0] },
  'log-0': { at: Z.log, pos: [0, 7.6, 47], look: [0, 7, 0] },
  'log-1': { at: Z.log, pos: [-4, 8.6, 21], look: [0, 3, LOG_STOPS[0]], shift: [0.22, 0] },
  'log-2': { at: Z.log, pos: [4, 9.5, -16], look: [0, 3.8, LOG_STOPS[1]], shift: [-0.22, 0] },
  'log-3': { at: Z.log, pos: [-4.5, 9, -46], look: [0, 5.6, LOG_STOPS[2]], shift: [0.22, 0] },
  'port-1': { at: Z.port, pos: [9, 14, 27], look: [1, 1.6, 0], shift: [0.17, 0.04] },
  'port-2': { at: Z.port, pos: [6, 19, 30], look: [1, 1.6, 0], shift: [0.02, 0.23], plug: 1 },
}
export type ShotName = keyof typeof shots

type Stop = { y: number; shot: Shot; name: string }
type Pose = { pos: THREE.Vector3; look: THREE.Vector3; shift: THREE.Vector2; explode: number; plug: number }

function studio(renderer: THREE.WebGLRenderer) {
  // A dark photo studio: soft boxes give the gold and glass something to reflect.
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#020403')
  const box = (color: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  box('#F4FAFF', 7, 9, 3.5, 0, 10, -5)
  box('#FFE2B0', 5, 3, 9, 11, 5, 4)
  box('#7CFFD0', 3.2, 2.4, 10, -11, 4, 2)
  box('#FFFFFF', 4, 12, 0.7, 0, 4, 12)
  box('#BFD9FF', 1.4, 16, 2, 0, 1.5, -13)
  box('#FFE9C8', 1.7, 15, 4, 1, 7, 13)
  box('#FFD9A0', 1.5, 18, 5, 0, -6, 12)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const texture = pmrem.fromScene(scene, 0.025).texture
  pmrem.dispose()
  return texture
}

export type World = { start: () => void; measure: () => void; shock: (x: number, y: number) => void; dispose: () => void }

export async function createWorld(canvas: HTMLCanvasElement, opts: { reduced: boolean; onProgress: (part: number) => void }): Promise<World> {
  const { reduced } = opts
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  // Reading shader logs back forces the driver to finish each compile in turn.
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#040706')
  const fog = new THREE.FogExp2('#040706', 0.0145)
  scene.fog = fog
  scene.environment = studio(renderer)
  scene.environmentIntensity = 0.62
  const camera = new THREE.PerspectiveCamera(36, 1, 0.4, 260)

  const key = new THREE.DirectionalLight('#FFF4E2', 2.3)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.05
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 4, far: 90 })
  // Coloured edge light from behind: phosphor on the left, copper on the right.
  const rim = new THREE.DirectionalLight('#00FF9D', 0.8)
  const fill = new THREE.DirectionalLight('#FF9A2E', 0.8)
  rim.position.set(-20, 24, -9)
  fill.position.set(20, 24, -9)
  scene.add(key, key.target, rim, fill, flash)

  opts.onProgress(0.12)
  await new Promise((r) => setTimeout(r))
  const portrait = window.innerWidth / window.innerHeight < 0.85
  const intro = { t: reduced ? 99 : 0 }
  const name = buildName(intro, portrait)
  const chip = buildChip(Z.chip)
  const port = buildPort(Z.port)
  const zones: Zone[] = [name, chip, buildCar(Z.car), buildBike(Z.bike), buildQuake(Z.quake), buildLog(Z.log, LOG_STOPS), port]
  const keep: Rect[] = [
    { x: 0, z: 0, ...name.bounds },
    { x: 0, z: Z.chip, w: 22, d: 22 },
    { x: 6, z: Z.car + 3, w: 17, d: 14 }, { x: -13.5, z: Z.car + 8, w: 13, d: 4 },
    { x: -4, z: Z.bike + 1, w: 14, d: 14 }, { x: 14, z: Z.bike + 9, w: 12, d: 4 },
    { x: 0, z: Z.quake, w: 53, d: 53 }, { x: -20, z: Z.quake + 27.6, w: 13, d: 4 },
    ...[24, -14, -52, -90].map((z) => ({ x: 0, z: Z.log + z, w: 23, d: 5 })),
    { x: 0, z: Z.log + LOG_STOPS[0], w: 13, d: 10 }, { x: 0, z: Z.log + LOG_STOPS[1], w: 18, d: 8 }, { x: 1, z: Z.log + LOG_STOPS[2], w: 17, d: 14 },
    { x: 10, z: Z.port, w: 50, d: 15 },
  ]
  const board = buildBoard(80, -600, keep)
  opts.onProgress(0.3)
  await new Promise((r) => setTimeout(r))
  scene.add(board.group, ...zones.map((q) => q.group))

  // Integrated and phone GPUs share memory bandwidth with everything else, so start them leaner.
  const info = renderer.getContext().getExtension('WEBGL_debug_renderer_info')
  const gpu = info ? String(renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  const light = /Intel|Mali|Adreno|PowerVR|SwiftShader|Basic Render/i.test(gpu)
  const post = new Post(renderer, light ? 2 : 4)

  const best = Math.min(window.devicePixelRatio || 1, light ? 1.25 : 1.75)
  let ratio = light ? Math.min(best, 1) : best
  let w = 1
  let h = 1
  let stops: Stop[] = []
  const pointer = new THREE.Vector2(0, 0)
  const drift = new THREE.Vector2(0, 0)
  const ray = new THREE.Raycaster()
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hit = new THREE.Vector3()

  const resize = () => {
    w = window.innerWidth
    h = window.innerHeight
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    post.setSize(Math.round(w * ratio), Math.round(h * ratio))
    camera.aspect = w / h
  }
  const measure = () => {
    if (w !== window.innerWidth || h !== window.innerHeight) resize()
    const max = document.documentElement.scrollHeight - h
    stops = Array.from(document.querySelectorAll<HTMLElement>('[data-shot]'), (el) => {
      const r = el.getBoundingClientRect()
      return { name: el.dataset.shot!, shot: shots[el.dataset.shot!], y: Math.min(max, Math.max(0, r.top + window.scrollY + r.height / 2 - h / 2)) }
    }).filter((s) => s.shot)
    wake()
  }

  const read = (s: Shot): Pose => {
    const tall = tallness()
    const hero = s === shots.hero
    // Small landscape screens give the copy a bigger share of the width, so the model steps back and aside.
    // Below 1024px the copy sits under the model instead of beside it (see .beat in app.css).
    const stacked = w < 1024
    const tight = clamp01((1.7 - w / h) / 0.4) * (1 - tall)
    const back = 1 + tall * (hero ? 1.5 : 0.72) + tight * (hero ? 0.2 : stacked ? 0.62 : 0.3)
    const look = new THREE.Vector3(s.look[0], s.look[1], s.look[2] + s.at)
    const pos = new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2] + s.at).sub(look).multiplyScalar(back).add(look)
    const [sx, sy] = s.shift ?? [0, 0]
    const shift = stacked ? new THREE.Vector2(0, hero ? sy + tall * 0.06 : 0.21) : new THREE.Vector2(sx * (1 + tight * 0.18), sy)
    return { pos, look, shift, explode: s.explode ?? 0, plug: s.plug ?? 0 }
  }
  /** 0 on landscape screens, 1 on phones held upright. */
  const tallness = () => clamp01((1.25 - w / h) / 0.75)
  let tick = 0
  let nearest = ''
  const goal = (): Pose => {
    const y = window.scrollY
    let i = 0
    while (i < stops.length - 2 && y >= stops[i + 1].y) i++
    const a = stops[i]
    const b = stops[Math.min(i + 1, stops.length - 1)]
    const raw = b.y > a.y ? clamp01((y - a.y) / (b.y - a.y)) : 0
    const t = reduced ? Math.round(raw) : smooth(0.08, 0.92, raw)
    const near = raw < 0.5 ? a : b
    if (near.name !== nearest) {
      nearest = near.name
      if (near.shot.layer !== undefined) sim.layer = near.shot.layer
    }
    const p = read(a.shot)
    const q = read(b.shot)
    p.pos.lerp(q.pos, t)
    p.pos.y += Math.sin(t * Math.PI) * (b.shot.lift ?? 0)
    p.look.lerp(q.look, t)
    p.shift.lerp(q.shift, t)
    p.explode += (q.explode - p.explode) * t
    p.plug += (q.plug - p.plug) * smooth(0.35, 1, t)
    return p
  }

  let pose: Pose | null = null
  let started = false
  let speed = 0
  const from = { pos: new THREE.Vector3(-21, 4.2, 15), look: new THREE.Vector3(-4, 1, -3) }
  const right = new THREE.Vector3()

  const step = (dt: number, time: number) => {
    U.uTime.value = time
    U.uRoad.value += dt * 17
    U.uShock.value.z += dt
    if (started) intro.t += dt
    const g = goal()
    if (!pose) pose = g
    const k = reduced ? 1e3 : 5.5
    const before = pose.pos.clone()
    pose.pos.set(damp(pose.pos.x, g.pos.x, k, dt), damp(pose.pos.y, g.pos.y, k, dt), damp(pose.pos.z, g.pos.z, k, dt))
    pose.look.set(damp(pose.look.x, g.look.x, k, dt), damp(pose.look.y, g.look.y, k, dt), damp(pose.look.z, g.look.z, k, dt))
    pose.shift.lerp(g.shift, 1 - Math.exp(-k * dt))
    pose.explode = damp(pose.explode, g.explode, k * 0.8, dt)
    pose.plug = damp(pose.plug, g.plug, k * 0.8, dt)
    if (g.plug === 1 && pose.plug > 0.985) pose.plug = 1
    speed = damp(speed, clamp01(before.distanceTo(pose.pos) / Math.max(dt, 1e-3) / 90), 6, dt)
    chip.explode.v = pose.explode
    port.plug.v = pose.plug

    // Opening move: from grazing the board up to the full view of the name.
    const open = reduced ? 1 : 1 - Math.pow(1 - clamp01(intro.t / 3), 4)
    camera.position.copy(pose.pos)
    const look = right.copy(pose.look)
    if (open < 1) {
      camera.position.lerpVectors(from.pos, pose.pos, open)
      look.lerpVectors(from.look, pose.look, open)
    }
    camera.up.set(0, 1, 0)
    camera.lookAt(look)
    const lookZ = look.z
    const lookX = look.x
    if (!reduced) {
      drift.lerp(pointer, 1 - Math.exp(-3 * dt))
      camera.translateX(drift.x * 1.5)
      camera.translateY(drift.y * 1)
      camera.lookAt(lookX, look.y, lookZ)
    }
    camera.fov = 36 + speed * 12
    camera.setViewOffset(w, h, -pose.shift.x * w * open, pose.shift.y * h * open, w, h)

    const front = pose.look.z - 56
    const wanted = 70 + (Math.min(front, 70) - 70) * (reduced ? 1 : smooth(0, 1, clamp01(intro.t / 2.4)))
    U.uFront.value = reduced ? -1e4 : damp(U.uFront.value, wanted, intro.t < 2.6 ? 20 : 2.4, dt)
    // On a fast jump the board may still be assembling in the distance, but never around the subject.
    if (!reduced && intro.t > 2.6) U.uFront.value = Math.min(U.uFront.value, pose.look.z - 22)

    if (!reduced) {
      ray.setFromCamera(pointer, camera)
      if (ray.ray.intersectPlane(plane, hit)) U.uProbe.value.set(hit.x, hit.z)
    }

    key.position.set(lookX + 13, 34, lookZ + 14)
    key.target.position.set(lookX, 0, lookZ)
    viewer.copy(camera.position)
    flash.intensity = damp(flash.intensity, 0, 4, dt)
    const dusk = smooth(46, 16, Math.abs(lookZ - Z.car)) * (1 - clamp01(sim.readings.light / 70)) * 0.8
    scene.environmentIntensity = 0.62 * (1 - dusk)
    key.intensity = 2.3 * (1 - dusk)
    fog.density = 0.0145 / (1 + tallness() * 0.85)

    for (const q of zones) {
      const reach = q.reach ?? 40
      q.group.visible = camera.position.z > q.z - reach - 6 && camera.position.z < q.z + 100
      if (q.group.visible) q.update(dt, time)
    }
    board.cull(camera.position.z, 98 + tallness() * 40)
    // Shadows move slowly enough that every other frame is indistinguishable.
    renderer.shadowMap.needsUpdate = reduced || (tick ^= 1) === 1
    post.film.uniforms.uTime.value = time % 10
    post.film.uniforms.uSpeed.value = speed
    post.render(scene, camera)
  }

  // Frame pacing: if the machine is struggling, shed resolution before anything else.
  let frame = 0
  let last = 0
  let slow = 0
  let counted = 0
  let ceiling = Infinity
  let retryAt = 0
  const loop = (ms: number) => {
    frame = requestAnimationFrame(loop)
    const gap = ms - last
    last = ms
    step(Math.min(gap / 1000, 0.1), ms / 1000)
    if (gap < 200 && intro.t > 1.5) {
      slow += gap
      if (++counted === 50) {
        if (slow / 50 > 19.5 && ratio > 0.65) {
          ratio = Math.max(0.65, ratio * 0.85)
          // Do not climb straight back, but do try again later: the slowdown may have been another app.
          ceiling = ratio
          retryAt = ms + 9000
          resize()
        } else if (slow / 50 < 17.5 && ratio < best && (ratio < ceiling || ms > retryAt)) {
          ratio = Math.min(best, ratio * 1.1)
          resize()
        }
        slow = counted = 0
      }
    }
  }

  // Reduced motion: no loop. A still is rendered whenever something changes, and once more after it settles.
  let settle = 0
  const still = () => {
    for (let i = 0; i < 3; i++) step(1, performance.now() / 1000)
  }
  function wake() {
    if (!reduced || !started) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(still)
    window.clearTimeout(settle)
    settle = window.setTimeout(() => requestAnimationFrame(still), 1100)
  }

  const onPointer = (e: PointerEvent) => {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
  }
  resize()
  measure()
  window.addEventListener('pointermove', onPointer, { passive: true })
  window.addEventListener('resize', measure)
  const ro = new ResizeObserver(measure)
  ro.observe(document.body)
  if (reduced) {
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('sim', wake)
  }

  // Compile in parallel first, against the buffer the scene is drawn into.
  camera.position.set(0, 20, 30)
  renderer.setRenderTarget(post.target)
  await renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)
  opts.onProgress(0.6)

  // Draw every zone once behind the boot screen, so no shader or texture is first met mid-scroll.
  // One zone per frame keeps the boot animation moving.
  const culled: THREE.Object3D[] = []
  scene.traverse((o) => {
    if (o.frustumCulled) culled.push(o)
    o.frustumCulled = false
  })
  for (const [i, only] of zones.entries()) {
    zones.forEach((q) => (q.group.visible = q === only))
    only.update(0.016, 0)
    renderer.shadowMap.needsUpdate = true
    post.render(scene, camera)
    opts.onProgress(0.6 + (0.4 * (i + 1)) / zones.length)
    await new Promise((r) => setTimeout(r))
  }
  culled.forEach((o) => (o.frustumCulled = true))
  renderer.shadowMap.needsUpdate = true

  return {
    measure,
    start() {
      started = true
      last = performance.now()
      if (reduced) wake()
      else frame = requestAnimationFrame(loop)
    },
    shock(x, y) {
      if (reduced) return
      ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera)
      if (!ray.ray.intersectPlane(plane, hit)) return
      U.uShock.value.set(hit.x, hit.z, 0, 1)
      U.uShockColor.value.copy(PHOSPHOR)
    },
    dispose() {
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      ro.disconnect()
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', wake)
      window.removeEventListener('sim', wake)
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        for (const mat of [m.material].flat()) mat?.dispose()
      })
      post.dispose()
      renderer.dispose()
    },
  }
}
