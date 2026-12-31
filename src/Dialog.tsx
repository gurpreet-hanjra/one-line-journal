import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { Mood } from './journal'

type Props = { label: string, className: string, mood?: Mood, onClose: () => void, children: ReactNode }

/** A modal that is open for as long as it is rendered. Escape closes it. */
export function Dialog({ label, className, mood, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    // Closing before removal lets the browser give focus back to the opener.
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={className}
      data-mood={mood}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        // The backdrop reports the dialog as its target, but lies outside the dialog's box.
        const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
        const inside = e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom
        if (e.target === e.currentTarget && !inside) onClose()
      }}
    >
      {children}
    </dialog>
  )
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="icon-button" aria-label="Close" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  )
}
