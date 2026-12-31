import { useState } from 'react'
import calm from './assets/scenes/calm.webp'
import calmSmall from './assets/scenes/calm-small.webp'
import happy from './assets/scenes/happy.webp'
import happySmall from './assets/scenes/happy-small.webp'
import meh from './assets/scenes/meh.webp'
import mehSmall from './assets/scenes/meh-small.webp'
import sad from './assets/scenes/sad.webp'
import sadSmall from './assets/scenes/sad-small.webp'
import { MOODS } from './journal'
import type { Mood } from './journal'

const SCENES: Record<Mood, { large: string, small: string }> = {
  happy: { large: happy, small: happySmall },
  calm: { large: calm, small: calmSmall },
  meh: { large: meh, small: mehSmall },
  sad: { large: sad, small: sadSmall },
}

/**
 * The landscape behind the form: one rendered picture per mood, cross-faded.
 * Purely decorative; the mood is always also available as text.
 */
export function Scene({ mood }: { mood: Mood }) {
  // Show the current mood first, then fetch the other three so switching is instant.
  const [preload, setPreload] = useState(false)

  return (
    <div className="scene" aria-hidden="true">
      {MOODS.filter((m) => m === mood || preload).map((m) => (
        <picture key={m} className={`scene-picture${m === mood ? ' is-on' : ''}`}>
          <source media="(max-width: 700px)" srcSet={SCENES[m].small} />
          <img src={SCENES[m].large} alt="" decoding="async" onLoad={() => setPreload(true)} />
        </picture>
      ))}
      <div className="scene-mist" />
      <div className="scene-rain">
        <svg width="100%" height="1200">
          <defs>
            <pattern id="rain-near" width="118" height="160" patternUnits="userSpaceOnUse">
              <path d="M20 8l-5 34M82 62l-5 34M48 112l-5 34" />
            </pattern>
            <pattern id="rain-far" width="62" height="80" patternUnits="userSpaceOnUse">
              <path d="M12 6l-2 14M44 34l-2 14M26 60l-2 14" />
            </pattern>
          </defs>
          <rect className="rain-far" width="100%" height="1200" fill="url(#rain-far)" />
          <rect className="rain-near" width="100%" height="1200" fill="url(#rain-near)" />
        </svg>
      </div>
      <div className="scene-shore" />
    </div>
  )
}
