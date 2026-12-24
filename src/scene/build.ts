import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Matrix4, Path, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** What a surface is made of. The shader reads this number from every vertex, so the whole mosque is one draw call. */
export const STONE = 0
export const TILE = 1
export const GOLD = 2
export const WINDOW = 3
export const PLASTER = 4
export const FLOOR = 5
export const LEAF = 6
export const METAL = 7
export const FLAME = 8

/** Sizes in metres. The courtyard runs along z, from the gate (+) to the prayer hall (-). */
export const BAY = 5
export const SIDE = 20
export const FACADE = -38
export const GATE = 26
export const WATER = -0.12
export const LAMP_Y = 4.3

class Pile {
  parts: BufferGeometry[] = []
  add(g: BufferGeometry, kind: number, x = 0, y = 0, z = 0, turn = 0, flip = false) {
    let part = g.index ? g.toNonIndexed() : g.clone()
    for (const name of Object.keys(part.attributes)) if (!['position', 'normal', 'uv'].includes(name)) part.deleteAttribute(name)
    const m = new Matrix4().makeRotationY(turn).setPosition(x, y, z)
    part = part.applyMatrix4(m)
    if (flip) mirror(part)
    part.setAttribute('kind', new BufferAttribute(new Float32Array(part.attributes.position.count).fill(kind), 1))
    part.clearGroups()
    this.parts.push(part)
  }
  /** The same piece on both sides of the courtyard. */
  pair(g: BufferGeometry, kind: number, x: number, y: number, z: number, turn = 0) {
    this.add(g, kind, x, y, z, turn)
    this.add(g, kind, x, y, z, turn, true)
  }
  box(kind: number, w: number, h: number, d: number, x: number, y: number, z: number, both = false) {
    const g = new BoxGeometry(w, h, d)
    // Tiles and stones are measured in metres, not stretched over each face.
    const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv]
    for (let i = 0; i < p.count; i++) {
      const [ax, ay] = [Math.abs(n.getX(i)), Math.abs(n.getY(i))]
      uv.setXY(i, ax > 0.5 ? p.getZ(i) : p.getX(i), ay > 0.5 ? p.getZ(i) : p.getY(i) + h / 2)
    }
    if (both) this.pair(g, kind, x, y + h / 2, z)
    else this.add(g, kind, x, y + h / 2, z)
  }
}
function mirror(g: BufferGeometry) {
  g.scale(-1, 1, 1)
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.attributes[name]
    const n = a.itemSize
    const data = a.array as Float32Array
    for (let i = 0; i < data.length; i += n * 3)
      for (let k = 0; k < n; k++) [data[i + n + k], data[i + 2 * n + k]] = [data[i + 2 * n + k], data[i + n + k]]
  }
}

/** A pointed arch, from its foot on the left to its foot on the right. */
function arch<T extends Path>(p: T, w: number, h: number, x = 0, y = 0): T {
  const [r, s] = [w / 2, h - w * 0.68]
  p.moveTo(x - r, y)
  p.lineTo(x - r, y + s)
  p.bezierCurveTo(x - r, y + s + (h - s) * 0.52, x - r * 0.52, y + h - (h - s) * 0.17, x, y + h)
  p.bezierCurveTo(x + r * 0.52, y + h - (h - s) * 0.17, x + r, y + s + (h - s) * 0.52, x + r, y + s)
  p.lineTo(x + r, y)
  p.closePath()
  return p
}
const solid = (s: Shape, depth: number, curveSegments = 9) => new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments })
const rect = (w: number, h: number, x = 0, y = 0) => {
  const s = new Shape()
  s.moveTo(x - w / 2, y)
  s.lineTo(x + w / 2, y)
  s.lineTo(x + w / 2, y + h)
  s.lineTo(x - w / 2, y + h)
  s.closePath()
  return s
}
function pierced(w: number, h: number, depth: number, holes: [w: number, h: number, x: number, y?: number][]) {
  const s = rect(w, h)
  for (const [hw, hh, x, y = 0.001] of holes) s.holes.push(arch(new Path(), hw, hh, x, y))
  return solid(s, depth)
}
const filled = (w: number, h: number, depth: number) => solid(arch(new Shape(), w, h), depth)
/** The raised moulding that follows an arch. */
function band(w: number, h: number, thick: number, depth: number) {
  const s = arch(new Shape(), w + thick * 2, h + thick * 1.25)
  s.holes.push(arch(new Path(), w, h, 0, 0.001))
  return solid(s, depth)
}
function frame(w: number, h: number, thick: number, depth: number) {
  const s = rect(w, h)
  const hole = new Path()
  const [iw, ih] = [w / 2 - thick, h - thick]
  hole.moveTo(-iw, 0.001)
  hole.lineTo(iw, 0.001)
  hole.lineTo(iw, ih)
  hole.lineTo(-iw, ih)
  hole.closePath()
  s.holes.push(hole)
  return solid(s, depth)
}
/** Tiles wrapped round a shaft keep their size in metres. */
function wrapped(g: BufferGeometry, r: number, h: number) {
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(4, Math.round(r * 6)), uv.getY(i) * h * 1.02)
  return g
}
const lathe = (pts: [number, number][], n: number) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n)

/** An onion-shouldered dome: it swells a little above its drum, then closes in a point. */
function domeShape(r: number, h: number, n = 40, steps = 22) {
  const pts: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const swell = 1 + 0.075 * Math.sin(Math.min(1, t * 2.4) * Math.PI)
    const body = Math.pow(Math.max(0, 1 - Math.pow(t, 2.15)), 0.62)
    pts.push([Math.max(0.001, r * swell * body), h * t])
  }
  const g = lathe(pts, n)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(r * 5.4), uv.getY(i) * h * 0.85)
  return g
}
function finial(p: Pile, x: number, y: number, z: number, s: number) {
  p.add(lathe([[0.22 * s, 0], [0.09 * s, 0.5 * s], [0.34 * s, 0.85 * s], [0.09 * s, 1.2 * s], [0.22 * s, 1.5 * s], [0.05 * s, 1.75 * s], [0.04 * s, 2.3 * s]], 10), GOLD, x, y, z)
  const crescent = new TorusGeometry(0.42 * s, 0.075 * s, 6, 22, Math.PI * 1.62)
  crescent.rotateZ(Math.PI / 2 + Math.PI * 0.19)
  p.add(crescent, GOLD, x, y + 2.68 * s, z)
}

/** Stepped merlons along the top of a wall. */
function crest(p: Pile, from: number, to: number, y: number, z: number, size = 0.9) {
  const s = new Shape()
  const u = size / 6
  for (const [i, [a, b]] of ([[-2.4, 0], [-2.4, 2], [-1.6, 2], [-1.6, 4], [-0.8, 4], [0, 6.4], [0.8, 4], [1.6, 4], [1.6, 2], [2.4, 2], [2.4, 0]] as const).entries()) {
    if (i) s.lineTo(a * u, b * u)
    else s.moveTo(a * u, b * u)
  }
  s.closePath()
  const g = solid(s, 0.28)
  const n = Math.round((to - from) / size)
  for (let i = 0; i < n; i++) p.add(g, STONE, from + ((i + 0.5) * (to - from)) / n, y, z)
}

function minaret(p: Pile, x: number, z: number) {
  const pair = (g: BufferGeometry, kind: number, y: number, turn = 0) => p.pair(g, kind, x, y, z, turn)
  const w = 4.4
  p.box(STONE, w, 14, w, x, 0, z, true)
  for (const y of [5.2, 13.2]) p.box(TILE, w + 0.14, 0.8, w + 0.14, x, y, z, true)
  p.box(STONE, w + 0.5, 0.35, w + 0.5, x, 14, z, true)
  pair(filled(1.5, 5, 0.1), WINDOW, 7, 0)
  p.parts.at(-1)!.translate(0, 0, w / 2)
  p.parts.at(-2)!.translate(0, 0, w / 2)
  pair(band(1.5, 5, 0.28, 0.22), STONE, 7)
  p.parts.at(-1)!.translate(0, 0, w / 2)
  p.parts.at(-2)!.translate(0, 0, w / 2)

  const oct = (r: number, h: number, r2 = r) => new CylinderGeometry(r2, r, h, 8, 1).rotateY(Math.PI / 8).translate(0, h / 2, 0)
  const flat = (g: BufferGeometry) => {
    const f = g.toNonIndexed()
    f.computeVertexNormals()
    return f
  }
  pair(flat(oct(2.2, 1.4, 1.85)), STONE, 14.35)
  pair(flat(oct(1.85, 8.2)), STONE, 15.75)
  pair(wrapped(flat(oct(1.93, 0.9)), 1.93, 0.9), TILE, 17)
  pair(wrapped(flat(oct(1.93, 0.9)), 1.93, 0.9), TILE, 22.2)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const g = filled(0.72, 3, 0.08).rotateY(a).translate(Math.sin(a) * 1.7, 0, Math.cos(a) * 1.7)
    pair(g, WINDOW, 18.5)
  }
  const balcony = (y: number, r: number, n: number) => {
    // Corbels in tiers, each stepping out over the one below.
    for (let t = 0; t < 4; t++) {
      const rt = r + t * 0.24
      pair(lathe([[r - 0.1, 0], [rt + 0.18, 0.3], [rt + 0.2, 0.36]], 32), STONE, y + t * 0.33)
      const tooth = new CylinderGeometry(0.17, 0.03, 0.34, 5).translate(0, 0.17, 0)
      for (let i = 0; i < n; i++) {
        const a = ((i + (t % 2) / 2) / n) * Math.PI * 2
        pair(tooth.clone().translate(Math.sin(a) * (rt + 0.14), 0, Math.cos(a) * (rt + 0.14)), PLASTER, y + t * 0.33)
      }
    }
    const R = r + 0.98
    pair(new CylinderGeometry(R, R, 0.2, 32).translate(0, 0.1, 0), STONE, y + 1.34)
    const post = new CylinderGeometry(0.05, 0.05, 0.85, 5).translate(0, 0.42, 0)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2
      pair(post.clone().translate(Math.sin(a) * (R - 0.08), 0, Math.cos(a) * (R - 0.08)), STONE, y + 1.54)
    }
    pair(new TorusGeometry(R - 0.08, 0.07, 5, 32).rotateX(Math.PI / 2), STONE, y + 2.38)
  }
  balcony(23.9, 1.85, 18)
  pair(new CylinderGeometry(1.32, 1.4, 6.2, 20).translate(0, 3.1, 0), STONE, 25.4)
  for (const y of [27.4, 30.2]) pair(wrapped(new CylinderGeometry(1.44, 1.44, 0.95, 20, 1, true), 1.44, 0.95).translate(0, 0.47, 0), TILE, y)
  balcony(31.2, 1.34, 14)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    pair(new CylinderGeometry(0.11, 0.13, 2.6, 8).translate(Math.sin(a) * 0.95, 1.3, Math.cos(a) * 0.95), STONE, 32.7)
  }
  pair(new CylinderGeometry(0.5, 0.5, 2.5, 10).translate(0, 1.25, 0), FLAME, 32.7)
  pair(new CylinderGeometry(1.3, 1.16, 0.4, 20).translate(0, 0.2, 0), STONE, 35.2)
  pair(domeShape(1.12, 2.7, 24, 14), GOLD, 35.6)
  finial(p, x, 38.2, z, 0.62)
  finial(p, -x, 38.2, z, 0.62)
}

function lantern(p: Pile, x: number, y: number, z: number, s = 1, chain = 1.4, both = true) {
  const g6 = (r1: number, r2: number, h: number, at: number) => new CylinderGeometry(r1 * s, r2 * s, h * s, 6).translate(0, at * s, 0)
  const put = (g: BufferGeometry, k: number) => (both ? p.pair(g, k, x, y, z) : p.add(g, k, x, y, z))
  put(g6(0.3, 0.2, 0.62, 0), FLAME)
  put(g6(0.06, 0.36, 0.34, 0.48), METAL)
  put(g6(0.24, 0.12, 0.14, -0.38), METAL)
  put(g6(0.34, 0.34, 0.05, 0.31), METAL)
  if (chain) put(new CylinderGeometry(0.018, 0.018, chain, 4).translate(0, 0.6 * s + chain / 2, 0), METAL)
}

function arcades(p: Pile, glows: number[]) {
  const from = FACADE + 3
  const n = Math.round((GATE - from) / BAY)
  const height = 7.6
  const holes = Array.from({ length: n }, (_, i): [number, number, number] => [3.5, 5.7, (i + 0.5) * BAY - (n * BAY) / 2])
  const mid = from + (n * BAY) / 2
  const face = pierced(n * BAY, height, 0.9, holes)
  // Turned to face the courtyard.
  p.pair(face, STONE, -SIDE, 0, mid, Math.PI / 2)
  p.box(TILE, 0.12, 0.62, n * BAY, SIDE - 0.94, 6.55, mid, true)
  p.box(STONE, 1.5, 0.3, n * BAY, SIDE - 0.55, height, mid, true)
  p.box(STONE, 0.6, height, n * BAY, SIDE + 6.4, 0, mid, true)
  p.box(PLASTER, 6.4, 0.4, n * BAY, SIDE + 3, height - 0.2, mid, true)
  const ring = band(3.5, 5.7, 0.26, 0.14)
  const cross = pierced(6, height - 0.2, 0.7, [[4.5, 6.3, 0]])
  const crossRing = band(4.5, 6.3, 0.2, 0.86)
  const dome = domeShape(1.9, 2.1, 22, 10)
  const niche = filled(2.5, 4.6, 0.12)
  const nicheRing = band(2.5, 4.6, 0.22, 0.2)
  const column = lathe([[0.34, 0], [0.34, 0.22], [0.24, 0.34], [0.21, 0.5], [0.19, 2.7], [0.24, 2.82], [0.2, 2.9], [0.36, 3.3], [0.36, 3.42]], 12)
  for (let i = 0; i < n; i++) {
    const z = from + (i + 0.5) * BAY
    p.pair(ring, PLASTER, -SIDE + 0.88, 0, z, Math.PI / 2)
    p.pair(dome, i % 2 ? STONE : TILE, SIDE + 3, height + 0.5, z)
    p.pair(new CylinderGeometry(2.05, 2.05, 0.5, 22), STONE, SIDE + 3, height + 0.25, z)
    p.pair(niche, WINDOW, SIDE + 6.12, 0.9, z, -Math.PI / 2)
    p.pair(nicheRing, TILE, SIDE + 6.12, 0.9, z, -Math.PI / 2)
    for (const dz of [-1.75, 1.75]) p.pair(column, PLASTER, SIDE - 1.05, 0, z + dz * 1.1)
    lantern(p, SIDE + 3, LAMP_Y, z, 0.85, 2)
    glows.push(SIDE + 3, LAMP_Y, z, 1, -SIDE - 3, LAMP_Y, z, 1)
    if (i) {
      p.pair(cross, PLASTER, SIDE + 3, 0, z - BAY / 2 - 0.35)
      p.pair(crossRing, STONE, SIDE + 3, 0, z - BAY / 2 - 0.43)
    }
  }
}

function hall(p: Pile, glows: number[]) {
  const z = FACADE
  // The great iwan.
  p.add(pierced(14, 19.4, 7, [[8.6, 14.6, 0]]), STONE, 0, 0, z - 5)
  p.add(frame(13.2, 18.6, 1.25, 0.16), TILE, 0, 0, z + 2)
  p.add(frame(10.5, 17.1, 0.2, 0.26), GOLD, 0, 0, z + 2)
  p.add(band(8.6, 14.6, 0.42, 0.3), PLASTER, 0, 0, z + 2)
  crest(p, -7, 7, 19.4, z + 1.6, 1.16)
  p.box(STONE, 14.6, 0.4, 7.4, 0, 19.1, z - 1.5)
  // Receding rings stand for the vault of the niche.
  for (let i = 0; i < 7; i++) p.add(band(8.6 - (i + 1) * 0.62, 14.6 - (i + 1) * 0.66, 0.5, 0.62), i % 3 === 1 ? TILE : PLASTER, 0, 0, z + 1.1 - i * 0.72)
  p.box(PLASTER, 9, 15, 0.3, 0, 0, z - 4.4)
  p.add(filled(3, 6.4, 0.16), WINDOW, 0, 0.3, z - 4.24)
  p.add(band(3, 6.4, 0.36, 0.34), GOLD, 0, 0.3, z - 4.24)
  p.add(filled(2.6, 2.6, 0.16), WINDOW, 0, 7.6, z - 4.24)
  for (let i = 0; i < 3; i++) p.box(STONE, 11 + (2 - i) * 1.4, 0.18, 2 + (2 - i) * 1, 0, i * 0.18, z + 3)
  lantern(p, 0, 9, z - 0.6, 2.1, 4, false)
  glows.push(0, 9, z - 0.6, 3.2)

  // Two storeys of arches on each side.
  const lower: [number, number, number][] = [-3.3, 0, 3.3].map((x) => [2.3, 5, x])
  const upper: [number, number, number, number][] = [-3.3, 0, 3.3].map((x) => [1.7, 3.3, x, 7.3])
  const wing = pierced(10, 12.6, 1.6, [...lower, ...upper])
  p.pair(wing, STONE, 12, 0, z - 1.6)
  p.box(PLASTER, 10, 12.4, 0.3, 12, 0, z - 1.8, true)
  p.box(TILE, 10, 0.74, 0.14, 12, 5.95, z + 0.05, true)
  p.box(TILE, 10, 0.6, 0.14, 12, 11.4, z + 0.05, true)
  p.box(STONE, 10.2, 0.35, 0.7, 12, 12.4, z, true)
  for (const x of [-3.3, 0, 3.3]) {
    p.pair(filled(1.9, 4.6, 0.1), WINDOW, 12 + x, 0, z - 1.62)
    p.pair(filled(1.7, 3.3, 0.1), WINDOW, 12 + x, 7.3, z - 1.62)
    p.pair(band(2.3, 5, 0.24, 0.16), PLASTER, 12 + x, 0, z)
    p.pair(band(1.7, 3.3, 0.2, 0.16), PLASTER, 12 + x, 7.3, z)
    glows.push(12 + x, 3.4, z + 0.5, 0.8, -12 - x, 3.4, z + 0.5, 0.8)
  }
  crest(p, 7.1, 14, 12.75, z - 0.2)
  crest(p, -14, -7.1, 12.75, z - 0.2)

  // The hall behind, its drum and its golden dome.
  p.box(STONE, 34, 13.6, 24, 0, 0, z - 14)
  const cz = z - 13
  const oct = new CylinderGeometry(9.6, 10.6, 3, 8).rotateY(Math.PI / 8).toNonIndexed()
  oct.computeVertexNormals()
  p.add(oct, STONE, 0, 15.1, cz)
  p.add(new CylinderGeometry(8.7, 8.7, 5.4, 48).translate(0, 2.7, 0), STONE, 0, 16.4, cz)
  p.add(wrapped(new CylinderGeometry(8.84, 8.84, 1.05, 48, 1, true), 8.84, 1.05), TILE, 0, 21.1, cz)
  p.add(new CylinderGeometry(9.25, 9, 0.4, 48), STONE, 0, 21.9, cz)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    if (Math.cos(a) < -0.3) continue
    const at = (g: BufferGeometry, r: number) => g.rotateY(a).translate(Math.sin(a) * r, 0, Math.cos(a) * r)
    p.add(at(filled(1.25, 3, 0.1), 8.66), WINDOW, 0, 17.3, cz)
    p.add(at(band(1.25, 3, 0.2, 0.2), 8.66), PLASTER, 0, 17.3, cz)
  }
  p.add(domeShape(8.8, 12.6, 72, 34), GOLD, 0, 22, cz)
  finial(p, 0, 34.3, cz, 1.35)
  for (const [x, dz, r] of [[12.4, 5, 2.7], [12.4, -6, 2.7]] as const) {
    p.pair(new CylinderGeometry(r + 0.1, r + 0.1, 2.2, 24), STONE, x, 14.6, cz + dz)
    p.pair(domeShape(r, 3.9, 32, 16), TILE, x, 15.7, cz + dz)
    finial(p, x, 19.5, cz + dz, 0.6)
    finial(p, -x, 19.5, cz + dz, 0.6)
  }
}

function gate(p: Pile) {
  p.add(pierced(52, 13, 2.6, [[8.4, 11, 0], [3, 6.4, -9.5], [3, 6.4, 9.5]]), STONE, 0, 0, GATE)
  p.add(band(8.4, 11, 0.45, 0.3), PLASTER, 0, 0, GATE + 2.6)
  p.add(frame(12.2, 12.5, 0.95, 0.16), TILE, 0, 0, GATE + 2.6)
  for (let i = 0; i < 4; i++) p.add(band(8.4 - i * 0.34, 11 - i * 0.3, 0.3, 0.5), i % 2 ? TILE : PLASTER, 0, 0, GATE + 0.2 + i * 0.55)
  lantern(p, 0, 7.4, GATE + 1.2, 1.35, 2.6, false)
  lantern(p, 2.35, 6.2, GATE + 1.6, 0.95, 3.4)
}

function pool(p: Pile) {
  const [w, a, b] = [5.2, -27, 14]
  const [len, mid] = [b - a, (a + b) / 2]
  p.box(PLASTER, 0.55, 0.34, len + 1.1, w + 0.27, 0, mid, true)
  for (const z of [a - 0.27, b + 0.27]) p.box(PLASTER, w * 2, 0.34, 0.55, 0, 0, z)
  // The floor is laid around the water.
  const slab = (x1: number, x2: number, z1: number, z2: number) => {
    const g = new PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2).translate((x1 + x2) / 2, 0, (z1 + z2) / 2)
    p.add(g, FLOOR)
  }
  slab(-60, -w, -70, 60)
  slab(w, 60, -70, 60)
  slab(-w, w, -70, a)
  slab(-w, w, b, 60)
}

function palm(p: Pile, x: number, z: number, h: number, seed: number) {
  const trunk = lathe(Array.from({ length: 15 }, (_, i): [number, number] => [(0.3 - i * 0.008) * (i % 2 ? 1.12 : 0.94), (i / 14) * h]), 9)
  const lean = (g: BufferGeometry) => {
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + 0.012 * Math.sin(seed) * pos.getY(i) ** 2)
    return g
  }
  p.add(lean(trunk), METAL, x, 0, z)
  const top = new Vector3(x + 0.012 * Math.sin(seed) * h * h, h, z)
  const fronds = 17
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + seed
    const rise = 0.95 - 1.15 * ((f * 7) % fronds) / fronds
    const length = 3.1 + 0.6 * Math.sin(f * 3.1 + seed)
    const pos: number[] = []
    const uv: number[] = []
    const spine = (t: number) => new Vector3(Math.cos(a) * length * t * (1 - 0.12 * t), rise * length * t * 0.75 - 1.75 * t * t, Math.sin(a) * length * t * (1 - 0.12 * t))
    const across = new Vector3(-Math.sin(a), 0, Math.cos(a))
    const n = 13
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const [s, e] = [spine(t - 0.055), spine(t)]
      const reach = 0.85 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86) + 0.12
      for (const side of [-1, 1]) {
        const tip = spine(Math.min(1.08, t + 0.1)).addScaledVector(across, side * reach).add(new Vector3(0, -0.34 * reach, 0))
        for (const v of [s, e, tip]) pos.push(v.x, v.y, v.z)
        uv.push(0, t, 0, t, 1, t)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    g.computeVertexNormals()
    p.add(g, LEAF, top.x, top.y, top.z)
  }
}

export interface Built {
  mosque: BufferGeometry
  /** x, y, z, size of every lamp halo. */
  glows: Float32Array
  /** Lanterns set afloat on the pool. */
  floating: BufferGeometry
  afloat: [number, number, number][]
}
export function build(): Built {
  const p = new Pile()
  const glows: number[] = []
  hall(p, glows)
  minaret(p, 18.2, FACADE + 0.4)
  arcades(p, glows)
  gate(p)
  pool(p)
  for (const [i, z] of [-25, -13, -1, 11].entries()) {
    palm(p, 11.6, z, 6.6 + (i % 2) * 0.9, i + 0.6)
    palm(p, -11.6, z, 7.1 - (i % 2) * 0.8, i * 2 + 1.9)
  }
  const mosque = mergeGeometries(p.parts)
  mosque.computeBoundingSphere()

  const l = new Pile()
  l.add(new CylinderGeometry(0.2, 0.24, 0.42, 8).translate(0, 0.3, 0), FLAME)
  l.add(new CylinderGeometry(0.42, 0.34, 0.08, 14).translate(0, 0.04, 0), METAL)
  l.add(new SphereGeometry(0.06, 6, 5).translate(0, 0.62, 0), METAL)
  l.add(new CylinderGeometry(0.05, 0.27, 0.14, 8).translate(0, 0.57, 0), METAL)
  const afloat: [number, number, number][] = [[-2.6, 0, 6.8], [-0.4, 0, 9.2], [2.4, 0, 5.2], [-3.6, 0, 2.6], [0.9, 0, 1.6], [3.5, 0, -1.4], [-1.7, 0, -3], [1.4, 0, -6.6], [-3.4, 0, -8.4], [3.1, 0, -11], [-0.6, 0, -13.4], [2, 0, -18]]
  return { mosque, glows: new Float32Array(glows), floating: mergeGeometries(l.parts), afloat }
}
