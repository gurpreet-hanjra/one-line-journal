import { useEffect, useState } from 'react'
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
import { SceneMotion } from './SceneMotion'

const SCENES: Record<Mood, { large: string, small: string }> = {
  happy: { large: happy, small: happySmall },
  calm: { large: calm, small: calmSmall },
  meh: { large: meh, small: mehSmall },
  sad: { large: sad, small: sadSmall },
}

// The other pictures wait until the page has finished opening.
const PRELOAD_DELAY_MS = 700

// Pictures already shown once appear at once, with no second fade.
const seen = new Set<Mood>()

/**
 * The landscape above the days and behind the form: one rendered picture per mood, cross-faded.
 * Water, smoke and birds move a little on all but Heavy days, which have rain, and rest while paused.
 * Purely decorative; the mood is always also available as text.
 */
export function Scene({ mood, paused = false }: { mood: Mood, paused?: boolean }) {
  const [loaded, setLoaded] = useState(() => seen.has(mood))
  // Show the current mood first, then get the other three ready so that switching is instant.
  const [preload, setPreload] = useState(false)
  useEffect(() => {
    if (!loaded) return
    const timer = setTimeout(() => setPreload(true), PRELOAD_DELAY_MS)
    return () => clearTimeout(timer)
  }, [loaded])
  // The mood being faded out keeps its last frame, so the water doesn't jump under the new picture.
  const [moods, setMoods] = useState<{ now: Mood, before: Mood | null }>({ now: mood, before: null })
  if (mood !== moods.now) setMoods({ now: mood, before: moods.now })

  return (
    <div className={`scene${loaded ? ' is-loaded' : ''}`} data-mood={mood} data-paused={paused || undefined} aria-hidden="true">
      <div className="scene-camera">
        {MOODS.filter((m) => m === mood || preload).map((m) => (
          <div key={m} className={`scene-picture${m === mood ? ' is-on' : ''}`}>
            <picture>
              <source media="(max-width: 700px)" srcSet={SCENES[m].small} />
              <img src={SCENES[m].large} alt="" decoding="async" onLoad={() => {
                seen.add(m)
                setLoaded(true)
              }} />
            </picture>
            {m !== 'sad' && (m === mood || m === moods.before) && <SceneMotion mood={m} paused={paused || m !== mood} />}
          </div>
        ))}
      </div>
      <div className="scene-mist" />
      <Rain active={mood === 'sad' && !paused} />
    </div>
  )
}
