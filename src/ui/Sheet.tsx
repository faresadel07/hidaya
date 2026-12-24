import { t } from '../lib/i18n'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const open: symbol[] = []

/** Focus stays inside, Escape closes only the topmost sheet, and focus returns where it was. */
function useModal(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const me = Symbol()
    open.push(me)
    const before = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (open.at(-1) !== me) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        close.current()
      }
      if (e.key !== 'Tab' || !ref.current) return
      const items = [...ref.current.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled)')].filter((n) => n.offsetParent)
      const [first, last] = [items[0], items.at(-1)]
      const at = document.activeElement
      if (e.shiftKey && (at === first || at === ref.current)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && at === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      open.splice(open.indexOf(me), 1)
      document.removeEventListener('keydown', onKey, true)
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [])
  return ref
}

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const drag = useDragControls()
  const ref = useModal(onClose)
  const id = useId()
  return (
    <>
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={onClose} />
      <motion.div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        initial={{ y: '105%' }}
        animate={{ y: 0 }}
        exit={{ y: '105%' }}
        transition={{ type: 'spring', bounce: 0.12, duration: 0.48 }}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 1 }}
        onDragEnd={(_, info) => {
          // Follow the throw: close when it would land past a third of the sheet.
          const landing = info.offset.y + info.velocity.y * 0.25
          if (landing > (ref.current?.offsetHeight ?? 400) / 3) onClose()
        }}
      >
        <header onPointerDown={(e) => drag.start(e)}>
          <div>
            <h2 id={id}>{title}</h2>
            <button className="close" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label={t('إغلاق')}>
              <X size={18} strokeWidth={2.4} />
            </button>
          </div>
        </header>
        <div className="body">{children}</div>
      </motion.div>
    </>
  )
}

export function Sheet({ open: shown, ...rest }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return createPortal(<AnimatePresence>{shown && <Panel key="sheet" {...rest} />}</AnimatePresence>, document.getElementById('root')!)
}
