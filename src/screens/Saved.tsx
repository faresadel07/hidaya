import { AnimatePresence, motion } from 'motion/react'
import { Trash2 } from 'lucide-react'
import { formatRef } from '../../shared/ref'
import { t } from '../lib/i18n'
import { tell } from '../lib/island'
import { placeOf } from '../lib/quran'
import { bookmarks, buzz, favourites, takeOut } from '../lib/state'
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
      return { ref: formatRef({ kind: 'ayah', surah: surah.n, from: ayah, to: ayah }), drop: () => takeOut(bookmarks, (x) => x.id === b.id) }
    }),
    ...liked.map((ref) => ({ ref, drop: () => takeOut(favourites, (x) => x === ref) })),
  ]
  const remove = (drop: () => () => void) => {
    const undo = drop()
    buzz()
    tell({ icon: <Trash2 size={20} />, title: t('أُزيلت من محفوظاتك'), action: { label: t('تراجع'), run: undo } })
  }
  return (
    <div className="page">
      <Bar back="/" />
      <h1 className="title">{t('محفوظاتك')}</h1>
      {!items.length && <div className="glass empty"><p>{t('كل آية أو ذكر أو حديث تحفظه يظهر هنا، على جهازك فقط.')}</p></div>}
      <ul className="stack kept">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((i) => (
            <motion.li key={i.ref} layout="position" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94, pointerEvents: 'none' }} transition={{ type: 'spring', bounce: 0, duration: 0.38 }}>
              <RefCard value={i.ref} />
              <button className="chip drop" onClick={() => remove(i.drop)} aria-label={t('إزالة من المحفوظات')}><Trash2 size={17} />{t('إزالة')}</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  )
}
