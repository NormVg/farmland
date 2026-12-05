import interactionData from './world-interactions.json'
import type { WorldObject } from './world-map'

/**
 * What an interaction does to the world. The composable owns the behavior;
 * this union keeps the registry honest and lets the UI pick the right
 * feedback without guessing from the object type.
 */
export type InteractionEffect =
  | 'sit'
  | 'pet'
  | 'harvest'
  | 'read'
  | 'open'
  | 'warm'
  | 'drink'
  | 'watch'
  | 'feed'
  | 'forage'
  | 'shake'
  | 'lean'

/** The little canvas flourish an interaction leaves behind. */
export type InteractionParticle = 'heart' | 'sparkle' | 'leaf' | 'berry'

/**
 * The visible consequence an interaction has on its target. Every spec names
 * one; the renderer switches on it before the per-type reactions so no
 * interaction is ever just a particle.
 */
export type InteractionConsequence =
  | 'window-appear'
  | 'throw-player'
  | 'cannon-fire'
  | 'scatter-grain'
  | 'milk-pail'
  | 'ghost-appear'
  | 'witch-smoke'
  | 'potion-bubble'
  | 'eruption'
  | 'lava-bubble'
  | 'ice-crack'
  | 'bell-ring'
  | 'portcullis'
  | 'banner-snap'
  | 'bucket-raise'
  | 'letter-fly'
  | 'shutter-open'
  | 'sprout-pop'
  | 'scarecrow-straighten'
  | 'bee-swarm'
  | 'sail-turn'
  | 'wheel-splash'
  | 'mine-cart'
  | 'ore-strike'
  | 'stamp-thud'
  | 'hoist-ride'
  | 'crystal-chime'
  | 'lamp-lit'
  | 'wish-coin'
  | 'falls-rainbow'
  | 'keep-fanfare'
  | 'aurora-burst'
  | 'fish-catch'
  | 'mammoth-trumpet'
  | 'yeti-snowball'
  | 'harvest-pop'
  | 'water-sprinkle'
  | 'hen-egg'
  | 'ship-coins'
  | 'portal-warp'
  | 'portal-arrive'
  | 'coffin-open'
  | 'bat-burst'
  | 'clock-chime'
  | 'cauldron-bubble'
  | 'ghost-wail'
  | 'sun-flare'
  | 'crowd-roar'
  | 'chariot-dash'
  | 'aqueduct-flow'
  | 'gem-glint'
  | 'cairn-wobble'
  | 'snow-puff'
  | 'penguin-slide'
  | 'cactus-spine'
  | 'coconut-fall'
  | 'tent-flap'
  | 'ghost-explorer'
  | 'scarab-roll'
  | 'petal-fall'
  | 'tea-steam'
  | 'lantern-glow'
  | 'bunny-hop'
  | 'temple-light'
  | 'statue-eyes'
  | 'vine-bird'
  | 'owl-hoot'
  | 'den-smoke'
  | 'croc-snap'
  | 'bat-flutter'
  | 'fire-vent'
  | 'obsidian-reflect'
  | 'ash-drift'
  | 'snow-glint'
  | 'grave-read'
  | 'mushroom-spore'
  | 'crystal-glow'
  | 'dead-tree-rattle'
  | 'tree-sway'
  | 'animal-squash'
  | 'water-ripple'
  | 'flare'
  | 'lantern-flip'
  | 'building-nudge'
  | 'stone-dust'
  | 'sit'
  | 'read'
  | 'flutter'
  | 'crate-shift'
  // Southern expansion: eight displacing consequences and five structure
  // accents, all drawn in the renderer's consequence pass.
  | 'golem-shove'
  | 'phoenix-scorch'
  | 'unicorn-bolt'
  | 'troll-toll'
  | 'serpent-surge'
  | 'wisp-lure'
  | 'griffin-gust'
  | 'treant-sweep'
  | 'tower-spark'
  | 'isle-drift'
  | 'rune-flare'
  | 'pixie-swirl'
  | 'beam-sweep'
  | 'siege-fire'
  | 'salute'
  | 'villager-chat'
  | 'market-coins'
  | 'target-hit'
  | 'dummy-whack'
  | 'forge-sparks'
  | 'bell-ring'
  | 'chimney-puff'

/**
 * A collision-safe shove the player takes when an interaction goes wrong.
 * The shove runs away from the target's footprint - or, when a wisp is
 * doing the luring, toward it. Exactly one direction is set per spec.
 */
export type InteractionKnockback = {
  /** How many tiles to shove the player, stopping at the first obstacle. */
  tiles: number
} & ({ awayFrom: 'target' } | { toward: 'target' })

/** Which existing sound cue the interaction should ask for. */
export type InteractionSound = 'interact' | 'rustle' | 'cat'

/** One object type's action, prompt text, and feedback. */
export interface InteractionSpec {
  /** Short verb for the prompt, e.g. "Sit" or "Pet". */
  verb: string
  /** Full prompt label, e.g. "Sit on the bench". */
  label: string
  effect: InteractionEffect
  /** The visible consequence the renderer plays on the target. */
  consequence: InteractionConsequence
  /** Optional shove applied to the player when the action resolves. */
  knockback?: InteractionKnockback
  /** Per-object cooldown in milliseconds. */
  cooldownMs: number
  sound: InteractionSound
  particle?: InteractionParticle
  /**
   * The response shown after the action. When absent, the object's own
   * map message is used, so signs and landmarks keep their authored text.
   */
  response?: string
}

/** Every interactable object type, keyed by the map's `type` string. */
export const INTERACTIONS: Readonly<Record<string, InteractionSpec>> =
  interactionData as unknown as Readonly<Record<string, InteractionSpec>>

/** How many tiles from an object's footprint the player can reach it. */
export const INTERACTION_RANGE_TILES = 1

/** The spec for an object type, or undefined when it is scenery only. */
export function interactionFor(type: string): InteractionSpec | undefined {
  return INTERACTIONS[type]
}

/** True when the type has an action the player can trigger. */
export function isInteractable(type: string): boolean {
  return INTERACTIONS[type] !== undefined
}

/** Stable key for cooldowns, harvested props, and renderer visibility. */
export function objectKey(object: Pick<WorldObject, 'type' | 'x' | 'y'>): string {
  return `${object.type}:${object.x}:${object.y}`
}

/**
 * Chebyshev distance from a tile to an object's whole footprint. A big
 * barn reads as adjacent along any wall, not only beside one corner.
 */
export function footprintDistance(
  object: Pick<WorldObject, 'x' | 'y' | 'width' | 'height'>,
  tileX: number,
  tileY: number
): number {
  const width = Math.max(1, Math.floor(object.width ?? 1))
  const height = Math.max(1, Math.floor(object.height ?? 1))
  const dx = Math.max(object.x - tileX, 0, tileX - (object.x + width - 1))
  const dy = Math.max(object.y - tileY, 0, tileY - (object.y + height - 1))
  return Math.max(dx, dy)
}
