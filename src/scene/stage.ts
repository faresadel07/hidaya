import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DepthTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial,
  NoToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, RedFormat, RepeatWrapping, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type IUniform,
} from 'three'
import { palette, sky } from '../lib/sky'
import { build, FACADE, WATER } from './build'
import {
  BIRD_FRAGMENT, BIRD_VERTEX, GLOW_FRAGMENT, GLOW_VERTEX, MOSQUE_FRAGMENT, MOSQUE_VERTEX, SKY_FRAGMENT, SKY_VERTEX, WATER_FRAGMENT, WATER_VERTEX,
} from './shaders'

/** Where the camera stands. It is always level, so walls stay upright as in architectural photography. */
interface Shot {
  x: number
  y: number
  z: number
  /** Radians to the left. */
  yaw: number
  /** Height of the horizon on screen, from the bottom. */
  horizon: number
  /** Half width in metres that must fit, `at` this distance. */
  half: number
  at: number
  /** The least half height to show there, for wide screens. */
  tall: number
}
export type ShotName = 'court' | 'gate' | 'arcade' | 'pool' | 'roof'
const SHOTS: Record<ShotName, Shot> = {
  court: { x: 0, y: 3.4, z: 23, yaw: 0, horizon: 0.3, half: 21.5, at: 61, tall: 30 },
  gate: { x: 0, y: 2.6, z: 42, yaw: 0, horizon: 0.3, half: 5.4, at: 14, tall: 7.5 },
  arcade: { x: 24.1, y: 2.3, z: 17.3, yaw: 0.15, horizon: 0.36, half: 3.3, at: 9, tall: 5 },
  pool: { x: 2.6, y: 1.75, z: 15.5, yaw: 0.1, horizon: 0.42, half: 11, at: 32, tall: 14 },
  roof: { x: 5, y: 17, z: 6, yaw: 0.1, horizon: 0.24, half: 15, at: 46, tall: 22 },
}
const KEYS = ['x', 'y', 'z', 'yaw', 'horizon', 'half', 'at', 'tall'] as const

export interface Control {
  shot(name: ShotName): void
  /** How far the page over the scene is scrolled, 0 to 1. */
  scroll(v: number): void
  /** Horizontal place of the subject on screen, -1 to 1. */
  centre(v: number): void
  /** Size on the page, in its pixels. */
  size(width: number, height: number): void
  /** Where a mouse is across the window, -1 to 1. */
  lean(v: number): void
  /** A finger came down: full pace again. */
  touch(): void
  wake(): void
  destroy(): void
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function grainTexture() {
  const n = 128
  const data = new Uint8Array(n * n)
  let seed = 7
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const t = new DataTexture(data, n, n, RedFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.minFilter = t.magFilter = LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}
function doves() {
  const g = new InstancedBufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0.55, 0.09, 0, 0, -0.09, 0, 0, 0.09, 0, 0, 0, 0, -0.6, -0.09, 0, 0, 0.05, 0, 0.22, 1, 0, -0.18, 0.05, 0, -0.2, -0.05, 0, 0.22, -0.05, 0, -0.2, -1, 0, -0.18]), 3))
  const n = 22
  const path = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) path.set([(i % 7) * 0.17 + Math.floor(i / 7) * 2.1 + ((i * 37) % 10) * 0.03, 13 + ((i * 13) % 9), 19 + ((i * 29) % 13), Math.floor(i / 7) * 0.5], i * 4)
  g.setAttribute('path', new InstancedBufferAttribute(path, 4))
  g.instanceCount = n
  return g
}

/** What the scene has to ask of the page. It may live in a worker, so it never touches the page itself. */
export interface Host {
  still(): boolean
  steady(): boolean
  hidden(): boolean
  /** Pixels of the screen to one of the page. */
  sharp: number
  width: number
  height: number
  /** The first picture is there, or the graphics chip was taken away. */
  show(on: boolean): void
}

/** Starts the living scene. Throws when the device has no WebGL 2. */
export async function createStage(canvas: HTMLCanvasElement | OffscreenCanvas, { still, steady, hidden, show, ...host }: Host, first: ShotName): Promise<Control> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'low-power' })
  renderer.toneMapping = NoToneMapping
  renderer.autoClear = false
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.info.autoReset = true

  const grain = grainTexture()
  const depth = new DepthTexture(2048, 2048)
  const shade = new WebGLRenderTarget(2048, 2048, { depthTexture: depth })
  const mirror = new WebGLRenderTarget(4, 4, { samples: 0 })
  const v3 = () => new Vector3()
  const u = {
    res: { value: new Vector2(1, 1) }, time: { value: 0 }, alt: { value: 0 }, moon: { value: 0.5 }, scale: { value: 1 }, night: { value: 0 }, lamp: { value: 0 }, haze: { value: 0.006 }, high: { value: 1 }, lens: { value: 1 },
    horizon: { value: new Vector2(0.3, 0) }, top: { value: v3() }, mid: { value: v3() }, low: { value: v3() }, light: { value: v3() }, sun: { value: new Vector3(0, 1, 0) },
    grain: { value: grain }, shade: { value: depth }, shadeAt: { value: new Matrix4() }, mirror: { value: mirror.texture },
  }
  const [skyOrb, sceneOrb] = [{ value: new Vector2(0.5, 0.3) }, { value: new Vector2(0.5, 0.3) }]
  const material = (vertexShader: string, fragmentShader: string, more: Record<string, IUniform> = {}, rest = {}) =>
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...u, orb: sceneOrb, ...more }, toneMapped: false, ...rest })

  const { mosque, glows, floating, afloat } = build()
  const scene = new Scene()
  scene.matrixWorldAutoUpdate = true
  const add = <T extends Mesh | Points>(o: T, order: number) => {
    o.frustumCulled = false
    o.renderOrder = order
    scene.add(o)
    return o
  }
  const cover = new BufferGeometry()
  cover.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  add(new Mesh(cover, material(SKY_VERTEX, SKY_FRAGMENT, { orb: skyOrb }, { depthTest: false, depthWrite: false })), 0)
  const stone = material(MOSQUE_VERTEX, MOSQUE_FRAGMENT, {}, { side: DoubleSide })
  const building = add(new Mesh(mosque, stone), 1)
  const lanterns = add(new InstancedMesh(floating, stone, afloat.length), 2)
  afloat.forEach(([x, , z], i) => lanterns.setMatrixAt(i, new Matrix4().makeTranslation(x, WATER, z)))
  const water = add(new Mesh(new PlaneGeometry(10.4, 41).rotateX(-Math.PI / 2).translate(0, WATER, -6.5), material(WATER_VERTEX, WATER_FRAGMENT)), 3)
  const birds = add(new Mesh(doves(), material(BIRD_VERTEX, BIRD_FRAGMENT, {}, { side: DoubleSide, transparent: true, depthWrite: false })), 4)
  const halo = new BufferGeometry()
  {
    const n = glows.length / 4
    const [pos, size] = [new Float32Array((n + afloat.length) * 3), new Float32Array(n + afloat.length)]
    for (let i = 0; i < n; i++) {
      pos.set(glows.subarray(i * 4, i * 4 + 3), i * 3)
      size[i] = glows[i * 4 + 3] * 1.5
    }
    afloat.forEach(([x, , z], i) => {
      pos.set([x, 0.25, z], (n + i) * 3)
      size[n + i] = 0.9
    })
    halo.setAttribute('position', new BufferAttribute(pos, 3))
    halo.setAttribute('size', new BufferAttribute(size, 1))
  }
  add(new Points(halo, material(GLOW_VERTEX, GLOW_FRAGMENT, {}, { transparent: true, depthWrite: false, blending: AdditiveBlending })), 5)

  const camera = new PerspectiveCamera(50, 1, 0.3, 420)
  const below = new PerspectiveCamera(50, 1, 0.3, 420)
  const lightEye = new OrthographicCamera(-46, 46, 46, -46, 1, 190)
  const depthOnly = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false })

  const now = { ...SHOTS[first] }
  const speed = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<(typeof KEYS)[number], number>
  let shot = SHOTS[first]
  // The first sight of the courtyard is a slow step forward.
  if (!still()) now.z += 9
  const orb = { ...sky.get() }
  const flow = { scroll: 0, toScroll: 0, centre: 0, toCentre: 0, lean: 0, toLean: 0 }
  let ratio = Math.min(host.sharp || 1, 1.75)
  let [frame, last, seen, slow, turn] = [0, 0, 0, 0, 0]
  let [dirty, lost, over, mirrored] = [true, false, false, true]
  let shadowKey = ''
  let [wide, high] = [host.width, host.height]
  let shown = false

  const size = () => {
    const [pw, ph] = [Math.max(1, Math.round(wide * ratio)), Math.max(1, Math.round(high * ratio))]
    if (canvas.width === pw && canvas.height === ph) return
    renderer.setPixelRatio(1)
    renderer.setSize(pw, ph, false)
    mirror.setSize(Math.max(2, pw >> 1), Math.max(2, ph >> 1))
  }
  /** Lens shift instead of tilt: the horizon moves on screen and verticals stay parallel. */
  const aim = (cam: PerspectiveCamera, horizon: number, y: number, asp: number, half: number) => {
    cam.position.set(now.x + flow.lean * 1.1, y, now.z - flow.scroll * 5)
    cam.rotation.set(0, now.yaw - flow.lean * 0.015, 0)
    const p = 1 / half
    const [near, far] = [0.3, 420]
    cam.projectionMatrix.set(p / asp, 0, -flow.centre, 0, 0, p, -(horizon * 2 - 1), 0, 0, 0, -(far + near) / (far - near), (-2 * far * near) / (far - near), 0, 0, -1, 0)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  const castShadows = () => {
    const s = u.sun.value
    const key = `${s.x.toFixed(2)},${s.y.toFixed(2)},${s.z.toFixed(2)}`
    if (key === shadowKey) return
    shadowKey = key
    const middle = new Vector3(0, 6, FACADE + 22)
    lightEye.position.copy(middle).addScaledVector(s, 95)
    lightEye.lookAt(middle)
    lightEye.updateMatrixWorld()
    lightEye.updateProjectionMatrix()
    u.shadeAt.value.multiplyMatrices(lightEye.projectionMatrix, lightEye.matrixWorldInverse)
    for (const o of scene.children) o.visible = o === building
    scene.overrideMaterial = depthOnly
    renderer.setRenderTarget(shade)
    renderer.clear()
    renderer.render(scene, lightEye)
    scene.overrideMaterial = null
    for (const o of scene.children) o.visible = true
  }

  const paint = (t: number, dt: number, calm: boolean, held: boolean) => {
    size()
    const target = sky.get()
    const ease = (rate: number) => (calm || !last ? 1 : 1 - Math.exp(-dt * rate))
    for (const k of ['alt', 'x', 'y'] as const) orb[k] += (target[k] - orb[k]) * ease(11)
    orb.evening = target.evening
    orb.moon = target.moon
    // A critically damped spring that keeps its speed when the destination changes.
    const steps = Math.max(1, Math.ceil(dt / 0.02))
    for (const k of KEYS) {
      if (calm) {
        now[k] = shot[k]
        speed[k] = 0
      } else
        for (let i = 0; i < steps; i++) {
          const h = dt / steps
          speed[k] += ((shot[k] - now[k]) * 15 - speed[k] * 7.75) * h
          now[k] += speed[k] * h
        }
    }
    flow.scroll += (flow.toScroll - flow.scroll) * ease(9)
    flow.centre += (flow.toCentre - flow.centre) * ease(6)
    flow.lean += (flow.toLean - flow.lean) * ease(3)

    const p = palette(orb.alt, orb.evening)
    const [w, h] = [canvas.width, canvas.height]
    const asp = w / h
    const night = 1 - smooth(-13, -3, orb.alt)
    u.time.value = (t / 1000) % 3600
    u.alt.value = orb.alt
    u.moon.value = orb.moon
    u.night.value = night
    u.lamp.value = 0.1 + 0.9 * (1 - smooth(-3, 9, orb.alt))
    u.haze.value = 0.0052 + 0.0022 * (1 - smooth(4, 24, Math.abs(orb.alt)))
    u.top.value.set(...p.top)
    u.mid.value.set(...p.mid)
    u.low.value.set(...p.low)
    u.light.value.set(...p.light)
    // Low sun stands behind the mosque; as it climbs it comes round to light the front.
    const side = Math.max(-1, Math.min(1, (orb.x - 0.5) * 2))
    const climb = night > 0.5 ? 0.62 : Math.max(0.1, Math.min(1.05, (orb.alt * Math.PI) / 180))
    const front = night > 0.5 ? 0.5 : -0.75 + 1.45 * smooth(5, 26, orb.alt)
    u.sun.value.set(side * 0.95 + 0.001, Math.tan(climb), front).normalize()
    u.high.value = orb.alt > 1 || night > 0.5 ? 1 : 0

    const horizon = now.horizon + flow.scroll * 0.13
    const half = Math.max(now.half / asp, now.tall) / now.at
    u.lens.value = 1 / half
    aim(camera, horizon, now.y, asp, half)
    aim(below, 1 - horizon, 2 * WATER - now.y, asp, half)
    castShadows()

    skyOrb.value.set(orb.x, orb.y)
    if (mirrored && (dirty || (!held && turn++ % 2 === 0))) {
      u.res.value.set(mirror.width, mirror.height)
      u.scale.value = ratio / 2
      u.horizon.value.set(horizon, 2 * horizon - 1)
      sceneOrb.value.set(orb.x, orb.y + 2 * horizon - 1)
      water.visible = birds.visible = false
      renderer.setRenderTarget(mirror)
      renderer.clear()
      renderer.render(scene, below)
      water.visible = true
    }
    birds.visible = night < 0.98
    u.res.value.set(w, h)
    u.scale.value = ratio
    u.horizon.value.set(horizon, 0)
    sceneOrb.value.set(orb.x, orb.y)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(scene, camera)
  }

  const moving = () => {
    const target = sky.get()
    return (
      (['alt', 'x', 'y'] as const).some((k) => Math.abs(target[k] - orb[k]) > 0.0006) ||
      KEYS.some((k) => Math.abs(shot[k] - now[k]) > 0.004) ||
      Math.abs(flow.toScroll - flow.scroll) + Math.abs(flow.toCentre - flow.centre) + Math.abs(flow.toLean - flow.lean) > 0.003
    )
  }
  // Every screen refresh gets a picture. A device that cannot keep up gives way step by step: sharpness first, then the reflection,
  // then every second refresh, always at an even beat, because an uneven one is what the eye reads as stuttering.
  let [beat, every, tick, touched] = [16.7, 1, 0, performance.now()]
  const giveWay = () => {
    if (ratio > 1) ratio = Math.max(1, ratio * 0.8)
    else if (mirrored) mirrored = false
    else if (ratio > 0.75) ratio = 0.75
    else every = 2
  }
  // A worker is never made to wait for the graphics chip, and pictures it asks for too soon would queue up in front of
  // everything the page wants to show. So the next one is asked for only when the last is finished.
  const gl = renderer.getContext() as WebGL2RenderingContext
  let mark: WebGLSync | null = null
  const drawing = () => {
    if (!mark) return false
    if (gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) return true
    gl.deleteSync(mark)
    mark = null
    return false
  }
  const draw = (t: number) => {
    frame = 0
    if (lost || over || hidden()) return
    if (drawing()) return ask()
    const gap = t - seen
    seen = t
    // The shortest refresh this screen gives: 120 or 60 a second, or 30 while it saves power.
    if (gap > 4) beat = Math.min(Math.max(16.7, gap), beat * 1.002)
    const calm = still()
    if (gap < 1500 && !dirty && !calm) {
      slow = Math.max(0, slow + (gap > beat * 5 ? 4 : gap > beat * 1.6 ? 1 : -0.34))
      if (slow > 12) {
        slow = 0
        giveWay()
      }
    }
    const busy = moving()
    // The weakest devices hold the picture while a finger moves something; the others only rest the reflection.
    const held = steady()
    // Left alone for a while, half the pictures are enough, and the battery lasts.
    const pace = Math.max(every, !busy && t - touched > 12_000 && beat < 20 ? 2 : 1)
    if (dirty || ((busy || !calm) && !(held && every > 1) && ++tick % pace === 0)) {
      paint(t, Math.min(t - last, 100) / 1000, calm, held)
      mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      last = t
      dirty = false
      if (!shown) show((shown = true))
    } else if (held && every > 1) last = t
    if (!calm || moving()) ask()
  }
  const ask = () => {
    if (!frame && !over) frame = requestAnimationFrame(draw)
  }
  const nudge = () => {
    dirty = true
    ask()
  }
  const onLost = (e: { preventDefault(): void }) => {
    e.preventDefault()
    lost = true
    show((shown = false))
  }
  const onBack = () => {
    lost = false
    mark = null
    shadowKey = ''
    nudge()
  }

  // The reflection needs its own versions of the shaders. All are built in the background, so the page never waits.
  renderer.setRenderTarget(mirror)
  const reflected = renderer.compileAsync(scene, below)
  renderer.setRenderTarget(null)
  await reflected
  await renderer.compileAsync(scene, camera)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onBack)
  const unsubscribe = sky.subscribe(ask)
  ask()
  return {
    shot(name) {
      shot = SHOTS[name]
      ask()
    },
    scroll(v) {
      flow.toScroll = v
      ask()
    },
    centre(v) {
      flow.toCentre = v
      ask()
    },
    size(w, h) {
      if (w === wide && h === high) return
      wide = w
      high = h
      nudge()
    },
    lean(v) {
      flow.toLean = v
      ask()
    },
    touch() {
      touched = performance.now()
    },
    wake: nudge,
    destroy() {
      over = true
      cancelAnimationFrame(frame)
      unsubscribe()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onBack)
      for (const g of [mosque, floating, halo, cover]) g.dispose()
      for (const target of [shade, mirror]) target.dispose()
      renderer.dispose()
    },
  }
}
