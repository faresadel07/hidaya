import type { CSSProperties } from 'react'
import { DIR, EN, t } from '../lib/i18n'
import { num } from '../lib/format'
import { change, settings, type Lang, type Mode } from '../lib/state'
import { useStore } from '../lib/store'
import { Toggle } from './bits'
import { Glide } from './Glide'

const MODES: { id: Mode; name: string; sky: string; card: string; orb: string }[] = [
  { id: 'auto', name: t('تلقائي'), sky: 'linear-gradient(115deg, #3f86cf 0 50%, #0c1230 50%)', card: 'rgb(255 255 255 / .35)', orb: '#ffd48a' },
  { id: 'light', name: t('فاتح'), sky: 'linear-gradient(#2f6fb8, #8fc0e6)', card: '#fff', orb: '#fff' },
  { id: 'night', name: t('ليلي'), sky: 'linear-gradient(#020309, #0a0e1e)', card: '#1a1f33', orb: '#cfd6ec' },
  { id: 'comfort', name: t('راحة العين'), sky: 'linear-gradient(#3b2413, #7a4a22)', card: '#2a1a0d', orb: '#f0ad58' },
]
const HINTS: Record<Mode, string> = {
  auto: t('يتبع الشمس في مدينتك من الفجر إلى الليل'),
  light: t('نهار دائم وبطاقات بيضاء'),
  night: t('أسود عميق وضوء خافت، ويصبح المصحف داكنا'),
  comfort: t('ألوان دافئة بلا ضوء أزرق حاد، ويصبح المصحف ورقيا'),
}

function Slide({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="slide">
      <div><span>{label}</span><span className="num muted">{t('{0}٪', num(Math.round(value * 100)))}</span></div>
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ '--v': `${value * 100}%`, '--end': DIR === 1 ? 'left' : 'right' } as CSSProperties} />
    </label>
  )
}

function speak(lang: Lang) {
  if (settings.get().lang === lang) return
  change({ lang })
  location.reload()
}

export function Appearance() {
  const s = useStore(settings)
  const turns = s.mode === 'auto' || s.mode === 'light'
  return (
    <>
      <div className="glass card stack">
        <Glide className="modes" role="radiogroup" label={t('وضع العرض')} index={MODES.findIndex((m) => m.id === s.mode)}>
          {MODES.map((m) => (
            <button key={m.id} data-g role="radio" aria-checked={s.mode === m.id} onClick={() => change({ mode: m.id })}>
              <i style={{ background: m.sky, '--card': m.card, '--orb': m.orb } as CSSProperties} />
              {m.name}
            </button>
          ))}
        </Glide>
        <p className="muted" style={{ textAlign: 'center' }}>{HINTS[s.mode]}</p>
        {(s.mode === 'comfort' || (turns && s.comfortAtNight)) && <Slide label={t('قوة الدفء')} value={s.warmth} onChange={(warmth) => change({ warmth })} />}
        <Slide label={t('تعتيم إضافي')} value={s.dim} onChange={(dim) => change({ dim })} />
      </div>
      <div className="glass list">
        {turns && <Toggle label={t('راحة العين ليلا')} hint={t('من العشاء إلى الفجر، تلقائيا')} on={s.comfortAtNight} onChange={(comfortAtNight) => change({ comfortAtNight })} />}
        <div className="row">
          <span className="grow"><b>{t('اللغة')}</b></span>
          <Glide className="segmented" role="radiogroup" label={t('اللغة')} style={{ width: 190 }} index={EN ? 1 : 0}>
            <button data-g role="radio" aria-checked={!EN} lang="ar" onClick={() => speak('ar')}>العربية</button>
            <button data-g role="radio" aria-checked={EN} lang="en" onClick={() => speak('en')}>English</button>
          </Glide>
        </div>
      </div>
    </>
  )
}
