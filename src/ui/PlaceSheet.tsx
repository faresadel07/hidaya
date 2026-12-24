import { cityName, t } from '../lib/i18n'
import { Check, LocateFixed } from 'lucide-react'
import { useState } from 'react'
import { CITIES } from '../data/cities'
import { fold } from '../lib/quran'
import { change, locate, placeFrom, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Sheet } from './Sheet'

const WHY = {
  denied: t('لم يُسمح بالوصول إلى الموقع. اختر مدينتك من القائمة.'),
  failed: t('تعذّر تحديد الموقع الآن. اختر مدينتك من القائمة.'),
  unsupported: t('هذا المتصفح لا يحدد الموقع. اختر مدينتك من القائمة.'),
}

export function PlaceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { place, placeChosen } = useStore(settings)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<keyof typeof WHY | null>(null)
  const q = fold(query)
  const latin = query.trim().toLowerCase()
  const list = CITIES.filter((c) => !latin || (q && fold(c[0]).includes(q)) || cityName(c[0]).toLowerCase().includes(latin)).slice(0, latin ? 40 : 14)
  const find = async () => {
    setBusy(true)
    setError(null)
    try {
      change({ place: await locate(), placeChosen: true })
      onClose()
    } catch (e) {
      const code = (e as Error).message
      setError(code in WHY ? (code as keyof typeof WHY) : 'failed')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title={t('مدينتك')}>
      <button className="btn block" onClick={() => void find()} disabled={busy}>
        <LocateFixed size={19} /> {busy ? t('يحدّد موقعك') : t('حدّد موقعي')}
      </button>
      <p className="muted">{t('يُحسب كل شيء على جهازك، ولا يُرسل موقعك إلى أي جهة.')}</p>
      {error && <p className="error" role="alert">{WHY[error]}</p>}
      <input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ابحث عن مدينة')} aria-label={t('ابحث عن مدينة')} enterKeyHint="search" />
      <ul className="list">
        {list.map((c) => {
          const on = placeChosen && place.name === c[0] && place.lat === c[2]
          return (
            <li key={`${c[0]}${c[2]}`}>
              <button
                className="row"
                aria-current={on || undefined}
                onClick={() => {
                  change({ place: placeFrom(c), placeChosen: true })
                  onClose()
                }}
              >
                <span className="grow"><b>{cityName(c[0])}</b></span>
                {on && <Check size={20} aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>
      {!list.length && <p className="muted">{t('لا توجد نتيجة. جرّب اسم أقرب مدينة كبيرة، أو حدّد موقعك.')}</p>}
    </Sheet>
  )
}
