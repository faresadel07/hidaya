import { useEffect, useState } from 'react'
import { Share2, Download, X, LoaderCircle, Check } from 'lucide-react'
import { makeCardBlob, downloadBlob, type CardData } from '../lib/shareImage'
import { haptic } from '../lib/storage'
import { useTheme } from '../lib/theme'

export default function ShareImageSheet({
  data,
  onClose,
}: {
  data: CardData | null
  onClose: () => void
}) {
  const { theme } = useTheme()
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return
    let active = true
    let objUrl: string | null = null
    setUrl(null)
    setBlob(null)
    setStatus(null)
    makeCardBlob(data, theme.url)
      .then((b) => {
        if (!active) return
        objUrl = URL.createObjectURL(b)
        setBlob(b)
        setUrl(objUrl)
      })
      .catch(() => active && onClose())
    return () => {
      active = false
      if (objUrl) URL.revokeObjectURL(objUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, theme.url])

  if (!data) return null

  const doShare = async () => {
    if (!blob) return
    haptic()
    const file = new File([blob], 'hidaya.png', { type: 'image/png' })
    const navAny = navigator as any
    if (navAny.canShare && navAny.canShare({ files: [file] })) {
      try {
        await navAny.share({ files: [file], title: 'هداية' })
        setStatus('تمت المشاركة')
        return
      } catch {
        // user cancelled or share failed; fall back to saving
      }
    }
    downloadBlob(blob)
    setStatus('تم حفظ الصورة في جهازك')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-espresso/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-t-3xl bg-cream p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-ink">مشاركة كصورة</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-paper text-mute shadow-card"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        {/* Preview (story ratio) */}
        <div className="mx-auto flex aspect-[9/16] w-full max-w-[228px] items-center justify-center overflow-hidden rounded-3xl bg-espresso shadow-soft">
          {url ? (
            <img src={url} alt="معاينة" className="h-full w-full object-cover" />
          ) : (
            <LoaderCircle size={28} className="animate-spin text-gold-soft" />
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex gap-3">
          <button
            disabled={!blob}
            onClick={doShare}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-gold to-clay py-3.5 text-[15px] font-semibold text-paper shadow-md disabled:opacity-50"
          >
            <Share2 size={18} />
            مشاركة
          </button>
          <button
            disabled={!blob}
            onClick={() => {
              haptic()
              if (blob) {
                downloadBlob(blob)
                setStatus('تم حفظ الصورة في جهازك')
              }
            }}
            className="flex items-center justify-center gap-2 rounded-2xl bg-paper px-5 py-3.5 text-[15px] font-semibold text-ink shadow-card disabled:opacity-50"
          >
            <Download size={18} />
            تحميل
          </button>
        </div>

        {status && (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] font-medium text-clay">
            <Check size={15} /> {status}
          </p>
        )}
      </div>
    </div>
  )
}
