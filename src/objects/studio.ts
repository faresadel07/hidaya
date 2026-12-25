import { ACESFilmicToneMapping, DirectionalLight, Mesh, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer, type Object3D, type Texture } from 'three'
import { steadyFor } from '../ui/calm'
import { light } from './light'

/** What moves a piece from outside: the lean of the phone or the finger, and the scroll of the page. */
export interface Sway {
  x: number
  y: number
}
export interface Piece {
  root: Object3D
  /** Distance and height of the eye, for a field of view of 26 degrees. */
  eye: [x: number, y: number, z: number]
  look?: [x: number, y: number, z: number]
  /** How much of the width of a square view the piece needs. */
  wide?: number
  /** Moves the piece on. Returns false when nothing changed and the last picture still holds. */
  step(time: number, dt: number, sway: Sway): boolean
}
interface View {
  canvas: HTMLCanvasElement
  pen: CanvasRenderingContext2D
  scene: Scene
  camera: PerspectiveCamera
  piece: Piece
  shown: boolean
  fresh: boolean
  /** Small pictures on a busy screen take turns, large ones get every frame. */
  calm: boolean
  drawn: () => void
}

let renderer: WebGLRenderer | null = null
let room: Promise<Texture> | null = null
const views = new Set<View>()
const sway: Sway = { x: 0, y: 0 }
const aim: Sway = { x: 0, y: 0 }
let frame = 0
let last = 0
let turn = 0

/** A renderer with nothing on it yet. */
export const bare = () => new WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true, powerPreference: 'low-power' })

function open(): WebGLRenderer {
  if (renderer) return renderer
  const r = bare()
  r.toneMapping = ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.debug.checkShaderErrors = import.meta.env.DEV
  r.shadowMap.enabled = true
  r.shadowMap.type = PCFShadowMap
  r.setClearColor(0, 0)
  r.setSize(2, 2, false)
  r.setScissorTest(true)
  renderer = r
  room = light(r)
  // The browser may take the context back; the drawn pictures stay, and the next visit starts anew.
  r.domElement.addEventListener('webglcontextlost', () => {
    renderer = null
    room = null
    for (const v of views) v.shown = false
  })
  return r
}

function lean(e: DeviceOrientationEvent) {
  if (e.gamma === null || e.beta === null) return
  aim.x = Math.max(-1, Math.min(1, e.gamma / 28))
  aim.y = Math.max(-1, Math.min(1, (e.beta - 42) / 34))
}

function draw(v: View) {
  const r = renderer
  if (!r) return
  const { width, height } = v.canvas
  if (!width || !height) return
  // One surface serves all: it only grows, and each piece uses its own corner of it.
  const size = r.domElement
  if (size.width < width || size.height < height) r.setSize(Math.max(size.width, width), Math.max(size.height, height), false)
  r.setViewport(0, 0, width, height)
  r.setScissor(0, 0, width, height)
  r.render(v.scene, v.camera)
  v.pen.clearRect(0, 0, width, height)
  v.pen.drawImage(size, 0, size.height - height, width, height, 0, 0, width, height)
  if (!v.fresh) return
  v.fresh = false
  v.drawn()
}

function loop(now: number) {
  frame = 0
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
  last = now
  const ease = 1 - Math.exp(-dt * 7)
  sway.x += (aim.x - sway.x) * ease
  sway.y += (aim.y - sway.y) * ease
  const seen = [...views].filter((v) => v.shown)
  const small = seen.filter((v) => v.calm)
  turn++
  // While a finger scrolls or a screen moves, the small ones hold their picture.
  const busy = steadyFor() > 0
  for (const v of seen) {
    if (busy && v.calm && !v.fresh) continue
    const mine = !v.calm || v.fresh || small[turn % Math.max(2, small.length)] === v
    const changed = v.piece.step(now / 1000, v.calm ? dt * Math.max(2, small.length) : dt, sway)
    if (mine && (changed || v.fresh)) draw(v)
  }
  if (seen.length) frame = requestAnimationFrame(loop)
}
const wake = () => {
  if (!frame && document.visibilityState === 'visible') {
    last = performance.now()
    frame = requestAnimationFrame(loop)
  }
}
const nap = () => {
  if (document.visibilityState === 'visible') wake()
  else {
    cancelAnimationFrame(frame)
    frame = 0
  }
}

/** Leans every piece on show towards a point, each axis from -1 to 1. */
export const lookTo = (x: number, y: number) => {
  aim.x = x
  aim.y = y
}

/** Puts a piece on a canvas. Throws when the device cannot draw it, so that the page keeps its drawing. */
export async function show(canvas: HTMLCanvasElement, piece: Piece, calm: boolean, drawn: () => void): Promise<() => void> {
  const r = open()
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('no canvas')
  const scene = new Scene()
  scene.environment = await room
  const sun = new DirectionalLight('#fff2dc', 2.1)
  sun.position.set(-2.2, 4.4, 4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 12 })
  sun.shadow.radius = 5
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  scene.add(sun, piece.root)
  const camera = new PerspectiveCamera(26, 1, 0.5, 30)
  camera.position.set(...piece.eye)
  camera.lookAt(...(piece.look ?? [0, 0, 0]))
  const view: View = { canvas, pen, scene, camera, piece, shown: false, fresh: true, calm, drawn }

  const fit = () => {
    const sharp = Math.min(window.devicePixelRatio, calm ? 2.5 : 2)
    const [w, h] = [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)]
    if (!w || !h || (w === canvas.width && h === canvas.height)) return
    canvas.width = w
    canvas.height = h
    camera.aspect = w / h
    // The eye steps back on a narrow canvas, so the piece always fits.
    camera.zoom = Math.min(1, camera.aspect / (piece.wide ?? 1))
    camera.updateProjectionMatrix()
    view.fresh = true
  }
  fit()
  await r.compileAsync(scene, camera)
  const size = new ResizeObserver(fit)
  size.observe(canvas)
  const sight = new IntersectionObserver(([e]) => {
    view.shown = e.isIntersecting && !!renderer
    if (view.shown) wake()
  })
  sight.observe(canvas)
  if (!views.size) {
    window.addEventListener('deviceorientation', lean)
    document.addEventListener('visibilitychange', nap)
  }
  views.add(view)
  return () => {
    size.disconnect()
    sight.disconnect()
    views.delete(view)
    if (!views.size) {
      window.removeEventListener('deviceorientation', lean)
      document.removeEventListener('visibilitychange', nap)
    }
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.geometry.dispose()
      // The materials themselves are not disposed of: their compiled programs would go with them, and building those again
      // on every visit stops the whole page for a moment.
      for (const m of [o.material].flat()) m.map?.dispose()
    })
    sun.dispose()
  }
}
