import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play, Pause, LoaderCircle, Shuffle, CalendarDays, Sunrise, Sun, Moon, MoonStar, ChevronLeft, Palette } from 'lucide-react'
import { hijriToday, placeholderPrayers } from '../lib/datetime'
import { usePrayerTimes } from '../hooks/usePrayerTimes'
import { formatPrayerTime, nextPrayerIndex } from '../lib/aladhan'
import { getReciter, ayahAudioUrl } from '../lib/quran'
import { VERSES, randomVerseIndex } from '../data/verses'
import { StarMotif, PatternBg } from '../components/ornaments'
import ThemeSheet from '../components/ThemeSheet'
import { useTheme } from '../lib/theme'
import { haptic } from '../lib/storage'

const prayerIcon = (key: string) => {
  if (key === 'fajr' || key === 'isha') return Moon
  if (key === 'sunrise' || key === 'maghrib') return Sunrise
  return Sun
}

const exploreItems = [
  { to: '/quran', title: 'القرآن الكريم', subtitle: 'اقرأ وتدبر', img: '/images/quran.jpg' },
  { to: '/tasbih', title: 'المسبحة', subtitle: 'سبّح واستغفر', img: '/images/tasbih.jpg' },
  { to: '/adhkar/morning', title: 'أذكار الصباح', subtitle: 'بداية يومك', img: '/images/morning.jpg' },
  { to: '/adhkar/evening', title: 'أذكار المساء', subtitle: 'راحة قلبك', img: '/images/evening.jpg' },
]

export default function Home() {
  const { data } = usePrayerTimes()
  const { dark, toggleDark } = useTheme()
  const [themeOpen, setThemeOpen] = useState(false)
  const prayers = data?.prayers ?? placeholderPrayers
  const nextIdx = nextPrayerIndex(prayers)
  const hijriText = data?.hijri.text ?? hijriToday()

  // Random verse with working per-verse audio
  const [verseIdx, setVerseIdx] = useState(() => randomVerseIndex())
  const verse = VERSES[verseIdx]
  const verseAudio = useRef<HTMLAudioElement | null>(null)
  const [versePlaying, setVersePlaying] = useState(false)
  const [verseLoading, setVerseLoading] = useState(false)

  const disposeAudio = () => {
    verseAudio.current?.pause()
    verseAudio.current = null
    setVersePlaying(false)
    setVerseLoading(false)
  }

  useEffect(() => disposeAudio, [])

  const toggleVerse = () => {
    haptic()
    let a = verseAudio.current
    if (!a) {
      a = new Audio(ayahAudioUrl(verse.global, getReciter()))
      a.addEventListener('playing', () => {
        setVersePlaying(true)
        setVerseLoading(false)
      })
      a.addEventListener('pause', () => setVersePlaying(false))
      a.addEventListener('waiting', () => setVerseLoading(true))
      a.addEventListener('ended', () => setVersePlaying(false))
      a.addEventListener('error', () => {
        setVerseLoading(false)
        setVersePlaying(false)
      })
      verseAudio.current = a
    }
    if (a.paused) {
      setVerseLoading(true)
      void a.play().catch(() => setVerseLoading(false))
    } else {
      a.pause()
    }
  }

  const shuffleVerse = () => {
    haptic()
    disposeAudio() // stop current audio so the new verse starts fresh
    setVerseIdx((i) => randomVerseIndex(i))
  }

  return (
    <div>
      {/* Header over the themed background */}
      <header className="px-5 pb-1 pt-12">
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <button
              onClick={() => {
                haptic()
                toggleDark()
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-clay shadow-card"
              aria-label="الوضع الليلي"
            >
              {dark ? <Sun size={21} /> : <MoonStar size={21} />}
            </button>
            <button
              onClick={() => setThemeOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-clay shadow-card"
              aria-label="تغيير الخلفية"
            >
              <Palette size={21} />
            </button>
          </div>
          <p className="text-[15px] font-semibold text-ink">السلام عليكم</p>
        </div>

        <div className="mt-12 text-right">
          <h1 className="text-[31px] font-bold leading-snug text-ink">
            هداية يومك
            <br />
            تبدأ بذكر الله
          </h1>
        </div>
      </header>

      {/* Prayer strip */}
      <Link
        to="/prayer"
        className="relative z-10 mx-4 mt-6 block rounded-3xl border border-line bg-paper p-2 shadow-soft"
      >
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {prayers.map((p, i) => {
            const Icon = prayerIcon(p.key)
            const active = i === nextIdx
            const f = formatPrayerTime(p.time)
            return (
              <div
                key={p.key}
                className={[
                  'flex min-w-[58px] flex-1 flex-col items-center gap-1 rounded-2xl px-1.5 py-2.5 transition',
                  active ? 'bg-gradient-to-b from-gold to-clay text-paper shadow-md' : 'text-ink',
                ].join(' ')}
              >
                <Icon size={17} className={active ? 'text-paper' : 'text-clay'} />
                <span className="text-[12px] font-medium">{p.name}</span>
                <span className={['text-[11px]', active ? 'text-paper/90' : 'text-mute'].join(' ')}>
                  {f.time}
                </span>
              </div>
            )
          })}
        </div>
      </Link>

      {/* Verse of the day */}
      <section className="px-5 pt-6">
        <div className="relative overflow-hidden rounded-3xl shadow-soft">
          <img src="/images/verse.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-br from-espresso/88 via-espresso/72 to-espresso/92" />
          <div className="relative p-6 text-paper">
            <StarMotif size={26} className="mb-3 text-gold-soft" />
            <p className="min-h-[3.5rem] font-quran text-2xl leading-relaxed">{verse.text}</p>
            <p className="mt-2 text-[13px] text-paper/60">
              سورة {verse.surah}، الآية {verse.ayah}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                onClick={toggleVerse}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-paper backdrop-blur transition hover:bg-white/25 active:scale-95"
                aria-label="استماع للآية"
              >
                {verseLoading ? (
                  <LoaderCircle size={18} className="animate-spin" />
                ) : versePlaying ? (
                  <Pause size={18} fill="currentColor" />
                ) : (
                  <Play size={18} className="ms-0.5" fill="currentColor" />
                )}
              </button>
              <button
                onClick={shuffleVerse}
                className="flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-medium text-paper backdrop-blur transition hover:bg-white/20 active:scale-95"
                aria-label="آية أخرى"
              >
                <Shuffle size={16} />
                آية أخرى
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Explore grid */}
      <section className="px-5 pt-6">
        <h2 className="mb-3 text-right text-[15px] font-bold text-ink">استكشف</h2>
        <div className="grid grid-cols-2 gap-3">
          {exploreItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="group relative flex aspect-[1.15] flex-col justify-end overflow-hidden rounded-3xl text-paper shadow-card transition active:scale-[0.98]"
            >
              <img
                src={item.img}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/92 via-espresso/35 to-transparent" />
              <div className="relative p-4">
                <span className="block text-[16px] font-bold drop-shadow">{item.title}</span>
                <span className="text-[12px] text-paper/75">{item.subtitle}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Hijri calendar card */}
      <section className="px-5 pt-4">
        <Link
          to="/calendar"
          className="relative flex items-center justify-between overflow-hidden rounded-3xl border border-line bg-paper p-4 shadow-card transition active:scale-[0.99]"
        >
          <PatternBg className="text-clay" opacity={0.05} />
          <div className="relative flex items-center gap-3">
            <ChevronLeft size={18} className="text-mute" />
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-clay">
              <CalendarDays size={22} />
            </div>
          </div>
          <div className="relative text-right">
            <p className="text-[15px] font-bold text-ink">التقويم الهجري</p>
            <p className="text-[13px] text-mute">{hijriText}</p>
          </div>
        </Link>
      </section>

      {/* Footer quote */}
      <section className="px-5 pb-6 pt-6">
        <div className="flex items-center justify-center gap-2 text-clay">
          <StarMotif size={15} />
          <p className="text-[14px] font-bold text-ink">أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ</p>
          <StarMotif size={15} />
        </div>
      </section>

      <ThemeSheet open={themeOpen} onClose={() => setThemeOpen(false)} />
    </div>
  )
}
