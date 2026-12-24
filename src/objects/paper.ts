import {
  BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, TorusGeometry, type BufferAttribute,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { leather, metal, picture } from './matter'
import type { Piece } from './studio'

const UI = "'IBM Plex Sans Arabic', system-ui, sans-serif"

export interface Leaf {
  month: string
  day: string
  year: string
}
const sheet = (l: Leaf) =>
  picture(512, 512, (p) => {
    const g = p.createLinearGradient(0, 0, 512, 512)
    g.addColorStop(0, '#fffdf8')
    g.addColorStop(1, '#f3eee2')
    p.fillStyle = g
    p.fillRect(0, 0, 512, 512)
    p.fillStyle = '#b5281f'
    p.fillRect(0, 0, 512, 132)
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.fillStyle = '#fff'
    p.font = `700 62px ${UI}`
    p.fillText(l.month, 256, 78, 460)
    p.fillStyle = '#17181f'
    p.font = `600 230px ${UI}`
    p.fillText(l.day, 256, 296)
    p.fillStyle = '#8a8375'
    p.font = `600 42px ${UI}`
    p.fillText(l.year, 256, 456)
  })

const W = 1.5
const H = 1.5
/** A tear-off calendar on its stand: yesterday's leaf turns over the rings and today's is under it. */
export function calendar(today: Leaf, yesterday: Leaf): Piece {
  const root = new Group()
  const block = new Group()
  block.rotation.set(-0.16, -0.32, 0)
  root.add(block)
  const edges = picture(64, 256, (p) => {
    for (let y = 0; y < 256; y++) {
      const v = 214 + ((y * 37) % 34)
      p.fillStyle = `rgb(${v} ${v - 4} ${v - 14})`
      p.fillRect(0, y, 64, 1)
    }
  })
  edges.rotation = Math.PI / 2
  const side = new MeshStandardMaterial({ map: edges, roughness: 0.9 })
  const plain = new MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.9 })
  const paper = new MeshStandardMaterial({ map: sheet(today), roughness: 0.82, envMapIntensity: 0.75 })
  const pad = new Mesh(new BoxGeometry(W, H, 0.2), [side, side, side, side, paper, plain])
  pad.castShadow = pad.receiveShadow = true
  block.add(pad)
  const board = new Mesh(new RoundedBoxGeometry(W + 0.14, H + 0.2, 0.07, 4, 0.03), new MeshStandardMaterial({ color: '#23305f', roughness: 0.6, bumpMap: leather(), bumpScale: 0.6 }))
  board.position.set(0, 0.03, -0.14)
  board.castShadow = true
  block.add(board)
  const steel = metal('#dfe3ea', 0.16)
  for (const x of [-0.42, 0.42])
    for (const k of [-0.05, 0.05]) {
      const ring = new Mesh(new TorusGeometry(0.105, 0.017, 14, 40), steel)
      ring.rotation.y = Math.PI / 2
      ring.position.set(x + k, H / 2 + 0.015, 0)
      ring.castShadow = true
      block.add(ring)
    }

  const flying = new PlaneGeometry(W, H, 1, 28).translate(0, -H / 2, 0)
  const flat = (flying.attributes.position as BufferAttribute).clone()
  const page = new Mesh(flying, new MeshStandardMaterial({ map: sheet(yesterday), roughness: 0.82, side: DoubleSide, envMapIntensity: 0.75 }))
  page.position.set(0, H / 2, 0.106)
  page.castShadow = page.receiveShadow = true
  block.add(page)
  let since = -0.9
  /** The leaf bends as it is lifted: its foot leads, its head stays on the rings. */
  const bend = (k: number) => {
    const at = flying.attributes.position as BufferAttribute
    const n = 28
    let [y, z] = [0, 0]
    for (let row = 0; row <= n; row++) {
      const f = row / n
      const a = Math.PI * 1.02 * Math.min(1, Math.max(0, k * 1.55 - (1 - f) * 0.55)) ** 1.15
      if (row) {
        y -= (Math.cos(a) * H) / n
        z += (Math.sin(a) * H) / n
      }
      for (const c of [0, 1]) at.setXYZ(row * 2 + c, flat.getX(row * 2 + c), y, z + 0.002)
    }
    at.needsUpdate = true
    flying.computeVertexNormals()
  }
  bend(0)
  return {
    root,
    eye: [0, 0.35, 5.6],
    look: [0, 0.08, 0],
    step(time, dt, sway) {
      if (since < 1.25) {
        since += dt
        const k = Math.min(1, Math.max(0, since / 1.15))
        bend(k * k * (3 - 2 * k))
        page.visible = k < 1
      }
      root.rotation.y = sway.x * 0.42 + Math.sin(time * 0.62) * 0.07
      root.rotation.x = sway.y * 0.2 + Math.sin(time * 0.5) * 0.03
      return true
    },
  }
}

export interface Binding {
  title: string
  leather: string
  /** The page the book lies open at, or null for a closed one. */
  font: string
}
/** Gold stamped into the cover: frames, corners and a medallion drawn from the eight-fold star. */
function stamp(b: Binding, gold: string, ground: string, colour: boolean) {
  return picture(
    768,
    1024,
    (p) => {
      p.fillStyle = ground
      p.fillRect(0, 0, 768, 1024)
      p.strokeStyle = p.fillStyle = gold
      const frame = (d: number, w: number, r: number) => {
        p.lineWidth = w
        p.beginPath()
        p.roundRect(d, d, 768 - 2 * d, 1024 - 2 * d, r)
        p.stroke()
      }
      frame(38, 7, 16)
      frame(54, 2.5, 12)
      frame(104, 2.5, 8)
      frame(114, 6, 6)
      const star = (x: number, y: number, r: number, w: number, fill = false) => {
        p.beginPath()
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2
          const d = i % 2 ? r * 0.765 : r
          p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d)
        }
        p.closePath()
        p.lineWidth = w
        if (fill) p.fill()
        else p.stroke()
      }
      // A running border of stars and diamonds between the frames.
      const run = (x0: number, y0: number, x1: number, y1: number, n: number) => {
        for (let i = 0; i <= n; i++) {
          const [x, y] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]
          star(x, y, 17, 2.5)
          star(x, y, 7, 1, true)
          if (i === n) continue
          const [u, v] = [x + (x1 - x0) / n / 2, y + (y1 - y0) / n / 2]
          p.beginPath()
          p.moveTo(u - 8, v)
          p.lineTo(u, v - 8)
          p.lineTo(u + 8, v)
          p.lineTo(u, v + 8)
          p.fill()
        }
      }
      run(79, 79, 689, 79, 12)
      run(79, 945, 689, 945, 12)
      run(79, 79, 79, 945, 17)
      run(689, 79, 689, 945, 17)
      for (const [x, y, a] of [[126, 126, 0], [642, 126, 1], [642, 898, 2], [126, 898, 3]]) {
        p.save()
        p.translate(x, y)
        p.rotate((a * Math.PI) / 2)
        for (let k = 0; k < 5; k++) {
          p.lineWidth = k % 2 ? 2 : 4
          p.beginPath()
          p.arc(0, 0, 150 - k * 26, 0, Math.PI / 2)
          p.stroke()
        }
        for (let k = 0; k < 7; k++) {
          const t = ((k + 0.5) / 7) * (Math.PI / 2)
          star(Math.cos(t) * 137, Math.sin(t) * 137, 9, 1, true)
          p.lineWidth = 2
          p.beginPath()
          p.moveTo(Math.cos(t) * 46, Math.sin(t) * 46)
          p.lineTo(Math.cos(t) * 122, Math.sin(t) * 122)
          p.stroke()
        }
        p.restore()
      }
      p.save()
      p.translate(384, 512)
      for (let k = 0; k < 16; k++) {
        p.save()
        p.rotate((k / 16) * Math.PI * 2)
        p.lineWidth = 3
        p.beginPath()
        p.moveTo(0, -238)
        p.quadraticCurveTo(44, -204, 0, -166)
        p.quadraticCurveTo(-44, -204, 0, -238)
        p.stroke()
        star(0, -203, 9, 1, true)
        p.restore()
      }
      star(0, 0, 178, 7)
      star(0, 0, 162, 2.5)
      p.restore()
      for (const y of [-1, 1]) {
        p.lineWidth = 3
        p.beginPath()
        p.moveTo(384, 512 + y * 316)
        p.quadraticCurveTo(410, 512 + y * 276, 384, 512 + y * 246)
        p.quadraticCurveTo(358, 512 + y * 276, 384, 512 + y * 316)
        p.fill()
      }
      p.textAlign = 'center'
      p.textBaseline = 'middle'
      const words = b.title.split(' ')
      p.font = `${words.length > 1 ? 96 : 120}px ${b.font}`
      p.direction = 'rtl'
      words.forEach((w, i) => p.fillText(w, 384, 512 + (i - (words.length - 1) / 2) * 104, 270))
    },
    colour,
  )
}

/** A bound book, its cover stamped in gold, its leaves gilded, breathing half open and shut. */
export function book(b: Binding): Piece {
  const root = new Group()
  const body = new Group()
  body.rotation.set(-0.42, 0.5, 0.1)
  root.add(body)
  const grain = leather()
  const [w, h, thick] = [1.32, 1.8, 0.34]
  const hide = new MeshStandardMaterial({ color: b.leather, roughness: 0.52, bumpMap: grain, bumpScale: 1.2, envMapIntensity: 0.85 })
  const face = new MeshStandardMaterial({
    map: stamp(b, '#f3c566', b.leather, true),
    // One picture tells metal from hide: gold is polished, leather is not.
    metalnessMap: stamp(b, 'rgb(0 80 255)', 'rgb(0 150 0)', false),
    metalness: 1,
    roughness: 1,
    bumpMap: grain,
    bumpScale: 1.2,
    envMapIntensity: 1.3,
  })
  face.roughnessMap = face.metalnessMap
  // Bound on the right, as every Arabic book is.
  const board = (z: number) => {
    const m = new Mesh(new RoundedBoxGeometry(w, h, 0.05, 4, 0.022), hide)
    m.position.set(-w / 2, 0, z)
    m.castShadow = m.receiveShadow = true
    return m
  }
  body.add(board(-thick / 2 - 0.02).translateX(w / 2))
  const lid = new Group()
  lid.position.set(w / 2, 0, thick / 2 + 0.02)
  const front = board(0)
  const plate = new Mesh(new PlaneGeometry(w - 0.02, h - 0.02), face)
  plate.position.set(-w / 2, 0, 0.0262)
  plate.receiveShadow = true
  lid.add(front, plate)
  body.add(lid)
  const spine = new Mesh(new RoundedBoxGeometry(0.06, h, thick + 0.09, 4, 0.028), hide)
  spine.position.set(w / 2 + 0.012, 0, 0)
  spine.castShadow = true
  body.add(spine)
  const cut = picture(256, 64, (p) => {
    for (let x = 0; x < 256; x++) {
      const v = (x * 47) % 38
      p.fillStyle = `rgb(${214 + v} ${178 + v} ${106 + v})`
      p.fillRect(x, 0, 1, 64)
    }
  })
  const gilt = new MeshStandardMaterial({ map: cut, metalness: 0.55, roughness: 0.42 })
  const cream = new MeshStandardMaterial({ color: '#f7eed8', roughness: 0.9 })
  const leaves = new Mesh(new BoxGeometry(w - 0.1, h - 0.1, thick), [gilt, gilt, gilt, gilt, cream, cream])
  leaves.position.x = 0.03
  leaves.castShadow = leaves.receiveShadow = true
  body.add(leaves)
  const ribbon = new Mesh(new PlaneGeometry(0.07, 0.42, 1, 8), new MeshStandardMaterial({ color: '#c9a24a', roughness: 0.5, side: DoubleSide }))
  const at = ribbon.geometry.attributes.position as BufferAttribute
  for (let i = 0; i < at.count; i++) at.setZ(i, Math.sin((at.getY(i) + 0.21) * 9) * 0.03)
  ribbon.geometry.computeVertexNormals()
  ribbon.position.set(0.24, -h / 2 - 0.1, 0.04)
  ribbon.castShadow = true
  body.add(ribbon)
  let open = 0.5
  return {
    root,
    eye: [0, 0.2, 6.4],
    look: [0.02, -0.03, 0],
    step(time, dt, sway) {
      const want = 0.07 + 0.05 * Math.sin(time * 0.8) + Math.max(0, sway.y) * 0.3
      open += (want - open) * (1 - Math.exp(-dt * 2.6))
      lid.rotation.y = open
      ribbon.rotation.z = Math.sin(time * 1.3) * 0.05 + sway.x * 0.1
      root.rotation.y = sway.x * 0.45 + Math.sin(time * 0.58) * 0.08
      root.rotation.x = sway.y * 0.2 + Math.sin(time * 0.45) * 0.03
      return true
    },
  }
}
