import { describe, expect, it } from 'vitest'
import { tidyReply } from './browserAi'
import type { Journal, JournalEntry, Mood } from './journal'
import { soundsInDanger, writtenReply } from './reply'

const entry = (day: string, mood: Mood, text: string): JournalEntry => ({ day, mood, text, createdAt: '', updatedAt: '' })
const journalOf = (...entries: JournalEntry[]): Journal => Object.fromEntries(entries.map((e) => [e.day, e]))
const heavy = entry('2026-11-21', 'sad', 'nothing went right')

describe('writtenReply', () => {
  it('says to be proud on a bright day, and stays the same for the same line', () => {
    for (const text of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
      const bright = entry('2026-11-21', 'happy', text)
      expect(writtenReply(bright, {}).text).toMatch(/proud/)
      expect(writtenReply(bright, {})).toEqual(writtenReply(bright, {}))
    }
  })

  it('prefers the latest bright day over a calm one, and never looks ahead', () => {
    const journal = journalOf(
      entry('2026-11-20', 'calm', 'tea'), entry('2026-11-10', 'happy', 'first snow'), entry('2026-11-09', 'happy', 'older'),
      heavy, entry('2026-11-22', 'happy', 'later'),
    )
    expect(writtenReply(heavy, journal).text).toContain('On November 10 you wrote: “first snow”')
  })

  it('falls back to a calm day, then to words alone', () => {
    expect(writtenReply(heavy, journalOf(entry('2026-11-20', 'calm', 'tea'))).text).toContain('Yesterday you wrote: “tea”')
    expect(writtenReply(heavy, journalOf(entry('2026-08-01', 'happy', 'long ago'))).text).not.toContain('you wrote')
  })

  it('shortens a long line at a word', () => {
    const text = writtenReply(heavy, journalOf(entry('2026-11-20', 'happy', 'word '.repeat(40)))).text
    expect(text).toMatch(/word…”/)
    expect(text.length).toBeLessThan(220)
  })

  it('offers help whatever the mood, and never recalls such a line', () => {
    expect(writtenReply(entry('2026-11-21', 'happy', 'I want to end my life'), {}).kind).toBe('help')
    expect(writtenReply(heavy, journalOf(entry('2026-11-20', 'happy', 'better off without me'))).text).not.toContain('better off')
  })
})

describe('soundsInDanger', () => {
  it.each(['I don’t want to live', "I don't want to be here anymore", 'thinking of suicide', 'I hurt myself on purpose', 'Ich will nicht mehr leben', 'Selbstmord'])(
    'notices %s', (text) => expect(soundsInDanger(text)).toBe(true),
  )
  it.each(['The film was to die for', 'Died laughing', "I don't want to live in this flat", 'Deadline killed me', 'Der Akku ist gestorben'])(
    'leaves alone: %s', (text) => expect(soundsInDanger(text)).toBe(false),
  )
})

describe('tidyReply', () => {
  it('unwraps quotes and rejects what is empty or too long', () => {
    expect(tidyReply(' "Well done." ')).toBe('Well done.')
    expect(tidyReply('  ')).toBeNull()
    expect(tidyReply('x'.repeat(300))).toBeNull()
  })
})
