/*
 * Draws the lens of the bars, away from the page. A drawing surface that lives in a worker reaches the screen without
 * waiting for the page, which on iPhones is also the only way past sixty pictures a second.
 */
import { ROOM, type Answer, type Place, type Say, type Tone } from './talk'

const VERTEX = `#version 300 es
in vec2 at; void main(){ gl_Position = vec4(at, 0., 1.); }`
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D row;
uniform vec2 size, bar, mid, half_;
uniform float sharp, lift, shown, bright;
uniform vec4 ink, tint, lit;
out vec4 o;
float ink_at(vec2 p){ vec2 q = (p - ${ROOM}.) / bar; return any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.))) ? 0. : texture(row, q).a; }
float capsule(vec2 p){ vec2 q = abs(p) - half_ + half_.y; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - half_.y; }
vec4 over(vec4 a, vec4 b){ return a + b * (1. - a.a); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y * sharp - gl_FragCoord.y) / sharp;
  vec2 d = p - mid;
  float far = capsule(d), px = .75 / sharp;
  float on = smoothstep(px, -px, far) * shown;
  vec4 page = ink * vec4(vec3(ink.a), 1.) * ink_at(p);
  // Outside: a soft shadow and a hair of an edge hold the glass off a white bar.
  float fall = exp(-max(capsule(d - vec2(0., 5.)), 0.) / 7.) * lift * shown;
  float line = smoothstep(1.2, 0., abs(far - .35)) * lift * shown;
  vec4 shade = vec4(0., 0., 0., mix(.3, .13, bright) * fall + mix(0., .14, bright) * line);
  page = over(page, shade);
  if (on <= 0.) { o = page; return; }
  vec2 e = vec2(.4, 0.);
  vec2 n = normalize(vec2(capsule(d + e.xy) - capsule(d - e.xy), capsule(d + e.yx) - capsule(d - e.yx)) + 1e-5);
  // A flat top with a round rim: straight through the middle, and bending harder and harder towards the edge.
  float rim = half_.y * .42;
  float t = clamp(-far / rim, 0., 1.);
  float bend = 1. - sqrt(1. - (1. - t) * (1. - t));
  vec2 from = mid + d / (1. + .07 * lift) - n * bend * half_.y * .36 * lift;
  vec2 split = n * bend * 1.5 * lift;
  vec3 c = vec3(ink_at(from + split), ink_at(from), ink_at(from - split));
  float most = max(c.r, max(c.g, c.b));
  vec4 glyph = vec4(tint.rgb * c, most) * tint.a;
  // The light comes from above on the left, and leaves by the opposite side.
  float side = abs(dot(n, normalize(vec2(-.55, -.84))));
  float edge = smoothstep(1.7, .2, -far) * (.22 + .78 * side * side * side);
  float glow = bend * bend * .2 + (1. - smoothstep(-half_.y, half_.y, d.y)) * .07;
  vec4 fill = vec4(lit.rgb, 1.) * lit.a * (1. - .8 * lift);
  vec4 veil = vec4(1.) * mix(.05, .3, bright) * lift;
  vec4 shine = vec4(1.) * clamp((edge * mix(.8, 1., bright) + glow) * lift, 0., 1.);
  vec4 lens = over(shine, over(glyph, over(veil, fill)));
  o = mix(page, lens, on);
}`

interface Axis {
  v: number
  s: number
}
/** A spring, worked out exactly for the step: `quick` in turns of a second, `calm` 1 for no overshoot. */
function pull(a: Axis, to: number, quick: number, calm: number, dt: number) {
  const w = quick * 6.2832
  const [d, k] = [a.v - to, w * calm]
  const e = Math.exp(-k * dt)
  if (calm >= 1) {
    const b = a.s + w * d
    a.v = to + (d + b * dt) * e
    a.s = (a.s - w * b * dt) * e
    return
  }
  const q = w * Math.sqrt(1 - calm * calm)
  const b = (a.s + k * d) / q
  const [sin, cos] = [Math.sin(q * dt), Math.cos(q * dt)]
  a.v = to + e * (d * cos + b * sin)
  a.s = e * ((b * q - k * d) * cos - (d * q + k * b) * sin)
}

class Bar {
  private gl: WebGL2RenderingContext
  private at: Record<string, WebGLUniformLocation | null> = {}
  private size = { width: 0, height: 0 }
  private x: Axis = { v: 0, s: 0 }
  private w: Axis = { v: 0, s: 0 }
  private h: Axis = { v: 0, s: 0 }
  private y: Axis = { v: 0, s: 0 }
  private lift: Axis = { v: 0, s: 0 }
  private shown: Axis = { v: 1, s: 0 }
  /** From the finger to the lens while it is still catching up. */
  private gap: Axis = { v: 0, s: 0 }
  private finger = 0
  private smooth = 0
  private place: Place = { centre: 0, width: 0, top: 0, height: 0 }
  private tone: Tone | null = null
  private held = false
  private seen = true
  private visible = true
  private since = 0
  private last = 0
  private timer = 0

  private id: number
  private canvas: OffscreenCanvas
  private sharp: number

  constructor(id: number, canvas: OffscreenCanvas, sharp: number) {
    this.id = id
    this.canvas = canvas
    this.sharp = sharp
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
    if (!gl) throw new Error('no webgl2')
    this.gl = gl
    const program = gl.createProgram()
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(kind)!
      gl.shaderSource(s, code)
      gl.compileShader(s)
      gl.attachShader(program, s)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'shader')
    gl.useProgram(program)
    for (const n of ['size', 'bar', 'mid', 'half_', 'sharp', 'lift', 'shown', 'bright', 'ink', 'tint', 'lit']) this.at[n] = gl.getUniformLocation(program, n)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, 'at')
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    canvas.addEventListener('webglcontextlost', () => {
      clearTimeout(this.timer)
      answer({ is: 'lost', id })
    })
  }
  row(m: Extract<Say, { do: 'row' }>) {
    const { gl } = this
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.row)
    m.row.close()
    this.size = { width: m.width, height: m.height }
    const [w, h] = [Math.round((m.width + ROOM * 2) * this.sharp), Math.round((m.height + ROOM * 2) * this.sharp)]
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
    gl.viewport(0, 0, w, h)
  }
  hold(m: Extract<Say, { do: 'hold' }>) {
    this.tone = m.tone
    if (!this.timer) {
      this.x = { v: m.from.centre, s: 0 }
      this.w = { v: m.from.width, s: 0 }
      this.h = { v: m.from.height, s: 0 }
      this.y = { v: m.from.top, s: 0 }
      this.lift = { v: 0, s: 0 }
      this.shown = { v: m.shown ? 1 : 0, s: 0 }
      this.seen = false
    }
    this.held = this.visible = true
    this.since = performance.now()
    this.place = m.place
    this.finger = this.smooth = m.x
    this.gap = { v: this.x.v - m.x, s: this.x.s }
    this.wake()
  }
  move(m: Extract<Say, { do: 'move' }>) {
    this.finger = m.x
    this.visible = !!m.place
    if (m.place) this.place = m.place
    this.wake()
  }
  drop(m: Extract<Say, { do: 'drop' }>) {
    this.held = false
    this.visible = !!m.place
    if (m.place) this.place = m.place
    if (m.velocity) this.x.s = m.velocity
    this.wake()
  }
  private wake() {
    if (this.timer) return
    this.last = performance.now()
    this.tick()
  }
  private tick = () => {
    const now = performance.now()
    // The springs are exact for any step, so a slow device arrives on time as well.
    const dt = Math.min(0.25, (now - this.last) / 1000)
    this.last = now
    const { x, w, h, y, lift, shown, gap, place } = this
    if (this.held) {
      const before = x.v
      // The finger is told sixty times a second; between the tellings the lens goes on towards it.
      this.smooth += (this.finger - this.smooth) * (1 - Math.exp(-dt / 0.009))
      pull(gap, 0, 4.4, 1, dt)
      x.v = this.smooth + gap.v
      if (dt > 0) x.s += ((x.v - before) / dt - x.s) * Math.min(1, dt / 0.03)
    } else pull(x, place.centre, 2.6, 0.8, dt)
    // A tap also shows the glass: it rises, travels, and settles only when it is nearly there.
    const up = this.held || (now - this.since < 170 && this.visible) || Math.abs(x.v - place.centre) > place.width * 0.3
    pull(lift, up ? 1 : 0, up ? 4.2 : 2.9, up ? 0.85 : 0.72, dt)
    pull(w, place.width, 4, 1, dt)
    pull(h, place.height, 4, 1, dt)
    pull(y, place.top, 4, 1, dt)
    pull(shown, this.visible ? 1 : 0, this.visible ? 6 : 3.4, 1, dt)
    this.draw()
    if (!this.seen) {
      this.seen = true
      answer({ is: 'seen', id: this.id })
    }
    const rest = !this.held && !up && Math.abs(x.v - place.centre) < 0.1 && Math.abs(x.s) < 3 && Math.abs(lift.v) < 0.006 && Math.abs(lift.s) < 0.06 && Math.abs(shown.v - (this.visible ? 1 : 0)) < 0.01
    // A finger that rests on the glass needs no new pictures until it moves.
    const waits = this.held && Math.abs(gap.v) < 0.05 && Math.abs(this.finger - this.smooth) < 0.05 && Math.abs(lift.v - 1) < 0.002 && Math.abs(x.s) < 1
    this.timer = rest || waits ? 0 : (setTimeout(this.tick, Math.max(1, 1000 / 120 - (performance.now() - now))) as unknown as number)
    if (rest) answer({ is: 'still', id: this.id })
  }
  private draw() {
    const { gl, at, tone, size } = this
    if (!tone) return
    const l = Math.max(0, this.lift.v)
    // A moving lens stretches along its way like a drop of water.
    const stretch = Math.min(0.2, Math.abs(this.x.s) / 6500)
    gl.uniform2f(at.size, size.width + ROOM * 2, size.height + ROOM * 2)
    gl.uniform2f(at.bar, size.width, size.height)
    gl.uniform2f(at.mid, ROOM + this.x.v, ROOM + this.y.v + this.h.v / 2)
    gl.uniform2f(at.half_, (this.w.v / 2) * (1 + 0.15 * l + stretch), (this.h.v / 2) * (1 + 0.32 * l - stretch * 0.5))
    gl.uniform1f(at.sharp, this.sharp)
    gl.uniform1f(at.lift, l)
    gl.uniform1f(at.shown, Math.min(1, Math.max(0, this.shown.v)))
    gl.uniform1f(at.bright, tone.bright ? 1 : 0)
    gl.uniform4fv(at.ink, tone.ink)
    gl.uniform4fv(at.tint, tone.tint)
    gl.uniform4fv(at.lit, tone.lit)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  clear() {
    if (this.timer || this.held) return
    this.gl.clearColor(0, 0, 0, 0)
    this.gl.clear(this.gl.COLOR_BUFFER_BIT)
  }
  close() {
    clearTimeout(this.timer)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

const answer = (a: Answer) => postMessage(a)
const bars = new Map<number, Bar>()
addEventListener('message', ({ data: m }: MessageEvent<Say>) => {
  if (m.do === 'open') {
    try {
      bars.set(m.id, new Bar(m.id, m.canvas, m.sharp))
      answer({ is: 'open', id: m.id })
    } catch {
      answer({ is: 'lost', id: m.id })
    }
    return
  }
  const bar = bars.get(m.id)
  if (!bar) return
  if (m.do === 'row') bar.row(m)
  else if (m.do === 'hold') bar.hold(m)
  else if (m.do === 'move') bar.move(m)
  else if (m.do === 'drop') bar.drop(m)
  else if (m.do === 'clear') bar.clear()
  else {
    bars.delete(m.id)
    bar.close()
  }
})
