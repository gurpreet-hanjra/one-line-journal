import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { Mood } from './journal'
import { usePresence } from './usePresence'

type BoxProps = { label: string, className: string, mood?: Mood, onClose: () => void, leaving: boolean, children: ReactNode }

function DialogBox({ label, className, mood, leaving, onClose, children }: BoxProps) {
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
      data-leaving={leaving || undefined}
      inert={leaving}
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

export const EXIT_MS = 240 // matches the leaving animations in App.css

type Props = Omit<BoxProps, 'leaving'> & { open: boolean }

/** A modal that fades in and out. Escape closes it. Its children are mounted only while it shows. */
export function Dialog({ open, ...box }: Props) {
  const { present, leaving } = usePresence(open, EXIT_MS)
  return present ? <DialogBox {...box} leaving={leaving} /> : null
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="icon-button" aria-label="Close" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  )
}
