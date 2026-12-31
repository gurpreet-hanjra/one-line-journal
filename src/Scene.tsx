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
import { Rain } from './Rain'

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
      <Rain active={mood === 'sad'} />
      <div className="scene-shore" />
    </div>
  )
}
