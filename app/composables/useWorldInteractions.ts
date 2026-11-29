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
}

/** Everything the world component hands to the interaction layer. */
export interface UseWorldInteractionsOptions {
  tileSize: number
  objects: readonly WorldObject[]
  onPetCat?: (now: number) => void
  onHarvest?: (key: string, harvested: boolean) => void
  onSit?: (sitting: boolean) => void
  /**
   * A collision-safe shove away from - or, for a lure, toward - a target,
   * applied by the movement loop. `mode` defaults to 'away'.
   */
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
  toast: Readonly<Ref<InteractionToast | null>>
  effects: Readonly<Ref<readonly InteractionEffectEvent[]>>
  action: Readonly<Ref<WorldAction | null>>
  sitting: Readonly<Ref<boolean>>
  update: (now: number, playerX: number, playerY: number, catX: number, catY: number) => void
  interact: (now: number) => boolean
  stand: () => void
  dispose: () => void
}

const SPROUT_REGROW_MS = 25_000
const EFFECT_DURATION_MS = 1400
const TOAST_DURATION_MS = 4000
const ACTION_DURATION_MS = 700
const WOBBLE_DURATION_MS = 600
const FALLBACK_RESPONSE = 'You spend a quiet moment there.'
/** Animals beat scenery on a tie, but never beat the cat. */
const ANIMAL_TYPES: ReadonlySet<string> = new Set(['cow', 'bull', 'horse', 'goat', 'pig', 'chicken'])

interface Candidate {
  target: InteractionTarget
  rank: number
}

/** Lower ranks win ties: the guarded structures, then the cat, then animals, then props. */
function targetRank(type: string): number {
  // Standing at the dragon's ledge or the tower's base, the player's intent
  // is clear; Willow loses the tie when the dangerous target is just as close.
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

    let best: Candidate | null = null
    for (const object of options.objects) {
      const spec = interactionFor(object.type)
      if (!spec) continue
      const key = objectKey(object)
      if (harvestedSprouts.has(key)) continue
      const distance = footprintDistance(object, tileX, tileY)
      if (distance > INTERACTION_RANGE_TILES) continue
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

    const catSpec = interactionFor('cat')
    if (catSpec) {
      const catTileX = Math.floor(catX / tileSize)
      const catTileY = Math.floor(catY / tileSize)
      const distance = Math.max(Math.abs(catTileX - tileX), Math.abs(catTileY - tileY))
      if (distance <= INTERACTION_RANGE_TILES) {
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
    effects.value = [...effects.value, {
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
      durationMs: ACTION_DURATION_MS
    }

    if (spec.knockback) {
      options.onKnockback?.(
        target.worldX,
        target.worldY,
        spec.knockback.tiles,
        600,
        spec.knockback.toward === 'target' ? 'toward' : 'away'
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
    prompt: readonly(prompt),
    toast: readonly(toast),
    effects: readonly(effects),
    action: readonly(action),
    sitting: readonly(sitting),
    update,
    interact,
    stand,
    dispose
  }
}
