import { t } from '../lib/i18n'
import { Copy, Image as ImageIcon, Send, UserPlus } from 'lucide-react'
import { animate } from 'motion'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { resolve } from '../lib/content'
import { account, social } from '../lib/social'
import { useStore } from '../lib/store'
import { Avatar, Lantern } from './bits'
import { byNeed, copyRef, gift, give, sparks, useShareImage } from './give'
import { useData } from './hooks'
import { Sheet } from './Sheet'

/** A point of light that rises from the friend's picture into the capsule at the top. */
export function Spark() {
  const s = useStore(sparks)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!s || !el) return
    const [x1, y1] = [window.innerWidth / 2, 34]
    const bend = s.x + (s.x < x1 ? -60 : 60)
    const run = animate(0, 1, {
      duration: 0.62,
      ease: [0.45, 0, 0.2, 1],
      onUpdate: (t) => {
        const u = 1 - t
        const x = u * u * s.x + 2 * u * t * bend + t * t * x1
        const y = u * u * s.y + 2 * u * t * (s.y * 0.45) + t * t * y1
        el.style.transform = `translate(${x}px, ${y}px) scale(${1.3 - t * 0.7})`
        el.style.opacity = String(Math.min(1, t * 8))
      },
      onComplete: () => {
        s.land()
        sparks.set((c) => (c?.id === s.id ? null : c))
      },
    })
    return () => {
      run.stop()
      s.land()
    }
  }, [s])
  return s && <div key={s.id} ref={ref} className="spark" style={{ opacity: 0 }} aria-hidden />
}

/** Opened from a dhikr, a hadith or a finished set. */
export function GiftSheet() {
  const ref = useStore(gift)
  const { state } = useStore(social)
  const signed = useStore(account)
  const navigate = useNavigate()
  const image = useShareImage()
  const { data } = useData(`gift:${ref}`, () => (ref ? resolve(ref) : Promise.resolve(null)))
  const close = () => gift.set(null)
  const friends = byNeed(state?.friends ?? [])
  return (
    <Sheet open={ref !== null} onClose={close} title={data ? t('إرسال {0}', data.label) : t('إرسال')}>
      {friends.length > 0 ? (
        <ul className="list">
          {friends.map((f) => (
            <li key={f.id}>
              <button
                className="row"
                onClick={(e) => {
                  const from = e.currentTarget.querySelector('.avatar')?.getBoundingClientRect()
                  close()
                  if (ref) void give(ref, [f], from)
                }}
              >
                <Avatar name={f.name} hue={f.hue} size={42} />
                <span className="grow">
                  <b>{f.name}</b>
                  <span>{f.streak.mine ? t('أرسلت اليوم') : t('لم ترسل اليوم بعد')}</span>
                </span>
                <Send size={19} className="flip" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <Lantern lit={false} size={44} />
          <p>{signed ? t('لم ينضم أحد إلى صحبتك بعد.') : t('ابدأ صحبة مع أصدقائك وأرسل لهم بلمسة واحدة.')}</p>
          <button
            className="btn amber"
            onClick={() => {
              close()
              navigate('/friends')
            }}
          >
            <UserPlus size={19} /> {signed ? t('ادعُ صاحبا') : t('ابدأ الصحبة')}
          </button>
        </div>
      )}
      {data?.text && ref && (
        <div className="duo">
          <button className="btn soft" disabled={image.busy} onClick={() => void image.run(ref)}>
            <ImageIcon size={19} />{t(' صورة')}
          </button>
          <button className="btn soft" onClick={() => void copyRef(ref)}>
            <Copy size={18} />{t(' نسخ')}
          </button>
        </div>
      )}
    </Sheet>
  )
}
