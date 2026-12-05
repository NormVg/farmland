/**
 * The adventure layer's static data: items, enemies and where they live,
 * abilities, and the quest roster. Pure data with no Vue or DOM, so the game
 * loop, the HUD and the tests all read the same tables.
 */

export type ItemId =
  | 'potion' | 'glowcap' | 'runeKey' | 'relic' | 'coin' | 'heartContainer'
  | 'silverSword' | 'dashCharm' | 'swimCharm'

export interface ItemDef {
  name: string
  /** Sprite key of the inventory icon. */
  icon: string
  description: string
  /** Shown in the hotbar with a count. */
  stack: boolean
}

export const ITEMS: Readonly<Record<ItemId, ItemDef>> = {
  potion: { name: 'Healing Potion', icon: 'iconPotion', description: 'Restores 3 hearts. Press Q to drink.', stack: true },
  glowcap: { name: 'Glowcap', icon: 'iconGlowcap', description: 'A glowing mushroom from the haunted woods. Witches love them.', stack: true },
  runeKey: { name: 'Rune Key', icon: 'iconRuneKey', description: 'Opens the sealed rune barriers.', stack: false },
  relic: { name: 'Ancient Relic', icon: 'iconRelic', description: 'A golden idol from a lost age.', stack: true },
  coin: { name: 'Coins', icon: 'iconCoin', description: 'Gold coins.', stack: true },
  heartContainer: { name: 'Heart Container', icon: 'iconHeartContainer', description: 'One more heart, forever.', stack: true },
  silverSword: { name: 'Silver Sword', icon: 'iconSilverSword', description: 'A blessed blade. Deals double damage.', stack: false },
  dashCharm: { name: 'Winged Boots', icon: 'iconDash', description: 'Press Shift to dash.', stack: false },
  swimCharm: { name: 'Selkie Scale', icon: 'iconSwim', description: 'You can swim across deep water.', stack: false }
}

export type AbilityId = 'dash' | 'swim' | 'unseal'

export interface EnemyDef {
  name: string
  /** Sprite key. */
  sprite: string
  hp: number
  /** Hearts of damage on contact (a heart is 2 half-hearts). */
  damage: number
  /** Tiles per second. */
  speed: number
  /** Chase begins within this many tiles. */
  aggro: number
  /** Flying enemies hover above the ground line. */
  flies?: boolean
  coins: number
  /** Throws a projectile from range: bones, for skeletons. */
  ranged?: { range: number; cooldownMs: number; speed: number }
}

export const ENEMIES: Readonly<Record<string, EnemyDef>> = {
  slime: { name: 'Slime', sprite: 'slime', hp: 2, damage: 1, speed: 1.4, aggro: 6, coins: 1 },
  fireSlime: { name: 'Fire Slime', sprite: 'fireSlime', hp: 4, damage: 2, speed: 1.7, aggro: 7, coins: 2 },
  skeleton: { name: 'Skeleton', sprite: 'skeleton', hp: 5, damage: 2, speed: 1.6, aggro: 8, coins: 3, ranged: { range: 6, cooldownMs: 2200, speed: 5 } },
  batEnemy: { name: 'Bat', sprite: 'batEnemy', hp: 2, damage: 1, speed: 2.8, aggro: 8, flies: true, coins: 1 },
  wraith: { name: 'Wraith', sprite: 'wraith', hp: 6, damage: 2, speed: 1.5, aggro: 9, flies: true, coins: 4 },
  scorpion: { name: 'Scorpion', sprite: 'scorpion', hp: 4, damage: 2, speed: 1.9, aggro: 7, coins: 2 }
}

/** Which enemies roam each wild region, and how many at once. Towns are safe. */
export const ENEMY_ZONES: Readonly<Record<string, { types: readonly string[]; count: number }>> = {
  'old-forest': { types: ['slime', 'slime', 'batEnemy'], count: 28 },
  'blossom-grove': { types: ['slime'], count: 17 },
  elderwood: { types: ['slime', 'batEnemy'], count: 25 },
  'dragons-reach': { types: ['batEnemy', 'fireSlime'], count: 22 },
  'haunted-deep': { types: ['wraith', 'batEnemy', 'skeleton'], count: 39 },
  'golden-dunes': { types: ['scorpion'], count: 28 },
  'sunken-ruins': { types: ['skeleton', 'slime'], count: 22 },
  'cinder-crown': { types: ['fireSlime', 'fireSlime', 'batEnemy'], count: 28 },
  'ember-reaches': { types: ['fireSlime'], count: 22 },
  'sunspire-reach': { types: ['scorpion', 'slime'], count: 22 },
  'golem-wastes': { types: ['skeleton', 'scorpion'], count: 25 },
  'windward-cliffs': { types: ['batEnemy', 'slime'], count: 20 },
  'nightfall-reach': { types: ['wraith', 'skeleton', 'batEnemy'], count: 45 },
  'hearth-woods': { types: ['slime', 'slime', 'batEnemy'], count: 14 },
  copperdeep: { types: ['skeleton', 'batEnemy', 'slime'], count: 18 },
  'old-peaks': { types: ['batEnemy', 'skeleton', 'slime'], count: 22 },
  'frozen-crags': { types: ['wraith', 'batEnemy', 'slime'], count: 18 },
  'coral-coast': { types: ['scorpion', 'slime', 'batEnemy'], count: 18 },
  'temple-of-dawn': { types: ['skeleton', 'scorpion'], count: 34 }
}

/** What a quest asks of the player. */
export type QuestGoal =
  | { kind: 'kill'; enemy: string | 'any'; count: number }
  | { kind: 'collect'; item: ItemId; count: number }
  | { kind: 'chests'; count: number }
  | { kind: 'gates'; count: number }

export interface QuestReward {
  item?: ItemId
  count?: number
  coins?: number
  ability?: AbilityId
}

export interface QuestDef {
  id: string
  title: string
  /** Map object type of the character who gives it. */
  giver: string
  giverName: string
  offer: string
  /** Said while the quest is in progress. */
  nudge: string
  done: string
  goal: QuestGoal
  reward: QuestReward
  /** Quests that must be finished first. */
  after?: readonly string[]
}

export const QUESTS: readonly QuestDef[] = [
  {
    id: 'slime-trouble',
    title: 'Slime Trouble',
    giver: 'elderNpc',
    giverName: 'Elder Bram',
    offer: 'Slimes have crept out of the woods and into the meadows. Take this wooden sword and clear out five of them, would you?',
    nudge: 'Slimes ooze through the Hearth Woods around the village, and the Elderwood. Press F to swing your sword.',
    done: 'Splendid! Here, a heart container and some potions. You will need them out there.',
    goal: { kind: 'kill', enemy: 'slime', count: 5 },
    reward: { item: 'heartContainer', count: 1, coins: 10 }
  },
  {
    id: 'witch-glowcaps',
    title: 'A Witch\'s Errand',
    giver: 'witch',
    giverName: 'Mirabel the Witch',
    offer: 'Bring me five glowcaps from the haunted woods, dearie, and I shall enchant your boots so you fly like the wind.',
    nudge: 'Glowcaps glow teal in the Haunted Deep. Mind the wraiths.',
    done: 'Perfect, perfect! There: Winged Boots. Press Shift to dash!',
    goal: { kind: 'collect', item: 'glowcap', count: 5 },
    reward: { item: 'dashCharm', ability: 'dash' },
    after: ['slime-trouble']
  },
  {
    id: 'bone-patrol',
    title: 'Bones in the Sand',
    giver: 'senator',
    giverName: 'Senator Varro',
    offer: 'Skeletons rise in the Temple of Dawn and frighten the pilgrims. Destroy eight of them and Aurelia will grant you the old Rune Key.',
    nudge: 'The Temple of Dawn lies north of Aurelia, across the strait.',
    done: 'Aurelia thanks you. This key opens the rune barriers that seal the old vaults.',
    goal: { kind: 'kill', enemy: 'skeleton', count: 8 },
    reward: { item: 'runeKey', ability: 'unseal', coins: 25 },
    after: ['slime-trouble']
  },
  {
    id: 'hunters-oath',
    title: 'The Hunter\'s Oath',
    giver: 'nightHunter',
    giverName: 'Corvin the Hunter',
    offer: 'Wraiths haunt Nightfall Reach. Put ten of them to rest and I will give you my silver blade.',
    nudge: 'Wraiths drift through Nightfall Reach and the Haunted Deep.',
    done: 'You fight like a hunter born. Take the Silver Sword; it cuts twice as deep.',
    goal: { kind: 'kill', enemy: 'wraith', count: 10 },
    reward: { item: 'silverSword', coins: 30 },
    after: ['slime-trouble']
  },
  {
    id: 'lost-relics',
    title: 'Relics of the Old World',
    giver: 'snowVillager',
    giverName: 'Old Inga',
    offer: 'Golden relics lie scattered across the world, one in every corner. Find four and I will teach you the selkie\'s secret: how to swim.',
    nudge: 'Relics float and sparkle. Some hide behind rune barriers.',
    done: 'Four relics! Take this Selkie Scale. The sea is yours now.',
    goal: { kind: 'collect', item: 'relic', count: 4 },
    reward: { item: 'swimCharm', ability: 'swim' },
    after: ['slime-trouble']
  },
  {
    id: 'treasure-hunter',
    title: 'Treasure Hunter',
    giver: 'foremanNpc',
    giverName: 'Foreman Dunn',
    offer: 'There are treasure chests hidden all over the land. Open six and come tell me about it.',
    nudge: 'Chests hide in quiet corners of every region.',
    done: 'Six chests! You have a nose for gold. Here, another heart container.',
    goal: { kind: 'chests', count: 6 },
    reward: { item: 'heartContainer', count: 1, coins: 20 },
    after: ['slime-trouble']
  },
  {
    id: 'gate-walker',
    title: 'The Gate Walker',
    giver: 'farmerNpc',
    giverName: 'Farmer Tilly',
    offer: 'My gran said the old portal gates link the whole world. Step through five different ones and tell me where you end up!',
    nudge: 'Portal gates are teal arches. Step in with E.',
    done: 'You really went everywhere! Take these potions for the road.',
    goal: { kind: 'gates', count: 5 },
    reward: { item: 'potion', count: 5, coins: 15 },
    after: ['slime-trouble']
  },
  {
    id: 'legion-drill',
    title: 'Legion Drill',
    giver: 'legionary',
    giverName: 'Centurion Lucius',
    offer: 'A true warrior proves themself. Defeat thirty foes of any kind across the world.',
    nudge: 'Any monster counts. Keep fighting.',
    done: 'Ave, champion! Take this heart container, and the legion\'s respect.',
    goal: { kind: 'kill', enemy: 'any', count: 30 },
    reward: { item: 'heartContainer', count: 1, coins: 50 },
    after: ['bone-patrol']
  }
]

export const START_HEARTS = 3
export const MAX_HEARTS = 12
/** Damage of each sword in half-hearts of enemy hp. */
export const SWORD_DAMAGE = { wood: 1, silver: 2 } as const
