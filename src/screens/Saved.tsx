import { t } from '../lib/i18n'
import { X } from 'lucide-react'
import { formatRef } from '../../shared/ref'
import { placeOf } from '../lib/quran'
import { bookmarks, favourites, toggleBookmark, toggleFavourite } from '../lib/state'
import { useStore } from '../lib/store'
import { Bar } from '../ui/bits'
import { RefCard } from '../ui/RefCard'
import { useMood } from '../ui/mood'

export default function Saved() {
  useMood(null, 0.3)
  const marks = useStore(bookmarks)
  const liked = useStore(favourites)
  const items = [
    ...marks.map((b) => {
      const { surah, ayah } = placeOf(b.id)
      return { ref: formatRef({ kind: 'ayah', surah: surah.n, from: ayah, to: ayah }), drop: () => toggleBookmark(b.id) }
    }),
    ...liked.map((ref) => ({ ref, drop: () => toggleFavourite(ref) })),
  ]
  return (
    <div className="page">
      <Bar back="/" />
      <h1 className="title">{t('محفوظاتك')}</h1>
      {!items.length && <div className="glass empty"><p>{t('كل آية أو ذكر أو حديث تحفظه يظهر هنا، على جهازك فقط.')}</p></div>}
      <ul className="stack">
        {items.map((i) => (
          <li key={i.ref} style={{ position: 'relative' }}>
            <RefCard value={i.ref} />
            <button className="round" style={{ position: 'absolute', top: 2, insetInlineEnd: 2 }} onClick={i.drop} aria-label={t('إزالة من المحفوظات')}><X size={18} /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
