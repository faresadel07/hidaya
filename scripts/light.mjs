// Computes the light of the studio once and keeps it in src/objects/light.bin.
// Run `npm run dev` first, then: node scripts/light.mjs [address] [chrome devtools address]
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'

const [site = 'http://localhost:5173', devtools] = process.argv.slice(2)
const browser = devtools ? await chromium.connectOverCDP(devtools) : await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.goto(site)
const text = await page.evaluate(async () => {
  const { paint, EDGES } = await import('/src/objects/light.ts')
  const { bare } = await import('/src/objects/studio.ts')
  const r = bare()
  const map = paint(r)
  if (map.width !== EDGES[0] || map.texture.mipmaps.length !== EDGES.length) throw new Error(`three.js now makes ${map.texture.mipmaps.length} levels from ${map.width}`)
  const gl = r.getContext()
  const texture = r.properties.get(map.texture).__webglTexture
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  const data = []
  EDGES.forEach((e, level) => {
    for (let side = 0; side < 6; side++) {
      const part = new Uint16Array(e * e * 4)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + side, texture, level)
      gl.readPixels(0, 0, e, e, gl.RGBA, gl.HALF_FLOAT, part)
      for (const v of part) data.push(v)
    }
  })
  if (gl.getError()) throw new Error('the map could not be read')
  return data.join()
})
// Eight steps in the last place are under one percent of brightness, and rounding to them halves the file.
const data = text.split(',').map((v) => (Number(v) + 4) & ~7)
const size = data.length / 4
const out = new Uint8Array(size * 6)
for (let c = 0; c < 3; c++) {
  let was = 0
  for (let i = 0; i < size; i++) {
    const step = (data[i * 4 + c] - was) & 0xffff
    was = data[i * 4 + c]
    out[c * size + i] = step & 255
    out[(c + 3) * size + i] = step >> 8
  }
}
const file = gzipSync(out, { level: 9 })
writeFileSync('src/objects/light.bin', file)
console.log(size, 'pixels in', file.length, 'bytes')
await page.close()
process.exit()
