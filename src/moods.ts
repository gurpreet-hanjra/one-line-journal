import type { Mood } from './journal'

/** What the user sees for each stored mood. */
export const MOOD_LABEL: Record<Mood, string> = {
  happy: 'Bright',
  calm: 'Calm',
  meh: 'Meh',
  sad: 'Heavy',
}
