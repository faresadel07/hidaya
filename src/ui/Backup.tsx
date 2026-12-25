import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { keepStorage, MAX_BACKUP, packBackup, readBackup, restoreBackup, type Backup } from '../lib/backup'
import { count, num, shortDate } from '../lib/format'
import { t } from '../lib/i18n'
import { tell } from '../lib/island'
import { shareFile } from '../lib/share'
import { settings } from '../lib/state'
import { Chevron } from './bits'
import { Sheet } from './Sheet'

/** Saves everything this phone keeps into a file, and puts it back on this phone or on a new one. */
export function BackupRows() {
  const picker = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<Backup | null>(null)
  const [open, setOpen] = useState(false)

  const save = async () => {
    void keepStorage()
    const now = new Date()
    const r = await shareFile(new Blob([packBackup(now)], { type: 'application/json' }), `hidaya-${now.toISOString().slice(0, 10)}.json`)
    if (r !== 'cancelled') tell({ icon: <Check size={22} color="var(--good)" />, title: t('حُفظت النسخة'), detail: t('أبقها في مكان تجده لاحقا') })
  }
  const pick = async (file: File | undefined) => {
    if (!file) return
    const text = file.size <= MAX_BACKUP ? await file.text().catch(() => '') : ''
    const b = readBackup(text)
    if (!b) return tell({ title: t('هذا الملف ليس نسخة من هداية') })
    setFound(b)
    setOpen(true)
  }
  const restore = () => {
    if (!found) return
    const { lang } = settings.get()
    restoreBackup(found)
    setOpen(false)
    // The language is read once, when the app opens.
    if (settings.get().lang !== lang) location.reload()
    else tell({ icon: <Check size={22} color="var(--good)" />, title: t('عادت بياناتك') })
  }
  const saved = (found?.data.bookmarks?.length ?? 0) + (found?.data.favourites?.length ?? 0)
  return (
    <>
      <div className="glass list">
        <button className="row" onClick={() => void save()}><span className="grow"><b>{t('احفظ نسخة من بياناتك')}</b><span>{t('علاماتك وختمتك وأذكارك وإعداداتك في ملف واحد')}</span></span><Chevron /></button>
        <button className="row" onClick={() => picker.current?.click()}><span className="grow"><b>{t('استعد نسخة محفوظة')}</b><span>{t('من هذا الهاتف أو من هاتف سابق')}</span></span><Chevron /></button>
      </div>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void pick(file)
        }}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={t('استعادة النسخة')}>
        <ul className="list">
          {found?.at && <li className="row"><span className="grow"><b>{t('تاريخ النسخة')}</b></span><span className="end num">{shortDate(found.at, settings.get().place.tz)}</span></li>}
          {found?.data.reading && <li className="row"><span className="grow"><b>{t('موضع القراءة')}</b></span><span className="end num">{t('صفحة {0}', num(found.data.reading.page))}</span></li>}
          <li className="row"><span className="grow"><b>{t('المحفوظات')}</b></span><span className="end num">{saved ? count(saved, 'محفوظة واحدة', 'محفوظتان', 'محفوظات', 'محفوظة') : num(0)}</span></li>
        </ul>
<<<<<<< HEAD
        <p className="muted">{t('تُضاف المحفوظات إلى ما عندك، ويحل الباقي محل ما على هذا الهاتف. حساب الصحبة له رمز استعادة خاص به.')}</p>
=======
        <p className="muted">{t('تُضاف المحفوظات إلى ما عندك، ويحل الباقي محل ما على هذا الهاتف. وصحبتك تعود حين تدخل بحساب Google.')}</p>
>>>>>>> release
        <button className="btn block" onClick={restore}>{t('استعد الآن')}</button>
        <button className="btn soft block" onClick={() => setOpen(false)}>{t('إلغاء')}</button>
      </Sheet>
    </>
  )
}
