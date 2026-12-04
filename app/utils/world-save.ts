/**
 * The traveller's journal, kept in localStorage: where they stand, what hour
 * it is, and which landmarks they have found. Everything here is optional;
 * a blocked or full storage just means the journal starts blank.
 */

const KEY = 'pixelworld:journal:v1'

export interface Journal {
  /** Player feet in tiles. */
  tileX: number
  tileY: number
  hour: number
  discovered: string[]
  /** True once the title card has been dismissed. */
  started: boolean
}

export function loadJournal(): Journal | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<Journal>
    if (typeof data.tileX !== 'number' || typeof data.tileY !== 'number') return null
    return {
      tileX: data.tileX,
      tileY: data.tileY,
      hour: typeof data.hour === 'number' ? data.hour : 8,
      discovered: Array.isArray(data.discovered) ? data.discovered.filter((id) => typeof id === 'string') : [],
      started: data.started === true
    }
  } catch {
    return null
  }
}

export function saveJournal(journal: Journal): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(KEY, JSON.stringify(journal))
  } catch {
    // Storage full or blocked: the journal is a nicety, never an error.
  }
}

export function clearJournal(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Ignore.
  }
}
