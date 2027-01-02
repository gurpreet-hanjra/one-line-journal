import { useEffect, useState } from 'react'

function canAnimate(): boolean {
  return typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Keeps something rendered for a moment after it closes, so that it can animate out. */
export function usePresence(open: boolean, exitMs: number): { present: boolean, leaving: boolean } {
  const [wasOpen, setWasOpen] = useState(open)
  const [leaving, setLeaving] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    setLeaving(!open && canAnimate())
  }

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(false), exitMs)
    return () => clearTimeout(timer)
  }, [leaving, exitMs])

  return { present: open || leaving, leaving: !open && leaving }
}
