import { describeDay, listDate } from './dayList'
import type { JournalEntry } from './journal'
import { MOOD_LABEL } from './moods'

type Props = {
  entries: JournalEntry[]
  today: string
  /** The day just saved, which fades into place. */
  fresh: string | null
  onOpen: (day: string) => void
}

/** Written days, newest first, each a strip in its mood's colours. */
export function EntryList({ entries, today, fresh, onOpen }: Props) {
  return (
    <ul className="entry-list">
      {entries.map((entry) => (
        <li key={entry.day} className={`entry is-${entry.mood}${entry.day === fresh ? ' is-fresh' : ''}`}>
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
        </li>
      ))}
    </ul>
  )
}
