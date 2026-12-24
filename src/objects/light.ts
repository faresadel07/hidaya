import {
  BackSide, BoxGeometry, Color, CubeTexture, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, RGBAFormat, Scene, type Texture, type WebGLRenderer, type WebGLRenderTarget,
} from 'three'
import baked from './light.bin?url'

/** Edges of the cube at each level of roughness, as PMREMGenerator makes them. */
export const EDGES = [256, 128, 64, 32, 16, 8]
const TEXELS = EDGES.reduce((n, e) => n + e * e * 6, 0)

/** A photographer's table: one wide window of light above, two strips at the sides, a warm wall behind. */
export function paint(r: WebGLRenderer): WebGLRenderTarget {
  const s = new Scene()
  const wall = new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: new Color(0.1, 0.085, 0.075), side: BackSide }))
  s.add(wall)
  const lamp = (w: number, h: number, at: [number, number, number], power: number, tint: string) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power) }))
    m.position.set(...at)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  lamp(9, 6, [-3, 9, 4], 9, '#fff6e8')
  lamp(2, 10, [-9, 1, 3], 7, '#ffffff')
  lamp(1.4, 9, [9, 2, 1], 6, '#cfe0ff')
  lamp(12, 3, [0, -8, 6], 0.9, '#ffb877')
  lamp(3, 2, [4, 5, 8], 3, '#fff1da')
  const gen = new PMREMGenerator(r)
  const map = gen.fromScene(s, 0.02, 0.1, 100)
  gen.dispose()
  return map
}

/**
 * The same light, computed ahead by `scripts/light.mjs`. Working it out on the device freezes the page for
 * seconds the first time, so that is left for browsers that cannot unpack the file.
 */
export async function light(r: WebGLRenderer): Promise<Texture> {
  try {
    const file = await fetch(baked)
    if (!file.ok || !file.body) throw new Error('no light')
    const bytes = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    if (bytes.length !== TEXELS * 6) throw new Error('bad light')
    // Each channel is stored apart, as differences from the texel before it, low bytes and then high bytes.
    const data = new Uint16Array(TEXELS * 4)
    for (let c = 0; c < 3; c++) {
      const [low, high] = [c * TEXELS, (c + 3) * TEXELS]
      let was = 0
      for (let i = 0; i < TEXELS; i++) {
        was = (was + bytes[low + i] + (bytes[high + i] << 8)) & 0xffff
        data[i * 4 + c] = was
        data[i * 4 + 3] = 0x3c00
      }
    }
    let at = 0
    const cube = (e: number) => {
      const sides = Array.from({ length: 6 }, () => new DataTexture(data.subarray(at, (at += e * e * 4)), e, e, RGBAFormat, HalfFloatType))
      return new CubeTexture(sides)
    }
    const levels = EDGES.map(cube)
    const map = levels[0]
    // three.js counts the first level among the mipmaps, so the list ends with one more that is never looked at.
    const spare = new CubeTexture(Array.from({ length: 6 }, () => new DataTexture(new Uint16Array(4 * 4 * 4), 4, 4, RGBAFormat, HalfFloatType)))
    Object.assign(map, {
      mipmaps: [...levels.slice(1), spare], format: RGBAFormat, type: HalfFloatType, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter,
      generateMipmaps: false, isPMREMTexture: true, isRenderTargetTexture: true, needsUpdate: true,
    })
    return map
  } catch {
    return paint(r).texture
  }
}
