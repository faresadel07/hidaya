import type { Location } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { isTab, parentOf, screenOf } from '../src/ui/nav'
import { project, rubber } from '../src/ui/physics'
import { walk, type Walk } from '../src/ui/walk'

const at = (pathname: string, key = pathname): Location => ({ pathname, key, search: '', hash: '', state: null })
const begin = (path: string): Walk => ({ location: at(path), list: [at(path)], under: null, move: { dir: 0, still: false } })

describe('walking through the screens', () => {
  it('goes deeper, and comes back the same way', () => {
    const deep = walk(begin('/'), at('/settings'), 'PUSH')
    expect(deep.move.dir).toBe(1)
    const back = walk(deep, at('/'), 'POP')
    expect([back.move.dir, back.list.length]).toEqual([-1, 1])
  })
  it('does not slide between tabs or between pages of the mushaf', () => {
    expect(walk(begin('/'), at('/adhkar'), 'PUSH').move.dir).toBe(0)
    expect(walk(begin('/mushaf'), at('/mushaf/50'), 'REPLACE').move.dir).toBe(0)
  })
  it('slides into the mushaf from a friend, and back out', () => {
    const page = walk(begin('/friends/a'), at('/mushaf/50'), 'PUSH')
    expect(page.move.dir).toBe(1)
    expect(walk(page, at('/friends/a'), 'POP').move.dir).toBe(-1)
  })
  it('replaces the last step instead of adding one', () => {
    const w = walk(walk(begin('/'), at('/join/x'), 'PUSH'), at('/friends'), 'REPLACE')
    expect(w.list.map((l) => l.pathname)).toEqual(['/', '/friends'])
  })
  it('starts over when the browser jumps to an unknown place', () => {
    expect(walk(begin('/settings'), at('/', 'old'), 'POP').list).toHaveLength(1)
  })
  it('knows the parent of a screen opened from a link', () => {
    expect(['/about', '/friends/x', '/hadith/12', '/settings', '/join/a'].map(parentOf)).toEqual(['/settings', '/friends', '/hadith', '/', '/'])
    expect([screenOf('/mushaf/3'), isTab('/mushaf/3'), isTab('/friends/x')]).toEqual(['/mushaf', true, false])
  })
})
describe('physics of the finger', () => {
  it('resists more the further it is pulled', () => {
    expect(rubber(0, 100)).toBe(0)
    expect(rubber(200, 100)).toBeLessThan(2 * rubber(100, 100))
    expect(rubber(-50, 100)).toBe(-rubber(50, 100))
  })
  it('throws in the direction of the speed', () => {
    expect(project(1000)).toBeCloseTo(99)
    expect(project(-1000)).toBeCloseTo(-99)
  })
})
