import {
  AdditiveBlending, BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Shape, SphereGeometry, TorusGeometry, Vector2, CircleGeometry,
} from 'three'
import { metal, picture } from './matter'
import type { Piece } from './studio'

const TAU = Math.PI * 2

/** An enamel card drawn like the old qibla compasses: a fine scale, a wind rose and a gilded ring. */
function card(sides: readonly string[]) {
  return picture(1024, 1024, (p) => {
    p.translate(512, 512)
    const base = p.createRadialGradient(-120, -160, 40, 0, 0, 520)
    base.addColorStop(0, '#fdf7e6')
    base.addColorStop(0.7, '#f3e7c9')
    base.addColorStop(1, '#dcc797')
    p.fillStyle = base
    p.beginPath()
    p.arc(0, 0, 512, 0, TAU)
    p.fill()
    const ring = (r: number, w: number, c: string) => {
      p.strokeStyle = c
      p.lineWidth = w
      p.beginPath()
      p.arc(0, 0, r, 0, TAU)
      p.stroke()
    }
    ring(496, 5, '#8a5f1d')
    ring(484, 2, '#1f3f3b')
    ring(420, 2, '#1f3f3b')
    ring(412, 5, '#b98a35')
    for (let i = 0; i < 360; i++) {
      p.save()
      p.rotate((i / 360) * TAU)
      p.fillStyle = '#22201a'
      const long = i % 10 === 0 ? 40 : i % 5 === 0 ? 30 : 16
      p.fillRect(i % 10 ? -1.3 : -3, -482, i % 10 ? 2.6 : 6, long)
      p.restore()
    }
    // The rose: sixteen rays in two tones, each split along its middle.
    const ray = (a: number, r: number, w: number, dark: string, pale: string) => {
      p.save()
      p.rotate(a)
      for (const side of [-1, 1]) {
        p.fillStyle = side < 0 ? dark : pale
        p.beginPath()
        p.moveTo(0, -r)
        p.lineTo(side * w, -w * 1.1)
        p.lineTo(0, 0)
        p.fill()
      }
      p.strokeStyle = '#7a5a22'
      p.lineWidth = 1.5
      p.beginPath()
      p.moveTo(0, -r)
      p.lineTo(w, -w * 1.1)
      p.lineTo(0, 0)
      p.lineTo(-w, -w * 1.1)
      p.closePath()
      p.stroke()
      p.restore()
    }
    for (let i = 0; i < 8; i++) ray(((i + 0.5) / 8) * TAU, 190, 20, '#b98a35', '#f0d79b')
    for (let i = 0; i < 4; i++) ray(((i + 0.5) / 4) * TAU, 262, 38, '#7d2520', '#e9c9a0')
    for (let i = 0; i < 4; i++) ray((i / 4) * TAU, 318, 46, '#15504a', '#e2efe0')
    p.fillStyle = '#b98a35'
    p.beginPath()
    p.arc(0, 0, 58, 0, TAU)
    p.fill()
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.font = "700 74px 'IBM Plex Sans Arabic', system-ui, sans-serif"
    sides.forEach((s, i) => {
      // The letters stand upright while north is up, the way pocket compasses print them.
      p.fillStyle = i ? '#1c1a15' : '#a3241d'
      p.fillText(s, Math.sin((i / 4) * TAU) * 364, -Math.cos((i / 4) * TAU) * 364)
    })
  })
}

export interface Compass extends Piece {
  /** Degrees the phone has turned from north, and whether it now faces the qibla. */
  face(heading: number, found: boolean): void
}

/** A brass compass under glass. The card keeps to north, and the Kaaba rides on its edge at the bearing of the city. */
export function compass(bearing: number, sides: readonly string[]): Compass {
  const root = new Group()
  const tilt = new Group()
  tilt.rotation.x = Math.PI / 2 - 0.34
  root.add(tilt)
  const brass = metal('#cf9a43', 0.24)
  const shell = [[0, -0.2], [0.86, -0.2], [1, -0.15], [1.07, -0.06], [1.08, 0.02], [1.04, 0.07], [1.07, 0.1], [1.06, 0.15], [1, 0.18], [0.95, 0.165], [0.935, 0.12], [0.93, 0.02], [0, 0.02]]
  const body = new Mesh(new LatheGeometry(shell.map(([x, y]) => new Vector2(x, y)), 120), brass)
  body.castShadow = body.receiveShadow = true
  tilt.add(body)
  // The milled edge.
  const teeth = new InstancedMesh(new CylinderGeometry(0.013, 0.013, 0.1, 6), brass, 150)
  const put = new Object3D()
  for (let i = 0; i < 150; i++) {
    put.position.set(Math.cos((i / 150) * TAU) * 1.082, -0.02, Math.sin((i / 150) * TAU) * 1.082)
    put.updateMatrix()
    teeth.setMatrixAt(i, put.matrix)
  }
  tilt.add(teeth)
  // The loop and its stem, as on a pocket watch.
  const stem = new Mesh(new CylinderGeometry(0.075, 0.09, 0.14, 28), brass)
  stem.rotation.x = Math.PI / 2
  stem.position.set(0, -0.01, -1.14)
  const loop = new Mesh(new TorusGeometry(0.15, 0.028, 16, 48), brass)
  loop.position.set(0, -0.01, -1.33)
  loop.rotation.x = Math.PI / 2
  loop.castShadow = stem.castShadow = true
  tilt.add(stem, loop)
  // The mark on the case: this is where the phone points.
  const mark = new Mesh(new CylinderGeometry(0, 0.05, 0.1, 3), metal('#b3261e', 0.4))
  mark.rotation.x = Math.PI / 2
  mark.position.set(0, 0.175, -1.0)
  mark.scale.set(1, 1, 0.4)
  tilt.add(mark)

  const rose = new Group()
  rose.position.y = 0.045
  tilt.add(rose)
  const face = new Mesh(new CircleGeometry(0.915, 96), new MeshStandardMaterial({ map: card(sides), color: '#c9bfa9', roughness: 0.5, envMapIntensity: 0.45 }))
  face.rotation.x = -Math.PI / 2
  face.receiveShadow = true
  rose.add(face)

  const blade = (long: number, wide: number, color: string) => {
    const s = new Shape()
    s.moveTo(0, long)
    s.lineTo(wide, 0)
    s.lineTo(0, -0.05)
    s.lineTo(-wide, 0)
    const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2 }), metal(color, 0.25))
    m.rotation.x = -Math.PI / 2
    m.castShadow = true
    return m
  }
  // The magnet: blued steel to the north, bare steel to the south.
  const needle = new Group()
  needle.position.y = 0.05
  const south = blade(0.56, 0.045, '#dfe3ea')
  south.rotation.z = Math.PI
  needle.add(blade(0.6, 0.045, '#23408f'), south)
  rose.add(needle)
  const pin = new Mesh(new SphereGeometry(0.055, 32, 20).scale(1, 0.7, 1), brass)
  pin.position.y = 0.085
  pin.castShadow = true
  rose.add(pin)

  // The gilded hand to the qibla, with the Kaaba at its end.
  const hand = new Group()
  hand.rotation.y = (-bearing * Math.PI) / 180
  hand.position.y = 0.022
  const gold = metal('#f0bd55', 0.2)
  const line = new Mesh(new BoxGeometry(0.03, 0.012, 0.6), gold)
  line.position.z = -0.32
  line.castShadow = true
  const kaaba = new Group()
  kaaba.position.set(0, 0.1, -0.72)
  const cloth = new Mesh(new BoxGeometry(0.17, 0.2, 0.17), new MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.78 }))
  const belt = new Mesh(new BoxGeometry(0.175, 0.03, 0.175), gold)
  belt.position.y = 0.05
  const door = new Mesh(new BoxGeometry(0.045, 0.085, 0.004), gold)
  door.position.set(0.035, -0.04, 0.0865)
  cloth.castShadow = true
  const halo = new Mesh(new TorusGeometry(0.17, 0.011, 12, 56), gold)
  halo.rotation.x = Math.PI / 2
  halo.position.y = -0.095
  kaaba.add(cloth, belt, door, halo)
  hand.add(line, kaaba)
  rose.add(hand)

  const glass = new Mesh(new SphereGeometry(2.6, 64, 24, 0, TAU, 0, 0.366), new MeshPhysicalMaterial({ color: '#000', transparent: true, opacity: 0.16, blending: AdditiveBlending, roughness: 0.03, metalness: 0, envMapIntensity: 1.5, depthWrite: false }))
  glass.position.y = 0.165 - 2.6 * Math.cos(0.366) + 0.02
  glass.renderOrder = 5
  tilt.add(glass)

  let want = 0
  let at = 0
  let speed = 0
  let found = 0
  let here = false
  return {
    root,
    eye: [0, 0.1, 5.9],
    look: [0, 0.07, 0],
    face(heading, yes) {
      want = heading
      here = yes
    },
    step(time, dt, sway) {
      // A real card overshoots a little and settles, because it floats on a pin.
      const goal = (want * Math.PI) / 180 + Math.sin(time * 0.9) * 0.006
      speed += (-46 * (at - goal) - 6.4 * speed) * dt
      at += speed * dt
      rose.rotation.y = at
      needle.rotation.y = -speed * 0.02 + Math.sin(time * 1.7) * 0.012
      found += ((here ? 1 : 0) - found) * (1 - Math.exp(-dt * 6))
      kaaba.scale.setScalar(1 + found * (0.22 + 0.05 * Math.sin(time * 4)))
      root.rotation.y = sway.x * 0.42 + Math.sin(time * 0.6) * 0.05
      root.rotation.x = sway.y * 0.24 + Math.sin(time * 0.47) * 0.03
      return true
    },
  }
}
