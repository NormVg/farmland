/**
 * The adventure layer's static data: items, enemies and where they live,
 * abilities, and the quest roster. Pure data with no Vue or DOM, so the game
 * loop, the HUD and the tests all read the same tables.
 */

export type ItemId =
  | 'potion' | 'glowcap' | 'runeKey' | 'relic' | 'coin' | 'heartContainer'
  | 'silverSword' | 'dashCharm' | 'swimCharm'
  | 'fish' | 'bigFish' | 'goldenFish' | 'cookedFish' | 'feast' | 'seeds' | 'carrot' | 'horseshoe'
  | 'carrotSoup' | 'heartyStew' | 'goldenSushi'
  | 'pumpkinSeeds' | 'pumpkin' | 'pumpkinPie'
  | 'apple' | 'seashell' | 'moonPetal'
  | 'icefish' | 'parrotfish' | 'mudEel' | 'frostChowder' | 'reefSkewer' | 'eelPie'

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
  swimCharm: { name: 'Selkie Scale', icon: 'iconSwim', description: 'You can swim across deep water.', stack: false },
  fish: { name: 'Raw Fish', icon: 'iconFish', description: 'Cook it at a campfire, or sell it to the merchant.', stack: true },
  bigFish: { name: 'Big Pike', icon: 'iconBigFish', description: 'A whopper! Cook it into a feast.', stack: true },
  goldenFish: { name: 'Golden Fish', icon: 'iconGoldenFish', description: 'Rare and shining. The merchant pays a fortune.', stack: true },
  cookedFish: { name: 'Grilled Fish', icon: 'iconCookedFish', description: 'Heals 2 hearts, fills you up a bit. Q to eat.', stack: true },
  feast: { name: 'Fish Feast', icon: 'iconFeast', description: 'Heals 5 hearts and fills you right up.', stack: true },
  carrotSoup: { name: 'Carrot Soup', icon: 'iconSoup', description: 'Warming: heals 2 hearts and slowly mends you for a while.', stack: true },
  heartyStew: { name: 'Hearty Stew', icon: 'iconStew', description: 'Heals 4 hearts, fills you up, and mends you for a long while.', stack: true },
  goldenSushi: { name: 'Golden Sushi', icon: 'iconSushi', description: 'Full heal, and luck: coins drop double for two minutes.', stack: true },
  apple: { name: 'Apple', icon: 'iconApple', description: 'Crisp and sweet, from the Applewood orchards. Q to eat.', stack: true },
  seashell: { name: 'Seashell', icon: 'iconSeashell', description: 'A pretty shell from the Seashell Isles. The beachcomber collects them.', stack: true },
  moonPetal: { name: 'Moon Petal', icon: 'moonPetal', description: 'A petal that glows like moonlight. The stargazer studies them.', stack: true },
  pumpkinSeeds: { name: 'Pumpkin Seeds', icon: 'iconPumpkinSeeds', description: 'Plant on homestead soil. Pumpkins grow slowly but sell well. Tab picks which seed to sow.', stack: true },
  pumpkin: { name: 'Pumpkin', icon: 'iconPumpkin', description: 'A big round pumpkin. Bake it into a pie, or sell it.', stack: true },
  pumpkinPie: { name: 'Pumpkin Pie', icon: 'iconPie', description: 'Heals 3 hearts, fills you up, and mends you for a long while.', stack: true },
  seeds: { name: 'Carrot Seeds', icon: 'iconSeeds', description: 'Plant them on soil at your homestead (E on bare soil).', stack: true },
  carrot: { name: 'Carrot', icon: 'iconCarrot', description: 'Horses love them. Sell, or eat for half a heart.', stack: true },
  horseshoe: { name: 'Horse Whistle', icon: 'iconHorseshoe', description: 'Your horse comes when called. Press R to ride.', stack: false },
  icefish: { name: 'Icefish', icon: 'iconIcefish', description: 'A glassy fish from the cold north. Cook it into chowder with a carrot.', stack: true },
  parrotfish: { name: 'Parrotfish', icon: 'iconParrotfish', description: 'A bright reef fish from the coral seas. Grill it on a skewer.', stack: true },
  mudEel: { name: 'Mud Eel', icon: 'iconEel', description: 'A slippery marsh eel. Bake it in a pie with a pumpkin.', stack: true },
  frostChowder: { name: 'Frost Chowder', icon: 'iconChowder', description: 'Heals 3 hearts, fills you up, and mends you for a long while.', stack: true },
  reefSkewer: { name: 'Reef Skewer', icon: 'iconSkewer', description: 'A big heal: 3 hearts at once.', stack: true },
  eelPie: { name: 'Eel Pie', icon: 'iconEelPie', description: 'Heals 2 hearts, fills you right up, and brings luck for a minute.', stack: true }
}

export type AbilityId = 'dash' | 'swim' | 'unseal' | 'ride'

/** Everything you can ride. The horse comes with the 'ride' ability; the rest are won out in the world. */
export type MountId = 'horse' | 'yak' | 'camel' | 'turtle' | 'boat'

/** What each mount is, how you win it and what it is good at. */
export const MOUNTS: Readonly<Record<MountId, { name: string; sprite: string; water: boolean; how: string; perk: string }>> = {
  horse: { name: 'Horse', sprite: 'horse', water: false, how: 'Bring a horse a carrot.', perk: 'Fastest on grass and lanes.' },
  yak: { name: 'Woolly Yak', sprite: 'yak', water: false, how: 'Bring a yak an apple, up in the snow.', perk: 'Sure-footed on snow and ice; you tire slower in the cold.' },
  camel: { name: 'Camel', sprite: 'camel', water: false, how: 'Bring a camel a pumpkin, out on the sand.', perk: 'Quick on sand; hunger barely drains in the desert.' },
  turtle: { name: 'Giant Sea Turtle', sprite: 'giantTurtle', water: true, how: 'Feed a sea turtle three fish.', perk: 'Carries you across the sea.' },
  boat: { name: 'Sailboat', sprite: 'sailboat', water: true, how: 'Buy one from the shipwright in Port Saltmere.', perk: 'The fastest way across open water.' }
}
/** What the shipwright asks for a boat. */
export const BOAT_PRICE = 120

/** What a foe throws: bones, cursed orbs, knives, crystal or ice shards, pistol shot. */
export type ProjectileKind = 'bone' | 'orb' | 'knife' | 'shard' | 'shot'

/** A boss's one-time spoils on its first defeat. */
export interface BossReward { coins: number; item?: ItemId; count?: number; text: string }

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
  ranged?: { range: number; cooldownMs: number; speed: number; volley?: number; kind?: ProjectileKind }
  /** Bosses: drawn larger with a crown, one per lair, slow to return. */
  boss?: { scale: number; respawnMs: number; title: string; reward?: BossReward }
}

export const ENEMIES: Readonly<Record<string, EnemyDef>> = {
  slime: { name: 'Slime', sprite: 'slime', hp: 2, damage: 1, speed: 1.4, aggro: 6, coins: 1 },
  fireSlime: { name: 'Fire Slime', sprite: 'fireSlime', hp: 4, damage: 2, speed: 1.7, aggro: 7, coins: 2 },
  skeleton: { name: 'Skeleton', sprite: 'skeleton', hp: 5, damage: 2, speed: 1.6, aggro: 8, coins: 3, ranged: { range: 6, cooldownMs: 2200, speed: 5 } },
  batEnemy: { name: 'Bat', sprite: 'batEnemy', hp: 2, damage: 1, speed: 2.8, aggro: 8, flies: true, coins: 1 },
  wraith: { name: 'Wraith', sprite: 'wraith', hp: 6, damage: 2, speed: 1.5, aggro: 9, flies: true, coins: 4 },
  slimeKing: { name: 'King of Slimes', sprite: 'slime', hp: 24, damage: 2, speed: 1.1, aggro: 9, coins: 40, boss: { scale: 3, respawnMs: 300000, title: 'The King of Slimes' } },
  boneKing: { name: 'Bone King', sprite: 'skeleton', hp: 32, damage: 3, speed: 1.4, aggro: 10, coins: 60, ranged: { range: 8, cooldownMs: 1800, speed: 5.5, volley: 3 }, boss: { scale: 2, respawnMs: 300000, title: 'The Bone King' } },
  wraithQueen: { name: 'Wraith Queen', sprite: 'wraith', hp: 40, damage: 3, speed: 1.7, aggro: 11, flies: true, coins: 80, ranged: { range: 8, cooldownMs: 1500, speed: 4.5, volley: 5, kind: 'orb' }, boss: { scale: 2, respawnMs: 300000, title: 'The Wraith Queen' } },
  scorpion: { name: 'Scorpion', sprite: 'scorpion', hp: 4, damage: 2, speed: 1.9, aggro: 7, coins: 2 },
  // The vast lands: roaming foes.
  iceWolf: { name: 'Ice Wolf', sprite: 'iceWolf', hp: 5, damage: 2, speed: 2.6, aggro: 9, coins: 3 },
  hyena: { name: 'Hyena', sprite: 'hyena', hp: 4, damage: 2, speed: 2.4, aggro: 8, coins: 2 },
  bandit: { name: 'Bandit', sprite: 'bandit', hp: 6, damage: 2, speed: 1.7, aggro: 9, coins: 4, ranged: { range: 6, cooldownMs: 2600, speed: 6, kind: 'knife' } },
  pirate: { name: 'Pirate', sprite: 'pirate', hp: 6, damage: 2, speed: 1.8, aggro: 8, coins: 4 },
  crab: { name: 'Crab', sprite: 'crab', hp: 3, damage: 1, speed: 1.6, aggro: 6, coins: 2 },
  raven: { name: 'Raven', sprite: 'raven', hp: 2, damage: 1, speed: 3, aggro: 9, flies: true, coins: 1 },
  viper: { name: 'Viper', sprite: 'viper', hp: 3, damage: 2, speed: 2.2, aggro: 6, coins: 2 },
  shardling: { name: 'Shardling', sprite: 'shardling', hp: 5, damage: 2, speed: 1.6, aggro: 8, coins: 3, ranged: { range: 5, cooldownMs: 3000, speed: 5, kind: 'shard' } },
  drownedKnight: { name: 'Drowned Knight', sprite: 'drownedKnight', hp: 7, damage: 2, speed: 1.3, aggro: 8, coins: 5 },
  bogSlime: { name: 'Bog Slime', sprite: 'bogSlime', hp: 3, damage: 1, speed: 1.3, aggro: 6, coins: 2 },
  // The vast lands: one boss in each wild region, at its lair.
  frostTroll: { name: 'Frost Troll', sprite: 'frostTroll', hp: 48, damage: 3, speed: 1.2, aggro: 10, coins: 90, ranged: { range: 7, cooldownMs: 2600, speed: 5, volley: 3, kind: 'shard' }, boss: { scale: 2, respawnMs: 300000, title: 'The Frost Troll', reward: { coins: 120, item: 'potion', count: 2, text: 'Under its bed of furs: two potions and a jarl\'s purse.' } } },
  iceWyrm: { name: 'Ice Wyrm', sprite: 'iceWyrm', hp: 60, damage: 3, speed: 1.5, aggro: 11, coins: 120, ranged: { range: 8, cooldownMs: 1900, speed: 4.5, volley: 5, kind: 'orb' }, boss: { scale: 1.8, respawnMs: 300000, title: 'The Ice Wyrm', reward: { coins: 160, item: 'heartContainer', count: 1, text: 'A frozen heart, still beating, lies on the throne.' } } },
  duneLion: { name: 'Dune Lion', sprite: 'duneLion', hp: 44, damage: 3, speed: 2.2, aggro: 11, coins: 90, boss: { scale: 1.8, respawnMs: 300000, title: 'The Dune Lion', reward: { coins: 120, item: 'potion', count: 2, text: 'The kraal elders send two potions and their thanks.' } } },
  banditKing: { name: 'Bandit King', sprite: 'banditKing', hp: 44, damage: 3, speed: 1.6, aggro: 10, coins: 100, ranged: { range: 7, cooldownMs: 2100, speed: 6.5, volley: 3, kind: 'knife' }, boss: { scale: 2, respawnMs: 300000, title: 'The Bandit King', reward: { coins: 200, text: 'The gang\'s stolen gold spills from his saddlebags.' } } },
  snapjaw: { name: 'Old Snapjaw', sprite: 'snapjaw', hp: 52, damage: 4, speed: 1.3, aggro: 9, coins: 100, boss: { scale: 2.6, respawnMs: 300000, title: 'Old Snapjaw', reward: { coins: 120, item: 'potion', count: 3, text: 'In the croc\'s nest: three potions from swallowed travellers.' } } },
  captainBones: { name: 'Captain Bones', sprite: 'captainBones', hp: 50, damage: 3, speed: 1.5, aggro: 10, coins: 110, ranged: { range: 8, cooldownMs: 2000, speed: 7, volley: 3, kind: 'shot' }, boss: { scale: 2, respawnMs: 300000, title: 'Captain Bones', reward: { coins: 250, text: 'The captain\'s treasure chest bursts open: doubloons everywhere!' } } },
  ravenKnight: { name: 'Raven Knight', sprite: 'ravenKnight', hp: 52, damage: 3, speed: 1.6, aggro: 10, coins: 110, ranged: { range: 7, cooldownMs: 2200, speed: 5.5, volley: 5, kind: 'knife' }, boss: { scale: 2, respawnMs: 300000, title: 'The Raven Knight', reward: { coins: 130, item: 'heartContainer', count: 1, text: 'A heart sealed in black feathers falls from his helm.' } } },
  drownedKing: { name: 'Drowned King', sprite: 'drownedKing', hp: 56, damage: 3, speed: 1.3, aggro: 10, coins: 120, ranged: { range: 8, cooldownMs: 1800, speed: 4.5, volley: 4, kind: 'orb' }, boss: { scale: 2.2, respawnMs: 300000, title: 'The Drowned King', reward: { coins: 150, item: 'relic', count: 1, text: 'His sunken crown hides a golden relic.' } } },
  phantomCaptain: { name: 'Phantom Captain', sprite: 'phantomCaptain', hp: 50, damage: 3, speed: 1.7, aggro: 11, flies: true, coins: 110, ranged: { range: 8, cooldownMs: 1600, speed: 4.5, volley: 5, kind: 'orb' }, boss: { scale: 2, respawnMs: 300000, title: 'The Phantom Captain', reward: { coins: 140, item: 'heartContainer', count: 1, text: 'The ghost ship\'s bell rings once. A heart glows where he fell.' } } },
  jadeGuardian: { name: 'Jade Guardian', sprite: 'jadeGuardian', hp: 70, damage: 4, speed: 1.1, aggro: 10, coins: 150, ranged: { range: 8, cooldownMs: 2200, speed: 5, volley: 3, kind: 'shard' }, boss: { scale: 2, respawnMs: 300000, title: 'The Jade Guardian', reward: { coins: 180, item: 'heartContainer', count: 1, text: 'The temple opens its heart to you.' } } },
  crystalColossus: { name: 'Crystal Colossus', sprite: 'crystalColossus', hp: 80, damage: 4, speed: 1, aggro: 11, coins: 160, ranged: { range: 9, cooldownMs: 2000, speed: 5.5, volley: 6, kind: 'shard' }, boss: { scale: 1.8, respawnMs: 300000, title: 'The Crystal Colossus', reward: { coins: 200, item: 'heartContainer', count: 1, text: 'Its core cools into a heart of living crystal.' } } }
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
  'temple-of-dawn': { types: ['skeleton', 'scorpion'], count: 34 },
  // The vast lands. Port Saltmere, the Whalesong Sea and the Coral Atolls stay safe.
  frostfjord: { types: ['iceWolf', 'iceWolf', 'raven'], count: 26 },
  'aurora-tundra': { types: ['iceWolf', 'shardling', 'batEnemy'], count: 24 },
  'sunscorch-savanna': { types: ['hyena', 'hyena', 'scorpion'], count: 26 },
  'redrock-canyons': { types: ['bandit', 'scorpion', 'viper'], count: 28 },
  'mangrove-bayou': { types: ['bogSlime', 'viper', 'batEnemy'], count: 26 },
  'corsair-isles': { types: ['pirate', 'crab', 'crab'], count: 24 },
  'heatherfell-moors': { types: ['raven', 'raven', 'skeleton'], count: 26 },
  'sunken-kingdom': { types: ['drownedKnight', 'crab'], count: 20 },
  'fogbound-isles': { types: ['wraith', 'drownedKnight', 'batEnemy'], count: 22 },
  'emerald-isle': { types: ['viper', 'batEnemy', 'bogSlime'], count: 26 },
  'crystal-isle': { types: ['shardling', 'shardling', 'batEnemy'], count: 24 }
}

/** Each boss and the region it haunts. */
export const BOSS_LAIRS: Readonly<Record<string, string>> = {
  slimeKing: 'elderwood',
  boneKing: 'temple-of-dawn',
  wraithQueen: 'nightfall-reach',
  // region@landmark: the boss keeps to its lair, falling back to the region.
  frostTroll: 'frostfjord@trollCave',
  iceWyrm: 'aurora-tundra@giantsThrone',
  duneLion: 'sunscorch-savanna@lionRock',
  banditKing: 'redrock-canyons@banditHideout',
  snapjaw: 'mangrove-bayou@snapjawPool',
  captainBones: 'corsair-isles@skullRock',
  ravenKnight: 'heatherfell-moors@ravenKeep',
  drownedKing: 'sunken-kingdom@drownedThrone',
  phantomCaptain: 'fogbound-isles@phantomPier',
  jadeGuardian: 'emerald-isle@jadePyramid',
  crystalColossus: 'crystal-isle@prismCitadel'
}

/** The bosses of the vast lands, for the trophy that wants them all. */
export const VAST_BOSSES: readonly string[] = [
  'frostTroll', 'iceWyrm', 'duneLion', 'banditKing', 'snapjaw', 'captainBones',
  'ravenKnight', 'drownedKing', 'phantomCaptain', 'jadeGuardian', 'crystalColossus'
]

/** Market stalls sell potions. */
export const POTION_PRICE = 15

/** Animals that count as a pet for quests. */
export const PET_TYPES: readonly string[] = ['cat', 'bull', 'horse', 'goat', 'pig', 'penguin', 'bunny', 'unicorn', 'cow', 'sheep', 'chicken']

/** What a quest asks of the player. */
export type QuestGoal =
  | { kind: 'kill'; enemy: string | 'any'; count: number }
  | { kind: 'collect'; item: ItemId; count: number }
  | { kind: 'chests'; count: number }
  | { kind: 'gates'; count: number }
  /** Use any of these interactions this many times. */
  | { kind: 'interact'; types: readonly string[]; count: number; what: string }
  /** Discover this many places in total. */
  | { kind: 'discover'; count: number }
  /** Raise a life stat this much (or reach it, when absolute). */
  | { kind: 'stat'; stat: QuestStat; count: number; what: string; absolute?: boolean }

export type QuestStat = 'harvested' | 'cooked' | 'homeCooked' | 'travels' | 'watered' | 'catFed' | 'gifts' | 'pumpkins' | 'fishCaught' | 'bondLevel'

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
  },
  {
    id: 'slime-king',
    title: 'King of the Slimes',
    giver: 'elderNpc',
    giverName: 'Elder Bram',
    offer: 'Those slimes answer to something bigger. A King of Slimes squats deep in the Elderwood. Topple it, and Hearthwick will sleep easy.',
    nudge: 'The King of Slimes lurks in the Elderwood, south-west across the strait. It splits when struck!',
    done: 'You beat the King! Take this, hero; you have earned it.',
    goal: { kind: 'kill', enemy: 'slimeKing', count: 1 },
    reward: { item: 'heartContainer', count: 1, coins: 60 },
    after: ['slime-trouble', 'treasure-hunter']
  },
  {
    id: 'market-day',
    title: 'Market Day',
    giver: 'merchantNpc',
    giverName: 'Merchant Pell',
    offer: 'Business is slow! Go and make friends with the animals: pet five of them and folk will follow you back to my stall.',
    nudge: 'Pet any animals: cows, goats, horses, bunnies, penguins, even Willow.',
    done: 'Look at that crowd! Here, some coin and potions from the stock.',
    goal: { kind: 'interact', types: PET_TYPES, count: 5, what: 'animals petted' },
    reward: { item: 'potion', count: 3, coins: 30 }
  },
  {
    id: 'bunny-hunt',
    title: 'Bunny Hunt',
    giver: 'villagerChild',
    giverName: 'Little Wren',
    offer: 'The bunnies in the Blossom Grove are SO soft. Pet three of them for me? Pleeease?',
    nudge: 'Bunnies hop around the Blossom Grove, south of the castle.',
    done: 'Yay! You can have my lucky potion!',
    goal: { kind: 'interact', types: ['bunny'], count: 3, what: 'bunnies petted' },
    reward: { item: 'potion', count: 2, coins: 10 }
  },
  {
    id: 'mine-bats',
    title: 'Bats in the Belfry',
    giver: 'minerNpc',
    giverName: 'Miner Hobb',
    offer: 'Bats keep swooping at my lamp. Swat ten of them anywhere you find them and I will share my finds.',
    nudge: 'Bats flap over the woods, the peaks and the mines.',
    done: 'Quiet at last! Here, a heart container I dug up.',
    goal: { kind: 'kill', enemy: 'batEnemy', count: 10 },
    reward: { item: 'heartContainer', count: 1, coins: 30 },
    after: ['slime-trouble']
  },
  {
    id: 'fire-cull',
    title: 'Embers Underfoot',
    giver: 'smithNpc',
    giverName: 'Smith Garrick',
    offer: 'Fire slimes from the volcanoes are scorching my ore carts. Put out eight of them and I will make it worth your while.',
    nudge: 'Fire slimes bubble across the Cinder Crown and the Ember Reaches.',
    done: 'Good work. My forge thanks you; take this purse.',
    goal: { kind: 'kill', enemy: 'fireSlime', count: 8 },
    reward: { coins: 60, item: 'potion', count: 2 },
    after: ['slime-trouble']
  },
  {
    id: 'sting-of-sand',
    title: 'Sting of the Sand',
    giver: 'villagerMan',
    giverName: 'Trader Oswin',
    offer: 'Scorpions ambush my caravans in the Golden Dunes. Clear out eight and I will pay in gold.',
    nudge: 'Scorpions scuttle through the Golden Dunes and the Temple of Dawn.',
    done: 'The road is clear! Your gold, as promised.',
    goal: { kind: 'kill', enemy: 'scorpion', count: 8 },
    reward: { coins: 50 },
    after: ['slime-trouble']
  },
  {
    id: 'wanderer',
    title: 'The Wanderer',
    giver: 'knight',
    giverName: 'Sir Aldric',
    offer: 'A knight must know the land. Find twenty places across the world, and the order will reward you.',
    nudge: 'Wander anywhere: every landmark you stand beside counts.',
    done: 'Twenty places! You have the heart of a knight. Here is one more.',
    goal: { kind: 'discover', count: 20 },
    reward: { item: 'heartContainer', count: 1 }
  },
  {
    id: 'cartographer',
    title: 'The Cartographer',
    giver: 'captain',
    giverName: 'Captain Mara',
    offer: 'I am drawing the great map of the realm. Discover fifty places and I will pay handsomely for your notes.',
    nudge: 'Explore every region; the map (M) shows what you have found.',
    done: 'Fifty! This map will be famous. Take your fee.',
    goal: { kind: 'discover', count: 50 },
    reward: { coins: 120, item: 'potion', count: 3 },
    after: ['wanderer']
  },
  {
    id: 'bone-king',
    title: 'The Bone King',
    giver: 'captain',
    giverName: 'Captain Mara',
    offer: 'Pilgrims speak of a Bone King in the Temple of Dawn, hurling volleys of bones. Bring him down.',
    nudge: 'The Bone King rules the Temple of Dawn. Swing to knock his bones aside.',
    done: 'The Bone King is dust! The realm owes you.',
    goal: { kind: 'kill', enemy: 'boneKing', count: 1 },
    reward: { item: 'heartContainer', count: 1, coins: 100 },
    after: ['bone-patrol']
  },
  {
    id: 'wraith-queen',
    title: 'Queen of the Night',
    giver: 'nightHunter',
    giverName: 'Corvin the Hunter',
    offer: 'The wraiths have a queen. She drifts through Nightfall Reach, flinging cursed orbs. End her, and the night is ours.',
    nudge: 'The Wraith Queen haunts Nightfall Reach. Your silver blade will help.',
    done: 'The Queen has fallen. You are a legend, hunter.',
    goal: { kind: 'kill', enemy: 'wraithQueen', count: 1 },
    reward: { item: 'heartContainer', count: 1, coins: 150 },
    after: ['hunters-oath']
  },
  {
    id: 'ice-fishing',
    title: 'Fisher\'s Luck',
    giver: 'snowVillager',
    giverName: 'Old Inga',
    offer: 'Nothing beats fresh fish in the frost. Tug the line at an ice-fishing hut three times for me.',
    nudge: 'Ice-fishing huts sit on the frozen lake in the Frozen Crags.',
    done: 'What a catch! Take these for your journey.',
    goal: { kind: 'interact', types: ['iceFishingHut'], count: 3, what: 'lines tugged' },
    reward: { item: 'potion', count: 3, coins: 20 },
    after: ['lost-relics']
  },
  {
    id: 'unicorn',
    title: 'The Shy Unicorn',
    giver: 'villagerWoman',
    giverName: 'Weaver Liesl',
    offer: 'They say a unicorn grazes in the meadow. If it lets you pet it, you are pure of heart. Will you try?',
    nudge: 'Unicorns graze in the High Vale meadow and the Elderwood.',
    done: 'It let you! Oh, you must take this, for luck.',
    goal: { kind: 'interact', types: ['unicorn'], count: 1, what: 'unicorns petted' },
    reward: { coins: 40, item: 'potion', count: 1 }
  },
  {
    id: 'willow-trust',
    title: 'A Cat\'s Trust',
    giver: 'villagerChild',
    giverName: 'Little Wren',
    offer: 'Is that your cat? She looks lonely! Cats need pets and fish, you know. Make her your friend! Press C to give her attention.',
    nudge: 'Pet Willow (C) and share a fish with her when she asks. Her bond shows on the Willow card.',
    done: 'She\'s purring at you! You two are proper friends now. Here, for her treats.',
    goal: { kind: 'stat', stat: 'bondLevel', count: 2, what: 'bond level', absolute: true },
    reward: { item: 'fish', count: 3, coins: 30 }
  },
  {
    id: 'secret-paths',
    title: 'Paths Only Cats Know',
    giver: 'villagerChild',
    giverName: 'Little Wren',
    offer: 'Grandma says cats know secret paths between places. Open your map (M), pick a place you have found, and let Willow lead you there. Three trips!',
    nudge: 'Open the world map (M) and tap a gold pin or Home. Willow needs to be in a good mood.',
    done: 'You really did it! Secret cat paths! This compass belonged to my grandpa.',
    goal: { kind: 'stat', stat: 'travels', count: 3, what: 'secret paths taken' },
    reward: { coins: 60, item: 'potion', count: 2 },
    after: ['willow-trust']
  },
  {
    id: 'green-thumb',
    title: 'The Green Thumb',
    giver: 'farmerNpc',
    giverName: 'Farmer Tilly',
    offer: 'Your homestead soil is the best for miles. Water your crops (E on a growing plant) and they grow faster. Bring in a good harvest for me!',
    nudge: 'Plant seeds on the soil at your homestead, water them, and harvest 8 crops.',
    done: 'That\'s farming! Here, try pumpkins next. They grow slow, but they\'re worth it.',
    goal: { kind: 'stat', stat: 'harvested', count: 8, what: 'crops harvested' },
    reward: { item: 'pumpkinSeeds', count: 4, coins: 25 }
  },
  {
    id: 'pumpkin-season',
    title: 'Pumpkin Season',
    giver: 'farmerNpc',
    giverName: 'Farmer Tilly',
    offer: 'Grow me three fat pumpkins! Press Tab at the soil to choose pumpkin seeds. The green stall sells more.',
    nudge: 'Sow pumpkin seeds (Tab switches seeds), water them, and harvest 3 pumpkins.',
    done: 'Now THOSE are pumpkins. Bake one into a pie at your home kitchen!',
    goal: { kind: 'stat', stat: 'pumpkins', count: 3, what: 'pumpkins grown' },
    reward: { coins: 80, item: 'pumpkinPie', count: 1 },
    after: ['green-thumb']
  },
  {
    id: 'home-cooking',
    title: 'Home Cooking',
    giver: 'elderNpc',
    giverName: 'Elder Bram',
    offer: 'A home is not a home until something is bubbling in the pot. Cook three meals in your own kitchen beside the farmhouse. It makes double!',
    nudge: 'Your home kitchen is beside your farmhouse (the house on your map). Cook 3 dishes there.',
    done: 'I can smell it from here! Well done. Take this for the pantry.',
    goal: { kind: 'stat', stat: 'homeCooked', count: 3, what: 'home meals cooked' },
    reward: { coins: 50, item: 'carrot', count: 4 }
  },
  {
    id: 'gift-from-willow',
    title: 'Little Presents',
    giver: 'villagerMan',
    giverName: 'Trader Oswin',
    offer: 'A happy cat brings presents. Old wives\' tale? Keep that cat of yours happy and see what she brings you. Two gifts!',
    nudge: 'Reach a Trusting bond with Willow and keep her happy. She will bring gifts on her own.',
    done: 'Ha! A cat that brings gifts. You\'re a lucky one. Here\'s a gift from me too.',
    goal: { kind: 'stat', stat: 'gifts', count: 2, what: 'gifts from Willow' },
    reward: { item: 'goldenFish', count: 1, coins: 40 },
    after: ['willow-trust']
  },
  {
    id: 'starlight-petals',
    title: 'Petals by Starlight',
    giver: 'astronomerNpc',
    giverName: 'Stargazer Vela',
    offer: 'Moon petals only grow where starlight pools in the grass. Bring me six from the highlands and I will show you how to read the sky. Try my telescope after dark, too!',
    nudge: 'Moon petals glow in the Starfall Highlands, and in the fae rings of the south.',
    done: 'Six! Look how they shine. Take these, and come stargazing any night you like.',
    goal: { kind: 'collect', item: 'moonPetal', count: 6 },
    reward: { coins: 60, item: 'potion', count: 2 }
  },
  {
    id: 'tea-and-apples',
    title: 'Apples for the Teahouse',
    giver: 'teaMasterNpc',
    giverName: 'Tea Master Hana',
    offer: 'Apple blossom tea needs real apples. The orchards far to the west grow the sweetest. Shake a tree or two and bring me five?',
    nudge: 'Shake the apple trees in the Applewood Orchards, west of the cliffs.',
    done: 'Oh, they smell of sunshine. Sit, drink. And take this: sushi from the coast, fit for a journey.',
    goal: { kind: 'collect', item: 'apple', count: 5 },
    reward: { coins: 40, item: 'goldenSushi', count: 1 }
  },
  {
    id: 'shell-collector',
    title: 'Treasures of the Tide',
    giver: 'beachcomberNpc',
    giverName: 'Beachcomber Finn',
    offer: 'I am building the finest shell collection in the world. Eight more and it is complete! They wash up on all three isles.',
    nudge: 'Seashells lie on the sandy beaches of the Seashell Isles.',
    done: 'Ahh, a perfect pink one! My collection is complete. Here, the sea gave me these.',
    goal: { kind: 'collect', item: 'seashell', count: 8 },
    reward: { coins: 80, item: 'potion', count: 2 }
  },
  {
    id: 'lantern-ferry',
    title: 'Supper for the Ferryman',
    giver: 'ferrymanNpc',
    giverName: 'Ferryman Odo',
    offer: 'Fish bite best when the lanterns go up at dusk. Catch five fish anywhere, and I will teach you an old ferryman trick.',
    nudge: 'Face any water and press E to cast. Strike when the float dips.',
    done: 'Five! Now, the trick: grill them, and share one with your cat. Here, take these for the road.',
    goal: { kind: 'stat', stat: 'fishCaught', count: 5, what: 'fish caught' },
    reward: { coins: 40, item: 'cookedFish', count: 3 }
  },
  {
    id: 'woolly-wanderers',
    title: 'Counting Sheep',
    giver: 'shepherdNpc',
    giverName: 'Shepherd Moss',
    offer: 'My flock gets lonely up here. Give six of them a pat, would you? They like a scratch behind the ears.',
    nudge: 'The sheep graze inside the drystone walls of the Cloudwool Downs.',
    done: 'Listen to them baa! Happy as clouds. Have some seeds from my garden.',
    goal: { kind: 'interact', types: ['sheep'], count: 6, what: 'sheep petted' },
    reward: { coins: 30, item: 'pumpkinSeeds', count: 3 }
  },
  {
    id: 'sky-high',
    title: 'Above the Clouds',
    giver: 'shepherdNpc',
    giverName: 'Shepherd Moss',
    offer: 'You have never seen the world until you have seen it from a balloon. The Balloon Field is east along the downs. Go on, take a ride!',
    nudge: 'Ride one of the balloons at the Balloon Field, east of the lodge.',
    done: 'Did you see it all? The isles, the lake, the old castle? That view stays with you.',
    goal: { kind: 'interact', types: ['hotAirBalloon'], count: 1, what: 'balloon rides' },
    reward: { coins: 50 },
    after: ['woolly-wanderers']
  },
  {
    id: 'lavender-rows',
    title: 'A Walk Through the Rows',
    giver: 'perfumerNpc',
    giverName: 'Perfumer Violette',
    offer: 'The bees and I cannot agree which row smells sweetest. Brush eight lavender bushes for me and tell me what you think.',
    nudge: 'Lavender grows in long purple rows all over Lavendale.',
    done: 'You smell like a summer afternoon! Take a bottle of my best. It mends more than moods.',
    goal: { kind: 'interact', types: ['lavender'], count: 8, what: 'lavender brushed' },
    reward: { coins: 35, item: 'potion', count: 1 }
  },
  {
    id: 'glowcap-supper',
    title: 'Supper Under the Toadstools',
    giver: 'mycologistNpc',
    giverName: 'Forager Pip Tuck',
    offer: 'The toadstool folk are throwing a supper and I promised glowcaps. Five, please. Pick the plain ones, never the glowing kind!',
    nudge: 'Glowcaps hide among the giant mushrooms of Glowcap Hollow.',
    done: 'Perfect, and not one of them is glowing. The toadstool folk will be thrilled. This is from their purse.',
    goal: { kind: 'collect', item: 'glowcap', count: 5 },
    reward: { coins: 45 }
  },
  // ---- The vast lands, east and south ----
  {
    id: 'yak-herding',
    title: 'The Shaggy Herd',
    giver: 'jarlNpc',
    giverName: 'Jarl Halvard',
    offer: 'My yaks wander the fjord like they own it. Truth is, they do. Go and give four of them a good scratch, so they remember whose hall feeds them.',
    nudge: 'The yaks graze the snowy pastures of Frostfjord.',
    done: 'Ha! They grunt your name now. Here, apples from the last ship south. A yak will follow anyone who brings it an apple.',
    goal: { kind: 'interact', types: ['yak'], count: 4, what: 'yaks scratched' },
    reward: { coins: 40, item: 'apple', count: 3 }
  },
  {
    id: 'longhouse-feast',
    title: 'A Feast in the Hall',
    giver: 'jarlNpc',
    giverName: 'Jarl Halvard',
    offer: 'Tonight the hall roasts a whole fish and sings until the ice cracks. Knock on four longhouse doors and tell everyone they are welcome.',
    nudge: 'The longhouses stand along the fjords of Frostfjord.',
    done: 'Every bench will be full! Drink this before the singing. Trust me, you will need it.',
    goal: { kind: 'interact', types: ['longhouse'], count: 4, what: 'longhouses invited' },
    reward: { coins: 50, item: 'potion', count: 1 },
    after: ['yak-herding']
  },
  {
    id: 'caravan-count',
    title: 'Counting the Caravan',
    giver: 'nomadNpc',
    giverName: 'Zahir the Wanderer',
    offer: 'Before we cross the long grass, I count my camels. Three have strayed toward the acacias again. Say hello to three camels so I know they are well.',
    nudge: 'Camels drift across the Sunscorch Savanna and the Redrock Canyons.',
    done: 'All accounted for, and in good humour too. Take these seeds. A camel will walk to the end of the world for a pumpkin.',
    goal: { kind: 'interact', types: ['camel'], count: 3, what: 'camels greeted' },
    reward: { coins: 40, item: 'pumpkinSeeds', count: 3 }
  },
  {
    id: 'redrock-echoes',
    title: 'Echoes of Redrock',
    giver: 'prospectorNpc',
    giverName: 'Old Clem',
    offer: 'Every mesa out here answers back different. That is how I find the gold seams: by the echo. Holler at three mesas for me and listen good.',
    nudge: 'The red mesas rise all over the Redrock Canyons.',
    done: 'Deep and hollow, you say? That is the sound of gold, friend. Here is your cut.',
    goal: { kind: 'interact', types: ['mesa'], count: 3, what: 'mesas hollered at' },
    reward: { coins: 55 }
  },
  {
    id: 'harbour-log',
    title: 'The Harbour Log',
    giver: 'harbormasterNpc',
    giverName: 'Harbourmaster Odessa',
    offer: 'Every vessel in Saltmere must be logged, and my knees are not what they were. Hail five ships for me, big or small, and I will write them down.',
    nudge: 'Galleons and sailboats are moored along the quays of Port Saltmere and out on the open sea.',
    done: 'Five ships, five names, one tidy log. You have a sailor\'s eye. Take your wages.',
    goal: { kind: 'interact', types: ['galleon', 'pirateShip', 'sailboat'], count: 5, what: 'ships hailed' },
    reward: { coins: 50 }
  },
  {
    id: 'whale-song',
    title: 'The Whalesong',
    giver: 'harbormasterNpc',
    giverName: 'Harbourmaster Odessa',
    offer: 'Sailors say the whales sing the weather before it comes. Watch three of them surface out in the Whalesong Sea and tell me what they sang.',
    nudge: 'Whales surface around Whale Rock in the Whalesong Sea.',
    done: 'Long and low? Then fair winds for a week. The whole harbour owes you. This is from the captains.',
    goal: { kind: 'interact', types: ['whale'], count: 3, what: 'whales watched' },
    reward: { coins: 60, item: 'potion', count: 1 },
    after: ['harbour-log']
  },
  {
    id: 'x-marks-the-spot',
    title: 'X Marks the Spot',
    giver: 'pirateCaptainNpc',
    giverName: 'Captain Redwake',
    offer: 'My old crew buried our loot all over these isles and then forgot where, the fools. Dig up five of the X marks and you may keep what you find. I only want the story.',
    nudge: 'Look for X marks scratched in the sand of the Corsair Isles and other beaches.',
    done: 'Five! You have the luck of a cat with nine lives. Here, a little extra from the captain\'s chest.',
    goal: { kind: 'interact', types: ['digSpot'], count: 5, what: 'treasures dug up' },
    reward: { coins: 60, item: 'potion', count: 1 }
  },
  {
    id: 'broadside',
    title: 'A Proper Broadside',
    giver: 'pirateCaptainNpc',
    giverName: 'Captain Redwake',
    offer: 'The fort\'s cannons have not spoken since the old days. Fire three of them so every gull on the sea knows the Blackflag is back!',
    nudge: 'Cannons line the walls of the Blackflag Fort and the quays of Port Saltmere.',
    done: 'BOOM! Ah, that takes me back. You would make a fine first mate.',
    goal: { kind: 'interact', types: ['cannon'], count: 3, what: 'cannons fired' },
    reward: { coins: 45 },
    after: ['x-marks-the-spot']
  },
  {
    id: 'bayou-lights',
    title: 'Lights on the Bayou',
    giver: 'herbalistNpc',
    giverName: 'Herbalist Odile',
    offer: 'The wisps know where the best roots grow, but they only show you if you follow. Follow three of them for me, cher, and I will brew you something good.',
    nudge: 'Wisps drift over the creeks of Mangrove Bayou after dark, and over other misty places too.',
    done: 'They led you true! Here, two bottles of my best. One for you, one for whoever you love.',
    goal: { kind: 'interact', types: ['willOWisp'], count: 3, what: 'wisps followed' },
    reward: { item: 'potion', count: 2 }
  },
  {
    id: 'turtle-tally',
    title: 'Turtle Tally',
    giver: 'pearlDiverNpc',
    giverName: 'Kai the Pearl Diver',
    offer: 'The turtles come up on the beaches to rest, and I like to know they are all right. Say hello to five of them? Gently. They are very old.',
    nudge: 'Sea turtles rest on the sandy beaches of the Coral Atolls and the Turquoise Lagoon.',
    done: 'Five sleepy turtles, all well. Thank you! Bring one three fish and it might carry you across the water.',
    goal: { kind: 'interact', types: ['seaTurtle'], count: 5, what: 'turtles visited' },
    reward: { coins: 40 }
  },
  {
    id: 'coral-gardens',
    title: 'The Coral Gardens',
    giver: 'pearlDiverNpc',
    giverName: 'Kai the Pearl Diver',
    offer: 'The glowing coral is where the pearls hide. Wade out to six patches and look closely. You might not find pearls, but you will find something.',
    nudge: 'Glowing coral grows in the shallows of the Coral Atolls and the Sunken Kingdom.',
    done: 'You have the sea in your eyes now. That is worth more than pearls, but here are some coins anyway.',
    goal: { kind: 'interact', types: ['glowCoral'], count: 6, what: 'coral gardens visited' },
    reward: { coins: 35, item: 'potion', count: 1 },
    after: ['turtle-tally']
  },
  {
    id: 'singing-crystals',
    title: 'The Singing Crystals',
    giver: 'crystalSageNpc',
    giverName: 'Sage Orrin',
    offer: 'Each crystal on this isle hums a single note. Together they make a song I have spent forty years trying to hear. Listen to six of them for me.',
    nudge: 'Crystal clusters glitter all over the Crystal Isle.',
    done: 'Six notes... yes, I hear the beginning of it now. Thank you, young one.',
    goal: { kind: 'interact', types: ['crystalCluster'], count: 6, what: 'crystals heard' },
    reward: { coins: 50 }
  },
  {
    id: 'rune-ring',
    title: 'The Rune Ring',
    giver: 'crystalSageNpc',
    giverName: 'Sage Orrin',
    offer: 'The rest of the song is written on the old rune stones. Read four of them and I may finally hear the whole thing before I am too old to dance to it.',
    nudge: 'Rune stones stand on the Crystal Isle and on the Heatherfell Moors.',
    done: 'There it is, the whole song! Now I can rest. Take this, and some of my old savings.',
    goal: { kind: 'interact', types: ['runeStone'], count: 4, what: 'rune stones read' },
    reward: { coins: 70, item: 'potion', count: 2 },
    after: ['singing-crystals']
  }
]

export const START_HEARTS = 3
export const MAX_HEARTS = 12
/** Damage of each sword in half-hearts of enemy hp. */
export const SWORD_DAMAGE = { wood: 1, silver: 2 } as const
