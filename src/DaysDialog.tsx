import { useState } from 'react'
import { addMonths, describeDay, formatMonth, getMonthDays, leadingBlanks } from './dayList'
import { CloseButton, Dialog } from './Dialog'
import type { Journal } from './journal'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Props = { journal: Journal, today: string, onOpen: (day: string) => void, onClose: () => void }

/** A month at a time: written days in their mood's colour, missed days open to fill in. */
export function DaysDialog({ journal, today, onOpen, onClose }: Props) {
  const thisMonth = today.slice(0, 7)
  const [month, setMonth] = useState(thisMonth)

  return (
    <Dialog label="Days" className="days" onClose={onClose}>
      <div className="days-body">
        <header className="days-top">
          <h2 aria-live="polite">{formatMonth(month)}</h2>
          <button type="button" className="icon-button" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Next month"
            disabled={month >= thisMonth}
            onClick={() => setMonth(addMonths(month, 1))}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
          <CloseButton onClick={onClose} />
        </header>
        <div className="month">
          {WEEKDAYS.map((name) => <span key={name} className="weekday" aria-hidden="true">{name}</span>)}
          {Array.from({ length: leadingBlanks(month) }, (_, i) => <span key={i} />)}
          {getMonthDays(month).map((day) => {
            const entry = journal[day]
            return (
              <button
                key={day}
                type="button"
                data-day={day}
                className={`day ${entry ? `is-${entry.mood}` : 'is-empty'}`}
                aria-label={describeDay({ day, entry }, today)}
                aria-current={day === today ? 'date' : undefined}
                disabled={day > today}
                onClick={() => onOpen(day)}
              >
                {Number(day.slice(8))}
              </button>
            )
          })}
        </div>
        <p className="days-hint">Tap an empty day to fill it in.</p>
      </div>
    </Dialog>
  )
}
