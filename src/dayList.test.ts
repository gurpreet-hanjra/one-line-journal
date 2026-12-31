import { describe, expect, it } from 'vitest'
import { describePastDay, getPastDays, listDate, RECENT_DAYS } from './dayList'
import type { Journal, JournalEntry, Mood } from './journal'

const entry = (day: string, mood: Mood = 'happy', text = 'a line'): JournalEntry =>
  ({ day, mood, text, createdAt: 'x', updatedAt: 'x' })
const journalOf = (...entries: JournalEntry[]): Journal => Object.fromEntries(entries.map((e) => [e.day, e]))
const dayNames = (journal: Journal, today: string) => getPastDays(journal, today).map((d) => d.day)

describe('getPastDays', () => {
  it('lists the last 7 days, newest first, all missed for an empty journal', () => {
    const past = getPastDays({}, '2026-11-21')
    expect(past).toHaveLength(RECENT_DAYS)
    expect(past[0]).toEqual({ day: '2026-11-20', kind: 'missed' })
    expect(past[6]).toEqual({ day: '2026-11-14', kind: 'missed' })
  })

  it('crosses month, year and leap-day boundaries', () => {
    expect(dayNames({}, '2027-01-02').slice(0, 3)).toEqual(['2027-01-01', '2026-12-31', '2026-12-30'])
    expect(dayNames({}, '2028-03-01')[0]).toBe('2028-02-29')
  })

  it('does not skip or repeat a day across DST changes', () => {
    // US clocks change on 2026-03-08 and 2026-11-01.
    expect(dayNames({}, '2026-03-10').slice(0, 3)).toEqual(['2026-03-09', '2026-03-08', '2026-03-07'])
    expect(dayNames({}, '2026-11-03').slice(0, 3)).toEqual(['2026-11-02', '2026-11-01', '2026-10-31'])
  })

  it('adds older days only if they were written, newest first and once each', () => {
    const journal = journalOf(entry('2025-12-01'), entry('2026-11-14'), entry('2026-11-13'))
    expect(dayNames(journal, '2026-11-21').slice(6)).toEqual(['2026-11-14', '2026-11-13', '2025-12-01'])
  })

  it('leaves out today and future days', () => {
    const journal = journalOf(entry('2026-11-21'), entry('2026-11-25'))
    expect(getPastDays(journal, '2026-11-21').every((d) => d.kind === 'missed' && d.day < '2026-11-21')).toBe(true)
  })
})

describe('day names', () => {
  it('adds the year only when it differs from the current one', () => {
    expect(listDate('2026-11-17', '2026-11-21')).toBe('Tuesday, November 17')
    expect(listDate('2026-12-31', '2027-01-01')).toBe('Thursday, December 31, 2026')
  })

  it('uses the mood names the user sees', () => {
    const past = { day: '2026-11-17', kind: 'written', entry: entry('2026-11-17', 'sad', 'long day') } as const
    expect(describePastDay(past, '2026-11-21')).toBe('Tuesday, November 17, Heavy: long day')
  })
})
