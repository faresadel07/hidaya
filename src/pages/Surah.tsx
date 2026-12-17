import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  LoaderCircle,
  Play,
  Pause,
  Square,
  Share2,
  Copy,
  ListMusic,
  AArrowUp,
  AArrowDown,
  Check,
} from 'lucide-react'
import {
  getSurah,
  getReciter,
  setReciter as persistReciter,
  reciterById,
  RECITERS,
  setLastRead,
  showsBasmala,
  toArabicDigits,
  type SurahDetail,
} from '../lib/quran'
import { useQuranAudio } from '../hooks/useQuranAudio'
import { usePersistentState, haptic } from '../lib/storage'
import { ArabesqueDivider } from '../components/decor'
import ShareImageSheet from '../components/ShareImageSheet'
import type { CardData } from '../lib/shareImage'

export default function Surah() {
  const { surahNumber } = useParams<{ surahNumber: string }>()
  const n = Number(surahNumber) || 1

  const [surah, setSurah] = useState<SurahDetail | null>(null)
  const [error, setError] = useState(false)
  const [reciter, setReciterState] = useState(getReciter())
  const [selected, setSelected] = useState<number | null>(null) // numberInSurah
  const [sheetOpen, setSheetOpen] = useState(false)
  const [shareData, setShareData] = useState<CardData | null>(null)
  const [fontScale, setFontScale] = usePersistentState('quran:fontScale', 1)

  const order = useMemo(() => (surah ? surah.ayahs.map((a) => a.number) : []), [surah])
  const audio = useQuranAudio(order, reciter)

  useEffect(() => {
    let alive = true
    setSurah(null)
    setError(false)
    getSurah(n)
      .then((s) => alive && setSurah(s))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [n])

  // Auto-scroll to the active ayah during playback
  useEffect(() => {
    if (audio.currentAyah == null) return
    const el = document.getElementById(`ayah-${audio.currentAyah}`)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [audio.currentAyah])

  const chooseReciter = (id: string) => {
    haptic()
    setReciterState(id)
    persistReciter(id)
    setSheetOpen(false)
  }

  const selectAyah = (numberInSurah: number, global: number) => {
    haptic()
    setSelected(numberInSurah)
    audio.playSingle(global) // one tap plays the reciter on this ayah
    if (surah) setLastRead({ surah: n, surahName: surah.name.replace('سُورَةُ ', ''), ayah: numberInSurah })
  }

  const fontPx = Math.round(24 * fontScale)
  const r = reciterById(reciter)

  return (
    <div className="min-h-dvh overflow-x-hidden pb-40">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between rounded-b-3xl bg-cream px-5 pb-4 pt-10 shadow-sm">
        <Link
          to="/quran"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="font-mushaf text-2xl text-ink">{surah?.name ?? '...'}</h1>
        <div className="flex gap-1.5">
          <button
            onClick={() => setFontScale((s) => Math.max(0.8, +(s - 0.1).toFixed(2)))}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-mute shadow-card"
            aria-label="تصغير الخط"
          >
            <AArrowDown size={18} />
          </button>
          <button
            onClick={() => setFontScale((s) => Math.min(1.6, +(s + 0.1).toFixed(2)))}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-mute shadow-card"
            aria-label="تكبير الخط"
          >
            <AArrowUp size={18} />
          </button>
        </div>
      </header>

      {error && (
        <p className="mt-20 text-center text-[14px] text-mute">
          تعذّر تحميل السورة. تأكد من اتصالك بالإنترنت.
        </p>
      )}

      {!surah && !error && (
        <div className="flex justify-center pt-24">
          <LoaderCircle size={28} className="animate-spin text-clay" />
        </div>
      )}

      {surah && (
        /* Clean "mushaf page" so the verses stay perfectly readable
           over the themed background */
        <div className="mx-3 mb-4 mt-2 overflow-hidden rounded-[28px] bg-paper pb-8 shadow-[0_8px_34px_-16px_rgba(43,38,34,0.4)] ring-1 ring-line/70">
          <div className="h-1.5 w-full bg-gradient-to-l from-gold/50 via-clay/50 to-gold/50" />

          {/* Surah meta */}
          <div className="px-5 pt-4 text-center">
            <p className="text-[12px] text-mute">
              {surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} ·{' '}
              {toArabicDigits(surah.numberOfAyahs)} آية
            </p>
          </div>

          <ArabesqueDivider variant="morning" width={250} className="mx-auto mt-3" />

          {/* Basmala */}
          {showsBasmala(n) && (
            <p className="mt-3 text-center font-mushaf text-2xl text-ink/90">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </p>
          )}

          {/* Ayah text */}
          <div className="px-4 pt-5">
            <p
              dir="rtl"
              className="mx-auto max-w-[360px] font-mushaf text-justify leading-[2.5] text-ink [overflow-wrap:break-word] [text-align-last:center]"
              style={{ fontSize: `${fontPx}px` }}
            >
              {surah.ayahs.map((a) => {
                const isActive = audio.currentAyah === a.number
                const isSelected = selected === a.numberInSurah
                // The source prepends the Basmala to ayah 1 of every surah
                // (except Al-Fatiha/At-Tawbah). Strip it since we show a
                // dedicated Basmala header above.
                const text =
                  a.numberInSurah === 1 && showsBasmala(n)
                    ? a.text.replace(/^﻿/, '').replace(/^(\S+\s+){4}/, '')
                    : a.text.replace(/^﻿/, '')
                return (
                  <span
                    key={a.number}
                    id={`ayah-${a.number}`}
                    onClick={() => selectAyah(a.numberInSurah, a.number)}
                    className={[
                      'ayah',
                      isActive ? 'ayah-active' : isSelected ? 'ayah-selected' : '',
                    ].join(' ')}
                  >
                    {text}{' '}
                    <span
                      className="mx-0.5 inline-flex h-[1.35em] w-[1.35em] items-center justify-center rounded-full border border-gold/50 align-middle text-[0.5em] font-sans font-bold text-clay"
                      style={{ fontSize: `${Math.round(fontPx * 0.55)}px` }}
                    >
                      {toArabicDigits(a.numberInSurah)}
                    </span>{' '}
                  </span>
                )
              })}
            </p>
          </div>
        </div>
      )}

      {/* Selected-ayah action row */}
      {selected != null && surah && (
        <div className="fixed inset-x-0 bottom-[150px] z-30 flex justify-center px-4">
          <div className="flex w-full max-w-[440px] items-center justify-around rounded-2xl border border-line bg-paper px-2 py-2 shadow-soft">
            {(() => {
              const a = surah.ayahs.find((x) => x.numberInSurah === selected)!
              const actions = [
                {
                  label: 'استمع',
                  Icon: Play,
                  onClick: () => audio.playSingle(a.number),
                },
                {
                  label: 'من هنا',
                  Icon: ListMusic,
                  onClick: () => audio.playFrom(a.number),
                },
                {
                  label: 'مشاركة',
                  Icon: Share2,
                  onClick: () =>
                    setShareData({
                      text: a.text,
                      source: `${surah.name.replace('سُورَةُ ', '')}: ${toArabicDigits(a.numberInSurah)}`,
                      kind: 'ayah',
                    }),
                },
                {
                  label: 'نسخ',
                  Icon: Copy,
                  onClick: () => {
                    haptic()
                    navigator.clipboard?.writeText(a.text)
                  },
                },
              ]
              return actions.map((act) => (
                <button
                  key={act.label}
                  onClick={act.onClick}
                  className="flex flex-1 flex-col items-center gap-1 py-1 text-clay"
                >
                  <act.Icon size={19} />
                  <span className="text-[11px] font-medium text-ink">{act.label}</span>
                </button>
              ))
            })()}
          </div>
        </div>
      )}

      {/* Bottom audio bar */}
      {surah && (
        <div className="fixed inset-x-0 bottom-[88px] z-20 flex justify-center px-4">
          <div className="flex w-full max-w-[440px] items-center justify-between rounded-2xl border border-line bg-espresso px-4 py-3 text-paper shadow-soft">
            <button
              onClick={() => setSheetOpen(true)}
              className="flex flex-col items-start"
              aria-label="اختيار القارئ"
            >
              <span className="text-[10px] text-paper/50">القارئ</span>
              <span className="text-[13px] font-semibold">{r.name}</span>
              <span className="text-[10px] text-gold-soft">{r.style}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (audio.currentAyah != null) audio.toggle()
                  else audio.playFrom(surah.ayahs[0].number)
                }}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-gold to-clay text-paper shadow-md active:scale-95"
                aria-label="تشغيل"
              >
                {audio.loading ? (
                  <LoaderCircle size={20} className="animate-spin" />
                ) : audio.playing ? (
                  <Pause size={20} fill="currentColor" />
                ) : (
                  <Play size={20} fill="currentColor" className="ms-0.5" />
                )}
              </button>
              {audio.currentAyah != null && (
                <button
                  onClick={audio.stop}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-paper/10 text-paper active:scale-95"
                  aria-label="إيقاف"
                >
                  <Square size={16} fill="currentColor" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reciter sheet */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-espresso/55 backdrop-blur-sm"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full max-w-[460px] rounded-t-3xl bg-cream p-5 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
            <h2 className="mb-3 text-right text-[16px] font-bold text-ink">اختر القارئ</h2>
            <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
              {RECITERS.map((rec) => (
                <button
                  key={rec.id}
                  onClick={() => chooseReciter(rec.id)}
                  className={[
                    'flex items-center justify-between rounded-2xl border p-3.5 text-right transition',
                    rec.id === reciter
                      ? 'border-clay bg-paper'
                      : 'border-line bg-paper/60',
                  ].join(' ')}
                >
                  {rec.id === reciter ? (
                    <Check size={18} className="text-clay" />
                  ) : (
                    <span className="h-[18px] w-[18px]" />
                  )}
                  <div>
                    <p className="text-[14px] font-semibold text-ink">{rec.name}</p>
                    <p className="text-[11px] text-mute">{rec.style}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <ShareImageSheet data={shareData} onClose={() => setShareData(null)} />
    </div>
  )
}
