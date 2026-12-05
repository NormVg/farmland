/**
 * The adventure's save: hearts, coins, the bag, abilities, quests and what
 * has been found. One shared reactive object, so the world loop and the HUD
 * read and write the same state, persisted to localStorage on change.
 */
import { reactive, watch } from 'vue'
import {
  ITEMS,
  MAX_HEARTS,
  QUESTS,
  START_HEARTS,
  type AbilityId,
  type ItemId,
  type QuestDef
} from '~/utils/game-data'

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
  /** The quest pinned in the tracker. */
  tracked: string | null
  /** How often each interaction was used, for quests. */
  actions: Record<string, number>
  /** Places discovered, mirrored from the journal. */
  discovered: number
  /** Bosses beaten at least once. */
  bosses: string[]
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
    tracked: null,
    actions: {},
    discovered: 0,
    bosses: []
  }
}

function load(): GameState {
  if (typeof window === 'undefined') return fresh()
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    if (!raw) return fresh()
    return { ...fresh(), ...(JSON.parse(raw) as Partial<GameState>) }
  } catch {
    return fresh()
  }
}

const state = reactive<GameState>(load())
const ui = reactive({
  dialog: null as GameDialog | null,
  panel: null as 'bag' | 'journal' | null,
  /** A big banner for moments: quest done, ability learned, you fell. */
  banner: null as { title: string; sub: string; at: number } | null,
  /** Bumped on every hit so the HUD hearts can shake. */
  hurtAt: 0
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
    state.coins += n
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
  else have = state.gatesUsed.length - p.start
  return [Math.max(0, Math.min(need, have)), need]
}

function baseline(quest: QuestDef): number {
  const goal = quest.goal
  if (goal.kind === 'kill') return goal.enemy === 'any' ? state.totalKills : state.kills[goal.enemy] ?? 0
  if (goal.kind === 'chests') return state.chestsOpened
  if (goal.kind === 'gates') return state.gatesUsed.length
  if (goal.kind === 'interact') return actionCount(goal.types)
  return 0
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
    if (r.coins) state.coins += r.coins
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

/** Take damage in half-hearts. Returns true when the player falls. */
function hurt(halfHearts: number): boolean {
  state.health = Math.max(0, state.health - halfHearts)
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
    givers: GIVERS,
    take,
    reset
  }
}

export type GameStateApi = ReturnType<typeof useGameState>
