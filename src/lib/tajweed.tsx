import type { ReactNode } from 'react'

// Standard Tajweed color scheme (readable on a light mushaf page).
const TAJWEED: Record<string, string> = {
  ham_wasl: '#9a9a9a',
  hamza_wasl: '#9a9a9a',
  laam_shamsiyah: '#9a9a9a',
  slnt: '#9a9a9a',
  madda_normal: '#1d6fb8',
  madda_permissible: '#2563c9',
  madda_necessary: '#0b3d91',
  madda_obligatory: '#0b3d91',
  qalaqah: '#c61a09',
  qalqalah: '#c61a09',
  ikhafa: '#9400a8',
  ikhfa: '#9400a8',
  ikhafa_shafawi: '#a800c0',
  ikhfa_shafawi: '#a800c0',
  idgham_shafawi: '#4a8a00',
  iqlab: '#1390a8',
  idgham_ghunnah: '#169200',
  idgham_wo_ghunnah: '#5a8a00',
  idgham_mutajanisayn: '#6b6b6b',
  idgham_mutaqaribayn: '#6b6b6b',
  ghunnah: '#e07b1a',
}

function AyahMarker({ n }: { n: string }) {
  return (
    <span
      className="mx-0.5 inline-flex h-[1.35em] w-[1.35em] items-center justify-center rounded-full border border-gold/60 align-middle text-[0.5em] font-sans font-bold text-clay"
      style={{ verticalAlign: 'middle' }}
    >
      {n}
    </span>
  )
}

const RE =
  /<tajweed class=([a-z_]+)>([\s\S]*?)<\/tajweed>|<span class=end>([\s\S]*?)<\/span>|([^<]+)/g

/** Render a verse's tajweed-tagged text into colored React nodes. */
export function renderTajweed(tajweed: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  let m: RegExpExecArray | null
  let i = 0
  RE.lastIndex = 0
  while ((m = RE.exec(tajweed)) !== null) {
    const key = `${keyPrefix}-${i++}`
    if (m[1] !== undefined) {
      const color = TAJWEED[m[1]]
      out.push(
        <span key={key} style={color ? { color } : undefined}>
          {m[2]}
        </span>,
      )
    } else if (m[3] !== undefined) {
      out.push(<AyahMarker key={key} n={m[3]} />)
    } else if (m[4] !== undefined) {
      out.push(<span key={key}>{m[4]}</span>)
    }
  }
  return out
}

export const TAJWEED_LEGEND: { label: string; color: string }[] = [
  { label: 'الغُنّة', color: '#e07b1a' },
  { label: 'القلقلة', color: '#c61a09' },
  { label: 'المدود', color: '#1d6fb8' },
  { label: 'الإخفاء', color: '#9400a8' },
  { label: 'الإدغام', color: '#169200' },
  { label: 'الإقلاب', color: '#1390a8' },
  { label: 'حروف لا تُلفظ', color: '#9a9a9a' },
]
