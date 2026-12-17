import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sun, Moon, BellRing, Check } from 'lucide-react'
import {
  useReminderSettings,
  notificationPermission,
  requestNotificationPermission,
  fireNotification,
  type ReminderConfig,
} from '../lib/reminders'
import { haptic } from '../lib/storage'

function Row({
  Icon,
  title,
  cfg,
  onChange,
}: {
  Icon: typeof Sun
  title: string
  cfg: ReminderConfig
  onChange: (c: ReminderConfig) => void
}) {
  return (
    <div className="rounded-3xl border border-line bg-paper p-4 shadow-card">
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            haptic()
            onChange({ ...cfg, enabled: !cfg.enabled })
          }}
          className={[
            'relative h-7 w-12 rounded-full transition',
            cfg.enabled ? 'bg-clay' : 'bg-line',
          ].join(' ')}
          aria-label="تفعيل"
        >
          <span
            className={[
              'absolute top-1 h-5 w-5 rounded-full bg-paper shadow transition-all',
              cfg.enabled ? 'left-1' : 'left-6',
            ].join(' ')}
          />
        </button>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[15px] font-bold text-ink">{title}</p>
            <p className="text-[12px] text-mute">تذكير يومي</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sand text-clay">
            <Icon size={20} />
          </div>
        </div>
      </div>

      {cfg.enabled && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <input
            type="time"
            value={cfg.time}
            onChange={(e) => onChange({ ...cfg, time: e.target.value })}
            className="rounded-xl border border-line bg-cream px-3 py-1.5 text-[14px] text-ink outline-none"
          />
          <span className="text-[13px] text-mute">وقت التذكير</span>
        </div>
      )}
    </div>
  )
}

export default function Reminders() {
  const [settings, setSettings] = useReminderSettings()
  const [perm, setPerm] = useState(notificationPermission())

  const ask = async () => {
    haptic()
    const p = await requestNotificationPermission()
    setPerm(p)
  }

  return (
    <div className="px-5 pt-10">
      <div className="flex items-center justify-between">
        <Link
          to="/more"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="text-xl font-bold text-ink">التذكيرات</h1>
        <span className="h-10 w-10" />
      </div>

      {/* Permission */}
      {perm !== 'granted' ? (
        <button
          onClick={ask}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-gold to-clay py-3.5 text-[15px] font-semibold text-paper shadow-md"
        >
          <BellRing size={18} />
          تفعيل الإشعارات
        </button>
      ) : (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-clay/12 py-3 text-[14px] font-semibold text-clay">
          <Check size={17} /> الإشعارات مفعّلة
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <Row
          Icon={Sun}
          title="أذكار الصباح"
          cfg={settings.morning}
          onChange={(c) => setSettings((s) => ({ ...s, morning: c }))}
        />
        <Row
          Icon={Moon}
          title="أذكار المساء"
          cfg={settings.evening}
          onChange={(c) => setSettings((s) => ({ ...s, evening: c }))}
        />
      </div>

      {perm === 'granted' && (
        <button
          onClick={() => fireNotification('هداية', 'هذا إشعار تجريبي. كل شيء يعمل', 'test')}
          className="mt-4 w-full rounded-2xl bg-paper py-3 text-[14px] font-semibold text-ink shadow-card"
        >
          إرسال إشعار تجريبي
        </button>
      )}

      <p className="mt-5 px-2 text-center text-[12px] leading-relaxed text-mute">
        التذكيرات تصل ما دام التطبيق مفتوحًا. التذكيرات الدائمة في الخلفية ستُضاف مع تسجيل
        الدخول في المرحلة القادمة بإذن الله.
      </p>
    </div>
  )
}
