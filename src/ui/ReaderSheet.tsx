import { t } from '../lib/i18n'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { player$, RECITERS } from '../lib/audio'
import { num } from '../lib/format'
import { isPage, PAGES } from '../lib/quran'
import { change, settings, type Paper } from '../lib/state'
import { useStore } from '../lib/store'
import { Toggle } from './bits'
import { Glide } from './Glide'
import { Sheet } from './Sheet'

const PAPERS: [Paper, string][] = [['auto', t('تلقائي')], ['light', t('أبيض')], ['sepia', t('ورقي')], ['dark', t('ليلي')]]
export function PaperPicker() {
  const { paper } = useStore(settings)
  return (
    <Glide className="segmented" role="radiogroup" label={t('لون الصفحة')} index={PAPERS.findIndex(([id]) => id === paper)}>
      {PAPERS.map(([id, name]) => (
        <button key={id} data-g role="radio" aria-checked={paper === id} onClick={() => change({ paper: id })}>{name}</button>
      ))}
    </Glide>
  )
}
export function ReciterList() {
  const { reciter } = useStore(settings)
  return (
    <ul className="list" role="radiogroup" aria-label={t('القارئ')}>
      {RECITERS.map((r) => (
        <li key={r.id}>
          <button
            className="row"
            role="radio"
            aria-checked={reciter === r.id}
            onClick={() => {
              change({ reciter: r.id })
              player$.reload()
            }}
          >
            <span className="grow">
              <b>{r.name}</b>
              {r.style && <span>{r.style}</span>}
            </span>
            {reciter === r.id && <Check size={20} aria-hidden />}
          </button>
        </li>
      ))}
    </ul>
  )
}

export function ReaderSheet({ open, onClose, page, onPage }: { open: boolean; onClose: () => void; page: number; onPage: (p: number) => void }) {
  const { tajweed } = useStore(settings)
  const [to, setTo] = useState('')
  const wanted = Number(to.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)))
  return (
    <Sheet open={open} onClose={onClose} title={t('القراءة')}>
      <PaperPicker />
      <div className="list"><Toggle label={t('ألوان التجويد')} on={tajweed} onChange={(v) => change({ tajweed: v })} /></div>
      <form
        style={{ display: 'flex', gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!isPage(wanted)) return
          setTo('')
          onPage(wanted)
        }}
      >
        <input className="field" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} placeholder={t('الصفحة، من ١ إلى {0}. الآن {1}', num(PAGES), num(page))} aria-label={t('رقم الصفحة')} />
        <button className="btn" disabled={!isPage(wanted)}>{t('انتقل')}</button>
      </form>
      <h3 className="section" style={{ marginTop: 6 }}>{t('القارئ')}</h3>
      <ReciterList />
    </Sheet>
  )
}
