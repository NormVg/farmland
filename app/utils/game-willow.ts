/**
 * Willow, your cat. She follows you everywhere, but she is her own cat:
 * her mood fades if she is ignored, and she says what she wants (a pet,
 * or a fish) with a little bubble. Look after her and your bond grows,
 * and every bond level teaches her something new: secret paths for fast
 * travel, a healing purr, gifts, a nose for treasure, and a guardian's
 * hiss at night.
 */

export interface BondLevel {
  name: string
  /** Bond points needed to reach this level. */
  at: number
  /** What she learns at this level. */
  perk: string
}

export const BOND_LEVELS: readonly BondLevel[] = [
  { name: 'Stranger', at: 0, perk: 'Pet her (C) and share a fish to earn her trust.' },
  { name: 'Curious', at: 10, perk: 'Secret paths: travel with her to any place you have found (world map).' },
  { name: 'Friendly', at: 30, perk: 'Purr: petting her heals half a heart.' },
  { name: 'Trusting', at: 65, perk: 'Gifts: now and then she brings you a present.' },
  { name: 'Devoted', at: 110, perk: 'Treasure nose: she sniffs out chests and glowcaps nearby.' },
  { name: 'Soulmate', at: 170, perk: 'Guardian: at night she hisses foes away. Coins come a little easier.' }
]

/** Mood drains from full to empty over this much active play. */
export const MOOD_PER_S = 100 / (11 * 60)
/** Below this she starts asking for something. */
export const WANT_BELOW = 60
/** Below this she is too grumpy to use her perks. */
export const GRUMPY_BELOW = 30
/** Fast travel needs her this happy, and costs her this much mood. */
export const TRAVEL_MOOD_NEEDED = 35
export const TRAVEL_MOOD_COST = 18
export const TRAVEL_ENERGY_COST = 12

export const PET_MOOD = 22
export const PET_BOND = 2
/** Bond from petting only counts once in a while; mood counts every time. */
export const PET_BOND_COOLDOWN_MS = 12000
export const PURR_COOLDOWN_MS = 40000
export const GIFT_EVERY_MS = 150000
export const SNIFF_EVERY_MS = 5000
export const SNIFF_RANGE_TILES = 16
export const HISS_EVERY_MS = 14000
export const HISS_RANGE_TILES = 6

/** What a fish is worth to her: raw is fine, cooked is better. */
export const FISH_TREATS: readonly { item: 'fish' | 'cookedFish' | 'bigFish'; mood: number; bond: number }[] = [
  { item: 'cookedFish', mood: 60, bond: 9 },
  { item: 'fish', mood: 45, bond: 6 },
  { item: 'bigFish', mood: 70, bond: 12 }
]

export type CatWant = 'pet' | 'food' | null

export function bondLevel(bond: number): number {
  let level = 0
  for (let i = 0; i < BOND_LEVELS.length; i++) if (bond >= BOND_LEVELS[i]!.at) level = i
  return level
}

/** Share of the way from this level to the next, 0..1 (1 at the top level). */
export function bondProgress(bond: number): number {
  const level = bondLevel(bond)
  const here = BOND_LEVELS[level]!.at
  const next = BOND_LEVELS[level + 1]?.at
  if (next === undefined) return 1
  return Math.max(0, Math.min(1, (bond - here) / (next - here)))
}

/** Gifts she might bring, with weights. */
export const GIFTS: readonly { item: 'coin' | 'seeds' | 'pumpkinSeeds' | 'fish' | 'glowcap' | 'potion'; count: number; weight: number; text: string }[] = [
  { item: 'coin', count: 12, weight: 5, text: 'a little pile of coins' },
  { item: 'seeds', count: 2, weight: 3, text: 'a pouch of carrot seeds' },
  { item: 'pumpkinSeeds', count: 1, weight: 2, text: 'a pumpkin seed' },
  { item: 'fish', count: 1, weight: 3, text: 'a (slightly chewed) fish' },
  { item: 'glowcap', count: 1, weight: 1, text: 'a glowing mushroom' },
  { item: 'potion', count: 1, weight: 1, text: 'a potion she found somewhere' }
]

export function rollGift(r: number): (typeof GIFTS)[number] {
  const total = GIFTS.reduce((s, g) => s + g.weight, 0)
  let at = r * total
  for (const g of GIFTS) { at -= g.weight; if (at <= 0) return g }
  return GIFTS[0]!
}
