import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  LoaderCircle,
  Play,
  Pause,
  Square,
  ChevronRight,
  ChevronLeft,
  Headphones,
  X,
} from 'lucide-react'
import {
  getMushafPage,
  getMushafChapters,
  getLastPage,
  setLastPage,
  TOTAL_PAGES,
  toArabicDigits,
  type MushafPage,
  type MushafChapter,
} from '../lib/mushaf'
import { useQuranAudio } from '../hooks/useQuranAudio'
import {
  getReciter,
  setReciter as persistReciter,
  reciterById,
  RECITERS,
} from '../lib/quran'
import { haptic } from '../lib/storage'

export default function MushafReader() {
  const { page: pageParam } = useParams<{ page: string }>()
  const navigate = useNavigate()
  const initial = pageParam ? Number(pageParam) : getLastPage()
  const [page, setPage] = useState(Math.min(TOTAL_PAGES, Math.max(1, initial)))

  const [data, setData] = useState<MushafPage | null>(null)
  const [chapters, setChapters] = useState<MushafChapter[]>([])
  const [imgLoaded, setImgLoaded] = useState(false)
  const [reciter, setReciterState] = useState(getReciter())
  const [panelOpen, setPanelOpen] = useState(false)

  const order = useMemo(() => (data ? data.verses.map((v) => v.id) : []), [data])
  const audio = useQuranAudio(order, reciter)

  useEffect(() => {
    getMushafChapters().then(setChapters).catch(() => {})
  }, [])

  useEffect(() => {
    let alive = true
    setData(null)
    setImgLoaded(false)
    getMushafPage(page).then((d) => alive && setData(d)).catch(() => {})
    setLastPage(page)
    window.scrollTo({ top: 0 })
    return () => {
      alive = false
    }
  }, [page])

  const chapterName = (id: number) => chapters.find((c) => c.id === id)?.name ?? ''
  const r = reciterById(reciter)

  const goPage = (p: number) => {
    if (p < 1 || p > TOTAL_PAGES) return
    haptic()
    audio.stop()
    setPage(p)
  }

  const chooseReciter = (id: string) => {
    haptic()
    setReciterState(id)
    persistReciter(id)
  }

  return (
    <div className="min-h-dvh overflow-x-hidden pb-40">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between rounded-b-3xl bg-cream px-4 pb-3 pt-10 shadow-sm">
        <button
          onClick={() => navigate('/quran')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </button>
        <div className="text-center">
          <p className="font-mushaf text-lg text-ink">{data ? chapterName(data.surahs[0]) : '...'}</p>
          <p className="text-[11px] text-mute">
            صفحة {toArabicDigits(page)} · الجزء {toArabicDigits(data?.juz ?? '')}
          </p>
        </div>
        <span className="h-10 w-10" />
      </header>

      {/* Page image */}
      <div className="relative mx-3 mt-3">
        <div className="overflow-hidden rounded-2xl bg-paper shadow-[0_8px_34px_-16px_rgba(43,38,34,0.4)] ring-1 ring-line/70">
          <img
            key={page}
            src={`/mushaf-pages/${page}.jpg`}
            alt={`صفحة ${page}`}
            className="block h-auto w-full"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgLoaded(false)}
          />
        </div>
        {!imgLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <LoaderCircle size={28} className="animate-spin text-clay" />
          </div>
        )}

        {/* Floating listen button */}
        <button
          onClick={() => {
            haptic()
            setPanelOpen(true)
          }}
          className="absolute bottom-4 left-4 flex h-14 items-center gap-2 rounded-full bg-gradient-to-b from-gold to-clay px-5 text-paper shadow-soft active:scale-95"
          aria-label="استماع"
        >
          <Headphones size={20} />
          <span className="text-[14px] font-semibold">استماع</span>
        </button>
      </div>

      {/* Page navigation */}
      <div className="mx-4 mt-3 flex items-center justify-between">
        <button
          onClick={() => goPage(page + 1)}
          disabled={page >= TOTAL_PAGES}
          className="flex items-center gap-1 rounded-full bg-paper px-4 py-2 text-[13px] font-semibold text-ink shadow-card disabled:opacity-40"
        >
          <ChevronRight size={18} />
          التالية
        </button>
        <span className="text-[12px] text-mute">
          {toArabicDigits(page)} / {toArabicDigits(TOTAL_PAGES)}
        </span>
        <button
          onClick={() => goPage(page - 1)}
          disabled={page <= 1}
          className="flex items-center gap-1 rounded-full bg-paper px-4 py-2 text-[13px] font-semibold text-ink shadow-card disabled:opacity-40"
        >
          السابقة
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* Now-playing bar */}
      {audio.currentAyah != null && (
        <div className="fixed inset-x-0 bottom-[88px] z-20 flex justify-center px-4">
          <div className="flex w-full max-w-[440px] items-center justify-between rounded-2xl border border-line bg-espresso px-4 py-3 text-paper shadow-soft">
            <button onClick={() => setPanelOpen(true)} className="flex flex-col items-start">
              <span className="text-[10px] text-paper/50">{r.name}</span>
              <span className="text-[13px] font-semibold">جارٍ التشغيل</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => audio.toggle()}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-gold to-clay text-paper shadow-md active:scale-95"
              >
                {audio.loading ? (
                  <LoaderCircle size={20} className="animate-spin" />
                ) : audio.playing ? (
                  <Pause size={20} fill="currentColor" />
                ) : (
                  <Play size={20} fill="currentColor" className="ms-0.5" />
                )}
              </button>
              <button
                onClick={audio.stop}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-paper/10 text-paper active:scale-95"
              >
                <Square size={16} fill="currentColor" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audio panel: pick reciter + ayah */}
      {panelOpen && data && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-espresso/55 backdrop-blur-sm"
          onClick={() => setPanelOpen(false)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-[460px] flex-col rounded-t-3xl bg-cream p-5 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-ink">الاستماع — اختر الشيخ والآية</h2>
              <button
                onClick={() => setPanelOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-paper text-mute shadow-card"
              >
                <X size={18} />
              </button>
            </div>

            {/* Reciter chips */}
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
              {RECITERS.map((rec) => (
                <button
                  key={rec.id}
                  onClick={() => chooseReciter(rec.id)}
                  className={[
                    'flex shrink-0 flex-col items-center rounded-2xl border px-3 py-2 text-center transition',
                    rec.id === reciter ? 'border-clay bg-paper' : 'border-line bg-paper/60',
                  ].join(' ')}
                >
                  <span className="text-[13px] font-semibold text-ink">{rec.name}</span>
                  <span className="text-[10px] text-clay">{rec.style}</span>
                </button>
              ))}
            </div>

            {/* Play whole page */}
            <button
              onClick={() => data.verses[0] && audio.playFrom(data.verses[0].id)}
              className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-gold to-clay py-3 text-[15px] font-semibold text-paper shadow-md"
            >
              <Play size={18} fill="currentColor" />
              تشغيل الصفحة كاملة
            </button>

            {/* Ayah list */}
            <div className="mt-3 flex-1 overflow-y-auto">
              {data.verses.map((v, i) => {
                const showSurah = i === 0 || data.verses[i - 1].surah !== v.surah
                const active = audio.currentAyah === v.id
                return (
                  <div key={v.id}>
                    {showSurah && (
                      <p className="mt-2 mb-1 text-right font-mushaf text-[15px] text-clay">
                        سورة {chapterName(v.surah)}
                      </p>
                    )}
                    <button
                      onClick={() => audio.playSingle(v.id)}
                      className={[
                        'mb-1 flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-right transition',
                        active ? 'bg-gradient-to-l from-gold to-clay text-paper' : 'bg-paper text-ink',
                      ].join(' ')}
                    >
                      <span>
                        {active && audio.loading ? (
                          <LoaderCircle size={16} className="animate-spin" />
                        ) : active && audio.playing ? (
                          <Pause size={16} fill="currentColor" />
                        ) : (
                          <Play size={16} fill="currentColor" />
                        )}
                      </span>
                      <span className="text-[14px] font-semibold">الآية {toArabicDigits(v.ayah)}</span>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
