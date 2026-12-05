import { readonly, ref, type Ref } from 'vue'
import {
  INTERACTION_RANGE_TILES,
  footprintDistance,
  interactionFor,
  objectKey,
  type InteractionConsequence,
  type InteractionParticle,
  type InteractionSpec
} from '~/utils/world-interactions'
import type { WorldObject } from '~/utils/world-map'
import { houseIdentity } from '~/utils/house-identity'

/** A nearby object the player can act on, with everything the UI needs. */
export interface InteractionTarget {
  key: string
  type: string
  x: number
  y: number
  width: number
  height: number
  spec: InteractionSpec
  message?: string
  distance: number
  worldX: number
  worldY: number
}

/** The response line shown after an interaction. */
export interface InteractionToast { text: string; at: number }

/** A draw-only target reaction attached to a particle event. */
export interface InteractionWobble {
  key: string
  bornAt: number
  durationMs: number
}

/** One short-lived particle burst left behind by an interaction. */
export interface InteractionEffectEvent {
  x: number
  y: number
  kind: InteractionParticle
  effect: InteractionSpec['effect']
  targetKey: string
  burst: 'normal' | 'large'
  wobble: InteractionWobble | null
  bornAt: number
  durationMs: number
}

/** A visible, short-lived action rather than a text-only interaction. */
export type WorldActionKind = InteractionSpec['effect']

export interface WorldAction {
  kind: WorldActionKind
  consequence: InteractionConsequence
  targetKey: string
  targetType: string
  x: number
  y: number
  bornAt: number
  durationMs: number
  /** How long the player holds the action pose. */
  poseMs: number
}

/** Everything the world component hands to the interaction layer. */
export interface UseWorldInteractionsOptions {
  tileSize: number
  objects: readonly WorldObject[]
  /** Types whose placed objects walk around; their static tile is ignored. */
  movingTypes?: ReadonlySet<string>
  /** Live positions (feet, world px) of the walking objects, keyed like placed ones. */
  movingTargets?: () => readonly { key: string; type: string; x: number; y: number }[]
  onPetCat?: (now: number) => void
  onHarvest?: (key: string, harvested: boolean) => void
  onSit?: (sitting: boolean) => void
  /**
   * A collision-safe shove away from - or, for a lure, toward - a target,
   * applied by the movement loop. `mode` defaults to 'away'.
   */
  /** Objects taken from the world (opened, picked up) can no longer be targeted. */
  isGone?: (key: string) => boolean
  /**
   * The adventure layer gets first refusal on every interaction (quests,
   * chests, relics, barriers). Return true when it handled the moment.
   */
  onBeforeInteract?: (target: { key: string; type: string; x: number; y: number; width: number; height: number; worldX: number; worldY: number }, now: number) => boolean
  /** A portal gate was activated: whisk the player to another gate. */
  onTeleport?: (fromKey: string) => void
  onKnockback?: (
    fromX: number,
    fromY: number,
    tiles: number,
    durationMs: number,
    mode?: 'away' | 'toward'
  ) => void
}

/** The interaction layer's public surface. */
export interface WorldInteractions {
  prompt: Readonly<Ref<InteractionTarget | null>>
  /** Show a message in the toast with no object effect. */
  say: (text: string) => void
  toast: Readonly<Ref<InteractionToast | null>>
  effects: Readonly<Ref<readonly InteractionEffectEvent[]>>
  action: Readonly<Ref<WorldAction | null>>
  sitting: Readonly<Ref<boolean>>
  update: (now: number, playerX: number, playerY: number, catX: number, catY: number) => void
  interact: (now: number) => boolean
  /** Play the arrival scene at a portal gate and say where the player landed. */
  arrive: (gate: { type: string; x: number; y: number; width?: number; height?: number }, text: string, consequence?: InteractionConsequence) => void
  stand: () => void
  dispose: () => void
}

const SPROUT_REGROW_MS = 25_000
const EFFECT_DURATION_MS = 1400
const TOAST_DURATION_MS = 4000
const ACTION_DURATION_MS = 700
/**
 * How long each consequence plays out in the world. The player's own pose
 * stays short (ACTION_DURATION_MS); the world's answer takes its time.
 */
/** How long the portal vortex plays before the jump. */
const PORTAL_WARP_MS = 1150

const CONSEQUENCE_MS: Partial<Record<string, number>> = {
  'window-appear': 6800,
  'throw-player': 1600,
  'cannon-fire': 2600,
  eruption: 3200,
  'den-smoke': 3000,
  'ghost-explorer': 3200,
  'witch-smoke': 2800,
  'phoenix-scorch': 2800,
  'serpent-surge': 2600,
  'letter-fly': 2600,
  portcullis: 3000,
  'mine-cart': 2800,
  'ore-strike': 2000,
  'stamp-thud': 2400,
  'hoist-ride': 3200,
  'crystal-chime': 2600,
  'lamp-lit': 2600,
  'wish-coin': 3000,
  'falls-rainbow': 3600,
  'keep-fanfare': 3600,
  'aurora-burst': 4200,
  'fish-catch': 2600,
  'mammoth-trumpet': 2600,
  'yeti-snowball': 2200,
  'harvest-pop': 2200,
  'water-sprinkle': 2200,
  'hen-egg': 2200,
  'ship-coins': 2200,
  'portal-warp': 1500,
  'portal-arrive': 1400,
  'coffin-open': 3000,
  'bat-burst': 3400,
  'clock-chime': 2800,
  'cauldron-bubble': 3200,
  'ghost-wail': 3200,
  'sun-flare': 3000,
  'crowd-roar': 3600,
  'chariot-dash': 2600,
  'aqueduct-flow': 2800,
  'penguin-slide': 2400,
  'coconut-fall': 2200,
  'sail-turn': 2600,
  'wheel-splash': 2400,
  'sit': 900,
  read: 900,
  'grave-read': 900
}
const DEFAULT_CONSEQUENCE_MS = 1900
const WOBBLE_DURATION_MS = 600
const FALLBACK_RESPONSE = 'You spend a quiet moment there.'
/** Animals beat scenery on a tie, but never beat the cat. */
const ANIMAL_TYPES: ReadonlySet<string> = new Set(['cow', 'bull', 'horse', 'goat', 'pig', 'chicken'])

interface Candidate {
  target: InteractionTarget
  rank: number
}

/** Lower ranks win ties: the guarded structures, then the cat, then animals, then props. */
const ADVENTURE_TYPES: ReadonlySet<string> = new Set(['chest', 'relic', 'glowcap', 'runeBarrier', 'portalGate', 'homeKitchen', 'seashell', 'moonPetal', 'telescope', 'hotAirBalloon', 'hotSpring'])

function targetRank(type: string): number {
  // Standing at the dragon's ledge or the tower's base, the player's intent
  // is clear; Willow loses the tie when the dangerous target is just as close.
  // Adventure targets win ties: a chest beside a wall is what you came for.
  if (ADVENTURE_TYPES.has(type)) return -2
  if (type === 'dragon' || type === 'princessTower') return -1
  if (type === 'cat') return 0
  return ANIMAL_TYPES.has(type) ? 1 : 2
}

/** Keep the closer candidate, breaking equal distances by rank. */
function betterCandidate(current: Candidate | null, next: Candidate): Candidate {
  if (!current || next.target.distance < current.target.distance) return next
  if (next.target.distance === current.target.distance && next.rank < current.rank) return next
  return current
}

/** True when two prompts describe the same spot, so the ref keeps identity. */
function sameTarget(a: InteractionTarget | null, b: InteractionTarget | null): boolean {
  if (!a || !b) return a === b
  return a.key === b.key && a.message === b.message && a.distance === b.distance &&
    a.worldX === b.worldX && a.worldY === b.worldY
}

/**
 * Proximity prompts, one-shot actions, toast feedback, particle events, and
 * sprout regrowth. No timers: the game loop drives `update` and `interact`.
 */
export function useWorldInteractions(options: UseWorldInteractionsOptions): WorldInteractions {
  const prompt = ref<InteractionTarget | null>(null)
  const toast = ref<InteractionToast | null>(null)
  const effects = ref<readonly InteractionEffectEvent[]>([])
  const action = ref<WorldAction | null>(null)
  const sitting = ref(false)
  const cooldowns = new Map<string, number>()
  const harvestedSprouts = new Map<string, number>()

  // Spatial grid: every interactable object listed in each cell its
  // footprint touches, so a frame only checks the few cells near the player.
  const CELL = 8
  const cells = new Map<number, WorldObject[]>()
  for (const object of options.objects) {
    if (options.movingTypes?.has(object.type) || !interactionFor(object.type)) continue
    const width = Math.max(1, Math.floor(object.width ?? 1))
    const height = Math.max(1, Math.floor(object.height ?? 1))
    for (let cy = Math.floor(object.y / CELL); cy <= Math.floor((object.y + height - 1) / CELL); cy++) {
      for (let cx = Math.floor(object.x / CELL); cx <= Math.floor((object.x + width - 1) / CELL); cx++) {
        const id = cy * 4096 + cx
        let list = cells.get(id)
        if (!list) cells.set(id, (list = []))
        list.push(object)
      }
    }
  }
  const seen = new Set<WorldObject>()

  function update(now: number, playerX: number, playerY: number, catX: number, catY: number): void {
    const tileSize = options.tileSize
    const tileX = Math.floor(playerX / tileSize)
    const tileY = Math.floor(playerY / tileSize)

    // Sprouts come back on their own; the renderer hears about it here.
    for (const [key, regrowAt] of harvestedSprouts) {
      if (now >= regrowAt) {
        harvestedSprouts.delete(key)
        options.onHarvest?.(key, false)
      }
    }

    let best = null as Candidate | null
    const consider = (object: WorldObject): void => {
      if (seen.has(object)) return
      seen.add(object)
      const baseSpec = interactionFor(object.type)
      if (!baseSpec) return
      const key = objectKey(object)
      // A home names its owner and says their own line.
      const home = houseIdentity(key)
      const spec = home
        ? { ...baseSpec, label: object.type === 'tent' ? `Rest in ${home.home}` : `Knock at ${home.home}`, response: home.line }
        : baseSpec
      if (harvestedSprouts.has(key)) return
      if (options.isGone?.(key)) return
      const distance = footprintDistance(object, tileX, tileY)
      if (distance > INTERACTION_RANGE_TILES) return
      const width = Math.max(1, Math.floor(object.width ?? 1))
      const height = Math.max(1, Math.floor(object.height ?? 1))
      best = betterCandidate(best, {
        rank: targetRank(object.type),
        target: {
          key, type: object.type, x: object.x, y: object.y, width, height, spec,
          message: object.message, distance,
          worldX: (object.x + width / 2) * tileSize,
          worldY: (object.y + height / 2) * tileSize
        }
      })
    }
    seen.clear()
    const reach = INTERACTION_RANGE_TILES
    for (let cy = Math.floor((tileY - reach) / CELL); cy <= Math.floor((tileY + reach) / CELL); cy++) {
      for (let cx = Math.floor((tileX - reach) / CELL); cx <= Math.floor((tileX + reach) / CELL); cx++) {
        for (const object of cells.get(cy * 4096 + cx) ?? []) consider(object)
      }
    }

    // Walkers answer where they stand now, not where they were placed.
    for (const mover of options.movingTargets?.() ?? []) {
      const spec = interactionFor(mover.type)
      if (!spec) continue
      const moverTileX = Math.floor(mover.x / tileSize)
      const moverTileY = Math.floor(mover.y / tileSize)
      const distance = Math.max(Math.abs(moverTileX - tileX), Math.abs(moverTileY - tileY))
      if (distance > INTERACTION_RANGE_TILES) continue
      const placed = mover.key.split(':')
      best = betterCandidate(best, {
        rank: targetRank(mover.type),
        target: {
          key: mover.key, type: mover.type,
          x: Number(placed[1]), y: Number(placed[2]), width: 1, height: 1,
          spec, distance,
          // Tile-snapped, so the prompt only changes when the walker
          // crosses a tile, not on every frame of its stroll.
          worldX: (moverTileX + 0.5) * tileSize,
          worldY: (moverTileY + 0.5) * tileSize
        }
      })
    }

    const catSpec = interactionFor('cat')
    if (catSpec) {
      const catTileX = Math.floor(catX / tileSize)
      const catTileY = Math.floor(catY / tileSize)
      const distance = Math.max(Math.abs(catTileX - tileX), Math.abs(catTileY - tileY))
      // Willow only takes E when nothing else is in reach (C always reaches her).
      if (distance <= INTERACTION_RANGE_TILES && !best) {
        best = betterCandidate(best, {
          rank: targetRank('cat'),
          target: {
            key: 'cat', type: 'cat', x: catTileX, y: catTileY, width: 1, height: 1,
            spec: catSpec, distance, worldX: catX, worldY: catY
          }
        })
      }
    }

    const nextPrompt = best ? best.target : null
    if (!sameTarget(prompt.value, nextPrompt)) prompt.value = nextPrompt

    const alive = effects.value.filter((event) => now - event.bornAt < event.durationMs)
    if (alive.length !== effects.value.length) effects.value = alive
    if (toast.value && now - toast.value.at >= TOAST_DURATION_MS) toast.value = null
    if (action.value && now - action.value.bornAt >= action.value.durationMs) action.value = null
  }

  function interact(now: number): boolean {
    const target = prompt.value
    if (!target || harvestedSprouts.has(target.key)) return false
    const readyAt = cooldowns.get(target.key) ?? 0
    if (now < readyAt) return false
    if (options.onBeforeInteract?.(target, now)) {
      cooldowns.set(target.key, now + 600)
      return true
    }

    const spec = target.spec
    let text: string
    switch (spec.effect) {
      case 'sit':
        sitting.value = !sitting.value
        options.onSit?.(sitting.value)
        text = sitting.value ? spec.response ?? target.message ?? FALLBACK_RESPONSE : 'You stand up.'
        break
      case 'pet':
        if (target.type === 'cat') options.onPetCat?.(now)
        text = spec.response ?? target.message ?? FALLBACK_RESPONSE
        break
      case 'harvest':
        harvestedSprouts.set(target.key, now + SPROUT_REGROW_MS)
        options.onHarvest?.(target.key, true)
        text = spec.response ?? target.message ?? FALLBACK_RESPONSE
        break
      default:
        text = spec.response ?? target.message ?? FALLBACK_RESPONSE
        break
    }

    toast.value = { text, at: now }
    // Portals play their own scene; no generic sparkle ring over the vortex.
    if (spec.consequence !== 'portal-warp') effects.value = [...effects.value, {
      x: target.worldX,
      y: target.worldY,
      kind: spec.particle ?? 'sparkle',
      effect: spec.effect,
      targetKey: target.key,
      burst: spec.effect === 'pet' ? 'large' : 'normal',
      wobble: spec.effect === 'shake'
        ? { key: target.key, bornAt: now, durationMs: WOBBLE_DURATION_MS }
        : null,
      bornAt: now,
      durationMs: EFFECT_DURATION_MS
    }]
    action.value = {
      kind: spec.effect,
      consequence: spec.consequence,
      targetKey: target.key,
      targetType: target.type,
      x: target.worldX,
      y: target.worldY,
      bornAt: now,
      durationMs: CONSEQUENCE_MS[spec.consequence] ?? DEFAULT_CONSEQUENCE_MS,
      poseMs: ACTION_DURATION_MS
    }

    if (spec.consequence === 'portal-warp' && typeof window !== 'undefined') {
      // The vortex spins up and swallows the player before the jump.
      window.setTimeout(() => options.onTeleport?.(target.key), PORTAL_WARP_MS)
    }

    if (spec.knockback) {
      options.onKnockback?.(
        target.worldX,
        target.worldY,
        spec.knockback.tiles,
        600,
        'toward' in spec.knockback ? 'toward' : 'away'
      )
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pw:interact', {
        detail: { cue: spec.sound, type: target.type, x: target.x, y: target.y }
      }))
    }

    cooldowns.set(target.key, now + spec.cooldownMs)
    return true
  }

  /** A message in the toast, with no object effect. */
  function say(text: string): void {
    toast.value = { text, at: performance.now() }
  }

  function arrive(gate: { type: string; x: number; y: number; width?: number; height?: number }, text: string, consequence: InteractionConsequence = 'portal-arrive'): void {
    const now = performance.now()
    const width = Math.max(1, Math.floor(gate.width ?? 1))
    const height = Math.max(1, Math.floor(gate.height ?? 1))
    action.value = {
      kind: 'watch',
      consequence,
      targetKey: objectKey(gate),
      targetType: gate.type,
      x: (gate.x + width / 2) * options.tileSize,
      y: (gate.y + height / 2) * options.tileSize,
      bornAt: now,
      durationMs: CONSEQUENCE_MS[consequence] ?? DEFAULT_CONSEQUENCE_MS,
      poseMs: ACTION_DURATION_MS
    }
    toast.value = { text, at: now }
    cooldowns.set(objectKey(gate), now + 2500)
  }

  function stand(): void {
    if (!sitting.value) return
    sitting.value = false
    options.onSit?.(false)
  }

  function dispose(): void {
    cooldowns.clear()
    harvestedSprouts.clear()
    effects.value = []
    action.value = null
    toast.value = null
    prompt.value = null
    sitting.value = false
  }

  return {
    say,
    prompt: readonly(prompt),
    toast: readonly(toast),
    effects: readonly(effects),
    action: readonly(action),
    sitting: readonly(sitting),
    update,
    interact,
    arrive,
    stand,
    dispose
  }
}
