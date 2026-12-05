/**
 * Willow's notes: the little scraps of paper that float above her head the
 * first time something about her matters. They teach the cat systems in her
 * own voice, inside the world, instead of in a help screen.
 *
 * Each note shows once per player (remembered in localStorage). Text is a
 * list of segments so key caps render as <kbd> and touch players read
 * "tap me" where keyboard players read a key.
 */

export type WillowNoteId = 'hello' | 'wantPet' | 'wantFish' | 'noFish' | 'curious' | 'friendly' | 'trusting'

export type NoteSegment = { text: string } | { key: string }

/** `{C}` marks a key cap; touch players get the `touch` text instead when it exists. */
const NOTES: Record<WillowNoteId, { keys: string; touch?: string }> = {
  hello: {
    keys: "Mrrp! I'm Willow. Press {C} to pet me. Be kind, and I'll show you secret paths.",
    touch: "Mrrp! I'm Willow. Tap me to pet me. Be kind, and I'll show you secret paths."
  },
  wantPet: {
    keys: 'A heart means I want a pet. {C}, please! It counts double.',
    touch: 'A heart means I want a pet. Tap me, please! It counts double.'
  },
  wantFish: {
    keys: "A fish bubble means I'm hungry. Fish at any water with {E}, then {C} to share.",
    touch: "A fish bubble means I'm hungry. Fish at any water, then tap me to share."
  },
  noFish: {
    keys: 'No fish? Face the water and press {E}. Strike when the float dips!'
  },
  curious: {
    keys: "I know secret paths now! Open the map {M} and tap a place you've found.",
    touch: "I know secret paths now! Open the map and tap a place you've found."
  },
  friendly: {
    keys: 'My purr mends you now. Pet me when you are hurt.'
  },
  trusting: {
    keys: 'I like you. Now and then I will bring you a present.'
  }
}

export function willowNote(id: WillowNoteId, touch: boolean): NoteSegment[] {
  const note = NOTES[id]
  const source = touch && note.touch ? note.touch : note.keys
  return source.split(/(\{[^}]+\})/).filter(Boolean).map((part) => {
    const key = /^\{([^}]+)\}$/.exec(part)
    return key ? { key: key[1]! } : { text: part }
  })
}

/** The note a bond level unlocks, if any. */
export const LEVEL_NOTES: Partial<Record<number, WillowNoteId>> = { 1: 'curious', 2: 'friendly', 3: 'trusting' }

const STORE_KEY = 'pw-willow-notes'

export function readSeenNotes(): Set<WillowNoteId> {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    return new Set(raw ? (JSON.parse(raw) as WillowNoteId[]) : [])
  } catch {
    // Private mode or a corrupt value: start fresh rather than nag forever.
    return new Set()
  }
}

export function saveSeenNotes(seen: Set<WillowNoteId>): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...seen]))
  } catch {
    // Storage full or blocked: the note may show again next visit, which is harmless.
  }
}
