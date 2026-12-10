import { playerSprites, propSprites, terrainSprites } from '~/utils/pixel-sprite-bank'
import { playerActionSprites } from '~/utils/pixel-sprite-player'
import type { PlayerActionPose } from '~/utils/pixel-sprite-player'
import type { InteractionConsequence, InteractionEffect } from '~/utils/world-interactions'
import { catSprites } from '~/utils/pixel-sprite-cat'
import { castleWallByMask, castleWallMask } from '~/utils/pixel-sprite-castle'
import { drystoneWallByMask } from '~/utils/pixel-sprite-drystone'
import { getObjectFootprint, worldMap } from '~/utils/world-map'
import { ROOF_MASKS, ROOF_STYLES, STYLED_HOUSE_TYPES, houseIdentity, roofColour, type HouseIdentity } from '~/utils/house-identity'
import { WORLD_ANIMATION_SCHEDULES, frameAt } from '~/utils/world-animation'
import type { AnimationFrameSchedule, WorldAnimationId } from '~/utils/world-animation'
import { AmbientLife, type AmbientView } from '~/utils/world-ambient'
import { CHUNK_TILES, GroundBaker, hashCoordinates, type Texels } from '~/utils/world-ground-baker'
import { PAD_TILES as BRIDGE_PAD_TILES, paintBridge, type BridgeBlock, type BridgeKind } from '~/utils/world-bridge-painter'
import { Atmosphere, LIGHT_SPECS, skyAt, type SkyState, type WorldLight } from '~/utils/world-atmosphere'
import { SkyFx } from '~/utils/world-skyfx'

/**
 * Canvas renderer for the 2.5D pixel world.
 *
 * The world is authored on a tile grid (32px in the current build) but must
 * not read as one: grass variants, speckle dabs and a slow blade shimmer are
 * chosen by a deterministic per-tile hash so no pattern ever aligns with the
 * grid. Depth comes from base-anchored sprites drawn in one y-sorted pass,
 * soft nested contact shadows cast from a consistent top-left light, and
 * cliff faces that carry a grass lip, strata bands, rubble and a dark
 * contact line. Fish loop a swim ring that follows their pond's actual
 * shoreline, and bugs wander inside the bounds of their anchor tile, so
 * nothing drifts where it does not belong.
 *
 * Every rasterized sprite, procedural overlay and shadow is cached as an
 * offscreen canvas, so the per-frame loop only issues `drawImage` calls and
 * never draws pixel by pixel. All DOM access happens inside `render` and the
 * lazy canvas builders it calls, never at import or construct time.
 */

/** Sprite banks are keyed by these directions. */
export type PlayerDirection = 'down' | 'up' | 'left' | 'right'

/** Player state for one frame. Positions are in world pixels; x/y mark the feet. */
export interface RenderPlayerState {
  x: number
  y: number
  direction: PlayerDirection
  /** Walk-cycle frame index, chosen by the gameplay layer (cycled only while moving). */
  frame: number
  moving: boolean
  /** True while the player is seated; the renderer holds frame 0 and drops the sprite a touch. */
  sitting?: boolean
  /** True during the gameplay-owned acting window; selects the held reach pose. */
  actionPose?: boolean
  /** Blink while invulnerable after a hit. */
  hurt?: boolean
  /** Waist-deep in water: the legs are hidden under a ripple. */
  swimming?: boolean
  /** In the saddle: a mount is drawn under the player. */
  riding?: boolean
  /** Which mount: horse, yak, camel, turtle or boat. */
  mount?: string
  /** Carried across open water by that mount (a boat on the sand is not). */
  afloat?: boolean
  /** Low on energy: little z's drift up. */
  tired?: boolean
}

/** One enemy for a frame (feet position in world pixels). */
export interface RenderEnemyBoss { scale: number; sprite: string; name: string }
export interface RenderEnemy {
  type: string
  x: number
  y: number
  frame: number
  moving: boolean
  direction?: PlayerDirection
  /** Flash white while staggered. */
  hurt: boolean
  hpFrac: number
  flies: boolean
  /** ms since death, for the poof; undefined while alive. */
  deadMs?: number
  boss?: RenderEnemyBoss
}

export interface RenderPickup { kind: 'coin' | 'heart'; x: number; y: number; bornAt: number }
export type SwordTier = 'wood' | 'iron' | 'steel' | 'silver'
export interface RenderSwing { x: number; y: number; direction: PlayerDirection; bornAt: number; durationMs: number; silver: boolean; tier?: SwordTier }
export interface RenderCrop { x: number; y: number; stage: number; kind?: 'carrot' | 'pumpkin'; wet?: boolean }
/** What Willow is saying: a want, a gift, treasure nearby (with its direction), or a hiss. */
export interface RenderCatBubble { kind: 'heart' | 'fish' | 'gift' | 'sense' | 'hiss' | 'love'; dx?: number; dy?: number; bornAt: number }
export interface RenderFishing { x: number; y: number; castAt: number; bite: boolean }
export interface RenderProjectile { x: number; y: number; vx: number; vy: number; bornAt: number; kind?: 'bone' | 'orb' | 'knife' | 'shard' | 'shot' }
export interface RenderFloater { x: number; y: number; text: string; color: string; bornAt: number }
/** A dash: a streak of afterimage sparks from where it began. */
export interface RenderDash { fromX: number; fromY: number; toX: number; toY: number; bornAt: number }

/** A short-lived pixel burst the world emits in response to a moment. */
export interface RenderEffect {
  /** World pixel position of the effect's origin. */
  x: number
  y: number
  kind: 'heart' | 'sparkle' | 'leaf' | 'berry'
  /** Original interaction effect, retained for effect-specific motion. */
  effect?: InteractionEffect
  targetKey?: string
  burst?: 'normal' | 'large'
  /** Draw-only target reaction; collision and footprints never move. */
  wobble?: { key: string; bornAt: number; durationMs: number } | null
  /** Timestamp the effect was born, on the same clock as `render`'s time. */
  bornAt: number
  durationMs: number
}

/** A gameplay-owned action pulse that the renderer turns into physical feedback. */
export interface RenderAction {
  kind: InteractionEffect
  consequence: InteractionConsequence
  targetKey: string
  targetType: string
  x: number
  y: number
  bornAt: number
  durationMs: number
  /** How long the player holds the action pose (defaults to durationMs). */
  poseMs?: number
}

const TREE_AND_BUSH_TYPES: ReadonlySet<string> = new Set([
  'pine', 'cherryTree', 'willow', 'bush', 'deadTree', 'snowPine', 'palm',
  'hauntedTree', 'hauntedBush'
])
const ANIMAL_TYPES: ReadonlySet<string> = new Set(['cow', 'bull', 'horse', 'goat', 'pig', 'chicken'])
const WATER_ACTION_TYPES: ReadonlySet<string> = new Set(['well', 'witchWell', 'trough'])
const FLARE_ACTION_TYPES: ReadonlySet<string> = new Set(['potionPot', 'campfire', 'homeKitchen'])
const LANTERN_ACTION_TYPES: ReadonlySet<string> = new Set(['lamp', 'stoneLantern'])
const CANOPY_REACTION_MS = 600
const BUILDING_ACTION_TYPES: ReadonlySet<string> = new Set([
  'hauntedHouse', 'witchHouse', 'house', 'cottage', 'barn', 'shop', 'castle', 'keep', 'tower',
  'gatehouse', 'teaHouse', 'windmill', 'waterWheelHouse', 'princessTower', 'townHall', 'inn', 'blacksmith'
])

function actionPoseForEffect(kind: InteractionEffect): PlayerActionPose {
  switch (kind) {
    case 'pet':
    case 'watch':
      return 'reach-out'
    case 'harvest':
    case 'forage':
    case 'feed':
      return 'bend-low'
    case 'open':
      return 'raise-hand'
    case 'drink':
    case 'shake':
      return 'pull-back'
    case 'warm':
      return 'stir-circle'
    case 'lean':
    case 'read':
    case 'sit':
      return 'stand-neutral'
  }
}

/** The cat companion's state for one frame. Positions are in world pixels; x/y mark her feet. */
export interface RenderCompanionState {
  x: number
  y: number
  /** True while she is walking or running. */
  moving: boolean
  /** True while she is in the faster catch-up run. */
  running: boolean
  /** True while she is holding the sit pose. */
  sitting: boolean
  /** True while she is holding the alert/stare pose. */
  staring: boolean
  /** Pose frame index, chosen by the gameplay layer. */
  frame: number
  direction: PlayerDirection
  /** Tucked aboard the player's boat or turtle: not drawn on her own. */
  aboard?: boolean
}

/** Everything the renderer needs to draw one frame. */
export interface RenderState {
  player: RenderPlayerState
  /** Camera top-left in world pixels. Floats are rounded and clamped by the renderer. */
  camera: { x: number; y: number }
  /** Id of the landmark the player currently stands on, or null away from one. */
  activeLandmarkId: string | null
  /** Optional cat companion; absent or null renders nothing. */
  companion?: RenderCompanionState | null
  /** Optional short-lived pixel bursts drawn above the scene. */
  effects?: readonly RenderEffect[]
  /** The single interaction currently resolving on screen. */
  action?: RenderAction | null
  /** Optional roaming NPCs (knights, the witch); each walks its home area. */
  roamers?: readonly RenderRoamer[] | null
  /** Time-of-day light; absent means broad daylight. */
  sky?: SkyState | null
  /** The region the player stands in, which picks its air and weather. */
  regionId?: string | null
  /** Honour prefers-reduced-motion: no particles, no flicker. */
  reducedMotion?: boolean
  /** Adventure layer. */
  enemies?: readonly RenderEnemy[] | null
  pickups?: readonly RenderPickup[] | null
  swing?: RenderSwing | null
  floaters?: readonly RenderFloater[] | null
  dash?: RenderDash | null
  projectiles?: readonly RenderProjectile[] | null
  crops?: readonly RenderCrop[] | null
  cooking?: { x: number; y: number; bornAt: number; durationMs: number } | null
  eating?: { bornAt: number } | null
  catBubble?: RenderCatBubble | null
  fishing?: RenderFishing | null
  /** Quest markers over characters' heads. */
  markers?: readonly { x: number; y: number; kind: '!' | '?' }[] | null
}

/** One roaming NPC's state for a frame. Positions are in world pixels; x/y mark the feet. */
export interface RenderRoamer {
  /** The prop sprite key this roamer draws with. */
  type: string
  x: number
  y: number
  /** Walk-cycle frame, advanced by the game layer only while moving. */
  frame: number
  /** True while the roamer walks; holds its last frame while idle. */
  moving: boolean
  /** Facing; a left-facing roamer draws mirrored. */
  direction?: PlayerDirection
}

export interface WorldRendererOptions {
  /** Internal canvas resolution this renderer targets, in world pixels. Default 480. */
  viewWidth?: number
  /** Internal canvas height in world pixels. Default 300. */
  viewHeight?: number
  /** Draw the soft warm vignette / ambient light overlay. Default true. */
  ambient?: boolean
}

/** Per-sprite animation clock data, for callers that drive frame selection. */
export interface SpriteAnimation {
  frameCount: number
  frameMs: number
}

/* ------------------------------------------------------------------ */
/* Internal raster types                                               */
/* ------------------------------------------------------------------ */

interface RasterFrame {
  width: number
  height: number
  rows: readonly string[]
  palette: Readonly<Record<string, string>>
}

interface RasterSprite {
  frames: readonly RasterFrame[]
  frameMs: number
}

/** A standing prop with its scaled pixel footprint precomputed. */
interface SceneEntry {
  type: string
  /** Stable object key (`type:x:y`), matching `objectKey` in world-interactions. */
  key: string
  sprite: RasterSprite
  /** Left edge of the sprite, in world pixels. */
  x: number
  /** Base (feet) line of the sprite, in world pixels. */
  baseY: number
  width: number
  height: number
  /** Feet line; larger y draws later / in front. */
  depth: number
  /** Per-instance phase offset so identical animated props stay out of lockstep. */
  phase: number
  castsShadow: boolean
  /**
   * World pixels of fully transparent rows beneath the sprite's art. The
   * sprite shifts down by this so its lowest opaque pixel lands exactly on
   * the footprint's base line instead of hovering above it.
   */
  basePad: number
}

/** Something drawn during the y-sorted scene pass whose position moves with time. */
interface DynamicItem {
  depth: number
  draw: () => void
}

/** A waypoint on a looping path (a pond ring or a flyer route), in world pixels. */
interface PondWaypoint {
  x: number
  y: number
}

/** A koi looping a ring that follows its pond's actual shoreline. */
interface FishMotion {
  key: string
  sprite: RasterSprite
  /** Interior water-tile centers ordered around the pond, a full tile clear of the shore. */
  path: readonly PondWaypoint[]
  /** Pond center in world pixels; per-fish ring scale keeps loops from overlapping. */
  cx: number
  cy: number
  /** Per-fish squeeze of the ring toward the pond center, in (0, 1]. */
  ringScale: number
  /** Milliseconds for one full lap around the pond. */
  loopMs: number
  phase: number
}

/** A flyer following a long eased waypoint loop across the whole map. */
interface ButterflyMotion {
  key: string
  sprite: RasterSprite
  /** Tile-centre waypoints spread across the map, in world pixels. */
  path: readonly PondWaypoint[]
  /** Milliseconds for one full lap of the waypoint loop. */
  loopMs: number
  /** Per-flyer loop phase in [0, 1). */
  phase: number
  /** Gentle wander overlay on the waypoint position, a few pixels. */
  ampX: number
  ampY: number
  /** Radians per millisecond; the two axes are deliberately incommensurate. */
  freqX: number
  freqY: number
  phase2: number
}

type GroundKind =
  | 'grass'
  | 'path'
  | 'sand'
  | 'water'
  | 'flower'
  | 'tallGrass'
  | 'cliff'
  | 'soil'
  | 'crop'
  | 'snow'
  | 'lava'
  | 'ash'
  | 'jungle'
  | 'marsh'
  | 'gravel'
  | 'ice'
  | 'paving'
  | 'redRock'
  | 'crystal'
  | 'fae'
  | 'moor'
  | 'flat'

/** Ground treatment for one map character: which sprite(s) and how they animate. */
interface GroundStyle {
  kind: GroundKind
  variants: readonly RasterSprite[]
}

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const DEFAULT_VIEW_WIDTH = 480
const DEFAULT_VIEW_HEIGHT = 300
const DEFAULT_TILE_SIZE = 32
const DEFAULT_FRAME_MS = 240

/**
 * The world is drawn axis-aligned: one world pixel maps to one screen pixel
 * on both axes. These were once a 3/4-view shear and row compression; the
 * user reads that as a tilted rhombus, so both are neutral now. Keeping the
 * names lets the projection helpers and edge-bleed math stay unchanged.
 */
const ROW_COMPRESS = 1
const SHEAR_PX_PER_TILE = 0

/** How far the water wheel sinks below its tile-bottom anchor, in world px.
 * At 28px the waterline crosses just under the hub, so the lower half of the
 * paddle circle turns through the water and the stone plinth stands submerged
 * in the outflow, the way a working mill wheel is mounted. */
const WATER_WHEEL_SINK_PX = 56

/** The mill house sinks so the river cuts across the wheel just above its hub:
 * the wheel's lower half turns in the water and the sprite's bottom edge hides
 * under the surface instead of clipping the arc. */
const WATER_WHEEL_HOUSE_SINK_PX = 0

/** Character the map uses for water; also the pond fish live in. */
const WATER_CHAR = '~'
/** The blocked cliff massif ('C' is walkable ridge cover, not a cliff). */
const CLIFF_CHAR = 'X'
/** River tile the bridge deck crosses: water wearing a timber deck. */
const BRIDGE_CHAR = 'B'
/** Stone dam tile: water wearing a walkable crest and a downstream spill. */
const DAM_CHAR = 'D'
/** Stone arch bridge tile: water wearing a rising deck. */
const ARCH_CHAR = 'A'

/** One whole crossing: a maximal `A`/`B` run along a single axis. */

/** Map character -> ground treatment. Unknown characters fall back to `flat`. */
const CHAR_KINDS: Readonly<Record<string, GroundKind>> = {
  '.': 'grass',
  '-': 'path',
  s: 'sand',
  n: 'snow',
  v: 'lava',
  '~': 'water',
  B: 'water',
  D: 'water',
  A: 'water',
  f: 'flower',
  t: 'tallGrass',
  // Old map data calls this `C`; it now renders as dense ridge cover, never
  // as a grey blocking wall.
  C: 'tallGrass',
  d: 'soil',
  x: 'soil',
  '=': 'soil',
  c: 'crop',
  w: 'crop',
  // 256x200 continent floors.
  a: 'ash',
  j: 'jungle',
  m: 'marsh',
  g: 'gravel',
  i: 'ice',
  p: 'paving',
  r: 'redRock',
  k: 'crystal',
  e: 'fae',
  h: 'moor',
  X: 'cliff',
}

/** Bank keys per ground kind. Most kinds use the first valid fallback; snow and lava collect both variants. */
const KIND_BANK_KEYS: Readonly<Record<GroundKind, readonly string[]>> = {
  grass: ['grass'],
  path: ['path'],
  sand: ['sand'],
  water: ['water'],
  snow: ['snowA', 'snowB'],
  lava: ['lavaA', 'lavaB'],
  flower: ['flower'],
  tallGrass: ['tallGrass', 'grassTall'],
  cliff: ['cliffFace', 'cliff'],
  soil: ['soil', 'tilled', 'farmland', 'dirt'],
  crop: ['crop', 'crops', 'wheat', 'grain', 'sprout', 'field'],
  ash: ['ashA', 'ashB'],
  jungle: ['jungleA', 'jungleB'],
  marsh: ['marshA', 'marshB'],
  gravel: ['gravelA', 'gravelB'],
  ice: ['iceA', 'iceB'],
  paving: ['pavingA', 'pavingB'],
  redRock: ['redRockA', 'redRockB'],
  crystal: ['crystalA', 'crystalB'],
  fae: ['faeA', 'faeB'],
  moor: ['moorA', 'moorB'],
  flat: [],
}

/** Props whose frames follow the shared world schedules. */
const PROP_SCHEDULES: Readonly<Record<string, WorldAnimationId>> = {
  pine: 'pineSway',
  campfire: 'campfire',
  lamp: 'lampGlow',
  windmill: 'windmill',
  waterWheel: 'waterWheel',
  waterWheelHouse: 'waterWheel',
  potionPot: 'campfire',
  homeKitchen: 'campfire',
  fireVent: 'campfire',
  witchWell: 'lampGlow',
  crystalCluster: 'lampGlow',
  iceShard: 'lampGlow',
  stoneLantern: 'lampGlow',
  snowPine: 'pineSway',
  palm: 'pineSway',
  cherryTree: 'pineSway',
  // 256x200 continent props.
  hauntedTree: 'pineSway',
  hauntedTreeB: 'pineSway',
  hauntedTreeC: 'pineSway',
  mistPatch: 'lampGlow',
  lavaPool: 'campfire',
  emberVent: 'campfire',
  burntTree: 'campfire',
  lavaFall: 'campfire',
  steamVent: 'campfire',
  princessTower: 'lampGlow',
  brazier: 'campfire',
  hauntedHouse: 'lampGlow',
  witchHouse: 'campfire',
  frozenFalls: 'campfire',
  waterfall: 'campfire',
  // Southern expansion: glowing, bobbing, drifting, sweeping.
  willOWisp: 'lampGlow',
  moonwell: 'lampGlow',
  phoenix: 'campfire',
  emberGlass: 'campfire',
  faeRing: 'campfire',
  buoy: 'bob',
  seaSerpent: 'bob',
  floatingIsland: 'isleDrift',
  lighthouse: 'beamSweep',
}

/**
 * Per-prop cadence multipliers. Farm props should feel settled rather than
 * animated for the sake of it: the campfire and lamp glow breathe slowly,
 * the pines sway on a long hinge, and the hens peck at an unhurried rural
 * rhythm instead of pecking twice a second.
 */
const PROP_PACE: Readonly<Record<string, number>> = {
  pine: 1.3,
  campfire: 1.8,
  lamp: 1.8,
  chicken: 2.2,
}

/**
 * Per-species flyer pace, applied to the shared 96-168s base loop. The whole
 * range is deliberately lazy: butterflies drift almost in place, sparrows
 * and robins make unhurried flits, gulls hold slow level glides, and
 * dragonflies are the quickest but still hover-mostly with only occasional
 * short sallies. Nothing darts or zips. Fish and chickens keep their own
 * pacing.
 */
const FLYER_PACE: Readonly<Record<string, { loop: number; amp: number; freq: number }>> = {
  gull: { loop: 0.8, amp: 0.9, freq: 0.4 },
  sparrow: { loop: 0.95, amp: 0.7, freq: 0.5 },
  robin: { loop: 1.05, amp: 0.7, freq: 0.5 },
  bird: { loop: 0.95, amp: 0.7, freq: 0.5 },
  dragonfly: { loop: 0.7, amp: 0.35, freq: 0.8 },
  butterfly: { loop: 1.3, amp: 0.5, freq: 0.35 },
  monarch: { loop: 1.3, amp: 0.5, freq: 0.35 },
  witch: { loop: 1.1, amp: 0.7, freq: 0.5 },
  dragon: { loop: 0.8, amp: 0.7, freq: 0.5 },
  bat: { loop: 0.9, amp: 0.7, freq: 0.5 },
  owl: { loop: 1.0, amp: 0.7, freq: 0.5 },
  scarab: { loop: 1.2, amp: 0.7, freq: 0.5 }
}

const DEFAULT_FLYER_PACE = { loop: 1, amp: 0.7, freq: 0.5 } as const

/**
 * Bugs are authored at 32px for detail, but a 32px butterfly dwarfs a
 * 22x16 bird. Each species is drawn at a compact on-screen size instead:
 * the monarch 14x12, the dragonfly 18x14, the beetle 10x8, the firefly 8x8.
 * Birds keep their native size, so the garden reads at the right scale.
 */
const FLYER_DRAW_SCALE: Readonly<Record<string, { w: number; h: number }>> = {
  monarch: { w: 14 / 32, h: 12 / 32 },
  butterfly: { w: 14 / 32, h: 12 / 32 },
  dragonfly: { w: 18 / 32, h: 14 / 32 },
  beetle: { w: 10 / 32, h: 8 / 28 },
  firefly: { w: 8 / 32, h: 8 / 28 },
  moth: { w: 0.75, h: 0.75 },
  // The dragon is a regional threat, not another insect-sized flyer.
  dragon: { w: 2.25, h: 2.25 },
  witch: { w: 0.7, h: 0.7 },
  bat: { w: 0.6, h: 0.6 },
  owl: { w: 0.8, h: 0.8 },
  scarab: { w: 0.5, h: 0.5 }
}

/** Object types that swim and so follow pond loops, not the prop scene. */
const FISH_TYPES: ReadonlySet<string> = new Set(['fish', 'koi', 'bass', 'minnow', 'crocodile'])
/** Swimmers that ride the surface rather than gliding under it. */
const SURFACE_SWIMMERS: ReadonlySet<string> = new Set(['crocodile'])

/** Object types that fly and so wander freely above the scene. */
const BUG_TYPES: ReadonlySet<string> = new Set([
  'butterfly',
  'bug',
  'beetle',
  'bee',
  'dragonfly',
  'firefly',
  'moth',
  'sparrow',
  'robin',
  'gull',
  'bird'
])

/**
 * How each mount is drawn under the rider: its sprite, which way the art
 * faces, how high the saddle sits (share of the sprite's height), and for
 * water mounts how deep the hull or shell rides in the water.
 */
const RIDE_STYLES: Readonly<Record<string, { sprite: string; facesRight: boolean; saddle: number; water: boolean; sink: number }>> = {
  horse: { sprite: 'horse', facesRight: false, saddle: 0.33, water: false, sink: 0 },
  yak: { sprite: 'yak', facesRight: true, saddle: 0.3, water: false, sink: 0 },
  camel: { sprite: 'camel', facesRight: true, saddle: 0.42, water: false, sink: 0 },
  turtle: { sprite: 'giantTurtle', facesRight: true, saddle: 0.3, water: true, sink: 3 },
  boat: { sprite: 'sailboat', facesRight: true, saddle: 0.06, water: true, sink: 2 },
  // The ferry: you sit on its deck, forward of the canopy, as it crosses.
  ferry: { sprite: 'ferryBoat', facesRight: true, saddle: 0.22, water: true, sink: 2 }
}

/** Water-bound floaters: anchored like furniture, but never cast a shadow. */
const FLOATER_TYPES: ReadonlySet<string> = new Set(['lily', 'lilyPad', 'railH', 'railV', 'stoneWall', 'skatingPond', 'spellCircle', 'ghost', 'floatingCandles'])

/** Flat ground pieces: drawn under anything standing on their tile. */
const FLOOR_TYPES: ReadonlySet<string> = new Set(['railH', 'railV', 'skatingPond', 'spellCircle'])

/** Contact-shadow geometry for one prop class. */
interface ShadowProfile {
  /** Dab radius as a share of the sprite's drawn width. */
  readonly rxFactor: number
  /** Dab radius floor in tiles, so thin props still cast a shadow. */
  readonly minRxTiles: number
  /** Dab depth in tiles — how far the shadow reaches below the base line. */
  readonly ryTiles: number
  /** Contact-line length as a share of the dab radius. */
  readonly coreShare: number
  /** How far the dab centre slides right, as a share of its radius. */
  readonly lean: number
  /** Flat dab darkness, 0–1. */
  readonly dabAlpha: number
  /** Contact-line darkness, 0–1. */
  readonly contactAlpha: number
}

/** Shadows for unlisted types use this. */
const DEFAULT_SHADOW_PROFILE: ShadowProfile = {
  rxFactor: 0.75,
  minRxTiles: 0.6,
  ryTiles: 0.18,
  coreShare: 0.75,
  lean: 0.12,
  dabAlpha: 0.3,
  contactAlpha: 0.4
}

/** One profile per prop class; see the method that consumes them. */
const SHADOW_PROFILES: Readonly<Record<string, ShadowProfile>> = {
  // Buildings cast the widest dab on the map.
  barn: { rxFactor: 0.62, minRxTiles: 0.7, ryTiles: 0.24, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  windmill: { rxFactor: 0.6, minRxTiles: 0.7, ryTiles: 0.28, coreShare: 0.7, lean: 0.15, dabAlpha: 0.3, contactAlpha: 0.4 },
  waterWheel: { rxFactor: 0.6, minRxTiles: 0.7, ryTiles: 0.28, coreShare: 0.7, lean: 0.15, dabAlpha: 0.3, contactAlpha: 0.4 },
  well: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.16, coreShare: 0.72, lean: 0.1, dabAlpha: 0.28, contactAlpha: 0.38 },
  cottage: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  castle: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  brokenTemple: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  witchHouse: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  hauntedHouse: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  teaHouse: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  volcanoCone: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  dragonDen: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  iceCave: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  tent: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  mineEntrance: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  mountainShrine: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  house: { rxFactor: 0.6, minRxTiles: 0.65, ryTiles: 0.22, coreShare: 0.78, lean: 0.08, dabAlpha: 0.3, contactAlpha: 0.4 },
  hut: { rxFactor: 0.6, minRxTiles: 0.6, ryTiles: 0.2, coreShare: 0.75, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  mudHut: { rxFactor: 0.6, minRxTiles: 0.6, ryTiles: 0.2, coreShare: 0.75, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  waterWheelHouse: { rxFactor: 0.62, minRxTiles: 0.7, ryTiles: 0.22, coreShare: 0.75, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  stoneWall: { rxFactor: 0.8, minRxTiles: 0.8, ryTiles: 0.12, coreShare: 0.8, lean: 0.05, dabAlpha: 0.26, contactAlpha: 0.36 },
  stonePost: { rxFactor: 0.62, minRxTiles: 0.5, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.28, contactAlpha: 0.38 },
  // A seedling is a tiny prop: a small, soft dab, not a field-wide ellipse.
  sprout: { rxFactor: 0.3, minRxTiles: 0.16, ryTiles: 0.05, coreShare: 0.45, lean: 0.04, dabAlpha: 0.16, contactAlpha: 0.2 },
  // Fence pieces overlap into one continuous line under a run.
  fence: { rxFactor: 0.55, minRxTiles: 0.85, ryTiles: 0.13, coreShare: 0.8, lean: 0.05, dabAlpha: 0.26, contactAlpha: 0.36 },
  gate: { rxFactor: 0.58, minRxTiles: 0.75, ryTiles: 0.16, coreShare: 0.8, lean: 0.06, dabAlpha: 0.28, contactAlpha: 0.38 },
  // Tree canopies lean furthest right of anything standing.
  pine: { rxFactor: 0.55, minRxTiles: 0.7, ryTiles: 0.16, coreShare: 0.7, lean: 0.14, dabAlpha: 0.28, contactAlpha: 0.38 },
  oak: { rxFactor: 0.6, minRxTiles: 0.7, ryTiles: 0.16, coreShare: 0.7, lean: 0.14, dabAlpha: 0.28, contactAlpha: 0.38 },
  willow: { rxFactor: 0.6, minRxTiles: 0.7, ryTiles: 0.16, coreShare: 0.7, lean: 0.14, dabAlpha: 0.28, contactAlpha: 0.38 },
  bush: { rxFactor: 0.58, minRxTiles: 0.6, ryTiles: 0.14, coreShare: 0.7, lean: 0.12, dabAlpha: 0.28, contactAlpha: 0.38 },
  rock: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  witchWell: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  potionPot: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  deadTree: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  gravestone: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  crystalCluster: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  magicMushroom: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  snowman: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  snowPine: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  iceShard: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  fireVent: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  obsidian: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  charredTree: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  cactus: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  palm: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  bones: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  cherryTree: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  stoneLantern: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  blossomArch: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  pillar: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  mossyStatue: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  vineArch: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  gemVein: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  cairn: { rxFactor: 0.62, minRxTiles: 0.55, ryTiles: 0.14, coreShare: 0.72, lean: 0.1, dabAlpha: 0.3, contactAlpha: 0.4 },
  // Tall thin props: a small dab, deeper than wide so the post reads.
  lamp: { rxFactor: 0.75, minRxTiles: 0.45, ryTiles: 0.15, coreShare: 0.7, lean: 0.12, dabAlpha: 0.28, contactAlpha: 0.38 },
  sign: { rxFactor: 0.75, minRxTiles: 0.45, ryTiles: 0.14, coreShare: 0.7, lean: 0.12, dabAlpha: 0.28, contactAlpha: 0.38 },
  scarecrow: { rxFactor: 0.6, minRxTiles: 0.6, ryTiles: 0.17, coreShare: 0.72, lean: 0.12, dabAlpha: 0.28, contactAlpha: 0.38 },
  campfire: { rxFactor: 0.58, minRxTiles: 0.6, ryTiles: 0.15, coreShare: 0.72, lean: 0.08, dabAlpha: 0.26, contactAlpha: 0.36 },
  player: { rxFactor: 0.6, minRxTiles: 0.55, ryTiles: 0.18, coreShare: 0.72, lean: 0.12, dabAlpha: 0.3, contactAlpha: 0.4 },
  // The companion is a big small-animal sprite: a broad, shallow dab that
  // matches her 40px body without swallowing the path beneath her.
  cat: { rxFactor: 0.5, minRxTiles: 0.6, ryTiles: 0.18, coreShare: 0.72, lean: 0.12, dabAlpha: 0.3, contactAlpha: 0.4 }
}

/**
 * Species the map ships that the sprite bank may not name identically:
 * koi and bass are fish, beetles flap like butterflies, a gate is a fence.
 */
const PROP_ALIASES: Readonly<Record<string, string>> = {
  koi: 'fish',
  bass: 'fish',
  beetle: 'butterfly',
  gate: 'fence'
}

const GRASS_BASE_FALLBACK = '#79cf9d'
const OUTLINE_COLOR = '#2a2431'

/**
 * Characters the shoreline pass counts as water: the river itself plus the
 * bridge, dam and arch tiles laid across it, so no bank band is ever drawn
 * against a structure — the river reads as flowing on beneath the stone.
 */
function isWaterChar(char: string): boolean {
  return char === WATER_CHAR || char === BRIDGE_CHAR || char === DAM_CHAR || char === ARCH_CHAR
}

/* ------------------------------------------------------------------ */
/* Tolerant sprite loading                                             */
/* ------------------------------------------------------------------ */

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizePalette(source: unknown): Record<string, string> {
  if (!isRecord(source)) return {}
  const palette: Record<string, string> = {}
  for (const [key, color] of Object.entries(source)) {
    if (typeof color === 'string') palette[key] = color
  }
  return palette
}

function normalizeRows(source: unknown): string[] {
  if (typeof source === 'string') return source.split('\n')
  if (!Array.isArray(source)) return []
  return source.filter((row): row is string => typeof row === 'string')
}

/**
 * The sprite bank shapes are owned by a parallel agent, so frames are read
 * tolerantly: pixels may be a flat multi-line string, a bare array of row
 * strings, or an object under `rows`/`pixels`/`data`; the palette may hang off
 * the frame, the sprite, or nowhere (then chars stay transparent).
 */
function normalizeFrame(source: unknown, spritePalette: Record<string, string>): RasterFrame | null {
  const bareRows = typeof source === 'string' || Array.isArray(source) ? normalizeRows(source) : null
  if (bareRows) {
    const width = bareRows.reduce((longest, row) => Math.max(longest, row.length), 0)
    return bareRows.length > 0 && width > 0
      ? { width, height: bareRows.length, rows: bareRows, palette: spritePalette }
      : null
  }
  if (!isRecord(source)) return null
  const rows = normalizeRows(source.rows ?? source.pixels ?? source.data)
  if (rows.length === 0) return null
  const longest = rows.reduce((max, row) => Math.max(max, row.length), 0)
  const width = typeof source.width === 'number' && source.width > 0 ? source.width : longest
  const height = typeof source.height === 'number' && source.height > 0 ? source.height : rows.length
  if (width <= 0 || height <= 0) return null
  const framePalette = normalizePalette(source.palette)
  return {
    width,
    height,
    rows,
    palette: Object.keys(framePalette).length > 0 ? framePalette : spritePalette
  }
}

function normalizeSprite(source: unknown): RasterSprite | null {
  if (!isRecord(source)) return null
  const palette = normalizePalette(source.palette)
  const rawFrames = Array.isArray(source.frames)
    ? source.frames
    : source.frame !== undefined
      ? [source.frame]
      : []
  const frames: RasterFrame[] = []
  for (const raw of rawFrames) {
    const frame = normalizeFrame(raw, palette)
    if (frame) frames.push(frame)
  }
  if (frames.length === 0) return null
  const frameMs = typeof source.frameMs === 'number' && source.frameMs > 0 ? source.frameMs : DEFAULT_FRAME_MS
  return { frames, frameMs }
}

function firstValue(bank: Record<string, unknown>): unknown {
  const values = Object.values(bank)
  return values.length > 0 ? values[0] : undefined
}

/** Horizontally flipped copy, for sprite banks that share one left-facing side. */
function mirrorSprite(sprite: RasterSprite): RasterSprite {
  return {
    ...sprite,
    frames: sprite.frames.map((frame) => ({
      ...frame,
      rows: frame.rows.map((row) => [...row].reverse().join(''))
    }))
  }
}

/**
 * Rows of fully transparent pixels beneath a frame's art. Sprites whose
 * bank art carries empty rows under its feet are shifted down by this many
 * world pixels, so every prop actually lands on its footprint's base line
 * instead of hovering a few pixels above the ground.
 */
function frameBottomPad(frame: RasterFrame): number {
  for (let y = frame.height - 1; y >= 0; y--) {
    const row = frame.rows[y] ?? ''
    for (let x = 0; x < frame.width; x++) {
      if (frame.palette[row.charAt(x)]) return frame.height - 1 - y
    }
  }
  return frame.height
}

/** Rows of fully transparent pixels above a frame's art. */
function frameTopPad(frame: RasterFrame): number {
  for (let y = 0; y < frame.height; y++) {
    const row = frame.rows[y] ?? ''
    for (let x = 0; x < frame.width; x++) {
      if (frame.palette[row.charAt(x)]) return y
    }
  }
  return 0
}

const contactCache = new WeakMap<RasterFrame, { left: number; right: number }>()

/**
 * Where a sprite actually touches the ground: the horizontal extent of its
 * opaque pixels in the lowest few rows. Shadows size and centre on this, so
 * a tower on a rock plinth gets a shadow under the plinth, not under air.
 */
function frameContact(frame: RasterFrame): { left: number; right: number } {
  const cached = contactCache.get(frame)
  if (cached) return cached
  const pad = frameBottomPad(frame)
  const bottom = frame.height - 1 - pad
  const band = Math.max(3, Math.min(10, Math.round(frame.height * 0.08)))
  let left = frame.width
  let right = -1
  for (let y = bottom; y > bottom - band && y >= 0; y--) {
    const row = frame.rows[y] ?? ''
    for (let x = 0; x < frame.width; x++) {
      if (!frame.palette[row.charAt(x)]) continue
      if (x < left) left = x
      if (x > right) right = x
    }
  }
  const out = right < 0 ? { left: 0, right: frame.width - 1 } : { left, right }
  contactCache.set(frame, out)
  return out
}

/* ------------------------------------------------------------------ */
/* Deterministic hashing and seeded noise                              */
/* ------------------------------------------------------------------ */

/** Small deterministic PRNG for building procedural pixel art once. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ------------------------------------------------------------------ */
/* Color helpers                                                       */
/* ------------------------------------------------------------------ */

interface Rgb {
  r: number
  g: number
  b: number
}

function parseHexColor(color: string): Rgb | null {
  const hex = color.trim()
  const short = /^#([0-9a-f]{3})$/i.exec(hex)
  if (short) {
    const [r, g, b] = [...short[1]]
    return { r: parseInt(r + r, 16), g: parseInt(g + g, 16), b: parseInt(b + b, 16) }
  }
  const full = /^#([0-9a-f]{6})$/i.exec(hex)
  if (full) {
    return {
      r: parseInt(full[1].slice(0, 2), 16),
      g: parseInt(full[1].slice(2, 4), 16),
      b: parseInt(full[1].slice(4, 6), 16)
    }
  }
  return null
}

function shadeColor(color: string, factor: number): string {
  const rgb = parseHexColor(color)
  if (!rgb) return color
  const channel = (value: number): number => clampNumber(Math.round(value * factor), 0, 255)
  return `#${[channel(rgb.r), channel(rgb.g), channel(rgb.b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

/** Most-used opaque color of a frame, for sampling a bank's own palette. */
function dominantColor(frame: RasterFrame): string | null {
  const counts = new Map<string, number>()
  for (const row of frame.rows) {
    for (const char of row) {
      const color = frame.palette[char]
      if (!color || !color.startsWith('#')) continue
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
  }
  let best: string | null = null
  let bestCount = 0
  for (const [color, count] of counts) {
    if (count > bestCount) {
      best = color
      bestCount = count
    }
  }
  return best
}

/** Sampled grass tones used to tint procedural overlays so they match the bank. */
interface GrassTones {
  base: string
  dark: string
  light: string
}

function sampleGrassTones(sprite: RasterSprite | null): GrassTones {
  const base = sprite?.frames[0] ? dominantColor(sprite.frames[0]) : null
  if (base) {
    return { base, dark: shadeColor(base, 0.82), light: shadeColor(base, 1.16) }
  }
  return { base: GRASS_BASE_FALLBACK, dark: shadeColor(GRASS_BASE_FALLBACK, 0.82), light: shadeColor(GRASS_BASE_FALLBACK, 1.16) }
}

/* ------------------------------------------------------------------ */
/* Procedural fallback art                                             */
/* ------------------------------------------------------------------ */

function emptyRows(width: number, height: number): string[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => ' '))
}

function rowsToFrame(rows: string[][], palette: Record<string, string>): RasterFrame {
  return { width: rows[0]?.length ?? 0, height: rows.length, rows: rows.map((row) => row.join('')), palette }
}

function spriteOf(frames: RasterFrame[], frameMs = DEFAULT_FRAME_MS): RasterSprite {
  return { frames, frameMs }
}

/** Lively speckled lawn used only if the bank ships no grass tile. */
function proceduralGrass(size: number): RasterSprite {
  const rng = mulberry32(0x6a77a55)
  const rows = emptyRows(size, size)
  const palette = { g: GRASS_BASE_FALLBACK, G: shadeColor(GRASS_BASE_FALLBACK, 0.82), l: shadeColor(GRASS_BASE_FALLBACK, 1.16) }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const roll = rng()
      rows[y][x] = roll < 0.1 ? 'G' : roll < 0.14 ? 'l' : 'g'
    }
  }
  for (let i = 0; i < size; i++) {
    const x = Math.floor(rng() * size)
    const y = Math.floor(rng() * (size - 3))
    rows[y][x] = 'l'
    rows[y + 1][x] = 'G'
    if (y + 2 < size) rows[y + 2][x] = 'g'
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Tilled earth with furrow rows, for farm plots the bank does not cover. */
function proceduralSoil(size: number): RasterSprite {
  const rng = mulberry32(0x5011aa)
  const rows = emptyRows(size, size)
  const palette = { d: '#8a5f3a', f: '#6b4426', S: '#a3793f', h: '#a97a4e' }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const furrow = Math.abs(((y + 2) % Math.max(3, Math.floor(size / 3))) - 1) === 0
      rows[y][x] = furrow ? 'f' : rng() < 0.08 ? 'S' : rng() < 0.05 ? 'h' : 'd'
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Crop rows: green sprouts standing in furrowed soil. */
function proceduralCrop(size: number): RasterSprite {
  const soil = proceduralSoil(size)
  const rows = soil.frames[0].rows.map((row) => [...row])
  const palette = { ...soil.frames[0].palette, p: '#4fae7c', q: '#a9e9bd', o: OUTLINE_COLOR }
  const stems = [Math.floor(size * 0.3), Math.floor(size * 0.72)]
  for (const cx of stems) {
    for (const cy of [Math.floor(size * 0.3), Math.floor(size * 0.68)]) {
      if (cy + 1 >= size) continue
      rows[cy][cx] = 'q'
      rows[cy + 1][cx] = 'p'
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Water fallback with three drifting glint phases. */
function proceduralWater(size: number): RasterSprite {
  const palette = { w: '#3a6fd4', W: '#2a55b4', c: '#aee8f2', k: '#e6faff' }
  const frames: RasterFrame[] = []
  for (let f = 0; f < 3; f++) {
    const rng = mulberry32(0x3a6fd4 + f)
    const rows = emptyRows(size, size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        rows[y][x] = (x + y * 3 + f * 4) % 7 === 0 ? 'W' : 'w'
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(rng() * (size - 4))
      const y = Math.floor(rng() * size)
      rows[y][x] = 'c'
      if (x + 1 < size) rows[y][x + 1] = 'k'
    }
    frames.push(rowsToFrame(rows, palette))
  }
  return spriteOf(frames, 420)
}

/** Cliff fallback: rock face with strata bands and a grassy lip on top. */
function proceduralCliff(size: number, tones: GrassTones): RasterSprite {
  const rng = mulberry32(0xc11f22)
  const rows = emptyRows(size, size)
  const palette = {
    b: '#b0793f',
    B: '#8a5a2e',
    d: '#6e4526',
    D: '#4a3020',
    g: tones.base,
    l: tones.light,
    G: tones.dark
  }
  const lipHeight = Math.max(2, Math.floor(size * 0.22))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (y < lipHeight) {
        rows[y][x] = y === 0 ? 'l' : y === lipHeight - 1 ? 'G' : 'g'
      } else {
        const strata = (y - lipHeight) % Math.max(3, Math.floor(size / 4)) === 0
        rows[y][x] = y >= size - 2 ? 'D' : strata ? 'B' : rng() < 0.06 ? 'd' : 'b'
      }
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Barn fallback with a visible roof plane, for banks without one. */
function proceduralBarn(tile: number): RasterSprite {
  const w = tile * 3
  const h = Math.round(tile * 2.2)
  const rows = emptyRows(w, h)
  const palette = { o: OUTLINE_COLOR, k: '#8a3a30', K: '#b04c3c', r: '#c85a44', R: '#a34838', D: '#5a3a22', t: '#f0e0c0' }
  const roofBottom = Math.floor(h * 0.42)
  const doorW = Math.max(4, Math.floor(w * 0.22))
  const doorX = Math.floor((w - doorW) / 2)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1
      if (edge) {
        rows[y][x] = 'o'
      } else if (y < roofBottom) {
        // Roof plane: ridge highlight fading toward the eaves, light from the top left.
        rows[y][x] = y <= 1 ? 'K' : x < w / 2 ? 'K' : 'k'
      } else if (y === roofBottom) {
        rows[y][x] = 't'
      } else if (x >= doorX && x < doorX + doorW && y > h * 0.5) {
        rows[y][x] = 'D'
      } else {
        rows[y][x] = x > w * 0.66 ? 'R' : 'r'
      }
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Scarecrow fallback: pole, arms, straw head and a hat. */
function proceduralScarecrow(tile: number): RasterSprite {
  const w = tile
  const h = Math.round(tile * 1.5)
  const rows = emptyRows(w, h)
  const palette = { o: OUTLINE_COLOR, p: '#8a5f3a', P: '#6b4426', s: '#d9b678', h: '#5a4a3a', t: '#d85846' }
  const poleX = Math.floor(w / 2)
  const armY = Math.floor(h * 0.42)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1
      if (edge) rows[y][x] = 'o'
      else if (y < armY - 2) rows[y][x] = y <= 1 ? 'h' : 's'
      else if (y === armY - 2) rows[y][x] = 'h'
      else if (y === armY || y === armY + 1) rows[y][x] = x > poleX ? 'p' : 'P'
      else if (y <= armY + 3) rows[y][x] = 't'
      else rows[y][x] = x === poleX ? 'p' : ' '
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Fence fallback: one post with two rails, tileable into runs. */
function proceduralFence(tile: number): RasterSprite {
  const w = tile
  const h = Math.round(tile * 0.75)
  const rows = emptyRows(w, h)
  const palette = { o: OUTLINE_COLOR, p: '#a97a4e', P: '#8a5f3a', K: '#c9995f' }
  const postX = Math.floor(w / 2)
  const railY1 = Math.floor(h * 0.3)
  const railY2 = Math.floor(h * 0.65)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = y === 0 || y === h - 1
      if (edge && (x === 0 || x === w - 1)) rows[y][x] = 'o'
      else if (Math.abs(x - postX) <= 1) rows[y][x] = x < postX ? 'K' : 'P'
      else if (y === railY1 || y === railY2) rows[y][x] = 'p'
      else if (y === railY1 + 1 || y === railY2 + 1) rows[y][x] = x > w / 2 ? 'P' : ' '
      else rows[y][x] = ' '
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** A visible stand-in for any sprite key the sprite bank does not provide. */
function makePlaceholderSprite(size: number, tone: string, accent: string): RasterSprite {
  const rows: string[] = []
  const center = size / 2 - 0.5
  for (let y = 0; y < size; y++) {
    let row = ''
    for (let x = 0; x < size; x++) {
      const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1
      const dot = Math.abs(x - center) < 1 && Math.abs(y - center) < 1
      row += edge ? 'o' : dot ? 'x' : ' '
    }
    rows.push(row)
  }
  return spriteOf([{ width: size, height: size, rows, palette: { o: tone, x: accent } }])
}

/* ------------------------------------------------------------------ */
/* Ground overlays (grass life, cliff depth, water corners)            */
/* ------------------------------------------------------------------ */

/** Four speckle dab frames: hash-chosen and hash-mirrored per tile, they
 * dissolve the bank's repeating pattern and its faint grid line. */
function buildSpeckleFrames(size: number, tones: GrassTones): RasterSprite {
  const palette = { d: tones.dark, l: tones.light, b: tones.base }
  const frames: RasterFrame[] = []
  for (let f = 0; f < 4; f++) {
    const rng = mulberry32(0x5bec5 + f * 7919)
    const rows = emptyRows(size, size)
    for (let i = 0; i < Math.max(12, Math.floor(size * 1.25)); i++) {
      const x = Math.floor(rng() * size)
      const y = Math.floor(rng() * size)
      rows[y][x] = rng() < 0.55 ? 'd' : 'l'
      if (rng() < 0.3 && x + 1 < size) rows[y][x + 1] = rows[y][x]
    }
    // Repaint the shared edges fully in base color first — that erases the
    // bank's faint 1px grid line outright — then break them up with dabs.
    for (let y = 0; y < size; y++) {
      rows[y][size - 1] = 'b'
      rows[y][0] = 'b'
    }
    for (let x = 0; x < size; x++) {
      rows[size - 1][x] = 'b'
      rows[0][x] = 'b'
    }
    for (let i = 0; i < Math.max(6, Math.floor(size * 0.55)); i++) {
      const y = Math.floor(rng() * size)
      const x = Math.floor(rng() * size)
      const tone = rng() < 0.55 ? 'd' : 'l'
      rows[y][size - 1] = tone
      rows[y][0] = tone
      rows[size - 1][x] = tone
      rows[0][x] = tone
    }
    frames.push(rowsToFrame(rows, palette))
  }
  return spriteOf(frames)
}

/** Loose rubble scattered along the base of a cliff that meets ground. */
function buildCliffRubble(size: number): RasterSprite {
  const rng = mulberry32(0x4b01e)
  const rows = emptyRows(size, size)
  const palette = { r: 'rgba(90, 96, 104, 0.4)', R: 'rgba(70, 76, 84, 0.3)' }
  for (let i = 0; i < Math.max(4, Math.floor(size * 0.4)); i++) {
    const x = Math.floor(rng() * size)
    rows[size - 2][x] = rng() < 0.5 ? 'r' : 'R'
    if (rng() < 0.4 && x + 1 < size) rows[size - 2][x + 1] = 'R'
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Dark contact band where a cliff face drops onto walkable ground. */
function buildCliffContact(size: number): RasterSprite {
  const rows = emptyRows(size, size)
  const palette = { c: 'rgba(25, 16, 10, 0.34)', C: 'rgba(25, 16, 10, 0.2)' }
  for (let x = 0; x < size; x++) {
    rows[size - 1][x] = 'c'
    if (size > 2) rows[size - 2][x] = 'C'
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Shadow a cliff face casts onto the ground tile below it. */
function buildCliffCastShadow(size: number): RasterSprite {
  const rows = emptyRows(size, size)
  const depth = Math.max(3, Math.round(size * 0.45))
  const palette = { a: 'rgba(25, 16, 10, 0.26)', b: 'rgba(25, 16, 10, 0.18)', c: 'rgba(25, 16, 10, 0.1)' }
  for (let y = 0; y < depth; y++) {
    const tone = y < depth * 0.4 ? 'a' : y < depth * 0.75 ? 'b' : 'c'
    for (let x = 0; x < size; x++) rows[y][x] = tone
  }
  return spriteOf([rowsToFrame(rows, palette)])
}





type ShoreSide = 'n' | 'e' | 's' | 'w'

/** Map a bank-relative point (along the bank, depth into water) to a tile pixel. */
function shorePoint(side: ShoreSide, along: number, depth: number, size: number): [number, number] {
  if (side === 'n') return [along, depth]
  if (side === 's') return [along, size - 1 - depth]
  if (side === 'w') return [depth, along]
  return [size - 1 - depth, along]
}

/** Reeds overhanging from a grass bank into the water. */
function buildShoreReeds(size: number, side: ShoreSide): RasterSprite {
  const rows = emptyRows(size, size)
  const palette = {
    g: '#5f9e5a', // reed stem
    G: '#3f7a44', // shade
    l: '#8fc47a', // lit blade
    h: '#b08a4a'  // seed head
  }
  const rng = mulberry32(0x5eed + side.charCodeAt(0) * 97)
  const count = 4 + (side.charCodeAt(0) % 3)
  for (let i = 0; i < count; i++) {
    const along = Math.round(size * (0.12 + ((i + 0.5) / count) * 0.76))
    const len = 5 + Math.floor(rng() * 6)
    const lean = Math.round((rng() - 0.5) * 4)
    for (let d = 0; d < len; d++) {
      const [x, y] = shorePoint(side, along + Math.round((lean * d) / len), d, size)
      if (x < 0 || x >= size || y < 0 || y >= size) continue
      rows[y][x] = d === len - 1 ? 'h' : d % 3 === 0 ? 'l' : d % 3 === 1 ? 'g' : 'G'
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** Soft foam crescents and a translucent shallows tint where water meets sand. */
function buildShoreFoam(size: number, side: ShoreSide): RasterSprite {
  const rows = emptyRows(size, size)
  const palette = {
    f: 'rgba(240, 255, 255, 0.55)', // foam crest
    s: 'rgba(214, 248, 255, 0.32)', // soft wash
    t: 'rgba(214, 196, 158, 0.18)'  // shallows tint into the sand
  }
  const reach = Math.max(6, Math.round(size * 0.34))
  // A 1-2px translucent shallows tint softens the hard waterline.
  for (let along = 0; along < size; along++) {
    const wobble = ((along * 7 + side.charCodeAt(0) * 13) % 5) / 5
    const depth = 1 + Math.round(wobble)
    for (let d = 0; d <= depth; d++) {
      const [x, y] = shorePoint(side, along, d, size)
      if (x < 0 || x >= size || y < 0 || y >= size) continue
      if (d === 0 || (along + d) % 2 === 0) rows[y][x] = 't'
    }
  }
  // Two large, soft crescents instead of a dense speckled wash.
  for (let i = 0; i < 2; i++) {
    const offset = Math.round(size * (0.28 + i * 0.4))
    const radius = reach - i * 2
    for (let a = 0; a <= 18; a++) {
      const angle = Math.PI * (0.08 + (a / 18) * 0.84)
      const along = offset + Math.round(Math.cos(angle) * radius)
      const depth = Math.round(Math.sin(angle) * radius * 0.62)
      const [x, y] = shorePoint(side, along, depth, size)
      if (x >= 0 && x < size && y >= 0 && y < size) rows[y][x] = a % 5 === 0 ? 's' : 'f'
      // A second row makes the crescent 2px thick and soft.
      if (a % 2 === 0) {
        const [x2, y2] = shorePoint(side, along, depth + 1, size)
        if (x2 >= 0 && x2 < size && y2 >= 0 && y2 < size) rows[y2][x2] = 's'
      }
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

type MouthVariant = 'left' | 'right' | 'middle'

/**
 * A river-mouth delta: a 2-3px shallows tint across the north edge and large
 * foam arcs curling into the sea from the mouth lips. The middle tiles carry
 * a soft foam wash, so a widened mouth still reads as one delta.
 */
function buildMouthDelta(size: number, variant: MouthVariant): RasterSprite {
  const rows = emptyRows(size, size)
  const palette = {
    t: 'rgba(214, 196, 158, 0.22)',
    u: 'rgba(214, 196, 158, 0.11)',
    f: 'rgba(240, 255, 255, 0.55)',
    s: 'rgba(214, 248, 255, 0.32)'
  }
  // A 2-3px shallows tint across the north edge blends river into sea.
  for (let x = 0; x < size; x++) {
    const wobble = ((x * 7 + variant.charCodeAt(0) * 13) % 5) / 5
    const depth = 2 + Math.round(wobble)
    for (let d = 0; d <= depth; d++) {
      if (d === 0) rows[d][x] = 't'
      else if (d === 1) rows[d][x] = 'u'
      else if ((x + d) % 2 === 0) rows[d][x] = 'u'
    }
  }
  // Large foam arcs curl into the sea from the left and right lips.
  const arcs = variant === 'middle' ? 0 : 2
  for (let i = 0; i < arcs; i++) {
    const radius = Math.round(size * (0.3 + i * 0.12))
    const cx = variant === 'left' ? 2 : size - 3
    const cy = 1
    for (let a = 0; a <= 22; a++) {
      const angle = Math.PI * (0.05 + (a / 22) * 0.9)
      const x = Math.round(cx + Math.cos(angle) * radius * (variant === 'right' ? -1 : 1))
      const y = Math.round(cy + Math.sin(angle) * radius * 0.7)
      for (let thick = 0; thick < 3; thick++) {
        const px = clampNumber(x, 0, size - 1)
        const py = clampNumber(y + thick, 0, size - 1)
        if (thick === 0) rows[py][px] = a % 5 === 0 ? 's' : 'f'
        else if (thick === 1) rows[py][px] = 's'
        else if (a % 2 === 0) rows[py][px] = 's'
      }
    }
  }
  // A few soft foam dashes in the middle of the mouth.
  if (variant === 'middle') {
    for (let i = 0; i < 3; i++) {
      const x = Math.round(size * (0.2 + i * 0.3))
      const y = 2 + (i % 2)
      rows[y][x] = 'f'
      if (x + 1 < size) rows[y][x + 1] = 's'
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/** An occasional small stone at the water's edge. */
function buildShoreStone(size: number, side: ShoreSide): RasterSprite {
  const rows = emptyRows(size, size)
  const palette = { o: OUTLINE_COLOR, s: '#c9b79a', S: '#a89478', t: '#7d6b55' }
  const w = Math.max(4, Math.round(size * 0.18))
  const h = Math.max(3, Math.round(size * 0.13))
  const along = Math.round(size * 0.5)
  for (let v = 0; v < h; v++) {
    for (let u = -Math.floor(w / 2); u <= Math.floor(w / 2); u++) {
      const [x, y] = shorePoint(side, along + u, v, size)
      if (x < 0 || x >= size || y < 0 || y >= size) continue
      const edge = v === 0 || v === h - 1 || u === -Math.floor(w / 2) || u === Math.floor(w / 2)
      rows[y][x] = edge ? 'o' : v === 1 ? 's' : v === h - 2 ? 't' : 'S'
    }
  }
  return spriteOf([rowsToFrame(rows, palette)])
}

/* ------------------------------------------------------------------ */
/* The renderer                                                        */
/* ------------------------------------------------------------------ */

/** Offscreen canvases are shared across renderer instances and built once. */
/**
 * Rasterized frames, keyed by the frame itself (not by type name), so two
 * objects of one type drawn with different sprites, like joined wall
 * pieces, never share a canvas.
 */
const canvasCache = new WeakMap<RasterFrame, Map<string, HTMLCanvasElement>>()

export class WorldRenderer {
  private viewWidth: number
  private viewHeight: number
  private readonly ambient: boolean
  /** Boats, balloons, birds, lanterns: small things happening on their own. */
  private readonly life: AmbientLife
  private readonly tileSize: number
  private readonly worldWidth: number
  private readonly worldHeight: number
  private readonly worldPxWidth: number
  private readonly worldPxHeight: number
  /** Rows that are mostly water: the open sea, excluded from river flow. */
  private readonly seaRows: ReadonlySet<number>
  /** Pixel scale from sprite-bank space to world space (bank 16px -> 32px world = 2). */
  private readonly spriteScale: number
  private readonly cullMargin: number
  private readonly staticScene: readonly SceneEntry[]
  /**
   * The same entries bucketed by base tile row, built once on first use.
   * The scene passes walk only the camera's row span plus a margin, so the
   * south's thousands of entries never all iterate every frame.
   */
  private sceneRowBuckets: (readonly SceneEntry[])[] | null = null
  /** Object keys the gameplay layer has hidden (harvested props, opened gates). */
  private hiddenKeys = new Set<string>()
  /** Objects drawn with another sprite, e.g. a chest once opened. */
  private spriteSwaps = new Map<string, string>()
  private readonly fishMotions: readonly FishMotion[]
  private readonly butterflies: readonly ButterflyMotion[]
  private readonly grassTones: GrassTones
  private readonly groundStyles = new Map<string, GroundStyle>()
  private readonly grassVariants: readonly RasterSprite[]
  private readonly propCache = new Map<string, RasterSprite>()
  private readonly playerCache = new Map<string, RasterSprite>()
  private readonly catCache = new Map<string, RasterSprite>()
  private readonly overlayCache = new Map<string, RasterSprite>()
  /** Swim rings per fish anchor tile, so each fish loops the water it was placed in. */
  private readonly pondRingCache = new Map<number, { path: PondWaypoint[]; cx: number; cy: number }>()
  private readonly butterflySchedule: AnimationFrameSchedule
  private vignette: CanvasGradient | null = null
  private vignetteCtx: CanvasRenderingContext2D | null = null
  private fringe: HTMLCanvasElement | null = null
  /** Bakes the floor in chunks with organic seams; built on first render. */
  private groundBaker: GroundBaker | null = null
  private readonly texelCache = new WeakMap<RasterFrame, Texels>()
  /** Light, weather and drifting air over the finished frame. */
  readonly atmosphere: Atmosphere
  /** Region sky moments: aurora, fog banks, heat haze, sea glow, shooting stars. */
  readonly skyFx = new SkyFx()
  private readonly lightScratch: WorldLight[] = []
  private readonly lavaScratch: Array<readonly [number, number]> = []

  constructor(options: WorldRendererOptions) {
    this.viewWidth = options.viewWidth ?? DEFAULT_VIEW_WIDTH
    this.viewHeight = options.viewHeight ?? DEFAULT_VIEW_HEIGHT
    this.ambient = options.ambient ?? true
    this.tileSize = worldMap.tileSize > 0 ? worldMap.tileSize : DEFAULT_TILE_SIZE
    this.worldWidth = worldMap.width
    this.worldHeight = worldMap.height
    this.worldPxWidth = this.worldWidth * this.tileSize
    this.worldPxHeight = this.worldHeight * this.tileSize
    this.cullMargin = Math.max(64, this.tileSize * 2)
    this.atmosphere = new Atmosphere(this.viewWidth, this.viewHeight, this.tileSize)
    const spot = (id: string): { x: number; y: number } | null => worldMap.landmarks.find((l) => l.id === id) ?? null
    this.life = new AmbientLife(
      worldMap.ground,
      this.tileSize,
      ['lanternLake', 'koiPond', 'cloudTarn', 'beachBonfire', 'pond'].map(spot).filter((s): s is { x: number; y: number } => s !== null),
      spot('balloonField'),
      (frame) => {
        const sprite = this.propSprite('hotAirBalloon')
        return sprite.frames.length ? this.frameCanvas('prop', 'hotAirBalloon', sprite, frame % sprite.frames.length) : null
      },
      (frame, mirror) => {
        const sprite = this.propSprite('galleon')
        return sprite.frames.length ? this.frameCanvas('prop', 'galleon', sprite, frame % sprite.frames.length, mirror) : null
      }
    )

    // A row that is mostly water is the open sea, not the river; the flow
    // garnish stays off it so the sea keeps its own calm surface. The same
    // pass caches per-row and per-column water counts for channel mouths.
    const seaRows = new Set<number>()
    const rowWaterCounts = new Array<number>(this.worldHeight).fill(0)
    for (let y = 0; y < this.worldHeight; y++) {
      const row = worldMap.ground[y] ?? ''
      for (let x = 0; x < this.worldWidth; x++) {
        if (!isWaterChar(row.charAt(x))) continue
        rowWaterCounts[y]++
      }
      if (rowWaterCounts[y] >= this.worldWidth * 0.7) seaRows.add(y)
    }
    this.seaRows = seaRows

    // The grass tile defines the sprite bank's native pixel size; everything
    // rasterized is scaled from that into world space.
    const terrainBank = terrainSprites as unknown as Record<string, unknown>
    const grassSprite = normalizeSprite(terrainBank.grass) ?? normalizeSprite(firstValue(terrainBank))
    const nativeTile = grassSprite?.frames[0]?.width ?? this.tileSize
    this.spriteScale = clampNumber(this.tileSize / (nativeTile > 0 ? nativeTile : this.tileSize), 0.5, 4)
    this.grassTones = sampleGrassTones(grassSprite)
    this.grassVariants = this.collectGrassVariants(grassSprite)

    // Tail and wing flaps are slowed a touch so the gliding fish and the
    // hovering bugs never read as frantic, whatever the shared schedules say.
    this.butterflySchedule = this.pacedSchedule(WORLD_ANIMATION_SCHEDULES.butterfly, 'butterfly', 1.4)

    const entries: SceneEntry[] = []
    const fish: FishMotion[] = []
    const bugs: ButterflyMotion[] = []
    // The paddock ring is authored as one stoneWall object per tile, so a
    // wall tile's run direction comes from its neighbours, not its footprint.
    const stoneWallKeys = new Set(
      worldMap.objects.filter((item) => item.type === 'stoneWall').map((item) => `${item.x},${item.y}`)
    )
    // Walls also join to the gates hung in them.
    const stoneWallJoinKeys = new Set(stoneWallKeys)
    // A post standing at a wall's corner or end is drawn as part of the wall.
    const joinedPostKeys = new Set<string>()
    for (const item of worldMap.objects) {
      if (item.type !== 'stonePost') continue
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => stoneWallKeys.has(`${item.x + dx!},${item.y + dy!}`))
      if (near) {
        joinedPostKeys.add(`${item.x},${item.y}`)
        stoneWallJoinKeys.add(`${item.x},${item.y}`)
      }
    }
    for (const item of worldMap.objects) {
      if (item.type !== 'farmGate' && item.type !== 'gate') continue
      for (let dy = 0; dy < Math.max(1, item.height ?? 1); dy++) {
        for (let dx = 0; dx < Math.max(1, item.width ?? 1); dx++) stoneWallJoinKeys.add(`${item.x + dx},${item.y + dy}`)
      }
    }
    // Curtain walls join to one another and to the full footprints of the
    // structures that punctuate their runs, including the open gatehouse.
    const castleWallAnchorKeys = new Set<string>()
    for (const item of worldMap.objects) {
      if (item.type === 'castleWall') {
        castleWallAnchorKeys.add(`${item.x},${item.y}`)
      } else if (item.type === 'tower' || item.type === 'gatehouse' || item.type === 'keep') {
        for (const tile of getObjectFootprint(item)) {
          castleWallAnchorKeys.add(`${tile.x},${tile.y}`)
        }
      }
    }

    for (const object of worldMap.objects) {
      const hash = hashCoordinates(object.x, object.y, object.type.length * 31)
      // Multi-tile props declare their footprint; anchoring honors it.
      const footW = Math.max(1, Math.floor(object.width ?? 1))
      const footH = Math.max(1, Math.floor(object.height ?? 1))
      if (FISH_TYPES.has(object.type)) {
        const motion = this.buildFishMotion(object, footW, footH, hash)
        if (motion) fish.push(motion)
        continue
      }
      if (BUG_TYPES.has(object.type)) {
        bugs.push(this.buildButterflyMotion(object, hash))
        continue
      }
      // A fence, gate, or stone wall on a vertical run needs its vertical
      // sprite; a horizontal run keeps the horizontal one. Stone walls are
      // single-tile objects, so their run direction is read from neighbours:
      // a north or south wall with no east or west wall is a vertical run.
      const isVerticalRun =
        (object.type === 'fence' && footH > footW) ||
        (object.type === 'gate' && footH >= footW) ||
        (object.type === 'stoneWall' &&
          !stoneWallKeys.has(`${object.x - 1},${object.y}`) &&
          !stoneWallKeys.has(`${object.x + 1},${object.y}`) &&
          (stoneWallKeys.has(`${object.x},${object.y - 1}`) ||
            stoneWallKeys.has(`${object.x},${object.y + 1}`)))
      const joinedWall = object.type === 'stoneWall' || (object.type === 'stonePost' && joinedPostKeys.has(`${object.x},${object.y}`))
      const sprite = joinedWall
        ? this.wallSprite(drystoneWallByMask, castleWallMask({
            n: stoneWallJoinKeys.has(`${object.x},${object.y - 1}`),
            e: stoneWallJoinKeys.has(`${object.x + 1},${object.y}`),
            s: stoneWallJoinKeys.has(`${object.x},${object.y + 1}`),
            w: stoneWallJoinKeys.has(`${object.x - 1},${object.y}`)
          })) ?? this.propSprite('stoneWall')
        : object.type === 'castleWall'
        ? normalizeSprite(castleWallByMask[castleWallMask({
            n: castleWallAnchorKeys.has(`${object.x},${object.y - 1}`),
            e: castleWallAnchorKeys.has(`${object.x + 1},${object.y}`),
            s: castleWallAnchorKeys.has(`${object.x},${object.y + 1}`),
            w: castleWallAnchorKeys.has(`${object.x - 1},${object.y}`)
          })]) ?? this.propSprite('castleWallPillar')
        : STYLED_HOUSE_TYPES.has(object.type)
        ? this.styledHouse(object.type, houseIdentity(`${object.type}:${object.x}:${object.y}`))
        : this.propSprite(isVerticalRun ? `${object.type}Vertical` : object.type)
      const base = sprite.frames[0]
      const width = (base?.width ?? this.tileSize) * this.spriteScale
      const height = (base?.height ?? this.tileSize) * this.spriteScale
      // Joined walls are laid out on the tile grid: no bottom-pad shift.
      const basePad = base && !joinedWall ? frameBottomPad(base) * this.spriteScale : 0
      // Buildings read as buildings: a cottage or barn sprite is scaled up
      // (a whole-number factor, drawn nearest-neighbour) so its walls fill
      // most of the footprint the player actually collides with.
      const buildingScale =
        object.type === 'iceCave'
          ? 2
          : object.type === 'tower'
          // Fortress towers rise well clear of the two-tile curtain wall,
          // the way a keep's corner turrets read over the ramparts.
          ? 1.5
          : object.type === 'cottage' || object.type === 'barn' ||
            object.type === 'volcanoCone' || object.type === 'dragonDen'
          ? clampNumber(Math.round((footW * this.tileSize) / Math.max(1, width)), 1, 3)
          : 1
      const drawWidth = width * buildingScale
      const drawHeight = height * buildingScale
      const drawBasePad = basePad * buildingScale
      // A fence object declares a whole run; the bank sprite covers one
      // tile of it. Tile the sprite across every footprint tile so the
      // run reads as a continuous grounded fence, post by post.
      if (object.type === 'fence' && (footW > 1 || footH > 1)) {
        for (let dy = 0; dy < footH; dy++) {
          for (let dx = 0; dx < footW; dx++) {
            const tileX = (object.x + dx) * this.tileSize
            const tileBaseY = (object.y + dy + 1) * this.tileSize
            entries.push({
              type: object.type,
              key: `${object.type}:${object.x}:${object.y}`,
              sprite,
              x: tileX + (this.tileSize - width) / 2,
              baseY: tileBaseY,
              width,
              height,
              depth: tileBaseY,
              phase: hash % 1600,
              castsShadow: true,
              basePad
            })
          }
        }
        continue
      }
      // A home's little yard: a mailbox, a woodpile, flower boxes...
      const identity = STYLED_HOUSE_TYPES.has(object.type) ? houseIdentity(`${object.type}:${object.x}:${object.y}`) : undefined
      if (identity) {
        identity.yard.forEach((spot, i) => {
          const prop = this.propSprite(spot.prop)
          const frame = prop.frames[0]
          if (!frame) return
          const pw = frame.width * this.spriteScale
          const ph = frame.height * this.spriteScale
          const yardBase = (spot.y + 1) * this.tileSize
          entries.push({
            type: spot.prop,
            key: `yard:${identity.key}:${i}`,
            sprite: prop,
            x: spot.x * this.tileSize + (this.tileSize - pw) / 2,
            baseY: yardBase,
            width: pw,
            height: ph,
            depth: yardBase,
            phase: hash % 1600,
            castsShadow: true,
            basePad: frameBottomPad(frame) * this.spriteScale
          })
        })
      }
      // Feet sit on the footprint's bottom edge; the sprite centers over it.
      const cx = object.x * this.tileSize + (footW * this.tileSize) / 2
      const baseY = (object.y + footH) * this.tileSize
      entries.push({
        type: object.type,
        key: `${object.type}:${object.x}:${object.y}`,
        sprite,
        x: cx - drawWidth / 2,
        baseY,
        width: drawWidth,
        height: drawHeight,
        depth: FLOOR_TYPES.has(object.type) ? object.y * this.tileSize - 1 : baseY,
        phase: hash % 1600,
        castsShadow: !FLOATER_TYPES.has(object.type) && !joinedWall,
        basePad: drawBasePad
      })
    }

    entries.sort((a, b) => a.depth - b.depth || a.x - b.x)
    this.staticScene = entries
    this.fishMotions = fish
    this.butterflies = bugs
  }

  /** Animation clock data for a player direction, so callers can cycle frames. */
  playerAnimation(direction: PlayerDirection): SpriteAnimation {
    const sprite = this.playerSprite(direction)
    const walk = WORLD_ANIMATION_SCHEDULES.playerWalk
    const frameCount = sprite.frames.length
    const frameMs = walk.frameCount === frameCount ? walk.frameMs : sprite.frameMs
    return { frameCount, frameMs }
  }

  /** Hide or show every scene entry belonging to one world object. */
  /** Draw an object with another prop sprite (same footprint), or restore it. */
  setObjectSprite(key: string, type: string | null): void {
    if (type) this.spriteSwaps.set(key, type)
    else this.spriteSwaps.delete(key)
  }

  setObjectHidden(key: string, hidden: boolean): void {
    if (hidden) {
      this.hiddenKeys.add(key)
    } else {
      this.hiddenKeys.delete(key)
    }
  }

  render(ctx: CanvasRenderingContext2D, state: RenderState, time: number): void {
    const camX = Math.round(clampNumber(state.camera.x, 0, Math.max(0, this.worldPxWidth - this.viewWidth)))
    const camY = Math.round(clampNumber(state.camera.y, 0, Math.max(0, this.worldPxHeight - this.viewHeight)))

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, this.viewWidth, this.viewHeight)
    // Beyond-map area reads as distant lawn rather than a hole in the world.
    ctx.fillStyle = shadeColor(this.grassTones.base, 0.55)
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight)

    // ¾-view presentation: the GROUND plane is compressed per row and sheared
    // a little to the right going down. Props, the player and critters are
    // drawn upright in screen space, their feet projected onto this tilt.
    ctx.setTransform(1, 0, SHEAR_PX_PER_TILE / this.tileSize, ROW_COMPRESS, 0, 0)

    this.drawGround(ctx, camX, camY, time)
    this.drawBridgeSpans(ctx, camX, camY, time)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.drawLandmarkGlow(ctx, state.activeLandmarkId, camX, camY, time)
    this.drawShadows(ctx, state, camX, camY)
    this.drawScene(ctx, state, camX, camY, time)
    this.drawAction(ctx, state.action ?? null, camX, camY, time)
    this.drawButterflies(ctx, camX, camY, time)
    if (state.reducedMotion !== true) this.life.drawLow(ctx, this.ambientView(state, camX, camY, time))
    this.drawEffects(ctx, state.effects ?? [], camX, camY, time)
    this.drawCombatOverlay(ctx, state, camX, camY, time)
    this.drawAtmosphere(ctx, state, camX, camY, time)
    if (this.ambient) this.drawVignette(ctx)
    this.drawFringe(ctx)
  }

  /** Sky grade, cloud shadows, light sources and the region's air. */
  private drawAtmosphere(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const sky = state.sky ?? skyAt(12)
    // Gather the lights in view from the visible scene rows.
    const lights = this.lightScratch
    lights.length = 0
    const lava = this.lavaScratch
    lava.length = 0
    if (sky.darkness > 0.02 || this.atmosphere.rainLevel() > 0.02) {
      const margin = this.tileSize * 6
      for (const row of this.sceneRowsForFrame(camY)) {
        for (const entry of row) {
          const spec = LIGHT_SPECS[entry.type]
          if (!spec || this.hiddenKeys.has(entry.key)) continue
          const x = entry.x + entry.width / 2
          const y = entry.baseY - (entry.height - entry.basePad) * spec.lift
          if (x < camX - margin || x > camX + this.viewWidth + margin) continue
          if (y < camY - margin || y > camY + this.viewHeight + margin) continue
          lights.push({ x, y, spec, seed: (entry.x * 7 + entry.baseY * 13) % 997 })
        }
      }
      const tx0 = Math.max(0, Math.floor(camX / this.tileSize) - 2)
      const ty0 = Math.max(0, Math.floor(camY / this.tileSize) - 2)
      const tx1 = Math.min(this.worldWidth - 1, Math.ceil((camX + this.viewWidth) / this.tileSize) + 2)
      const ty1 = Math.min(this.worldHeight - 1, Math.ceil((camY + this.viewHeight) / this.tileSize) + 2)
      for (let ty = ty0; ty <= ty1; ty++) {
        const row = worldMap.ground[ty]
        if (!row || row.indexOf('v') < 0) continue
        for (let tx = tx0; tx <= tx1; tx++) {
          // Only lava with dry ground nearby: a whole lake of glows is noise.
          if (row.charAt(tx) === 'v' && (tx + ty) % 2 === 0) lava.push([tx, ty])
        }
      }
    }
    const frame = {
      now: time,
      camX,
      camY,
      sky,
      regionId: state.regionId ?? null,
      playerX: state.player.x,
      playerY: state.player.y,
      lights,
      lavaTiles: lava,
      reducedMotion: state.reducedMotion === true
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.atmosphere.update(frame)
    this.atmosphere.drawCloudShadows(ctx, frame)
    this.atmosphere.drawLighting(ctx, frame)
    this.skyFx.draw(ctx, {
      now: time,
      camX,
      camY,
      w: this.viewWidth,
      h: this.viewHeight,
      tileSize: this.tileSize,
      hour: sky.hour,
      darkness: sky.darkness,
      rain: this.atmosphere.rainLevel(),
      regionId: frame.regionId,
      reducedMotion: frame.reducedMotion,
      groundAt: (tx, ty) => this.groundChar(tx, ty)
    })
    this.atmosphere.drawParticles(ctx, frame)
    if (state.reducedMotion !== true) this.life.drawHigh(ctx, this.ambientView(state, camX, camY, time))
  }

  private ambientView(state: RenderState, camX: number, camY: number, time: number): AmbientView {
    const sky = state.sky ?? skyAt(12)
    return { camX, camY, w: this.viewWidth, h: this.viewHeight, time, hour: sky.hour, darkness: sky.darkness, u: Math.max(1, Math.round(this.spriteScale * 2)) }
  }

  /** World x to screen x under the ¾-view tilt (matches the ground transform). */
  private projectX(worldX: number, worldY: number, camX: number, camY: number): number {
    return worldX - camX + (SHEAR_PX_PER_TILE / this.tileSize) * (worldY - camY)
  }

  /** World y to screen y under the ¾-view tilt (matches the ground transform). */
  private projectY(worldY: number, camY: number): number {
    return (worldY - camY) * ROW_COMPRESS
  }

  /* ---------------------------------------------------------------- */
  /* Ground                                                            */
  /* ---------------------------------------------------------------- */

  private collectGrassVariants(fallback: RasterSprite | null): RasterSprite[] {
    const bank = terrainSprites as unknown as Record<string, unknown>
    const keys = Object.keys(bank).filter((key) => {
      if (key === 'tallGrass' || key === 'grassTall') return false
      return /^grass(\d+|[A-Za-z]|[-_](variant|v)\d*)?$/i.test(key)
    })
    keys.sort((a, b) => (a === 'grass' ? -1 : b === 'grass' ? 1 : a.localeCompare(b)))
    const variants: RasterSprite[] = []
    for (const key of keys) {
      const sprite = normalizeSprite(bank[key])
      if (sprite) variants.push(sprite)
    }
    if (variants.length === 0 && fallback) variants.push(fallback)
    if (variants.length === 0) variants.push(proceduralGrass(Math.round(this.tileSize / this.spriteScale)))
    return variants
  }

  /** Ground treatment for a map character, resolved once and memoized. */
  private groundStyle(char: string): GroundStyle {
    const cached = this.groundStyles.get(char)
    if (cached) return cached
    const kind = CHAR_KINDS[char] ?? 'flat'
    const bank = terrainSprites as unknown as Record<string, unknown>
    const candidates = kind === 'flat' ? [char] : KIND_BANK_KEYS[kind]
    const variants: RasterSprite[] = []
    for (const key of candidates) {
      const sprite = normalizeSprite(bank[key])
      if (sprite) {
        variants.push(sprite)
        if (kind !== 'snow' && kind !== 'lava') break
      }
    }
    if (variants.length === 0) {
      const native = Math.round(this.tileSize / this.spriteScale)
      const procedural =
        kind === 'grass'
          ? this.grassVariants[0] ?? null
          : kind === 'soil'
            ? proceduralSoil(native)
            : kind === 'crop'
              ? proceduralCrop(native)
              : kind === 'water'
                ? proceduralWater(native)
                : kind === 'cliff'
                  ? proceduralCliff(native, this.grassTones)
                  : null
      if (procedural) variants.push(procedural)
      else if (kind === 'flat') {
        const bankSprite = normalizeSprite(bank[char])
        variants.push(bankSprite ?? makePlaceholderSprite(native, '#6a7a5a', '#8fae74'))
      } else {
        variants.push(makePlaceholderSprite(native, '#587953', '#8fae74'))
      }
    }
    const style: GroundStyle = { kind, variants }
    this.groundStyles.set(char, style)
    return style
  }

  /** A shared schedule clamped to the sprite's frames and slowed by `pace`. */
  private pacedSchedule(schedule: AnimationFrameSchedule, key: string, pace: number): AnimationFrameSchedule {
    const sprite =
      key === 'fish' || key === 'butterfly' || key === 'campfire' || key === 'lampGlow' || key === 'pineSway'
        ? this.propSpriteOfKey(key)
        : null
    const frameCount = sprite ? Math.min(schedule.frameCount, Math.max(1, sprite.frames.length)) : schedule.frameCount
    return { frameCount, frameMs: schedule.frameMs * pace, pingPong: schedule.pingPong }
  }

  private propSpriteOfKey(key: string): RasterSprite | null {
    const bank = propSprites as unknown as Record<string, unknown>
    return normalizeSprite(bank[key])
  }

  private drawGround(ctx: CanvasRenderingContext2D, camX: number, camY: number, time: number): void {
    const ts = this.tileSize
    const rowsVisible = this.viewHeight / ROW_COMPRESS / ts + 2
    // The shear pushes lower rows right, so the left edge needs the same
    // reach as the right. A two-tile margin past that reach lets the map
    // bleed into the shear wedges instead of showing flat clear-rect fill.
    const shearTiles = Math.ceil((SHEAR_PX_PER_TILE * rowsVisible) / ts)
    const margin = 2
    const startX = Math.floor(camX / ts) - shearTiles - margin
    const startY = Math.floor(camY / ts) - margin
    const endX = Math.ceil((camX + this.viewWidth + SHEAR_PX_PER_TILE * rowsVisible) / ts) + 1 + margin
    const endY = Math.ceil((camY + this.viewHeight / ROW_COMPRESS) / ts) + 1 + margin

    // The floor itself comes from baked chunks: organic seams, seam shading
    // and broad tinting, a few drawImage calls for the whole view.
    this.drawGroundChunks(ctx, startX, startY, endX, endY, camX, camY)

    for (let ty = startY; ty < endY; ty++) {
      // Outside the map, sample the nearest edge row/column so overlays
      // still bleed into the margin.
      const sampleY = clampNumber(ty, 0, this.worldHeight - 1)
      const row = worldMap.ground[sampleY]
      for (let tx = startX; tx < endX; tx++) {
        const sampleX = clampNumber(tx, 0, this.worldWidth - 1)
        const char = row?.charAt(sampleX) ?? '.'
        const style = this.groundStyle(char)
        // Only tiles that carry overlays need any further work.
        if (style.kind !== 'water' && style.kind !== 'cliff' &&
          this.groundChar(tx, ty - 1) !== CLIFF_CHAR) continue
        const hash = hashCoordinates(sampleX, sampleY, char.charCodeAt(0) * 17 + 3)
        const sx = tx * ts - camX
        const sy = ty * ts - camY

        // Shoreline and cliff treatments only make sense inside the map;
        // the bleed margin is the edge tile's base art.
        const inMap = tx >= 0 && ty >= 0 && tx < this.worldWidth && ty < this.worldHeight
        if (style.kind === 'water' && inMap) {
          // Bridge tiles (A/B runs) stay bare here - the span pass draws
          // each whole crossing once, after this loop.
          // Dam tiles (D) stay bare water here; the span pass paints each dam whole.
          if (char !== BRIDGE_CHAR && char !== ARCH_CHAR && char !== DAM_CHAR) {
            // The open sea gets its own lazy swell: wide arcs and sparse
            // foam, animated only in this overlay. The water base stays
            // static, so the ground plane never moves.
            // Open water is baked; only a few glints twinkle on top, each
            // fading in and out on its own slow clock.
            if (char === WATER_CHAR && !this.isCoastTile(tx, ty)) {
              this.drawWaterGlints(ctx, sx, sy, hash, time)
              if (hash % 7 === 0) this.drawWaveCrest(ctx, sx, sy, hash, time)
            }
            if (this.seaRows.has(ty) && this.isMouthTile(tx, ty)) {
              const variant = this.mouthVariant(tx, ty)
              const key = `mouthDelta:${variant}`
              const delta = this.overlaySprite(key, () => buildMouthDelta(this.nativeTile(), variant))
              const deltaCanvas = this.frameCanvas('overlay', key, delta, 0)
              if (deltaCanvas) ctx.drawImage(deltaCanvas, sx, sy)
            }
          }
          // Reeds, foam and stones break the long waterlines.
          this.drawShoreGarnish(ctx, tx, ty, sx, sy)
        } else if (style.kind === 'cliff' && inMap) this.drawCliffDepth(ctx, tx, ty, sx, sy)
        // A cliff casts a soft shadow onto whatever ground lies below it.
        if (inMap && style.kind !== 'cliff' && this.groundChar(tx, ty - 1) === CLIFF_CHAR) {
          const cast = this.overlaySprite('cliffCast', () => buildCliffCastShadow(this.nativeTile()))
          const canvas = this.frameCanvas('overlay', 'cliffCast', cast, 0)
          if (canvas) ctx.drawImage(canvas, sx, sy)
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Whole-span bridges                                                  */
  /* ------------------------------------------------------------------ */

  /** Every crossing as one rectangular block of deck tiles, painted whole. */
  private bridgeBlocks: Array<{ x: number; y: number; w: number; h: number; block: BridgeBlock }> | null = null

  private ensureBridgeBlocks(): NonNullable<WorldRenderer['bridgeBlocks']> {
    if (this.bridgeBlocks) return this.bridgeBlocks
    const rows = worldMap.ground
    const seen = new Set<number>()
    const out: NonNullable<WorldRenderer['bridgeBlocks']> = []
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const ch = rows[y][x]
        if ((ch !== ARCH_CHAR && ch !== BRIDGE_CHAR && ch !== DAM_CHAR) || seen.has(y * this.worldWidth + x)) continue
        let w = 1
        while (x + w < this.worldWidth && rows[y][x + w] === ch) w++
        let h = 1
        while (y + h < this.worldHeight && rows[y + h].slice(x, x + w) === ch.repeat(w)) h++
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) seen.add(yy * this.worldWidth + xx)
        // The deck runs along the block's long side; a square block runs
        // from bank to bank, across whichever sides hold water.
        const waterSides = isWaterChar(this.groundChar(x - 1, y)) && isWaterChar(this.groundChar(x + w, y))
        const dir: 'h' | 'v' = w > h ? 'h' : h > w ? 'v' : waterSides ? 'v' : 'h'
        if (ch === DAM_CHAR) {
          // A dam always runs along its row; sluices sit over the river below it.
          const water = Array.from({ length: w }, (_, i) => isWaterChar(this.groundChar(x + i, y + h)))
          out.push({ x, y, w, h, block: { kind: 'dam', dir: 'h', len: w, thick: h, water } })
          continue
        }
        const kind: BridgeKind = ch === BRIDGE_CHAR
          ? 'wood'
          : dir === 'v' && x === 128 ? 'pale' : dir === 'v' && x === 204 ? 'basalt' : 'stone'
        out.push({ x, y, w, h, block: { kind, dir, len: dir === 'h' ? w : h, thick: dir === 'h' ? h : w } })
      }
    }
    this.bridgeBlocks = out
    return out
  }

  /** Draw every crossing in view, each painted once at its exact size. */
  private drawBridgeSpans(ctx: CanvasRenderingContext2D, camX: number, camY: number, time = 0): void {
    const ts = this.tileSize
    const pad = BRIDGE_PAD_TILES * ts
    for (const b of this.ensureBridgeBlocks()) {
      const sx = b.x * ts - camX - pad
      const sy = b.y * ts - camY - pad
      if (sx + b.w * ts + pad * 2 < 0 || sx > this.viewWidth) continue
      if (sy + b.h * ts + pad * 2 < 0 || sy > this.viewHeight) continue
      const key = `bridge:${b.x}:${b.y}`
      let sprite = this.propCache.get(key)
      if (!sprite) {
        sprite = normalizeSprite(paintBridge(b.block)) ?? makePlaceholderSprite(this.nativeTile(), '#8b7d6b', '#c9b998')
        this.propCache.set(key, sprite)
      }
      const frame = sprite.frames.length > 1 ? Math.floor(time / sprite.frameMs) % sprite.frames.length : 0
      const canvas = this.frameCanvas('overlay', key, sprite, frame)
      if (canvas) ctx.drawImage(canvas, Math.round(sx), Math.round(sy))
    }
  }

  /** Two or three short light dashes per tile that slowly breathe. */
  private drawWaterGlints(ctx: CanvasRenderingContext2D, sx: number, sy: number, hash: number, time: number): void {
    const ts = this.tileSize
    const px = this.spriteScale
    for (let i = 0; i < 2; i++) {
      const h = hashCoordinates(hash, i, 0x6c1)
      const phase = (h % 1000) / 1000
      const wave = Math.sin((time / (2600 + (h % 1400)) + phase) * Math.PI * 2)
      if (wave < 0.35) continue
      const alpha = (wave - 0.35) * 0.9
      const gx = sx + ((h >>> 10) % (ts - px * 4))
      const gy = sy + ((h >>> 20) % (ts - px * 2))
      const length = px * (2 + ((h >>> 5) % 3))
      ctx.fillStyle = `rgba(235, 248, 255, ${alpha.toFixed(2)})`
      ctx.fillRect(Math.round(gx), Math.round(gy), length, px)
    }
  }

  /** A small crest that drifts with the wind across open water, swells and fades. */
  private drawWaveCrest(ctx: CanvasRenderingContext2D, sx: number, sy: number, hash: number, time: number): void {
    const ts = this.tileSize
    const px = this.spriteScale
    const period = 5200 + (hash % 2600)
    const cycle = (time / period + ((hash >>> 8) % 1000) / 1000) % 1
    const alpha = Math.sin(cycle * Math.PI) * 0.42
    if (alpha < 0.04) return
    const x = Math.round(sx + cycle * ts * 0.9)
    const y = Math.round(sy + ((hash >>> 16) % (ts - px * 4)) + px * 2)
    ctx.fillStyle = `rgba(232, 246, 255, ${alpha.toFixed(2)})`
    ctx.fillRect(x, y, px * 3, px)
    ctx.fillRect(x + px * 3, y - px, px * 3, px)
    ctx.fillStyle = `rgba(16, 44, 92, ${(alpha * 0.5).toFixed(2)})`
    ctx.fillRect(x + px, y + px, px * 4, px)
  }

  /** A water tile with land on any of its eight sides. */
  private isCoastTile(tx: number, ty: number): boolean {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx !== 0 || dy !== 0) && !isWaterChar(this.groundChar(tx + dx, ty + dy))) return true
      }
    }
    return false
  }

  /** The sprite and frame a floor tile shows: hash-chosen, never animated. */
  private tileFrame(char: string, tx: number, ty: number): RasterFrame | null {
    const style = this.groundStyle(char)
    const hash = hashCoordinates(tx, ty, char.charCodeAt(0) * 17 + 3)
    const sprite = style.variants[hash % style.variants.length]
    if (!sprite) return null
    // Fields keep coherent stages: young rows stay young, wheat ripens together.
    const frame = style.kind === 'crop'
      ? (char === 'w' ? sprite.frames.length - 1 : Math.min(1, sprite.frames.length - 1))
      : hash % sprite.frames.length
    return sprite.frames[frame] ?? sprite.frames[0] ?? null
  }

  /** Raw RGBA for a raster frame, decoded once per frame. */
  private texelsOf(frame: RasterFrame, mirror = false): Texels {
    const cached = mirror ? null : this.texelCache.get(frame)
    if (cached) return cached
    const data = new Uint8ClampedArray(frame.width * frame.height * 4)
    const colors = new Map<string, Rgb | null>()
    for (let y = 0; y < frame.height; y++) {
      const row = frame.rows[y] ?? ''
      for (let x = 0; x < frame.width; x++) {
        const key = row.charAt(x)
        let rgb = colors.get(key)
        if (rgb === undefined) {
          const color = frame.palette[key]
          rgb = color ? parseHexColor(color) : null
          colors.set(key, rgb)
        }
        if (!rgb) continue
        const i = (y * frame.width + (mirror ? frame.width - 1 - x : x)) * 4
        data[i] = rgb.r
        data[i + 1] = rgb.g
        data[i + 2] = rgb.b
        data[i + 3] = 255
      }
    }
    const texels = { width: frame.width, height: frame.height, data }
    if (!mirror) this.texelCache.set(frame, texels)
    return texels
  }

  private ensureGroundBaker(): GroundBaker {
    if (this.groundBaker) return this.groundBaker
    const speckleTexels: Texels[] = []
    this.groundBaker = new GroundBaker({
      width: this.worldWidth,
      height: this.worldHeight,
      native: this.nativeTile(),
      charAt: (tx, ty) => this.groundChar(tx, ty),
      kindOf: (char) => CHAR_KINDS[char] ?? 'flat',
      texels: (char, tx, ty) => {
        const frame = this.tileFrame(char, tx, ty)
        return frame ? this.texelsOf(frame) : null
      },
      speckles: (tx, ty) => {
        if (speckleTexels.length === 0) {
          const sprite = this.overlaySprite('speckles', () => buildSpeckleFrames(this.nativeTile(), this.grassTones))
          for (const frame of sprite.frames) {
            speckleTexels.push(this.texelsOf(frame), this.texelsOf(frame, true))
          }
        }
        const hash = hashCoordinates(tx, ty, 46 * 17 + 3)
        const frames = speckleTexels.length / 2
        return speckleTexels[(hash % frames) * 2 + ((hash >>> 7) % 2)] ?? null
      }
    })
    return this.groundBaker
  }

  /** Blit the baked floor chunks covering the tile window, baking as needed. */
  private drawGroundChunks(
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    camX: number,
    camY: number
  ): void {
    const baker = this.ensureGroundBaker()
    const chunkPx = CHUNK_TILES * this.tileSize
    const c0x = Math.floor(startX / CHUNK_TILES)
    const c0y = Math.floor(startY / CHUNK_TILES)
    const c1x = Math.floor((endX - 1) / CHUNK_TILES)
    const c1y = Math.floor((endY - 1) / CHUNK_TILES)
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const canvas = baker.chunk(cx, cy)
        if (canvas) ctx.drawImage(canvas, cx * chunkPx - camX, cy * chunkPx - camY, chunkPx, chunkPx)
      }
    }
    // Warm one chunk of the ring just outside the view per frame, so walking
    // into new ground rarely pays for a bake on the frame it appears.
    for (let cy = c0y - 1; cy <= c1y + 1; cy++) {
      for (let cx = c0x - 1; cx <= c1x + 1; cx++) {
        if (!baker.has(cx, cy)) { baker.chunk(cx, cy); return }
      }
    }
  }

  /** Cliff face treatment: lip, strata, rubble, contact band and run side edges. */
  private drawCliffDepth(ctx: CanvasRenderingContext2D, tx: number, ty: number, sx: number, sy: number): void {
    const n = this.nativeTile()
    const belowIsCliff = this.groundChar(tx, ty + 1) === CLIFF_CHAR
    const drawOverlay = (name: string, sprite: RasterSprite, dy: number): void => {
      const canvas = this.frameCanvas('overlay', name, sprite, 0)
      if (canvas) ctx.drawImage(canvas, sx, sy + dy)
    }
    // A vertical run reads as one face: grass lip on the crown row, the
    // sprite's own organic rock masses down the middle, and rubble plus a
    // contact shadow where it meets the ground. No horizontal strata band:
    // the face is grey stone, not stacked timber.
    // The baker paints the massif itself (plateau, rim and face); only the
    // rubble and contact band at the foot remain as overlays.
    if (!belowIsCliff) {
      drawOverlay('cliffRubble', this.overlaySprite('cliffRubble', () => buildCliffRubble(n)), 0)
      drawOverlay('cliffContact', this.overlaySprite('cliffContact', () => buildCliffContact(n)), 0)
    }
  }

  private isLandTile(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.worldWidth || ty >= this.worldHeight) return false
    return !isWaterChar(this.groundChar(tx, ty))
  }

  /** A wide, non-sea water body: the mountain lake, the pond, a broad pool. */
  private isWideWater(tx: number, ty: number): boolean {
    if (!isWaterChar(this.groundChar(tx, ty))) return false
    if (this.seaRows.has(ty)) return false
    let count = 0
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (isWaterChar(this.groundChar(tx + dx, ty + dy))) count++
      }
    }
    return count >= 14
  }

  /** A sea tile at the river mouth: river water above, sea water here. */
  private isMouthTile(tx: number, ty: number): boolean {
    if (!this.seaRows.has(ty)) return false
    if (this.seaRows.has(ty - 1)) return false
    const north = this.groundChar(tx, ty - 1)
    const nw = this.groundChar(tx - 1, ty - 1)
    const ne = this.groundChar(tx + 1, ty - 1)
    return isWaterChar(north) || isWaterChar(nw) || isWaterChar(ne)
  }

  /** Which side of the mouth a sea tile sits on, for the delta foam arcs. */
  private mouthVariant(tx: number, ty: number): MouthVariant {
    const nwLand = this.isLandTile(tx - 1, ty - 1)
    const neLand = this.isLandTile(tx + 1, ty - 1)
    if (nwLand && !neLand) return 'left'
    if (neLand && !nwLand) return 'right'
    return 'middle'
  }

  /**
   * Hash-gated shore garnish on plain water tiles: reeds over grass banks,
   * foam arcs over sand banks, and the occasional stone. This breaks the
   * long hard waterline along the sea and the meandering riverbanks.
   */
  private drawShoreGarnish(
    ctx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    sx: number,
    sy: number
  ): void {
    if (this.groundChar(tx, ty) !== WATER_CHAR) return
    const sides: Array<{ side: ShoreSide; land: string }> = []
    const north = this.groundChar(tx, ty - 1)
    const south = this.groundChar(tx, ty + 1)
    const west = this.groundChar(tx - 1, ty)
    const east = this.groundChar(tx + 1, ty)
    if (!isWaterChar(north)) sides.push({ side: 'n', land: north })
    if (!isWaterChar(south)) sides.push({ side: 's', land: south })
    if (!isWaterChar(west)) sides.push({ side: 'w', land: west })
    if (!isWaterChar(east)) sides.push({ side: 'e', land: east })
    // Small enclosed bodies (the mountain lake and pond) get a denser
    // reed/foam rim so their shore reads organic rather than tiled.
    const wide = this.isWideWater(tx, ty)
    const garnishGate = wide ? 2 : 4
    for (const { side, land } of sides) {
      const sideHash = hashCoordinates(tx, ty, side.charCodeAt(0) * 31 + 7)
      const isGrass = land === '.' || land === 'f' || land === 't'
      const isDam = land === 'D'
      // Shift toward the bank so reeds and foam overlap the land's own
      // dark edge, not just the water side of the seam. Foam reaches two
      // pixels in because the sand tile's bottom edge is two rows deep.
      const dx = side === 'w' ? -1 : side === 'e' ? 1 : 0
      const dy = side === 'n' ? -1 : side === 's' ? 1 : 0
      const fdx = side === 'w' ? -2 : side === 'e' ? 2 : 0
      const fdy = side === 'n' ? -2 : side === 's' ? 2 : 0
      if (isGrass && sideHash % garnishGate === 0) {
        const key = `shoreReeds:${side}`
        const sprite = this.overlaySprite(key, () => buildShoreReeds(this.nativeTile(), side))
        const canvas = this.frameCanvas('overlay', key, sprite, 0)
        if (canvas) ctx.drawImage(canvas, sx + dx, sy + dy)
      } else if (isDam) {
        // The dam's foot is a stone lip; a soft foam lip blends the spill
        // into the river without a hard horizontal seam.
        const key = `shoreFoam:${side}`
        const sprite = this.overlaySprite(key, () => buildShoreFoam(this.nativeTile(), side))
        const canvas = this.frameCanvas('overlay', key, sprite, 0)
        if (canvas) ctx.drawImage(canvas, sx + fdx, sy + fdy)
      }
      if (sideHash % 13 === 0) {
        const key = `shoreStone:${side}`
        const sprite = this.overlaySprite(key, () => buildShoreStone(this.nativeTile(), side))
        const canvas = this.frameCanvas('overlay', key, sprite, 0)
        if (canvas) ctx.drawImage(canvas, sx + dx, sy + dy)
      }
    }
  }

  /** Lazily build (once) and cache a procedural overlay sprite by key. */
  private overlaySprite(key: string, build: () => RasterSprite): RasterSprite {
    const cached = this.overlayCache.get(key)
    if (cached) return cached
    const sprite = build()
    this.overlayCache.set(key, sprite)
    return sprite
  }

  private nativeTile(): number {
    return Math.max(8, Math.round(this.tileSize / this.spriteScale))
  }

  /** Ground character at a tile; anything outside the map reads as land. */
  private groundChar(tx: number, ty: number): string {
    if (tx < 0 || ty < 0 || tx >= this.worldWidth || ty >= this.worldHeight) return '.'
    return worldMap.ground[ty]?.charAt(tx) ?? '.'
  }

  /* ---------------------------------------------------------------- */
  /* Critter paths                                                     */
  /* ---------------------------------------------------------------- */

  /** A connected water region: its tile ids plus the bounding box. */
  /**
   * The water connected to a fish's anchor, flooded only as far as `reach`
   * tiles out. A fish never swims further than six tiles from its anchor,
   * and on a world with one great connected sea an unbounded flood would
   * walk half a million tiles for every fish.
   */
  private pondRegion(
    startX: number,
    startY: number,
    reach = 9
  ): { ids: number[]; minX: number; minY: number; maxX: number; maxY: number } | null {
    let originX = -1
    let originY = -1
    if (isWaterChar(this.groundChar(startX, startY))) {
      originX = startX
      originY = startY
    } else {
      for (let radius = 1; radius <= 8 && originX < 0; radius++) {
        for (let dy = -radius; dy <= radius && originX < 0; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (isWaterChar(this.groundChar(startX + dx, startY + dy))) {
              originX = startX + dx
              originY = startY + dy
              break
            }
          }
        }
      }
    }
    if (originX < 0) return null

    const ids: number[] = []
    const seen = new Set<number>()
    const queue: Array<[number, number]> = [[originX, originY]]
    seen.add(originY * this.worldWidth + originX)
    let minX = originX
    let minY = originY
    let maxX = originX
    let maxY = originY
    while (queue.length > 0) {
      const [cx, cy] = queue.pop() as [number, number]
      ids.push(cy * this.worldWidth + cx)
      minX = Math.min(minX, cx)
      minY = Math.min(minY, cy)
      maxX = Math.max(maxX, cx)
      maxY = Math.max(maxY, cy)
      const neighbors: Array<[number, number]> = [
        [cx - 1, cy],
        [cx + 1, cy],
        [cx, cy - 1],
        [cx, cy + 1]
      ]
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || ny < 0 || nx >= this.worldWidth || ny >= this.worldHeight) continue
        if (Math.abs(nx - startX) > reach || Math.abs(ny - startY) > reach) continue
        const id = ny * this.worldWidth + nx
        if (seen.has(id) || !isWaterChar(this.groundChar(nx, ny))) continue
        seen.add(id)
        queue.push([nx, ny])
      }
    }
    return { ids, minX, minY, maxX, maxY }
  }

  /**
   * A fish's swim ring: water tiles whose eight neighbours are all water
   * (so the ring always stays a full tile clear of the shore whatever
   * the water's shape), kept within a short radius of the fish's anchor
   * and ordered by angle around that local patch. A pond fish therefore
   * loops its pond and a sea fish its stretch of shore even when both
   * share one connected waterway; the per-frame water check in
   * `fishItem` still guarantees no fish ever touches land.
   */
  private pondRing(startX: number, startY: number): { path: PondWaypoint[]; cx: number; cy: number } | null {
    const region = this.pondRegion(startX, startY)
    if (!region) return null
    const cacheKey = startY * this.worldWidth + startX
    const cached = this.pondRingCache.get(cacheKey)
    if (cached !== undefined) return cached

    const water = new Set(region.ids)
    const enclosed = (id: number): boolean => {
      const tx = id % this.worldWidth
      const ty = Math.floor(id / this.worldWidth)
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!water.has((ty + dy) * this.worldWidth + (tx + dx))) return false
        }
      }
      return true
    }
    const interior = region.ids.filter(enclosed)
    // Localize: a fish owns the water within a short radius of the tile it
    // was placed on, so a connected river never drags a pond fish out of
    // its pond or a shore fish across the map.
    const nearAnchor = (ids: number[]): number[] =>
      ids.filter((id) => {
        const dx = (id % this.worldWidth) - startX
        const dy = Math.floor(id / this.worldWidth) - startY
        return Math.hypot(dx, dy) <= 6
      })
    let ringSource = nearAnchor(interior)
    if (ringSource.length < 6) ringSource = nearAnchor(region.ids)
    if (ringSource.length < 3) ringSource = interior.length >= 6 ? interior : region.ids

    let sumX = 0
    let sumY = 0
    for (const id of ringSource) {
      sumX += id % this.worldWidth
      sumY += Math.floor(id / this.worldWidth)
    }
    const centerTileX = sumX / ringSource.length
    const centerTileY = sumY / ringSource.length
    const ts = this.tileSize

    const path = ringSource
      .map((id) => ({
        x: ((id % this.worldWidth) + 0.5) * ts,
        y: (Math.floor(id / this.worldWidth) + 0.5) * ts
      }))
      .sort(
        (a, b) =>
          Math.atan2(a.y / ts - 0.5 - centerTileY, a.x / ts - 0.5 - centerTileX) -
          Math.atan2(b.y / ts - 0.5 - centerTileY, b.x / ts - 0.5 - centerTileX)
      )

    const ring = {
      path,
      cx: (centerTileX + 0.5) * ts,
      cy: (centerTileY + 0.5) * ts
    }
    this.pondRingCache.set(cacheKey, ring)
    return ring
  }

  private buildFishMotion(
    object: { type: string; x: number; y: number },
    footW: number,
    footH: number,
    hash: number
  ): FishMotion | null {
    const sprite = this.propSprite(object.type)
    const anchorX = object.x + Math.floor(footW / 2)
    const anchorY = object.y + Math.floor(footH / 2)
    const ring = this.pondRing(anchorX, anchorY)
    // No pond around the anchor means the fish has nowhere to belong; skip
    // it rather than letting it swim on land.
    if (!ring) return null
    return {
      key: `${object.type}:${object.x}:${object.y}`,
      sprite,
      path: ring.path,
      cx: ring.cx,
      cy: ring.cy,
      ringScale: 0.62 + (hash % 31) / 100,
      // A lap takes a quarter of a minute or so, darts not counted.
      loopMs: 16000 + (hash % 9000),
      phase: (hash % 6283) / 1000
    }
  }

  /**
   * A flyer's route: 5-8 tile-centre waypoints spread around the map on a
   * hash-rotated ellipse, with per-waypoint radius and angle jitter so two
   * flyers rarely share a loop. Flyers are above the scene, so any tile is
   * fair game - water, cliffs and roofs included.
   */
  private buildButterflyMotion(
    object: { type: string; x: number; y: number },
    hash: number
  ): ButterflyMotion {
    const ts = this.tileSize
    const count = 5 + (hash % 4)
    const baseAngle = (hash % 6283) / 1000
    const cx = this.worldWidth / 2
    const cy = this.worldHeight / 2
    const path: PondWaypoint[] = []
    for (let i = 0; i < count; i++) {
      // A different salt per waypoint keeps the route from collapsing into
      // a regular polygon; the rotation spreads flyers apart.
      const h = hashCoordinates(object.x + i * 13, object.y - i * 7, hash ^ Math.imul(i + 1, 0x9e3779b1))
      const angle = baseAngle + (i / count) * Math.PI * 2 + ((h % 100) / 100) * 0.35
      const rx = (this.worldWidth / 2) * (0.42 + ((h >>> 8) % 56) / 100)
      const ry = (this.worldHeight / 2) * (0.42 + ((h >>> 16) % 56) / 100)
      const tx = clampNumber(Math.round(cx + Math.cos(angle) * rx), 0, this.worldWidth - 1)
      const ty = clampNumber(Math.round(cy + Math.sin(angle) * ry), 0, this.worldHeight - 1)
      path.push({ x: tx * ts + ts / 2, y: ty * ts + ts / 2 })
    }
    const pace = FLYER_PACE[object.type] ?? DEFAULT_FLYER_PACE
    return {
      key: `${object.type}:${object.x}:${object.y}`,
      sprite: this.propSprite(object.type),
      path,
      // A full circuit takes a couple of lazy minutes, not half a minute.
      // The species pace stretches or squeezes that calm base.
      loopMs: (96000 + (hash % 72000)) * pace.loop,
      phase: (hash % 997) / 997,
      // A gentle 1-2px drift over many seconds, so the route never reads
      // as a rigid rail and never buzzes.
      ampX: (1 + (hash % 2)) * pace.amp,
      ampY: (1 + ((hash >>> 4) % 2)) * pace.amp,
      freqX: ((Math.PI * 2) / (14000 + (hash % 6000))) * pace.freq,
      freqY: ((Math.PI * 2) / (12000 + (hash % 5000))) * pace.freq,
      phase2: ((hash >>> 8) % 6283) / 1000
    }
  }

  /* ---------------------------------------------------------------- */
  /* Sprites and raster caches                                         */
  /* ---------------------------------------------------------------- */

  /** A house in its owner's colours: a recoloured roof, maybe mirrored. */
  private styledHouse(type: string, identity: HouseIdentity | undefined): RasterSprite {
    const base = this.propSprite(type)
    const mask = ROOF_MASKS[type]
    if (!identity || !mask) return base
    const style = ROOF_STYLES[identity.roof] ?? ROOF_STYLES[0]!
    const cacheKey = `house:${type}:${identity.roof}:${identity.mirror ? 1 : 0}`
    const cached = this.propCache.get(cacheKey)
    if (cached) return cached
    const frames = base.frames.map((frame) => {
      const palette: Record<string, string> = { ...frame.palette }
      const swap = new Map<string, string>()
      let next = 0x100
      for (const [k, hex] of Object.entries(frame.palette)) {
        const colour = roofColour(hex, mask, style, k)
        if (!colour) continue
        const ch = String.fromCharCode(next++)
        palette[ch] = colour
        swap.set(k, ch)
      }
      const cutoff = Math.round(frame.height * mask.cutoff)
      let rows = frame.rows.map((row, y) => y >= cutoff || swap.size === 0
        ? row
        : [...row].map((c) => swap.get(c) ?? c).join(''))
      if (identity.mirror) rows = rows.map((row) => [...row].reverse().join(''))
      return { ...frame, rows, palette }
    })
    const sprite: RasterSprite = { frames, frameMs: base.frameMs }
    this.propCache.set(cacheKey, sprite)
    return sprite
  }

  private propSprite(type: string): RasterSprite {
    const cached = this.propCache.get(type)
    if (cached) return cached
    const bank = propSprites as unknown as Record<string, unknown>
    const native = this.nativeTile()
    const alias = PROP_ALIASES[type]
    const sprite =
      normalizeSprite(bank[type]) ??
      normalizeSprite(bank[type.charAt(0).toLowerCase() + type.slice(1)]) ??
      (alias !== undefined ? normalizeSprite(bank[alias]) : null) ??
      (type === 'barn'
        ? proceduralBarn(native)
        : type === 'scarecrow'
          ? proceduralScarecrow(native)
          : type === 'fence' || type === 'gate'
            ? proceduralFence(native)
            : makePlaceholderSprite(native, '#8b7d6b', '#c9b998'))
    this.propCache.set(type, sprite)
    return sprite
  }

  private playerSprite(direction: PlayerDirection, actionPose: PlayerActionPose | null = null): RasterSprite {
    const cacheKey = actionPose ? `action:${actionPose}:${direction}` : direction
    const cached = this.playerCache.get(cacheKey)
    if (cached) return cached
    const directional = direction === 'down' ? 'down' : direction === 'up' ? 'up' : 'side'
    const source: unknown = actionPose
      ? playerActionSprites[directional][actionPose]
      : playerSprites[directional]
    const native = this.nativeTile()
    const sprite = normalizeSprite(source) ?? makePlaceholderSprite(native, '#7a5a3e', '#e8c9a0')
    if (direction === 'right') {
      // Side art faces left. Mirror rightward frames at raster time so the
      // authored frame lists remain shared and unchanged.
      const mirrored: RasterSprite = mirrorSprite(sprite)
      this.playerCache.set(cacheKey, mirrored)
      return mirrored
    }
    this.playerCache.set(cacheKey, sprite)
    return sprite
  }

  /** Rasterize a frame into a cached, scaled offscreen canvas; the only per-pixel path. */
  private wallSprites = new Map<unknown, RasterSprite | null>()

  /** One normalized sprite per wall mask, so each rasterizes only once. */
  private wallSprite(bank: Readonly<Record<number, unknown>>, mask: number): RasterSprite | null {
    const source = bank[mask]
    if (!this.wallSprites.has(source)) this.wallSprites.set(source, normalizeSprite(source))
    return this.wallSprites.get(source) ?? null
  }

  private frameCanvas(
    bank: string,
    key: string,
    sprite: RasterSprite,
    index: number,
    mirror = false
  ): HTMLCanvasElement | null {
    const frame = sprite.frames[index] ?? sprite.frames[0]
    if (!frame) return null
    void bank
    void key
    const cacheKey = `${this.spriteScale}:${mirror ? 'm' : 's'}`
    let perFrame = canvasCache.get(frame)
    if (!perFrame) canvasCache.set(frame, (perFrame = new Map()))
    const cached = perFrame.get(cacheKey)
    if (cached) return cached

    const source = document.createElement('canvas')
    source.width = frame.width
    source.height = frame.height
    const sourceCtx = source.getContext('2d')
    if (!sourceCtx) return null
    for (let y = 0; y < frame.height; y++) {
      const row = frame.rows[y] ?? ''
      for (let x = 0; x < frame.width; x++) {
        const color = frame.palette[row.charAt(x)]
        if (!color) continue
        sourceCtx.fillStyle = color
        sourceCtx.fillRect(x, y, 1, 1)
      }
    }

    let out: HTMLCanvasElement = source
    if (mirror || this.spriteScale !== 1) {
      out = document.createElement('canvas')
      out.width = Math.max(1, Math.round(frame.width * this.spriteScale))
      out.height = Math.max(1, Math.round(frame.height * this.spriteScale))
      const outCtx = out.getContext('2d')
      if (!outCtx) return null
      outCtx.imageSmoothingEnabled = false
      if (mirror) {
        outCtx.translate(out.width, 0)
        outCtx.scale(-1, 1)
      }
      outCtx.drawImage(source, 0, 0, out.width, out.height)
    }
    perFrame.set(cacheKey, out)
    return out
  }

  /**
   * One shadow language for the whole world: a small flat dab, slightly
   * wider than the sprite and nudged to the lower right (the light comes
   * from the top left), with a short deeper contact line right at the
   * feet. Flat tones rather than gradient washes — a pixel-art shadow is
   * a crisp dab, not a smudge — and a fence run's pieces overlap their
   * neighbours into one continuous grounded line.
   */
  private drawStructureShadow(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    baseY: number,
    width: number,
    type: string
  ): void {
    const profile = SHADOW_PROFILES[type] ?? DEFAULT_SHADOW_PROFILE
    // `width` is the ground-contact width: the dab hugs it, a touch wider,
    // and tucks up under the base so nothing reads as floating.
    const rx = Math.max(this.tileSize * profile.minRxTiles * 0.6, width * 0.55 + 2)
    const ry = Math.max(2, Math.min(this.tileSize * profile.ryTiles * ROW_COMPRESS, rx * 0.4))
    const cx = Math.round(centerX + Math.max(1, rx * profile.lean * 0.5))
    const cy = Math.round(baseY - ry * 0.15)
    ctx.save()
    // Flat dab: one even tone, no gradient smudge.
    ctx.fillStyle = `rgba(23, 32, 46, ${profile.dabAlpha})`
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    // Short, deeper contact line right at the feet.
    ctx.fillStyle = `rgba(23, 32, 46, ${profile.contactAlpha})`
    ctx.beginPath()
    ctx.ellipse(cx, baseY - 1, rx * profile.coreShare, Math.max(1.5, ry * 0.45), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /* ---------------------------------------------------------------- */
  /* Frame passes                                                      */
  /* ---------------------------------------------------------------- */

  /* ---------------------------------------------------------------- */
  /* Frame passes                                                      */
  /* ---------------------------------------------------------------- */

  /** Bucket every scene entry by its base tile row, once. */
  private ensureSceneRows(): void {
    if (this.sceneRowBuckets) return
    const buckets: SceneEntry[][] = []
    for (const entry of this.staticScene) {
      const row = Math.floor(entry.depth / this.tileSize)
      const bucket = buckets[row] ?? (buckets[row] = [])
      bucket.push(entry)
    }
    this.sceneRowBuckets = buckets
  }

  /** The entries whose base rows can touch this frame's camera span. */
  private sceneRowsForFrame(camY: number): (readonly SceneEntry[])[] {
    this.ensureSceneRows()
    const buckets = this.sceneRowBuckets
    if (!buckets) return []
    const ts = this.tileSize
    // The projected span in world rows, plus enough margin that fringe
    // props still reach the per-entry cull exactly as before.
    const first = Math.max(0, Math.floor(camY / ts) - 4)
    const last = Math.min(
      buckets.length - 1,
      Math.ceil((camY + this.viewHeight / ROW_COMPRESS) / ts) + 4
    )
    const rows: (readonly SceneEntry[])[] = []
    for (let row = first; row <= last; row++) {
      const bucket = buckets[row]
      if (bucket) rows.push(bucket)
    }
    return rows
  }

  private drawShadows(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number): void {
    for (const row of this.sceneRowsForFrame(camY)) {
      for (const entry of row) {
        if (this.hiddenKeys.has(entry.key)) continue
        if (!entry.castsShadow) continue
        // Size and centre the shadow on what really touches the ground.
        const frame = entry.sprite.frames[0]
        const contact = frame ? frameContact(frame) : { left: 0, right: 0 }
        const k = frame ? entry.width / Math.max(1, frame.width) : 1
        const contactW = frame ? (contact.right - contact.left + 1) * k : entry.width
        const worldCx = frame ? entry.x + ((contact.left + contact.right + 1) / 2) * k : entry.x + entry.width / 2
        const cx = this.projectX(worldCx, entry.baseY, camX, camY)
        const cy = this.projectY(entry.baseY, camY)
        if (cx < -this.cullMargin || cx > this.viewWidth + this.cullMargin) continue
        if (cy < -this.cullMargin || cy > this.viewHeight + this.cullMargin) continue
        // One shadow language for every standing thing.
        this.drawStructureShadow(ctx, cx, cy, contactW, entry.type)
      }
    }
    const px = this.projectX(state.player.x, state.player.y, camX, camY)
    const py =
      this.projectY(state.player.y, camY)
    // Afloat, the hull or shell casts no ground shadow: its wake ring stands in.
    const atSea = state.player.riding === true && state.player.afloat === true
    if (!atSea && px >= -this.cullMargin && px <= this.viewWidth + this.cullMargin && py >= -this.cullMargin && py <= this.viewHeight + this.cullMargin) {
      const sprite = this.playerSprite(state.player.direction)
      const base = sprite.frames[0]
      this.drawStructureShadow(ctx, px, py, (base?.width ?? this.tileSize) * this.spriteScale, 'player')
    }
    const companion = state.companion
    if (companion && !companion.aboard) {
      const cx = this.projectX(companion.x, companion.y, camX, camY)
      const cy =
        this.projectY(companion.y, camY)
      if (cx >= -this.cullMargin && cx <= this.viewWidth + this.cullMargin && cy >= -this.cullMargin && cy <= this.viewHeight + this.cullMargin) {
        const sprite = this.catSprite(this.catKind(companion))
        const base = sprite.frames[0]
        this.drawStructureShadow(ctx, cx, cy, (base?.width ?? this.tileSize) * this.spriteScale, 'cat')
      }
    }
  }

  /** Standing props, the player and the fish share one y-sorted pass. */
  private drawScene(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const dynamic: DynamicItem[] = [
      { depth: state.player.y, draw: () => this.drawPlayer(ctx, state, camX, camY, time) },
      ...(state.companion
        ? [{ depth: state.companion.y, draw: () => this.drawCompanion(ctx, state, camX, camY, time) }]
        : []),
      ...(state.roamers ?? []).map((roamer) => ({
        depth: roamer.y,
        draw: () => this.drawRoamer(ctx, roamer, camX, camY)
      })),
      ...(state.enemies ?? []).map((enemy) => ({
        depth: enemy.y,
        draw: () => this.drawEnemy(ctx, enemy, camX, camY, time)
      })),
      ...(state.pickups ?? []).map((pickup) => ({
        depth: pickup.y,
        draw: () => this.drawPickup(ctx, pickup, camX, camY, time)
      })),
      ...(state.crops ?? []).map((crop) => ({
        depth: crop.y,
        draw: () => this.drawCrop(ctx, crop, camX, camY, time)
      })),
      ...this.fishMotions.map((motion) => this.fishItem(ctx, motion, camX, camY, time))
    ].sort((a, b) => a.depth - b.depth)

    let next = 0
    for (const row of this.sceneRowsForFrame(camY)) {
      for (const entry of row) {
        while (next < dynamic.length && dynamic[next].depth <= entry.depth) {
          dynamic[next].draw()
          next++
        }
        this.drawEntry(ctx, entry, camX, camY, time, state.action ?? null, state.effects ?? [])
      }
    }
    while (next < dynamic.length) {
      dynamic[next].draw()
      next++
    }
  }

  /** Water-tinted copies of fish frames, made once per frame canvas. */
  private readonly submergedCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()

  private submergedCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
    const hit = this.submergedCache.get(canvas)
    if (hit) return hit
    const out = document.createElement('canvas')
    out.width = canvas.width
    out.height = canvas.height
    const c = out.getContext('2d')
    if (c) {
      c.imageSmoothingEnabled = false
      c.drawImage(canvas, 0, 0)
      // Seen through water: colours sink toward the water's own blue-green.
      c.globalCompositeOperation = 'source-atop'
      c.fillStyle = 'rgba(30, 100, 140, 0.32)'
      c.fillRect(0, 0, out.width, out.height)
    }
    this.submergedCache.set(canvas, out)
    return out
  }

  /** Lap progress (unbounded; whole numbers are full laps) with darts. */
  private fishProgress(motion: FishMotion, time: number): number {
    const t = time + motion.phase * 1000
    const cruise = t / motion.loopMs
    // Every few seconds a dart: a smoothstep that adds a burst of progress.
    const period = 2600 + (motion.phase * 997) % 2400
    const beat = t / period
    const k = beat - Math.floor(beat)
    const window = 0.16
    const dart = k < window ? (() => { const u = k / window; return u * u * (3 - 2 * u) })() : 1
    return cruise + (Math.floor(beat) + dart) * (0.045 / motion.path.length) * 6
  }

  /** A point on the fish's lap: a smooth curve through the pond waypoints. */
  private fishPoint(motion: FishMotion, progress: number): { x: number; y: number } {
    const path = motion.path
    const n = path.length
    const step = (((progress % 1) + 1) % 1) * n
    const i = Math.floor(step) % n
    const f = step - Math.floor(step)
    const p0 = path[(i - 1 + n) % n]
    const p1 = path[i]
    const p2 = path[(i + 1) % n]
    const p3 = path[(i + 2) % n]
    // Catmull-Rom: no stop at each waypoint, just a continuous glide.
    const cr = (a: number, b: number, c: number, d: number): number =>
      0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f)
    let x = cr(p0.x, p1.x, p2.x, p3.x)
    let y = cr(p0.y, p1.y, p2.y, p3.y)
    // Spread the shoal: each fish swims its own squeezed ring.
    x = motion.cx + (x - motion.cx) * motion.ringScale
    y = motion.cy + (y - motion.cy) * motion.ringScale
    if (!isWaterChar(this.groundChar(Math.floor(x / this.tileSize), Math.floor(y / this.tileSize)))) {
      // The curve bowed over a sandbar: take the straight chord instead,
      // and the waypoint itself (always water) if even that is dry.
      x = motion.cx + (p1.x + (p2.x - p1.x) * f - motion.cx) * motion.ringScale
      y = motion.cy + (p1.y + (p2.y - p1.y) * f - motion.cy) * motion.ringScale
      if (!isWaterChar(this.groundChar(Math.floor(x / this.tileSize), Math.floor(y / this.tileSize)))) {
        return { x: p1.x, y: p1.y }
      }
    }
    return { x, y }
  }

  /**
   * A fish under the surface: a soft, water-tinted shape that drifts deep most
   * of the time, rises now and then until its colours show, and breaks the
   * surface with a widening ring before sinking again.
   */
  private drawSubmergedFish(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    motion: FishMotion,
    cx: number,
    cy: number,
    sx: number,
    sy: number,
    width: number,
    time: number
  ): void {
    // 0 is deep, 1 is just under the skin of the water: a fish surfaces
    // every several seconds, so a pond always shows some colour.
    const swing = 0.5 + 0.5 * Math.sin(time / (1100 + (motion.phase * 211) % 600) + motion.phase * 3.1)
    const rise = swing * swing
    const sink = Math.round((1 - rise) * 2 * this.spriteScale)
    ctx.save()
    // A dark shape on the bed below gives the fish contrast on bright water.
    ctx.globalAlpha = 0.22
    ctx.fillStyle = '#0a2238'
    ctx.beginPath()
    ctx.ellipse(cx + 2, cy + 3 + sink, width * 0.3, Math.max(2, this.tileSize * 0.1 * ROW_COMPRESS), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.72 + rise * 0.28
    ctx.drawImage(this.submergedCanvas(canvas), sx, sy + sink)
    if (rise > 0.3) {
      // Near the top its true colours come through.
      ctx.globalAlpha = Math.min(1, (rise - 0.3) * 1.5)
      ctx.drawImage(canvas, sx, sy + sink)
    }
    ctx.restore()
    if (rise > 0.82) {
      // It kisses the surface: a ring opens and fades.
      const k = (rise - 0.82) / 0.18
      const ry = Math.max(2, this.tileSize * 0.12 * ROW_COMPRESS) * (0.6 + k)
      ctx.save()
      ctx.globalAlpha = 0.5 * (1 - k * 0.6)
      ctx.strokeStyle = '#e8f8ff'
      ctx.lineWidth = Math.max(1, this.spriteScale * 0.6)
      ctx.beginPath()
      ctx.ellipse(cx, cy - 2, width * (0.22 + k * 0.28), ry, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  /** The fish's position and depth for this frame, as a sortable draw item. */
  private fishItem(
    ctx: CanvasRenderingContext2D,
    motion: FishMotion,
    camX: number,
    camY: number,
    time: number
  ): DynamicItem {
    // Where along its lap the fish is: an easy cruise, broken by darts,
    // quick bursts that carry it a good stretch in a moment.
    const progress = this.fishProgress(motion, time)
    const here = this.fishPoint(motion, progress)
    const ahead = this.fishPoint(motion, progress + 0.004)
    const px = here.x
    const py = here.y
    // Face the way it is actually going (the sprite faces left).
    const mirror = ahead.x >= here.x
    const bob = Math.sin(time * 0.003 + motion.phase) * 1.2
    // The tail beats with distance swum: lazy at a cruise, a flurry in a dart.
    const frameCount = Math.max(1, motion.sprite.frames.length)
    const frame = Math.floor(progress * motion.path.length * 6 + motion.phase * 10) % frameCount
    const base = motion.sprite.frames[0]
    const width = (base?.width ?? this.tileSize) * this.spriteScale
    const height = (base?.height ?? this.tileSize) * this.spriteScale

    return {
      depth: py,
      draw: () => {
        const cx = Math.round(this.projectX(px, py, camX, camY))
        const cy = Math.round(this.projectY(py, camY))
        const sx = Math.round(cx - width / 2)
        const sy = Math.round(cy - height / 2 + bob)
        if (sx < -this.cullMargin || sx > this.viewWidth + this.cullMargin) return
        if (sy < -this.cullMargin || sy > this.viewHeight + this.cullMargin) return
        const canvas = this.frameCanvas('prop', motion.key, motion.sprite, frame, mirror)
        if (!canvas) return
        if (!SURFACE_SWIMMERS.has(motion.key.slice(0, motion.key.indexOf(':')))) {
          this.drawSubmergedFish(ctx, canvas, motion, cx, cy, sx, sy, width, time)
          return
        }
        // A faint ripple under the koi ties it to the pond surface.
        ctx.save()
        ctx.globalAlpha = 0.13
        ctx.fillStyle = '#1b2a44'
        ctx.beginPath()
        ctx.ellipse(cx, cy + 2, width * 0.38, Math.max(1.5, this.tileSize * 0.08 * ROW_COMPRESS), 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 0.92
        ctx.drawImage(canvas, sx, sy)
        ctx.restore()
      }
    }
  }

  private drawEntry(
    ctx: CanvasRenderingContext2D,
    entry: SceneEntry,
    camX: number,
    camY: number,
    time: number,
    action: RenderAction | null,
    effects: readonly RenderEffect[] = []
  ): void {
    if (this.hiddenKeys.has(entry.key)) return
    // Ambient hen movement remains draw-only; interaction reactions never
    // alter the footprint, depth, collision, or autopilot position.
    const shuffleX =
      entry.type === 'chicken' ? Math.sin(time * 0.00035 + entry.phase * 0.013 + 1.7) * 2 : 0
    const shuffleY =
      entry.type === 'chicken' ? Math.sin(time * 0.00028 + entry.phase * 0.019 + 4.2) * 1.5 : 0
    const activeAction = action && action.targetKey === entry.key &&
      time >= action.bornAt && time < action.bornAt + action.durationMs &&
      ((TREE_AND_BUSH_TYPES.has(entry.type) && action.kind === 'shake') ||
        (WATER_ACTION_TYPES.has(entry.type) && action.kind === 'drink') ||
        (BUILDING_ACTION_TYPES.has(entry.type) && action.kind === 'open') ||
        (LANTERN_ACTION_TYPES.has(entry.type) && action.kind === 'warm') ||
        (FLARE_ACTION_TYPES.has(entry.type) && action.kind === 'warm') ||
        (ANIMAL_TYPES.has(entry.type) && action.kind === 'pet'))
      ? action
      : null
    const actionProgress = activeAction
      ? clampNumber((time - activeAction.bornAt) / Math.max(1, activeAction.durationMs), 0, 1)
      : 0
    const reactionPulse = activeAction ? Math.sin(actionProgress * Math.PI) : 0
    const wobbleEvent = effects.find((event) => {
      const wobble = event.wobble
      return event.effect === 'shake' && wobble?.key === entry.key &&
        time >= wobble.bornAt && time < wobble.bornAt + wobble.durationMs
    })
    const wobble = TREE_AND_BUSH_TYPES.has(entry.type) ? wobbleEvent?.wobble : null
    const canopyClock = wobble ?? (activeAction && TREE_AND_BUSH_TYPES.has(entry.type)
      ? { bornAt: activeAction.bornAt, durationMs: CANOPY_REACTION_MS }
      : null)
    const canopyProgress = canopyClock
      ? clampNumber((time - canopyClock.bornAt) / Math.max(1, canopyClock.durationMs), 0, 1)
      : 0
    const canopyAngle = canopyClock
      ? Math.sin(canopyProgress * Math.PI * 4) * (1 - canopyProgress) ** 2 * (2 * Math.PI / 180)
      : 0
    const animalReacting = activeAction?.kind === 'pet' && ANIMAL_TYPES.has(entry.type)
    // Every object answers a touch: a quick squash-and-stretch from its feet
    // (big things barely flinch, small things bounce), on top of any
    // family reaction below.
    const popAge = action && action.targetKey === entry.key ? (time - action.bornAt) / 520 : -1
    const pop = popAge >= 0 && popAge < 1 ? Math.sin(popAge * Math.PI * 2) * (1 - popAge) : 0
    const popStrength = entry.height > 96 ? 0.03 : entry.height > 48 ? 0.06 : 0.12
    const animalScaleY = (animalReacting ? 1 - reactionPulse * 0.07 : 1) * (1 - pop * popStrength)
    const popScaleX = 1 + pop * popStrength * 0.6
    const waterReacting = activeAction !== null && WATER_ACTION_TYPES.has(entry.type)
    const waterBob = waterReacting ? Math.round(Math.sin(actionProgress * Math.PI)) : 0
    const buildingNudge = activeAction && BUILDING_ACTION_TYPES.has(entry.type) &&
      activeAction.kind === 'open' &&
      actionProgress > 0 && actionProgress < 0.35
      ? 1
      : 0
    const feetX = Math.round(this.projectX(entry.x + entry.width / 2, entry.baseY, camX, camY) + shuffleX)
    const feetY = Math.round(this.projectY(entry.baseY, camY) + shuffleY)
    const sx = Math.round(feetX - entry.width / 2)
    // The art's lowest opaque pixel lands on the base line; any transparent
    // padding under the sprite's feet is drawn away below it.
    const sink =
      entry.type === 'waterWheel'
        ? WATER_WHEEL_SINK_PX * this.spriteScale
        : entry.type === 'waterWheelHouse'
          ? WATER_WHEEL_HOUSE_SINK_PX * this.spriteScale
          : 0
    const sy = Math.round(feetY - entry.height + entry.basePad + sink + waterBob - buildingNudge)
    if (sx + entry.width < -this.cullMargin || sx > this.viewWidth + this.cullMargin) return
    if (sy + entry.height < -this.cullMargin || sy > this.viewHeight + this.cullMargin) return
    const schedule = this.propSchedule(entry)
    let frame = frameAt(time + entry.phase, schedule)
    if (activeAction && LANTERN_ACTION_TYPES.has(entry.type) && entry.sprite.frames.length > 1 && actionProgress < 0.6) {
      frame = (frame + 1) % entry.sprite.frames.length
    }
    const swap = this.spriteSwaps.get(entry.key)
    const swapSprite = swap ? this.propSprite(swap) : null
    const canvas = swap && swapSprite
      ? this.frameCanvas('prop', swap, swapSprite, frame % Math.max(1, swapSprite.frames.length))
      : this.frameCanvas('prop', entry.type, entry.sprite, frame)
    this.drawLandmarkDressing(ctx, entry, sx, sy)
    if (!canvas) return

    if (canopyClock && canopyAngle !== 0) {
      const trunkTop = Math.round(sy + entry.height * 0.58)
      // The lower trunk is clipped and planted. Only the canopy rotates, by
      // at most two degrees, around the same base point for the full 600ms.
      ctx.save()
      ctx.beginPath()
      ctx.rect(sx - 2, trunkTop, entry.width + 4, feetY - trunkTop + 4)
      ctx.clip()
      ctx.drawImage(canvas, sx, sy, entry.width, entry.height)
      ctx.restore()
      ctx.save()
      ctx.beginPath()
      ctx.rect(sx - 2, sy - 2, entry.width + 4, trunkTop - sy + 2)
      ctx.clip()
      ctx.translate(feetX, feetY)
      ctx.rotate(canopyAngle)
      ctx.translate(-feetX, -feetY)
      ctx.drawImage(canvas, sx, sy, entry.width, entry.height)
      ctx.restore()
    } else if (animalScaleY !== 1) {
      ctx.save()
      ctx.translate(feetX, feetY)
      ctx.scale(popScaleX, animalScaleY)
      ctx.drawImage(canvas, Math.round(-entry.width / 2), Math.round(-entry.height + entry.basePad + sink), entry.width, entry.height)
      ctx.restore()
    } else {
      ctx.drawImage(canvas, sx, sy, entry.width, entry.height)
    }

    if (activeAction && FLARE_ACTION_TYPES.has(entry.type)) {
      this.drawFlareReaction(ctx, sx, sy, entry.width, actionProgress)
    }
    if (waterReacting) this.drawWaterReaction(ctx, sx, sy, entry.width, entry.height, actionProgress)
  }

  private drawFlareReaction(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    width: number,
    progress: number
  ): void {
    const unit = Math.max(1, Math.round(this.spriteScale))
    const pulse = Math.sin(progress * Math.PI)
    const cx = Math.round(sx + width / 2)
    ctx.save()
    ctx.globalAlpha = Math.min(1, 0.35 + pulse)
    ctx.fillStyle = '#ffd77a'
    ctx.fillRect(cx - unit, sy - Math.round((3 + pulse * 4) * unit), 2 * unit, 5 * unit)
    ctx.fillRect(cx - 3 * unit, sy - Math.round((1 + pulse * 3) * unit), 6 * unit, unit)
    ctx.fillStyle = '#fff3bd'
    for (let index = 0; index < 3; index++) {
      const rise = Math.round((4 + progress * 12 + index * 3) * unit)
      const drift = Math.round(Math.sin(progress * Math.PI * 2 + index * 2.1) * 4 * unit)
      ctx.fillRect(cx + drift + (index - 1) * 3 * unit, sy - rise, unit, unit)
    }
    ctx.restore()
  }

  private drawWaterReaction(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    width: number,
    height: number,
    progress: number
  ): void {
    const unit = Math.max(1, Math.round(this.spriteScale))
    const cx = Math.round(sx + width / 2)
    const waterY = Math.round(sy + height * 0.48)
    const radius = (5 + progress * 8) * unit
    ctx.save()
    ctx.globalAlpha = 1 - progress * 0.65
    ctx.strokeStyle = '#d9fbff'
    ctx.lineWidth = unit
    ctx.beginPath()
    ctx.arc(cx, waterY, radius, Math.PI, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    for (let index = 0; index < 3; index++) {
      const angle = Math.PI + (index + 0.5) * Math.PI / 3
      const x = Math.round(cx + Math.cos(angle) * radius)
      const y = Math.round(waterY + Math.sin(angle) * radius)
      ctx.fillRect(x - unit, y, 2 * unit, unit)
      ctx.fillRect(x, y - unit, unit, 2 * unit)
    }
    ctx.restore()
  }

  /**
   * Regional anchors need a surrounding silhouette, not a lone object.
   * These parts are deliberately deterministic and tied to the landmark
   * footprint: changing camera position never makes the composition shuffle.
   */
  private drawLandmarkDressing(ctx: CanvasRenderingContext2D, entry: SceneEntry, sx: number, sy: number): void {
    if (entry.type !== 'dragonDen' && entry.type !== 'volcanoCone' && entry.type !== 'iceCave') return
    const unit = Math.max(1, Math.round(this.spriteScale))
    ctx.save()
    if (entry.type === 'dragonDen') {
      ctx.fillStyle = '#1d1722'
      ctx.fillRect(sx - 18 * unit, sy + entry.height - 16 * unit, 16 * unit, 10 * unit)
      ctx.fillRect(sx + entry.width + 2 * unit, sy + entry.height - 20 * unit, 18 * unit, 14 * unit)
      ctx.fillStyle = '#55415f'
      ctx.fillRect(sx - 14 * unit, sy + entry.height - 23 * unit, 8 * unit, 8 * unit)
      ctx.fillRect(sx + entry.width + 6 * unit, sy + entry.height - 28 * unit, 10 * unit, 8 * unit)
      ctx.fillStyle = '#ed713c'
      const ember = 0
      ctx.fillRect(sx + entry.width * 0.74, sy + entry.height * 0.73 - ember, 3 * unit, 3 * unit)
      ctx.fillRect(sx + entry.width * 0.82, sy + entry.height * 0.68 - ember, 2 * unit, 2 * unit)
    } else if (entry.type === 'volcanoCone') {
      ctx.fillStyle = '#3a2630'
      ctx.fillRect(sx - 24 * unit, sy + entry.height - 14 * unit, 22 * unit, 9 * unit)
      ctx.fillRect(sx + entry.width + 2 * unit, sy + entry.height - 18 * unit, 26 * unit, 13 * unit)
      ctx.fillStyle = '#271c24'
      ctx.fillRect(sx - 16 * unit, sy + entry.height - 22 * unit, 9 * unit, 8 * unit)
      ctx.fillRect(sx + entry.width + 11 * unit, sy + entry.height - 27 * unit, 10 * unit, 9 * unit)
      ctx.fillStyle = '#ffb34e'
      ctx.fillRect(sx + entry.width * 0.44, sy + 6 * unit, 4 * unit, 8 * unit)
    } else {
      ctx.fillStyle = '#a9e8f4'
      ctx.fillRect(sx - 14 * unit, sy + entry.height - 28 * unit, 10 * unit, 24 * unit)
      ctx.fillRect(sx + entry.width + 4 * unit, sy + entry.height - 34 * unit, 11 * unit, 30 * unit)
      ctx.fillStyle = '#efffff'
      ctx.fillRect(sx - 11 * unit, sy + entry.height - 35 * unit, 3 * unit, 18 * unit)
      ctx.fillRect(sx + entry.width + 8 * unit, sy + entry.height - 42 * unit, 3 * unit, 22 * unit)
    }
    ctx.restore()
  }

  private propSchedule(entry: SceneEntry): AnimationFrameSchedule {
    const sharedKey = PROP_SCHEDULES[entry.type]
    // Settled pacing: calm props hold their frames longer than the shared
    // default, so nothing on the farm fidgets.
    const pace = PROP_PACE[entry.type] ?? 1
    const shared = sharedKey ? WORLD_ANIMATION_SCHEDULES[sharedKey] : undefined
    if (shared) {
      return {
        frameCount: Math.min(shared.frameCount, Math.max(1, entry.sprite.frames.length)),
        frameMs: shared.frameMs * pace,
        pingPong: shared.pingPong
      }
    }
    return { frameCount: entry.sprite.frames.length, frameMs: entry.sprite.frameMs * pace }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const behind = state.swing?.direction === 'up'
    if (behind) this.drawSwing(ctx, state, camX, camY, time)
    this.drawPlayerBody(ctx, state, camX, camY, time)
    if (!behind) this.drawSwing(ctx, state, camX, camY, time)
  }

  /** Where the ferry has been lately, in world pixels, for its foaming wake. */
  private ferryWake: { x: number; y: number; t: number }[] = []

  /**
   * A ferry's wake: a fading V of foam left behind as it crosses. The trail
   * is kept here from the player's own positions, so gameplay need only say
   * the player is aboard.
   */
  private drawFerryWake(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number, hullWidth: number): void {
    const wake = this.ferryWake
    const last = wake[wake.length - 1]
    if (!last || Math.hypot(state.player.x - last.x, state.player.y - last.y) > this.tileSize * 0.35) {
      wake.push({ x: state.player.x, y: state.player.y, t: time })
    }
    // A long jump (a new crossing) starts a fresh wake.
    if (last && Math.hypot(state.player.x - last.x, state.player.y - last.y) > this.tileSize * 12) wake.splice(0, wake.length - 1)
    // A still ferry leaves no wake: old foam fades out after a moment.
    while (wake.length > 1 && time - wake[0]!.t > 1600) wake.shift()
    // The wake is measured in tiles behind the boat, not in time, so it
    // reads the same at a crawl and at a brisk crossing.
    const LENGTH = this.tileSize * 9
    const pts: { x: number; y: number; k: number }[] = []
    let run = 0
    let prevX = state.player.x
    let prevY = state.player.y
    pts.push({ x: prevX, y: prevY, k: 0 })
    for (let i = wake.length - 1; i >= 0 && run < LENGTH; i--) {
      const p = wake[i]!
      run += Math.hypot(p.x - prevX, p.y - prevY)
      prevX = p.x
      prevY = p.y
      pts.push({ x: p.x, y: p.y, k: Math.min(1, run / LENGTH) })
    }
    if (pts.length < 2) return
    const screen = pts.map((p) => ({ x: this.projectX(p.x, p.y, camX, camY), y: this.projectY(p.y, camY) + this.spriteScale, k: p.k }))
    ctx.save()
    ctx.lineCap = 'round'
    for (let i = 1; i < screen.length; i++) {
      const a = screen[i - 1]!
      const b = screen[i]!
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
      // Perpendicular to the track: the two arms of the V spread behind.
      const nx = -(b.y - a.y) / len
      const ny = (b.x - a.x) / len
      const fade = 1 - b.k
      const spreadA = hullWidth * (0.16 + a.k * 0.45)
      const spreadB = hullWidth * (0.16 + b.k * 0.45)
      ctx.strokeStyle = `rgba(232, 248, 255, ${(0.7 * fade).toFixed(3)})`
      ctx.lineWidth = Math.max(1, this.spriteScale * (1.4 - b.k * 0.6))
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(a.x + nx * spreadA * 0.5 * side, a.y + ny * spreadA * 0.25 * side)
        ctx.lineTo(b.x + nx * spreadB * 0.5 * side, b.y + ny * spreadB * 0.25 * side)
        ctx.stroke()
      }
      // A churned white seam right behind the stern.
      if (a.k < 0.35) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.45 * (1 - a.k / 0.35)).toFixed(3)})`
        ctx.lineWidth = this.spriteScale * 2
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  private drawPlayerBody(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const action = state.action
    const actionLive = action && time >= action.bornAt && time < action.bornAt + (action.poseMs ?? action.durationMs)
      ? action
      : null
    const pose = state.player.actionPose === true && actionLive && !state.player.sitting
      ? actionPoseForEffect(actionLive.kind)
      : null
    if (state.player.direction === 'left' || state.player.direction === 'right') this.rideSide = state.player.direction
    const mounted = state.player.riding === true && !state.player.swimming
    // In the saddle the rider always faces the way the horse faces.
    const facing: PlayerDirection = mounted ? this.rideSide : state.player.direction
    const sprite = this.playerSprite(facing, pose)
    const count = sprite.frames.length
    if (count === 0) return
    // A seated player holds the rest pose; the sprite drops a touch so the
    // legs read as folded under the body rather than standing on the tile.
    const sitting = state.player.sitting === true
    const rawFrame = sitting || mounted ? 0 : Math.trunc(state.player.frame)
    const frame = ((rawFrame % count) + count) % count
    const base = sprite.frames[frame]
    const canvas = this.frameCanvas(pose ? `player-action:${pose}` : 'player', facing, sprite, frame)
    if (!canvas || !base) return
    const width = base.width * this.spriteScale
    const height = base.height * this.spriteScale
    // Feet projected onto the tilted ground; the sprite itself stays upright,
    // with any transparent padding under the walk frames drawn away.
    const basePad = frameBottomPad(base) * this.spriteScale
    const feetX = Math.round(this.projectX(state.player.x, state.player.y, camX, camY))
    const feetY = Math.round(
      this.projectY(state.player.y, camY)
    )
    const sitDrop = sitting ? 6 * this.spriteScale : 0
    if (state.player.hurt && Math.floor(time / 70) % 2 === 0) return
    if (mounted) {
      const style = RIDE_STYLES[state.player.mount ?? 'horse'] ?? RIDE_STYLES.horse!
      // A water mount hauled over land sits on the ground like any other.
      const ride = style.water && state.player.afloat === false ? { ...style, water: false, sink: 0 } : style
      const horse = this.propSprite(ride.sprite)
      // The horse is painted facing left; the others face right.
      const mirror = ride.facesRight ? this.rideSide === 'left' : this.rideSide === 'right'
      const mountFrame = ride.water || state.player.moving ? Math.floor(time / (ride.water ? 420 : 160)) % Math.max(1, horse?.frames.length ?? 1) : 0
      const hc = horse ? this.frameCanvas('prop', ride.sprite, horse, mountFrame, mirror) : null
      const hf = horse?.frames[mountFrame]
      if (hc && hf) {
        const trot = ride.water
          ? Math.round(Math.sin(time / 380) * this.spriteScale)
          : state.player.moving ? Math.round(Math.abs(Math.sin(time / 90)) * 2 * this.spriteScale) : 0
        const hp = frameBottomPad(hf) * this.spriteScale
        const hx = Math.round(feetX - hc.width / 2)
        const hy = Math.round(feetY - hc.height + hp - trot + (ride.water ? ride.sink * this.spriteScale : 0))
        if (ride.water && state.player.mount === 'ferry') this.drawFerryWake(ctx, state, camX, camY, time, hc.width)
        if (ride.water) {
          // A wake ring spreads on the water instead of a shadow.
          ctx.strokeStyle = 'rgba(224, 246, 255, 0.7)'
          ctx.lineWidth = this.spriteScale
          ctx.beginPath()
          ctx.ellipse(feetX, feetY + this.spriteScale, hc.width * (0.42 + Math.sin(time / 260) * 0.03), 3.5 * this.spriteScale, 0, 0, Math.PI * 2)
          ctx.stroke()
        } else {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
          ctx.beginPath()
          ctx.ellipse(feetX, feetY, hc.width * 0.36, 3 * this.spriteScale, 0, 0, Math.PI * 2)
          ctx.fill()
          if (state.player.moving && Math.floor(time / 120) % 3 === 0) {
            // A puff of dust kicked up behind the hooves.
            const back = this.rideSide === 'left' ? 1 : -1
            ctx.fillStyle = 'rgba(214, 196, 160, 0.38)'
            ctx.beginPath()
            ctx.ellipse(feetX + back * hc.width * 0.42, feetY - this.spriteScale, 3 * this.spriteScale, 2 * this.spriteScale, 0, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        ctx.drawImage(hc, hx, hy)
        // Sit in the saddle: the rider's legs hang behind the mount's back.
        const saddle = Math.round(hc.height * ride.saddle) + trot - (ride.water ? ride.sink * this.spriteScale : 0)
        const sx = Math.round(feetX - width / 2 + (this.rideSide === 'left' ? 3 : -3) * this.spriteScale)
        const sy = Math.round(feetY - height + basePad - saddle)
        const legs = Math.round(height * 0.3)
        ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height - legs / this.spriteScale * (canvas.height / base.height) * 0 - Math.round(canvas.height * 0.3), sx, sy, width, height - legs)
        return
      }
    }
    if (state.player.swimming) {
      // Waist-deep: draw only the top of the sprite, sunk a little, with a ripple.
      const sink = Math.round(height * 0.38)
      const bob = Math.round(Math.sin(time / 300) * this.spriteScale)
      const sx = Math.round(feetX - width / 2)
      const sy = Math.round(feetY - height + basePad + sink + bob)
      ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height - sink, sx, sy, width, height - sink)
      ctx.strokeStyle = 'rgba(220, 245, 255, 0.85)'
      ctx.lineWidth = this.spriteScale
      ctx.beginPath()
      ctx.ellipse(feetX, feetY + bob, width * 0.45 + Math.sin(time / 200) * 2, 3 * this.spriteScale, 0, 0, Math.PI * 2)
      ctx.stroke()
      return
    }
    ctx.drawImage(canvas, Math.round(feetX - width / 2), Math.round(feetY - height + basePad + sitDrop))
  }

  /** An enemy: walk frames, a white hit flash, an hp bar once wounded, a poof on death. */
  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: RenderEnemy, camX: number, camY: number, time: number): void {
    const cx = Math.round(this.projectX(enemy.x, enemy.y, camX, camY))
    const cy = Math.round(this.projectY(enemy.y, camY))
    if (cx < -64 || cx > this.viewWidth + 64 || cy < -64 || cy > this.viewHeight + 96) return
    if (enemy.deadMs !== undefined) {
      // Poof: a puff of smoke rings and sparks.
      const k = enemy.deadMs / 450
      if (k >= 1) return
      ctx.fillStyle = `rgba(240, 236, 255, ${0.8 * (1 - k)})`
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r = 4 + k * 14
        ctx.beginPath()
        ctx.arc(cx + Math.cos(a) * r, cy - 10 + Math.sin(a) * r * 0.6, 3 * (1 - k) + 1, 0, Math.PI * 2)
        ctx.fill()
      }
      return
    }
    const spriteKey = enemy.boss?.sprite ?? enemy.type
    const scale = enemy.boss?.scale ?? 1
    const sprite = this.propSprite(spriteKey)
    if (!sprite || sprite.frames.length === 0) return
    const n = sprite.frames.length
    const frameIndex = ((Math.floor(enemy.frame) % n) + n) % n
    const frame = sprite.frames[frameIndex]
    const canvas = this.frameCanvas('prop', spriteKey, sprite, frameIndex, enemy.direction === 'left')
    if (!canvas || !frame) return
    const w = canvas.width * scale
    const h = canvas.height * scale
    const pad = frameBottomPad(frame) * this.spriteScale * scale
    const lift = enemy.flies ? 14 + Math.round(Math.sin(time / 220 + enemy.x) * 3) : 0
    // Shadow stays on the ground under fliers.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
    ctx.beginPath()
    ctx.ellipse(cx, cy, w * 0.32, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    const dx = Math.round(cx - w / 2)
    const dy = Math.round(cy - h + pad - lift)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(canvas, dx, dy, w, h)
    if (enemy.hurt) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.7
      ctx.drawImage(canvas, dx, dy, w, h)
      ctx.drawImage(canvas, dx, dy, w, h)
      ctx.restore()
    }
    if (enemy.boss) {
      // A gold crown on the boss's head, and a long named health bar.
      const s = Math.max(2, Math.round(this.spriteScale * 2))
      const top = frameTopPad(frame) * this.spriteScale * scale
      const crownY = dy + top - 5 * s
      ctx.fillStyle = '#5a3a08'
      ctx.fillRect(cx - 4 * s - 1, crownY - 1, 8 * s + 2, 4 * s + 2)
      ctx.fillStyle = '#f8d85c'
      ctx.fillRect(cx - 4 * s, crownY + s, 8 * s, 3 * s)
      for (const ox of [-4, -0.5, 3]) ctx.fillRect(cx + ox * s, crownY - s, s, 2 * s)
      ctx.fillStyle = '#ff4a6a'
      ctx.fillRect(cx - 0.5 * s, crownY + 1.5 * s, s, s)
      const bw = 64
      const by = crownY - 14
      ctx.font = 'bold 9px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#1a1020'
      ctx.fillText(enemy.boss.name, cx + 1, by - 3)
      ctx.fillStyle = '#ffd27a'
      ctx.fillText(enemy.boss.name, cx, by - 4)
      ctx.fillStyle = '#1a1020'
      ctx.fillRect(cx - bw / 2 - 1, by - 1, bw + 2, 6)
      ctx.fillStyle = '#f2554a'
      ctx.fillRect(cx - bw / 2, by, Math.max(1, Math.round(bw * enemy.hpFrac)), 4)
      return
    }
    if (enemy.hpFrac < 1) {
      const bw = 18
      const by = dy - 5
      ctx.fillStyle = '#1a1020'
      ctx.fillRect(cx - bw / 2 - 1, by - 1, bw + 2, 4)
      ctx.fillStyle = enemy.hpFrac > 0.5 ? '#6ee05a' : enemy.hpFrac > 0.25 ? '#f2c94a' : '#f2554a'
      ctx.fillRect(cx - bw / 2, by, Math.max(1, Math.round(bw * enemy.hpFrac)), 2)
    }
  }

  private drawPickup(ctx: CanvasRenderingContext2D, pickup: RenderPickup, camX: number, camY: number, time: number): void {
    const cx = Math.round(this.projectX(pickup.x, pickup.y, camX, camY))
    const cy = Math.round(this.projectY(pickup.y, camY))
    const key = pickup.kind === 'coin' ? 'coinPickup' : 'heartPickup'
    const sprite = this.propSprite(key)
    const age = time - pickup.bornAt
    // Pop out in a little arc, then bob.
    const pop = age < 350 ? Math.sin((age / 350) * Math.PI) * 10 : 0
    const bob = Math.round(Math.sin(time / 180 + pickup.x) * 1.5)
    if (age > 11000 && Math.floor(time / 120) % 2 === 0) return
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'
    ctx.fillRect(cx - 3, cy - 1, 6, 2)
    if (!sprite || sprite.frames.length === 0) {
      ctx.fillStyle = pickup.kind === 'coin' ? '#ffd84a' : '#ff5a6a'
      ctx.fillRect(cx - 3, cy - 9 - pop + bob, 6, 6)
      return
    }
    const n = sprite.frames.length
    const fi = Math.floor(time / 120) % n
    const canvas = this.frameCanvas('prop', key, sprite, fi, false)
    if (!canvas) return
    ctx.drawImage(canvas, Math.round(cx - canvas.width / 2), Math.round(cy - canvas.height - 2 - pop + bob))
  }

  /** The sword slash, the dash streak and the floating numbers, over the scene. */
  private drawSwing(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const swing = state.swing
    if (swing) {
      const k = (time - swing.bornAt) / swing.durationMs
      if (k >= 0 && k < 1) {
        const sc = this.spriteScale
        const feetX = this.projectX(swing.x, swing.y, camX, camY)
        const feetY = this.projectY(swing.y, camY)
        // The hand: a little to the facing side, at belt height.
        const side = swing.direction === 'left' ? -1 : swing.direction === 'right' ? 1 : 0
        const hx = Math.round(feetX + side * 4 * sc + (swing.direction === 'down' ? -3 * sc : swing.direction === 'up' ? 3 * sc : 0))
        const hy = Math.round(feetY - 11 * sc)
        const base = swing.direction === 'right' ? 0 : swing.direction === 'down' ? Math.PI / 2 : swing.direction === 'left' ? Math.PI : -Math.PI / 2
        // Wind up high behind the shoulder, finish forward and low.
        const sweep = 2.6
        // Left-facing swings mirror so the blade always arcs over the top first.
        const dir = swing.direction === 'left' ? -1 : 1
        const start = base - 1.7 * dir
        // Fast wind-through, then a short hold at the end of the arc.
        const t = Math.min(1, k / 0.55)
        const eased = 1 - Math.pow(1 - t, 3)
        const head = start + sweep * eased * dir
        const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45
        const reach = 20 * sc
        ctx.save()
        // Trail: a soft band swept behind the blade, brightest at its tip.
        const tail = head - Math.min(sweep * eased, 1.3) * dir
        const a0 = dir > 0 ? tail : head
        const a1 = dir > 0 ? head : tail
        if (a1 - a0 > 0.05) {
          ctx.fillStyle = swing.silver ? `rgba(170, 225, 255, ${0.38 * fade})` : `rgba(255, 240, 200, ${0.34 * fade})`
          ctx.beginPath()
          ctx.arc(hx, hy, reach + 2, a0, a1)
          ctx.arc(hx, hy, 6 * sc, a1, a0, true)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.75 * fade})`
          ctx.lineWidth = sc
          ctx.beginPath()
          ctx.arc(hx, hy, reach + 2, dir > 0 ? Math.max(a0, head - 0.6) : a0, dir > 0 ? a1 : Math.min(a1, head + 0.6))
          ctx.stroke()
        }
        // The sword itself, gripped at the hand.
        const blade = this.swordCanvas(swing.tier ?? (swing.silver ? 'silver' : 'wood'))
        ctx.translate(hx, hy)
        ctx.rotate(head + Math.PI / 2)
        ctx.imageSmoothingEnabled = false
        ctx.globalAlpha = Math.min(1, fade * 1.6)
        // The grip sits on the hand.
        ctx.drawImage(blade, Math.round(-3.5 * sc), -18 * sc, 7 * sc, 22 * sc)
        ctx.restore()
      }
    }
  }

  private rideSide: 'left' | 'right' = 'right'

  /** A carrot plot: sprout, leafy, then ripe with a twinkle. */
  private drawCrop(ctx: CanvasRenderingContext2D, crop: RenderCrop, camX: number, camY: number, time: number): void {
    const cx = Math.round(this.projectX(crop.x, crop.y, camX, camY))
    const cy = Math.round(this.projectY(crop.y, camY))
    if (cx < -32 || cx > this.viewWidth + 32 || cy < -32 || cy > this.viewHeight + 48) return
    const s = this.spriteScale
    // Tilled mound, darker and glinting once watered.
    ctx.fillStyle = crop.wet ? '#33200f' : '#4a2e1a'
    ctx.fillRect(cx - 6 * s, cy - 3 * s, 12 * s, 3 * s)
    ctx.fillStyle = crop.wet ? '#4a3018' : '#6a4428'
    ctx.fillRect(cx - 5 * s, cy - 4 * s, 10 * s, 1 * s)
    if (crop.wet) {
      ctx.fillStyle = '#8ac8f0'
      ctx.fillRect(cx - 4 * s, cy - 2 * s, s, s)
      ctx.fillRect(cx + 3 * s, cy - 3 * s, s, s)
    }
    if (crop.stage === 0) {
      ctx.fillStyle = '#6ac04a'
      ctx.fillRect(cx - 2 * s, cy - 6 * s, s, 2 * s)
      ctx.fillRect(cx + s, cy - 6 * s, s, 2 * s)
      ctx.fillStyle = '#3a8a2a'
      ctx.fillRect(cx - s, cy - 5 * s, 2 * s, s)
      return
    }
    const spriteKey = crop.kind === 'pumpkin' ? 'pumpkinCrop' : 'carrotCrop'
    const sprite = this.propSprite(spriteKey)
    const frame = sprite?.frames[0]
    const canvas = sprite ? this.frameCanvas('prop', spriteKey, sprite, 0) : null
    if (!canvas || !frame) return
    const pad = frameBottomPad(frame) * s
    const w = canvas.width
    const h = canvas.height
    if (crop.stage === 1) {
      // Leafy: only the lower part of the grown plant shows.
      const part = Math.round(h * 0.55)
      ctx.drawImage(canvas, 0, h - part, w, part, cx - w / 2, cy - part + pad - 2 * s, w, part)
      return
    }
    ctx.drawImage(canvas, cx - w / 2, cy - h + pad - 2 * s)
    if (Math.floor(time / 400 + crop.x) % 4 === 0) {
      ctx.fillStyle = '#fff8c8'
      ctx.fillRect(cx + 4 * s, cy - h + pad, s, s)
    }
  }

  private swordCache = new Map<SwordTier, HTMLCanvasElement>()
  /** A 7x22 pixel sword pointing up, grip at the bottom. */
  private swordCanvas(tier: SwordTier): HTMLCanvasElement {
    const cached = this.swordCache.get(tier)
    if (cached) return cached
    const rows = [
      '...o...',
      '..oWo..',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      '.oWLMo.',
      'ooGGGoo',
      'oGGGGGo',
      'ogggggo',
      '..oHo..',
      '..oho..',
      '..oHo..',
      '.oPPPo.',
      '..ooo..'
    ]
    const PALETTES: Record<SwordTier, Record<string, string>> = {
      wood: { o: '#2a160a', W: '#f2d8a4', L: '#c9a066', M: '#8a6234', G: '#c98a4a', g: '#6e3a1c', H: '#7a5128', h: '#52331b', P: '#dca830' },
      iron: { o: '#1a1c22', W: '#e4e8ee', L: '#a8aeb8', M: '#6e7480', G: '#8a8f9a', g: '#4e525c', H: '#6a4426', h: '#4a2c18', P: '#8a8f9a' },
      steel: { o: '#14161c', W: '#ffffff', L: '#d4dce8', M: '#8e9aac', G: '#f8d85c', g: '#a8771c', H: '#5a2a1a', h: '#3a1a10', P: '#d83c3a' },
      silver: { o: '#1e2738', W: '#ffffff', L: '#d6e4f2', M: '#8ea2bc', G: '#f8d85c', g: '#a8771c', H: '#3a6ad0', h: '#22408a', P: '#4d9cff' }
    }
    const pal = PALETTES[tier]
    const c = document.createElement('canvas')
    c.width = 7
    c.height = 22
    const g = c.getContext('2d')!
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = pal[row.charAt(x)]
        if (!col) continue
        g.fillStyle = col
        g.fillRect(x, y, 1, 1)
      }
    })
    this.swordCache.set(tier, c)
    return c
  }

  private drawCombatOverlay(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const dash = state.dash
    if (dash) {
      const k = (time - dash.bornAt) / 380
      if (k >= 0 && k < 1) {
        const fx = this.projectX(dash.fromX, dash.fromY, camX, camY)
        const fy = this.projectY(dash.fromY, camY) - 12
        const tx = this.projectX(dash.toX, dash.toY, camX, camY)
        const ty = this.projectY(dash.toY, camY) - 12
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 14; i++) {
          const t = i / 14
          const x = fx + (tx - fx) * t
          const y = fy + (ty - fy) * t + Math.sin(i * 2.1) * 5
          ctx.fillStyle = `rgba(150, 240, 255, ${(1 - k) * t * 0.9})`
          ctx.fillRect(Math.round(x), Math.round(y), 3, 3)
        }
        ctx.strokeStyle = `rgba(200, 250, 255, ${0.6 * (1 - k)})`
        ctx.lineWidth = 6 * (1 - k)
        ctx.beginPath()
        ctx.moveTo(fx, fy)
        ctx.lineTo(tx, ty)
        ctx.stroke()
        ctx.restore()
      }
    }
    const s0 = this.spriteScale
    const cook = state.cooking
    if (cook) {
      // A pan over the fire: sizzling food, sparks and rising steam, and a progress bar.
      const k = Math.min(1, (time - cook.bornAt) / cook.durationMs)
      const x = Math.round(this.projectX(cook.x, cook.y, camX, camY))
      const y = Math.round(this.projectY(cook.y, camY) - 14 * s0)
      ctx.fillStyle = '#1e1a22'
      ctx.beginPath()
      ctx.ellipse(x, y, 8 * s0, 3 * s0, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(x + 7 * s0, y - s0, 7 * s0, 2 * s0)
      ctx.fillStyle = k < 0.5 ? '#c8a070' : '#a8642c'
      ctx.beginPath()
      ctx.ellipse(x - s0, y - s0, 5 * s0, 1.8 * s0, 0, 0, Math.PI * 2)
      ctx.fill()
      for (let i = 0; i < 6; i++) {
        const t = ((time / 500 + i / 6) % 1)
        const sx = x + Math.sin(i * 2.3 + time / 300) * 6 * s0
        ctx.fillStyle = `rgba(235, 235, 245, ${0.55 * (1 - t)})`
        ctx.beginPath()
        ctx.arc(sx, y - 4 * s0 - t * 18 * s0, (1.5 + t * 2.5) * s0, 0, Math.PI * 2)
        ctx.fill()
        if (i % 2 === 0) {
          ctx.fillStyle = '#ffd86a'
          ctx.fillRect(Math.round(x + Math.cos(time / 90 + i) * 5 * s0), Math.round(y - 2 * s0 - Math.abs(Math.sin(time / 120 + i)) * 4 * s0), s0, s0)
        }
      }
      const bw = 22 * s0
      ctx.fillStyle = '#1a1020'
      ctx.fillRect(x - bw / 2 - 1, y - 30 * s0 - 1, bw + 2, 3 * s0 + 2)
      ctx.fillStyle = '#ffb24a'
      ctx.fillRect(x - bw / 2, y - 30 * s0, Math.round(bw * k), 3 * s0)
    }
    const eatFx = state.eating
    if (eatFx) {
      // Crumbs tumbling from the hero's mouth.
      const k = (time - eatFx.bornAt) / 700
      const px = this.projectX(state.player.x, state.player.y, camX, camY)
      const py = this.projectY(state.player.y, camY) - 20 * s0
      for (let i = 0; i < 7; i++) {
        const a = i * 1.7
        ctx.fillStyle = i % 2 ? '#e8b060' : '#c07a34'
        ctx.globalAlpha = Math.max(0, 1 - k)
        ctx.fillRect(Math.round(px + Math.cos(a) * (3 + k * 8) * s0), Math.round(py + k * k * 14 * s0 + Math.sin(a) * 2 * s0), s0, s0)
      }
      ctx.globalAlpha = 1
    }
    if (state.player.tired && !state.player.riding) {
      // Sleepy z's drifting off the head.
      const t = (time % 2400) / 2400
      const px = this.projectX(state.player.x, state.player.y, camX, camY) + 6 * s0 + t * 8 * s0
      const py = this.projectY(state.player.y, camY) - 34 * s0 - t * 14 * s0
      ctx.globalAlpha = Math.sin(t * Math.PI)
      ctx.font = `bold ${8 + Math.round(t * 4)}px monospace`
      ctx.fillStyle = '#c8d4ff'
      ctx.textAlign = 'center'
      ctx.fillText('z', px, py)
      ctx.globalAlpha = 1
    }
    const fishing = state.fishing
    if (fishing) {
      const s = this.spriteScale
      const px = this.projectX(state.player.x, state.player.y, camX, camY)
      const py = this.projectY(state.player.y, camY)
      const side = state.player.direction === 'left' ? -1 : state.player.direction === 'right' ? 1 : 0
      const tipX = px + side * 10 * s + (side === 0 ? 6 * s : 0)
      const tipY = py - 26 * s
      const bx = this.projectX(fishing.x, fishing.y, camX, camY)
      const dip = fishing.bite ? 2 * s : Math.round(Math.sin(time / 260) * s)
      const by = this.projectY(fishing.y, camY) + dip
      // The rod.
      ctx.strokeStyle = '#6a4426'
      ctx.lineWidth = 2 * s
      ctx.beginPath()
      ctx.moveTo(px + side * 3 * s, py - 12 * s)
      ctx.lineTo(tipX, tipY)
      ctx.stroke()
      // The line, sagging.
      ctx.strokeStyle = 'rgba(240, 240, 240, 0.8)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      ctx.quadraticCurveTo((tipX + bx) / 2, Math.max(tipY, by) + 10 * s, bx, by - 2 * s)
      ctx.stroke()
      // Ripples, then the float.
      const ring = ((time - fishing.castAt) % 1400) / 1400
      ctx.strokeStyle = `rgba(230, 250, 255, ${(fishing.bite ? 0.9 : 0.5) * (1 - ring)})`
      ctx.beginPath()
      ctx.ellipse(bx, by, (3 + ring * (fishing.bite ? 10 : 6)) * s, (1 + ring * 2.5) * s, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(Math.round(bx - s), Math.round(by - 3 * s), 2 * s, 2 * s)
      ctx.fillStyle = '#e83a3a'
      ctx.fillRect(Math.round(bx - s), Math.round(by - s), 2 * s, 2 * s)
      if (fishing.bite) {
        const t = Math.max(2, Math.round(s * 2))
        const ex = Math.round(px)
        const ey = Math.round(py - 40 * s - 6 * t)
        ctx.fillStyle = '#2a1608'
        ctx.fillRect(ex - 3 * t, ey - t, 6 * t, 10 * t)
        ctx.fillStyle = '#ffd23a'
        ctx.fillRect(ex - t, ey, 2 * t, 5 * t)
        ctx.fillRect(ex - t, ey + 6 * t, 2 * t, 2 * t)
      }
    }
    for (const m of state.markers ?? []) {
      // A bouncing gold ! (quest on offer) or green ? (ready to hand in).
      const x = Math.round(this.projectX(m.x, m.y, camX, camY))
      const s = Math.max(2, Math.round(this.spriteScale * 2))
      const y = Math.round(this.projectY(m.y, camY) - 30 * this.spriteScale - 12 * s + Math.sin(time / 200 + m.x) * 2 * s)
      if (x < -20 || x > this.viewWidth + 20 || y < -20 || y > this.viewHeight + 40) continue
      ctx.fillStyle = '#2a1608'
      ctx.fillRect(x - 3 * s, y - s, 6 * s, 10 * s)
      ctx.fillStyle = m.kind === '?' ? '#7cf05a' : '#ffd23a'
      if (m.kind === '!') {
        ctx.fillRect(x - s, y, 2 * s, 5 * s)
        ctx.fillRect(x - s, y + 6 * s, 2 * s, 2 * s)
      } else {
        ctx.fillRect(x - 2 * s, y, 4 * s, s)
        ctx.fillRect(x + s, y + s, s, 2 * s)
        ctx.fillRect(x - s, y + 3 * s, 2 * s, s)
        ctx.fillRect(x - s, y + 4 * s, s, s)
        ctx.fillRect(x - s, y + 6 * s, s, 2 * s)
      }
    }
    for (const b of state.projectiles ?? []) {
      const x = this.projectX(b.x, b.y, camX, camY)
      const y = this.projectY(b.y, camY)
      const sc = Math.max(2, Math.round(this.spriteScale * 2))
      if (b.kind === 'orb') {
        // A cursed orb: a violet core in a pulsing glow.
        const pulse = 1 + Math.sin(time / 60) * 0.2
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = 'rgba(170, 90, 255, 0.35)'
        ctx.beginPath()
        ctx.arc(x, y, 5 * sc * pulse, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        ctx.fillStyle = '#e6ccff'
        ctx.fillRect(Math.round(x - sc * 1.5), Math.round(y - sc * 1.5), sc * 3, sc * 3)
        ctx.fillStyle = '#8a3cff'
        ctx.fillRect(Math.round(x - sc * 0.5), Math.round(y - sc * 0.5), sc, sc)
        continue
      }
      if (b.kind === 'knife' || b.kind === 'shard') {
        // A thrown knife (steel) or a flung crystal shard (icy cyan), pointed along its flight.
        const knife = b.kind === 'knife'
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
        ctx.fillRect(Math.round(x - 2 * sc), Math.round(y + 6 * sc), 4 * sc, sc)
        ctx.save()
        ctx.translate(Math.round(x), Math.round(y))
        ctx.rotate(Math.atan2(b.vy, b.vx))
        ctx.fillStyle = knife ? '#2a2420' : '#1a4a6a'
        ctx.fillRect(-4 * sc, -1.5 * sc, 8 * sc, 3 * sc)
        ctx.fillStyle = knife ? '#d8dce4' : '#9ef4ff'
        ctx.fillRect(-1 * sc, -0.5 * sc, 4 * sc, sc)
        ctx.fillStyle = knife ? '#7a4a2a' : '#e8ffff'
        ctx.fillRect(-3 * sc, -0.5 * sc, 2 * sc, sc)
        ctx.restore()
        continue
      }
      if (b.kind === 'shot') {
        // A pistol ball: dark lead with a hot spark trailing it.
        ctx.fillStyle = 'rgba(255, 170, 60, 0.5)'
        ctx.fillRect(Math.round(x - b.vx * sc * 0.6 - sc), Math.round(y - b.vy * sc * 0.6 - sc), 2 * sc, 2 * sc)
        ctx.fillStyle = '#1e1e24'
        ctx.fillRect(Math.round(x - sc * 1.5), Math.round(y - sc * 1.5), sc * 3, sc * 3)
        ctx.fillStyle = '#8a8a96'
        ctx.fillRect(Math.round(x - sc * 0.5), Math.round(y - sc * 0.5), sc, sc)
        continue
      }
      // A spinning bone with a little shadow under its flight.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
      ctx.fillRect(Math.round(x - 3 * sc), Math.round(y + 7 * sc), 6 * sc, 2 * sc)
      ctx.save()
      ctx.translate(Math.round(x), Math.round(y))
      ctx.rotate(Math.floor((time - b.bornAt) / 70) * (Math.PI / 4))
      ctx.fillStyle = '#3e3830'
      ctx.fillRect(-4 * sc, -1.5 * sc, 8 * sc, 3 * sc)
      ctx.fillStyle = '#efe8d2'
      ctx.fillRect(-3 * sc, -0.5 * sc, 6 * sc, sc)
      ctx.fillRect(-4 * sc, -1.5 * sc, 2 * sc, 3 * sc)
      ctx.fillRect(2 * sc, -1.5 * sc, 2 * sc, 3 * sc)
      ctx.restore()
    }
    for (const f of state.floaters ?? []) {
      const age = (time - f.bornAt) / 900
      if (age < 0 || age > 1) continue
      const x = Math.round(this.projectX(f.x, f.y, camX, camY))
      const y = Math.round(this.projectY(f.y, camY) - age * 18)
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = `rgba(20, 10, 20, ${1 - age})`
      ctx.fillText(f.text, x + 1, y + 1)
      ctx.globalAlpha = 1 - age
      ctx.fillStyle = f.color
      ctx.fillText(f.text, x, y)
      ctx.globalAlpha = 1
    }
  }

  /** The companion's sprite set for a pose; bank art is normalized once. */
  private catSprite(kind: 'walk' | 'sit' | 'stare'): RasterSprite {
    const cached = this.catCache.get(kind)
    if (cached) return cached
    const sprite =
      normalizeSprite(catSprites[kind]) ?? makePlaceholderSprite(this.nativeTile(), '#c97a3a', '#f2e2c4')
    this.catCache.set(kind, sprite)
    return sprite
  }

  /** Walk frames while moving; sit or stare frames while idle. */
  private catKind(companion: RenderCompanionState): 'walk' | 'sit' | 'stare' {
    if (companion.moving) return 'walk'
    return companion.staring ? 'stare' : 'sit'
  }

  /**
   * The cat companion, drawn exactly like the player: feet projected onto
   * the tilted ground, sprite upright, mirrored for rightward travel, and
   * the art's transparent bottom padding drawn away so her paws land on
   * the base line.
   */
  /** One roaming NPC drawn at its animated position, base-anchored like every standing thing. */
  private drawRoamer(ctx: CanvasRenderingContext2D, roamer: RenderRoamer, camX: number, camY: number): void {
    const cx = Math.round(this.projectX(roamer.x, roamer.y, camX, camY))
    const cy = Math.round(this.projectY(roamer.y, camY))
    const sprite = this.propSprite(roamer.type)
    if (!sprite || sprite.frames.length === 0) return
    const frameIndex = ((roamer.frame % sprite.frames.length) + sprite.frames.length) % sprite.frames.length
    const frame = sprite.frames[frameIndex]
    if (!frame) return
    const mirror = roamer.direction === 'left'
    const canvas = this.frameCanvas('prop', roamer.type, sprite, frameIndex, mirror)
    if (!canvas) return
    const w = canvas.width
    const h = canvas.height
    if (cx + w < -this.cullMargin || cx - w > this.viewWidth + this.cullMargin) return
    if (cy + h < -this.cullMargin || cy - h > this.viewHeight + this.cullMargin) return
    // Feet on the ground: drop the sprite's transparent bottom rows, and
    // bob a pixel on alternate steps so a single-frame sprite still walks.
    const pad = frameBottomPad(frame) * this.spriteScale
    const bob = roamer.moving && Math.floor(roamer.frame) % 2 === 1 ? -this.spriteScale : 0
    this.drawStructureShadow(ctx, cx, cy, w * 0.8, roamer.type)
    ctx.drawImage(canvas, Math.round(cx - w / 2), Math.round(cy - h + pad + bob))
  }

  private drawCompanion(ctx: CanvasRenderingContext2D, state: RenderState, camX: number, camY: number, time: number): void {
    const companion = state.companion
    if (!companion || companion.aboard) return
    const kind = this.catKind(companion)
    const sprite = this.catSprite(kind)
    const count = sprite.frames.length
    if (count === 0) return
    const rawFrame = Math.trunc(companion.frame)
    const frame = ((rawFrame % count) + count) % count
    const base = sprite.frames[frame]
    if (!base) return
    const canvas = this.frameCanvas('cat', kind, sprite, frame, companion.direction === 'right')
    if (!canvas) return
    const width = base.width * this.spriteScale
    const height = base.height * this.spriteScale
    const basePad = frameBottomPad(base) * this.spriteScale
    const feetX = Math.round(this.projectX(companion.x, companion.y, camX, camY))
    const feetY = Math.round(
      this.projectY(companion.y, camY)
    )
    const action = state.action
    const petting = action && action.kind === 'pet' && action.targetKey === 'cat' &&
      time >= action.bornAt && time < action.bornAt + action.durationMs
    const progress = petting && action
      ? clampNumber((time - action.bornAt) / Math.max(1, action.durationMs), 0, 1)
      : 0
    const scaleY = petting ? 1 - Math.sin(progress * Math.PI) * 0.08 : 1
    if (scaleY === 1) {
      ctx.drawImage(canvas, Math.round(feetX - width / 2), Math.round(feetY - height + basePad))
    } else {
      ctx.save()
      ctx.translate(feetX, feetY)
      ctx.scale(1, scaleY)
      ctx.drawImage(canvas, Math.round(-width / 2), Math.round(-height + basePad))
      ctx.restore()
    }
    if (state.catBubble) this.drawCatBubble(ctx, state.catBubble, feetX, Math.round(feetY - height + basePad), time)
  }

  /** A little thought bubble over Willow's head, bobbing gently. */
  private drawCatBubble(ctx: CanvasRenderingContext2D, bubble: RenderCatBubble, x: number, top: number, time: number): void {
    // Whole pixels, a touch bigger than the sprites so it reads at a glance.
    const s = Math.max(2, Math.round(this.spriteScale * 1.6))
    const age = time - bubble.bornAt
    const pop = Math.min(1, age / 160)
    const bob = Math.round(Math.sin(time / 320) * s)
    const w = 11 * s
    const h = 9 * s
    const bx = Math.round(x - w / 2)
    const by = Math.round(top - h - 3 * s + bob - (1 - pop) * 4 * s)
    const ink = '#2c2416'
    const paper = bubble.kind === 'hiss' ? '#ffe2d8' : '#fffaf0'
    ctx.globalAlpha = pop
    // Bubble with rounded pixel corners and a tail.
    ctx.fillStyle = ink
    ctx.fillRect(bx + s, by, w - 2 * s, h)
    ctx.fillRect(bx, by + s, w, h - 2 * s)
    ctx.fillRect(Math.round(x - s), by + h, 2 * s, s)
    ctx.fillRect(Math.round(x - s / 2), by + h + s, s, s)
    ctx.fillStyle = paper
    ctx.fillRect(bx + 2 * s, by + s, w - 4 * s, h - 2 * s)
    ctx.fillRect(bx + s, by + 2 * s, w - 2 * s, h - 4 * s)
    const ICONS: Record<RenderCatBubble['kind'], { rows: string[]; colours: Record<string, string> }> = {
      heart: { rows: ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], colours: { r: '#e8455a' } },
      love: { rows: ['.p.p.', 'ppppp', 'ppppp', '.ppp.', '..p..'], colours: { p: '#ff8ab0' } },
      fish: { rows: ['.....', '.bbb.b', 'bwbbbb', '.bbb.b', '.....'], colours: { b: '#4a8ac8', w: '#ffffff' } },
      gift: { rows: ['.y.y.', 'rryrr', 'rryrr', 'rryrr', '.....'], colours: { r: '#d84a3a', y: '#ffd24a' } },
      sense: { rows: ['..y..', '..y..', '..y..', '.....', '..y..'], colours: { y: '#e0a020' } },
      hiss: { rows: ['r...r', '.r.r.', '..r..', '.r.r.', 'r...r'], colours: { r: '#c8302a' } }
    }
    const icon = ICONS[bubble.kind]
    const ix = Math.round(x - 2.5 * s)
    const iy = by + 2 * s
    icon.rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const c = icon.colours[row.charAt(rx)]
        if (!c) continue
        ctx.fillStyle = c
        ctx.fillRect(ix + rx * s, iy + ry * s, s, s)
      }
    })
    // Treasure: a small arrow beside the bubble, pointing the way.
    if (bubble.kind === 'sense' && (bubble.dx || bubble.dy)) {
      const len = Math.hypot(bubble.dx ?? 0, bubble.dy ?? 0) || 1
      const ux = (bubble.dx ?? 0) / len
      const uy = (bubble.dy ?? 0) / len
      const ax = Math.round(x + ux * (w * 0.9))
      const ay = Math.round(by + h / 2 + uy * (h * 0.9))
      ctx.fillStyle = ink
      for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(ax - ux * i * s) - s, Math.round(ay - uy * i * s) - s, 2 * s, 2 * s)
      ctx.fillStyle = '#ffd24a'
      ctx.fillRect(ax - s / 2, ay - s / 2, s, s)
    }
    ctx.globalAlpha = 1
  }

  /**
   * Bugs fly above the sorted scene, following long eased waypoint loops
   * across the map. A small sinusoid rides on the interpolated waypoint so
   * the flight never reads as a rigid rail; the sprite mirrors with the
   * east/west leg and keeps the same lazy bob as the fish.
   */
  private drawButterflies(ctx: CanvasRenderingContext2D, camX: number, camY: number, time: number): void {
    if (this.butterflies.length === 0) return
    const items = this.butterflies
      .map((motion) => {
        const n = motion.path.length
        const cycle = (time / motion.loopMs + motion.phase) % 1
        const step = cycle * n
        const index = Math.floor(step) % n
        const nextIndex = (index + 1) % n
        const frac = step - Math.floor(step)
        // Smooth in and out of each waypoint, like the fish ring.
        const ease = frac * frac * (3 - 2 * frac)
        const from = motion.path[index]
        const to = motion.path[nextIndex]
        const px =
          from.x +
          (to.x - from.x) * ease +
          motion.ampX * Math.sin(time * motion.freqX + motion.phase2)
        const py =
          from.y +
          (to.y - from.y) * ease +
          motion.ampY * Math.sin(time * motion.freqY + motion.phase)
        return { motion, from, to, px, py }
      })
      .sort((a, b) => a.py - b.py)
    for (const { motion, from, to, px, py } of items) {
      // A slow vertical breathing, not a nervous jitter.
      const bob = Math.sin(time * 0.0012 + motion.phase) * 1.5
      // Sprite faces left; flip it whenever it travels right.
      const mirror = to.x >= from.x
      const frame = frameAt(time + motion.phase * 900, this.butterflySchedule)
      const base = motion.sprite.frames[0]
      const scale = FLYER_DRAW_SCALE[motion.key.split(':')[0]] ?? { w: 1, h: 1 }
      const width = (base?.width ?? this.tileSize) * this.spriteScale * scale.w
      const height = (base?.height ?? this.tileSize) * this.spriteScale * scale.h
      const cx = Math.round(this.projectX(px, py, camX, camY))
      const cy = Math.round(this.projectY(py, camY))
      const sx = Math.round(cx - width / 2)
      const sy = Math.round(cy - height / 2 + bob)
      if (sx < -this.cullMargin || sx > this.viewWidth + this.cullMargin) continue
      if (sy < -this.cullMargin || sy > this.viewHeight + this.cullMargin) continue
      const canvas = this.frameCanvas('prop', motion.key, motion.sprite, frame, mirror)
      if (canvas) ctx.drawImage(canvas, sx, sy, width, height)
    }
  }

  /**
   * Short-lived pixel bursts: hearts, sparkles, leaves and berries. Each is a
   * handful of fillRects in projected world space, so the pass costs almost
   * nothing and needs no assets. Effects age out on the same clock as the
   * rest of the scene and fade as they go.
   */
  private drawEffects(
    ctx: CanvasRenderingContext2D,
    effects: readonly RenderEffect[],
    camX: number,
    camY: number,
    time: number
  ): void {
    if (effects.length === 0) return
    const unit = Math.max(1, Math.round(this.spriteScale))
    ctx.save()
    for (const effect of effects) {
      const clock = effect.wobble ?? effect
      const duration = Math.max(1, clock.durationMs)
      const progress = (time - clock.bornAt) / duration
      if (progress < 0 || progress >= 1) continue
      const cx = Math.round(this.projectX(effect.x, effect.y, camX, camY))
      const cy = Math.round(this.projectY(effect.y, camY))
      if (cx < -this.cullMargin || cx > this.viewWidth + this.cullMargin) continue
      if (cy < -this.cullMargin || cy > this.viewHeight + this.cullMargin) continue
      const eased = 1 - (1 - progress) * (1 - progress) * (1 - progress)
      const fade = 1 - progress
      ctx.globalAlpha = fade
      if (effect.kind === 'heart') {
        // Paired hearts rise at separate heights and flutter apart as they fade.
        const heartCount = effect.burst === 'large' ? 4 : 2
        ctx.fillStyle = '#ff8fa8'
        for (let i = 0; i < heartCount; i++) {
          const side = i % 2 === 0 ? -1 : 1
          const pair = Math.floor(i / 2)
          const flutter = Math.round(Math.sin(progress * Math.PI * 4 + i * 1.7) * 3 * (1 - progress))
          const x = cx + (side * (4 + pair * 3) + flutter) * unit
          const y = cy - pair * 5 * unit - Math.round((24 + pair * 7) * eased) * unit
          ctx.fillRect(x - 3 * unit, y, 2 * unit, 2 * unit)
          ctx.fillRect(x + unit, y, 2 * unit, 2 * unit)
          ctx.fillRect(x - 2 * unit, y + 2 * unit, 4 * unit, 2 * unit)
          ctx.fillRect(x - unit, y + 4 * unit, 2 * unit, unit)
        }
      } else if (effect.kind === 'sparkle') {
        // Four four-point stars burst outward on separate diagonals.
        const arm = Math.max(unit, Math.round((3 - progress * 2) * unit))
        for (let i = 0; i < 4; i++) {
          const angle = Math.PI * 0.25 + i * Math.PI * 0.5
          const distance = Math.round((7 + i * 2) * eased) * unit
          const x = cx + Math.round(Math.cos(angle) * distance)
          const y = cy + Math.round(Math.sin(angle) * distance)
          ctx.fillStyle = i % 2 === 0 ? '#fff2c8' : '#ffd58a'
          ctx.fillRect(x - arm, y, arm * 2 + unit, unit)
          ctx.fillRect(x, y - arm, unit, arm * 2 + unit)
          ctx.fillRect(x - unit, y - unit, 3 * unit, 3 * unit)
        }
      } else if (effect.kind === 'leaf') {
        // A small burst of leaves falls at staggered heights with a dying sway.
        for (let i = 0; i < 5; i++) {
          const sway = Math.round(Math.sin(progress * Math.PI * (2 + i * 0.25) + i) * 4 * (1 - progress))
          const x = cx + ((i - 2) * 3 + sway) * unit
          const y = cy - (i % 3) * 4 * unit + Math.round((18 + i * 3) * eased) * unit
          ctx.fillStyle = i % 2 === 0 ? '#7fbf6a' : '#a8d47a'
          ctx.fillRect(x, y, unit, unit)
          ctx.fillRect(x - unit, y + unit, 3 * unit, unit)
          ctx.fillRect(x, y + 2 * unit, unit, unit)
          ctx.fillStyle = '#d4e89a'
          ctx.fillRect(x, y + unit, unit, unit)
        }
      } else {
        // Berries drop with the same eased travel as the other bursts.
        const y = cy + Math.round(12 * eased) * unit
        ctx.fillStyle = '#a83e6e'
        ctx.fillRect(cx - unit, y, 2 * unit, 2 * unit)
        ctx.fillStyle = '#d06a96'
        ctx.fillRect(cx - unit, y, unit, unit)
      }
    }
    ctx.restore()
  }

  /** Action-specific accents; target bodies react in their own draw pass. */
  /**
   * The princess answers: shutters swing open, she rises onto her balcony
   * and waves, drops a rose that tumbles to the foot of the tower, hearts
   * drift up, and at the end she withdraws and the shutters close.
   */
  private drawPrincessScene(
    ctx: CanvasRenderingContext2D,
    t: number,
    total: number,
    towerX: number,
    towerTop: number,
    towerH: number,
    towerBase: number
  ): void {
    const ease = (v: number): number => {
      const c = clampNumber(v, 0, 1)
      return c * c * (3 - 2 * c)
    }
    const k = towerH / 96 // screen px per tower art px
    const winX = towerX + 0.5 * k
    const winTop = towerTop + 35 * k
    const winH = 10 * k
    const winW = 9 * k
    const ledgeY = towerTop + 43 * k
    const open = ease(t / 500) * (1 - ease((t - (total - 700)) / 450))
    const rise = ease((t - 350) / 650) * (1 - ease((t - (total - 1300)) / 600))

    // Warm light spilling from the room.
    if (open > 0) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const glow = ctx.createRadialGradient(winX, winTop + winH / 2, 0, winX, winTop + winH / 2, 26 * k)
      glow.addColorStop(0, `rgba(255, 200, 110, ${0.42 * open})`)
      glow.addColorStop(1, 'rgba(255, 200, 110, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(winX - 26 * k, winTop - 20 * k, 52 * k, 52 * k)
      ctx.restore()
    }

    // The princess rising from behind the balcony rail.
    const figure = this.propSprite('princess')
    const index = Math.floor(t / 380) % Math.max(1, figure.frames.length)
    const frame = figure.frames[index] ?? figure.frames[0]
    const canvas = this.frameCanvas('prop', 'princess', figure, index)
    if (canvas && frame && rise > 0) {
      const w = frame.width * this.spriteScale
      const h = frame.height * this.spriteScale
      const top = ledgeY + 2 * k - h * rise
      ctx.save()
      ctx.beginPath()
      ctx.rect(winX - w, towerTop, w * 2, ledgeY + 1 * k - towerTop)
      ctx.clip()
      ctx.drawImage(canvas, Math.round(winX - w / 2), Math.round(top), w, h)
      ctx.restore()
      // The rail she leans on, drawn back over her.
      ctx.fillStyle = '#bdb3b4'
      ctx.fillRect(Math.round(winX - 7.5 * k), Math.round(ledgeY - 1 * k), Math.round(15 * k), Math.max(1, Math.round(k)))
      ctx.fillStyle = '#8f8589'
      for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(winX - 6.5 * k + i * 3 * k), Math.round(ledgeY), Math.max(1, Math.round(k)), Math.round(2 * k))
    }

    // Shutters: two oak leaves swinging out from the window.
    const shutterW = (winW / 2) * (1 - open)
    if (shutterW > 0.5) {
      ctx.fillStyle = '#6a3e20'
      ctx.fillRect(Math.round(winX - winW / 2), Math.round(winTop), Math.round(shutterW), Math.round(winH))
      ctx.fillRect(Math.round(winX + winW / 2 - shutterW), Math.round(winTop), Math.round(shutterW), Math.round(winH))
      ctx.fillStyle = '#3a2112'
      ctx.fillRect(Math.round(winX - winW / 2), Math.round(winTop + winH / 2), Math.round(winW), Math.max(1, Math.round(k / 2)))
    }
    if (open > 0.05) {
      // Opened leaves fold flat against the wall either side.
      const leaf = (winW / 2) * open
      ctx.fillStyle = '#7a4a26'
      ctx.fillRect(Math.round(winX - winW / 2 - leaf), Math.round(winTop), Math.round(leaf * 0.7), Math.round(winH))
      ctx.fillRect(Math.round(winX + winW / 2 + leaf * 0.3), Math.round(winTop), Math.round(leaf * 0.7), Math.round(winH))
    }

    // Hearts drifting up from the balcony while she waves.
    for (let i = 0; i < 6; i++) {
      const born = 1300 + i * 620
      const age = (t - born) / 1700
      if (age < 0 || age > 1 || t > total - 900) continue
      const hx = winX + Math.sin(i * 2.3 + age * 4) * 7 * k + (i % 2 ? 6 : -6) * k
      const hy = winTop - age * 26 * k
      ctx.globalAlpha = 1 - age
      this.drawHeart(ctx, Math.round(hx), Math.round(hy), Math.max(1, Math.round(k)), i % 3 === 0 ? '#ff9ec4' : '#ef5a8a')
    }
    ctx.globalAlpha = 1

    // The rose: dropped at 2.3s, tumbling down the shaft, then lying at its foot.
    const drop = (t - 2300) / 1100
    if (drop > 0) {
      const fall = clampNumber(drop, 0, 1)
      const groundY = towerBase + 6 * k
      const rx = winX + 6 * k + Math.sin(fall * 9) * 4 * k * (1 - fall) + fall * 10 * k
      const ry = ledgeY + (groundY - ledgeY) * fall * fall
      const spin = fall < 1 ? Math.floor(fall * 8) % 2 : 0
      const u = Math.max(1, Math.round(k))
      ctx.fillStyle = '#3f7a3a'
      if (spin) ctx.fillRect(Math.round(rx - 2 * u), Math.round(ry), 4 * u, u)
      else ctx.fillRect(Math.round(rx), Math.round(ry), u, 4 * u)
      ctx.fillStyle = '#d62a4a'
      ctx.fillRect(Math.round(rx - u), Math.round(ry - 2 * u), 3 * u, 2 * u)
      ctx.fillStyle = '#ff7a8f'
      ctx.fillRect(Math.round(rx), Math.round(ry - 2 * u), u, u)
      // Petals shed on the way down.
      for (let i = 0; i < 5; i++) {
        const pt = fall - i * 0.12
        if (pt <= 0) continue
        const px = winX + 6 * k + pt * 10 * k + Math.sin(i * 4 + t / 300) * 6 * k
        const py = ledgeY + (groundY - ledgeY) * Math.min(1, pt * 0.9) - (1 - pt) * 2 * k
        ctx.fillStyle = i % 2 ? '#ef5a8a' : '#ffb3c7'
        ctx.fillRect(Math.round(px), Math.round(py), u, u)
      }
      if (drop >= 1 && drop < 1.6) {
        // A tiny bounce of sparkle where it lands.
        const s = drop - 1
        ctx.fillStyle = `rgba(255, 240, 200, ${1 - s / 0.6})`
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2
          ctx.fillRect(Math.round(rx + Math.cos(a) * s * 14 * k), Math.round(ry - 2 * u + Math.sin(a) * s * 6 * k), u, u)
        }
      }
    }
  }

  /** A tiny eighth note. */
  private drawNote(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, color: string): void {
    ctx.fillStyle = color
    ctx.fillRect(x, y, u, 5 * u)
    ctx.fillRect(x + u, y, 2 * u, u)
    ctx.fillRect(x - 2 * u, y + 4 * u, 3 * u, 2 * u)
  }

  /**
   * A parchment speech bubble that pops over the target with an icon for
   * what just happened: a heart for creatures and friends, a note for bells
   * and songs, a coin for trade, "!" for soldiers, a star for everything else.
   */
  private drawEmoteBubble(ctx: CanvasRenderingContext2D, action: RenderAction, x: number, top: number, time: number, u: number): void {
    const age = time - action.bornAt
    const life = Math.min(2200, action.durationMs)
    if (age < 0 || age > life || action.consequence === 'window-appear') return
    const appear = clampNumber(age / 160, 0, 1)
    const fade = clampNumber((life - age) / 300, 0, 1)
    const c = action.consequence
    const icon: 'heart' | 'note' | 'coin' | 'bang' | 'star' | 'chat' =
      action.kind === 'pet' || c === 'animal-squash' ? 'heart'
        : c === 'bell-ring' || c === 'owl-hoot' ? 'note'
          : c === 'market-coins' || c === 'troll-toll' ? 'coin'
            : c === 'salute' || c === 'siege-fire' ? 'bang'
              : c === 'villager-chat' ? 'chat'
                : 'star'
    const bob = Math.round(Math.sin(age / 180) * u)
    const s = Math.max(1, Math.round(u * (0.6 + appear * 0.4)))
    const bw = 12 * s
    const bh = 10 * s
    const bx = Math.round(x - bw / 2)
    const by = Math.round(top - bh - 6 * u + bob - (1 - appear) * 4 * u)
    ctx.save()
    ctx.globalAlpha = fade
    ctx.fillStyle = '#2c2416'
    ctx.fillRect(bx - s, by, bw + 2 * s, bh)
    ctx.fillRect(bx, by - s, bw, bh + 2 * s)
    ctx.fillStyle = '#fbf4e4'
    ctx.fillRect(bx, by, bw, bh)
    ctx.fillStyle = '#2c2416'
    ctx.fillRect(Math.round(x - s), by + bh + s, 2 * s, s)
    ctx.fillRect(Math.round(x - 2 * s), by + bh, 4 * s, s)
    const ix = bx + 3 * s
    const iy = by + 2 * s
    switch (icon) {
      case 'heart':
        this.drawHeart(ctx, ix + 3 * s, iy + s, s, '#e8456f')
        break
      case 'note':
        this.drawNote(ctx, ix + 4 * s, iy, s, '#3a5a9a')
        break
      case 'coin':
        ctx.fillStyle = '#c98f2e'
        ctx.fillRect(ix + s, iy, 4 * s, 6 * s)
        ctx.fillRect(ix, iy + s, 6 * s, 4 * s)
        ctx.fillStyle = '#ffd84a'
        ctx.fillRect(ix + 2 * s, iy + s, 2 * s, 4 * s)
        break
      case 'bang':
        ctx.fillStyle = '#c0392b'
        ctx.fillRect(ix + 2 * s, iy, 2 * s, 4 * s)
        ctx.fillRect(ix + 2 * s, iy + 5 * s, 2 * s, s)
        break
      case 'chat':
        ctx.fillStyle = '#5a4a3a'
        for (let i = 0; i < 3; i++) if (Math.floor(age / 220) % 4 > i) ctx.fillRect(ix + i * 2 * s, iy + 3 * s, s, s)
        break
      default: {
        const tw = Math.floor(age / 120) % 2
        ctx.fillStyle = tw ? '#e8b83a' : '#f6d66a'
        ctx.fillRect(ix + 2 * s, iy, 2 * s, 6 * s)
        ctx.fillRect(ix, iy + 2 * s, 6 * s, 2 * s)
        ctx.fillStyle = '#fff8d8'
        ctx.fillRect(ix + 2 * s, iy + 2 * s, 2 * s, 2 * s)
      }
    }
    ctx.restore()
  }

  /** A five-row pixel heart. */
  private drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, color: string): void {
    ctx.fillStyle = color
    ctx.fillRect(x - 2 * u, y, 2 * u, u)
    ctx.fillRect(x + u, y, 2 * u, u)
    ctx.fillRect(x - 3 * u, y + u, 7 * u, u)
    ctx.fillRect(x - 2 * u, y + 2 * u, 5 * u, u)
    ctx.fillRect(x - u, y + 3 * u, 3 * u, u)
    ctx.fillRect(x, y + 4 * u, u, u)
  }

  private drawAction(ctx: CanvasRenderingContext2D, action: RenderAction | null, camX: number, camY: number, time: number): void {
    if (!action || time < action.bornAt || time >= action.bornAt + action.durationMs) return
    const progress = clampNumber((time - action.bornAt) / Math.max(1, action.durationMs), 0, 1)
    const punch = Math.sin(progress * Math.PI)
    const cx = Math.round(this.projectX(action.x, action.y, camX, camY))
    const cy = Math.round(this.projectY(action.y, camY))
    const unit = Math.max(1, Math.round(this.spriteScale))
    ctx.save()
    // Hold full strength, then fade over the last quarter.
    ctx.globalAlpha = progress < 0.75 ? 1 : 1 - (progress - 0.75) * 2.4

    // Small consequence helpers so every case stays a few lines of real drawing.
    const specks = (color: string, count: number, spread: number, driftY: number): void => {
      ctx.fillStyle = color
      for (let i = 0; i < count; i++) {
        const seed = ((i * 137 + Math.round((action.bornAt % 1000) * 7)) % 100) / 100
        const sx = cx + Math.round((seed - 0.5) * 2 * spread * unit)
        const sy = cy - Math.round(punch * spread * 0.4 * unit) + Math.round(progress * driftY * (0.4 + seed) * unit)
        ctx.fillRect(sx, sy, unit, unit)
      }
    }
    const rings = (color: string, radius: number, count: number): void => {
      ctx.strokeStyle = color
      ctx.lineWidth = unit
      for (let i = 0; i < count; i++) {
        ctx.beginPath()
        ctx.arc(cx, cy - i * unit, radius * (0.4 + progress * 0.6) + i * 2 * unit, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    const targetEntry = this.staticScene.find((entry) => entry.key === action.targetKey)
    const targetHeight = Math.round(targetEntry?.height ?? 32)
    // The action point is the footprint center, not the sprite base. Anchor
    // the top to the entry's base so tall sprites do not float upward.
    const targetBaseY = targetEntry ? this.projectY(targetEntry.baseY, camY) : cy
    const targetTop = targetBaseY - targetHeight
    const targetCenterX = targetEntry
      ? this.projectX(targetEntry.x + targetEntry.width / 2, targetEntry.baseY, camX, camY)
      : cx

    /*
     * The consequence pass. Every interaction names one, and each draws
     * something specific to its target before the generic kind garnish
     * adds its echo. The family reactions the scene pass already owns
     * (tree sway, animal squash, building nudge) stay there.
     */
    switch (action.consequence) {
      case 'window-appear': {
        ctx.globalAlpha = 1
        this.drawPrincessScene(ctx, time - action.bornAt, action.durationMs, targetCenterX, targetTop, targetHeight, targetBaseY)
        break
      }
      case 'throw-player': {
        // The dragon rears and roars: a shock ring, then a sweeping cone of
        // fire rakes the ground before the tail sends you flying.
        rings('#c9a7ff', 9 + 8 * punch, 2)
        const headX = targetCenterX - targetHeight * 0.3
        const headY = targetTop + targetHeight * 0.3
        ctx.fillStyle = '#ffcf4a'
        ctx.fillRect(Math.round(headX - 2 * unit), Math.round(headY), 2 * unit, unit)
        const k = clampNumber((progress - 0.1) / 0.6, 0, 1)
        if (k > 0 && k < 1) {
          const sweep = -0.5 + k * 1.0
          for (let i = 0; i < 30; i++) {
            const t = ((i / 30) + progress * 4) % 1
            const d = t * 80 * unit
            const ang = Math.PI * 0.75 + sweep + Math.sin(i * 1.9) * 0.18 * t
            const x = headX + Math.cos(ang) * d
            const y = headY + Math.sin(ang) * d * -0.5 + t * 20 * unit
            ctx.fillStyle = t < 0.2 ? '#fff2a8' : t < 0.5 ? '#ffb03a' : t < 0.8 ? '#ff5a1c' : 'rgba(70, 50, 50, 0.5)'
            ctx.beginPath()
            ctx.arc(x, y, (2 + t * 6) * unit, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        specks('#d9cfa8', 6, 10, 2)
        break
      }
      case 'cannon-fire': {
        // The bombard answers: a muzzle flash, a rolling smoke ring, and the
        // shot streaking away over the wall.
        ctx.fillStyle = '#ffd36f'
        const flash = Math.max(3, Math.round((4 + 6 * punch) * unit))
        ctx.fillRect(cx - flash, cy - unit, flash * 2, 2 * unit)
        ctx.fillRect(cx - unit, cy - flash, 2 * unit, flash * 2)
        ctx.fillStyle = '#ff8b3d'
        ctx.fillRect(cx - flash / 2, cy - flash / 2, flash, flash)
        rings('#b8b09c', 6 + 8 * punch, 2)
        // The shot trails off to the side the cannon faces.
        ctx.fillStyle = '#544e44'
        const shot = Math.round(progress * 14 * unit)
        ctx.fillRect(cx + shot, cy - 3 * unit - Math.round(punch * 2 * unit), 2 * unit, unit)
        specks('#b8b09c', 5, 7, -4)
        break
      }
      case 'scatter-grain': {
        // A handful of grain arcs out of the player's hand and rains down.
        ctx.fillStyle = '#f0c26f'
        for (let i = 0; i < 10; i++) {
          const seed = (i * 53 % 100) / 100
          const angle = -Math.PI * (0.15 + 0.7 * seed)
          const reach = (3 + 9 * punch * (0.4 + seed)) * unit
          const gx = cx + Math.round(Math.cos(angle) * reach * (seed < 0.5 ? 1 : -1))
          const gy = cy + Math.round(Math.sin(angle) * reach * 0.6) + Math.round(progress * 4 * unit)
          ctx.fillRect(gx, gy, unit, unit)
        }
        break
      }
      case 'milk-pail': {
        // A pail appears at the flank and the milk rings into it.
        const pailX = cx + Math.round(targetHeight * 0.35)
        const pailY = cy - 2 * unit
        ctx.fillStyle = '#8a6a44'
        ctx.fillRect(pailX, pailY, 4 * unit, 4 * unit)
        ctx.fillStyle = '#e8e6da'
        ctx.fillRect(pailX + unit, pailY - unit, 2 * unit, unit)
        ctx.fillRect(pailX + unit, pailY - Math.round(punch * 2 * unit), unit, Math.round(punch * 2 * unit))
        break
      }
      case 'ghost-appear':
      case 'grave-read':
      case 'ghost-explorer': {
        // A pale shape rises out of the target and fades.
        ctx.globalAlpha = (1 - progress) * 0.8
        ctx.fillStyle = '#d8e4ee'
        const rise = Math.round(progress * 10 * unit)
        const gy = targetTop + Math.round(targetHeight * 0.5) - rise
        ctx.fillRect(cx - 2 * unit, gy, 4 * unit, 5 * unit)
        ctx.fillRect(cx - unit, gy - 2 * unit, 2 * unit, 2 * unit)
        ctx.fillStyle = '#3a4150'
        ctx.fillRect(cx - unit, gy - unit, unit, unit)
        ctx.fillRect(cx, gy - unit, unit, unit)
        ctx.globalAlpha = 1 - progress * 0.55
        break
      }
      case 'witch-smoke': {
        specks('#a8d47a', 8, 8, -6)
        break
      }
      case 'eruption': {
        // A real eruption: a lava fountain from the crater, glowing bombs
        // arcing out, an ash column rolling up, and the sky blushing red.
        const crater = targetTop + Math.round(targetHeight * 0.08)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const glow = ctx.createRadialGradient(targetCenterX, crater, 0, targetCenterX, crater, 70 * unit)
        glow.addColorStop(0, `rgba(255, 120, 40, ${0.45 * punch})`)
        glow.addColorStop(1, 'rgba(255, 60, 20, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(targetCenterX - 70 * unit, crater - 70 * unit, 140 * unit, 140 * unit)
        ctx.restore()
        for (let i = 0; i < 6; i++) {
          const k = clampNumber(progress * 1.3 - i * 0.08, 0, 1)
          const r = (6 + k * 18) * unit
          ctx.fillStyle = `rgba(70, 60, 62, ${0.6 * (1 - k)})`
          ctx.beginPath()
          ctx.arc(targetCenterX + Math.sin(i * 1.7) * 8 * unit, crater - k * 60 * unit - i * 4 * unit, r, 0, Math.PI * 2)
          ctx.fill()
        }
        const jet = Math.round((10 + 30 * punch) * unit)
        ctx.fillStyle = '#ff6a1c'
        ctx.fillRect(targetCenterX - 2 * unit, crater - jet, 4 * unit, jet)
        ctx.fillStyle = '#ffd36f'
        ctx.fillRect(targetCenterX - unit, crater - jet, 2 * unit, jet)
        for (let i = 0; i < 14; i++) {
          const seed = ((i * 53) % 100) / 100
          const t = (progress * 1.6 + seed) % 1
          const dir = i % 2 ? 1 : -1
          const x = targetCenterX + dir * (6 + seed * 40) * unit * t
          const y = crater - Math.sin(t * Math.PI) * (24 + seed * 30) * unit + t * 20 * unit
          ctx.fillStyle = t < 0.5 ? '#ffe08a' : '#ff6a1c'
          ctx.fillRect(Math.round(x), Math.round(y), 2 * unit, 2 * unit)
        }
        break
      }
      case 'lava-bubble': {
        ctx.fillStyle = '#ffd36f'
        const bubble = Math.round((1 + punch * 3) * unit)
        ctx.fillRect(cx - bubble, targetTop - bubble, bubble * 2, bubble * 2)
        specks('#ff8b3d', 4, 6, 3)
        break
      }
      case 'ice-crack':
      case 'snow-glint':
      case 'obsidian-reflect':
      case 'gem-glint': {
        ctx.fillStyle = '#eaf6ff'
        const glint = Math.max(2, Math.round((2 + 4 * punch) * unit))
        ctx.fillRect(cx - glint, cy - targetHeight / 2, glint * 2, unit)
        ctx.fillRect(cx - unit / 2, cy - targetHeight / 2 - glint, unit, glint * 2)
        break
      }
      case 'bell-ring':
      case 'owl-hoot': {
        rings('#fff1af', 8 + 10 * punch, 2)
        break
      }
      case 'portcullis': {
        // The iron grid grinds up out of the arch.
        ctx.strokeStyle = '#544e44'
        ctx.lineWidth = unit
        const lift = Math.round(progress * 5 * unit)
        for (let i = 0; i < 4; i++) {
          const barX = cx - 4 * unit + i * 3 * unit
          ctx.beginPath()
          ctx.moveTo(barX, cy - 6 * unit - lift)
          ctx.lineTo(barX, cy - lift)
          ctx.stroke()
        }
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.moveTo(cx - 4 * unit, cy - 5 * unit + i * 2 * unit - lift)
          ctx.lineTo(cx + 4 * unit, cy - 5 * unit + i * 2 * unit - lift)
          ctx.stroke()
        }
        break
      }
      case 'banner-snap': {
        ctx.fillStyle = '#c25a48'
        const flap = Math.round(punch * 3 * unit)
        ctx.fillRect(cx - 2 * unit, targetTop + Math.round(targetHeight * 0.2) - flap, 4 * unit, 2 * unit)
        ctx.fillStyle = '#d9b45a'
        ctx.fillRect(cx - unit, targetTop + Math.round(targetHeight * 0.25) - flap, 2 * unit, unit)
        break
      }
      case 'bucket-raise': {
        ctx.strokeStyle = '#8a6a44'
        ctx.lineWidth = unit
        const lift = Math.round(punch * 5 * unit)
        ctx.beginPath()
        ctx.moveTo(cx, targetTop)
        ctx.lineTo(cx, cy - 4 * unit - lift)
        ctx.stroke()
        ctx.fillStyle = '#8a6a44'
        ctx.fillRect(cx - 2 * unit, cy - 4 * unit - lift, 4 * unit, 3 * unit)
        ctx.fillStyle = '#c9e8f2'
        ctx.fillRect(cx - unit, cy - 4 * unit - lift, 2 * unit, unit)
        break
      }
      case 'letter-fly': {
        ctx.fillStyle = '#fff6df'
        const rise = Math.round(punch * 8 * unit)
        ctx.save()
        ctx.translate(cx + rise, cy - 6 * unit - rise)
        ctx.rotate(progress * 0.8)
        ctx.fillRect(-2 * unit, -unit, 4 * unit, 2 * unit)
        ctx.restore()
        break
      }
      case 'shutter-open': {
        ctx.fillStyle = '#fff1af'
        ctx.fillRect(cx - 3 * unit, cy - 4 * unit, 6 * unit, 3 * unit)
        ctx.fillStyle = '#8a6a44'
        ctx.fillRect(cx - 3 * unit, cy - 4 * unit, Math.round((1 - punch) * 3 * unit), 3 * unit)
        ctx.fillRect(cx + unit, cy - 4 * unit, Math.round((1 - punch) * 2 * unit), 3 * unit)
        break
      }
      case 'sprout-pop': {
        ctx.fillStyle = '#8ecf63'
        const pop = Math.round(punch * 6 * unit)
        ctx.fillRect(cx - unit, cy - 2 * unit - pop, 2 * unit, unit)
        ctx.fillRect(cx - 2 * unit, cy - 3 * unit - pop, unit, unit)
        ctx.fillRect(cx + unit, cy - 3 * unit - pop, unit, unit)
        break
      }
      case 'scarecrow-straighten': {
        // A crow lifts off the hat and beats away.
        ctx.fillStyle = '#3a4150'
        const fly = Math.round(progress * 10 * unit)
        ctx.fillRect(cx + fly - 2 * unit, targetTop - fly - unit, 3 * unit, unit)
        ctx.fillRect(cx + fly - unit, targetTop - fly - 2 * unit, unit, unit)
        break
      }
      case 'bee-swarm': {
        ctx.fillStyle = '#ffd36f'
        for (let i = 0; i < 6; i++) {
          const angle = progress * Math.PI * 4 + i * Math.PI / 3
          const bx = cx + Math.round(Math.cos(angle) * 6 * unit)
          const by = targetTop + Math.round(targetHeight * 0.3) + Math.round(Math.sin(angle) * 3 * unit)
          ctx.fillRect(bx, by, unit, unit)
        }
        break
      }
      case 'sail-turn': {
        ctx.strokeStyle = '#fff1af'
        ctx.lineWidth = unit
        for (let i = 0; i < 3; i++) {
          const a0 = progress * Math.PI * 2 + i * Math.PI * 2 / 3
          ctx.beginPath()
          ctx.arc(cx, cy - 6 * unit, 7 * unit, a0, a0 + 0.9)
          ctx.stroke()
        }
        break
      }
      case 'wheel-splash':
      case 'water-ripple': {
        rings('#c9f3ff', 5 + 6 * punch, 2)
        specks('#c9f3ff', 4, 6, -3)
        break
      }
      case 'mine-cart': {
        // The cart lurches off down the rails, ore bouncing, wheels sparking.
        const roll = Math.round((progress < 0.5 ? progress * progress * 2 : 1 - 2 * (1 - progress) * (1 - progress)) * 26 * unit)
        const bx = targetCenterX - 5 * unit + roll
        const by = targetBaseY - 7 * unit - Math.round(Math.abs(Math.sin(progress * 30)) * unit)
        ctx.fillStyle = '#3b3029'
        ctx.fillRect(bx, by, 10 * unit, 5 * unit)
        ctx.fillStyle = '#6a4a32'
        ctx.fillRect(bx + unit, by + unit, 8 * unit, 3 * unit)
        ctx.fillStyle = '#c8743a'
        ctx.fillRect(bx + unit, by - unit, 3 * unit, unit)
        ctx.fillRect(bx + 5 * unit, by - 2 * unit, 3 * unit, 2 * unit)
        ctx.fillStyle = '#5fb8a0'
        ctx.fillRect(bx + 6 * unit, by - 2 * unit, unit, unit)
        ctx.fillStyle = '#2a2420'
        ctx.fillRect(bx + unit, by + 5 * unit, 2 * unit, 2 * unit)
        ctx.fillRect(bx + 7 * unit, by + 5 * unit, 2 * unit, 2 * unit)
        if (punch > 0.2) {
          ctx.fillStyle = '#ffe08a'
          ctx.fillRect(bx - unit, by + 6 * unit, unit, unit)
          ctx.fillRect(bx - 3 * unit, by + 5 * unit, unit, unit)
        }
        specks('#9a8f80', 5, 6, 2)
        break
      }
      case 'coconut-fall': {
        // The palm shivers, a coconut drops, bonks the sand and rolls away.
        const topY = targetTop + Math.round(targetHeight * 0.25)
        const t = clampNumber(progress / 0.45, 0, 1)
        let kx = targetCenterX + 4 * unit
        let ky = topY + Math.round(t * t * (targetBaseY - topY - 2 * unit))
        if (progress > 0.45) {
          const r = (progress - 0.45) / 0.55
          kx += Math.round(r * 18 * unit)
          ky = targetBaseY - 2 * unit - Math.round(Math.abs(Math.sin(r * Math.PI * 2)) * (1 - r) * 8 * unit)
          if (r < 0.2) {
            ctx.fillStyle = '#fff1c8'
            ctx.fillRect(kx - 4 * unit, ky - 5 * unit, unit, 2 * unit)
            ctx.fillRect(kx + 4 * unit, ky - 5 * unit, unit, 2 * unit)
            ctx.fillRect(kx, ky - 7 * unit, unit, 2 * unit)
            specks('#e8d29a', 6, 8, -2)
          }
        }
        ctx.fillStyle = '#4a3220'
        ctx.fillRect(kx - 2 * unit, ky - unit, 4 * unit, 3 * unit)
        ctx.fillRect(kx - unit, ky - 2 * unit, 2 * unit, 5 * unit)
        ctx.fillStyle = '#7a5434'
        ctx.fillRect(kx - unit, ky - unit, unit, unit)
        break
      }
      case 'penguin-slide': {
        // Belly down, flippers back: the penguin toboggans off with a spray
        // of snow and a little trail in the drift.
        const slide = Math.round(progress * 30 * unit)
        const px = targetCenterX + slide
        const py = targetBaseY - 3 * unit
        ctx.fillStyle = 'rgba(200, 220, 236, 0.8)'
        ctx.fillRect(targetCenterX, targetBaseY - unit, slide, unit)
        ctx.fillStyle = '#1f2630'
        ctx.fillRect(px - 5 * unit, py - 2 * unit, 9 * unit, 4 * unit)
        ctx.fillStyle = '#f4f6f8'
        ctx.fillRect(px - 4 * unit, py, 7 * unit, 2 * unit)
        ctx.fillStyle = '#f0a030'
        ctx.fillRect(px + 4 * unit, py - unit, 2 * unit, unit)
        ctx.fillStyle = '#1f2630'
        ctx.fillRect(px - 7 * unit, py - 2 * unit, 2 * unit, unit)
        for (let i = 0; i < 6; i++) {
          const k = (progress * 4 + i / 6) % 1
          ctx.fillStyle = `rgba(240, 248, 255, ${1 - k})`
          ctx.fillRect(Math.round(px - 6 * unit - k * 8 * unit), Math.round(py - k * 8 * unit + (i % 3) * unit), unit, unit)
        }
        break
      }
      case 'wish-coin': {
        // A coin arcs into the basin: plink, rings spread, and a wish rises
        // as golden sparkles and a heart.
        const t = clampNumber(progress / 0.35, 0, 1)
        const sx = targetCenterX - 18 * unit
        const ex = targetCenterX
        const wy = targetBaseY - targetHeight * 0.3
        if (t < 1) {
          const x = sx + (ex - sx) * t
          const y = wy - Math.sin(t * Math.PI) * 22 * unit
          ctx.fillStyle = '#ffd24a'
          ctx.fillRect(Math.round(x - unit), Math.round(y - unit), 2 * unit, 2 * unit)
          ctx.fillStyle = '#fff6c8'
          ctx.fillRect(Math.round(x - unit), Math.round(y - unit), unit, unit)
        } else {
          const k = (progress - 0.35) / 0.65
          ctx.strokeStyle = `rgba(230, 248, 255, ${0.9 * (1 - k)})`
          ctx.lineWidth = unit
          for (let i = 0; i < 3; i++) {
            const r = ((k * 1.5 + i * 0.3) % 1) * 16 * unit
            ctx.beginPath()
            ctx.ellipse(ex, wy, r, r * 0.45, 0, 0, Math.PI * 2)
            ctx.stroke()
          }
          for (let i = 0; i < 8; i++) {
            const seed = ((i * 29) % 100) / 100
            const y = wy - k * (20 + seed * 26) * unit
            const x = ex + Math.sin(k * 6 + i) * (4 + seed * 10) * unit
            ctx.fillStyle = `rgba(255, ${210 + Math.round(seed * 40)}, 90, ${1 - k})`
            ctx.fillRect(Math.round(x), Math.round(y), unit, unit)
          }
          this.drawHeart(ctx, Math.round(ex), Math.round(wy - 10 * unit - k * 26 * unit), unit, '#ff7aa8')
        }
        break
      }
      case 'falls-rainbow': {
        // Spray billows off the plunge pool and a rainbow blooms in the mist.
        const pool = targetBaseY - targetHeight * 0.15
        const grow = Math.min(1, progress * 2.2)
        const fade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1
        const colors = ['#ff6b6b', '#ffb04a', '#ffe36a', '#7ee081', '#6ac8ff', '#9a7aff']
        ctx.save()
        ctx.globalAlpha = 0.55 * fade
        ctx.lineWidth = 2 * unit
        colors.forEach((c, i) => {
          ctx.strokeStyle = c
          ctx.beginPath()
          ctx.arc(targetCenterX, pool, (34 - i * 2.2) * unit, Math.PI, Math.PI + Math.PI * grow)
          ctx.stroke()
        })
        ctx.restore()
        for (let i = 0; i < 10; i++) {
          const k = (progress * 2 + i / 10) % 1
          ctx.fillStyle = `rgba(235, 248, 255, ${0.8 * (1 - k)})`
          const x = targetCenterX + (i - 4.5) * 4 * unit + Math.sin(i + progress * 5) * 3 * unit
          ctx.fillRect(Math.round(x), Math.round(pool - k * 18 * unit), 2 * unit, 2 * unit)
        }
        break
      }
      case 'keep-fanfare': {
        // Trumpets on the battlements: banners snap and fireworks burst over
        // the keep in royal colours.
        const sky = targetTop - 6 * unit
        const bursts: Array<[number, number, string, number]> = [
          [-0.25, 0, '#ffd24a', 0], [0.2, -10, '#ff6b8a', 0.18], [0, -22, '#6ac8ff', 0.36], [-0.05, -6, '#c8ff8a', 0.52]
        ]
        for (const [dx, dy, color, delay] of bursts) {
          const k = (progress - delay) / 0.45
          if (k <= 0 || k >= 1) continue
          const bx = targetCenterX + dx * targetHeight
          const by = sky + dy * unit
          if (k < 0.3) {
            ctx.fillStyle = '#fff1c8'
            ctx.fillRect(Math.round(bx), Math.round(by + (1 - k / 0.3) * 30 * unit), unit, 3 * unit)
            continue
          }
          const r = ((k - 0.3) / 0.7) * 16 * unit
          ctx.fillStyle = color
          ctx.globalAlpha = 1 - (k - 0.3) / 0.7
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2
            ctx.fillRect(Math.round(bx + Math.cos(a) * r), Math.round(by + Math.sin(a) * r + r * 0.3), unit, unit)
          }
          ctx.globalAlpha = 1
        }
        this.drawNote(ctx, Math.round(targetCenterX - 16 * unit), Math.round(targetTop + 10 * unit - progress * 20 * unit), unit, '#fff1c8')
        this.drawNote(ctx, Math.round(targetCenterX + 14 * unit), Math.round(targetTop + 4 * unit - progress * 16 * unit), unit, '#fff1c8')
        break
      }
      case 'golem-shove': {
        // The golem wakes: runes light down its body, it raises a fist and
        // STOMPS, and a quake ring with flying rubble rolls out.
        const eyeY = targetTop + Math.round(targetHeight * 0.22)
        ctx.fillStyle = '#ffb23d'
        ctx.fillRect(cx - 4 * unit, eyeY, 2 * unit, unit)
        ctx.fillRect(cx + 2 * unit, eyeY, 2 * unit, unit)
        for (let i = 0; i < 5; i++) {
          if (progress * 5 < i) break
          ctx.fillStyle = `rgba(255, 178, 61, ${0.8 - i * 0.1})`
          ctx.fillRect(Math.round(targetCenterX - unit), Math.round(eyeY + (4 + i * 5) * unit), 2 * unit, 2 * unit)
        }
        if (progress > 0.35) {
          const k = (progress - 0.35) / 0.65
          ctx.strokeStyle = `rgba(200, 180, 150, ${0.8 * (1 - k)})`
          ctx.lineWidth = 2 * unit
          ctx.beginPath()
          ctx.ellipse(targetCenterX, targetBaseY, k * 60 * unit, k * 22 * unit, 0, 0, Math.PI * 2)
          ctx.stroke()
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2
            const r = k * 40 * unit
            ctx.fillStyle = '#8f8272'
            ctx.fillRect(Math.round(targetCenterX + Math.cos(a) * r), Math.round(targetBaseY + Math.sin(a) * r * 0.4 - Math.sin(k * Math.PI) * 14 * unit), 2 * unit, 2 * unit)
          }
        }
        specks('#b8b09c', 8, 9, 4)
        break
      }
      case 'phoenix-scorch': {
        // Wings open in a flare and the ground beneath blackens in an
        // ember ring that chars outward.
        rings('#ff8b3d', 6 + 9 * punch, 3)
        ctx.fillStyle = '#ffd36f'
        const flareUp = Math.round(punch * 3 * unit)
        ctx.fillRect(cx - 3 * unit, targetTop - flareUp, 2 * unit, unit)
        ctx.fillRect(cx + unit, targetTop - flareUp, 2 * unit, unit)
        specks('#c2542f', 7, 10, 2)
        break
      }
      case 'unicorn-bolt': {
        // One white blur the length of the glade, sparkle trail behind.
        ctx.fillStyle = '#f6f2ff'
        const dash = Math.round(progress * 18 * unit)
        ctx.fillRect(cx - dash, cy - 2 * unit, 3 * unit, unit)
        ctx.fillRect(cx - dash + 4 * unit, cy - 3 * unit, 2 * unit, unit)
        specks('#fff1af', 6, 8, -2)
        break
      }
      case 'troll-toll': {
        // Three coppers arc into the open palm; the arch lantern answers.
        ctx.fillStyle = '#d9b45a'
        const coinArc = Math.sin(progress * Math.PI) * 8 * unit
        ctx.fillRect(cx - 8 * unit + Math.round(progress * 8 * unit), cy - 4 * unit - Math.round(coinArc), 2 * unit, unit)
        ctx.fillRect(cx - unit, cy - 3 * unit - Math.round(coinArc * 0.5), 2 * unit, unit)
        ctx.fillStyle = '#ffe9a8'
        ctx.fillRect(cx - 3 * unit, targetTop - unit, 6 * unit, unit)
        break
      }
      case 'serpent-surge': {
        // Three humps rise in sequence and the splash wall leans at you.
        ctx.fillStyle = '#3f7fae'
        for (let i = 0; i < 3; i++) {
          const hump = Math.max(unit, Math.round(punch * (4 - i) * unit))
          ctx.fillRect(cx - 8 * unit + i * 4 * unit, cy - hump - 2 * unit, 3 * unit, hump)
        }
        specks('#c9f3ff', 8, 10, -5)
        break
      }
      case 'wisp-lure': {
        // The wisp brightens and the mist leans with you, the wrong way.
        rings('#bfe8ff', 4 + 6 * punch, 2)
        ctx.fillStyle = '#e9f6ff'
        ctx.fillRect(cx - unit, targetTop - 2 * unit - Math.round(punch * 2 * unit), unit, unit)
        specks('#bfe8ff', 6, 6, 1)
        break
      }
      case 'griffin-gust': {
        // A downbeat slams gust lines down the stack and feathers fall.
        ctx.fillStyle = '#e8e2d4'
        for (let i = 0; i < 3; i++) {
          const gustY = targetTop + Math.round(targetHeight * (0.3 + i * 0.2)) + Math.round(progress * 4 * unit)
          ctx.fillRect(cx - 6 * unit + i * 2 * unit, gustY, 8 * unit, unit)
        }
        specks('#d9c489', 6, 7, 3)
        break
      }
      case 'treant-sweep': {
        // The bark ripples and a rowboat-sized branch sweeps through.
        ctx.strokeStyle = '#7d6b55'
        ctx.lineWidth = 2 * unit
        ctx.beginPath()
        ctx.arc(cx, cy, (4 + 6 * punch) * unit, Math.PI * 0.7, Math.PI * 1.3)
        ctx.stroke()
        ctx.fillStyle = '#7fbf6a'
        for (let i = 0; i < 6; i++) {
          const leafX = cx + Math.round((i - 2.5) * 3 * unit)
          const leafY = targetTop + Math.round(progress * (8 + (i % 3) * 4) * unit)
          ctx.fillRect(leafX, leafY, unit, unit)
        }
        break
      }
      case 'tower-spark': {
        // Sparks climb the spire in a slow spiral.
        ctx.fillStyle = '#bfe8ff'
        for (let i = 0; i < 5; i++) {
          const sparkT = (progress + i / 5) % 1
          const angle = sparkT * Math.PI * 6
          const sparkY = targetTop + Math.round((1 - sparkT) * targetHeight)
          ctx.fillRect(cx + Math.round(Math.cos(angle) * 5 * unit), sparkY, unit, unit)
        }
        break
      }
      case 'isle-drift': {
        // The island settles a touch lower; the waterfall flickers.
        ctx.fillStyle = '#c9f3ff'
        const flicker = Math.max(unit, Math.round(punch * 2 * unit))
        ctx.fillRect(cx - unit, targetTop + Math.round(targetHeight * 0.8), 2 * unit, flicker)
        rings('#c9f3ff', 4 + 4 * punch, 1)
        break
      }
      case 'rune-flare': {
        // The runes wake from the base upward.
        ctx.fillStyle = '#bfe8ff'
        for (let i = 0; i < 4; i++) {
          const runeY = targetBaseY - Math.min(Math.round(punch * targetHeight), Math.round(targetHeight * ((i + 1) / 4)))
          ctx.fillRect(cx - 2 * unit, runeY, unit, unit)
          ctx.fillRect(cx + unit, runeY - 2 * unit, unit, unit)
        }
        break
      }
      case 'pixie-swirl': {
        // Motes orbit the ring's rim.
        ctx.fillStyle = '#e9f6ff'
        for (let i = 0; i < 6; i++) {
          const angle = progress * Math.PI * 3 + i * Math.PI / 3
          const orbit = Math.round(targetHeight * 0.4)
          ctx.fillRect(cx + Math.round(Math.cos(angle) * orbit), cy - Math.round(Math.sin(angle) * orbit * 0.5), unit, unit)
        }
        break
      }
      case 'beam-sweep': {
        // The lamp turns once, and gulls scatter through the light.
        ctx.save()
        ctx.globalAlpha = (1 - progress) * 0.7
        ctx.fillStyle = '#ffe9a8'
        const lampY = targetTop + 2 * unit
        const beamAngle = -Math.PI / 2 + progress * Math.PI * 1.5
        ctx.beginPath()
        ctx.moveTo(cx, lampY)
        ctx.lineTo(cx + Math.cos(beamAngle - 0.25) * 20 * unit, lampY + Math.sin(beamAngle - 0.25) * 20 * unit)
        ctx.lineTo(cx + Math.cos(beamAngle + 0.25) * 20 * unit, lampY + Math.sin(beamAngle + 0.25) * 20 * unit)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
        ctx.fillStyle = '#d8e4ee'
        for (let i = 0; i < 3; i++) {
          const scatter = Math.round(progress * (6 + i * 4) * unit)
          ctx.fillRect(cx + scatter - 4 * unit, targetTop - scatter, unit, unit)
        }
        break
      }
      case 'cactus-spine': {
        ctx.strokeStyle = '#d9e4c2'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(cx, cy - 2 * unit)
        ctx.lineTo(cx + Math.round(punch * 5 * unit), cy - 4 * unit)
        ctx.stroke()
        break
      }
      case 'tent-flap': {
        ctx.fillStyle = '#d9c489'
        const swing = Math.round(punch * 4 * unit)
        ctx.fillRect(cx - unit + swing, cy - 3 * unit, 2 * unit, 3 * unit)
        break
      }
      case 'scarab-roll': {
        ctx.fillStyle = '#3a4150'
        const roll = Math.round(progress * 6 * unit)
        ctx.fillRect(cx + roll, cy - unit, 2 * unit, 2 * unit)
        break
      }
      case 'petal-fall': {
        ctx.fillStyle = '#f2b8c6'
        for (let i = 0; i < 8; i++) {
          const seed = (i * 61 % 100) / 100
          const px = cx + Math.round((seed - 0.5) * 12 * unit)
          const py = targetTop + Math.round(targetHeight * 0.3) + Math.round(progress * 8 * (0.4 + seed) * unit)
          ctx.fillRect(px, py, unit, unit)
        }
        break
      }
      case 'tea-steam':
      case 'mushroom-spore': {
        specks('#e8e6da', 6, 5, -6)
        break
      }
      case 'bunny-hop': {
        ctx.fillStyle = '#d9c489'
        const hop = Math.round(Math.sin(progress * Math.PI) * 5 * unit)
        ctx.fillRect(cx - unit, cy - 2 * unit - hop, 3 * unit, 2 * unit)
        break
      }
      case 'temple-light': {
        // The old temple wakes: god-rays fan down through the ruins and a
        // ring of runes turns slowly around it.
        const ty = targetTop + targetHeight * 0.4
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.28
          ctx.fillStyle = `rgba(255, 240, 180, ${0.18 * punch})`
          ctx.beginPath()
          ctx.moveTo(targetCenterX, ty - 60 * unit)
          ctx.lineTo(targetCenterX + Math.cos(a + 0.08) * -90 * unit, ty + 30 * unit)
          ctx.lineTo(targetCenterX + Math.cos(a - 0.08) * -90 * unit, ty + 30 * unit)
          ctx.fill()
        }
        ctx.restore()
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + progress * 2
          const rx = 30 * unit
          const x = targetCenterX + Math.cos(a) * rx
          const y = ty + Math.sin(a) * rx * 0.4
          ctx.fillStyle = `rgba(255, 220, 120, ${Math.min(1, progress * 3) * (1 - progress * 0.5)})`
          ctx.fillRect(Math.round(x - unit), Math.round(y - 2 * unit), 2 * unit, unit)
          ctx.fillRect(Math.round(x - unit / 2), Math.round(y - 3 * unit), unit, 3 * unit)
        }
        break
      }
      case 'statue-eyes': {
        // The statue's eyes kindle, and two beams sweep the ground.
        const ey = targetTop + targetHeight * 0.25
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (const dx of [-3, 3]) {
          ctx.fillStyle = `rgba(140, 220, 255, ${0.9 * punch})`
          ctx.fillRect(Math.round(targetCenterX + dx * unit - unit), Math.round(ey), 2 * unit, unit)
          const sweep = Math.sin(progress * Math.PI * 2) * 30 * unit
          ctx.fillStyle = `rgba(140, 220, 255, ${0.15 * punch})`
          ctx.beginPath()
          ctx.moveTo(targetCenterX + dx * unit, ey)
          ctx.lineTo(targetCenterX + sweep - 8 * unit, targetBaseY + 20 * unit)
          ctx.lineTo(targetCenterX + sweep + 8 * unit, targetBaseY + 20 * unit)
          ctx.fill()
        }
        ctx.restore()
        break
      }
      case 'crystal-glow':
      case 'lantern-glow': {
        ctx.fillStyle = '#ffe9a8'
        const glow = Math.max(2, Math.round((2 + 3 * punch) * unit))
        ctx.fillRect(cx - glow, cy - Math.round(targetHeight * 0.6), glow * 2, glow)
        break
      }
      case 'vine-bird':
      case 'bat-flutter':
      case 'flutter': {
        ctx.fillStyle = '#3a4150'
        const flapWing = Math.round(Math.abs(Math.sin(progress * Math.PI * 4)) * 2 * unit)
        ctx.fillRect(cx - 2 * unit, cy - 4 * unit - flapWing, 4 * unit, unit)
        break
      }
      case 'den-smoke': {
        // Something stirs inside: two eyes glow, then a roaring jet of
        // dragon fire bursts out of the mouth of the den.
        const mouthY = targetTop + Math.round(targetHeight * 0.6)
        if (progress < 0.3) {
          ctx.fillStyle = '#ffcf4a'
          ctx.fillRect(targetCenterX - 5 * unit, mouthY - 2 * unit, 2 * unit, unit)
          ctx.fillRect(targetCenterX + 3 * unit, mouthY - 2 * unit, 2 * unit, unit)
        } else {
          const k = (progress - 0.3) / 0.7
          const reach = Math.min(1, k * 2.5) * 70 * unit
          for (let i = 0; i < 24; i++) {
            const t = ((i / 24) + k * 3) % 1
            const d = t * reach
            const spread = 3 + t * 12
            const x = targetCenterX + Math.sin(i * 2.1) * spread * unit * 0.6
            const y = mouthY + d * 0.35
            const r = (2 + t * 5) * unit
            ctx.fillStyle = t < 0.25 ? '#fff2a8' : t < 0.55 ? '#ffb03a' : t < 0.8 ? '#ff5a1c' : 'rgba(80, 60, 60, 0.6)'
            ctx.globalAlpha = 1 - k * 0.6
            ctx.beginPath()
            ctx.arc(x, y + Math.sin(i + k * 20) * unit, r, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.globalAlpha = 1
        }
        specks('#b8b09c', 7, 9, -5)
        break
      }
      case 'croc-snap': {
        ctx.fillStyle = '#d8e4ee'
        const snap = Math.round(punch * 4 * unit)
        ctx.fillRect(cx - 3 * unit, cy - 2 * unit - snap, 6 * unit, unit)
        ctx.fillRect(cx - 3 * unit, cy - unit + snap, 6 * unit, unit)
        break
      }
      case 'fire-vent': {
        ctx.fillStyle = '#ff8b3d'
        for (let i = 0; i < 5; i++) {
          const seed = (i * 47 % 100) / 100
          const ex = cx + Math.round((seed - 0.5) * 6 * unit)
          const ey = cy - Math.round(progress * (4 + seed * 5) * unit)
          ctx.fillRect(ex, ey, unit, unit)
        }
        break
      }
      case 'ash-drift':
      case 'snow-puff':
      case 'stone-dust': {
        specks(action.consequence === 'snow-puff' ? '#eaf6ff' : '#b8b09c', 7, 8, 4)
        break
      }
      case 'dead-tree-rattle': {
        ctx.strokeStyle = '#544e44'
        ctx.lineWidth = unit
        const rattleX = Math.round(Math.sin(progress * Math.PI * 6) * 2 * unit)
        ctx.beginPath()
        ctx.moveTo(cx + rattleX, cy - 4 * unit)
        ctx.lineTo(cx + rattleX, cy)
        ctx.stroke()
        break
      }
      case 'siege-fire': {
        // The engine looses: a launch flash and dust, then the shot arcs
        // high over the wall and away, trailing dust, shrinking into the sky.
        const launch = clampNumber(progress / 0.12, 0, 1)
        const fly = clampNumber((progress - 0.08) / 0.7, 0, 1)
        const topY = targetTop + Math.round(targetHeight * 0.15)
        if (launch < 1) {
          ctx.fillStyle = `rgba(255, 236, 190, ${1 - launch})`
          ctx.fillRect(targetCenterX - 6 * unit, topY - 2 * unit, 12 * unit, 4 * unit)
        }
        if (fly > 0 && fly < 1) {
          const dir = (hashCoordinates(Math.round(action.x), Math.round(action.y), 3) & 1) ? 1 : -1
          const sx0 = targetCenterX
          const range = 150 * unit
          const bx = sx0 + dir * range * fly
          const by = topY - Math.sin(fly * Math.PI) * 90 * unit - fly * 30 * unit
          const size = Math.max(1, Math.round((4 - fly * 2.5) * unit))
          for (let i = 1; i <= 5; i++) {
            const tf = Math.max(0, fly - i * 0.025)
            ctx.fillStyle = `rgba(200, 190, 170, ${0.5 - i * 0.08})`
            ctx.fillRect(Math.round(sx0 + dir * range * tf), Math.round(topY - Math.sin(tf * Math.PI) * 90 * unit - tf * 30 * unit), size, size)
          }
          ctx.fillStyle = action.targetType === 'ballista' ? '#3a2f28' : '#6b655e'
          if (action.targetType === 'ballista') ctx.fillRect(Math.round(bx - 5 * unit * dir), Math.round(by), 10 * unit, unit)
          else ctx.fillRect(Math.round(bx - size / 2), Math.round(by - size / 2), size, size)
        }
        // Dust kicked up around the frame as it bucks.
        rings('#c9bfa8', 10 + 14 * punch, 2)
        specks('#b8ad94', 10, 16, 3)
        break
      }
      case 'salute': {
        // A crisp salute: a steel glint flashes at the raised blade.
        const glintY = targetTop + Math.round(targetHeight * 0.1)
        const g = Math.round((2 + punch * 4) * unit)
        ctx.fillStyle = '#fffbe6'
        ctx.fillRect(targetCenterX + 4 * unit - g, glintY, g * 2 + unit, unit)
        ctx.fillRect(targetCenterX + 4 * unit, glintY - g, unit, g * 2 + unit)
        break
      }
      case 'market-coins': {
        // Coins hop out of the stall and tumble back with a glint.
        for (let i = 0; i < 6; i++) {
          const t = clampNumber(progress * 1.6 - i * 0.08, 0, 1)
          if (t <= 0 || t >= 1) continue
          const ox = (i - 2.5) * 4 * unit
          const x = targetCenterX + ox * t * 1.4
          const y = targetTop + Math.round(targetHeight * 0.4) - Math.sin(t * Math.PI) * 18 * unit
          ctx.fillStyle = '#8a5a12'
          ctx.fillRect(Math.round(x - unit), Math.round(y - unit), 3 * unit, 3 * unit)
          ctx.fillStyle = (Math.floor(time / 90) + i) % 2 ? '#ffd84a' : '#fff1a8'
          ctx.fillRect(Math.round(x), Math.round(y - unit), unit * 2, unit * 2)
        }
        break
      }
      case 'target-hit': {
        // An arrow streaks in from the player's side and thunks into the gold.
        const fly = clampNumber(progress / 0.25, 0, 1)
        const hx = targetCenterX
        const hy = targetTop + Math.round(targetHeight * 0.35)
        const ax = hx - (1 - fly) * 90 * unit
        const ay = hy - Math.sin(fly * Math.PI) * 10 * unit
        ctx.fillStyle = '#5a3a22'
        ctx.fillRect(Math.round(ax - 8 * unit), Math.round(ay), 8 * unit, unit)
        ctx.fillStyle = '#f2f2f2'
        ctx.fillRect(Math.round(ax - 9 * unit), Math.round(ay - unit), 2 * unit, 3 * unit)
        ctx.fillStyle = '#9aa3ad'
        ctx.fillRect(Math.round(ax), Math.round(ay), unit, unit)
        if (fly >= 1) {
          const quiver = Math.round(Math.sin(progress * 60) * (1 - progress) * 2 * unit)
          ctx.fillStyle = '#5a3a22'
          ctx.fillRect(hx - 8 * unit, hy + quiver, 8 * unit, unit)
          ctx.strokeStyle = `rgba(255, 230, 140, ${1 - progress})`
          ctx.lineWidth = unit
          ctx.beginPath()
          ctx.arc(hx, hy, (4 + progress * 10) * unit, 0, Math.PI * 2)
          ctx.stroke()
        }
        break
      }
      case 'dummy-whack': {
        // Straw bursts out of the dummy and drifts down.
        ctx.fillStyle = '#e9c66a'
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + (action.bornAt % 7)
          const r = (3 + progress * 16) * unit
          const x = targetCenterX + Math.cos(a) * r
          const y = targetTop + Math.round(targetHeight * 0.35) + Math.sin(a) * r * 0.6 + progress * progress * 14 * unit
          ctx.fillRect(Math.round(x), Math.round(y), (i % 3 === 0 ? 2 : 1) * unit, unit)
        }
        if (progress < 0.25) {
          ctx.fillStyle = '#fff6d8'
          ctx.fillRect(targetCenterX - 5 * unit, targetTop + Math.round(targetHeight * 0.3), 10 * unit, unit)
        }
        break
      }
      case 'ore-strike': {
        // Pick meets vein: a white flash, sparks, rock chips flying, and a
        // nugget that hops out and glints.
        const hx = targetCenterX
        const hy = targetBaseY - targetHeight * 0.45
        if (progress < 0.18) {
          ctx.fillStyle = '#ffffff'
          const f = Math.round((1 - progress / 0.18) * 6 * unit)
          ctx.fillRect(hx - f, hy - unit / 2, f * 2, unit)
          ctx.fillRect(hx - unit / 2, hy - f, unit, f * 2)
        }
        for (let i = 0; i < 12; i++) {
          const seed = ((i * 37) % 100) / 100
          const t = Math.min(1, progress * 1.6 + seed * 0.1)
          const dir = i % 2 === 0 ? 1 : -1
          const x = hx + dir * (4 + seed * 16) * unit * t
          const y = hy - Math.sin(t * Math.PI) * (8 + seed * 10) * unit + t * 10 * unit
          ctx.fillStyle = i < 6 ? (t < 0.5 ? '#fff2a8' : '#ff9a3d') : '#7c746a'
          ctx.fillRect(Math.round(x), Math.round(y), unit, unit)
        }
        // The nugget's hop.
        const nt = clampNumber((progress - 0.15) / 0.6, 0, 1)
        const nx = hx + Math.round(nt * 12 * unit)
        const ny = targetBaseY - Math.round(Math.sin(nt * Math.PI) * 16 * unit) - 2 * unit
        ctx.fillStyle = '#8a5a1a'
        ctx.fillRect(nx - unit, ny, 3 * unit, 2 * unit)
        ctx.fillStyle = '#ffcf4a'
        ctx.fillRect(nx - unit, ny - unit, 3 * unit, 2 * unit)
        ctx.fillStyle = '#fff6c8'
        ctx.fillRect(nx - unit, ny - unit, unit, unit)
        if (nt >= 1) {
          const tw = (Math.sin(progress * 40) + 1) / 2
          ctx.fillStyle = `rgba(255, 250, 220, ${tw})`
          ctx.fillRect(nx + unit, ny - 4 * unit, unit, 3 * unit)
          ctx.fillRect(nx, ny - 3 * unit, 3 * unit, unit)
        }
        break
      }
      case 'stamp-thud': {
        // All three stamps drop at once: the ground jolts, dust billows and
        // crushed ore rattles out of the chute.
        const beat = (progress * 4) % 1
        const jolt = beat < 0.15 ? Math.round((1 - beat / 0.15) * 2 * unit) : 0
        ctx.fillStyle = `rgba(40, 32, 26, ${0.25 * (1 - progress)})`
        ctx.fillRect(targetCenterX - targetHeight * 0.6, targetBaseY - unit + jolt, targetHeight * 1.2, 2 * unit)
        for (let i = 0; i < 4; i++) {
          const t = clampNumber(progress * 1.4 - i * 0.12, 0, 1)
          const r = (4 + t * 16) * unit
          ctx.fillStyle = `rgba(196, 184, 160, ${0.55 * (1 - t)})`
          ctx.beginPath()
          ctx.ellipse(targetCenterX + (i - 1.5) * 10 * unit, targetBaseY - 4 * unit - t * 8 * unit, r, r * 0.55, 0, 0, Math.PI * 2)
          ctx.fill()
        }
        for (let i = 0; i < 8; i++) {
          const t = (progress * 2 + i / 8) % 1
          ctx.fillStyle = i % 3 === 0 ? '#c8743a' : '#8a8378'
          ctx.fillRect(Math.round(targetCenterX - targetHeight * 0.45 - t * 6 * unit), Math.round(targetBaseY - targetHeight * 0.3 + t * t * 20 * unit), unit, unit)
        }
        break
      }
      case 'hoist-ride': {
        // The winding wheel spins and the cage climbs the shaft, bell clanging
        // at the top, and a full ore bucket swings out.
        const topY = targetTop + targetHeight * 0.18
        const botY = targetBaseY - 6 * unit
        const t = progress < 0.7 ? progress / 0.7 : 1
        const ease = t * t * (3 - 2 * t)
        const cy2 = Math.round(botY - (botY - topY - 10 * unit) * ease)
        ctx.strokeStyle = '#3a3a40'
        ctx.lineWidth = unit
        ctx.beginPath()
        ctx.moveTo(targetCenterX - targetHeight * 0.08, topY)
        ctx.lineTo(targetCenterX - targetHeight * 0.08, cy2)
        ctx.stroke()
        const cx2 = Math.round(targetCenterX - targetHeight * 0.08 - 4 * unit)
        ctx.fillStyle = '#4a3a2a'
        ctx.fillRect(cx2, cy2, 8 * unit, 6 * unit)
        ctx.fillStyle = '#c8743a'
        ctx.fillRect(cx2 + unit, cy2 - unit, 6 * unit, 2 * unit)
        ctx.fillStyle = '#ffd36f'
        ctx.fillRect(cx2 + 3 * unit, cy2 + 2 * unit, 2 * unit, 2 * unit)
        // Spin lines on the wheel.
        ctx.strokeStyle = `rgba(255, 240, 200, ${0.7 * punch})`
        ctx.beginPath()
        ctx.arc(targetCenterX - targetHeight * 0.08, topY, 9 * unit, progress * 20, progress * 20 + 1.2)
        ctx.stroke()
        if (progress > 0.7) {
          const k = (progress - 0.7) / 0.3
          ctx.strokeStyle = `rgba(255, 240, 200, ${0.8 * (1 - k)})`
          for (let i = 0; i < 2; i++) {
            ctx.beginPath()
            ctx.ellipse(targetCenterX, topY, (6 + (k * 2 + i * 0.5) % 1 * 18) * unit, (4 + (k * 2 + i * 0.5) % 1 * 10) * unit, 0, 0, Math.PI * 2)
            ctx.stroke()
          }
          this.drawNote(ctx, Math.round(targetCenterX + 12 * unit), Math.round(topY - k * 16 * unit), unit, '#fff1c8')
        }
        break
      }
      case 'crystal-chime': {
        // The crystals ring: colour rings pulse out, shards of light rise and
        // the air hums with notes.
        const cy3 = targetBaseY - targetHeight * 0.5
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 3; i++) {
          const k = (progress * 2 + i / 3) % 1
          ctx.strokeStyle = `rgba(${i === 1 ? '120, 200, 255' : '170, 120, 255'}, ${0.7 * (1 - k)})`
          ctx.lineWidth = unit
          ctx.beginPath()
          ctx.ellipse(targetCenterX, cy3, k * 30 * unit, k * 18 * unit, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.fillStyle = `rgba(160, 120, 255, ${0.3 * punch})`
        ctx.beginPath()
        ctx.arc(targetCenterX, cy3, 16 * unit, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        for (let i = 0; i < 6; i++) {
          const seed = ((i * 41) % 100) / 100
          const t = (progress * 1.5 + seed) % 1
          ctx.fillStyle = i % 2 ? '#c8b0ff' : '#a8e8ff'
          const x = Math.round(targetCenterX + (seed - 0.5) * 28 * unit)
          const y = Math.round(cy3 - t * 30 * unit)
          ctx.fillRect(x, y, unit, 2 * unit)
          ctx.fillRect(x - unit, y + unit / 2, 3 * unit, unit / 2)
        }
        this.drawNote(ctx, Math.round(targetCenterX - 10 * unit), Math.round(cy3 - progress * 26 * unit), unit, '#d8c8ff')
        break
      }
      case 'lamp-lit': {
        // The wick catches: a warm pool of light swells round the lamp and
        // moths come to it.
        const ly = targetTop + targetHeight * 0.3
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const r = (10 + 24 * Math.min(1, progress * 2)) * unit
        const g = ctx.createRadialGradient(targetCenterX, ly, 0, targetCenterX, ly, r)
        g.addColorStop(0, `rgba(255, 210, 120, ${0.55 * (1 - progress * 0.5)})`)
        g.addColorStop(1, 'rgba(255, 170, 60, 0)')
        ctx.fillStyle = g
        ctx.fillRect(targetCenterX - r, ly - r, r * 2, r * 2)
        ctx.restore()
        for (let i = 0; i < 3; i++) {
          const a = progress * 8 + i * 2.1
          ctx.fillStyle = '#efe6d0'
          ctx.fillRect(Math.round(targetCenterX + Math.cos(a) * 10 * unit), Math.round(ly + Math.sin(a * 1.3) * 6 * unit), unit, unit)
        }
        break
      }
      case 'aurora-burst': {
        // Ribbons of green and violet light ripple across the sky above.
        const sky = targetTop - 30 * unit
        const fade = progress < 0.2 ? progress / 0.2 : progress > 0.8 ? (1 - progress) / 0.2 : 1
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const bands: Array<[string, number]> = [['90, 255, 170', 0], ['150, 110, 255', 1.4], ['80, 220, 255', 2.6]]
        for (const [rgb, off] of bands) {
          for (let i = -40; i <= 40; i++) {
            const x = targetCenterX + i * 3 * unit
            const wave = Math.sin(i * 0.18 + progress * 6 + off) * 8 * unit
            const h = (14 + Math.sin(i * 0.3 + off + progress * 4) * 6) * unit
            const g = ctx.createLinearGradient(0, sky + wave - h, 0, sky + wave + h)
            g.addColorStop(0, `rgba(${rgb}, 0)`)
            g.addColorStop(0.5, `rgba(${rgb}, ${0.32 * fade * (1 - Math.abs(i) / 44)})`)
            g.addColorStop(1, `rgba(${rgb}, 0)`)
            ctx.fillStyle = g
            ctx.fillRect(Math.round(x), Math.round(sky + wave - h), 3 * unit, Math.round(h * 2))
          }
        }
        ctx.restore()
        for (let i = 0; i < 8; i++) {
          const t = (progress * 1.3 + i / 8) % 1
          ctx.fillStyle = `rgba(220, 255, 240, ${1 - t})`
          ctx.fillRect(Math.round(targetCenterX + Math.sin(i * 2.3) * 24 * unit), Math.round(targetBaseY - targetHeight * 0.4 - t * 40 * unit), unit, unit)
        }
        break
      }
      case 'fish-catch': {
        // The line goes taut, and a silver fish flips out of the ice hole.
        const hx = targetCenterX + 10 * unit
        const hy = targetBaseY - 2 * unit
        const t = clampNumber((progress - 0.15) / 0.6, 0, 1)
        const fx2 = hx - t * 14 * unit
        const fy2 = hy - Math.sin(t * Math.PI) * 26 * unit
        ctx.strokeStyle = 'rgba(240, 240, 240, 0.8)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(targetCenterX, targetTop + targetHeight * 0.4)
        ctx.lineTo(progress < 0.15 ? hx : fx2, progress < 0.15 ? hy : fy2)
        ctx.stroke()
        if (progress >= 0.15) {
          ctx.save()
          ctx.translate(Math.round(fx2), Math.round(fy2))
          ctx.rotate(Math.sin(progress * 30) * 0.5)
          ctx.fillStyle = '#9ab8c8'
          ctx.fillRect(-3 * unit, -unit, 6 * unit, 2 * unit)
          ctx.fillStyle = '#d8eef8'
          ctx.fillRect(-2 * unit, -unit, 4 * unit, unit)
          ctx.fillStyle = '#6a8898'
          ctx.fillRect(3 * unit, -2 * unit, unit, 4 * unit)
          ctx.restore()
        }
        if (progress < 0.35) {
          ctx.strokeStyle = `rgba(220, 240, 255, ${1 - progress / 0.35})`
          ctx.beginPath()
          ctx.ellipse(hx, hy, (2 + progress * 30) * unit, (1 + progress * 12) * unit, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        break
      }
      case 'mammoth-trumpet': {
        // Trunk up, a great trumpet: sound rings roll out and snow shakes
        // off the shaggy back.
        const mx = targetCenterX - targetHeight * 0.35
        const my = targetTop + targetHeight * 0.25
        ctx.strokeStyle = `rgba(255, 250, 235, ${0.8 * (1 - progress)})`
        ctx.lineWidth = unit
        for (let i = 0; i < 3; i++) {
          const k = (progress * 2 + i / 3) % 1
          ctx.beginPath()
          ctx.arc(mx, my, k * 30 * unit, Math.PI * 0.9, Math.PI * 1.6)
          ctx.stroke()
        }
        for (let i = 0; i < 10; i++) {
          const t = (progress * 1.5 + i / 10) % 1
          ctx.fillStyle = `rgba(250, 252, 255, ${1 - t})`
          ctx.fillRect(Math.round(targetCenterX + (i - 5) * 4 * unit), Math.round(targetTop + targetHeight * 0.2 + t * t * targetHeight * 0.7), unit, unit)
        }
        this.drawNote(ctx, Math.round(mx - 10 * unit), Math.round(my - progress * 20 * unit), unit, '#fff1c8')
        break
      }
      case 'yeti-snowball': {
        // The yeti scoops snow and lobs a fat snowball that bursts at your feet.
        const sx = targetCenterX
        const sy = targetTop + targetHeight * 0.3
        const t = clampNumber(progress / 0.55, 0, 1)
        const ex = sx - 30 * unit
        const ey = targetBaseY
        if (t < 1) {
          const x = sx + (ex - sx) * t
          const y = sy + (ey - sy) * t - Math.sin(t * Math.PI) * 24 * unit
          ctx.fillStyle = '#ffffff'
          ctx.beginPath()
          ctx.arc(x, y, 3 * unit, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#cfe0ec'
          ctx.fillRect(Math.round(x), Math.round(y), 2 * unit, 2 * unit)
        } else {
          const k = (progress - 0.55) / 0.45
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2
            ctx.fillStyle = `rgba(255, 255, 255, ${1 - k})`
            ctx.fillRect(Math.round(ex + Math.cos(a) * k * 16 * unit), Math.round(ey + Math.sin(a) * k * 8 * unit - k * 6 * unit), 2 * unit, 2 * unit)
          }
        }
        break
      }
      case 'harvest-pop': {
        // The crop pops out of the soil with a bounce, sparkles and a heart.
        const t = clampNumber(progress / 0.5, 0, 1)
        const y = targetBaseY - targetHeight * 0.5 - Math.sin(t * Math.PI) * 20 * unit
        ctx.fillStyle = '#ffb030'
        ctx.beginPath()
        ctx.ellipse(targetCenterX, y, 4 * unit, 3 * unit, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#4f9a3a'
        ctx.fillRect(Math.round(targetCenterX - unit), Math.round(y - 5 * unit), 2 * unit, 3 * unit)
        ctx.fillStyle = '#fff4c0'
        ctx.fillRect(Math.round(targetCenterX - 2 * unit), Math.round(y - 2 * unit), unit, unit)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + progress * 3
          const r = (6 + progress * 12) * unit
          ctx.fillStyle = `rgba(255, 240, 150, ${1 - progress})`
          ctx.fillRect(Math.round(targetCenterX + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.6), unit, unit)
        }
        specks('#7a5a3a', 6, 8, 2)
        if (progress > 0.5) this.drawHeart(ctx, Math.round(targetCenterX), Math.round(y - 10 * unit - (progress - 0.5) * 20 * unit), unit, '#ff7aa8')
        break
      }
      case 'water-sprinkle': {
        // A watering can tips: drops patter down and the leaves perk up.
        const cx2 = targetCenterX + 8 * unit
        const cy2 = targetTop + targetHeight * 0.1 - 6 * unit
        ctx.fillStyle = '#6a9ab8'
        ctx.fillRect(Math.round(cx2), Math.round(cy2), 6 * unit, 4 * unit)
        ctx.fillRect(Math.round(cx2 - 4 * unit), Math.round(cy2 + unit), 4 * unit, unit)
        for (let i = 0; i < 10; i++) {
          const t = (progress * 3 + i / 10) % 1
          ctx.fillStyle = '#9ad8ff'
          ctx.fillRect(Math.round(cx2 - 5 * unit - (i % 4) * 2 * unit), Math.round(cy2 + 2 * unit + t * (targetBaseY - cy2)), unit, 2 * unit)
        }
        ctx.strokeStyle = `rgba(160, 216, 255, ${0.7 * (1 - progress)})`
        ctx.beginPath()
        ctx.ellipse(targetCenterX, targetBaseY - unit, (4 + progress * 10) * unit, (1 + progress * 3) * unit, 0, 0, Math.PI * 2)
        ctx.stroke()
        break
      }
      case 'hen-egg': {
        // A cluck, a flap, and a fresh egg rolls out of the nesting box.
        const t = clampNumber((progress - 0.2) / 0.5, 0, 1)
        const ex = targetCenterX + t * 14 * unit
        const ey = targetBaseY - 3 * unit - Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 6 * unit
        ctx.fillStyle = '#f6efe0'
        ctx.beginPath()
        ctx.ellipse(ex, ey, 2 * unit, 2.6 * unit, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(ex - unit), Math.round(ey - 2 * unit), unit, unit)
        for (let i = 0; i < 4; i++) {
          const k = (progress * 2 + i / 4) % 1
          ctx.fillStyle = `rgba(255, 255, 255, ${1 - k})`
          ctx.fillRect(Math.round(targetCenterX + (i - 2) * 5 * unit), Math.round(targetTop + targetHeight * 0.3 - k * 10 * unit), 2 * unit, unit)
        }
        break
      }
      case 'ship-coins': {
        // The bin lid slams, and coins fountain up as the day's sale lands.
        for (let i = 0; i < 10; i++) {
          const seed = ((i * 37) % 100) / 100
          const t = clampNumber(progress * 1.4 - seed * 0.3, 0, 1)
          const x = targetCenterX + (seed - 0.5) * 24 * unit * t
          const y = targetTop - Math.sin(t * Math.PI) * 26 * unit + t * 10 * unit
          ctx.fillStyle = '#ffd24a'
          ctx.fillRect(Math.round(x), Math.round(y), 2 * unit, 2 * unit)
          ctx.fillStyle = '#fff6c8'
          ctx.fillRect(Math.round(x), Math.round(y), unit, unit)
        }
        break
      }
      case 'coffin-open': {
        // The lid creaks open, two red eyes blink in the dark, a cloud of
        // bats bursts out, and the lid slams shut.
        const ey = targetTop + targetHeight * 0.3
        if (progress > 0.15 && progress < 0.6) {
          ctx.fillStyle = '#ff3040'
          ctx.fillRect(Math.round(targetCenterX - 3 * unit), Math.round(ey), 2 * unit, unit)
          ctx.fillRect(Math.round(targetCenterX + unit), Math.round(ey), 2 * unit, unit)
        }
        for (let i = 0; i < 10; i++) {
          const t = clampNumber((progress - 0.3) * 1.8 - (i % 5) * 0.04, 0, 1)
          if (t <= 0 || t >= 1) continue
          const dir = i % 2 ? 1 : -1
          const x = targetCenterX + dir * (4 + (i * 7) % 30) * unit * t
          const y = ey - t * (24 + (i * 5) % 20) * unit
          const flap = Math.sin(progress * 60 + i) > 0 ? 1 : 0
          ctx.fillStyle = '#2a1a2a'
          ctx.fillRect(Math.round(x - 2 * unit), Math.round(y - flap * unit), 2 * unit, unit)
          ctx.fillRect(Math.round(x + unit), Math.round(y - flap * unit), 2 * unit, unit)
          ctx.fillRect(Math.round(x), Math.round(y), unit, unit)
        }
        break
      }
      case 'bat-burst': {
        // A great swirl of bats pours from the towers under a blood moon.
        const sky = targetTop + targetHeight * 0.1
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(200, 30, 50, ${0.25 * punch})`
        ctx.beginPath()
        ctx.arc(targetCenterX + 30 * unit, sky - 30 * unit, 14 * unit, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + progress * 5
          const r = (10 + progress * 50 + (i % 4) * 6) * unit
          const x = targetCenterX + Math.cos(a) * r
          const y = sky + Math.sin(a) * r * 0.45 - progress * 20 * unit
          const flap = Math.sin(progress * 50 + i) > 0 ? 1 : 0
          ctx.fillStyle = '#1e1420'
          ctx.fillRect(Math.round(x - 2 * unit), Math.round(y - flap * unit), 2 * unit, unit)
          ctx.fillRect(Math.round(x + unit), Math.round(y - flap * unit), 2 * unit, unit)
        }
        break
      }
      case 'clock-chime': {
        // BONG: the clock face flares, rings roll out and notes drift.
        const cy3 = targetTop + targetHeight * 0.3
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255, 230, 160, ${0.4 * punch})`
        ctx.beginPath()
        ctx.arc(targetCenterX, cy3, 10 * unit, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        ctx.strokeStyle = `rgba(255, 240, 200, ${0.8 * (1 - progress)})`
        ctx.lineWidth = unit
        for (let i = 0; i < 3; i++) {
          const r = ((progress * 2 + i / 3) % 1) * 50 * unit
          ctx.beginPath()
          ctx.ellipse(targetCenterX, cy3, r, r * 0.6, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        this.drawNote(ctx, Math.round(targetCenterX + 14 * unit), Math.round(cy3 - progress * 24 * unit), unit, '#fff1c8')
        break
      }
      case 'cauldron-bubble': {
        // The great cauldron boils over: green bubbles balloon and pop, a
        // column of glowing steam twists up, and sparks spiral round it.
        const top = targetTop + targetHeight * 0.35
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 8; i++) {
          const k = (progress * 1.5 + i / 8) % 1
          ctx.fillStyle = `rgba(120, 255, 140, ${0.35 * (1 - k)})`
          ctx.beginPath()
          ctx.arc(targetCenterX + Math.sin(i * 1.7 + k * 4) * 8 * unit, top - k * 50 * unit, (4 + k * 8) * unit, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
        for (let i = 0; i < 10; i++) {
          const k = (progress * 2 + i / 10) % 1
          const a = k * Math.PI * 4 + i
          ctx.fillStyle = i % 2 ? '#c8a0ff' : '#a0ffb0'
          ctx.fillRect(Math.round(targetCenterX + Math.cos(a) * 14 * unit), Math.round(top - k * 40 * unit + Math.sin(a) * 4 * unit), unit, unit)
        }
        for (let i = 0; i < 5; i++) {
          const k = (progress * 3 + i / 5) % 1
          ctx.strokeStyle = `rgba(160, 255, 170, ${1 - k})`
          ctx.lineWidth = unit
          ctx.beginPath()
          ctx.arc(targetCenterX + (i - 2) * 6 * unit, top, (1 + k * 4) * unit, 0, Math.PI * 2)
          ctx.stroke()
        }
        break
      }
      case 'ghost-wail': {
        // The manor's windows flare green and ghosts drift out, wailing.
        for (let i = 0; i < 4; i++) {
          const t = clampNumber(progress * 1.4 - i * 0.12, 0, 1)
          if (t <= 0) continue
          const x = targetCenterX + (i - 1.5) * 18 * unit + Math.sin(t * 6 + i) * 6 * unit
          const y = targetTop + targetHeight * 0.4 - t * 40 * unit
          ctx.globalAlpha = 0.8 * (1 - t)
          ctx.fillStyle = '#e8f4ff'
          ctx.beginPath()
          ctx.arc(x, y, 4 * unit, Math.PI, 0)
          ctx.fill()
          ctx.fillRect(Math.round(x - 4 * unit), Math.round(y), 8 * unit, 4 * unit)
          ctx.fillStyle = '#24303a'
          ctx.fillRect(Math.round(x - 2 * unit), Math.round(y - unit), unit, unit)
          ctx.fillRect(Math.round(x + unit), Math.round(y - unit), unit, unit)
          ctx.fillRect(Math.round(x - unit), Math.round(y + unit), 2 * unit, unit)
          ctx.globalAlpha = 1
        }
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(120, 255, 170, ${0.18 * punch})`
        ctx.fillRect(Math.round(targetCenterX - targetHeight * 0.4), Math.round(targetTop + targetHeight * 0.2), Math.round(targetHeight * 0.8), Math.round(targetHeight * 0.5))
        ctx.restore()
        break
      }
      case 'sun-flare': {
        // The golden disc blazes: a sunburst of rays and drifting motes.
        const sy = targetTop + targetHeight * 0.25
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + progress
          const len = (20 + punch * 40) * unit
          ctx.strokeStyle = `rgba(255, 220, 120, ${0.4 * (1 - progress * 0.6)})`
          ctx.lineWidth = 2 * unit
          ctx.beginPath()
          ctx.moveTo(targetCenterX + Math.cos(a) * 8 * unit, sy + Math.sin(a) * 8 * unit)
          ctx.lineTo(targetCenterX + Math.cos(a) * len, sy + Math.sin(a) * len)
          ctx.stroke()
        }
        ctx.fillStyle = `rgba(255, 240, 180, ${0.5 * punch})`
        ctx.beginPath()
        ctx.arc(targetCenterX, sy, 10 * unit, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        break
      }
      case 'crowd-roar': {
        // The colosseum erupts: confetti and petals rain, sound rings roll
        // out over the stands, and the banners snap.
        for (let i = 0; i < 30; i++) {
          const seed = ((i * 37) % 100) / 100
          const t = (progress * 1.2 + seed) % 1
          const x = targetCenterX + (seed - 0.5) * targetHeight * 1.4
          const y = targetTop - 10 * unit + t * targetHeight * 0.6
          ctx.fillStyle = ['#ff6b6b', '#ffd24a', '#ffffff', '#c84aff', '#ff9a3d'][i % 5]!
          ctx.fillRect(Math.round(x + Math.sin(t * 10 + i) * 3 * unit), Math.round(y), unit, unit)
        }
        ctx.strokeStyle = `rgba(255, 245, 220, ${0.7 * (1 - progress)})`
        ctx.lineWidth = unit
        for (let i = 0; i < 3; i++) {
          const r = ((progress * 2 + i / 3) % 1) * targetHeight * 0.8
          ctx.beginPath()
          ctx.ellipse(targetCenterX, targetTop + targetHeight * 0.4, r, r * 0.4, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        break
      }
      case 'chariot-dash': {
        // The horse rears, wheels spin, and a dust trail streaks away.
        const run = Math.round(progress * progress * 40 * unit)
        for (let i = 0; i < 8; i++) {
          const k = (progress * 3 + i / 8) % 1
          ctx.fillStyle = `rgba(220, 200, 160, ${0.7 * (1 - k)})`
          ctx.beginPath()
          ctx.arc(targetCenterX + run + (k * 20 + 6) * unit, targetBaseY - 2 * unit - k * 6 * unit, (2 + k * 4) * unit, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.strokeStyle = '#6a4a2a'
        ctx.lineWidth = unit
        ctx.beginPath()
        ctx.arc(targetCenterX - run * 0.2, targetBaseY - 4 * unit, 4 * unit, progress * 30, progress * 30 + Math.PI * 1.5)
        ctx.stroke()
        break
      }
      case 'aqueduct-flow': {
        // Water gushes along the channel and spills sparkling off the end.
        const top = targetTop + 3 * unit
        for (let i = 0; i < 12; i++) {
          const k = (progress * 3 + i / 12) % 1
          ctx.fillStyle = i % 3 ? '#7ac8f0' : '#e0f6ff'
          ctx.fillRect(Math.round(targetCenterX - targetHeight * 0.5 + k * targetHeight), Math.round(top), 2 * unit, unit)
        }
        for (let i = 0; i < 8; i++) {
          const k = (progress * 2 + i / 8) % 1
          ctx.fillStyle = `rgba(160, 220, 255, ${1 - k})`
          ctx.fillRect(Math.round(targetCenterX + targetHeight * 0.3 + Math.sin(i) * 3 * unit), Math.round(top + k * targetHeight * 0.9), unit, 2 * unit)
        }
        break
      }
      case 'portal-warp': {
        // The gate wakes: its runes ignite, the water surface swells, sparks
        // spiral into the arch, and a pillar of light swallows the traveller.
        const vx = targetCenterX
        const vy = targetTop + targetHeight * 0.5
        const spin = progress * Math.PI * 10
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        // Swelling vortex glow inside the arch.
        const glow = clampNumber(progress * 1.6, 0, 1)
        for (let i = 3; i > 0; i--) {
          ctx.fillStyle = `rgba(${40 + i * 20}, ${170 + i * 25}, ${200 + i * 15}, ${0.16 * glow})`
          ctx.beginPath()
          ctx.ellipse(vx, vy, (8 + i * 7) * unit * (0.6 + glow * 0.6), (12 + i * 9) * unit * (0.6 + glow * 0.6), 0, 0, Math.PI * 2)
          ctx.fill()
        }
        // Spiral arms of sparks pulled inward.
        for (let i = 0; i < 48; i++) {
          const k = ((i / 48) + progress * 1.8) % 1
          const r = (1 - k) * 70 * unit
          const a = spin + i * 2.399 + k * 6
          const x = vx + Math.cos(a) * r
          const y = vy + Math.sin(a) * r * 0.6
          const c = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#5fe6f0' : '#7ae8ff'
          ctx.fillStyle = c
          const size = (k > 0.8 ? 4 : k > 0.4 ? 3 : 2) * unit
          ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size)
        }
        // Orbiting runes around the gate.
        for (let i = 0; i < 6; i++) {
          const a = -spin * 0.4 + (i / 6) * Math.PI * 2
          const x = vx + Math.cos(a) * 30 * unit
          const y = vy + Math.sin(a) * 18 * unit
          ctx.fillStyle = `rgba(170, 245, 255, ${0.9 * glow})`
          ctx.fillRect(Math.round(x - unit), Math.round(y - 2 * unit), 2 * unit, unit)
          ctx.fillRect(Math.round(x), Math.round(y - unit), unit, 3 * unit)
        }
        // The pillar of light, then the white-out before the jump.
        if (progress > 0.45) {
          const k = clampNumber((progress - 0.45) / 0.4, 0, 1)
          const bw = (4 + k * 22) * unit
          const grad = ctx.createLinearGradient(vx - bw, 0, vx + bw, 0)
          grad.addColorStop(0, 'rgba(40, 190, 210, 0)')
          grad.addColorStop(0.5, `rgba(230, 255, 255, ${0.85 * k})`)
          grad.addColorStop(1, 'rgba(40, 190, 210, 0)')
          ctx.fillStyle = grad
          ctx.fillRect(Math.round(vx - bw), 0, Math.round(bw * 2), Math.round(targetBaseY + 30 * unit))
        }
        ctx.restore()
        break
      }
      case 'portal-arrive': {
        // The far gate bursts open: a beam slams down, a shockwave of light
        // rolls across the ground, and stardust fountains out and settles.
        const vx = targetCenterX
        const vy = targetTop + targetHeight * 0.5
        const base = targetBaseY + 16 * unit
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const fade = 1 - progress
        // Beam fading out from the sky.
        const bw = (26 - progress * 22) * unit
        const grad = ctx.createLinearGradient(vx - bw, 0, vx + bw, 0)
        grad.addColorStop(0, 'rgba(40, 190, 210, 0)')
        grad.addColorStop(0.5, `rgba(230, 255, 255, ${0.8 * fade * fade})`)
        grad.addColorStop(1, 'rgba(40, 190, 210, 0)')
        ctx.fillStyle = grad
        ctx.fillRect(Math.round(vx - bw), 0, Math.round(bw * 2), Math.round(base))
        // Shockwave rings on the ground.
        for (let i = 0; i < 3; i++) {
          const k = clampNumber(progress * 1.4 - i * 0.12, 0, 1)
          if (k <= 0 || k >= 1) continue
          ctx.strokeStyle = i === 1 ? `rgba(122, 232, 255, ${1 - k})` : `rgba(110, 230, 240, ${1 - k})`
          ctx.lineWidth = 2 * unit
          ctx.beginPath()
          ctx.ellipse(vx, base, k * 90 * unit, k * 32 * unit, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        // Stardust fountain.
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2 + i
          const sp = (30 + (i * 17) % 40) * unit
          const t = progress
          const x = vx + Math.cos(a) * sp * t
          const y = vy - Math.sin(Math.abs(a)) * sp * t * 0.8 + t * t * 50 * unit
          ctx.fillStyle = i % 4 === 0 ? `rgba(255, 255, 255, ${fade})` : i % 4 === 1 ? `rgba(122, 232, 255, ${fade})` : `rgba(110, 230, 240, ${fade})`
          ctx.fillRect(Math.round(x), Math.round(y), 2 * unit, 2 * unit)
        }
        // The vortex still swirling as it calms.
        ctx.fillStyle = `rgba(80, 210, 225, ${0.35 * fade})`
        ctx.beginPath()
        ctx.ellipse(vx, vy, 16 * unit, 22 * unit, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        break
      }
      case 'forge-sparks': {
        // The smith's hammer rings: sparks fountain off the anvil.
        for (let i = 0; i < 14; i++) {
          const seed = ((i * 73) % 100) / 100
          const t = (progress * 2.2 + seed) % 1
          const x = targetCenterX + (seed - 0.5) * 2 * 18 * unit * t
          const y = targetBaseY - targetHeight * 0.35 - Math.sin(t * Math.PI) * 22 * unit + t * 8 * unit
          ctx.fillStyle = t < 0.5 ? '#fff2a8' : '#ff8b3d'
          ctx.fillRect(Math.round(x), Math.round(y), unit, unit)
        }
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255, 140, 60, ${0.25 * punch})`
        ctx.beginPath()
        ctx.arc(targetCenterX, targetBaseY - targetHeight * 0.35, 22 * unit, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        break
      }
      case 'bell-ring': {
        // The bell swings: sound rings spread from the belfry, notes drift off.
        const by = targetTop + Math.round(targetHeight * 0.2)
        ctx.strokeStyle = `rgba(255, 240, 200, ${0.8 * (1 - progress)})`
        ctx.lineWidth = unit
        for (let i = 0; i < 3; i++) {
          const r = ((progress * 3 + i / 3) % 1) * 40 * unit
          ctx.beginPath()
          ctx.ellipse(targetCenterX, by, r, r * 0.6, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        for (let i = 0; i < 3; i++) this.drawNote(ctx, Math.round(targetCenterX + (i - 1) * 14 * unit + Math.sin(progress * 6 + i) * 4 * unit), Math.round(by - progress * 30 * unit - i * 6 * unit), unit, '#fff1c8')
        break
      }
      case 'chimney-puff': {
        // A fat puff of smoke from the chimney, and the door swings open a crack.
        for (let i = 0; i < 5; i++) {
          const t = clampNumber(progress * 1.3 - i * 0.1, 0, 1)
          if (t <= 0) continue
          const r = (3 + t * 7) * unit
          ctx.fillStyle = `rgba(226, 222, 214, ${0.75 * (1 - t)})`
          ctx.beginPath()
          ctx.arc(targetCenterX + targetHeight * 0.18 + Math.sin(t * 4 + i) * 5 * unit, targetTop - t * 34 * unit, r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255, 196, 110, ${0.4 * punch})`
        ctx.fillRect(targetCenterX - 4 * unit, targetBaseY - 14 * unit, 8 * unit, 12 * unit)
        ctx.restore()
        break
      }
      case 'villager-chat':
        break
      default: {
        // tree-sway, animal-squash, building-nudge, flare, lantern-flip,
        // sit, read, and crate-shift are owned by the scene pass and the
        // generic kind garnish below; no extra accent here.
        break
      }
    }

    // Every interaction gets an answer bubble over its target.
    this.drawEmoteBubble(ctx, action, targetCenterX, targetTop, time, unit)

    if (action.kind === 'pet') {
      ctx.fillStyle = '#ff9bb0'
      ctx.fillRect(cx - 3 * unit, cy - 6 * unit, 2 * unit, 2 * unit)
      ctx.fillRect(cx + unit, cy - 6 * unit, 2 * unit, 2 * unit)
      ctx.fillRect(cx - 2 * unit, cy - 4 * unit, 4 * unit, 2 * unit)
      ctx.fillRect(cx - unit, cy - 2 * unit, 2 * unit, unit)
    } else if (action.kind === 'harvest' || action.kind === 'forage' || action.kind === 'feed') {
      ctx.fillStyle = action.kind === 'harvest' ? '#8ecf63' : '#f0c26f'
      const radius = Math.round((3 + 5 * punch) * unit)
      ctx.fillRect(cx - radius, cy - unit, radius * 2, unit)
      ctx.fillRect(cx - unit, cy - radius, unit, radius * 2)
      ctx.fillStyle = '#fff0bd'
      ctx.fillRect(cx - unit, cy - unit, unit, unit)
    } else if (action.kind === 'drink' && WATER_ACTION_TYPES.has(action.targetType)) {
      const target = this.staticScene.find((entry) => entry.key === action.targetKey)
      const waterY = cy - Math.round((target?.height ?? 8) * this.spriteScale * 0.55)
      const radius = (4 + 3 * punch) * unit
      ctx.strokeStyle = '#c9f3ff'
      ctx.lineWidth = unit
      ctx.beginPath()
      ctx.arc(cx, waterY, radius, Math.PI, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#fff1af'
      for (let index = 0; index < 3; index++) {
        const angle = Math.PI + (index + 1) * Math.PI / 4
        const sparkleX = Math.round(cx + Math.cos(angle) * radius)
        const sparkleY = Math.round(waterY + Math.sin(angle) * radius)
        ctx.fillRect(sparkleX, sparkleY, unit, unit)
      }
    } else if (action.kind === 'warm' && FLARE_ACTION_TYPES.has(action.targetType)) {
      const target = this.staticScene.find((entry) => entry.key === action.targetKey)
      const topY = cy - Math.round((target?.height ?? 12) * this.spriteScale)
      const flare = Math.max(2, Math.round((2 + 3 * punch) * unit))
      ctx.fillStyle = '#ffd36f'
      ctx.fillRect(cx - flare, topY, flare * 2, unit)
      ctx.fillRect(cx - unit, topY - flare, unit, flare * 2)
      ctx.fillStyle = '#fff1af'
      const rise = Math.round(progress * 6) * unit
      ctx.fillRect(cx - 4 * unit, topY - 2 * unit - rise, unit, unit)
      ctx.fillRect(cx + 3 * unit, topY - 4 * unit - rise, 2 * unit, 2 * unit)
      ctx.fillRect(cx, topY - 6 * unit - rise, unit, unit)
    } else if ((action.kind === 'read' || action.kind === 'watch') && action.targetType !== 'portalGate') {
      ctx.strokeStyle = '#fff1af'
      ctx.lineWidth = unit
      ctx.beginPath()
      ctx.arc(cx, cy, (7 + 10 * punch) * unit, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawLandmarkGlow(
    ctx: CanvasRenderingContext2D,
    landmarkId: string | null,
    camX: number,
    camY: number,
    time: number
  ): void {
    if (!landmarkId) return
    const landmark = worldMap.landmarks.find((item) => item.id === landmarkId)
    if (!landmark) return
    const ts = this.tileSize
    const pulse = 0.5 + 0.5 * Math.sin(time / 650)
    // A ground marker: its center is projected onto the tilted plane.
    const cx = this.projectX(landmark.x * ts + ts / 2, landmark.y * ts + ts / 2, camX, camY)
    const cy = this.projectY(landmark.y * ts + ts / 2, camY)
    const radius = ts * (0.6 + 0.12 * pulse)
    ctx.save()
    ctx.globalAlpha = 0.12 + 0.1 * pulse
    ctx.fillStyle = '#ffd9a0'
    ctx.beginPath()
    ctx.ellipse(cx, cy, radius, radius * ROW_COMPRESS, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /**
   * Change the viewport size, e.g. on rotation or a window resize. Caches
   * that depend on the view (vignette, fringe, light map) are rebuilt.
   */
  resize(viewWidth: number, viewHeight: number): void {
    if (viewWidth === this.viewWidth && viewHeight === this.viewHeight) return
    this.viewWidth = viewWidth
    this.viewHeight = viewHeight
    this.vignette = null
    this.fringe = null
    this.atmosphere.resize(viewWidth, viewHeight)
  }

  /** Soft warm light in the middle, gentle dusk in the corners. Built once per context. */
  private drawVignette(ctx: CanvasRenderingContext2D): void {
    if (this.vignette === null || this.vignetteCtx !== ctx) {
      const cx = this.viewWidth / 2
      const cy = this.viewHeight / 2
      // Radii from the short side and the diagonal, so a portrait view
      // gets the same soft falloff instead of a hard ring.
      const inner = Math.min(this.viewWidth, this.viewHeight) * 0.3
      const outer = Math.hypot(this.viewWidth, this.viewHeight) * 0.56
      const gradient = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer)
      gradient.addColorStop(0, 'rgba(255, 214, 150, 0.07)')
      gradient.addColorStop(0.55, 'rgba(84, 56, 28, 0)')
      gradient.addColorStop(1, 'rgba(43, 26, 12, 0.32)')
      this.vignette = gradient
      this.vignetteCtx = ctx
    }
    ctx.fillStyle = this.vignette
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight)
  }

  /** Faint foreground fringe at the bottom edge, so the world reads as a diorama. */
  private drawFringe(ctx: CanvasRenderingContext2D): void {
    const height = Math.max(10, Math.round(this.tileSize * 0.45))
    if (this.fringe === null) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, this.viewWidth)
      canvas.height = height
      const fringeCtx = canvas.getContext('2d')
      if (fringeCtx) {
        const rng = mulberry32(0xf41aae)
        // Scalloped blade silhouette along the top of the strip.
        for (let x = 0; x < canvas.width; x += 2) {
          const blade = 2 + Math.floor(rng() * Math.max(2, height * 0.5))
          fringeCtx.fillStyle = rng() < 0.5 ? 'rgba(26, 40, 24, 0.55)' : 'rgba(33, 50, 30, 0.55)'
          fringeCtx.fillRect(x, Math.max(0, height - blade), 2, blade)
        }
        const gradient = fringeCtx.createLinearGradient(0, height * 0.3, 0, height)
        gradient.addColorStop(0, 'rgba(16, 24, 14, 0)')
        gradient.addColorStop(1, 'rgba(16, 24, 14, 0.5)')
        fringeCtx.fillStyle = gradient
        fringeCtx.fillRect(0, 0, canvas.width, height)
      }
      this.fringe = canvas
    }
    ctx.drawImage(this.fringe, 0, this.viewHeight - height)
  }
}
