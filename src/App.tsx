import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import './App.css'
import {
  dayChangeMessage, draftForDay, formatDay, hasUnsavedChanges, switchDayMessage, syncDraftToToday, watchTabReturn,
} from './dayChange'
import type { Draft } from './dayChange'
import { describePastDay, getPastDays, listDate, shortDate } from './dayList'
import { countCharacters, MAX_TEXT_LENGTH, MOODS, saveJournal, toLocalDay, truncateToCharacters } from './journal'
import type { Journal, Mood } from './journal'
import { MOOD_LABEL } from './moods'
import { Scene } from './Scene'
import { createLocalStorageStore } from './storage'
import type { JournalStore } from './storage'
import { MoodIcon } from './MoodIcon'

// The sky shown before a mood is chosen.
const DEFAULT_SKY: Mood = 'happy'

// Screen readers hear the remaining count after typing pauses, not on every keystroke.
const ANNOUNCE_DELAY_MS = 600

type Status =
  | { kind: 'idle' }
  | { kind: 'saved' }
  | { kind: 'error', message: string }

const defaultStore = createLocalStorageStore()

function remainingLabel(remaining: number): string {
  return `${remaining} ${remaining === 1 ? 'character' : 'characters'} left`
}

function App({ store = defaultStore }: { store?: JournalStore }) {
  const [journal, setJournal] = useState<Journal | null>(null)
  // `today` is the real local day; `draft.day` is the day loaded in the form (today or a past day).
  const [today, setToday] = useState(() => toLocalDay(new Date()))
  const [draft, setDraft] = useState<Draft>(() => draftForDay({}, today))
  const [notice, setNotice] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [announcement, setAnnouncement] = useState('')

  // Latest values for the tab-return listener, which is subscribed once.
  const draftRef = useRef(draft)
  const journalRef = useRef(journal)
  const todayRef = useRef(today)
  useEffect(() => {
    draftRef.current = draft
    journalRef.current = journal
    todayRef.current = today
  })
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const sceneRef = useRef<HTMLElement>(null)

  const ids = useId()
  const textId = `${ids}-text`
  const labelId = `${ids}-label`
  const dateId = `${ids}-date`
  const listId = `${ids}-list`
  const countId = `${ids}-count`
  const errorId = `${ids}-error`

  const remaining = MAX_TEXT_LENGTH - countCharacters(draft.text)
  const loading = journal === null

  // Load once; prefill today's entry so saving edits it instead of starting blank.
  useEffect(() => {
    let cancelled = false
    store.load().then(
      (loaded) => {
        if (cancelled) return
        const loadDay = toLocalDay(new Date())
        setJournal(loaded)
        setToday(loadDay)
        setDraft(draftForDay(loaded, loadDay))
      },
      () => {
        if (cancelled) return
        setJournal({})
        setStatus({ kind: 'error', message: 'Could not load your journal. New entries may not be saved.' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [store])

  // When the user comes back to the tab on a new day, move the day list to it.
  // If the form was on "today", follow it to the new today and clear the draft;
  // a past day the user chose stays put.
  useEffect(() => {
    return watchTabReturn(() => {
      const current = journalRef.current
      if (!current) return
      const now = new Date()
      const previousToday = todayRef.current
      if (toLocalDay(now) === previousToday) return
      setToday(toLocalDay(now))
      if (draftRef.current.day !== previousToday) return
      const sync = syncDraftToToday(draftRef.current, current, now)
      if (!sync.changed) return
      setDraft(sync.draft)
      setNotice(dayChangeMessage(sync.notice))
      setStatus({ kind: 'idle' })
    })
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setAnnouncement(remainingLabel(remaining)), ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [remaining])

  // Grow the box with its text where the browser can't do it in CSS (field-sizing).
  useLayoutEffect(() => {
    const box = textareaRef.current
    if (!box || globalThis.CSS?.supports?.('field-sizing', 'content')) return
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }, [draft.text])

  function handleTextChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const text = truncateToCharacters(e.target.value, MAX_TEXT_LENGTH)
    setDraft((d) => ({ ...d, text }))
    setStatus({ kind: 'idle' })
  }

  function handleMoodChange(e: ChangeEvent<HTMLInputElement>) {
    const mood = e.target.value as Mood
    setDraft((d) => ({ ...d, mood }))
    setStatus({ kind: 'idle' })
  }

  function handleSelectDay(day: string) {
    if (!journal) return
    if (day !== draft.day) {
      const lost = hasUnsavedChanges(draft, journal)
      setDraft(draftForDay(journal, day))
      setNotice(lost ? switchDayMessage(draft.day) : null)
      setStatus({ kind: 'idle' })
    }
    // The form is above the list, so bring the whole scene into view, not just the text box.
    textareaRef.current?.focus({ preventScroll: true })
    sceneRef.current?.scrollIntoView?.({ block: 'start' })
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!journal) return
    // Save to the day the user sees. Past days are allowed, so a tab left open
    // past midnight still saves where the user expects.
    const { day } = draft
    const result = saveJournal(journal, draft.text, draft.mood as Mood, day, new Date())
    if (!result.ok) {
      setStatus({ kind: 'error', message: result.error })
      return
    }
    try {
      await store.save(result.journal)
    } catch {
      setStatus({ kind: 'error', message: 'Could not save. Your browser storage may be full or disabled.' })
      return
    }
    setJournal(result.journal)
    setDraft(draftForDay(result.journal, day))
    setNotice(null)
    setStatus({ kind: 'saved' })
  }

  const hasError = status.kind === 'error'
  const isToday = draft.day === today
  const pastDays = getPastDays(journal ?? {}, today)
  const written = pastDays.filter((past) => past.kind === 'written')
  const missed = pastDays.filter((past) => past.kind === 'missed')

  return (
    <main className="journal" data-mood={draft.mood || DEFAULT_SKY}>
      <Scene mood={draft.mood || DEFAULT_SKY} />
      <section ref={sceneRef} className="today">
        <header className="journal-top">
          <h1>One-line journal</h1>
          {!isToday && (
            <button type="button" className="back-to-today" onClick={() => handleSelectDay(today)}>
              Back to today
            </button>
          )}
        </header>
        <form className="journal-form" onSubmit={handleSubmit} noValidate>
          <div className="journal-meta">
            <p id={dateId} className="journal-date">{formatDay(draft.day)}</p>
            <p id={countId} className={`journal-count${remaining <= 20 ? ' is-low' : ''}`}>
              {remainingLabel(remaining)}
            </p>
          </div>
          <label id={labelId} htmlFor={textId} className="journal-label">
            {isToday ? 'How was today?' : 'How was your day?'}
          </label>
          <textarea
            ref={textareaRef}
            id={textId}
            name="text"
            rows={1}
            placeholder="e.g. Soup on the stove, fairy lights up"
            value={draft.text}
            onChange={handleTextChange}
            disabled={loading}
            required
            aria-labelledby={`${labelId} ${dateId}`}
            aria-describedby={hasError ? `${countId} ${errorId}` : countId}
            aria-invalid={hasError || undefined}
          />
          <p className="visually-hidden" aria-live="polite" aria-atomic="true">
            {announcement}
          </p>

          <div className="journal-actions">
            <fieldset className="journal-mood" disabled={loading}>
              <legend className="visually-hidden">Mood</legend>
              {MOODS.map((mood) => (
                <label key={mood} className="mood-option">
                  <input
                    type="radio"
                    name="mood"
                    value={mood}
                    checked={draft.mood === mood}
                    onChange={handleMoodChange}
                    required
                  />
                  <MoodIcon mood={mood} />
                  {MOOD_LABEL[mood]}
                </label>
              ))}
            </fieldset>
            <button type="submit" className="save" disabled={loading}>Save</button>
          </div>

          <p role="status" className="journal-message">
            {notice ?? ''}
          </p>
          <div role="alert" id={errorId} className="journal-message is-error">
            {status.kind === 'error' ? status.message : ''}
          </div>
          <div role="status" className="journal-message">
            {status.kind === 'saved' ? 'Saved.' : ''}
          </div>
        </form>
      </section>

      <section aria-labelledby={listId} className="earlier">
        <div className="earlier-top">
          <h2 id={listId}>Earlier days</h2>
          {missed.length > 0 && (
            <ul aria-label="Missed days" className="missed-days">
              {missed.map((past) => (
                <li key={past.day}>
                  <button
                    type="button"
                    data-day={past.day}
                    className="missed-day"
                    aria-label={describePastDay(past, today)}
                    aria-pressed={past.day === draft.day}
                    disabled={loading}
                    onClick={() => handleSelectDay(past.day)}
                  >
                    <span aria-hidden="true">+</span> {shortDate(past.day)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {written.length > 0 && (
          <ul aria-label="Written days" className="day-list">
            {written.map((past) => (
              <li key={past.day}>
                <button
                  type="button"
                  data-day={past.day}
                  className={`day is-${past.entry.mood}`}
                  aria-label={describePastDay(past, today)}
                  aria-pressed={past.day === draft.day}
                  disabled={loading}
                  onClick={() => handleSelectDay(past.day)}
                >
                  <span className="day-date">{listDate(past.day, today)}</span>
                  <span className="day-text">{past.entry.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!loading && written.length === 0 && (
          <p className="earlier-empty">Lines from other days will show up here. Missed one? Pick it above.</p>
        )}
      </section>
    </main>
  )
}

export default App
