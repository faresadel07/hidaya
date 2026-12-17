import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'

export default function Placeholder({
  title,
  note,
  icon,
}: {
  title: string
  note: string
  icon?: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <div className="px-5 pt-8">
      <button
        onClick={() => navigate(-1)}
        className="mb-8 flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
        aria-label="رجوع"
      >
        <ArrowRight size={20} />
      </button>
      <div className="flex flex-col items-center gap-4 pt-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-sand text-clay">
          {icon}
        </div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <p className="max-w-[260px] leading-relaxed text-mute">{note}</p>
      </div>
    </div>
  )
}
