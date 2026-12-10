/**
 * The soundtrack's moods: one small musical recipe per kind of land, and the
 * map from every region to its mood. The engine in `chiptune.ts` plays a
 * recipe on its own bar clock and crossfades between them at the borders.
 *
 * Meadow keeps the original hand-written tune. The others are generative:
 * a chord loop, a scale and a handful of rhythm cells, with a melody drawn
 * from a seeded walk so each mood repeats like a real loop.
 */

/** A melody note: pitch (or a rest) and its length in eighths. */
export type Note = readonly [pitch: string | null, eighths: number]

export type MusicMood = 'meadow' | 'snow' | 'desert' | 'sea' | 'haunted' | 'jungle' | 'magic' | 'city'

export type Voice = 'pulse25' | 'pulse50' | 'pulse125' | 'soft' | 'bell' | 'marimba'
export type BassStyle = 'walk' | 'bounce' | 'drone' | 'root' | 'six8'
export type DrumStyle = 'chill' | 'none' | 'hand' | 'sway' | 'heart' | 'shaker' | 'bouncy'

export interface MoodDef {
  /** Length of one eighth, in seconds. */
  eighth: number
  /** Late off-beats, as a share of an eighth. */
  swing: number
  /** Eighths per bar: 8, or 6 for a lilting six-eight. */
  beats: number
  /** One chord per bar, looped. */
  chords: readonly string[]
  /** Each chord's four notes, root first. */
  tones: Readonly<Record<string, readonly string[]>>
  /** A hand-written tune (one bar per chord). When absent, one is generated. */
  melody?: readonly (readonly Note[])[]
  /** Pitches the generated tune walks over, low to high. */
  scale: readonly string[]
  /** Rhythm cells for the generated tune; each sums to `beats`. */
  rhythms: readonly (readonly number[])[]
  /** Chance a rhythm slot sounds. */
  density: number
  lead: Voice
  leadVol: number
  /** Frequency multiplier for the tune (0.5 drops it an octave). */
  leadShift: number
  /** Broken chord: chord-tone indices (null rests), `sub` notes per eighth. */
  arp: { pattern: readonly (number | null)[]; sub: 1 | 2; octave: number; vol: number; voice: Voice } | null
  /** The held chord under each bar (0 for none). */
  pad: number
  bass: BassStyle
  bassVol: number
  drums: DrumStyle
  /** Seed for the generated tune. */
  seed: number
}

const meadow: MoodDef = {
  eighth: 60 / 78 / 2,
  swing: 0.18,
  beats: 8,
  chords: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am', 'G'],
  tones: {
    C: ['C', 'E', 'G', 'B'],
    Am: ['A', 'C', 'E', 'G'],
    F: ['F', 'A', 'C', 'E'],
    G: ['G', 'B', 'D', 'E'],
    Em: ['E', 'G', 'B', 'D']
  },
  melody: [
    [['E5', 1], ['G5', 1], ['C6', 2], ['B5', 1], ['G5', 1], ['E5', 2]],
    [['A5', 2], ['C6', 1], ['B5', 1], ['A5', 2], ['E5', 2]],
    [['F5', 1], ['A5', 1], ['C6', 2], ['D6', 1], ['C6', 1], ['A5', 2]],
    [['G5', 3], ['A5', 1], ['B5', 2], ['D6', 2]],
    [['E6', 2], ['D6', 1], ['C6', 1], ['G5', 2], ['E5', 2]],
    [['G5', 1], ['B5', 1], ['E6', 2], ['D6', 2], ['B5', 2]],
    [['A5', 1], ['C6', 1], ['F6', 2], ['E6', 1], ['D6', 1], ['C6', 2]],
    [['D6', 2], ['B5', 2], ['G5', 4]],
    [['C6', 2], ['B5', 1], ['A5', 1], ['E5', 2], ['A5', 2]],
    [['C6', 2], ['A5', 1], ['F5', 1], ['A5', 4]],
    [['G5', 1], ['E5', 1], ['G5', 1], ['C6', 1], ['E6', 2], ['D6', 2]],
    [['B5', 2], ['D6', 2], ['G5', 4]],
    [['A5', 1], ['C6', 1], ['F6', 2], ['E6', 2], ['C6', 2]],
    [['D6', 1], ['B5', 1], ['G6', 2], ['F6', 2], ['D6', 2]],
    [['E6', 2], ['B5', 2], ['C6', 2], ['A5', 2]],
    [['B5', 2], ['D6', 2], [null, 4]]
  ],
  scale: [],
  rhythms: [],
  density: 1,
  lead: 'pulse25',
  leadVol: 0.09,
  leadShift: 0.5,
  arp: { pattern: [0, 1, 2, 3, 2, 1, 2, 3], sub: 1, octave: 4, vol: 0.03, voice: 'pulse125' },
  pad: 0.022,
  bass: 'walk',
  bassVol: 0.26,
  drums: 'chill',
  seed: 1
}

/** The north: slow, sparse bells over a long drone, like snow falling. */
const snow: MoodDef = {
  eighth: 60 / 60 / 2,
  swing: 0,
  beats: 8,
  chords: ['D', 'Bm', 'G', 'A', 'D', 'F#m', 'G', 'A'],
  tones: {
    D: ['D', 'F#', 'A', 'C#'],
    Bm: ['B', 'D', 'F#', 'A'],
    G: ['G', 'B', 'D', 'F#'],
    A: ['A', 'C#', 'E', 'G'],
    'F#m': ['F#', 'A', 'C#', 'E']
  },
  scale: ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6'],
  rhythms: [[2, 2, 2, 2], [4, 2, 2], [2, 2, 4], [4, 4], [3, 1, 4]],
  density: 0.42,
  lead: 'bell',
  leadVol: 0.07,
  leadShift: 1,
  arp: { pattern: [0, null, 2, null, 1, null, 3, null], sub: 1, octave: 4, vol: 0.022, voice: 'bell' },
  pad: 0.026,
  bass: 'drone',
  bassVol: 0.16,
  drums: 'none',
  seed: 2
}

/** Dunes, savanna and canyon: a reedy pentatonic over a hand drum. */
const desert: MoodDef = {
  eighth: 60 / 88 / 2,
  swing: 0.08,
  beats: 8,
  chords: ['Am', 'G', 'Am', 'Em', 'Am', 'G', 'F', 'E'],
  tones: {
    Am: ['A', 'C', 'E', 'G'],
    G: ['G', 'B', 'D', 'F'],
    Em: ['E', 'G', 'B', 'D'],
    F: ['F', 'A', 'C', 'E'],
    E: ['E', 'G#', 'B', 'D']
  },
  scale: ['A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'],
  rhythms: [[1, 1, 2, 1, 1, 2], [2, 1, 1, 2, 2], [3, 1, 2, 2], [1, 1, 1, 1, 4], [2, 2, 1, 1, 2]],
  density: 0.7,
  lead: 'pulse50',
  leadVol: 0.07,
  leadShift: 0.5,
  arp: { pattern: [0, null, 2, null, 0, null, 2, 1], sub: 1, octave: 3, vol: 0.026, voice: 'pulse125' },
  pad: 0.014,
  bass: 'root',
  bassVol: 0.22,
  drums: 'hand',
  seed: 3
}

/** Seas, harbours and isles: a soft six-eight sway, like a boat at anchor. */
const sea: MoodDef = {
  eighth: 0.27,
  swing: 0,
  beats: 6,
  chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C'],
  tones: {
    F: ['F', 'A', 'C', 'E'],
    Dm: ['D', 'F', 'A', 'C'],
    Bb: ['Bb', 'D', 'F', 'A'],
    C: ['C', 'E', 'G', 'D'],
    Am: ['A', 'C', 'E', 'G']
  },
  scale: ['F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5', 'A5', 'C6'],
  rhythms: [[3, 3], [2, 1, 3], [1, 1, 1, 3], [3, 2, 1], [2, 1, 2, 1]],
  density: 0.65,
  lead: 'soft',
  leadVol: 0.1,
  leadShift: 1,
  arp: { pattern: [0, 1, 2, 3, 2, 1], sub: 1, octave: 4, vol: 0.028, voice: 'pulse125' },
  pad: 0.02,
  bass: 'six8',
  bassVol: 0.22,
  drums: 'sway',
  seed: 4
}

/** Haunted woods, fog and the night realm: low, minor, a slow heartbeat. */
const haunted: MoodDef = {
  eighth: 60 / 64 / 2,
  swing: 0,
  beats: 8,
  chords: ['Am', 'Dm', 'E', 'Am', 'F', 'Dm', 'E', 'E'],
  tones: {
    Am: ['A', 'C', 'E', 'G'],
    Dm: ['D', 'F', 'A', 'C'],
    E: ['E', 'G#', 'B', 'D'],
    F: ['F', 'A', 'C', 'E']
  },
  scale: ['A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G#4', 'A4', 'B4', 'C5', 'E5'],
  rhythms: [[4, 4], [2, 2, 4], [3, 1, 4], [6, 2], [2, 2, 2, 2]],
  density: 0.45,
  lead: 'pulse25',
  leadVol: 0.07,
  leadShift: 1,
  arp: { pattern: [0, null, null, 2, null, null, 1, null], sub: 1, octave: 3, vol: 0.024, voice: 'pulse125' },
  pad: 0.03,
  bass: 'drone',
  bassVol: 0.18,
  drums: 'heart',
  seed: 5
}

/** Jungle and bayou: wooden marimba plucks and a busy shaker. */
const jungle: MoodDef = {
  eighth: 60 / 96 / 2,
  swing: 0.12,
  beats: 8,
  chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D'],
  tones: {
    G: ['G', 'B', 'D', 'F#'],
    Em: ['E', 'G', 'B', 'D'],
    C: ['C', 'E', 'G', 'B'],
    D: ['D', 'F#', 'A', 'C'],
    Am: ['A', 'C', 'E', 'G']
  },
  scale: ['G4', 'A4', 'B4', 'D5', 'E5', 'G5', 'A5', 'B5', 'D6'],
  rhythms: [[1, 1, 1, 2, 1, 2], [2, 1, 1, 1, 1, 2], [1, 2, 1, 2, 2], [1, 1, 2, 1, 1, 2], [3, 3, 2]],
  density: 0.75,
  lead: 'marimba',
  leadVol: 0.1,
  leadShift: 1,
  arp: { pattern: [0, 2, 1, null, 3, null, 2, 1], sub: 1, octave: 4, vol: 0.03, voice: 'marimba' },
  pad: 0.012,
  bass: 'root',
  bassVol: 0.2,
  drums: 'shaker',
  seed: 6
}

/** Crystal, fae and magic: shimmering sixteenth arps and glassy bells. */
const magic: MoodDef = {
  eighth: 60 / 72 / 2,
  swing: 0,
  beats: 8,
  chords: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'D'],
  tones: {
    C: ['C', 'E', 'G', 'B'],
    Am: ['A', 'C', 'E', 'G'],
    F: ['F', 'A', 'C', 'E'],
    G: ['G', 'B', 'D', 'A'],
    Em: ['E', 'G', 'B', 'D'],
    D: ['D', 'F#', 'A', 'C']
  },
  scale: ['C5', 'D5', 'E5', 'F#5', 'G5', 'A5', 'B5', 'C6', 'E6'],
  rhythms: [[2, 2, 2, 2], [4, 2, 2], [2, 2, 4], [3, 1, 2, 2], [4, 4]],
  density: 0.5,
  lead: 'bell',
  leadVol: 0.06,
  leadShift: 1,
  arp: { pattern: [0, 1, 2, 3, 2, 3, 1, 2, 0, 2, 1, 3, 2, 1, 3, 2], sub: 2, octave: 5, vol: 0.016, voice: 'pulse125' },
  pad: 0.024,
  bass: 'drone',
  bassVol: 0.14,
  drums: 'none',
  seed: 7
}

/** Towns, castles and the port: a bouncy, swung little strut. */
const city: MoodDef = {
  eighth: 60 / 100 / 2,
  swing: 0.2,
  beats: 8,
  chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'],
  tones: {
    C: ['C', 'E', 'G', 'B'],
    Am: ['A', 'C', 'E', 'G'],
    F: ['F', 'A', 'C', 'E'],
    G: ['G', 'B', 'D', 'F'],
    Dm: ['D', 'F', 'A', 'C']
  },
  scale: ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'],
  rhythms: [[1, 1, 1, 1, 2, 2], [2, 1, 1, 2, 2], [1, 1, 2, 1, 1, 2], [2, 2, 1, 1, 2], [1, 1, 1, 1, 1, 1, 2]],
  density: 0.8,
  lead: 'pulse25',
  leadVol: 0.08,
  leadShift: 0.5,
  arp: { pattern: [0, 2, 1, 2, 0, 2, 1, 3], sub: 1, octave: 4, vol: 0.028, voice: 'pulse125' },
  pad: 0.015,
  bass: 'bounce',
  bassVol: 0.2,
  drums: 'bouncy',
  seed: 8
}

export const MOODS: Readonly<Record<MusicMood, MoodDef>> = { meadow, snow, desert, sea, haunted, jungle, magic, city }

/** Every region's mood. Anything unlisted plays the meadow theme. */
export const REGION_MOOD: Readonly<Record<string, MusicMood>> = {
  // the gentle heartland and far country
  'high-vale': 'meadow',
  'old-forest': 'meadow',
  'blossom-grove': 'meadow',
  'hearth-woods': 'meadow',
  'hearth-fields': 'meadow',
  'cloudwool-downs': 'meadow',
  applewood: 'meadow',
  'sakura-terraces': 'meadow',
  'emberleaf-hollow': 'meadow',
  lavendale: 'meadow',
  'heatherfell-moors': 'meadow',
  // the cold north
  'old-peaks': 'snow',
  'frozen-crags': 'snow',
  'starfall-highlands': 'snow',
  frostfjord: 'snow',
  'aurora-tundra': 'snow',
  // dunes, ash and red rock
  'golden-dunes': 'desert',
  'sunken-ruins': 'desert',
  'cinder-crown': 'desert',
  'ember-reaches': 'desert',
  'golem-wastes': 'desert',
  'temple-of-dawn': 'desert',
  'sunscorch-savanna': 'desert',
  'redrock-canyons': 'desert',
  // seas, coasts and isles
  sea: 'sea',
  'rim-ocean': 'sea',
  'south-sea': 'sea',
  'serpent-deep': 'sea',
  'windward-cliffs': 'sea',
  'coral-coast': 'sea',
  'gullwing-coast': 'sea',
  'seashell-isles': 'sea',
  'turquoise-lagoon': 'sea',
  'corsair-isles': 'sea',
  'whalesong-sea': 'sea',
  'sunken-kingdom': 'sea',
  'coral-atolls': 'sea',
  // shadows, fog and the night realm
  'dragons-reach': 'haunted',
  'haunted-deep': 'haunted',
  'nightfall-reach': 'haunted',
  copperdeep: 'haunted',
  'fogbound-isles': 'haunted',
  // jungle, marsh and bayou
  'mistwillow-marsh': 'jungle',
  'mangrove-bayou': 'jungle',
  'emerald-isle': 'jungle',
  // fae, crystal and old magic
  elderwood: 'magic',
  'sunspire-reach': 'magic',
  'glowcap-hollow': 'magic',
  'mistbamboo-vale': 'magic',
  'crystal-isle': 'magic',
  // towns, castles and the port
  hearthwick: 'city',
  'castle-hill': 'city',
  aurelia: 'city',
  'port-saltmere': 'city'
}

export function moodForRegion(id: string | null | undefined): MusicMood {
  return (id && REGION_MOOD[id]) || 'meadow'
}

/** A tiny seeded generator, so a generated bar is the same every loop. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The note letter of a pitch like 'F#5'. */
function letter(pitch: string): string {
  return pitch.replace(/\d+$/, '')
}

/**
 * The tune for one bar of a generative mood: a rhythm cell, then a stepwise
 * walk over the scale that lands strong beats on chord tones and ends every
 * fourth bar home on the root.
 */
export function generatedBar(def: MoodDef, bar: number): Note[] {
  if (def.melody) return [...(def.melody[bar % def.melody.length] ?? [])]
  const rng = mulberry32(def.seed * 7919 + bar * 104729)
  const cell = def.rhythms[Math.floor(rng() * def.rhythms.length)] ?? [def.beats]
  const chord = def.tones[def.chords[bar % def.chords.length]!] ?? []
  const scale = def.scale
  const chordIdx = scale.map((p, i) => (chord.includes(letter(p)) ? i : -1)).filter((i) => i >= 0)
  const middle = Math.floor(scale.length / 2)
  let at = chordIdx.length > 0 ? chordIdx[Math.floor(rng() * chordIdx.length)]! : middle
  const out: Note[] = []
  let beat = 0
  cell.forEach((len, n) => {
    const last = n === cell.length - 1
    const strong = beat % 4 === 0
    if (n > 0 && rng() > def.density) {
      out.push([null, len])
    } else {
      const step = [-2, -1, -1, 0, 1, 1, 2][Math.floor(rng() * 7)]!
      at = Math.max(0, Math.min(scale.length - 1, at + step))
      // Pull back toward the middle so the line never wanders off the top.
      if (Math.abs(at - middle) > 3 && rng() < 0.5) at += at > middle ? -1 : 1
      if ((strong || (last && bar % 4 === 3)) && chordIdx.length > 0) {
        const want = last && bar % 4 === 3 ? chord[0] : null
        const pool = want ? chordIdx.filter((i) => letter(scale[i]!) === want) : chordIdx
        const use = pool.length > 0 ? pool : chordIdx
        at = use.reduce((best, i) => (Math.abs(i - at) < Math.abs(best - at) ? i : best), use[0]!)
      }
      out.push([scale[at]!, len])
    }
    beat += len
  })
  return out
}
