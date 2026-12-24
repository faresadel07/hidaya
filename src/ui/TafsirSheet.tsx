import { useState } from 'react'
import { ayat, ayahLabel } from '../lib/content'
import { EN, t } from '../lib/i18n'
import { loadEnglish, loadTafsir, placeOf } from '../lib/quran'
import { useData } from './hooks'
import { Sheet } from './Sheet'

export function TafsirSheet({ range, onClose }: { range: [number, number] | null; onClose: () => void }) {
  // The last range stays while the sheet slides away.
  const [kept, setKept] = useState(range)
  if (range && range !== kept) setKept(range)
  const [from, to] = kept ?? [1, 1]
  const { surah, ayah } = placeOf(from)
  const end = ayah + to - from
  const load = async () => ({ text: await ayat(surah.n, ayah, end), tafsir: (await (EN ? loadEnglish : loadTafsir)(surah.n)).slice(ayah - 1, end) })
  const { data, error, retry } = useData(`tafsir:${from}-${to}`, load)
  return (
    <Sheet open={range !== null} onClose={onClose} title={ayahLabel(surah.n, ayah, end)}>
      {error && (
        <div className="empty">
          <p>{t('التفسير غير متاح دون اتصال.')}</p>
          <button className="btn small" onClick={retry}>{t('إعادة المحاولة')}</button>
        </div>
      )}
      {data && (
        <>
          <p className="ayah" lang="ar" dir="rtl">{data.text}</p>
          {data.tafsir.map((t, i) => (
            <p key={i} style={{ lineHeight: 1.95, fontSize: '1.06rem' }}>{t}</p>
          ))}
          <p className="muted">
            {EN ? 'Rowwad Translation Center. Source: ' : t('التفسير الميسر، مجمع الملك فهد لطباعة المصحف الشريف. المصدر ')}
            <a href={`https://quranenc.com/${EN ? 'en/browse/english_rwwad' : 'ar/browse/arabic_moyassar'}/${surah.n}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>QuranEnc.com</a>
          </p>
        </>
      )}
    </Sheet>
  )
}
