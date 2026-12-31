import { formatDay } from './dayChange'
import type { Journal, JournalEntry } from './journal'
import { MOOD_LABEL } from './moods'

export type PastDay =
  | { day: string, kind: 'written', entry: JournalEntry }
  | { day: string, kind: 'missed' }

/** How many days before today are always listed, even when nothing was written. */
export const RECENT_DAYS = 7

/**
 * Days before `today`, newest first. The last RECENT_DAYS days always appear, so
 * a missed one can be filled in; older days appear only if they have an entry.
 */
export function getPastDays(journal: Journal, today: string): PastDay[] {
  const recent = Array.from({ length: RECENT_DAYS }, (_, i) => addDays(today, -(i + 1)))
  const oldestRecent = recent[recent.length - 1]
  // Zero-padded YYYY-MM-DD strings compare and sort correctly as strings.
  const older = Object.keys(journal).filter((day) => day < oldestRecent).sort().reverse()
  return [...recent, ...older].map((day): PastDay => {
    const entry = journal[day]
    return entry ? { day, kind: 'written', entry } : { day, kind: 'missed' }
  })
}

/** 'Tuesday, November 17', plus the year when it is not the year of `today`. */
export function listDate(day: string, today: string): string {
  const year = day.slice(0, 4)
  return year === today.slice(0, 4) ? formatDay(day) : `${formatDay(day)}, ${year}`
}

const shortFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' })

/** '2026-11-17' -> 'Tue 17', for the small missed-day buttons. */
export function shortDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return `${shortFormatter.format(new Date(Date.UTC(y, m - 1, d)))} ${d}`
}

/** Accessible name for a day button, e.g. "Tuesday, November 17, Bright: long walk". */
export function describePastDay(past: PastDay, today: string): string {
  const date = listDate(past.day, today)
  return past.kind === 'written'
    ? `${date}, ${MOOD_LABEL[past.entry.mood]}: ${past.entry.text}`
    : `${date}, nothing written, add a line`
}

/** Uses UTC so DST never skips or repeats a day. */
function addDays(day: string, count: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + count)).toISOString().slice(0, 10)
}
