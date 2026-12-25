import { Bookmark, BookText, Copy, Headphones, Image as ImageIcon, Minus, Plus, UserPlus } from 'lucide-react'
import { motion } from 'motion/react'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { formatRef, MAX_AYAT } from '../../../shared/ref'
import { player$ } from '../../lib/audio'
import { ayahLabel } from '../../lib/content'
import { t } from '../../lib/i18n'
import { placeOf } from '../../lib/quran'
import { social } from '../../lib/social'
import { bookmarks, toggleBookmark } from '../../lib/state'
import { useStore } from '../../lib/store'
import { Avatar } from '../bits'
import { byNeed, copyRef, give, useShareImage } from '../give'
import { Glide } from '../Glide'
import type { Selection } from './useMarking'

/** What can be done with the marked ayat. It grows from where the finger was. */
export function AyahMenu({ sel, change, close, onTafsir }: { sel: Selection; change: (s: Selection) => void; close: () => void; onTafsir: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const state = useStore(social).state
  const saved = useStore(bookmarks).some((b) => b.id === sel.from)
  const image = useShareImage()
  const a = placeOf(sel.from)
  const b = placeOf(sel.to)
  const ref = formatRef({ kind: 'ayah', surah: a.surah.n, from: a.ayah, to: b.ayah })
  const friends = byNeed(state?.friends ?? [])

  // Opens on the side with more room and keeps clear of the edges.
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  const { x, top, bottom } = sel
  useLayoutEffect(() => {
    const el = box.current
    const area = el?.offsetParent
    if (!el || !area) return
    const [w, h] = [el.offsetWidth, el.offsetHeight]
    const above = top - h - 12 > 50
    // An ayah that fills the page leaves no free side, so the menu settles at the bottom.
    const y = above ? top - h - 12 : Math.min(bottom + 12, area.clientHeight - h - 60)
    const left = Math.min(Math.max(10, x - w / 2), area.clientWidth - w - 10)
    setPlace({ left, top: Math.max(50, y), transformOrigin: `${x - left}px ${above ? '100%' : '0%'}` })
  }, [x, top, bottom, friends.length])

  return (
    <motion.div
      ref={box}
      className="liquid pop"
      role="dialog"
      aria-label={ayahLabel(a.surah.n, a.ayah, b.ayah)}
      style={place}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.14 } }}
      transition={{ type: 'spring', bounce: 0.2, duration: 0.38 }}
    >
      <div className="head">
        <span>{ayahLabel(a.surah.n, a.ayah, b.ayah)}</span>
        <span className="range">
          <button onClick={() => change({ ...sel, to: sel.to - 1 })} disabled={sel.to === sel.from} aria-label={t('آية أقل')}><Minus size={18} /></button>
          <button onClick={() => change({ ...sel, to: sel.to + 1 })} disabled={b.ayah >= a.surah.ayat || sel.to - sel.from + 1 >= MAX_AYAT} aria-label={t('أضف الآية التالية')}><Plus size={18} /></button>
        </span>
      </div>
      <div className="people">
        {friends.map((f) => (
          <button
            key={f.id}
            aria-label={t('أرسل إلى {0}', f.name)}
            onClick={(e) => {
              const from = e.currentTarget.querySelector('.avatar')?.getBoundingClientRect()
              void give(ref, [f], from)
              close()
            }}
          >
            <Avatar name={f.name} hue={f.hue} size={50} ring={f.streak.mine ? 'done' : 'waiting'} />
            <span className="name">{f.name}</span>
          </button>
        ))}
        <Link to="/friends" aria-label={t('دعوة صاحب')}>
          <span className="avatar" style={{ width: 50, height: 50, background: 'var(--fill)' }}><UserPlus size={21} /></span>
          <span className="name">{friends.length ? t('دعوة') : t('ادعُ صاحبا')}</span>
        </Link>
      </div>
      <Glide className="acts" index={-1} role="group" label={t('خيارات')}>
        <button data-g onClick={() => { player$.play(sel.from, sel.to > sel.from ? sel.to : a.surah.first + a.surah.ayat - 1); close() }}><Headphones size={21} />{t('استماع')}</button>
        <button data-g onClick={onTafsir}><BookText size={21} />{t('تفسير')}</button>
        <button data-g onClick={() => toggleBookmark(sel.from)} aria-pressed={saved}><Bookmark size={21} fill={saved ? 'currentColor' : 'none'} />{saved ? t('محفوظة') : t('حفظ')}</button>
        <button data-g onClick={() => void image.run(ref)} disabled={image.busy}><ImageIcon size={21} />{t('صورة')}</button>
        <button data-g onClick={() => { void copyRef(ref); close() }}><Copy size={20} />{t('نسخ')}</button>
      </Glide>
    </motion.div>
  )
}
