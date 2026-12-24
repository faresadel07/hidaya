import {
  CatmullRomCurve3, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { metal, polished, type Stone } from './matter'
import type { Piece, Sway } from './studio'

export const BEADS = 33
const GAP = 0.62
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The string as it hangs from a finger: round above, drawn together below. Clockwise from the foot, up the left side. */
function hang() {
  const n = 720
  const at: Vector3[] = []
  const run = [0]
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * 2 * Math.PI
    const pinch = 0.86 + 0.14 * Math.cos(a) - 0.16 * Math.max(0, -Math.cos(a)) ** 3
    at.push(new Vector3(Math.sin(a) * 1.06 * pinch, Math.cos(a) * 1.16 + 0.16, 0.05 * Math.sin(a * 2)))
    if (i) run.push(run[i - 1] + at[i].distanceTo(at[i - 1]))
  }
  const length = run[n]
  return {
    length,
    point(s: number, out: Vector3) {
      const want = ((s % length) + length) % length
      let [lo, hi] = [0, n]
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1
        if (run[m] <= want) lo = m
        else hi = m
      }
      return out.lerpVectors(at[lo], at[hi], (want - run[lo]) / (run[hi] - run[lo]))
    },
    curve: new CatmullRomCurve3(at.filter((_, i) => i % 12 === 0 && i < n), true),
  }
}

export interface Beads extends Piece {
  /** How many beads have passed, with the part of the one on its way. */
  pass(count: number): void
  dress(stone: Stone): void
}

/**
 * Thirty-three beads, two silver markers, the long bead they call the imam, and a tassel.
 * `near` brings the eye to the foot of the string, for a small picture.
 */
export function beads(stone: Stone, near = false): Beads {
  const root = new Group()
  const path = hang()
  const pitch = (path.length - GAP) / BEADS
  const r = pitch * 0.492
  const body = polished(stone)
  const silver = metal('#d9dbe0', 0.24)

  const bead = new SphereGeometry(r, 40, 28).scale(1, 1.02, 1)
  const string = new InstancedMesh(bead, body.material, BEADS)
  string.castShadow = string.receiveShadow = true
  string.frustumCulled = false
  root.add(string)
  // A silver collar at both ends of every bead, where the thread goes in.
  const collar = mergeGeometries([new TorusGeometry(r * 0.24, r * 0.07, 8, 20).rotateX(Math.PI / 2).translate(0, r * 0.97, 0), new TorusGeometry(r * 0.24, r * 0.07, 8, 20).rotateX(Math.PI / 2).translate(0, -r * 0.97, 0)])
  const collars = new InstancedMesh(collar, silver, BEADS)
  collars.frustumCulled = false
  root.add(collars)
  const marks = new InstancedMesh(new LatheGeometry([[0, -0.028], [r * 0.78, -0.02], [r * 0.9, 0], [r * 0.78, 0.02], [0, 0.028]].map(([x, y]) => new Vector2(x, y)), 36), silver, 2)
  marks.castShadow = true
  marks.frustumCulled = false
  root.add(marks)
  const thread = new Mesh(new TubeGeometry(path.curve, 200, 0.012, 6, true), new MeshStandardMaterial({ color: '#6b3a16', roughness: 0.9 }))
  root.add(thread)

  // The imam and the tassel hang from the foot of the string and swing.
  const foot = path.point(0, new Vector3())
  const tail = new Group()
  tail.position.copy(foot)
  root.add(tail)
  const turned = [[0.02, 0], [0.05, -0.01], [0.075, -0.035], [0.06, -0.06], [0.082, -0.085], [0.11, -0.16], [0.118, -0.25], [0.1, -0.34], [0.066, -0.41], [0.08, -0.435], [0.05, -0.46], [0.02, -0.465]]
  const imam = new Mesh(new LatheGeometry(turned.map(([x, y]) => new Vector2(x, y)), 48), body.material)
  imam.position.y = -r * 0.5
  imam.castShadow = imam.receiveShadow = true
  tail.add(imam)
  const skirt = new Group()
  skirt.position.y = -r * 0.5 - 0.465
  tail.add(skirt)
  const cap = new Mesh(new LatheGeometry([[0.012, 0], [0.045, -0.006], [0.05, -0.03], [0.034, -0.05], [0.066, -0.075], [0.088, -0.12], [0.092, -0.165], [0.08, -0.17]].map(([x, y]) => new Vector2(x, y)), 40), silver)
  cap.castShadow = true
  skirt.add(cap)
  const strands = Array.from({ length: 64 }, (_, i) => {
    const a = i * 2.39996
    const w = 0.078 * Math.sqrt((i + 0.5) / 64)
    const [x, z] = [Math.cos(a) * w, Math.sin(a) * w]
    const long = 0.44 + ((i * 7) % 5) * 0.008
    const c = new CatmullRomCurve3([new Vector3(x, -0.15, z), new Vector3(x * 1.35, -0.15 - long * 0.4, z * 1.35), new Vector3(x * 1.5, -0.15 - long, z * 1.5)])
    return new TubeGeometry(c, 7, 0.0068, 5)
  })
  const silk = new Mesh(mergeGeometries(strands), new MeshStandardMaterial({ color: '#7d1f1a', roughness: 0.55, envMapIntensity: 0.8 }))
  silk.castShadow = silk.receiveShadow = true
  skirt.add(silk)
  const band = new Mesh(new CylinderGeometry(0.1, 0.1, 0.018, 32, 1, true), silver)
  band.position.y = -0.235
  skirt.add(band)
  for (const s of strands) s.dispose()

  const put = new Object3D()
  const [a, b] = [new Vector3(), new Vector3()]
  const up = new Vector3(0, 1, 0)
  const spin = new Quaternion()
  const seat = (phase: number) => {
    const f = ((phase % BEADS) + BEADS) % BEADS
    return f * pitch + GAP * smooth(16.5, 17.5, f)
  }
  const lay = (mesh: InstancedMesh, i: number, s: number, roll: number) => {
    path.point(s, a)
    path.point(s + 0.01, b).sub(a).normalize()
    put.position.copy(a)
    put.quaternion.setFromUnitVectors(up, b).multiply(spin.setFromAxisAngle(up, roll))
    put.updateMatrix()
    mesh.setMatrixAt(i, put.matrix)
  }
  const place = (count: number) => {
    for (let i = 0; i < BEADS; i++) {
      const s = seat(i + 0.5 + count)
      lay(string, i, s, i * 1.7 + count * 0.9)
      lay(collars, i, s, 0)
    }
    ;[11, 22].forEach((m, i) => lay(marks, i, seat(m + count), 0))
    for (const m of [string, collars, marks]) m.instanceMatrix.needsUpdate = true
  }
  let count = 0
  let speed = 0
  const swing = { a: 0, v: 0, b: 0, w: 0 }
  place(0)
  return {
    root,
    eye: near ? [0, -0.95, 5.3] : [0, 0.05, 7.7],
    look: near ? [0, -0.97, 0] : [0, -0.35, 0],
    wide: near ? 1 : 0.72,
    pass(next) {
      if (next === count) return
      speed += Math.max(-0.4, Math.min(0.4, next - count))
      count = next
      place(count)
    },
    dress(next) {
      body.set(next)
    },
    step(time, dt, sway: Sway) {
      // Two pendulums, one under the other, pushed by the passing beads and the lean of the hand.
      const push = speed * 9
      speed *= Math.exp(-dt * 14)
      swing.v += (-38 * (swing.a - sway.x * 0.3) - 3.2 * swing.v - push * 5) * dt
      swing.a += swing.v * dt
      swing.w += (-52 * (swing.b - swing.a * 0.8) - 3.4 * swing.w) * dt
      swing.b += swing.w * dt
      tail.rotation.z = swing.a
      skirt.rotation.z = swing.b
      skirt.rotation.x = Math.sin(time * 1.1) * 0.03
      root.rotation.y = sway.x * 0.34 + Math.sin(time * 0.7) * 0.035
      root.rotation.x = -sway.y * 0.24 + Math.sin(time * 0.53) * 0.02
      return true
    },
  }
}
