import { formatDay } from './dayChange'
import type { Journal, JournalEntry } from './journal'
import { MOOD_LABEL } from './moods'

export type DayStatus = { day: string, entry?: JournalEntry }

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

const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** '2026-11' -> 'November 2026' */
export function formatMonth(month: string): string {
  return monthFormatter.format(toUtc(`${month}-01`))
}

/** ('2026-12', 1) -> '2027-01' */
export function addMonths(month: string, count: number): string {
  const date = toUtc(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 7)
}

/** Every day of the month, first to last. */
export function getMonthDays(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
}

/** Empty cells before the 1st in a grid whose weeks start on Monday. */
export function leadingBlanks(month: string): number {
  return (toUtc(`${month}-01`).getUTCDay() + 6) % 7
}
