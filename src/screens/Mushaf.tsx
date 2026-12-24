import { EN, t } from '../lib/i18n'
import { Search, X } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, dayIn } from '../../shared/streak'
import { count, num } from '../lib/format'
import { firstOnPage, fold, JUZ, loadSearch, loadText, PAGES, pageOf, placeOf, SURAHS, surahName, surahTitle } from '../lib/quran'
import { bookmarks, khatma, reading, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Ring } from '../ui/bits'
import { ago } from '../lib/format'
import { useData } from '../ui/hooks'
import { Sheet } from '../ui/Sheet'
import { useMood } from '../ui/mood'

const verses = (n: number) => count(n, 'آية واحدة', 'آيتان', 'آيات', 'آية')

function Results({ query }: { query: string }) {
  const index = useData('search', loadSearch)
  const text = useData('text', loadText).data
  const q = fold(query)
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
  const surahs = SURAHS.filter((s) => q.length > 1 && (fold(s.name).includes(q.replace(/^سوره /, '')) || (EN && surahName(s).toLowerCase().replace(/[^a-z]/g, '').includes(q.toLowerCase().replace(/[^a-z]/g, '') || '-'))))
  if (index.error) return <div className="glass empty"><p>{t('البحث غير متاح دون اتصال أول مرة.')}</p><button className="btn small" onClick={index.retry}>{t('إعادة المحاولة')}</button></div>
  if (q.length < 2) return <p className="muted">{t('اكتب كلمة من الآية أو اسم السورة.')}</p>
  return (
    <>
      {surahs.length > 0 && <ul className="glass list">{surahs.slice(0, 5).map((s) => <li key={s.n}><Link className="row" to={`/mushaf/${s.page}?ayah=${s.first}&read`}><span className="tile num">{num(s.n)}</span><span className="grow"><b>{surahTitle(s)}</b></span></Link></li>)}</ul>}
      {index.data && <p className="muted" role="status">{total ? `${verses(total)}${total > hits.length ? t('، أول {0}', num(hits.length)) : ''}` : t('لا توجد نتائج. تأكد من الإملاء أو جرّب كلمة أخرى.')}</p>}
      {hits.length > 0 && (
        <ul className="glass list">
          {hits.map((id) => {
            const { surah, ayah } = placeOf(id)
            return (
              <li key={id}>
                <Link className="row" to={`/mushaf/${pageOf(id)}?ayah=${id}`} style={{ display: 'block', paddingBlock: 14 }}>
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
      <button className="glass row" style={{ minHeight: 76 }} onClick={() => setOpen(true)}>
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
export default function Mushaf() {
  useMood(null, 0.28)
  const [view, setView] = useState<(typeof VIEWS)[number][0]>('surahs')
  const [query, setQuery] = useState('')
  const slow = useDeferredValue(query)
  const { page, at } = useStore(reading)
  const marks = useStore(bookmarks)
  const { place } = useStore(settings)
  const here = placeOf(firstOnPage(page)).surah
  return (
    <div className="page">
      <h1 className="title">{t('المصحف')}</h1>
      <div className="glass search">
        <input className="field" style={{ paddingInlineStart: 48, background: 'none' }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ابحث في القرآن الكريم')} aria-label={t('ابحث في القرآن الكريم')} enterKeyHint="search" />
        <Search size={20} aria-hidden style={{ position: 'absolute', insetInlineStart: 17, top: 16, opacity: 0.8 }} />
        {query && <button className="round" style={{ position: 'absolute', insetInlineEnd: 4, top: 4 }} onClick={() => setQuery('')} aria-label={t('مسح البحث')}><X size={18} /></button>}
      </div>
      {query.trim() ? (
        <Results query={slow} />
      ) : (
        <>
          <Link className="glass row" to={`/mushaf/${page}`} style={{ minHeight: 84 }}>
            <span className="surah-name" dir="ltr" aria-hidden>{String(here.n).padStart(3, '0')}</span>
            <span className="grow">
              <b>{at ? t('أكمل من حيث وقفت') : t('ابدأ القراءة')}</b>
              <span>{t('{0}، صفحة {1}', surahTitle(here), num(page))}</span>
            </span>
          </Link>
          <Khatma />
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }} role="tablist" aria-label={t('الفهرس')}>
            {VIEWS.map(([id, name]) => <button key={id} className="chip" role="tab" aria-selected={view === id} onClick={() => setView(id)}>{name}</button>)}
          </div>
          {view === 'surahs' && (
            <ul className="glass list">
              {SURAHS.map((s) => (
                <li key={s.n}>
                  <Link className="row" to={`/mushaf/${s.page}?ayah=${s.first}&read`}>
                    <span className="tile num">{num(s.n)}</span>
                    <span className="grow"><b>{surahName(s)}</b><span>{s.makki ? t('مكية') : t('مدنية')}{t('، ')}{verses(s.ayat)}</span></span>
                    <span className="end num">{num(s.page)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {view === 'juz' && (
            <ul className="glass list">
              {JUZ.map((id, i) => {
                const { surah, ayah } = placeOf(id)
                return (
                  <li key={id}>
                    <Link className="row" to={`/mushaf/${pageOf(id)}?ayah=${id}&read`}>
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
              <ul className="glass list">
                {marks.map((m) => {
                  const { surah, ayah } = placeOf(m.id)
                  return (
                    <li key={m.id}>
                      <Link className="row" to={`/mushaf/${pageOf(m.id)}?ayah=${m.id}`}>
                        <span className="grow"><b>{surahName(surah)} {num(ayah)}</b><span>{ago(new Date(m.at), place.tz)}</span></span>
                        <span className="end num">{num(pageOf(m.id))}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="glass empty"><p>{t('المس أي آية في المصحف ثم اختر حفظ، وستجدها هنا.')}</p></div>
            ))}
        </>
      )}
    </div>
  )
}
