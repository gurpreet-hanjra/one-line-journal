import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import './App.css'
import {
  dayChangeMessage, draftForDay, formatDay, hasUnsavedChanges, switchDayMessage, syncDraftToToday, watchTabReturn,
} from './dayChange'
import type { Draft } from './dayChange'
import { getWrittenEntries } from './dayList'
import { DaysDialog } from './DaysDialog'
import { CloseButton, Dialog, EXIT_MS } from './Dialog'
import { EntryList } from './EntryList'
import { countCharacters, MAX_TEXT_LENGTH, MOODS, saveJournal, toLocalDay, truncateToCharacters } from './journal'
import type { Journal, Mood } from './journal'
import { MOOD_LABEL } from './moods'
import { Scene } from './Scene'
import { createLocalStorageStore } from './storage'
import type { JournalStore } from './storage'
import { MoodIcon } from './MoodIcon'
import { Toast } from './Toast'
import { useTodayReply } from './useTodayReply'

// The sky shown before a mood is chosen.
const DEFAULT_SKY: Mood = 'happy'

// Screen readers hear the remaining count after typing pauses, not on every keystroke.
const ANNOUNCE_DELAY_MS = 600

const SAVED_MESSAGE_MS = 4000

type Status =
  | { kind: 'idle' }
  | { kind: 'saved', day: string }
  | { kind: 'error', message: string }

const NO_ENTRIES: Journal = {}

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
  const [view, setView] = useState<'home' | 'days' | 'write'>('home')

  // Latest values for the tab-return listener, which is subscribed once.
  const draftRef = useRef(draft)
  const journalRef = useRef(journal)
  const todayRef = useRef(today)
  const viewRef = useRef(view)
  useEffect(() => {
    draftRef.current = draft
    journalRef.current = journal
    todayRef.current = today
    viewRef.current = view
  })
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const homeRef = useRef<HTMLElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)
  const hasLeftHome = useRef(false)

  const ids = useId()
  const textId = `${ids}-text`
  const labelId = `${ids}-label`
  const dateId = `${ids}-date`
  const listId = `${ids}-list`
  const countId = `${ids}-count`
  const errorId = `${ids}-error`

  const remaining = MAX_TEXT_LENGTH - countCharacters(draft.text)
  const loading = journal === null
  const reply = useTodayReply(journal?.[today], journal ?? NO_ENTRIES)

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
      // On the home page the new date speaks for itself, unless something was lost.
      if (viewRef.current === 'write' || sync.notice.discardedDraft) setNotice(dayChangeMessage(sync.notice))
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
  }, [draft.text, view])

  // Start with the cursor after the text, ready to write.
  useLayoutEffect(() => {
    const box = textareaRef.current
    if (view !== 'write' || !box) return
    box.focus()
    box.setSelectionRange(box.value.length, box.value.length)
  }, [view])

  // The browser gives focus back when a dialog closes, but not if it was opened from another
  // dialog that is gone by then, such as a day chosen in the calendar.
  useEffect(() => {
    if (view !== 'home') {
      hasLeftHome.current = true
      return
    }
    if (!hasLeftHome.current) return
    const timer = setTimeout(() => {
      if (document.activeElement === document.body) openerRef.current?.focus({ preventScroll: true })
    }, EXIT_MS + 30)
    return () => clearTimeout(timer)
  }, [view])

  // Bring the line just saved into view, and let the message go after a moment.
  useEffect(() => {
    if (status.kind !== 'saved') return
    const row = homeRef.current?.querySelector(`[data-day="${status.day}"]`)
    if (status.day === todayRef.current) globalThis.scrollTo?.({ top: 0 })
    else row?.scrollIntoView?.({ block: 'center' })
    const timer = setTimeout(() => setStatus({ kind: 'idle' }), SAVED_MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [status])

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

  // Reads the latest values from refs so that it never changes, and the list needn't redraw.
  const openDay = useCallback((day: string) => {
    const current = journalRef.current
    const { day: draftDay } = draftRef.current
    if (!current) return
    if (day !== draftDay) {
      const lost = hasUnsavedChanges(draftRef.current, current)
      setDraft(draftForDay(current, day))
      setNotice(lost ? switchDayMessage(draftDay) : null)
    } else {
      setNotice(null)
    }
    setStatus({ kind: 'idle' })
    setView('write')
  }, [])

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
    setStatus({ kind: 'saved', day })
    setView('home')
  }

  const hasError = status.kind === 'error'
  const isToday = draft.day === today
  const entries = useMemo(() => getWrittenEntries(journal ?? NO_ENTRIES, today), [journal, today])
  const messages = (
    <>
      <p role="status" className="journal-message">{notice ?? ''}</p>
      <div role="alert" id={errorId} className="journal-message is-error">
        {status.kind === 'error' ? status.message : ''}
      </div>
    </>
  )

  const homeMood = journal?.[today]?.mood ?? DEFAULT_SKY

  return (
    <>
      <main ref={homeRef} className="home">
        <div className="hero" data-mood={homeMood}>
          {!loading && <Scene mood={homeMood} paused={view !== 'home'} />}
          <header className="hero-top">
            <h1>Today</h1>
            <p>{formatDay(today)}</p>
            {view !== 'write' && messages}
          </header>
        </div>

        <section aria-labelledby={listId} className="entries">
          <h2 id={listId} className="visually-hidden">Your entries</h2>
          <EntryList
            entries={entries}
            today={today}
            reply={reply}
            fresh={status.kind === 'saved' ? status.day : null}
            onOpen={openDay}
          />
          {!loading && entries.length === 0 && (
            <p className="entries-empty">Your days will be listed here. Write the first one.</p>
          )}
        </section>

        <div className="ground" />

        <Toast message={status.kind === 'saved' ? 'Saved.' : null} />
        <nav aria-label="Journal" className="bar">
          <button ref={openerRef} type="button" className="bar-days" disabled={loading} onClick={() => setView('days')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6.5h16v13H4ZM4 10.5h16M8 4v4M16 4v4M8 14.5h.01M12 14.5h.01M16 14.5h.01" />
            </svg>
            Days
          </button>
          <button type="button" className="bar-write" disabled={loading} onClick={() => openDay(today)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16.5 4.5l3 3L9 18Z" /></svg>
            {journal?.[today] ? 'Edit today' : 'Write today'}
          </button>
        </nav>
      </main>

      <DaysDialog open={view === 'days'} journal={journal ?? {}} today={today} onOpen={openDay} onClose={() => setView('home')} />

      <Dialog
        open={view === 'write'}
        label={isToday ? 'Write today' : `Write ${formatDay(draft.day)}`}
        className="write"
        mood={draft.mood || DEFAULT_SKY}
        onClose={() => setView('home')}
      >
        <Scene mood={draft.mood || DEFAULT_SKY} />
        <form className="journal-form" onSubmit={handleSubmit} noValidate>
          <div className="journal-meta">
            <p id={dateId} className="journal-date">{formatDay(draft.day)}</p>
            <CloseButton onClick={() => setView('home')} />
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
            required
            aria-labelledby={`${labelId} ${dateId}`}
            aria-describedby={hasError ? `${countId} ${errorId}` : countId}
            aria-invalid={hasError || undefined}
          />
          <p id={countId} className={`journal-count${remaining <= 20 ? ' is-low' : ''}`}>
            {remainingLabel(remaining)}
          </p>
          <p className="visually-hidden" aria-live="polite" aria-atomic="true">
            {announcement}
          </p>

          <div className="journal-actions">
            <fieldset className="journal-mood" data-pick={draft.mood ? MOODS.indexOf(draft.mood) : undefined}>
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
            <button type="submit" className="save">Save</button>
          </div>
          {messages}
        </form>
      </Dialog>
    </>
  )
}

export default App
