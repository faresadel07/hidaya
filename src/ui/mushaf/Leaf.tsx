import { memo, useEffect, useState, type CSSProperties } from 'react'
import { num } from '../../lib/format'
import { pageFont, type Ink, type PageFont } from '../../lib/glyphs'
import { EN, t } from '../../lib/i18n'
import { firstOnPage, juzOf, PAGES, placeOf, SURAHS, surahName, surahTitle, type Line } from '../../lib/quran'

const Star = () => (
  <svg width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
    <rect x="5" y="5" width="14" height="14" />
    <rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)" />
  </svg>
)

/** The shape of a page while it is on its way, so the paper is never blank. */
export const Waiting = () => (
  <div className="waiting" role="status">
    <span className="sr">{t('تُفتح الصفحة')}</span>
    {Array.from({ length: 13 }, (_, i) => <i key={i} />)}
  </div>
)

interface LeafProps {
  page: number
  lines: Line[]
  text: string[] | null
  ink: Ink
  tajweed: boolean
  from: number
  to: number
  playing: number
  /** While memorising, the ayat uncovered so far; the others are hidden. Null when nothing is hidden. */
  seen: ReadonlySet<number> | null
}
/** One printed page: its running head, its fifteen lines, its number. */
export const Leaf = memo(function Leaf({ page, lines, text, ink, tajweed, from, to, playing, seen: uncovered }: LeafProps) {
  const [state, setState] = useState<{ font: PageFont; ok: boolean } | null>(null)
  // A page is never left empty: when its font is slow to come, the words show in the bundled typeface until it does.
  const [late, setLate] = useState(false)
  useEffect(() => {
    let live = true
    const wait = window.setTimeout(() => setLate(true), 450)
    const load = () => {
      const { font, ready } = pageFont(page, ink, tajweed)
      ready.then(
        () => {
          if (!live) return
          window.removeEventListener('online', load)
          setState({ font, ok: true })
        },
        () => live && setState({ font, ok: false }),
      )
    }
    load()
    window.addEventListener('online', load)
    return () => {
      live = false
      window.removeEventListener('online', load)
      window.clearTimeout(wait)
    }
  }, [page, ink, tajweed])

  const first = firstOnPage(page)
  const last = page < PAGES ? firstOnPage(page + 1) - 1 : 6236
  const names = [...new Set([placeOf(first).surah, ...SURAHS.filter((s) => s.page === page)])].map(surahName)
  const seen = new Set<number>()
  const hidden = (id: number) => uncovered !== null && !uncovered.has(id)
  const mark = (id: number) => (hidden(id) ? 'veiled' : id >= from && id <= to ? 'sel' : id === playing ? 'now' : undefined)
  const label = (id: number) => {
    const { ayah } = placeOf(id)
    return hidden(id) ? t('الآية {0}، مخفية', num(ayah)) : t('الآية {0}{1}', num(ayah), text ? `: ${text[id - 1]}` : '')
  }
  const button = (id: number) => (seen.has(id) ? { 'aria-hidden': true } : (seen.add(id), { role: 'button', tabIndex: 0, 'aria-label': label(id) }))

  return (
    <section className="leaf" aria-label={t('صفحة {0}', num(page))}>
      <div className="running">
        <span>{names.map((n) => (EN ? n : t('سورة {0}', n))).slice(-2).join(t('، '))}</span>
        <span>{t('الجزء {0}', num(juzOf(first)))}</span>
      </div>
      <div className="lines">
        {!state && late && !text && <Waiting />}
        {state?.ok || (!state && !(late && text)) ? (
          <div
            className={state?.font.darkInk ? 'fit inverted' : 'fit'}
            style={{ fontFamily: state?.font.family, fontPalette: state?.font.palette, opacity: state ? 1 : 0, transition: 'opacity .25s' } as CSSProperties}
          >
            {lines.map((line, i) => {
              if (typeof line === 'string') {
                if (line === 'b') return <div key={i} className="line basmala">{text?.[0]}</div>
                const n = Number(line.slice(1))
                return (
                  <h2 key={i} className="line head" aria-label={surahTitle(SURAHS[n - 1])}>
                    <Star />
                    <b aria-hidden>{String(n).padStart(3, '0')}surah</b>
                    <Star />
                  </h2>
                )
              }
              const parts = []
              for (let k = 0; k < line.length; k += 2) {
                const id = line[k] as number
                parts.push(
                  <span key={id} data-a={id} className={mark(id)} {...button(id)}>
                    {line[k + 1]}
                  </span>,
                )
              }
              return <div key={i} className="line">{parts}</div>
            })}
          </div>
        ) : (
          // Without the font of the page the same verified words appear in the bundled typeface.
          <div className="fallback">
            {text &&
              Array.from({ length: last - first + 1 }, (_, i) => first + i).map((id) => {
                const { surah, ayah } = placeOf(id)
                return (
                  <span key={id}>
                    {ayah === 1 && (
                      <>
                        <b style={{ display: 'block', fontFamily: 'var(--ui)', fontSize: '.8em' }}>{surahTitle(surah)}</b>
                        {surah.n !== 1 && surah.n !== 9 && <span style={{ display: 'block' }}>{text[0]}</span>}
                      </>
                    )}
                    <span data-a={id} className={mark(id)} {...button(id)}>
                      {text[id - 1]} {num(ayah)}
                    </span>{' '}
                  </span>
                )
              })}
          </div>
        )}
      </div>
      <span className="folio num">{num(page)}</span>
    </section>
  )
})
