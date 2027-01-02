import { memo } from 'react'
import { describeDay, groupByMonth, monthHeading, shortDate } from './dayList'
import type { JournalEntry } from './journal'
import { MoodIcon } from './MoodIcon'
import { ReplyCard } from './ReplyCard'
import type { TodayReply } from './useTodayReply'

// Longer entries get smaller type, so one day never fills the screen.
const LONG_TEXT = 110

type Props = {
  entries: JournalEntry[]
  today: string
  /** The answer to today's line, if it is written. */
  reply: TodayReply | null
  /** The day just saved, which fades into place. */
  fresh: string | null
  onOpen: (day: string) => void
}

/** Written days by month, newest first. Memoised: with years of days, typing must not redraw them. */
export const EntryList = memo(function EntryList({ entries, today, reply, fresh, onOpen }: Props) {
  return groupByMonth(entries).map(({ month, entries: days }) => (
    <section key={month} className="entry-month">
      {month !== today.slice(0, 7) && <h3>{monthHeading(month, today)}</h3>}
      <ul className="entry-list">
        {days.map((entry) => (
          <li
            key={entry.day}
            className={`entry is-${entry.mood}${entry.day === fresh ? ' is-fresh' : ''}${entry.day === today ? ' is-today' : ''}`}
          >
            <button
              type="button"
              data-day={entry.day}
              aria-label={`${describeDay({ day: entry.day, entry }, today)}: ${entry.text}`}
              onClick={() => onOpen(entry.day)}
            >
              <span className="entry-date">
                <MoodIcon mood={entry.mood} />
                {shortDate(entry.day, today)}
              </span>
              <span className={`entry-text${entry.text.length > LONG_TEXT ? ' is-long' : ''}`}>{entry.text}</span>
            </button>
            {entry.day === today && reply && <ReplyCard reply={reply} />}
          </li>
        ))}
      </ul>
    </section>
  ))
})
