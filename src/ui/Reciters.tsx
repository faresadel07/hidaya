import { Check, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EN, t } from '../lib/i18n'
import { listening, player$, sleep } from '../lib/audio'
import { count, num } from '../lib/format'
import { firstOnPage, fold, loadTiming, PAGES, pageOf, placeOf, surahTitle } from '../lib/quran'
import { reciterName, reciterOf, RECITERS } from '../lib/reciters'
import { change, EACH, RATES, settings } from '../lib/state'
import { createStore, useStore } from '../lib/store'
import { Chevron } from './bits'
import { Glide } from './Glide'
import { Sheet } from './Sheet'

const close = () => listening.set(null)

function ReciterList({ onChosen }: { onChosen: () => void }) {
  const { reciter } = useStore(settings)
  const [query, setQuery] = useState('')
  // Arabic letters are compared without their marks and hamzas, Latin ones without case and hyphens.
  const plain = (s: string) => (/[a-z]/i.test(s) ? s.toLowerCase().replace(/[^a-z ]/g, ' ') : fold(s))
  const q = plain(query).trim()
  const found = RECITERS.filter((r) => plain(`${r.name} ${r.style ?? ''}`).includes(q))
  return (
    <>
      <input className="field search" type="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ابحث عن قارئ')} aria-label={t('ابحث عن قارئ')} />
      {found.length ? (
        <ul className="list" role="radiogroup" aria-label={t('القارئ')}>
          {found.map((r) => (
            <li key={r.id}>
              <button
                className="row"
                role="radio"
                aria-checked={reciter === r.id}
                onClick={() => {
                  change({ reciter: r.id })
                  onChosen()
                }}
              >
                <span className="grow">
                  <b>{r.name}</b>
                  {r.style && <span>{r.style}</span>}
                </span>
                {reciter === r.id && <Check size={20} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted" role="status">{t('لا يوجد قارئ بهذا الاسم.')}</p>
      )}
    </>
  )
}

/** One row that shows the reciter and opens the list, for the reading options. */
export function ReciterRow() {
  const { reciter } = useStore(settings)
  return (
    <button className="row" onClick={() => listening.set('change')}>
      <span className="grow"><b>{t('القارئ')}</b></span>
      <span className="end">{reciterName(reciter)}<Chevron /></span>
    </button>
  )
}

const REACH = [['page', t('هذه الصفحة')], ['surah', t('السورة')], ['all', t('متواصل')]] as const
type Reach = (typeof REACH)[number][0]
const reached = createStore<Reach>('all')
const lastOf = (from: number, reach: Reach) => {
  const { surah } = placeOf(from)
  const page = pageOf(from)
  return reach === 'surah' ? surah.first + surah.ayat - 1 : reach === 'page' && page < PAGES ? firstOnPage(page + 1) - 1 : 6236
}

/** For memorising: how many times each ayah is heard before the next, and how fast. */
function Practice() {
  const { each, rate } = useStore(settings)
  return (
    <div className="practice">
      <p className="muted">{t('تكرار كل آية')}</p>
      <Glide className="segmented" role="radiogroup" label={t('تكرار كل آية')} index={EACH.indexOf(each)}>
        {EACH.map((n) => (
          <button key={n} data-g className="num" role="radio" aria-checked={each === n} aria-label={count(n, 'تكرار واحد', 'تكراران', 'تكرارات', 'تكرارا')} onClick={() => change({ each: n })}>{num(n)}</button>
        ))}
      </Glide>
      <p className="muted">{t('سرعة التلاوة')}</p>
      <Glide className="segmented" role="radiogroup" label={t('سرعة التلاوة')} index={RATES.indexOf(rate)}>
        {RATES.map((n) => (
          <button key={n} data-g className="num" role="radio" aria-checked={rate === n} onClick={() => change({ rate: n })}>{n === 1 ? t('عادية') : num(EN ? `${n}×` : String(n).replace('.', '٫'))}</button>
        ))}
      </Glide>
    </div>
  )
}

const RESTS = [0, 15, 30, 60, 'surah'] as const
type Rest = (typeof RESTS)[number]
/** Stops the recitation by itself, for those who fall asleep to it. */
function SleepTimer({ value, onChange }: { value: Rest; onChange: (v: Rest) => void }) {
  return (
    <div className="practice">
      <p className="muted">{t('مؤقت النوم، بالدقائق')}</p>
      <Glide className="segmented" role="radiogroup" label={t('مؤقت النوم، بالدقائق')} index={RESTS.indexOf(value)}>
        {RESTS.map((r) => (
          <button key={r} data-g className="num" role="radio" aria-checked={value === r} onClick={() => onChange(r)}>{r === 0 ? t('بلا') : r === 'surah' ? t('السورة') : num(r)}</button>
        ))}
      </Glide>
    </div>
  )
}

export function ListenSheet() {
  const asked = useStore(listening)
  const reach = useStore(reached)
  const { reciter } = useStore(settings)
  const from = asked && asked !== 'change' ? asked.from : 0
  const [rest, setRest] = useState<Rest>(0)
  // The times of the ayat are fetched ahead, so that a surah can begin at once from any ayah.
  useEffect(() => {
    const { whole } = reciterOf(reciter)
    if (asked && whole) loadTiming(whole).catch(() => {})
  }, [asked, reciter])
  useEffect(() => {
    if (asked && asked !== 'change' && asked.reach) reached.set(asked.reach)
  }, [asked])
  const start = () => {
    player$.play(from, lastOf(from, reach))
    sleep.set(rest === 'surah' ? rest : rest ? Date.now() + rest * 60_000 : null)
    close()
  }
  return (
    <Sheet tall open={asked !== null} onClose={close} title={from && asked !== 'change' && asked?.reach ? surahTitle(placeOf(from).surah) : t('اختر القارئ')}>
      {from > 0 && (
        <>
          <Glide className="segmented" role="radiogroup" label={t('مدى الاستماع')} index={REACH.findIndex(([id]) => id === reach)}>
            {REACH.map(([id, name]) => (
              <button key={id} data-g role="radio" aria-checked={reach === id} onClick={() => reached.set(id)}>{name}</button>
            ))}
          </Glide>
          <button className="btn block" onClick={start}><Play size={18} fill="currentColor" aria-hidden />{t('استمع بصوت {0}', reciterName(reciter))}</button>
        </>
      )}
      <Practice />
      {from > 0 && <SleepTimer value={rest} onChange={setRest} />}
      <ReciterList onChosen={from ? start : () => { player$.reload(); close() }} />
    </Sheet>
  )
}
