import { expect, test } from 'vitest'
import { when } from '../src/ui/tapAnywhere'

test('a touch is placed on the clock of the page', () => {
  // Clocks that agree: the touch keeps its own time, also when a busy phone delivers it late.
  expect(when(1000, 1004)).toBe(1000)
  expect(when(1100, 1900)).toBe(1100)
  expect(when(1200, 1901)).toBe(1200)
})

test('a clock that has drifted is put right, behind or ahead', () => {
  for (const drift of [-3_600_000, -1200, 900_000]) {
    // Twelve touches later nothing of the clock before is remembered.
    for (let i = 0; i < 12; i++) when(5000 + i * 200 + drift, 5003 + i * 200)
    expect(when(9000 + drift, 9003)).toBe(9003)
    expect(when(9200 + drift, 9900)).toBe(9203)
  }
})
