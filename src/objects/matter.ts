import { CanvasTexture, Color, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2 } from 'three'

import type { TasbihState } from '../lib/state'

export type Stone = TasbihState['stone']
/** deep and light mix along the veins, glow is the light that passes through and gathers on the far side. */
const STONES: Record<Stone, { deep: string; light: string; glow: string; through: number; veins: number; rings: number; coat: number }> = {
  amber: { deep: '#4a1200', light: '#c4640c', glow: '#ff9018', through: 1.25, veins: 1.15, rings: 0, coat: 1 },
  olive: { deep: '#4f2a10', light: '#c08a4a', glow: '#5a2c0c', through: 0.1, veins: 1.3, rings: 1, coat: 0.55 },
  turquoise: { deep: '#0b4a50', light: '#29a7a4', glow: '#0a5a58', through: 0.16, veins: 2.4, rings: 0, coat: 1 },
  agate: { deep: '#2c0306', light: '#a01420', glow: '#e02a1c', through: 0.6, veins: 1.1, rings: 0, coat: 1 },
}

const NOISE = /* glsl */ `
uniform vec3 deep, pale, glow; uniform float through, veins, rings; varying vec3 vAt; varying float vSeed;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`

/** Polished stone, resin or wood: a clear coat over a body with depth, lit from within on the side away from the lamp. */
export function polished(stone: Stone) {
  const u = { deep: { value: new Color() }, pale: { value: new Color() }, glow: { value: new Color() }, through: { value: 0 }, veins: { value: 0 }, rings: { value: 0 } }
  const m = new MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 })
  const set = (s: Stone) => {
    const k = STONES[s]
    u.deep.value.set(k.deep)
    u.pale.value.set(k.light)
    u.glow.value.set(k.glow)
    u.through.value = k.through
    u.veins.value = k.veins
    u.rings.value = k.rings
    m.clearcoat = k.coat
    m.roughness = k.rings ? 0.5 : 0.3
  }
  set(stone)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position;
        #ifdef USE_INSTANCING
          vSeed = float(gl_InstanceID) * 7.31;
        #else
          vSeed = 3.7;
        #endif`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vAt * 5.5 * veins + vSeed;
        float cloud = n3(q + 1.8 * n3(q * .7)) * .62 + n3(q * 2.6) * .28 + n3(q * 6.) * .1;
        float grain = .5 + .5 * sin((length(vAt.xz + vSeed * .013) * 90. + n3(vAt * vec3(9., 3., 9.) + vSeed) * 9.));
        grain = mix(grain, n3(vec3(vAt.xz * 60., vAt.y * 7.) + vSeed), .45);
        float body = mix(smoothstep(.22, .78, cloud), grain, rings);
        diffuseColor.rgb = mix(deep, pale, body);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 lamp = normalize((viewMatrix * vec4(-.42, .74, .52, 0.)).xyz);
        float far = clamp(dot(normal, -lamp) * .5 + .62, 0., 1.);
        float face = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        totalEmissiveRadiance += glow * through * (pow(far, 3.4) * (.35 + .65 * face) * 1.25 + .05 * face) * (.6 + .6 * body);
        diffuseColor.rgb *= .45 + .55 * face;`)
  }
  return { material: m, set }
}

/** Fine wear, so metal catches the light unevenly like something held every day. */
let worn: CanvasTexture | null = null
function wear() {
  if (worn) return worn
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const p = c.getContext('2d')!
  p.fillStyle = '#8c8c8c'
  p.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    const v = 90 + ((i * 53) % 110)
    p.strokeStyle = `rgb(${v} ${v} ${v} / .35)`
    p.lineWidth = 0.4 + ((i * 7) % 10) / 9
    const [x, y, a] = [(i * 97.3) % 256, (i * 41.7) % 256, i * 2.4]
    p.beginPath()
    p.moveTo(x, y)
    p.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26)
    p.stroke()
  }
  worn = new CanvasTexture(c)
  worn.wrapS = worn.wrapT = RepeatWrapping
  return worn
}
export const metal = (color: string, roughness = 0.3) => new MeshStandardMaterial({ color, metalness: 1, roughness: roughness * 1.7, roughnessMap: wear(), envMapIntensity: 1.25 })

/** Grain of tanned leather, as a height map. */
export function leather() {
  const n = 256
  const c = document.createElement('canvas')
  c.width = c.height = n
  const p = c.getContext('2d')!
  p.fillStyle = '#777'
  p.fillRect(0, 0, n, n)
  for (let i = 0; i < 5200; i++) {
    const [x, y] = [(i * 89.13) % n, (i * 57.77 + ((i * i) % 31)) % n]
    const r = 1.4 + ((i * 13) % 10) / 6
    const g = p.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgb(${i % 3 ? 190 : 60} ${i % 3 ? 190 : 60} ${i % 3 ? 190 : 60} / .5)`)
    g.addColorStop(1, 'transparent')
    p.fillStyle = g
    p.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const map = new CanvasTexture(c)
  map.wrapS = map.wrapT = RepeatWrapping
  map.repeat = new Vector2(3, 4)
  return map
}

export function picture(w: number, h: number, draw: (p: CanvasRenderingContext2D) => void, colour = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const map = new CanvasTexture(c)
  if (colour) map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return map
}
