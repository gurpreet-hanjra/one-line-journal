import { useState } from 'react'
import { addMonths, describeDay, formatMonth, getMonthDays, leadingBlanks } from './dayList'
import { CloseButton, Dialog } from './Dialog'
import type { Journal } from './journal'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type BodyProps = { journal: Journal, today: string, onOpen: (day: string) => void, onClose: () => void }

/** A month at a time: written days in their mood's colour, missed days open to fill in. */
export function DaysDialog({ open, ...body }: BodyProps & { open: boolean }) {
  return (
    <Dialog open={open} label="Days" className="days" onClose={body.onClose}>
      <DaysBody {...body} />
    </Dialog>
  )
}

// Mounted anew each time the dialog opens, so it always starts at this month.
function DaysBody({ journal, today, onOpen, onClose }: BodyProps) {
  const thisMonth = today.slice(0, 7)
  const [month, setMonth] = useState(thisMonth)
  const [turned, setTurned] = useState<'back' | 'on' | null>(null)

  function turn(count: number) {
    setMonth(addMonths(month, count))
    setTurned(count < 0 ? 'back' : 'on')
  }

  return (
    <div className="days-body">
      <header className="days-top">
        <h2 aria-live="polite">{formatMonth(month)}</h2>
        <button type="button" className="icon-button" aria-label="Previous month" onClick={() => turn(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Next month"
          disabled={month >= thisMonth}
          onClick={() => turn(1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
        <CloseButton onClick={onClose} />
      </header>
      <div key={month} className="month" data-turned={turned}>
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
        {/* Always six weeks, so the sheet keeps its size from month to month. */}
        {Array.from({ length: 42 - leadingBlanks(month) - getMonthDays(month).length }, (_, i) => <span key={`end-${i}`} className="day-gap" />)}
      </div>
      <p className="days-hint">Tap an empty day to fill it in.</p>
    </div>
  )
}
