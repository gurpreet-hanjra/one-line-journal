import { describe, expect, it } from 'vitest'
import { DAYS_IN_ROW, describeDay, getRecentDays, getWrittenEntries, listDate, shortWeekday } from './dayList'
import type { Journal, JournalEntry, Mood } from './journal'

const entry = (day: string, mood: Mood = 'happy', text = 'a line'): JournalEntry =>
  ({ day, mood, text, createdAt: 'x', updatedAt: 'x' })
const journalOf = (...entries: JournalEntry[]): Journal => Object.fromEntries(entries.map((e) => [e.day, e]))
const recent = (today: string) => getRecentDays({}, today).map((d) => d.day)

describe('getRecentDays', () => {
  it('returns 7 days, oldest first, ending with today', () => {
    expect(recent('2026-11-21')).toHaveLength(DAYS_IN_ROW)
    expect(recent('2026-11-21')[0]).toBe('2026-11-15')
    expect(recent('2026-11-21').at(-1)).toBe('2026-11-21')
  })

  it('carries the entry of each written day', () => {
    const written = entry('2026-11-20', 'calm')
    const days = getRecentDays(journalOf(written), '2026-11-21')
    expect(days[5]).toEqual({ day: '2026-11-20', entry: written })
    expect(days[6].entry).toBeUndefined()
  })

  it('crosses month, year and leap-day boundaries', () => {
    expect(recent('2027-01-01').slice(-3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
    expect(recent('2028-03-01').slice(-2)).toEqual(['2028-02-29', '2028-03-01'])
  })

  it('does not skip or repeat a day across DST changes', () => {
    // US clocks change on 2026-03-08 and 2026-11-01.
    expect(recent('2026-03-09').slice(-3)).toEqual(['2026-03-07', '2026-03-08', '2026-03-09'])
    expect(recent('2026-11-02').slice(-3)).toEqual(['2026-10-31', '2026-11-01', '2026-11-02'])
  })
})

describe('getWrittenEntries', () => {
  it('lists every written day up to today, newest first, without future days', () => {
    const journal = journalOf(entry('2025-12-01'), entry('2026-11-21'), entry('2026-11-13'), entry('2026-11-25'))
    expect(getWrittenEntries(journal, '2026-11-21').map((e) => e.day)).toEqual(['2026-11-21', '2026-11-13', '2025-12-01'])
  })
})

describe('day names', () => {
  it('shows Today, a short date, and the year only when it differs', () => {
    expect(listDate('2026-11-21', '2026-11-21')).toBe('Today')
    expect(listDate('2026-11-17', '2026-11-21')).toBe('Tue, Nov 17')
    expect(listDate('2026-12-31', '2027-01-01')).toBe('Thu, Dec 31, 2026')
    expect(shortWeekday('2026-11-17')).toBe('Tue')
  })

  it('describes a day with the mood name the user sees', () => {
    expect(describeDay({ day: '2026-11-17', entry: entry('2026-11-17', 'sad') }, '2026-11-21')).toBe('Tuesday, November 17, Heavy')
    expect(describeDay({ day: '2026-11-21' }, '2026-11-21')).toBe('Today, Saturday, November 21, not written')
  })
})
