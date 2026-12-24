/** Calendar arithmetic on plain yyyy-mm-dd strings, so no clock or zone can leak in. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function dayIn(tz: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}

export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export interface Streak {
  /** Consecutive finished days, plus today once it is finished. */
  count: number
  mine: boolean
  theirs: boolean
  /** There is something to lose and today is not finished yet. */
  atRisk: boolean
}

/** A day counts when both friends sent something on it. Today never breaks the streak: it is still open. */
export function pairStreak(mine: ReadonlySet<string>, theirs: ReadonlySet<string>, today: string): Streak {
  const done = (d: string) => mine.has(d) && theirs.has(d)
  let past = 0
  for (let d = addDays(today, -1); done(d); d = addDays(d, -1)) past++
  const m = mine.has(today)
  const t = theirs.has(today)
  return { count: past + (m && t ? 1 : 0), mine: m, theirs: t, atRisk: past > 0 && !(m && t) }
}

export function soloStreak(days: ReadonlySet<string>, today: string): number {
  let n = days.has(today) ? 1 : 0
  for (let d = addDays(today, -1); days.has(d); d = addDays(d, -1)) n++
  return n
}
