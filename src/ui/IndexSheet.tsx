import { EN, t } from '../lib/i18n'
import { Check, Headphones, Search, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, dayIn } from '../../shared/streak'
import { count, num } from '../lib/format'
import { firstOnPage, fold, JUZ, loadSearch, loadText, PAGES, pageOf, placeOf, SURAHS, surahName, surahTitle } from '../lib/quran'
import { listening } from '../lib/audio'
import { bookmarks, khatma, reading, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Ring } from './bits'
import { ago } from '../lib/format'
import { useData } from './hooks'
import { Sheet } from './Sheet'
import { Glide } from './Glide'

const verses = (n: number) => count(n, 'آية واحدة', 'آيتان', 'آيات', 'آية')

function Results({ query, onGo }: { query: string; onGo: () => void }) {
  const index = useData('search', loadSearch)
  const text = useData('text', loadText).data
  const q = fold(query)
  // English names of surahs are looked up by their Latin letters alone.
  const latin = EN ? query.toLowerCase().replace(/[^a-z]/g, '') : ''
  const { hits, total } = useMemo(() => {
    const hits: number[] = []
    let total = 0
    if (index.data && q.length > 1)
      index.data.forEach((line, i) => {
        if (!` ${line}`.includes(` ${q}`) && !(q.length > 3 && line.includes(q))) return
        total++
        if (hits.length < 60) hits.push(i + 1)
      })
    return { hits, total }
  }, [index.data, q])
  const surahs = SURAHS.filter((s) => (q.length > 1 && fold(s.name).includes(q.replace(/^سوره /, ''))) || (latin.length > 1 && surahName(s).toLowerCase().replace(/[^a-z]/g, '').includes(latin)))
  if (index.error) return <div className="empty"><p>{t('البحث غير متاح دون اتصال أول مرة.')}</p><button className="btn small" onClick={index.retry}>{t('إعادة المحاولة')}</button></div>
  if (q.length < 2 && latin.length < 2) return <p className="muted">{t('اكتب كلمة من الآية أو اسم السورة.')}</p>
  return (
    <>
      {surahs.length > 0 && <ul className="list">{surahs.slice(0, 5).map((s) => <li key={s.n}><Link className="row" replace onClick={onGo} to={`/mushaf/${s.page}?ayah=${s.first}&read`}><span className="tile num">{num(s.n)}</span><span className="grow"><b>{surahTitle(s)}</b></span></Link></li>)}</ul>}
      {index.data && !(latin && surahs.length) && <p className="muted" role="status">{total ? `${verses(total)}${total > hits.length ? t('، أول {0}', num(hits.length)) : ''}` : t('لا توجد نتائج. تأكد من الإملاء أو جرّب كلمة أخرى.')}</p>}
      {hits.length > 0 && (
        <ul className="list">
          {hits.map((id) => {
            const { surah, ayah } = placeOf(id)
            return (
              <li key={id}>
                <Link className="row" replace onClick={onGo} to={`/mushaf/${pageOf(id)}?ayah=${id}`} style={{ display: 'block', paddingBlock: 14 }}>
                  <p className="ayah" style={{ fontSize: '1.35rem', textAlign: 'start', lineHeight: 1.95 }}>{text?.[id - 1]}</p>
                  <p className="muted">{surahName(surah)} {num(ayah)}</p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

function Khatma() {
  const plan = useStore(khatma)
  const { page } = useStore(reading)
  const { place } = useStore(settings)
  const [open, setOpen] = useState(false)
  const today = dayIn(place.tz)
  let body = <><b>{t('ابدأ ختمة')}</b><span>{t('قسّم المصحف على أيامك واقرأ وردا كل يوم')}</span></>
  let value = 0
  if (plan) {
    const per = Math.ceil((PAGES - plan.from + 1) / plan.days)
    const day = Math.max(0, Math.round((Date.parse(today) - Date.parse(plan.start)) / 86_400_000))
    const goal = Math.min(PAGES, plan.from + per * (day + 1) - 1)
    const left = goal - page + 1
    value = Math.max(0, (page - plan.from) / (PAGES - plan.from + 1))
    body = (
      <>
        <b>{left <= 0 ? t('أتممت ورد اليوم') : t('ورد اليوم حتى صفحة {0}', num(goal))}</b>
        <span>{left > 0 ? t('بقي {0}، ', count(left, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة')) : ''}{t('تنتهي ')}{num(addDays(plan.start, plan.days - 1).slice(5).split('-').reverse().map(Number).join('/'))}</span>
      </>
    )
  }
  return (
    <>
      <button className="row card-row" onClick={() => setOpen(true)}>
        <Ring value={value} size={46} color="var(--good)"><span className="num" style={{ fontSize: '.78rem', fontWeight: 650 }}>{t('{0}٪', num(Math.round(value * 100)))}</span></Ring>
        <span className="grow">{body}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('الختمة')}>
        <p className="muted">{t('كم يوما تريد أن تختم فيها؟')}</p>
        <ul className="list">
          {[7, 15, 30, 60, 90, 120].map((d) => (
            <li key={d}>
              <button className="row" onClick={() => { khatma.set({ days: d, start: today, from: 1 }); reading.set({ page: 1, at: Date.now() }); setOpen(false) }}>
                <span className="grow"><b>{count(d, 'يوم', 'يومان', 'أيام', 'يوما')}</b></span>
                <span className="end num">{t('{0} كل يوم', count(Math.ceil(PAGES / d), 'صفحة', 'صفحتان', 'صفحات', 'صفحة'))}</span>
              </button>
            </li>
          ))}
        </ul>
        {page > 1 && !plan && <button className="btn soft block" onClick={() => { khatma.set({ days: 30, start: today, from: page }); setOpen(false) }}>{t('أكمل من صفحة {0} في ٣٠ يوما', num(page))}</button>}
        {plan && <button className="btn danger block" onClick={() => { khatma.set(null); setOpen(false) }}>{t('إلغاء الختمة الحالية')}</button>}
      </Sheet>
    </>
  )
}

const VIEWS = [['surahs', t('السور')], ['juz', t('الأجزاء')], ['marks', t('العلامات')]] as const
function Index({ page, search, onGo }: { page: number; search: boolean; onGo: () => void }) {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>('surahs')
  const [query, setQuery] = useState('')
  const slow = useDeferredValue(query)
  const marks = useStore(bookmarks)
  const { place } = useStore(settings)
  const here = placeOf(firstOnPage(page)).surah.n
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (search) field.current?.focus({ preventScroll: true })
  }, [search])
  return (
    <>
      <div className="search">
        <input ref={field} className="field" style={{ paddingInlineStart: 46 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ابحث في القرآن الكريم')} aria-label={t('ابحث في القرآن الكريم')} enterKeyHint="search" />
        <Search size={20} aria-hidden style={{ position: 'absolute', insetInlineStart: 15, top: 14, opacity: 0.7 }} />
        {query && <button className="round" style={{ position: 'absolute', insetInlineEnd: 2, top: 2 }} onClick={() => setQuery('')} aria-label={t('مسح البحث')}><X size={18} /></button>}
      </div>
      {query.trim() || search ? (
        <Results query={slow} onGo={onGo} />
      ) : (
        <>
          <Khatma />
          <Glide className="segmented" role="tablist" label={t('الفهرس')} index={VIEWS.findIndex(([id]) => id === view)}>
            {VIEWS.map(([id, name]) => <button key={id} data-g role="tab" aria-selected={view === id} onClick={() => setView(id)}>{name}</button>)}
          </Glide>
          {view === 'surahs' && (
            <ul className="list">
              {SURAHS.map((s) => (
                <li key={s.n} className="with-play">
                  <Link className="row" replace onClick={onGo} to={`/mushaf/${s.page}?ayah=${s.first}&read`}>
                    <span className="tile num">{num(s.n)}</span>
                    <span className="grow"><b>{surahName(s)}</b><span>{s.makki ? t('مكية') : t('مدنية')}{t('، ')}{verses(s.ayat)}</span></span>
                    <span className="end num">{s.n === here && <Check size={18} aria-label={t('تقرأ هنا')} />}{num(s.page)}</span>
                  </Link>
                  <button className="round" onClick={() => listening.set({ from: s.first, reach: 'surah' })} aria-label={t('استمع إلى {0}', surahTitle(s))}><Headphones size={20} /></button>
                </li>
              ))}
            </ul>
          )}
          {view === 'juz' && (
            <ul className="list">
              {JUZ.map((id, i) => {
                const { surah, ayah } = placeOf(id)
                return (
                  <li key={id}>
                    <Link className="row" replace onClick={onGo} to={`/mushaf/${pageOf(id)}?ayah=${id}&read`}>
                      <span className="tile num">{num(i + 1)}</span>
                      <span className="grow"><b>{t('الجزء {0}', num(i + 1))}</b><span>{t('من {0} {1}', surahName(surah), num(ayah))}</span></span>
                      <span className="end num">{num(pageOf(id))}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {view === 'marks' &&
            (marks.length ? (
              <ul className="list">
                {marks.map((m) => {
                  const { surah, ayah } = placeOf(m.id)
                  return (
                    <li key={m.id}>
                      <Link className="row" replace onClick={onGo} to={`/mushaf/${pageOf(m.id)}?ayah=${m.id}`}>
                        <span className="grow"><b>{surahName(surah)} {num(ayah)}</b><span>{ago(new Date(m.at), place.tz)}</span></span>
                        <span className="end num">{num(pageOf(m.id))}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="empty"><p>{t('المس أي آية في المصحف ثم اختر حفظ، وستجدها هنا.')}</p></div>
            ))}
        </>
      )}
    </>
  )
}

/** Search, surahs, juz, bookmarks and the reading plan, over the page being read. */
export function IndexSheet({ open, search, onClose, page }: { open: boolean; search: boolean; onClose: () => void; page: number }) {
  return (
    <Sheet open={open} onClose={onClose} title={search ? t('بحث') : t('الفهرس')} tall>
      <Index page={page} search={search} onGo={onClose} />
    </Sheet>
  )
}
