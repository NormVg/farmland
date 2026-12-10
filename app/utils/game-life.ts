/**
 * Everyday life in the open world: fishing, cooking, farming, sleeping,
 * the bounty boards, the smith's and armourer's upgrades, and trophies.
 * Pure data and small pure helpers; the world loop does the rest.
 */
import type { ItemId } from '~/utils/game-data'

/* ------------------------------ fishing ------------------------------ */

/** What bites, by chance. Junk pays a coin or two. */
export const CATCHES: readonly { item: ItemId | 'junk'; chance: number }[] = [
  { item: 'fish', chance: 0.66 },
  { item: 'bigFish', chance: 0.2 },
  { item: 'goldenFish', chance: 0.04 },
  { item: 'junk', chance: 0.1 }
]

export function rollCatch(r: number): ItemId | 'junk' {
  let acc = 0
  for (const c of CATCHES) {
    acc += c.chance
    if (r < acc) return c.item
  }
  return 'fish'
}

/** Fish that only bite in some waters, by region id. */
export const REGIONAL_FISH: readonly { item: ItemId; regions: readonly string[] }[] = [
  { item: 'icefish', regions: ['frostfjord', 'aurora-tundra', 'frozen-crags', 'old-peaks', 'starfall-highlands', 'cloudwool-downs'] },
  { item: 'parrotfish', regions: ['coral-coast', 'turquoise-lagoon', 'coral-atolls', 'seashell-isles', 'corsair-isles', 'sunken-kingdom', 'whalesong-sea'] },
  { item: 'mudEel', regions: ['mistwillow-marsh', 'mangrove-bayou'] }
]
/** How often a plain fish turns out to be the local kind. */
export const REGIONAL_CHANCE = 0.3

/** The local fish of a region, if its waters have one. */
export function regionalFish(region: string | null | undefined): ItemId | null {
  if (!region) return null
  return REGIONAL_FISH.find((f) => f.regions.includes(region))?.item ?? null
}

/** A catch in a given region: a plain fish is sometimes the local kind. */
export function rollRegionalCatch(r: number, r2: number, region: string | null | undefined): ItemId | 'junk' {
  const got = rollCatch(r)
  if (got !== 'fish') return got
  const local = regionalFish(region)
  return local && r2 < REGIONAL_CHANCE ? local : got
}

/** Milliseconds the float sits before a bite, and the window to strike. */
export const BITE_MIN_MS = 1600
export const BITE_MAX_MS = 4200
export const STRIKE_MS = 750

/* ------------------------------ cooking ------------------------------ */

export interface Recipe {
  id: string
  /** Ingredients consumed per meal. */
  needs: Partial<Record<ItemId, number>>
  makes: ItemId
}

export const RECIPES: readonly Recipe[] = [
  { id: 'grill', needs: { fish: 1 }, makes: 'cookedFish' },
  { id: 'soup', needs: { carrot: 2 }, makes: 'carrotSoup' },
  { id: 'stew', needs: { fish: 1, carrot: 1, glowcap: 1 }, makes: 'heartyStew' },
  { id: 'feast', needs: { bigFish: 1 }, makes: 'feast' },
  { id: 'sushi', needs: { goldenFish: 1 }, makes: 'goldenSushi' },
  { id: 'pie', needs: { pumpkin: 1, carrot: 1 }, makes: 'pumpkinPie' },
  { id: 'chowder', needs: { icefish: 1, carrot: 1 }, makes: 'frostChowder' },
  { id: 'skewer', needs: { parrotfish: 1 }, makes: 'reefSkewer' },
  { id: 'eelPie', needs: { mudEel: 1, pumpkin: 1 }, makes: 'eelPie' }
]

/** How long a meal takes over the fire. */
export const COOK_MS = 1600

/**
 * While the autopilot plays, coins and Willow's bond come in at this rate.
 * It can keep the world ticking over, but your own play is worth more.
 */
export const AUTOPLAY_REWARD = 0.5

/** Scale a reward for autoplay. Fractions round by chance, so one coin is sometimes one, sometimes none. */
export function autoplayScaled(n: number, autoplay: boolean): number {
  if (!autoplay || n <= 0) return n
  return Math.floor(n * AUTOPLAY_REWARD + Math.random())
}

export type BuffId = 'mending' | 'lucky'

export interface FoodDef {
  item: ItemId
  /** Half-hearts restored at once. */
  heal: number
  /** Hunger restored, out of 100. */
  fill: number
  buff?: { id: BuffId; ms: number }
}

/** Everything edible, smallest first: Q picks the smallest that does the job. */
export const FOOD: readonly FoodDef[] = [
  { item: 'carrot', heal: 1, fill: 12 },
  { item: 'cookedFish', heal: 4, fill: 35 },
  { item: 'carrotSoup', heal: 4, fill: 45, buff: { id: 'mending', ms: 45000 } },
  { item: 'heartyStew', heal: 8, fill: 80, buff: { id: 'mending', ms: 120000 } },
  { item: 'feast', heal: 10, fill: 100 },
  { item: 'goldenSushi', heal: 24, fill: 100, buff: { id: 'lucky', ms: 120000 } },
  { item: 'pumpkinPie', heal: 6, fill: 90, buff: { id: 'mending', ms: 150000 } },
  { item: 'apple', heal: 1, fill: 18 },
  { item: 'frostChowder', heal: 6, fill: 50, buff: { id: 'mending', ms: 90000 } },
  { item: 'reefSkewer', heal: 6, fill: 30 },
  { item: 'eelPie', heal: 4, fill: 60, buff: { id: 'lucky', ms: 60000 } }
]

export const BUFFS: Readonly<Record<BuffId, { name: string; text: string }>> = {
  mending: { name: 'Mending', text: 'Slowly healing' },
  lucky: { name: 'Lucky', text: 'Coins drop double' }
}

/* ------------------------------ needs -------------------------------- */

/** Hunger and energy drain per second of active play (out of 100). */
export const HUNGER_PER_S = 100 / (14 * 60)
export const ENERGY_PER_S = 100 / (22 * 60)
/** Well fed: slow healing above this; starving at zero. */
export const WELL_FED = 70
/** Tired below this: you walk slower until you sleep. */
export const TIRED = 15

/* ------------------------------ farming ------------------------------ */

/** A carrot grows sprout, leafy, ripe. */
export const GROW_STAGE_MS = 50000
export const CROP_STAGES = 3

export type CropKind = 'carrot' | 'pumpkin'

/** Per crop: how long each stage takes, what it needs, what it gives. */
export const CROPS: Readonly<Record<CropKind, { name: string; seed: 'seeds' | 'pumpkinSeeds'; stageMs: number }>> = {
  carrot: { name: 'carrots', seed: 'seeds', stageMs: GROW_STAGE_MS },
  pumpkin: { name: 'pumpkin', seed: 'pumpkinSeeds', stageMs: 80000 }
}

export function cropStage(plantedAt: number, now: number, kind: CropKind = 'carrot'): number {
  return Math.min(CROP_STAGES - 1, Math.floor((now - plantedAt) / CROPS[kind].stageMs))
}

/* ------------------------------ trading ------------------------------ */

export const SELL_PRICES: Partial<Record<ItemId, number>> = {
  apple: 3,
  seashell: 5,
  moonPetal: 6,
  fish: 4,
  bigFish: 12,
  goldenFish: 80,
  carrot: 5,
  pumpkin: 14,
  glowcap: 6,
  icefish: 9,
  parrotfish: 10,
  mudEel: 8
}

/** Market stalls by colour. */
export const STALL_GOODS: Readonly<Record<string, { item: ItemId; count: number; price: number }>> = {
  marketStallRed: { item: 'potion', count: 1, price: 15 },
  marketStallBlue: { item: 'seeds', count: 4, price: 6 },
  marketStallGreen: { item: 'pumpkinSeeds', count: 2, price: 10 }
}

/* ------------------------------ upgrades ----------------------------- */

export const SWORD_TIERS: readonly { name: string; price: number }[] = [
  { name: 'Wooden Sword', price: 0 },
  { name: 'Iron Sword', price: 80 },
  { name: 'Steel Sword', price: 220 }
]

export const ARMOR_TIERS: readonly { name: string; price: number }[] = [
  { name: 'Traveller\'s Clothes', price: 0 },
  { name: 'Leather Armour', price: 90 },
  { name: 'Chainmail', price: 260 }
]

/* ------------------------------ bounties ----------------------------- */

export type BountyKind = 'kill' | 'fish' | 'harvest' | 'cook'

export interface BountyDef {
  kind: BountyKind
  /** Enemy type for kill bounties. */
  target?: string
  count: number
  reward: number
  text: string
}

export const BOUNTIES: readonly BountyDef[] = [
  { kind: 'kill', target: 'slime', count: 8, reward: 25, text: 'Squash 8 slimes' },
  { kind: 'kill', target: 'batEnemy', count: 8, reward: 30, text: 'Swat 8 bats' },
  { kind: 'kill', target: 'skeleton', count: 6, reward: 45, text: 'Shatter 6 skeletons' },
  { kind: 'kill', target: 'scorpion', count: 6, reward: 40, text: 'Stomp 6 scorpions' },
  { kind: 'kill', target: 'fireSlime', count: 6, reward: 40, text: 'Douse 6 fire slimes' },
  { kind: 'kill', target: 'wraith', count: 5, reward: 55, text: 'Banish 5 wraiths' },
  { kind: 'fish', count: 5, reward: 25, text: 'Catch 5 fish' },
  { kind: 'harvest', count: 4, reward: 25, text: 'Harvest 4 carrots' },
  { kind: 'cook', count: 3, reward: 20, text: 'Cook 3 meals' }
]

/* ------------------------------ trophies ----------------------------- */

export interface TrophyStats {
  totalKills: number
  bosses: number
  /** Bosses of the vast lands beaten, out of eleven. */
  vastBosses: number
  chests: number
  relics: number
  gates: number
  discovered: number
  coins: number
  fishCaught: number
  harvested: number
  cooked: number
  bounties: number
  questsDone: number
  maxHearts: number
  nightKills: number
  rides: number
}

export const TROPHIES: readonly { id: string; name: string; text: string; test: (s: TrophyStats) => boolean }[] = [
  { id: 'first-blood', name: 'First Swing', text: 'Defeat your first monster', test: (s) => s.totalKills >= 1 },
  { id: 'centurion', name: 'Centurion', text: 'Defeat 100 monsters', test: (s) => s.totalKills >= 100 },
  { id: 'kingslayer', name: 'Kingslayer', text: 'Defeat a boss', test: (s) => s.bosses >= 1 },
  { id: 'crowns', name: 'Three Crowns', text: 'Defeat three bosses', test: (s) => s.bosses >= 3 },
  { id: 'far-crowns', name: 'Far-Flung Crowns', text: 'Defeat five bosses of the vast lands', test: (s) => s.vastBosses >= 5 },
  { id: 'vast-hero', name: 'Hero of the Vast Lands', text: 'Defeat all eleven bosses of the vast lands', test: (s) => s.vastBosses >= 11 },
  { id: 'night-owl', name: 'Night Owl', text: 'Defeat 20 monsters after dark', test: (s) => s.nightKills >= 20 },
  { id: 'treasure', name: 'Treasure Nose', text: 'Open 15 chests', test: (s) => s.chests >= 15 },
  { id: 'relics', name: 'Keeper of Relics', text: 'Find all 12 relics', test: (s) => s.relics >= 12 },
  { id: 'gates', name: 'Gate Walker', text: 'Use all 12 portal gates', test: (s) => s.gates >= 12 },
  { id: 'explorer', name: 'Explorer', text: 'Discover 40 places', test: (s) => s.discovered >= 40 },
  { id: 'cartographer', name: 'World Map', text: 'Discover all 83 places', test: (s) => s.discovered >= 83 },
  { id: 'angler', name: 'Angler', text: 'Catch 20 fish', test: (s) => s.fishCaught >= 20 },
  { id: 'farmer', name: 'Green Thumb', text: 'Harvest 20 carrots', test: (s) => s.harvested >= 20 },
  { id: 'chef', name: 'Camp Cook', text: 'Cook 10 meals', test: (s) => s.cooked >= 10 },
  { id: 'bounty', name: 'Bounty Hunter', text: 'Complete 5 bounties', test: (s) => s.bounties >= 5 },
  { id: 'helper', name: 'Friend of the Realm', text: 'Complete 10 quests', test: (s) => s.questsDone >= 10 },
  { id: 'rich', name: 'Moneybags', text: 'Hold 300 coins', test: (s) => s.coins >= 300 },
  { id: 'hearts', name: 'Full Heart', text: 'Reach 12 hearts', test: (s) => s.maxHearts >= 12 },
  { id: 'rider', name: 'Saddle Up', text: 'Ride your horse', test: (s) => s.rides >= 1 }
]
