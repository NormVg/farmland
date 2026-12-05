/**
 * Every home is somebody's. The repeated village houses, cottages, huts
 * and tents each get an owner, a line they say when you knock, a roof
 * colour of their own, a facing, and a little yard (a mailbox, a woodpile,
 * flower boxes...). All of it is worked out once from the map, the same
 * way every time, so a house keeps its look and its owner between visits.
 */
import { MAP_SHIFT } from '~/utils/world-shift'
import { QUESTS } from '~/utils/game-data'
import { getObjectFootprint, worldMap, type WorldObject } from '~/utils/world-map'

/** House types that repeat across the map and so get their own identity. */
export const STYLED_HOUSE_TYPES: ReadonlySet<string> = new Set([
  'villageHouseA', 'villageHouseB', 'villageHouseC', 'cottage', 'hut', 'tent'
])

export interface RoofStyle {
  name: string
  /** Target hue in degrees; null keeps the sprite's own colours. */
  hue: number | null
  sat: number
  light: number
}

/** Roof colours, in the order they are handed out to houses of one type. */
export const ROOF_STYLES: readonly RoofStyle[] = [
  { name: 'original', hue: null, sat: 1, light: 1 },
  { name: 'slate', hue: 214, sat: 0.55, light: 0.95 },
  { name: 'moss', hue: 105, sat: 0.5, light: 0.95 },
  { name: 'plum', hue: 305, sat: 0.45, light: 0.92 },
  { name: 'honey', hue: 42, sat: 0.95, light: 1.05 },
  { name: 'teal', hue: 178, sat: 0.5, light: 0.92 },
  { name: 'charcoal', hue: 230, sat: 0.12, light: 0.8 },
  { name: 'rose', hue: 350, sat: 0.6, light: 1.05 }
]

/** Which colours of each sprite are its roof (or the tent's stripe). */
export interface RoofMask {
  /** Hue ranges, in degrees, that count as roof. */
  hues: readonly [number, number][]
  minSat: number
  /** Only pixels above this share of the sprite's height are roof. */
  cutoff: number
  /** The sprite's own roof hue, so a recolour keeps its subtle variations. */
  baseHue: number
  /** Limit the recolour to these palette keys instead of hue matching. */
  keys?: readonly string[]
  /** Roof styles that look too much like this sprite's own colours. */
  skip?: readonly string[]
}

export const ROOF_MASKS: Readonly<Record<string, RoofMask>> = {
  villageHouseA: { hues: [[0, 30], [345, 360]], minSat: 0.4, cutoff: 0.55, baseHue: 14, skip: ['rose'] },
  villageHouseB: { hues: [[30, 58]], minSat: 0.3, cutoff: 0.58, baseHue: 42, skip: ['honey'] },
  villageHouseC: { hues: [[195, 240]], minSat: 0.1, cutoff: 0.42, baseHue: 216, skip: ['slate', 'charcoal'] },
  cottage: { hues: [[0, 25]], minSat: 0.4, cutoff: 0.5, baseHue: 12, skip: ['rose'] },
  hut: { hues: [[18, 42]], minSat: 0.35, cutoff: 0.32, baseHue: 30, skip: ['honey'] },
  tent: { hues: [[0, 20], [350, 360]], minSat: 0.4, cutoff: 1, baseHue: 8, keys: ['R', 'r', 'd'] }
}

/** Small props a home can have outside. Visual only: they never block. */
export const YARD_PROPS: readonly string[] = [
  'mailbox', 'woodpile', 'flowerBox', 'crate', 'pumpkinPatch', 'cratesAndSacks', 'bench', 'stoneLantern'
]

export interface HouseIdentity {
  key: string
  type: string
  owner: string
  /** "Wren's cottage" */
  home: string
  line: string
  roof: number
  mirror: boolean
  yard: { prop: string; x: number; y: number }[]
}

const KIND: Readonly<Record<string, string>> = {
  villageHouseA: 'house', villageHouseB: 'cottage', villageHouseC: 'house', cottage: 'cottage', hut: 'hut', tent: 'tent'
}

const OWNERS: readonly string[] = [
  'Wren', 'Old Tobin', 'Marigold', 'Pip', 'Hazel', 'Fennick', 'Granny Odile', 'Bramble', 'Juniper', 'Silas',
  'Clover', 'Ansel', 'Posy', 'Rook', 'Tansy', 'Barnaby', 'Ivy', 'Corwin', 'Maple', 'Dot',
  'Thistle', 'Ezra', 'Nettle', 'Rosalind', 'Hob', 'Willa', 'Garrick', 'Primrose', 'Lark', 'Cobb',
  'Fern', 'Oswin', 'Saffron', 'Tamsin', 'Moss', 'Elodie', 'Quill', 'Bertram', 'Sorrel', 'Nell',
  'Kip', 'Rowan', 'Agatha', 'Finch', 'Linden'
]

const LINES: readonly string[] = [
  'calls through the door: "Mind the cat, she bites the polite ones."',
  'peeks out, flour on both hands. "Bread\'s not ready. Come back at noon!"',
  'shouts "Not today, I\'m knitting a very long scarf!"',
  'opens up, beaming. "Did you see the fish I caught? No? It was THIS big."',
  'hums a tune that stops when you knock, then starts again, louder.',
  'is asleep. You can hear the snoring from here.',
  'waves a ladle at you. "Soup\'s on, if you bring your own bowl."',
  'whispers through the keyhole: "Is it the tax man? Tell him I moved."',
  'says "Come in, come in! Don\'t touch the pressed flowers."',
  'is busy arguing with a goose in the back garden.',
  'calls out: "If you\'re selling turnips, I have plenty!"',
  'opens the window. "I painted the shutters myself. Do you like them?"',
  'says "I keep a lantern lit for travellers. Safe roads to you."',
  'grumbles "Fine weather for it," and shuts the door again.',
  'smiles. "My grandmother built this house with her own two hands."',
  'is counting coins. You hear "...forty-one, forty-two..." then "who\'s there?"',
  'yells "The kettle\'s whistling, I can\'t hear you!"',
  'pokes out a sleepy head. "Is it morning already?"',
  'says "I saw a slime the size of a barn last night. Be careful out there."',
  'hands you a warm look through the window, and a wave.',
  'calls "Wipe your boots! I just swept."',
  'says "I\'m writing a book about the old ruins. Chapter one is done!"',
  'laughs. "You again! You\'re my favourite knocker this week."',
  'shouts "I\'m in the bath! Leave a note!"',
  'says "Plant your carrots in the spring and talk to them. It works."',
  'mutters something about the noisy chickens next door.',
  'opens up, holding a tiny carved horse. "For luck. No, you can\'t have it."',
  'says "The stars are bright tonight. Or they will be."',
  'calls out: "The door sticks, push harder! No, not that hard!"',
  'is practising the fiddle. Badly. Lovingly.'
]

/** What a camper says when you visit their tent. */
const CAMP_LINES: readonly string[] = [
  'is boiling water over a tiny fire. "Tea? It tastes mostly of smoke."',
  'is mending a boot by lantern light.',
  'pulls the flap aside. "Room for one more, if you don\'t snore."',
  'is drawing a map of somewhere you have never heard of.',
  'is fast asleep with a sword across their knees.',
  'is counting the stars out loud. They\'re up to two hundred.',
  'waves from inside. "The ground\'s hard but the sky is free."',
  'is polishing a helmet until it shines like a mirror.',
  'says "I\'ve walked from the frozen peaks. My feet are still cold."',
  'shares a strip of dried apple with you. It\'s chewy.',
  'is writing a letter home. "Don\'t read over my shoulder!"',
  'is whittling a little wooden fox.',
  'says "Keep your fire small and your boots dry. That\'s all I know."',
  'hums a marching song, very quietly.'
]

/** What a quest giver says at their own front door. */
function giverLine(name: string): string {
  return `${name} opens the door. "Ah, it's you! Welcome to my home. Mind the step."`
}

/** True for homes in the land added beyond the original map. */
function isFar(o: WorldObject): boolean {
  const x = o.x - MAP_SHIFT.x
  const y = o.y - MAP_SHIFT.y
  return x < 0 || y < 0 || x >= 320 || y >= 356
}

/** Hashes take original-map coordinates, so roofs and yards stay the same. */
function hash(wx: number, wy: number, salt: number): number {
  const x = wx - MAP_SHIFT.x
  const y = wy - MAP_SHIFT.y
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}

function size(o: WorldObject): { width: number; height: number } {
  return { width: Math.max(1, Math.floor(o.width ?? 1)), height: Math.max(1, Math.floor(o.height ?? 1)) }
}

function possessive(name: string): string {
  return name.endsWith('s') ? `${name}'` : `${name}'s`
}

function buildIdentities(): Map<string, HouseIdentity> {
  const out = new Map<string, HouseIdentity>()
  const houses = worldMap.objects
    .filter((o) => STYLED_HOUSE_TYPES.has(o.type))
    // The original homes keep their order (and so their owners); the far
    // country's homes come after them.
    .sort((a, b) => Number(isFar(a)) - Number(isFar(b)) || a.y - b.y || a.x - b.x)

  // Tiles any object stands on, so yard props only go on open ground.
  const taken = new Set<string>()
  for (const o of worldMap.objects) {
    for (const t of getObjectFootprint(o)) taken.add(`${t.x},${t.y}`)
  }
  const open = (x: number, y: number): boolean => {
    if (taken.has(`${x},${y}`)) return false
    const g = worldMap.ground[y]?.charAt(x)
    return g !== undefined && g !== '~' && g !== '#' && g !== ''
  }

  // Quest givers move into the nearest home, if one is close by.
  const claimed = new Map<string, string>()
  for (const quest of QUESTS) {
    if ([...claimed.values()].includes(quest.giverName)) continue
    const giver = worldMap.objects.find((o) => o.type === quest.giver)
    if (!giver) continue
    let best: { key: string; d: number } | null = null
    for (const h of houses) {
      if (h.type === 'tent') continue
      const key = `${h.type}:${h.x}:${h.y}`
      if (claimed.has(key)) continue
      const d = Math.abs(h.x - giver.x) + Math.abs(h.y - giver.y)
      if (d <= 12 && (!best || d < best.d)) best = { key, d }
    }
    if (best) claimed.set(best.key, quest.giverName)
  }

  // Random owners never share a word with a quest giver ("Smith Garrick").
  const giverWords = new Set(QUESTS.flatMap((q) => q.giverName.split(' ')))
  const owners = OWNERS.filter((n) => !n.split(' ').some((w) => giverWords.has(w)))
  const ordinal: Record<string, number> = {}
  let nameIndex = 0
  let lineIndex = 0
  let campIndex = 0
  for (const h of houses) {
    const key = `${h.type}:${h.x}:${h.y}`
    const fp = size(h)
    const giver = claimed.get(key)
    const owner = giver ?? owners[(nameIndex++ * 7) % owners.length]!
    const n = (ordinal[h.type] = (ordinal[h.type] ?? -1) + 1)
    const skip = ROOF_MASKS[h.type]?.skip ?? []
    const styles = ROOF_STYLES.map((_, i) => i).filter((i) => !skip.includes(ROOF_STYLES[i]!.name))
    const yard: HouseIdentity['yard'] = []
    if (h.type !== 'tent') {
      const pick = hash(h.x, h.y, 3)
      const left = YARD_PROPS[pick % YARD_PROPS.length]!
      const right = YARD_PROPS[(pick >>> 8) % YARD_PROPS.length]!
      const by = h.y + fp.height - 1
      if (open(h.x - 1, by)) yard.push({ prop: left, x: h.x - 1, y: by })
      if (right !== left && open(h.x + fp.width, by)) yard.push({ prop: right, x: h.x + fp.width, y: by })
    }
    out.set(key, {
      key,
      type: h.type,
      owner,
      home: `${possessive(owner)} ${KIND[h.type] ?? 'home'}`,
      line: giver
        ? giverLine(giver)
        : h.type === 'tent'
          ? `${owner} ${CAMP_LINES[(campIndex++ * 5) % CAMP_LINES.length]!}`
          : `${owner} ${LINES[(lineIndex++ * 11) % LINES.length]!}`,
      roof: styles[n % styles.length]!,
      mirror: hash(h.x, h.y, 7) % 2 === 1,
      yard
    })
  }
  return out
}

let identities: Map<string, HouseIdentity> | null = null

/** The identity of the house at this object key (`type:x:y`), if it has one. */
export function houseIdentity(key: string): HouseIdentity | undefined {
  identities ??= buildIdentities()
  return identities.get(key)
}

/** Every styled house, for the renderer's yard props and for tests. */
export function allHouseIdentities(): HouseIdentity[] {
  identities ??= buildIdentities()
  return [...identities.values()]
}

/* ---- colour helpers for the roof recolour ---- */

export function hexToHsl(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const v = parseInt(m[1]!, 16)
  const r = ((v >> 16) & 255) / 255
  const g = ((v >> 8) & 255) / 255
  const b = (v & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360 / 360
  const sat = Math.max(0, Math.min(1, s))
  const lig = Math.max(0, Math.min(1, l))
  const f = (p: number, q: number, t: number): number => {
    const tt = t < 0 ? t + 1 : t > 1 ? t - 1 : t
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }
  let r = lig
  let g = lig
  let b = lig
  if (sat > 0) {
    const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat
    const p = 2 * lig - q
    r = f(p, q, hue + 1 / 3)
    g = f(p, q, hue)
    b = f(p, q, hue - 1 / 3)
  }
  const to = (x: number): string => Math.round(x * 255).toString(16).padStart(2, '0')
  return `#${to(r)}${to(g)}${to(b)}`
}

/** True for warm window glow and lamp colours, which a roof recolour leaves alone. */
function isGlow(hex: string): boolean {
  const v = parseInt(hex.replace('#', ''), 16)
  const r = (v >> 16) & 255
  const g = (v >> 8) & 255
  return r >= 0xe8 && g >= 0x90
}

/** The new colour for a roof pixel, or null when it is not roof. */
export function roofColour(hex: string, mask: RoofMask, style: RoofStyle, paletteKey: string): string | null {
  if (style.hue === null) return null
  if (mask.keys && !mask.keys.includes(paletteKey)) return null
  const hsl = hexToHsl(hex)
  if (!hsl || isGlow(hex)) return null
  const [h, s, l] = hsl
  if (!mask.keys) {
    if (s < mask.minSat) return null
    if (!mask.hues.some(([a, b]) => h >= a && h <= b)) return null
  }
  let rel = h - mask.baseHue
  if (rel > 180) rel -= 360
  if (rel < -180) rel += 360
  return hslToHex(style.hue + rel, s * style.sat, l * style.light)
}
