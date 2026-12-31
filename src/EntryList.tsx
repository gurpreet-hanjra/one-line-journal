import type { ReactNode } from 'react'
import { describeDay, listDate } from './dayList'
import type { JournalEntry } from './journal'
import { MOOD_LABEL } from './moods'

// Small things growing on the ridges between days.
const PROPS: ReactNode[] = [
  <g key="pine">
    <path d="M28 52v-9h4v9Z" fill="#8a5a43" />
    <path d="M30 4L41 22H36L46 34H39L50 46H10L21 34H14L24 22H19Z" fill="#3b9078" />
  </g>,
  <g key="flowers" fill="none" strokeWidth="2.5" strokeLinecap="round">
    <path d="M20 52Q21 40 18 32M34 52Q33 42 37 24M46 52Q46 45 49 39" stroke="#3b9078" />
    <g stroke="none"><circle cx="18" cy="29" r="5" fill="#f2bf4e" /><circle cx="37" cy="21" r="6" fill="#ef8f76" /><circle cx="49" cy="36" r="4.5" fill="#fbf3df" /></g>
  </g>,
  <g key="stones"><path d="M8 52Q9 38 22 37T38 52Z" fill="#8d93b3" /><path d="M32 52Q33 43 42 43T52 52Z" fill="#6d7397" /></g>,
  <g key="reeds" fill="none" strokeWidth="2.5" strokeLinecap="round">
    <path d="M22 52Q21 34 16 22M30 52Q30 30 31 14M38 52Q39 38 46 28" stroke="#3b9078" />
    <path d="M17 25L15 17M31 18V8M44 31L48 24" stroke="#a5694c" strokeWidth="5" />
  </g>,
  <g key="birch"><path d="M28 52L29 22H32L33 52Z" fill="#f3ead8" /><ellipse cx="30" cy="19" rx="14" ry="17" fill="#e2933f" /></g>,
]

/** The wavy top edge of a layer, sitting on the layer above. */
export function Ridge() {
  return (
    <svg className="ridge" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true">
      <path className="ridge-land" d="M0 41V16C150 16 300 40 500 34S800 4 940 6S1120 22 1200 20V41Z" />
      <path className="ridge-line" d="M0 16C150 16 300 40 500 34S800 4 940 6S1120 22 1200 20" />
    </svg>
  )
}

type Props = {
  entries: JournalEntry[]
  today: string
  /** The day just saved, whose band rises into place. */
  fresh: string | null
  onOpen: (day: string) => void
}

/** Written days as layers of land, newest at the lake. */
export function EntryList({ entries, today, fresh, onOpen }: Props) {
  return (
    <ul className="entry-list">
      {entries.map((entry) => (
        <li key={entry.day} className={`entry is-${entry.mood}${entry.day === fresh ? ' is-fresh' : ''}`}>
          <Ridge />
          <button
            type="button"
            data-day={entry.day}
            aria-label={`${describeDay({ day: entry.day, entry }, today)}: ${entry.text}`}
            onClick={() => onOpen(entry.day)}
          >
            <span className="entry-date">
              {listDate(entry.day, today)}<span className="entry-mood">{MOOD_LABEL[entry.mood]}</span>
            </span>
            <span className="entry-text">{entry.text}</span>
          </button>
          <svg className="prop" viewBox="0 0 60 54" aria-hidden="true">{PROPS[Number(entry.day.slice(8)) % PROPS.length]}</svg>
        </li>
      ))}
    </ul>
  )
}
