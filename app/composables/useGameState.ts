/**
 * The adventure's save: hearts, coins, the bag, abilities, quests and what
 * has been found. One shared reactive object, so the world loop and the HUD
 * read and write the same state, persisted to localStorage on change.
 */
import { MAP_REV, migrateSave } from '~/utils/world-shift'
import { reactive, watch } from 'vue'
import {
  ITEMS,
  MAX_HEARTS,
  QUESTS,
  START_HEARTS,
  VAST_BOSSES,
  type AbilityId,
  type MountId,
  type ItemId,
  type QuestDef,
  type QuestStat
} from '~/utils/game-data'
import { bondLevel } from '~/utils/game-willow'
import { BOUNTIES, FOOD, RECIPES, SELL_PRICES, TROPHIES, autoplayScaled, type BuffId, type FoodDef, type Recipe, type TrophyStats } from '~/utils/game-life'

export interface QuestProgress {
  status: 'active' | 'done'
  /** Baseline counter when the quest was accepted (kills, chests, gates). */
  start: number
}

export interface GameState {
  /** Half-hearts of health. */
  health: number
  maxHearts: number
  coins: number
  items: Partial<Record<ItemId, number>>
  abilities: AbilityId[]
  quests: Record<string, QuestProgress>
  /** Keys of opened chests, collected relics/glowcaps, opened barriers. */
  taken: string[]
  gatesUsed: string[]
  kills: Record<string, number>
  totalKills: number
  chestsOpened: number
  /** Tile to respawn at after a fall: the last portal gate used. */
  respawn: { x: number; y: number } | null
  /** Map revision the saved positions belong to (see world-shift.ts). */
  mapRev: number
  /** The quest pinned in the tracker. */
  tracked: string | null
  /** How often each interaction was used, for quests. */
  actions: Record<string, number>
  /** Places discovered, mirrored from the journal. */
  discovered: number
  /** Bosses beaten at least once. */
  bosses: string[]
  /** 0 wood, 1 iron, 2 steel. */
  swordLevel: number
  /** 0 clothes, 1 leather, 2 chainmail: each tier blocks half a heart. */
  armorLevel: number
  /** Planted soil, by tile key, with the wall-clock time it was sown. */
  plots: Record<string, number>
  /** The bounty taken from a board, and its counter baseline. */
  bounty: { index: number; start: number } | null
  life: { fishCaught: number; harvested: number; cooked: number; bounties: number; nightKills: number; rides: number; homeCooked: number; travels: number; watered: number; catFed: number; gifts: number; pumpkins: number; dug: number }
  /** Mounts won beyond the horse (the horse is the 'ride' ability, kept for old saves). */
  mounts: MountId[]
  /** Fish landed, by kind, for the Field Guide. */
  caught: Record<string, number>
  /** Region ids walked into at least once, for the Field Guide. */
  regionsSeen: string[]
  /** Willow: bond points, mood out of 100, and what she is asking for. */
  willow: { bond: number; mood: number; want: 'pet' | 'food' | null; lastBondPetAt: number; lastPurrAt: number }
  /** Plots planted with something other than carrots. */
  plotKind: Record<string, 'pumpkin'>
  /** The growth stage each plot was last watered at. */
  watered: Record<string, number>
  /** Which seed E sows on bare soil. */
  seedChoice: 'carrot' | 'pumpkin'
  trophies: string[]
  /** Out of 100: drains as you play; eat to refill. */
  hunger: number
  /** Out of 100: drains through the day; sleep to refill. */
  energy: number
  /** Active food buffs, as wall-clock end times. */
  buffs: Partial<Record<BuffId, number>>
}

export interface GameDialog {
  speaker: string
  text: string
  /** Shown as a reward line under the text. */
  reward?: string
}

const SAVE_KEY = 'farmland:adventure'

function fresh(): GameState {
  return {
    health: START_HEARTS * 2,
    maxHearts: START_HEARTS,
    coins: 0,
    items: { potion: 2 },
    abilities: [],
    quests: {},
    taken: [],
    gatesUsed: [],
    kills: {},
    totalKills: 0,
    chestsOpened: 0,
    respawn: null,
    mapRev: MAP_REV,
    tracked: null,
    actions: {},
    discovered: 0,
    bosses: [],
    swordLevel: 0,
    armorLevel: 0,
    plots: {},
    bounty: null,
    life: { fishCaught: 0, harvested: 0, cooked: 0, bounties: 0, nightKills: 0, rides: 0, homeCooked: 0, travels: 0, watered: 0, catFed: 0, gifts: 0, pumpkins: 0, dug: 0 },
    mounts: [],
    caught: {},
    regionsSeen: [],
    willow: { bond: 0, mood: 70, want: null, lastBondPetAt: 0, lastPurrAt: 0 },
    plotKind: {},
    watered: {},
    seedChoice: 'carrot',
    trophies: [],
    hunger: 80,
    energy: 100,
    buffs: {}
  }
}

function load(): GameState {
  if (typeof window === 'undefined') return fresh()
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    if (!raw) return fresh()
    const saved = migrateSave(JSON.parse(raw) as Partial<GameState>)
    return { ...fresh(), ...saved, life: { ...fresh().life, ...(saved.life ?? {}) }, willow: { ...fresh().willow, ...(saved.willow ?? {}) } }
  } catch {
    return fresh()
  }
}

const state = reactive<GameState>(load())
const ui = reactive({
  dialog: null as GameDialog | null,
  panel: null as 'bag' | 'journal' | 'trophies' | 'cook' | 'willow' | 'guide' | null,
  /** A big banner for moments: quest done, ability learned, you fell. */
  banner: null as { title: string; sub: string; at: number } | null,
  /** Bumped on every hit so the HUD hearts can shake. */
  hurtAt: 0,
  /** What E does with nothing in reach: plant, harvest, fish. */
  hint: null as string | null,
  /** The recipe sizzling over the fire right now. */
  cooking: null as string | null,
  /** Where the cooking menu was opened: a campfire, or your home kitchen. */
  cookAt: 'camp' as 'camp' | 'home',
  /** A place picked on the world map for Willow's secret path. */
  travel: null as { id: string; name: string; x: number; y: number; home?: boolean } | null,
  /** H hides every HUD piece for a clean view. */
  hudHidden: false,
  /** True while the autopilot is driving: rewards come in at AUTOPLAY_REWARD. */
  autoplay: false
})

let saveTimer: ReturnType<typeof setTimeout> | null = null
if (typeof window !== 'undefined') {
  watch(state, () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => window.localStorage.setItem(SAVE_KEY, JSON.stringify(state)), 400)
  }, { deep: true })
}

function count(item: ItemId): number {
  return state.items[item] ?? 0
}

function addItem(item: ItemId, n = 1): void {
  if (item === 'coin') {
    state.coins += autoplayScaled(n, ui.autoplay)
    return
  }
  if (item === 'heartContainer') {
    state.maxHearts = Math.min(MAX_HEARTS, state.maxHearts + n)
    state.health = state.maxHearts * 2
  }
  state.items[item] = count(item) + n
}

function hasAbility(ability: AbilityId): boolean {
  return state.abilities.includes(ability)
}

function banner(title: string, sub: string): void {
  ui.banner = { title, sub, at: Date.now() }
}

/** How far a quest has got, as [current, needed]. */
function questProgress(quest: QuestDef): [number, number] {
  const p = state.quests[quest.id]
  const goal = quest.goal
  const need = goal.count
  if (!p) return [0, need]
  if (p.status === 'done') return [need, need]
  let have = 0
  if (goal.kind === 'kill') have = (goal.enemy === 'any' ? state.totalKills : state.kills[goal.enemy] ?? 0) - p.start
  else if (goal.kind === 'collect') have = count(goal.item)
  else if (goal.kind === 'chests') have = state.chestsOpened - p.start
  else if (goal.kind === 'interact') have = actionCount(goal.types) - p.start
  else if (goal.kind === 'discover') have = state.discovered
  else if (goal.kind === 'stat') have = statValue(goal.stat) - (goal.absolute ? 0 : p.start)
  else have = state.gatesUsed.length - p.start
  return [Math.max(0, Math.min(need, have)), need]
}

function baseline(quest: QuestDef): number {
  const goal = quest.goal
  if (goal.kind === 'kill') return goal.enemy === 'any' ? state.totalKills : state.kills[goal.enemy] ?? 0
  if (goal.kind === 'chests') return state.chestsOpened
  if (goal.kind === 'gates') return state.gatesUsed.length
  if (goal.kind === 'interact') return actionCount(goal.types)
  if (goal.kind === 'stat' && !goal.absolute) return statValue(goal.stat)
  return 0
}

/** A life stat for quests: farm, kitchen, travel and Willow counters, or her bond level. */
function statValue(stat: QuestStat): number {
  if (stat === 'bondLevel') return bondLevel(state.willow.bond)
  return state.life[stat] ?? 0
}

function actionCount(types: readonly string[]): number {
  let n = 0
  for (const t of types) n += state.actions[t] ?? 0
  return n
}

function noteAction(type: string): void {
  state.actions[type] = (state.actions[type] ?? 0) + 1
}

function available(quest: QuestDef): boolean {
  if (state.quests[quest.id]) return false
  return (quest.after ?? []).every((id) => state.quests[id]?.status === 'done')
}

function rewardText(quest: QuestDef): string {
  const parts: string[] = []
  const r = quest.reward
  if (r.item) parts.push(`${r.count && r.count > 1 ? `${r.count}x ` : ''}${ITEMS[r.item].name}`)
  if (r.coins) parts.push(`${r.coins} coins`)
  return parts.join(' + ')
}

/**
 * Talking to a character: offer, nudge or complete their quest. Returns
 * true when this character had quest business, so the world can skip its
 * ordinary chatter.
 */
function talkTo(type: string): boolean {
  const mine = QUESTS.filter((q) => q.giver === type)
  if (mine.length === 0) return false
  // Finish a ready quest first, then nudge an active one, then offer a new one.
  for (const quest of mine) {
    const p = state.quests[quest.id]
    if (p?.status !== 'active') continue
    const [have, need] = questProgress(quest)
    if (have < need) {
      ui.dialog = { speaker: quest.giverName, text: `${quest.nudge} (${have}/${need})` }
      return true
    }
    if (quest.goal.kind === 'collect') state.items[quest.goal.item] = count(quest.goal.item) - need
    p.status = 'done'
    const r = quest.reward
    if (r.item) addItem(r.item, r.count ?? 1)
    if (r.coins) state.coins += autoplayScaled(r.coins, ui.autoplay)
    if (r.ability && !hasAbility(r.ability)) state.abilities.push(r.ability)
    if (state.tracked === quest.id) state.tracked = nextTracked()
    ui.dialog = { speaker: quest.giverName, text: quest.done, reward: rewardText(quest) }
    banner('Quest complete!', quest.title)
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pw:sfx', { detail: r.ability ? 'ability' : 'quest' }))
    return true
  }
  const offer = mine.find(available)
  if (offer) {
    state.quests[offer.id] = { status: 'active', start: baseline(offer) }
    state.tracked = offer.id
    ui.dialog = { speaker: offer.giverName, text: offer.offer, reward: `Reward: ${rewardText(offer)}` }
    banner('New quest', offer.title)
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pw:sfx', { detail: 'coin' }))
    return true
  }
  const done = mine.every((q) => state.quests[q.id]?.status === 'done')
  // Shopkeepers get on with business once their quests are settled.
  if (type === 'smithNpc' || type === 'merchantNpc') return false
  if (done) {
    ui.dialog = { speaker: mine[0]!.giverName, text: 'Thank you again, friend. The world is a little safer with you in it.' }
    return true
  }
  return false
}

/** The marker over a quest giver: ? when a quest is ready to hand in, ! when one is on offer. */
function giverMark(type: string): '!' | '?' | null {
  let mark: '!' | '?' | null = null
  for (const quest of QUESTS) {
    if (quest.giver !== type) continue
    const p = state.quests[quest.id]
    if (p?.status === 'active') {
      const [have, need] = questProgress(quest)
      if (have >= need) return '?'
    } else if (!p && available(quest)) mark = '!'
  }
  return mark
}

/** Every character type that gives quests. */
const GIVERS: ReadonlySet<string> = new Set(QUESTS.map((q) => q.giver))

function nextTracked(): string | null {
  return QUESTS.find((q) => state.quests[q.id]?.status === 'active')?.id ?? null
}

/** Take damage in half-hearts, less armour. Returns true when the player falls. */
function hurt(halfHearts: number): boolean {
  state.health = Math.max(0, state.health - Math.max(1, halfHearts - state.armorLevel))
  ui.hurtAt = Date.now()
  return state.health <= 0
}

function heal(halfHearts: number): void {
  state.health = Math.min(state.maxHearts * 2, state.health + halfHearts)
}

function drinkPotion(): boolean {
  if (count('potion') <= 0 || state.health >= state.maxHearts * 2) return false
  state.items.potion = count('potion') - 1
  heal(6)
  return true
}

/** Eat one of this food: heal, fill up, and maybe a buff. */
function eat(item: ItemId): FoodDef | null {
  const food = FOOD.find((f) => f.item === item)
  if (!food || count(item) <= 0) return null
  state.items[item] = count(item) - 1
  heal(food.heal)
  state.hunger = Math.min(100, state.hunger + food.fill)
  if (food.buff) state.buffs[food.buff.id] = Math.max(state.buffs[food.buff.id] ?? 0, Date.now()) + food.buff.ms
  return food
}

/**
 * Q: eat the smallest food that covers what you are missing (hearts or
 * hunger), else drink a potion if you are hurt. Returns what was used.
 */
function eatOrDrink(): string | null {
  const missingHp = state.maxHearts * 2 - state.health
  const missingFill = 100 - state.hunger
  if (missingHp <= 0 && missingFill < 10) return null
  const foods = FOOD.filter((f) => count(f.item) > 0)
  const pick = foods.find((f) => f.heal >= missingHp && f.fill >= Math.min(missingFill, 30)) ?? foods[foods.length - 1]
  if (pick && eat(pick.item)) return pick.item
  if (missingHp > 0 && drinkPotion()) return 'potion'
  return null
}

function buffActive(id: BuffId): boolean {
  return (state.buffs[id] ?? 0) > Date.now()
}

/** How many of a recipe you could cook right now. */
function cookable(recipe: Recipe): number {
  let n = Infinity
  for (const [item, need] of Object.entries(recipe.needs) as [ItemId, number][]) n = Math.min(n, Math.floor(count(item) / need))
  return n === Infinity ? 0 : n
}

/** Use up one meal's ingredients and make it. */
/** Cook one recipe. At home, the same ingredients make `servings` dishes. */
function cook(recipeId: string, servings = 1): ItemId | null {
  const recipe = RECIPES.find((r) => r.id === recipeId)
  if (!recipe || cookable(recipe) <= 0) return null
  for (const [item, need] of Object.entries(recipe.needs) as [ItemId, number][]) state.items[item] = count(item) - need
  addItem(recipe.makes, servings)
  state.life.cooked += 1
  return recipe.makes
}

/** Sell every fish, carrot and glowcap not needed for a quest. Returns coins earned. */
function sellProduce(): number {
  let earned = 0
  for (const [item, price] of Object.entries(SELL_PRICES) as [ItemId, number][]) {
    let n = count(item)
    // Keep glowcaps the witch still wants.
    if (item === 'glowcap' && state.quests['witch-glowcaps']?.status !== 'done') n = 0
    if (n <= 0) continue
    earned += n * price
    state.items[item] = 0
  }
  state.coins += earned
  return earned
}

function bountyCounter(index: number): number {
  const b = BOUNTIES[index]
  if (!b) return 0
  if (b.kind === 'kill') return state.kills[b.target ?? ''] ?? 0
  if (b.kind === 'fish') return state.life.fishCaught
  if (b.kind === 'harvest') return state.life.harvested
  return state.life.cooked
}

function bountyProgress(): [number, number] | null {
  if (!state.bounty) return null
  const b = BOUNTIES[state.bounty.index]
  if (!b) return null
  return [Math.min(b.count, bountyCounter(state.bounty.index) - state.bounty.start), b.count]
}

/** Visit a bounty board: hand in a finished bounty, or take a new one. */
function visitBoard(): void {
  const progress = bountyProgress()
  if (state.bounty && progress) {
    const b = BOUNTIES[state.bounty.index]!
    if (progress[0] < progress[1]) {
      ui.dialog = { speaker: 'Bounty Board', text: `Your bounty: ${b.text}. (${progress[0]}/${progress[1]})` }
      return
    }
    state.coins += autoplayScaled(b.reward, ui.autoplay)
    state.life.bounties += 1
    if (state.life.bounties % 3 === 0) addItem('potion')
    banner('Bounty complete!', `+${b.reward} coins`)
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pw:sfx', { detail: 'quest' }))
  }
  let index = Math.floor(Math.random() * BOUNTIES.length)
  if (state.bounty && index === state.bounty.index) index = (index + 1) % BOUNTIES.length
  state.bounty = { index, start: bountyCounter(index) }
  const b = BOUNTIES[index]!
  ui.dialog = { speaker: 'Bounty Board', text: `A fresh notice is pinned up: "${b.text}." Come back to any board when it is done.`, reward: `Reward: ${b.reward} coins` }
}

/** Unlock any trophies newly earned; returns their names. */
function checkTrophies(): string[] {
  const s: TrophyStats = {
    totalKills: state.totalKills,
    bosses: state.bosses.length,
    vastBosses: state.bosses.filter((b) => VAST_BOSSES.includes(b)).length,
    chests: state.chestsOpened,
    relics: state.taken.filter((k) => k.startsWith('relic:')).length,
    gates: state.gatesUsed.length,
    discovered: state.discovered,
    coins: state.coins,
    questsDone: Object.values(state.quests).filter((q) => q.status === 'done').length,
    maxHearts: state.maxHearts,
    ...state.life
  }
  const fresh: string[] = []
  for (const t of TROPHIES) {
    if (state.trophies.includes(t.id) || !t.test(s)) continue
    state.trophies.push(t.id)
    fresh.push(t.name)
  }
  return fresh
}

function noteKill(type: string): void {
  state.kills[type] = (state.kills[type] ?? 0) + 1
  state.totalKills += 1
}

function noteGate(key: string, x: number, y: number): void {
  if (!state.gatesUsed.includes(key)) state.gatesUsed.push(key)
  state.respawn = { x, y }
}

function take(key: string): boolean {
  if (state.taken.includes(key)) return false
  state.taken.push(key)
  return true
}

function reset(): void {
  Object.assign(state, fresh())
}

export function useGameState() {
  return {
    state,
    ui,
    count,
    addItem,
    hasAbility,
    banner,
    questProgress,
    talkTo,
    hurt,
    heal,
    drinkPotion,
    noteKill,
    noteGate,
    noteAction,
    giverMark,
    eatOrDrink,
    eat,
    buffActive,
    cookable,
    cook,
    sellProduce,
    bountyProgress,
    visitBoard,
    checkTrophies,
    givers: GIVERS,
    take,
    reset
  }
}

export type GameStateApi = ReturnType<typeof useGameState>
