export type Kinds = typeof import('../objects')
/** The pieces share one file with their light and their motion, fetched after the page is up. */
let kit: Promise<Kinds> | null = null
export const objects = () => (kit ??= import('../objects').catch((e: unknown) => {
  kit = null
  throw e
}))

/** The scene behind the page builds first. Two at once would hold the graphics chip, and the finger with it. */
let done = () => {}
export const settled = new Promise<void>((resolve) => (done = resolve))
export const settle = () => done()
