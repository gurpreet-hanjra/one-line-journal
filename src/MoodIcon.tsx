import type { ReactNode } from 'react'
import type { Mood } from './journal'

const ICONS: Record<Mood, ReactNode> = {
  happy: <circle cx="24" cy="16" r="12" fill="#ffc63a" />,
  calm: (
    <>
      <circle cx="24" cy="17" r="10" fill="#f7b48f" />
      <path d="M4 21C16 15 32 17 44 21V30H4Z" fill="#8d92c2" />
    </>
  ),
  meh: <path d="M12 28C5 28 4 20 9 17C9 10 18 8 21 12C25 5 36 6 37 14C44 13 46 27 38 28Z" fill="#a3b0b6" />,
  sad: (
    <>
      <path d="M12 21C5 21 4 13 9 10C9 3 18 1 21 5C25 -1 36 0 37 7C44 6 46 20 38 21Z" fill="#5d6e87" />
      <path d="M16 25l-1.5 5M25 25l-1.5 5M34 25l-1.5 5" fill="none" stroke="#5b8fc4" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
}

/** Small weather symbol for a mood choice. Decorative; the label names the mood. */
export function MoodIcon({ mood }: { mood: Mood }) {
  return <svg className="mood-icon" viewBox="0 0 48 32" aria-hidden="true">{ICONS[mood]}</svg>
}
