import { Check, Play } from 'lucide-react'
import { useState } from 'react'
import { t } from '../lib/i18n'
import { listening, player$, reciterName, RECITERS } from '../lib/audio'
import { firstOnPage, fold, PAGES, pageOf, placeOf } from '../lib/quran'
import { change, settings } from '../lib/state'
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

export function ListenSheet() {
  const asked = useStore(listening)
  const reach = useStore(reached)
  const { reciter } = useStore(settings)
  const from = asked && asked !== 'change' ? asked.from : 0
  const start = () => {
    player$.play(from, lastOf(from, reach))
    close()
  }
  return (
    <Sheet tall open={asked !== null} onClose={close} title={t('اختر القارئ')}>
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
      <ReciterList onChosen={from ? start : () => { player$.reload(); close() }} />
    </Sheet>
  )
}
