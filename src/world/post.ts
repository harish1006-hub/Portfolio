import * as THREE from 'three'

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra })

const LEVELS = 5

/**
 * Scene, bloom and film response in as few full-size passes as possible.
 * The scene is antialiased and resolved once. Bloom is a dual-filter blur that starts at half size,
 * and one last pass combines everything, so integrated GPUs keep up.
 */
export class Post {
  readonly target: THREE.WebGLRenderTarget
  private readonly mips: THREE.WebGLRenderTarget[]
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  private readonly down = pass(
    { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
    `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
    vec3 tap(vec2 o){ vec3 c = min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.0)); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 1.5, l); } return c; }
    void main(){ gl_FragColor = vec4((tap(vec2(0.0)) * 4.0 + tap(vec2(1.0, 1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, -1.0))) / 8.0, 1.0); }`,
  )
  private readonly up = pass(
    { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
    `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv; vec3 t(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
    void main(){ gl_FragColor = vec4((t(-2.0, 0.0) + t(2.0, 0.0) + t(0.0, 2.0) + t(0.0, -2.0) + 2.0 * (t(-1.0, 1.0) + t(1.0, 1.0) + t(1.0, -1.0) + t(-1.0, -1.0))) / 12.0 * 0.92, 1.0); }`,
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
  )
  readonly film = pass(
    { tScene: { value: null }, tBloom: { value: null }, toneMappingExposure: { value: 1.12 }, uTime: { value: 0 }, uSpeed: { value: 0 } },
    `#include <tonemapping_pars_fragment>
    uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uTime; uniform float uSpeed; varying vec2 vUv;
    void main(){ vec2 c = vUv - 0.5; float r = dot(c, c);
      // Lens fringing grows with camera speed
      vec2 o = c * r * (0.006 + uSpeed * 0.05);
      vec3 col = vec3(texture2D(tScene, vUv - o).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv + o).b);
      col += texture2D(tBloom, vUv).rgb * 0.34;
      col = sRGBTransferOETF(vec4(ACESFilmicToneMapping(col), 1.0)).rgb;
      col *= 1.0 - r * 0.75;
      col += (fract(sin(dot(vUv * 917.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022;
      gl_FragColor = vec4(col, 1.0); }`,
  )

  constructor(private readonly renderer: THREE.WebGLRenderer, samples: number) {
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples })
    this.mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }))
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  setSize(w: number, h: number) {
    this.target.setSize(w, h)
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
  }

  private blit(material: THREE.Material, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene, this.camera)
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    const { renderer, mips, down, up, film, target } = this
    renderer.autoClear = true
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    // Every pass below covers its whole target or adds to it, so nothing needs clearing.
    renderer.autoClear = false
    let src = target
    mips.forEach((m, i) => {
      down.uniforms.tSrc.value = src.texture
      down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height)
      down.uniforms.uFirst.value = i ? 0 : 1
      this.blit(down, m)
      src = m
    })
    for (let i = LEVELS - 1; i > 0; i--) {
      up.uniforms.tSrc.value = mips[i].texture
      up.uniforms.uTexel.value.set(0.5 / mips[i].width, 0.5 / mips[i].height)
      this.blit(up, mips[i - 1])
    }
    film.uniforms.tScene.value = target.texture
    film.uniforms.tBloom.value = mips[0].texture
    this.blit(film, null)
  }

  dispose() {
    this.target.dispose()
    this.mips.forEach((m) => m.dispose())
    for (const m of [this.down, this.up, this.film]) m.dispose()
    this.quad.geometry.dispose()
  }
}
