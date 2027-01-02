import { useState } from 'react'
import { usePresence } from './usePresence'

const EXIT_MS = 260

/** A short message that fades in and out. The region itself stays, so screen readers hear it. */
export function Toast({ message }: { message: string | null }) {
  const { present, leaving } = usePresence(message !== null, EXIT_MS)
  const [shown, setShown] = useState(message)
  if (message !== null && message !== shown) setShown(message)
  return (
    <div role="status">
      {present && <p className="toast" data-leaving={leaving || undefined}>{shown}</p>}
    </div>
  )
}
