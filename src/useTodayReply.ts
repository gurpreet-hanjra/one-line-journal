import { useEffect, useMemo, useState } from 'react'
import { askBrowserAi, browserAiStatus, downloadBrowserAi, hasBrowserAi } from './browserAi'
import type { Journal, JournalEntry } from './journal'
import { soundsInDanger, writtenReply } from './reply'
import type { Reply } from './reply'

const STORAGE_KEY = 'one-line-journal:reply:v1'
const AI_TIMEOUT_MS = 12_000

type Ai =
  | { kind: 'checking' }
  | { kind: 'none' } // not in this browser, or it failed
  | { kind: 'offer' } // could be downloaded
  | { kind: 'downloading', share: number }
  | { kind: 'ready' }

export type TodayReply = Reply & { thinking: boolean, downloading: number | null, onUseAi?: () => void }

const keyOf = (entry: JournalEntry) => JSON.stringify([entry.day, entry.mood, entry.text])

/** Only today's reply is ever kept, and only so that a reload doesn't write a new one. */
function recall(key: string): string | null {
  try {
    const kept = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return kept?.key === key && typeof kept.text === 'string' ? kept.text : null
  } catch {
    return null
  }
}

function keep(key: string, text: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ key, text }))
  } catch {
    // The reply is still shown; it is just written again after a reload.
  }
}

/** The reply under today's line: from the browser's own AI where there is one, otherwise a written one. */
export function useTodayReply(entry: JournalEntry | undefined, journal: Journal): TodayReply | null {
  const [ai, setAi] = useState<Ai>(() => (hasBrowserAi() ? { kind: 'checking' } : { kind: 'none' }))
  const [answer, setAnswer] = useState<{ key: string, text: string | null } | null>(null)

  const suitsAi = entry !== undefined && entry.mood !== 'sad' && !soundsInDanger(entry.text)
  const key = entry && suitsAi ? keyOf(entry) : null

  useEffect(() => {
    if (!key || ai.kind !== 'checking') return
    let cancelled = false
    browserAiStatus().then((status) => {
      if (cancelled) return
      setAi({ kind: status === 'available' ? 'ready' : status === 'unavailable' ? 'none' : 'offer' })
    })
    return () => {
      cancelled = true
    }
  }, [key, ai.kind])

  useEffect(() => {
    if (!key || ai.kind !== 'ready') return
    const kept = recall(key)
    const control = new AbortController()
    const timer = setTimeout(() => control.abort(), AI_TIMEOUT_MS)
    const [day, mood, text] = JSON.parse(key)
    const asked = kept ? Promise.resolve(kept) : askBrowserAi({ day, mood, text, createdAt: '', updatedAt: '' }, control.signal)
    let cancelled = false
    asked.catch(() => null).then((reply) => {
      clearTimeout(timer)
      if (cancelled) return
      if (reply && !kept) keep(key, reply)
      setAnswer({ key, text: reply })
    })
    return () => {
      cancelled = true
      clearTimeout(timer)
      control.abort()
    }
  }, [key, ai.kind])

  return useMemo(() => {
    if (!entry) return null
    const written = { ...writtenReply(entry, journal), thinking: false, downloading: null }
    if (!key) return written
    if (ai.kind === 'checking') return { ...written, thinking: true }
    if (ai.kind === 'downloading') return { ...written, downloading: ai.share }
    if (ai.kind === 'offer') {
      return {
        ...written,
        onUseAi: () => {
          setAi({ kind: 'downloading', share: 0 })
          downloadBrowserAi((share) => setAi({ kind: 'downloading', share })).then(
            () => setAi({ kind: 'ready' }),
            () => setAi({ kind: 'none' }),
          )
        },
      }
    }
    if (ai.kind === 'ready') {
      if (answer?.key !== key) return { ...written, thinking: true }
      if (answer.text) return { ...written, text: answer.text }
    }
    return written
  }, [entry, journal, key, ai, answer])
}
