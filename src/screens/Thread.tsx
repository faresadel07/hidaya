import { t } from '../lib/i18n'
import { BookOpen, Quote, Sparkles, Sunrise, UserMinus } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import type { Message } from '../../shared/api'
import { HADITH_IDS } from '../../shared/ids'
import { REACTIONS, type Reaction } from '../../shared/ref'
import { dayIn } from '../../shared/streak'
import { ago, days } from '../lib/format'
import { tell } from '../lib/island'
import { prayerState } from '../lib/prayer'
import { DAILY_AYAT } from '../lib/quran'
import { account, explain, loadMessages, markSeen, react, removeFriend, social } from '../lib/social'
import { buzz, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Avatar, Bar, Lantern } from '../ui/bits'
import { give } from '../ui/give'
import { useNow } from '../ui/hooks'
import { RefCard } from '../ui/RefCard'
import { Sheet } from '../ui/Sheet'
import { useMood } from '../ui/mood'

const merge = (a: Message[], b: Message[]) => {
  const all = new Map(a.map((m) => [m.id, m]))
  for (const m of b) all.set(m.id, m)
  return [...all.values()].sort((x, y) => x.at.localeCompare(y.at))
}

export default function Thread() {
  useMood(null, 0.34)
  const { id = '' } = useParams()
  const signed = useStore(account)
  const { state, status } = useStore(social)
  const s = useStore(settings)
  const now = useNow(30_000)
  const navigate = useNavigate()
  const friend = state?.friends.find((f) => f.id === id)
  const [list, setList] = useState<Message[] | null>(null)
  const [more, setMore] = useState(false)
  const [failed, setFailed] = useState('')
  const [asking, setAsking] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  // Any change in the friend's summary means there is something new to fetch.
  const stamp = friend ? `${friend.last?.at}|${friend.unread}|${friend.last?.ref}` : ''
  const known = !!friend
  const load = useCallback(async () => {
    try {
      const fresh = await loadMessages(id)
      setFailed('')
      setMore((m) => m || fresh.length === 40)
      // The newest page replaces what it covers, so a message that was taken back disappears.
      setList((old) => merge((old ?? []).filter((m) => fresh.length > 0 && m.at < fresh[0].at), fresh))
      if (fresh.some((m) => !m.mine && !m.read)) await markSeen(id)
    } catch (e) {
      setFailed(explain(e))
    }
  }, [id])
  useEffect(() => {
    // Fetching sets state only once the reply arrives.
    // oxlint-disable-next-line react/set-state-in-effect
    if (known) void load()
  }, [known, stamp, load])

  const newest = list?.at(-1)?.id
  useLayoutEffect(() => {
    if (newest) end.current?.scrollIntoView({ block: 'end' })
  }, [newest])
  // Quran glyphs settle after the first paint and change heights.
  useEffect(() => {
    if (!newest) return
    const t = window.setTimeout(() => end.current?.scrollIntoView({ block: 'end' }), 350)
    return () => window.clearTimeout(t)
  }, [newest])

  if (!signed) return <Navigate to="/friends" replace />
  if (!friend) return status === 'ready' ? <Navigate to="/friends" replace /> : null

  const older = async () => {
    if (!list?.length) return
    try {
      const page = await loadMessages(id, list[0].at)
      setMore(page.length === 40)
      setList((l) => merge(page, l ?? []))
    } catch (e) {
      tell({ title: explain(e) })
    }
  }
  const answer = async (m: Message, r: Reaction) => {
    const next = m.reaction === r ? null : r
    setList((l) => l?.map((x) => (x.id === m.id ? { ...x, reaction: next } : x)) ?? null)
    buzz()
    try {
      await react(m.id, next)
    } catch (e) {
      setList((l) => l?.map((x) => (x.id === m.id ? { ...x, reaction: m.reaction } : x)) ?? null)
      tell({ title: explain(e) })
    }
  }
  const seed = Math.floor(Date.parse(dayIn(s.place.tz, now)) / 86_400_000)
  const [a, b, c] = DAILY_AYAT[seed % DAILY_AYAT.length]
  const { current } = prayerState(now, s.place, s)
  const set = current === 'asr' || current === 'maghrib' ? 'evening' : current === 'isha' ? 'sleep' : 'morning'
  const quick = [
    { ref: `q:${a}:${b}-${c}`, label: t('آية اليوم'), Icon: Sparkles },
    { ref: `s:${set}`, label: { morning: t('أذكار الصباح'), evening: t('أذكار المساء'), sleep: t('أذكار النوم') }[set], Icon: Sunrise },
    { ref: `h:${HADITH_IDS[seed % HADITH_IDS.length]}`, label: t('حديث اليوم'), Icon: Quote },
  ]
  const { streak } = friend

  return (
    <div className="page" style={{ paddingBottom: 0 }}>
      <Bar back="/friends"><button className="round glass" onClick={() => setAsking(true)} aria-label={t('إزالة {0}', friend.name)}><UserMinus size={20} /></button></Bar>
      <div className="lantern-big" style={{ gap: 8 }}>
        <Avatar name={friend.name} hue={friend.hue} size={76} ring={streak.mine && streak.theirs ? 'done' : 'waiting'} />
        <h1 style={{ fontSize: '1.5rem', marginTop: 8 }}>{friend.name}</h1>
        <p style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 600 }}>
          <Lantern size={19} lit={streak.mine && streak.theirs} half={streak.count > 0 || streak.mine || streak.theirs} />
          {streak.count ? t('سلسلتكما {0}', days(streak.count)) : t('لم تبدأ سلسلتكما بعد')}
        </p>
      </div>
      <div className="thread">
        {more && <button className="chip" style={{ alignSelf: 'center' }} onClick={() => void older()}>{t('أقدم')}</button>}
        {failed && !list && <div className="empty"><p>{failed}</p><button className="btn small" onClick={() => void load()}>{t('إعادة المحاولة')}</button></div>}
        {list?.length === 0 && <p className="muted" style={{ textAlign: 'center', paddingBlock: 30 }}>{t('أرسل أول هدية من الأسفل، أو المس أي آية في المصحف.')}</p>}
        {list?.map((m) => (
          <article key={m.id} className={m.mine ? 'bubble mine' : 'bubble'} aria-label={m.mine ? t('منك') : t('هدية من {0}', friend.name)}>
            <RefCard value={m.ref} />
            {!m.mine && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(Object.entries(REACTIONS) as [Reaction, string][]).filter(([r]) => !m.reaction || m.reaction === r).map(([r, text]) => (
                  <button key={r} className="chip" style={{ minHeight: 34, fontSize: '.84rem' }} aria-pressed={m.reaction === r} onClick={() => void answer(m, r)}>{text}</button>
                ))}
              </div>
            )}
            <p className="meta">
              <time dateTime={m.at}>{ago(new Date(m.at), s.place.tz, now)}</time>
              {m.mine && <span>{m.reaction ? t('ردّ: {0}', REACTIONS[m.reaction]) : m.read ? t('قُرئت') : t('وصلت')}</span>}
            </p>
          </article>
        ))}
        <div ref={end} style={{ scrollMarginBottom: 110 }} />
      </div>
      <div style={{ position: 'sticky', bottom: 0, paddingBottom: 'max(var(--bottom), 14px)', zIndex: 4 }}>
        <div className="glass" style={{ padding: 10, borderRadius: 30, background: 'rgb(18 28 62 / .6)' }}>
          <div className="scroller" style={{ marginInline: -10, paddingInline: 10 }}>
            {quick.map(({ ref, label, Icon }) => (
              <button key={ref} className="chip" style={{ minHeight: 44, borderRadius: 22 }} onClick={(e) => void give(ref, [friend], e.currentTarget.getBoundingClientRect())}><Icon size={18} /> {label}</button>
            ))}
            <button className="chip" style={{ minHeight: 44, borderRadius: 22 }} onClick={() => navigate('/mushaf')}><BookOpen size={18} />{t(' من المصحف')}</button>
          </div>
        </div>
      </div>
      <Sheet open={asking} onClose={() => setAsking(false)} title={t('إزالة {0}', friend.name)}>
        <p>{t('تُحذف سلسلتكما وكل ما تبادلتماه عندكما معا، ولا يمكن التراجع.')}</p>
        <button className="btn danger block" onClick={() => void removeFriend(id).then(() => navigate('/friends', { replace: true }), (e: unknown) => tell({ title: explain(e) }))}>{t('إزالة من الصحبة')}</button>
        <button className="btn soft block" onClick={() => setAsking(false)}>{t('إبقاء')}</button>
      </Sheet>
    </div>
  )
}
