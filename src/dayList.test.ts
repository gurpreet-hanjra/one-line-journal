import { describe, expect, it } from 'vitest'
import { addMonths, describeDay, formatMonth, getMonthDays, getWrittenEntries, leadingBlanks, listDate } from './dayList'
import type { Journal, JournalEntry, Mood } from './journal'

const entry = (day: string, mood: Mood = 'happy', text = 'a line'): JournalEntry =>
  ({ day, mood, text, createdAt: 'x', updatedAt: 'x' })
const journalOf = (...entries: JournalEntry[]): Journal => Object.fromEntries(entries.map((e) => [e.day, e]))

describe('months', () => {
  it('lists every day of a month, including leap days', () => {
    expect(getMonthDays('2026-11')).toHaveLength(30)
    expect(getMonthDays('2026-11')[0]).toBe('2026-11-01')
    expect(getMonthDays('2028-02').at(-1)).toBe('2028-02-29')
    expect(getMonthDays('2027-02').at(-1)).toBe('2027-02-28')
  })

  it('starts the grid on Monday', () => {
    expect(leadingBlanks('2026-06')).toBe(0) // June 1 is a Monday
    expect(leadingBlanks('2026-11')).toBe(6) // November 1 is a Sunday
    expect(leadingBlanks('2026-12')).toBe(1) // December 1 is a Tuesday
  })

  it('steps across the year boundary', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
  })

  it('names the month with its year', () => {
    expect(formatMonth('2026-11')).toBe('November 2026')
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
  })

  it('describes a day with the mood name the user sees', () => {
    expect(describeDay({ day: '2026-11-17', entry: entry('2026-11-17', 'sad') }, '2026-11-21')).toBe('Tuesday, November 17, Heavy')
    expect(describeDay({ day: '2026-11-21' }, '2026-11-21')).toBe('Today, Saturday, November 21, not written')
  })
})
