import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Share2, Check, RotateCcw } from 'lucide-react'
import { adhkarSets, type AdhkarSetId } from '../data/adhkar'
import { useDailyState, haptic } from '../lib/storage'
import { StarMotif } from '../components/ornaments'
import { ArabesqueDivider, Medallion, type DecorVariant } from '../components/decor'
import ShareImageSheet from '../components/ShareImageSheet'
import type { CardData } from '../lib/shareImage'
import { toArabicNumber } from '../lib/datetime'

export default function Adhkar() {
  const { setId } = useParams<{ setId: AdhkarSetId }>()
  const set = setId && adhkarSets[setId] ? adhkarSets[setId] : adhkarSets.morning
  const items = set.items
  const variant: DecorVariant = set.id === 'evening' ? 'evening' : 'morning'

  // remaining[id] = how many repeats are still left
  const initial = useMemo(
    () => Object.fromEntries(items.map((d) => [d.id, d.repeat])),
    [items],
  )
  const [remaining, setRemaining] = useDailyState<Record<string, number>>(
    `adhkar:${set.id}`,
    initial,
  )
  const [shareData, setShareData] = useState<CardData | null>(null)

  const get = (id: string, fallback: number) =>
    remaining[id] === undefined ? fallback : remaining[id]

  const doneCount = items.filter((d) => get(d.id, d.repeat) === 0).length
  const progress = Math.round((doneCount / items.length) * 100)

  const tap = (id: string) => {
    const cur = get(id, items.find((d) => d.id === id)!.repeat)
    if (cur <= 0) return
    haptic(cur - 1 === 0 ? 30 : 12)
    setRemaining((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? cur) - 1) }))
  }

  const reset = () => {
    haptic(20)
    setRemaining(initial)
  }

  return (
    <div>
      {/* Header */}
      <header className="sticky top-0 z-20 rounded-b-3xl bg-cream px-5 pb-4 pt-10 shadow-sm">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
            aria-label="رجوع"
          >
            <ArrowRight size={20} />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <h1 className="text-xl font-bold text-ink">{set.title}</h1>
              <p className="text-[12px] text-mute">{set.subtitle}</p>
            </div>
            <Medallion variant={variant} size={28} />
          </div>
          <button
            onClick={reset}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-mute shadow-card"
            aria-label="إعادة"
          >
            <RotateCcw size={18} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
            <div
              className="h-full rounded-full bg-gradient-to-l from-gold to-clay transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-[12px] font-semibold text-mute">
            {toArabicNumber(doneCount)}/{toArabicNumber(items.length)}
          </span>
        </div>
      </header>

      {/* Decorative divider */}
      <ArabesqueDivider variant={variant} width={260} className="mx-auto mt-2" />

      {progress === 100 && (
        <div className="mx-5 mt-4 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-gold/20 to-clay/15 px-4 py-3 text-clay">
          <StarMotif size={18} />
          <span className="text-[14px] font-semibold text-ink">
            تقبّل الله، أتممت {set.title}
          </span>
        </div>
      )}

      {/* Cards */}
      <div className="flex flex-col gap-4 px-5 pt-4">
        {items.map((d) => {
          const left = get(d.id, d.repeat)
          const done = left === 0
          return (
            <article
              key={d.id}
              onClick={() => tap(d.id)}
              className={[
                'relative cursor-pointer overflow-hidden rounded-3xl border shadow-card transition active:scale-[0.99]',
                done ? 'border-line/60 bg-sand/50' : 'border-line bg-paper',
              ].join(' ')}
            >
              <div className="p-5">
                <ArabesqueDivider
                  variant={variant}
                  width={180}
                  className={['mx-auto mb-4', done ? 'opacity-40' : ''].join(' ')}
                />
                <p
                  className={[
                    'font-quran text-right text-[22px] leading-loose',
                    done ? 'text-mute' : 'text-ink',
                  ].join(' ')}
                >
                  {d.text}
                </p>

                {d.note && (
                  <p className="mt-3 text-right text-[12px] leading-relaxed text-mute">{d.note}</p>
                )}

                <div className="mt-4 flex items-center justify-between">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    haptic()
                    setShareData({ text: d.text, source: set.title, kind: 'dhikr' })
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-clay transition active:scale-90"
                  aria-label="مشاركة"
                >
                  <Share2 size={16} />
                </button>

                <div
                  className={[
                    'flex h-12 min-w-[64px] items-center justify-center gap-1 rounded-full px-4 text-[17px] font-bold transition animate-pop',
                    done
                      ? 'bg-clay/15 text-clay'
                      : 'bg-gradient-to-b from-gold to-clay text-paper shadow-md',
                  ].join(' ')}
                  key={left}
                >
                  {done ? (
                    <Check size={20} />
                  ) : (
                    <span>{toArabicNumber(left)}</span>
                  )}
                </div>
              </div>
            </div>
            </article>
          )
        })}
      </div>

      <ShareImageSheet data={shareData} onClose={() => setShareData(null)} />
    </div>
  )
}
