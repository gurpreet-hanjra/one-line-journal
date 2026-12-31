import { formatDay } from './dayChange'
import type { Journal, JournalEntry } from './journal'
import { MOOD_LABEL } from './moods'

export type DayStatus = { day: string, entry?: JournalEntry }

export const DAYS_IN_ROW = 7

/** The last 7 days ending with `today`, oldest first, each with its entry if there is one. */
export function getRecentDays(journal: Journal, today: string): DayStatus[] {
  return Array.from({ length: DAYS_IN_ROW }, (_, i) => {
    const day = addDays(today, i + 1 - DAYS_IN_ROW)
    return { day, entry: journal[day] }
  })
}

/** Every written entry up to and including `today`, newest first. */
export function getWrittenEntries(journal: Journal, today: string): JournalEntry[] {
  // Zero-padded YYYY-MM-DD strings compare and sort correctly as strings.
  return Object.keys(journal).filter((day) => day <= today).sort().reverse().map((day) => journal[day])
}

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
})

const toUtc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

/** '2026-11-17' -> 'Tue' */
export function shortWeekday(day: string): string {
  return partsFormatter.format(toUtc(day)).slice(0, 3)
}

/** 'Today' or 'Tue, Nov 17', plus the year when it is not the year of `today`. */
export function listDate(day: string, today: string): string {
  if (day === today) return 'Today'
  const year = day.slice(0, 4)
  const date = partsFormatter.format(toUtc(day))
  return year === today.slice(0, 4) ? date : `${date}, ${year}`
}

/** Accessible name for a day, e.g. "Tuesday, November 17, Bright" or "Today, Saturday, November 21, not written". */
export function describeDay({ day, entry }: DayStatus, today: string): string {
  const date = day === today ? `Today, ${formatDay(day)}` : formatDay(day)
  return `${date}, ${entry ? MOOD_LABEL[entry.mood] : 'not written'}`
}

/** Uses UTC so DST never skips or repeats a day. */
function addDays(day: string, count: number): string {
  const date = toUtc(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}
