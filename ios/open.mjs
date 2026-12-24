import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
mkdirSync('shots', { recursive: true })
export { chromium }
export const open = () => chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--ignore-gpu-blocklist', '--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
