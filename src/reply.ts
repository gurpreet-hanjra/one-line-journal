import { addDays, formatMonthDay, formatWeekday } from './dayList'
import type { Journal, JournalEntry, Mood } from './journal'

export type Reply = { kind: 'words' | 'help', text: string }

const LOOK_BACK_DAYS = 60
const EXCERPT_LENGTH = 80

const WORDS: Record<Exclude<Mood, 'sad'>, string[]> = {
  happy: [
    'Be proud of this one. Note what made it work, so you can do it again.',
    'This is worth being proud of. Tell someone about it: good news grows when you share it.',
    'Be proud of today. Plan one small thing tomorrow that builds on it.',
    'A day to be proud of. Pick one thing from it and keep it for tomorrow.',
    'You can be proud of this. On a harder day, come back and read this line.',
  ],
  calm: [
    'A calm day is worth keeping. What made room for it? Try to leave that room again.',
    'Nothing more had to happen today. That was enough.',
    'Rest counts too. Keep a little of this for tomorrow.',
  ],
  meh: [
    'Quiet days count too. Was there anything small you enjoyed?',
    'Not every day needs a highlight, and you still kept your line.',
    'An in-between day. One small good thing tomorrow can change its colour.',
  ],
}

const HEAVY = [
  'Some days are just heavy, and you still wrote this down.',
  'This was a hard one. You don’t have to fix it tonight.',
  'Heavy days end too, even when they feel long.',
]
const HEAVY_ENDINGS = [
  'Tomorrow is a new page.',
  'Be as kind to yourself as you would be to a friend.',
  'One small thing is enough for tomorrow.',
]

export const HELP_TEXT = 'That sounds very hard, and you don’t have to carry it alone.'

// Plain phrases, not a diagnosis. It will miss things, so nothing in the app may rely on it.
const DANGER = new RegExp([
  'suicid', 'kill(ing)? my ?self', 'end(ing)? (my life|it all)', '(want|wish|going|ready) to die', 'wish i (was|were) dead',
  '(don.?t|do not|no longer) (want|wanna) (to )?(live(?! (in(?! this world)|at|near|abroad))|be alive|be here any ?more|wake up)', 'no reason to live', 'better off without me',
  '(hurt|hurting|harm|harming|cut|cutting) my ?self', 'self.?harm',
  'suizid', 'selbstmord', 'umbringen', '(will|möchte|mag|kann) nicht mehr leben', '(will|möchte) sterben', 'mir das leben nehmen',
  'selbst ?verletz', 'mich (selbst )?verletzen', 'mich ritzen',
].join('|'), 'i')

export function soundsInDanger(text: string): boolean {
  return DANGER.test(text)
}

/** The same line always gets the same reply, so it doesn't change on every visit. */
function pick<T>(from: T[], seed: string): T {
  let hash = 7
  for (const char of seed) hash = (hash * 31 + char.codePointAt(0)!) >>> 0
  return from[hash % from.length]
}

function excerpt(text: string): string {
  const line = text.trim().replace(/\s+/g, ' ')
  if (line.length <= EXCERPT_LENGTH) return line
  return `${line.slice(0, EXCERPT_LENGTH).replace(/\s+\S*$/, '')}…`
}

/** The latest bright day before `day`, or failing that a calm one. */
function findGoodDay(journal: Journal, day: string): JournalEntry | undefined {
  const earliest = addDays(day, -LOOK_BACK_DAYS)
  const before = Object.keys(journal).filter((d) => d < day && d >= earliest).sort().reverse()
    .map((d) => journal[d]).filter((entry) => !soundsInDanger(entry.text))
  return before.find((entry) => entry.mood === 'happy') ?? before.find((entry) => entry.mood === 'calm')
}

function whenWas(day: string, today: string): string {
  if (day === addDays(today, -1)) return 'Yesterday'
  return `On ${day > addDays(today, -7) ? formatWeekday(day) : formatMonthDay(day)}`
}

/** A reply that needs no AI. Heavy days always use this one, and remind you of a good day of your own. */
export function writtenReply(entry: JournalEntry, journal: Journal): Reply {
  if (soundsInDanger(entry.text)) return { kind: 'help', text: HELP_TEXT }
  const seed = entry.day + entry.text
  if (entry.mood !== 'sad') return { kind: 'words', text: pick(WORDS[entry.mood], seed) }
  const good = findGoodDay(journal, entry.day)
  const ending = good
    ? `${whenWas(good.day, entry.day)} you wrote: “${excerpt(good.text)}” Days like that can come again.`
    : pick(HEAVY_ENDINGS, seed)
  return { kind: 'words', text: `${pick(HEAVY, seed)} ${ending}` }
}
