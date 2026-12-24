import { cityName, DIR, t } from '../lib/i18n'
import { animate } from 'motion'
import { BookMarked, CalendarDays, ChevronDown, Compass, MapPin, Quote, Settings as Cog, Share2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { dayIn } from '../../shared/streak'
import { resolve } from '../lib/content'
import { clock, clockText, num, remaining, weekday } from '../lib/format'
import { hijri, hijriText } from '../lib/hijri'
import { FIVE, PRAYER_NAMES, prayerState, type Place } from '../lib/prayer'
import { DAILY_AYAT, firstOnPage, loadAdhkar, placeOf, surahName, type DhikrSet } from '../lib/quran'
import { sky, skyAt } from '../lib/sky'
import { social } from '../lib/social'
import { doneCount, progress, reading, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { sunAltitude } from '../lib/sun'
import { Avatar, Lantern } from '../ui/bits'
import { byNeed, openGift } from '../ui/give'
import { Beads } from '../ui/icons'
import { useData, useNow } from '../ui/hooks'
import { PlaceSheet } from '../ui/PlaceSheet'
import { scrubbing, stageView, useMood } from '../ui/mood'

const DAY = 86_400_000
const [W, H, TOP, FLOOR] = [360, 148, 16, 132]

/** The day runs the way the language reads. */
const across = (f: number) => W * (DIR === 1 ? 1 - f : f)
const midnight = (at: Date, tz: string) => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(at)
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0)
  return Math.floor(at.getTime() / 1000) * 1000 - ((get('hour') * 60 + get('minute')) * 60 + get('second')) * 1000
}

/** The real path of the sun today, right to left. Drag it and the whole sky follows. */
function SunPath({ now, place, dots, onScrub }: { now: Date; place: Place; dots: { key: string; at: Date }[]; onScrub: (at: Date | null) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const start = midnight(now, place.tz)
  const [free, setFree] = useState<number | null>(null)
  const back = useRef<{ stop: () => void } | null>(null)

  const { path, y } = useMemo(() => {
    const alts = Array.from({ length: 97 }, (_, i) => sunAltitude(new Date(start + (i / 96) * DAY), place.lat, place.lng))
    const [lo, hi] = [Math.min(...alts), Math.max(...alts)]
    const y = (alt: number) => FLOOR - ((alt - lo) / (hi - lo)) * (FLOOR - TOP)
    return { y, path: alts.map((a, i) => `${i ? 'L' : 'M'}${across(i / 96).toFixed(1)} ${y(a).toFixed(1)}`).join('') }
  }, [start, place.lat, place.lng])

  const spot = (f: number) => ({ x: across(f), y: y(sunAltitude(new Date(start + f * DAY), place.lat, place.lng)) })
  const live = (now.getTime() - start) / DAY
  const f = free ?? live
  const orb = spot(f)
  const horizon = y(-0.8)

  // Keep the painted sun exactly under the point on the path, also while scrolling.
  const { x: ox, y: oy } = orb
  const align = useCallback(() => {
    const r = box.current?.getBoundingClientRect()
    if (!r?.width) return
    // On wide screens the mosque stands under this column, not in the middle of the window.
    const centre = ((r.left + r.width / 2) / window.innerWidth) * 2 - 1
    stageView.set((v) => (Math.abs(v.centre - centre) < 0.002 ? v : { ...v, centre }))
    sky.set((s) => ({ ...s, x: (r.left + (ox / W) * r.width) / window.innerWidth, y: (r.top + (oy / H) * r.height) / window.innerHeight }))
  }, [ox, oy])
  useEffect(() => {
    align()
    const screen = box.current?.closest('.screen')
    screen?.addEventListener('scroll', align, { passive: true })
    window.addEventListener('resize', align)
    // The path also moves when something beside it loads and grows.
    const page = box.current?.closest('.today')
    const watch = new ResizeObserver(align)
    if (page) for (const el of [page, ...page.children]) watch.observe(el)
    return () => {
      watch.disconnect()
      screen?.removeEventListener('scroll', align)
      window.removeEventListener('resize', align)
    }
  }, [align])

  const show = (v: number) => {
    const at = new Date(start + v * DAY)
    setFree(v)
    onScrub(at)
    sky.set((s) => ({ ...s, ...skyAt(at, place.lat, place.lng) }))
  }
  const release = () => {
    if (free === null) return
    back.current = animate(free, (Date.now() - start) / DAY, {
      type: 'spring',
      bounce: 0,
      duration: 0.9,
      onUpdate: show,
      onComplete: () => {
        setFree(null)
        onScrub(null)
        scrubbing.set(false)
      },
    })
  }
  useEffect(
    () => () => {
      back.current?.stop()
      scrubbing.set(false)
      stageView.set((v) => ({ ...v, centre: 0 }))
    },
    [],
  )
  const at = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.min(0.9999, Math.max(0, DIR === 1 ? 1 - (e.clientX - r.left) / r.width : (e.clientX - r.left) / r.width))
  }
  return (
    <div
      className="arc"
      ref={box}
      aria-hidden
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        back.current?.stop()
        scrubbing.set(true)
        show(at(e))
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && show(at(e))}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <svg viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <clipPath id="above"><rect x="-4" y="0" width={W + 8} height={horizon} /></clipPath>
          <clipPath id="below"><rect x="-4" y={horizon} width={W + 8} height={H} /></clipPath>
        </defs>
        <line x1="0" x2={W} y1={horizon} y2={horizon} stroke="#fff" strokeOpacity=".28" strokeWidth=".8" />
        <path d={path} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinejoin="round" clipPath="url(#above)" />
        <path d={path} fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="2" strokeLinejoin="round" clipPath="url(#below)" />
        {dots.map((d) => {
          const p = spot((d.at.getTime() - start) / DAY)
          return <circle key={d.key} cx={p.x} cy={p.y} r="3.6" fill="#fff" fillOpacity={d.at.getTime() <= start + f * DAY ? 1 : 0.6} />
        })}
        <circle cx={orb.x} cy={orb.y} r="13" fill="none" stroke="#fff" strokeOpacity={free === null ? 0.35 : 0.9} strokeWidth="1.4" />
      </svg>
    </div>
  )
}

function dailyAdhkar(current: string | null): 'morning' | 'evening' | 'prayer' | 'sleep' {
  if (current === 'asr' || current === 'maghrib') return 'evening'
  if (current === 'isha') return 'sleep'
  return current === 'dhuhr' ? 'prayer' : 'morning'
}

const RINGS = [
  { id: 'morning', name: t('الصباح'), colour: '#ffc56e', deep: '#ff9d3f' },
  { id: 'evening', name: t('المساء'), colour: '#ff8f7e', deep: '#e75a7c' },
  { id: 'sleep', name: t('النوم'), colour: '#8fb6ff', deep: '#6a7df0' },
] as const

/** Morning, evening and sleep adhkar as three rings that close through the day. */
function DayRings({ sets, day, now }: { sets: DhikrSet[]; day: string; now: string }) {
  const done = useStore(progress)
  const rows = RINGS.map((r) => {
    const items = sets.find((s) => s.id === r.id)?.items ?? []
    return { ...r, all: items.length, got: items.filter((i) => doneCount(done, day, r.id, i.id) >= i.repeat).length }
  })
  return (
    <section className="glass day khatam" style={{ '--from': '100% 0%' } as CSSProperties} aria-label={t('أذكار يومك')}>
      <div className="rings" aria-hidden>
        <svg className="wheel" viewBox="0 0 132 132">
          <defs>
            {RINGS.map((r) => (
              <linearGradient key={r.id} id={`ring-${r.id}`}>
                <stop stopColor={r.colour} />
                <stop offset="1" stopColor={r.deep} />
              </linearGradient>
            ))}
          </defs>
          {rows.map((r, i) => {
            const radius = 59 - i * 14
            const c = 2 * Math.PI * radius
            return (
              <g key={r.id} stroke={`url(#ring-${r.id})`}>
                <circle className="track" cx="66" cy="66" r={radius} />
                <circle className="value" cx="66" cy="66" r={radius} strokeDasharray={c} strokeDashoffset={c * (1 - (r.all ? r.got / r.all : 0))} opacity={r.got ? 1 : 0} />
              </g>
            )
          })}
        </svg>
        <Beads size={24} />
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.id} aria-current={r.id === now || undefined}>
            <Link to={`/adhkar/${r.id}`}>
              <i style={{ background: r.colour }} />
              <b>{r.name}</b>
              <span className="num">{r.all > 0 && (r.got === r.all ? t('اكتملت') : t('{0} من {1}', num(r.got), num(r.all)))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const TOOLS = [
  { to: '/tasbih', label: t('المسبحة'), Icon: Beads, a: '#f2b45f', b: '#c06a1e' },
  { to: '/qibla', label: t('القبلة'), Icon: Compass, a: '#4cc2a8', b: '#14746a' },
  { to: '/calendar', label: t('التقويم'), Icon: CalendarDays, a: '#7ea2ff', b: '#3a55c8' },
  { to: '/hadith', label: t('الحديث'), Icon: Quote, a: '#d98bd0', b: '#8a3f95' },
] as const

export default function Today() {
  const now = useNow(1000)
  const s = useStore(settings)
  const page = useStore(reading)
  const { state } = useStore(social)
  const [picking, setPicking] = useState(false)
  const [scrub, setScrub] = useState<Date | null>(null)
  useMood(null, 0)

  const { today, next, current } = prayerState(now, s.place, s)
  const day = dayIn(s.place.tz, now)
  const adhkar = useData('adhkar', loadAdhkar).data ?? []
  const pick = DAILY_AYAT[Math.floor(Date.parse(day) / DAY) % DAILY_AYAT.length]
  const daily = `q:${pick[0]}:${pick[1]}-${pick[2]}`
  const verse = useData(daily, () => resolve(daily)).data
  const { surah } = placeOf(firstOnPage(page.page))
  const face = scrub ? clock(scrub, s.place.tz) : clock(next.at, s.place.tz)
  const lit = !!state?.me.sentToday

  return (
    <div className="page wide today">
      <div className="left">
        <div className="bar">
          <button className="where press" onClick={() => setPicking(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, fontWeight: 600 }}>
            <MapPin size={18} aria-hidden /> {s.placeChosen ? cityName(s.place.name) : t('اختر مدينتك')} <ChevronDown size={16} aria-hidden />
          </button>
          <Link className="round glass" to="/settings" aria-label={t('الإعدادات')}>
            <Cog size={21} />
          </Link>
        </div>
        <div className="hero">
          <p className="sub">
            {t('{0}، {1}', weekday(now, s.place.tz), hijriText(hijri(now, s.place.tz, s.hijriShift)))}
          </p>
          <h1 className="next">{scrub ? t('السماء عند') : t('صلاة {0}', t(PRAYER_NAMES[next.key]))}</h1>
          <p className="big num">
            {face.time}
            <small>{face.half}</small>
          </p>
          <p className="sub num">{scrub ? cityName(s.place.name) : next.at.getTime() - now.getTime() < 60_000 ? t('حان وقتها') : t('بعد {0}', remaining(next.at.getTime() - now.getTime()))}</p>
          <SunPath now={now} place={s.place} dots={FIVE.map((key) => ({ key, at: today[key] }))} onScrub={setScrub} />
        </div>
        <Link to="/prayer" className="glass times-card" style={{ display: 'block' }}>
          <ul className="times">
            {FIVE.map((k) => (
              <li key={k} aria-current={next.key === k && next.at.getTime() === today[k].getTime() ? 'true' : undefined}>
                {t(PRAYER_NAMES[k])}
                <b className="num">{clock(today[k], s.place.tz).time}</b>
              </li>
            ))}
          </ul>
        </Link>
      </div>

      <div className="grid">
        <DayRings sets={adhkar} day={day} now={dailyAdhkar(current)} />
        <div className="duo">
          <Link to={`/mushaf/${page.page}`} className="folio-card">
            <span className="surah-name" dir="ltr" aria-hidden>
              {String(surah.n).padStart(3, '0')}
            </span>
            <span>
              <b>{page.at ? t('أكمل القراءة') : t('ابدأ القراءة')}</b>
              <span className="at">
                {t('{0}، صفحة {1}', surahName(surah), num(page.page))}
              </span>
            </span>
          </Link>
          <Link to="/friends" className="glass lantern-card khatam" style={{ '--from': '50% 0%' } as CSSProperties}>
            <span style={{ display: 'grid', placeItems: 'center' }}>
              <Lantern size={66} lit={lit} half={!lit && (state?.me.streak ?? 0) > 0} />
            </span>
            <span>
              <b style={{ display: 'block', fontSize: '1.06rem' }}>{state?.friends.length ? t('الصحبة') : t('صحبة على خير')}</b>
              <span className="muted">{!state?.friends.length ? t('آية كل يوم بينكم') : lit ? t('فانوسك مضاء اليوم') : t('أرسل آية اليوم')}</span>
            </span>
          </Link>
        </div>

        {!!state?.friends.length && (
          <ul className="glass card friends-row">
            {byNeed(state.friends).slice(0, 4).map((f) => (
              <li key={f.id} style={{ width: 'auto', flex: 1 }}>
                <Link to={`/friends/${f.id}`} style={{ display: 'grid', justifyItems: 'center', gap: 7 }}>
                  <Avatar name={f.name} hue={f.hue} size={50} ring={f.streak.mine && f.streak.theirs ? 'done' : 'waiting'} />
                  <span className="name">{f.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="glass card khatam" style={{ display: 'grid', gap: 10, '--from': '0% 100%' } as CSSProperties}>
          <div className="bar" style={{ minHeight: 40 }}>
            <span className="kicker">{t('آية اليوم')}</span>
            <button className="round" style={{ background: 'var(--fill)' }} onClick={() => openGift(daily)} aria-label={t('إرسال آية اليوم')}>
              <Share2 size={19} />
            </button>
          </div>
          <Link to={verse ? `${verse.to}?ayah=${verse.ayah}` : '/mushaf'} aria-label={verse ? undefined : t('آية اليوم')}>
            <p className="ayah" lang="ar" dir="rtl" style={{ minHeight: '4.2em' }}>{verse?.text}</p>
            {verse?.english && <p className="english" lang="en" style={{ textAlign: 'center' }}>{verse.english}</p>}
            <p className="muted" style={{ textAlign: 'center', marginTop: 6 }}>{verse?.label}</p>
          </Link>
        </div>

        <nav className="glass tools" aria-label={t('أدوات')}>
          {TOOLS.map(({ to, label, Icon, a, b }) => (
            <Link key={to} to={to}><i style={{ '--a': a, '--b': b } as CSSProperties}><Icon size={25} /></i>{label}</Link>
          ))}
        </nav>
        <Link to="/saved" className="glass card" style={{ display: 'flex', gap: 12, alignItems: 'center', paddingBlock: 15 }}>
          <BookMarked size={21} aria-hidden /> <b style={{ fontWeight: 600 }}>{t('محفوظاتك')}</b>
        </Link>
        <span className="sr" aria-live="polite">{t('الصلاة القادمة {0} الساعة {1}', t(PRAYER_NAMES[next.key]), clockText(next.at, s.place.tz))}</span>
      </div>
      <PlaceSheet open={picking} onClose={() => setPicking(false)} />
    </div>
  )
}
