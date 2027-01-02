// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { saveJournal } from './journal'
import type { Journal, Mood } from './journal'
import type { JournalStore } from './storage'

// Local times in America/Los_Angeles (pinned in vite.config.ts).
const SATURDAY_NOON = new Date(2026, 10, 21, 12, 0)
const SATURDAY = '2026-11-21'
const FRIDAY = '2026-11-20'
const SUNDAY_NIGHT = new Date(2026, 10, 22, 23, 30)
const SUNDAY = '2026-11-22'
const MONDAY_MORNING = new Date(2026, 10, 23, 8, 0)

type FakeStore = JournalStore & { saved: Journal | null, save: ReturnType<typeof vi.fn> }

function fakeStore(initial: Journal = {}): FakeStore {
  const store: FakeStore = {
    saved: null,
    load: vi.fn(async () => initial),
    save: vi.fn(async (journal: Journal) => {
      store.saved = journal
    }),
  }
  return store
}

function journalWith(text: string, mood: Mood, day: string, now: Date): Journal {
  const res = saveJournal({}, text, mood, day, now)
  if (!res.ok) throw new Error(res.error)
  return res.journal
}

let visibility: DocumentVisibilityState = 'visible'

beforeEach(() => {
  // Fake only Date so real timers (the 600ms counter announcement) still run.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(SATURDAY_NOON)
  visibility = 'visible'
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

async function renderApp(store: JournalStore = fakeStore()) {
  const user = userEvent.setup()
  const utils = render(<App store={store} />)
  await waitFor(() => expect(writeButton()).toBeEnabled())
  return { user, ...utils }
}

/** Renders the app and opens today for writing. */
async function renderWriting(store?: JournalStore) {
  const utils = await renderApp(store)
  await utils.user.click(writeButton())
  return utils
}

const box = () => screen.getByRole('textbox')
const writeButton = () => screen.getByRole('button', { name: /^(Write|Edit) today$/ })
const daysDialog = () => screen.getByRole('dialog', { name: 'Days' })
const dayButton = (name: string | RegExp) => within(daysDialog()).getByRole('button', { name })
const entries = () => screen.getByRole('region', { name: 'Your entries' })
const entryDays = () => within(entries()).queryAllByRole('button').filter((b) => b.hasAttribute('data-day')).map((b) => b.getAttribute('data-day'))

/** Leaves the writing page if it is open, then chooses a day in the calendar. */
async function pick(user: UserEvent, name: string | RegExp) {
  const close = screen.queryByRole('button', { name: 'Close' })
  if (close) await user.click(close)
  await user.click(screen.getByRole('button', { name: 'Days' }))
  await user.click(dayButton(name))
}

const happy = () => screen.getByRole('radio', { name: 'Bright' })
const sad = () => screen.getByRole('radio', { name: 'Heavy' })
const saveButton = () => screen.getByRole('button', { name: 'Save' })

async function leaveAndReturnAt(now: Date) {
  act(() => {
    visibility = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
  })
  vi.setSystemTime(now)
  act(() => {
    visibility = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

describe('rendering and accessibility', () => {
  it('has a labelled text box that includes the current day', async () => {
    await renderWriting()
    expect(box()).toHaveAccessibleName(/Saturday, November 21/)
  })

  it('groups the mood radios under a "Mood" legend, unselected by default', async () => {
    await renderWriting()
    const group = screen.getByRole('group', { name: 'Mood' })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['happy', 'calm', 'meh', 'sad'])
    radios.forEach((r) => expect(r).not.toBeChecked())
  })

  it('names the moods Bright, Calm, Meh and Heavy, without the icons', async () => {
    await renderWriting()
    const names = ['Bright', 'Calm', 'Meh', 'Heavy']
    screen.getAllByRole('radio').forEach((radio, i) => expect(radio).toHaveAccessibleName(names[i]))
  })

  it('has a Save submit button', async () => {
    await renderWriting()
    expect(saveButton()).toHaveAttribute('type', 'submit')
  })

  it('starts empty, with an example as the placeholder', async () => {
    await renderWriting()
    expect(box()).toHaveValue('')
    expect(box()).toHaveAttribute('placeholder', expect.stringMatching(/^e\.g\. /))
  })

  it('describes the text box with the remaining-character count', async () => {
    await renderWriting()
    expect(box()).toHaveAccessibleDescription('300 characters left')
  })
})

describe('loading', () => {
  it('disables the buttons until the journal has loaded', async () => {
    let resolve!: (j: Journal) => void
    const store = fakeStore()
    store.load = () => new Promise((r) => (resolve = r))
    render(<App store={store} />)
    const buttons = [writeButton(), screen.getByRole('button', { name: 'Days' })]
    buttons.forEach((b) => expect(b).toBeDisabled())

    await act(async () => resolve({}))
    buttons.forEach((b) => expect(b).toBeEnabled())
  })

  it("prefills today's saved entry", async () => {
    await renderWriting(fakeStore(journalWith('already wrote', 'sad', SATURDAY, SATURDAY_NOON)))
    expect(box()).toHaveValue('already wrote')
    expect(sad()).toBeChecked()
  })

  it("does not prefill another day's entry", async () => {
    await renderWriting(fakeStore(journalWith('yesterday', 'happy', FRIDAY, SATURDAY_NOON)))
    expect(box()).toHaveValue('')
    expect(happy()).not.toBeChecked()
  })

  it('shows an alert if the journal cannot be loaded', async () => {
    const store = fakeStore()
    store.load = () => Promise.reject(new Error('boom'))
    await renderApp(store)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your journal')
  })
})

describe('character counter', () => {
  it('updates live while typing', async () => {
    const { user } = await renderWriting()
    await user.type(box(), 'hello')
    expect(screen.getByText('295 characters left')).toBeVisible()
  })

  it('uses the singular for one character left', async () => {
    await renderWriting()
    fireEvent.change(box(), { target: { value: 'a'.repeat(299) } })
    expect(box()).toHaveAccessibleDescription('1 character left')
  })

  it('counts an emoji as one character', async () => {
    await renderWriting()
    fireEvent.change(box(), { target: { value: '😀👨‍👩‍👧' } })
    expect(box()).toHaveAccessibleDescription('298 characters left')
  })

  it('stops input at 300 characters', async () => {
    await renderWriting()
    fireEvent.change(box(), { target: { value: 'a'.repeat(305) } })
    expect(box()).toHaveValue('a'.repeat(300))
    expect(box()).toHaveAccessibleDescription('0 characters left')
  })

  it('stops at 300 emojis without splitting one', async () => {
    await renderWriting()
    fireEvent.change(box(), { target: { value: '👍🏽'.repeat(301) } })
    expect(box()).toHaveValue('👍🏽'.repeat(300))
  })

  it('announces the count to screen readers after typing pauses, not on every keystroke', async () => {
    const { container } = await renderWriting()
    const live = container.querySelector('[aria-live="polite"]')!
    await waitFor(() => expect(live).toHaveTextContent('300 characters left'))

    fireEvent.change(box(), { target: { value: 'hi' } })
    expect(live).toHaveTextContent('300 characters left') // not yet
    await waitFor(() => expect(live).toHaveTextContent('298 characters left'))
  })
})

describe('saving', () => {
  it('saves today with trimmed text and mood, then confirms', async () => {
    const store = fakeStore()
    const { user } = await renderWriting(store)
    await user.type(box(), '  a good day  ')
    await user.click(happy())
    await user.click(saveButton())

    const saved = await screen.findByText('Saved.')
    expect((saved).closest('[role=status]')).not.toBeNull()
    expect(store.save).toHaveBeenCalledTimes(1)
    expect(store.saved?.[SATURDAY]).toMatchObject({ text: 'a good day', mood: 'happy', day: SATURDAY })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(entries()).getByText('a good day')).toBeVisible()
  })

  it('saves with the Enter key on the button (keyboard only)', async () => {
    const store = fakeStore()
    const { user } = await renderWriting(store)
    await user.type(box(), 'keyboard')
    await user.click(sad())
    saveButton().focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(store.save).toHaveBeenCalledTimes(1))
  })

  it('editing keeps createdAt and changes updatedAt', async () => {
    const initial = journalWith('first', 'happy', SATURDAY, new Date(2026, 10, 21, 9, 0))
    const store = fakeStore(initial)
    const { user } = await renderWriting(store)
    await user.clear(box())
    await user.type(box(), 'second')
    await user.click(saveButton())

    await screen.findByText('Saved.')
    expect(store.saved?.[SATURDAY].createdAt).toBe(initial[SATURDAY].createdAt)
    expect(store.saved?.[SATURDAY].updatedAt).not.toBe(initial[SATURDAY].updatedAt)
    expect(Object.keys(store.saved!)).toEqual([SATURDAY])
  })

  it('shows an alert and does not save when no mood is chosen', async () => {
    const store = fakeStore()
    const { user } = await renderWriting(store)
    await user.type(box(), 'no mood')
    await user.click(saveButton())

    expect(screen.getByRole('alert')).toHaveTextContent('Choose a mood for the day')
    expect(box()).toHaveAttribute('aria-invalid', 'true')
    expect(box()).toHaveAccessibleDescription(/Choose a mood for the day/)
    expect(store.save).not.toHaveBeenCalled()
  })

  it('shows an alert and does not save empty text', async () => {
    const store = fakeStore()
    const { user } = await renderWriting(store)
    await user.type(box(), '   ')
    await user.click(happy())
    await user.click(saveButton())

    expect(screen.getByRole('alert')).toHaveTextContent('Text cannot be empty')
    expect(store.save).not.toHaveBeenCalled()
  })

  it('clears the error once the user edits again', async () => {
    const { user } = await renderWriting()
    await user.click(saveButton())
    expect(screen.getByRole('alert')).not.toBeEmptyDOMElement()

    await user.type(box(), 'x')
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(box()).not.toHaveAttribute('aria-invalid')
  })

  it('shows an alert when storage fails', async () => {
    const store = fakeStore()
    store.save = vi.fn(async () => {
      throw new Error('QuotaExceededError')
    })
    const { user } = await renderWriting(store)
    await user.type(box(), 'too much')
    await user.click(happy())
    await user.click(saveButton())

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save')
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  })
})

describe('day change when returning to the tab', () => {
  beforeEach(() => {
    vi.setSystemTime(SUNDAY_NIGHT)
  })

  it('switches to the new day, clears the unsaved draft, and shows a note', async () => {
    const { user } = await renderWriting()
    expect(box()).toHaveAccessibleName(/Sunday, November 22/)
    await user.type(box(), 'unsaved Sunday thought')
    await user.click(happy())

    await leaveAndReturnAt(MONDAY_MORNING)

    expect(box()).toHaveAccessibleName(/Monday, November 23/)
    expect(box()).toHaveValue('')
    expect(happy()).not.toBeChecked()
    expect(screen.getByText(
      "It's now Monday, November 23. Your unsaved entry for Sunday, November 22 was cleared.",
    )).toBeInTheDocument()
  })

  it('announces the note in a status region', async () => {
    const { user } = await renderWriting()
    await user.type(box(), 'draft')
    await leaveAndReturnAt(MONDAY_MORNING)

    const note = screen.getByText(/It's now Monday, November 23/)
    expect((note).closest('[role=status]')).not.toBeNull()
  })

  it('omits the "cleared" part when nothing was typed', async () => {
    await renderWriting()
    await leaveAndReturnAt(MONDAY_MORNING)
    expect(screen.getByText("It's now Monday, November 23.")).toBeInTheDocument()
  })

  it('does nothing when returning on the same day', async () => {
    const { user } = await renderWriting()
    await user.type(box(), 'still Sunday')
    await leaveAndReturnAt(new Date(2026, 10, 22, 23, 50))

    expect(box()).toHaveValue('still Sunday')
    expect(screen.queryByText(/It's now/)).not.toBeInTheDocument()
  })

  it('also checks when the window regains focus', async () => {
    await renderWriting()
    vi.setSystemTime(MONDAY_MORNING)
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(box()).toHaveAccessibleName(/Monday, November 23/)
  })

  it("prefills the new day's entry if one already exists", async () => {
    const journal = journalWith('saved Monday elsewhere', 'sad', '2026-11-23', MONDAY_MORNING)
    await renderWriting(fakeStore(journal))
    await leaveAndReturnAt(MONDAY_MORNING)

    expect(box()).toHaveValue('saved Monday elsewhere')
    expect(sad()).toBeChecked()
  })

  it('saves to the new day and removes the note after saving', async () => {
    const store = fakeStore()
    const { user } = await renderWriting(store)
    await leaveAndReturnAt(MONDAY_MORNING)

    await user.type(box(), 'Monday entry')
    await user.click(happy())
    await user.click(saveButton())

    await screen.findByText('Saved.')
    expect(Object.keys(store.saved!)).toEqual(['2026-11-23'])
    expect(screen.queryByText(/It's now/)).not.toBeInTheDocument()
  })

  it('saves to the displayed day if the tab stayed open past midnight', async () => {
    const store = fakeStore()
    const { user } = await renderWriting(store)
    await user.type(box(), 'late Sunday')
    await user.click(happy())

    vi.setSystemTime(new Date(2026, 10, 23, 0, 10)) // Monday, tab never left
    await user.click(saveButton())

    await screen.findByText('Saved.')
    expect(Object.keys(store.saved!)).toEqual([SUNDAY])
  })

  it('removes its visibility and focus listeners on unmount', async () => {
    const docRemove = vi.spyOn(document, 'removeEventListener')
    const winRemove = vi.spyOn(window, 'removeEventListener')
    const { unmount } = await renderWriting()
    unmount()
    expect(docRemove).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    expect(winRemove).toHaveBeenCalledWith('focus', expect.any(Function))
    docRemove.mockRestore()
    winRemove.mockRestore()
  })
})

describe('mood scene', () => {
  const homeScene = () => screen.getByRole('main').querySelector('.scene')!
  const writingScene = () => screen.getByRole('dialog').querySelector('.scene')!

  it('starts with the bright sky, without choosing a mood', async () => {
    await renderWriting()
    expect(writingScene()).toHaveAttribute('data-mood', 'happy')
    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked())
  })

  it.each([['Bright', 'happy'], ['Calm', 'calm'], ['Meh', 'meh'], ['Heavy', 'sad']])(
    'choosing %s changes the scene, saves "%s" and carries it to the home page',
    async (name, mood) => {
      const store = fakeStore()
      const { user } = await renderWriting(store)
      await user.type(box(), 'a day')
      await user.click(screen.getByRole('radio', { name }))
      expect(writingScene()).toHaveAttribute('data-mood', mood)
      await user.click(saveButton())
      await screen.findByText('Saved.')
      expect(store.saved?.[SATURDAY].mood).toBe(mood)
      expect(homeScene()).toHaveAttribute('data-mood', mood)
    },
  )

  it.each([['happy', true], ['calm', true], ['meh', true], ['sad', false]] as const)(
    'moves the water on a %s day: %s',
    async (mood, moves) => {
      await renderApp(fakeStore(journalWith('a day', mood, SATURDAY, SATURDAY_NOON)))
      expect(homeScene().querySelector('.scene-motion') !== null).toBe(moves)
    },
  )

  it('rests the home scene while another page is open', async () => {
    await renderWriting()
    expect(homeScene()).toHaveAttribute('data-paused')
    expect(writingScene()).not.toHaveAttribute('data-paused')
  })

  it("shows a chosen past day's mood", async () => {
    const { user } = await renderApp(fakeStore(journalWith('rough', 'sad', FRIDAY, SATURDAY_NOON)))
    await pick(user, /Friday, November 20/)
    expect(writingScene()).toHaveAttribute('data-mood', 'sad')
    expect(homeScene()).toHaveAttribute('data-mood', 'happy')
  })
})

describe('home page', () => {
  const TUESDAY = '2026-11-17'

  it("opens on the date and the written days, with the form out of the way", async () => {
    await renderApp(fakeStore(journalWith('good', 'happy', TUESDAY, SATURDAY_NOON)))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Today')
    expect(screen.getByText('Saturday, November 21')).toBeVisible()
    expect(entryDays()).toEqual([TUESDAY])
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('lists only written entries, newest first, including older ones', async () => {
    const journal = {
      ...journalWith('recent', 'happy', TUESDAY, SATURDAY_NOON),
      ...journalWith('long ago', 'calm', '2026-10-02', SATURDAY_NOON),
    }
    await renderApp(fakeStore(journal))
    expect(entryDays()).toEqual([TUESDAY, '2026-10-02'])
    expect(within(entries()).getByRole('button', { name: 'Friday, October 2, Calm: long ago' })).toBeVisible()
  })

  it('invites the first line while nothing is written', async () => {
    await renderApp()
    expect(screen.getByText(/Write the first one/)).toBeInTheDocument()
    expect(entryDays()).toEqual([])
  })

  it('offers to write today, then to edit it', async () => {
    const { user } = await renderApp()
    expect(writeButton()).toHaveAccessibleName('Write today')
    await user.click(writeButton())
    expect(box()).toHaveFocus()
    await user.type(box(), 'today done')
    await user.click(sad())
    await user.click(saveButton())
    await screen.findByText('Saved.')
    expect(entryDays()).toEqual([SATURDAY])
    expect(writeButton()).toHaveAccessibleName('Edit today')
  })

  it('opens a written day for editing when its line is chosen', async () => {
    const { user } = await renderApp(fakeStore(journalWith('tuesday words', 'sad', TUESDAY, SATURDAY_NOON)))
    await user.click(within(entries()).getByRole('button'))
    expect(box()).toHaveAccessibleName(/Tuesday, November 17/)
    expect(box()).toHaveValue('tuesday words')
    expect(sad()).toBeChecked()
  })

  it('keeps an unsaved draft when the writing page is closed and opened again', async () => {
    const { user } = await renderWriting()
    await user.type(box(), 'half a thought')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(writeButton())
    expect(box()).toHaveValue('half a thought')
  })

  it('says so on the home page if a new day cleared a draft', async () => {
    const { user } = await renderWriting()
    await user.type(box(), 'half a thought')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await leaveAndReturnAt(new Date(2026, 10, 22, 9, 0))
    expect(screen.getByText(/Your unsaved entry for Saturday, November 21 was cleared/)).toBeInTheDocument()
    expect(screen.getByText('Sunday, November 22')).toBeInTheDocument()
  })
})

describe('reply', () => {
  const TUESDAY = '2026-11-17'

  it('answers today only', async () => {
    const journal = { ...journalWith('today words', 'happy', SATURDAY, SATURDAY_NOON), ...journalWith('older', 'happy', TUESDAY, SATURDAY_NOON) }
    const { container } = await renderApp(fakeStore(journal))
    expect(container.querySelectorAll('.reply')).toHaveLength(1)
    expect(container.querySelector('.is-today .reply')).toHaveTextContent(/proud/)
  })

  it('gives none for a missed day filled in later', async () => {
    const { user, container } = await renderApp()
    await pick(user, /Tuesday, November 17/)
    await user.type(box(), 'catching up')
    await user.click(happy())
    await user.click(saveButton())
    await screen.findByText('Saved.')
    expect(container.querySelector('.reply')).toBeNull()
  })

  it('on a Heavy day recalls an earlier good one', async () => {
    const journal = { ...journalWith('nothing went right', 'sad', SATURDAY, SATURDAY_NOON), ...journalWith('Long walk by the canal.', 'happy', TUESDAY, SATURDAY_NOON) }
    const { container } = await renderApp(fakeStore(journal))
    expect(container.querySelector('.reply')).toHaveTextContent('On Tuesday you wrote: “Long walk by the canal.”')
  })

  describe("with the browser's own AI", () => {
    const create = vi.fn()
    const useAi = (status: string, answer = 'Nice work, keep going.') => {
      create.mockReset().mockResolvedValue({ prompt: async () => answer, destroy: () => {} })
      vi.stubGlobal('LanguageModel', { availability: async () => status, create })
    }
    afterEach(() => {
      vi.unstubAllGlobals()
      localStorage.clear()
    })
    const reply = (container: HTMLElement) => container.querySelector('.reply')
    const today = (mood: 'happy' | 'sad', text = 'a day') => fakeStore(journalWith(text, mood, SATURDAY, SATURDAY_NOON))

    it('shows what it writes', async () => {
      useAi('available')
      const { container } = await renderApp(today('happy'))
      await waitFor(() => expect(reply(container)).toHaveTextContent('Nice work, keep going.'))
    })

    it('never asks it on a Heavy day or about a dangerous line', async () => {
      useAi('available')
      const first = await renderApp(today('sad'))
      expect(reply(first.container)).not.toBeEmptyDOMElement()
      first.unmount()
      await renderApp(today('happy', 'I want to die'))
      expect(create).not.toHaveBeenCalled()
    })

    it('falls back to a written reply when it fails', async () => {
      useAi('available')
      create.mockRejectedValue(new Error('no'))
      const { container } = await renderApp(today('happy'))
      await waitFor(() => expect(reply(container)).toHaveTextContent(/proud/))
    })

    it('downloads only when asked', async () => {
      useAi('downloadable')
      const { user, container } = await renderApp(today('happy'))
      const offer = await screen.findByRole('button', { name: /one-time download/ })
      expect(reply(container)).toHaveTextContent(/proud/)
      expect(create).not.toHaveBeenCalled()
      await user.click(offer)
      await waitFor(() => expect(reply(container)).toHaveTextContent('Nice work, keep going.'))
    })
  })

  it('shows where to get help instead when a line sounds dangerous', async () => {
    const { container } = await renderApp(fakeStore(journalWith('I want to die', 'meh', SATURDAY, SATURDAY_NOON)))
    expect(container.querySelector('.reply')).toHaveTextContent(/have to carry it alone/)
    expect(screen.getByRole('link', { name: '116 123' })).toHaveAttribute('href', 'tel:116123')
  })
})

describe('days calendar', () => {
  const TUESDAY = '2026-11-17'
  const openDays = async (store?: JournalStore) => {
    const utils = await renderApp(store)
    await utils.user.click(screen.getByRole('button', { name: 'Days' }))
    return utils
  }

  it('shows this month, marking today and closing off the future', async () => {
    await openDays()
    expect(within(daysDialog()).getByRole('heading')).toHaveTextContent('November 2026')
    expect(dayButton(/^Today/)).toHaveAttribute('aria-current', 'date')
    expect(dayButton(/^Sunday, November 22/)).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
  })

  it('says which days are written and which are not', async () => {
    await openDays(fakeStore(journalWith('good', 'happy', TUESDAY, SATURDAY_NOON)))
    expect(dayButton('Tuesday, November 17, Bright')).toBeInTheDocument()
    expect(dayButton('Monday, November 16, not written')).toBeInTheDocument()
  })

  it('goes back to earlier months and forward again', async () => {
    const { user } = await openDays(fakeStore(journalWith('long ago', 'calm', '2026-10-02', SATURDAY_NOON)))
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(within(daysDialog()).getByRole('heading')).toHaveTextContent('October 2026')
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(dayButton(/^Today/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await user.click(dayButton('Friday, October 2, Calm'))
    expect(box()).toHaveValue('long ago')
  })

  it('opens a missed day blank and saves it under that day', async () => {
    const store = fakeStore()
    const { user } = await renderApp(store)
    await pick(user, 'Tuesday, November 17, not written')
    expect(box()).toHaveValue('')
    expect(box()).toHaveFocus()
    await user.type(box(), 'catching up')
    await user.click(happy())
    await user.click(saveButton())
    await screen.findByText('Saved.')
    expect(Object.keys(store.saved!)).toEqual([TUESDAY])
    expect(entryDays()).toEqual([TUESDAY])
  })

  it('can be used with the keyboard', async () => {
    const { user } = await openDays()
    dayButton(/^Tuesday, November 17/).focus()
    await user.keyboard('{Enter}')
    expect(box()).toHaveAccessibleName(/Tuesday, November 17/)
  })

  it('editing a past day keeps createdAt and changes updatedAt', async () => {
    const initial = journalWith('first', 'happy', TUESDAY, new Date(2026, 10, 17, 20, 0))
    const store = fakeStore(initial)
    const { user } = await renderApp(store)
    await pick(user, /Tuesday, November 17/)
    await user.clear(box())
    await user.type(box(), 'revised')
    await user.click(saveButton())
    await screen.findByText('Saved.')
    expect(store.saved![TUESDAY].createdAt).toBe(initial[TUESDAY].createdAt)
    expect(store.saved![TUESDAY].updatedAt).not.toBe(initial[TUESDAY].updatedAt)
  })

  it('keeps a chosen past day and its draft when returning on a later day', async () => {
    const { user } = await renderApp()
    await pick(user, /Tuesday, November 17/)
    await user.type(box(), 'tuesday draft')
    await leaveAndReturnAt(new Date(2026, 10, 22, 9, 0)) // Sunday
    expect(box()).toHaveAccessibleName(/Tuesday, November 17/)
    expect(box()).toHaveValue('tuesday draft')
    expect(screen.queryByText(/It's now/)).not.toBeInTheDocument()
  })
})

describe('label and switch note', () => {
  const SWITCH_NOTE = 'Your unsaved entry for Saturday, November 21 was cleared.'

  describe('text box label', () => {
    it('asks "How was today?" for today', async () => {
      await renderWriting()
      expect(box()).toHaveAccessibleName(/^How was today\?.*Saturday, November 21/)
    })

    it('asks "How was your day?" for a past day', async () => {
      const { user } = await renderWriting()
      await pick(user, /Tuesday, November 17/)
      expect(box()).toHaveAccessibleName(/^How was your day\?.*Tuesday, November 17/)
    })

    it('goes back to "How was today?" when today is chosen again', async () => {
      const { user } = await renderWriting()
      await pick(user, /Tuesday, November 17/)
      await pick(user, /^Today/)
      expect(box()).toHaveAccessibleName(/^How was today\?/)
    })
  })

  describe('note when switching days drops unsaved changes', () => {
    it('shows a note naming the day whose unsaved text was cleared', async () => {
      const { user } = await renderWriting()
      await user.type(box(), 'unsaved today')
      await pick(user, /Tuesday, November 17/)

      const note = screen.getByText(SWITCH_NOTE)
      expect((note).closest('[role=status]')).not.toBeNull()
    })

    it('shows the note when only the mood was changed and not saved', async () => {
      const { user } = await renderWriting(fakeStore(journalWith('saved', 'happy', SATURDAY, SATURDAY_NOON)))
      await user.click(sad())
      await pick(user, /Tuesday, November 17/)
      expect(screen.getByText(SWITCH_NOTE)).toBeInTheDocument()
    })

    it('shows no note when nothing was typed', async () => {
      const { user } = await renderWriting()
      await pick(user, /Tuesday, November 17/)
      expect(screen.queryByText(/was cleared/)).not.toBeInTheDocument()
    })

    it('shows no note when the draft matches what was saved', async () => {
      const { user } = await renderWriting(fakeStore(journalWith('saved', 'happy', SATURDAY, SATURDAY_NOON)))
      await pick(user, /Tuesday, November 17/)
      expect(screen.queryByText(/was cleared/)).not.toBeInTheDocument()
    })

    it('shows no note when clicking the day already in the form, and keeps the draft', async () => {
      const { user } = await renderWriting()
      await pick(user, /Tuesday, November 17/)
      await user.type(box(), 'still typing')
      await pick(user, /Tuesday, November 17/)
      expect(box()).toHaveValue('still typing')
      expect(screen.queryByText(/was cleared/)).not.toBeInTheDocument()
    })

    it('names the past day when leaving it with unsaved text', async () => {
      const { user } = await renderWriting()
      await pick(user, /Tuesday, November 17/)
      await user.type(box(), 'tuesday draft')
      await pick(user, /Wednesday, November 18/)
      expect(screen.getByText('Your unsaved entry for Tuesday, November 17 was cleared.')).toBeInTheDocument()
    })

    it('removes the note on the next switch that loses nothing', async () => {
      const { user } = await renderWriting()
      await user.type(box(), 'unsaved today')
      await pick(user, /Tuesday, November 17/)
      await pick(user, /Wednesday, November 18/)
      expect(screen.queryByText(/was cleared/)).not.toBeInTheDocument()
      expect(box()).toHaveValue('')
    })

    it('removes the note after saving', async () => {
      const { user } = await renderWriting()
      await user.type(box(), 'unsaved today')
      await pick(user, /Tuesday, November 17/)
      await user.type(box(), 'tuesday')
      await user.click(happy())
      await user.click(saveButton())
      await screen.findByText('Saved.')
      expect(screen.queryByText(/was cleared/)).not.toBeInTheDocument()
    })

    it('does not save the dropped draft', async () => {
      const store = fakeStore()
      const { user } = await renderWriting(store)
      await user.type(box(), 'unsaved today')
      await user.click(happy())
      await pick(user, /Tuesday, November 17/)
      expect(store.save).not.toHaveBeenCalled()
    })
  })
})
