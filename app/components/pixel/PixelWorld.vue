<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useAutopilot, type AutopilotStatus } from '~/composables/useAutopilot'
import { usePlayerControls } from '~/composables/usePlayerControls'
import { useWorldInteractions } from '~/composables/useWorldInteractions'
import { objectKey } from '~/utils/world-interactions'
import { MAP_REV } from '~/utils/world-shift'
import { propSprites } from '~/utils/pixel-sprite-bank'
import { useGameState } from '~/composables/useGameState'
import { createCombat } from '~/utils/game-combat'
import { BOAT_PRICE, ENEMIES, ITEMS, MOUNTS, type MountId } from '~/utils/game-data'
import { havenTiles, lairSpawnTiles } from '~/utils/game-lairs'
import { FERRY_FARE, FERRY_REACH, ferryEndNames, findWaterRoute, nearestFerryEnd, pointAlong, type FerryChoice, type FerryEnd } from '~/utils/ferry-routes'
import { ARMOR_TIERS, AUTOPLAY_REWARD, BITE_MAX_MS, BITE_MIN_MS, COOK_MS, CROPS, ENERGY_PER_S, FOOD, HUNGER_PER_S, RECIPES, STALL_GOODS, STRIKE_MS, SWORD_TIERS, TIRED, WELL_FED, cropStage, rollRegionalCatch, type CropKind } from '~/utils/game-life'
import { BOND_LEVELS, FISH_TREATS, GIFT_EVERY_MS, GRUMPY_BELOW, HISS_EVERY_MS, HISS_RANGE_TILES, MOOD_PER_S, PET_BOND, PET_BOND_COOLDOWN_MS, PET_MOOD, PURR_COOLDOWN_MS, SNIFF_EVERY_MS, SNIFF_RANGE_TILES, TRAVEL_ENERGY_COST, TRAVEL_MOOD_COST, TRAVEL_MOOD_NEEDED, WANT_BELOW, bondLevel, rollGift } from '~/utils/game-willow'
import type { RenderCatBubble } from '~/utils/world-renderer'
import GameHud from '~/components/pixel/GameHud.vue'
import TravelTag from '~/components/pixel/TravelTag.vue'
import WillowNote from '~/components/pixel/WillowNote.vue'
import { isTouchDevice } from '~/utils/touch-device'
import { LEVEL_NOTES, readSeenNotes, saveSeenNotes, willowNote, type WillowNoteId } from '~/utils/willow-notes'
import { useWorldRoamers } from '~/composables/useWorldRoamers'
import { frameAt, playerWalkAnimation } from '~/utils/world-animation'
import { hexRgb, paintChartFloor, paintMinimap, paletteByCode } from '~/utils/world-map-raster'
import { createCollisionGrid, getLandmarkAt, getObjectFootprint, solidObjectTypes, worldMap, type WorldObject } from '~/utils/world-map'
import { WorldClock, formatHour, regionAt, skyAt, type RegionBox } from '~/utils/world-atmosphere'
import worldRegions from '~/utils/world-regions.json'
import { clearJournal, loadJournal, saveJournal } from '~/utils/world-save'
import { WorldRenderer, type PlayerDirection, type RenderCompanionState, type RenderCrop, type RenderDash, type RenderEnemy, type RenderFishing, type RenderState, type SwordTier } from '~/utils/world-renderer'

/**
 * Gameplay is defined in tiles, not pixels, so it follows the map's own tile
 * size: at 32px tiles the viewport is 768x480 world pixels and the player
 * crosses 3.75 tiles per second, and the same numbers stay correct if the
 * world's tile size changes again.
 */
const VIEW_TILES_W = 24
const VIEW_TILES_H = 15
const MOVE_TILES_PER_SEC = 3.75
const CAMERA_LERP = 7
const MAX_FRAME_DT = 0.05
const MESSAGE_RANGE = 1
/** Movement cues are throttled so the sound layer hears a steady stride, not every frame. */
const MOVE_CUE_MS = 250

const props = defineProps<{ label?: string }>()

/** Entering a landmark emits its id and label; leaving emits null. */
const emit = defineEmits<{
  'location-change': [location: { id: string; label: string } | null]
  'message-change': [message: string | null]
  'interaction-prompt': [prompt: { label: string; verb: string; type: string } | null]
  'interaction-toast': [toast: string | null]
  'autopilot-status': [status: AutopilotStatus]
  'minimap-visibility': [visible: boolean]
  /** The region underfoot changed. */
  'region-change': [region: { id: string; label: string; biome: string } | null]
  /** The in-game clock ticked over a ten-minute mark. */
  'clock-change': [clock: { hour: number; label: string; night: boolean }]
  /** A landmark was found for the first time (or the journal loaded, with id null). */
  'discovery': [found: { id: string | null; label: string | null; count: number; total: number }]
  /** The full-screen world map opened or closed. */
  'map-open': [open: boolean]
  /** The first frame of the world is on screen: the loading card can go. */
  'ready': []
}>()

const rootEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)
const controls = usePlayerControls(rootEl)

const tileSize = worldMap.tileSize > 0 ? worldMap.tileSize : 16
/**
 * The view follows the screen's own shape, so a phone held upright gets a
 * tall view instead of a cropped strip of a wide one. Small screens show
 * fewer tiles (bigger sprites); a desktop shows the classic 24x15.
 */
function fitView(cssW: number, cssH: number): { w: number; h: number } {
  const aspect = Math.min(3, Math.max(0.3, cssW / Math.max(1, cssH)))
  const area = Math.min(VIEW_TILES_W * VIEW_TILES_H, Math.max(130, (cssW * cssH) / (40 * 40)))
  const w = Math.round(Math.sqrt(area * aspect) * tileSize)
  return { w, h: Math.round(w / aspect) }
}
// Server and first client render agree on the classic size; onMounted refits.
let VIEW_W = VIEW_TILES_W * tileSize
let VIEW_H = VIEW_TILES_H * tileSize
const viewSize = ref({ w: VIEW_W, h: VIEW_H })
/** Portal travel: the screen flash, and input frozen until the jump lands. */
const warpFlash = ref(false)
let warpUntil = 0
/** Every portal gate's centre in tiles, for the map layers. */
const portalPoints = worldMap.objects
  .filter((object) => object.type === 'portalGate')
  .map((object) => ({ x: object.x + (object.width ?? 1) / 2, y: object.y + (object.height ?? 1) / 2 }))
/** The last few gates a jump landed at, newest first, so the next jump goes somewhere fresh. */
const recentGates: string[] = []
/**
 * Where a gate sends you: never back where you stood, never one of your last
 * few landings, and gates you have never seen before win while any are left.
 * Across a run that walks you through every corner of the world.
 */
function pickGate<T extends { x: number; y: number; type: string }>(gates: readonly T[], fromKey: string): T | null {
  const used = new Set(game.state.gatesUsed)
  const others = gates.filter((gate) => objectKey(gate) !== fromKey)
  if (others.length === 0) return null
  const fresh = others.filter((gate) => !recentGates.includes(objectKey(gate)))
  const pool = fresh.length > 0 ? fresh : others
  const unseen = pool.filter((gate) => !used.has(objectKey(gate)))
  const from = unseen.length > 0 ? unseen : pool
  const dest = from[Math.floor(Math.random() * from.length)]!
  recentGates.unshift(objectKey(dest))
  recentGates.length = Math.min(recentGates.length, Math.max(1, Math.min(8, Math.floor(gates.length / 3))))
  return dest
}
/** The streak of light across the maps for the latest jump. */
const warpTrail = { active: false, fromX: 0, fromY: 0, toX: 0, toY: 0, bornAt: 0 }
const WARP_TRAIL_MS = 2600
const MOVE_SPEED = MOVE_TILES_PER_SEC * tileSize
/** Feet box: a quarter tile wide and three-sixteenths of a tile tall. */
const PLAYER_HALF_W = Math.round(tileSize / 4)
const PLAYER_HALF_H = Math.round((tileSize * 3) / 16)
const collisionGrid = createCollisionGrid()
/** Water tiles nothing solid stands on: open to a swimmer. */
const swimmable: boolean[][] = worldMap.ground.map((row) => Array.from(row, (c) => c === '~'))
for (const object of worldMap.objects) {
  if (!solidObjectTypes.has(object.type)) continue
  for (const tile of getObjectFootprint(object)) {
    const row = swimmable[tile.y]
    if (row) row[tile.x] = false
  }
}
/** Set each frame from the adventure state. */
let canSwim = false
const renderer = new WorldRenderer({ viewWidth: VIEW_W, viewHeight: VIEW_H })
/** Aspect ratio carried into the CSS so the frame always matches the canvas. */
const frameStyle = computed(() => ({ aspectRatio: `${viewSize.value.w} / ${viewSize.value.h}` }))
const ariaLabel = computed(() => {
  if (props.label) return props.label
  const spots = worldMap.landmarks.map((landmark) => landmark.label.toLowerCase()).join(', ')
  return `Cozy pixel world with ${spots}. Move with WASD, the arrow keys, or a touch drag.`
})

const player = {
  x: worldMap.spawn.x * tileSize + tileSize / 2,
  y: (worldMap.spawn.y + 1) * tileSize - PLAYER_HALF_H - 1,
  direction: 'down' as PlayerDirection,
  frame: 0,
  moving: false
}

/* ------------------------------------------------------------------ */
/* Time, weather and region                                            */
/* ------------------------------------------------------------------ */

const clock = new WorldClock()
const regions: readonly RegionBox[] = worldRegions.regions
let activeRegionId: string | null = null
let lastClockStep = -1
const reducedMotion = import.meta.client && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** Dev aid: `?at=x,y` starts the player on that tile, for checking any region. */
if (import.meta.client) {
  const at = new URLSearchParams(window.location.search).get('at')?.split(',').map(Number)
  if (at && at.length === 2 && at.every(Number.isFinite)) {
    player.x = at[0]! * tileSize + tileSize / 2
    player.y = (at[1]! + 1) * tileSize - PLAYER_HALF_H - 1
  }
}

/* ------------------------------------------------------------------ */
/* Journal: position, hour and discoveries survive a reload             */
/* ------------------------------------------------------------------ */

/** Landmarks count as found once the player comes within this many tiles. */
const DISCOVER_RANGE = 6
const SAVE_EVERY_MS = 4000
// `?new` starts a fresh journal: no saved spot, nothing discovered.
if (import.meta.client && new URLSearchParams(window.location.search).has('new')) clearJournal()
const journal = import.meta.client ? loadJournal() : null
/** Set once the player has dismissed the title card; the page tells us. */
let titleSeen = journal?.started === true
const discovered = new Set<string>(journal?.discovered ?? [])
let nextSaveAt = 0
if (journal && import.meta.client && !new URLSearchParams(window.location.search).has('at')) {
  player.x = journal.tileX * tileSize + tileSize / 2
  player.y = (journal.tileY + 1) * tileSize - PLAYER_HALF_H - 1
}

/** A collision-safe shove from a provoked interaction; it overrides movement while live. */
const knockback = {
  startX: 0,
  startY: 0,
  endX: 0,
  endY: 0,
  bornAt: 0,
  durationMs: 600,
  active: false
}

/* ------------------------------------------------------------------ */
/* Cat companion                                                       */
/* ------------------------------------------------------------------ */

/** She walks a little slower than the player and runs 1.6x her walk. */
const CAT_WALK_TILES_PER_SEC = 2.6
const CAT_RUN_MULTIPLIER = 1.6
const CAT_WALK_SPEED = CAT_WALK_TILES_PER_SEC * tileSize
const CAT_RUN_SPEED = CAT_WALK_SPEED * CAT_RUN_MULTIPLIER
/** A lazy trot between walk and run, for when she is close but catching up. */
const CAT_TROT_SPEED = CAT_WALK_SPEED * 1.2
/** Time constants for the smoothed speed, aim and facing. */
const CAT_ACCEL_LERP = 8
const CAT_AIM_LERP = 12
const CAT_TURN_LERP = 10
/** Her feet box is smaller than the player's, so she slips through gaps he cannot. */
const CAT_HALF_W = Math.max(4, Math.round(tileSize * 0.22))
const CAT_HALF_H = Math.max(3, Math.round(tileSize * 0.16))
/** Follow target: the player's position about 1.1s ago. */
const PLAYER_SAMPLE_MS = 150
const CAT_TRAIL_MS = 1100
const PLAYER_TRAIL_LENGTH = 24
/** She stops within this many tiles of the delayed target. */
const CAT_FOLLOW_STOP_TILES = 0.7
/** If she falls further behind than this, she trots to catch up. */
const CAT_CATCHUP_TILES = 2.5
/** Notice delay before she reacts to the player moving again. */
const CAT_NOTICE_MIN_MS = 600
const CAT_NOTICE_MAX_MS = 1400
/** Free-roam cadence: a short pause, then a wander/sit/stare activity. */
const CAT_IDLE_PAUSE_MIN_MS = 700
const CAT_IDLE_PAUSE_MAX_MS = 1800
const CAT_SIT_MIN_MS = 2200
const CAT_SIT_MAX_MS = 4200
const CAT_STARE_MIN_MS = 1600
const CAT_STARE_MAX_MS = 3000
/** A quiet meow every 8-15s of free-roam idleness. */
const CAT_MEOW_MIN_MS = 8000
const CAT_MEOW_MAX_MS = 15000
/** How long she stays settled after a pet. */
const CAT_PET_SIT_MS = 3500

type CatMode = 'follow' | 'notice' | 'run' | 'wander' | 'sit' | 'stare' | 'idle'

/** Her walk cycle: four frames at 140ms, a full stride every 560ms. */
const catWalkAnimation = { frameCount: 6, frameMs: 115 }
/** The same stride at 90ms while she is genuinely running. */
const catRunAnimation = { frameCount: 6, frameMs: 70 }
/** Sit and stare hold each frame much longer, so idle poses breathe. */
const catSitAnimation = { frameCount: 2, frameMs: 900 }
const catStareAnimation = { frameCount: 2, frameMs: 520 }

const cat = {
  x: 0,
  y: 0,
  direction: 'left' as PlayerDirection,
  frame: 0,
  /** True while she should show the walk sprite (follow, run or wander). */
  moving: false,
  /** True while she is actually stepping, so the walk clock only runs then. */
  stepping: false,
  running: false,
  sitting: true,
  staring: false,
  mode: 'idle' as CatMode,
  targetX: 0,
  targetY: 0,
  modeUntil: 0,
  walkTime: 0,
  idleTime: 0,
  nextMeowAt: 0,
  /** Current smoothed speed in world px/s. */
  speed: 0,
  /** Smoothed aim point, so a new delayed sample never kinks her path. */
  aimX: 0,
  aimY: 0,
  /** Smoothed facing vector, so left/right flips are gentle. */
  facingX: -1,
  facingY: 0,
  /** Seconds spent pushing against an obstacle; drives the local detour. */
  stuckTime: 0,
  /** While now < detourUntil she sidesteps instead of pushing straight on. */
  detourUntil: 0,
  detourX: 0,
  detourY: 0
}

/** Small deterministic PRNG: her idle choices stay stable within a session. */
let catSeed = 0x9e3779b9
function catRandom(): number {
  catSeed = (catSeed + 0x6d2b79f5) >>> 0
  let t = catSeed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function catRange(min: number, max: number): number {
  return min + catRandom() * (max - min)
}

/** One sampled player position, kept for the delayed follow target. */
interface PlayerTrailSample {
  t: number
  x: number
  y: number
}

const playerTrail: PlayerTrailSample[] = []
let trailClock = 0
let playerWasMoving = false

/** The player's position about 1.1s ago; the oldest sample until the trail fills. */
function delayedPlayerTarget(now: number): PlayerTrailSample {
  const cutoff = now - CAT_TRAIL_MS
  for (let i = playerTrail.length - 1; i >= 0; i--) {
    const sample = playerTrail[i]
    if (sample.t <= cutoff) return sample
  }
  return playerTrail[0] ?? { t: now, x: player.x, y: player.y }
}

/** True when the cat's small feet-box overlaps any solid tile. */
function catBoxBlocked(x: number, y: number): boolean {
  const left = Math.floor((x - CAT_HALF_W) / tileSize)
  const right = Math.floor((x + CAT_HALF_W) / tileSize)
  const top = Math.floor((y - CAT_HALF_H) / tileSize)
  const bottom = Math.floor((y + CAT_HALF_H) / tileSize)
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (blockedAt(tx, ty)) return true
    }
  }
  return false
}

/** Sub-pixel stepping per axis, the same wall-sliding rule the player uses. */
function tryCatMove(dx: number, dy: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
  const stepX = dx / steps
  const stepY = dy / steps
  for (let step = 0; step < steps; step++) {
    if (stepX !== 0 && !catBoxBlocked(cat.x + stepX, cat.y)) cat.x += stepX
    if (stepY !== 0 && !catBoxBlocked(cat.x, cat.y + stepY)) cat.y += stepY
  }
}

/** Walk toward a point; returns true once she is within `stopPx` of it. */
function moveCatToward(
  now: number,
  targetX: number,
  targetY: number,
  targetSpeed: number,
  dt: number,
  stopPx: number
): boolean {
  const dx = targetX - cat.x
  const dy = targetY - cat.y
  const dist = Math.hypot(dx, dy)
  if (dist <= stopPx) {
    cat.stepping = false
    cat.stuckTime = 0
    cat.speed += (0 - cat.speed) * (1 - Math.exp(-CAT_ACCEL_LERP * dt))
    return true
  }

  // Ease the speed toward the state's target: a cat accelerates over a few
  // frames instead of snapping to full pace, and eases out on arrival.
  cat.speed += (targetSpeed - cat.speed) * (1 - Math.exp(-CAT_ACCEL_LERP * dt))

  // Ease the aim toward the target so a new 150ms sample never kinks the
  // path. The stop check still uses the real target.
  const aimBlend = 1 - Math.exp(-CAT_AIM_LERP * dt)
  cat.aimX += (targetX - cat.aimX) * aimBlend
  cat.aimY += (targetY - cat.aimY) * aimBlend

  const aimDx = cat.aimX - cat.x
  const aimDy = cat.aimY - cat.y
  const aimDist = Math.hypot(aimDx, aimDy)
  if (aimDist < 0.001) {
    cat.stepping = false
    return Math.hypot(targetX - cat.x, targetY - cat.y) <= stopPx
  }

  // Direct pursuit, unless a recent block put her on a short sidestep.
  let moveX = aimDx / aimDist
  let moveY = aimDy / aimDist
  if (now < cat.detourUntil) {
    moveX = cat.detourX
    moveY = cat.detourY
  }

  // Smooth the facing vector, then only flip the cardinal direction when
  // the turn is meaningful. This keeps vertical travel from flickering.
  const turnBlend = 1 - Math.exp(-CAT_TURN_LERP * dt)
  cat.facingX += (moveX - cat.facingX) * turnBlend
  cat.facingY += (moveY - cat.facingY) * turnBlend
  const ax = Math.abs(cat.facingX)
  const ay = Math.abs(cat.facingY)
  if (ax > ay && ax > 0.15) cat.direction = cat.facingX > 0 ? 'right' : 'left'
  else if (ay > ax && ay > 0.15) cat.direction = cat.facingY > 0 ? 'down' : 'up'

  const step = Math.min(dist - stopPx, cat.speed * dt)
  if (step <= 0) {
    cat.stepping = false
    return Math.hypot(targetX - cat.x, targetY - cat.y) <= stopPx
  }

  const beforeX = cat.x
  const beforeY = cat.y
  tryCatMove(moveX * step, moveY * step)
  const moved = Math.abs(cat.x - beforeX) + Math.abs(cat.y - beforeY) > 0.001
  cat.stepping = moved

  if (moved) {
    cat.stuckTime = 0
  } else if (now >= cat.detourUntil) {
    // Pushing straight into a wall: after a beat, try a perpendicular
    // sidestep, probing both sides so she rounds a pond edge instead of
    // grinding against it forever.
    cat.stuckTime += dt
    if (cat.stuckTime > 0.35) {
      const px = -aimDy / aimDist
      const py = aimDx / aimDist
      const probe = Math.max(4, tileSize * 0.4)
      if (!catBoxBlocked(cat.x + px * probe, cat.y + py * probe)) {
        cat.detourX = px
        cat.detourY = py
      } else {
        cat.detourX = -px
        cat.detourY = -py
      }
      cat.detourUntil = now + 650
      cat.stuckTime = 0
    }
  }
  return Math.hypot(targetX - cat.x, targetY - cat.y) <= stopPx
}

/** A walkable tile centre 1-3 tiles from her current spot, or null if boxed in. */
function pickWanderPoint(): { x: number; y: number } | null {
  const catTileX = Math.floor(cat.x / tileSize)
  const catTileY = Math.floor(cat.y / tileSize)
  for (let attempt = 0; attempt < 14; attempt++) {
    const angle = catRandom() * Math.PI * 2
    const radius = 1 + catRandom() * 2
    const tx = Math.round(catTileX + Math.cos(angle) * radius)
    const ty = Math.round(catTileY + Math.sin(angle) * radius)
    if (blockedAt(tx, ty)) continue
    const x = tx * tileSize + tileSize / 2
    const y = ty * tileSize + tileSize / 2
    if (catBoxBlocked(x, y)) continue
    return { x, y }
  }
  return null
}

/** A random nearby cardinal direction, for watching a butterfly. */
function pickStareDirection(): PlayerDirection {
  const angle = catRandom() * Math.PI * 2
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}

/** The sound layer listens for this exact event; no audio lives here. */
function dispatchCatMeow(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('pw:cat-meow'))
}

/** Movement cue: throttled while walking, one final still cue on stopping. */
function dispatchPlayerMoveCue(now: number): void {
  if (typeof window === 'undefined') return
  if (player.moving) {
    // Hooves beat quicker than feet; a boat or turtle glides in silence.
    const ridingCue = riding ? (afloat ? 'water' : 'land') : undefined
    if (!moveCueMoving || now - lastMoveCueAt >= (ridingCue === 'land' ? 170 : MOVE_CUE_MS)) {
      moveCueMoving = true
      lastMoveCueAt = now
      window.dispatchEvent(
        new CustomEvent('pw:player-move', { detail: { x: player.x, y: player.y, moving: true, riding: ridingCue } })
      )
    }
  } else if (moveCueMoving) {
    moveCueMoving = false
    window.dispatchEvent(
      new CustomEvent('pw:player-move', { detail: { x: player.x, y: player.y, moving: false } })
    )
  }
}

/** Landmark cue: the same discovery that drives the location-change emit. */
function dispatchLandmarkCue(landmark: { id: string; x: number; y: number }): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('pw:landmark', { detail: { id: landmark.id, x: landmark.x, y: landmark.y } })
  )
}

function isCatIdle(): boolean {
  return cat.mode === 'wander' || cat.mode === 'sit' || cat.mode === 'stare' || cat.mode === 'idle'
}

/** Clear any in-flight sidestep when she changes activity. */
function resetCatSteering(): void {
  cat.stuckTime = 0
  cat.detourUntil = 0
  cat.aimX = cat.x
  cat.aimY = cat.y
}

/** A short settle between activities, sitting quietly. */
function enterIdlePause(now: number): void {
  cat.mode = 'idle'
  cat.modeUntil = now + catRange(CAT_IDLE_PAUSE_MIN_MS, CAT_IDLE_PAUSE_MAX_MS)
  cat.idleTime = 0
  cat.moving = false
  cat.stepping = false
  cat.running = false
  cat.sitting = true
  cat.staring = false
  resetCatSteering()
}

/** Pick a sit or a stare after a wander, or when there is nowhere to walk. */
function enterIdlePose(now: number): void {
  if (catRandom() < 0.5) {
    cat.mode = 'sit'
    cat.modeUntil = now + catRange(CAT_SIT_MIN_MS, CAT_SIT_MAX_MS)
    cat.sitting = true
    cat.staring = false
  } else {
    cat.mode = 'stare'
    cat.modeUntil = now + catRange(CAT_STARE_MIN_MS, CAT_STARE_MAX_MS)
    cat.direction = pickStareDirection()
    cat.sitting = false
    cat.staring = true
  }
  cat.idleTime = 0
  cat.moving = false
  cat.stepping = false
  cat.running = false
  resetCatSteering()
}

/** Every few seconds she chooses her own little activity. */
function pickActivity(now: number): void {
  const roll = catRandom()
  if (roll < 0.5) {
    const point = pickWanderPoint()
    if (point) {
      cat.mode = 'wander'
      cat.targetX = point.x
      cat.targetY = point.y
      cat.modeUntil = now + 8000
      cat.idleTime = 0
      cat.moving = true
      cat.stepping = false
      cat.running = false
      cat.sitting = false
      cat.staring = false
      resetCatSteering()
      return
    }
  }
  enterIdlePose(now)
}

/** The player is still and she has caught up: settle and start free roam. */
function enterFreeRoam(now: number): void {
  cat.mode = 'idle'
  cat.modeUntil = now + catRange(CAT_IDLE_PAUSE_MIN_MS, CAT_IDLE_PAUSE_MAX_MS)
  cat.idleTime = 0
  cat.moving = false
  cat.stepping = false
  cat.running = false
  cat.sitting = true
  cat.staring = false
  cat.nextMeowAt = now + catRange(CAT_MEOW_MIN_MS, CAT_MEOW_MAX_MS)
  resetCatSteering()
}

/** Her whole brain, driven from the same tick as the player. */
function updateCat(now: number, dt: number): void {
  // Sample the player on a fixed cadence for the delayed follow target.
  trailClock += dt * 1000
  if (trailClock >= PLAYER_SAMPLE_MS) {
    trailClock %= PLAYER_SAMPLE_MS
    playerTrail.push({ t: now, x: player.x, y: player.y })
    if (playerTrail.length > PLAYER_TRAIL_LENGTH) playerTrail.shift()
  }

  const playerMoving = player.moving
  const justStarted = playerMoving && !playerWasMoving
  playerWasMoving = playerMoving

  // She does not snap to attention: she finishes her idle moment first,
  // then runs. The meow marks the moment she notices.
  if (justStarted && isCatIdle()) {
    cat.mode = 'notice'
    cat.modeUntil = now + catRange(CAT_NOTICE_MIN_MS, CAT_NOTICE_MAX_MS)
    cat.idleTime = 0
    cat.moving = false
    cat.stepping = false
    cat.running = false
    resetCatSteering()
    dispatchCatMeow()
  }

  // If the player stops again while she is still deciding, she settles.
  if (!playerMoving && cat.mode === 'notice') enterFreeRoam(now)

  switch (cat.mode) {
    case 'notice': {
      cat.moving = false
      cat.stepping = false
      cat.sitting = !cat.staring
      cat.speed += (0 - cat.speed) * (1 - Math.exp(-CAT_ACCEL_LERP * dt))
      cat.idleTime += dt * 1000
      cat.frame = cat.staring
        ? frameAt(cat.idleTime, catStareAnimation)
        : frameAt(cat.idleTime, catSitAnimation)
      if (now >= cat.modeUntil) {
        cat.mode = 'run'
      }
      break
    }
    case 'run': {
      const target = delayedPlayerTarget(now)
      cat.targetX = target.x
      cat.targetY = target.y
      const gap = Math.hypot(target.x - cat.x, target.y - cat.y)
      // Far behind: a genuine chase. Close: settle into a lazy trot.
      const targetSpeed =
        gap > 3 * tileSize ? CAT_RUN_SPEED : gap > 1.2 * tileSize ? CAT_TROT_SPEED : CAT_WALK_SPEED
      const close = moveCatToward(now, target.x, target.y, targetSpeed, dt, CAT_FOLLOW_STOP_TILES * tileSize)
      cat.moving = true
      cat.sitting = false
      cat.staring = false
      if (close) {
        if (playerMoving) {
          cat.mode = 'follow'
        } else {
          enterFreeRoam(now)
        }
      }
      break
    }
    case 'follow': {
      const target = delayedPlayerTarget(now)
      cat.targetX = target.x
      cat.targetY = target.y
      const gap = Math.hypot(target.x - cat.x, target.y - cat.y)
      // Walk when close, trot in the middle, and genuinely run when the
      // delayed target has pulled far ahead.
      const targetSpeed =
        gap > CAT_CATCHUP_TILES * tileSize
          ? CAT_RUN_SPEED
          : gap > 1.2 * tileSize
            ? CAT_TROT_SPEED
            : CAT_WALK_SPEED
      const close = moveCatToward(now, target.x, target.y, targetSpeed, dt, CAT_FOLLOW_STOP_TILES * tileSize)
      cat.moving = true
      cat.sitting = false
      cat.staring = false
      if (close && !playerMoving) enterFreeRoam(now)
      break
    }
    case 'wander': {
      const close = moveCatToward(now, cat.targetX, cat.targetY, CAT_WALK_SPEED * 0.8, dt, 2)
      cat.moving = true
      cat.sitting = false
      cat.staring = false
      if (close || now >= cat.modeUntil) enterIdlePose(now)
      break
    }
    case 'sit':
    case 'stare':
    case 'idle': {
      cat.moving = false
      cat.stepping = false
      cat.speed += (0 - cat.speed) * (1 - Math.exp(-CAT_ACCEL_LERP * dt))
      cat.idleTime += dt * 1000
      cat.frame = cat.mode === 'stare'
        ? frameAt(cat.idleTime, catStareAnimation)
        : frameAt(cat.idleTime, catSitAnimation)
      if (now >= cat.modeUntil) {
        if (cat.mode === 'idle') pickActivity(now)
        else enterIdlePause(now)
      }
      break
    }
  }

  // The run flag follows her actual pace, so walk-to-run and run-to-walk
  // transitions read as acceleration rather than a mode switch.
  cat.running = cat.moving && cat.speed > CAT_WALK_SPEED * 1.15

  // Walk frames run on her own clock, so stopping and starting never snaps
  // the stride back to frame zero. The pass pose is her neutral stand.
  if (cat.stepping) {
    cat.walkTime += dt * 1000
    cat.frame = frameAt(cat.walkTime, cat.running ? catRunAnimation : catWalkAnimation)
  } else if (cat.moving) {
    cat.frame = 1
  }

  // A quiet meow every 8-15s of free-roam idleness.
  if (isCatIdle() && now >= cat.nextMeowAt) {
    dispatchCatMeow()
    cat.nextMeowAt = now + catRange(CAT_MEOW_MIN_MS, CAT_MEOW_MAX_MS)
  }
}

/** Spawn her a tile away from the player, on the first walkable candidate. */
function catSpawnPoint(): { x: number; y: number } {
  const candidates = [
    { x: player.x - tileSize, y: player.y },
    { x: player.x + tileSize, y: player.y },
    { x: player.x, y: player.y - tileSize },
    { x: player.x, y: player.y + tileSize },
    { x: player.x - tileSize, y: player.y - tileSize }
  ]
  for (const point of candidates) {
    if (!catBoxBlocked(point.x, point.y)) return point
  }
  return { x: player.x, y: player.y }
}

const catSpawn = catSpawnPoint()
cat.x = catSpawn.x
cat.y = catSpawn.y
cat.targetX = cat.x
cat.targetY = cat.y
cat.aimX = cat.x
cat.aimY = cat.y

/* ------------------------------------------------------------------ */
/* World interactions                                                  */
/* ------------------------------------------------------------------ */

/** Object types that walk around instead of standing on their placed tile. */
const ROAMER_TYPES = new Set([
  'knight', 'witch', 'soldier', 'archer', 'spearman', 'captain',
  'villagerMan', 'villagerWoman', 'villagerChild', 'farmerNpc', 'merchantNpc', 'elderNpc', 'smithNpc', 'minerNpc', 'foremanNpc', 'snowVillager',
  'vampireLord', 'nightHunter', 'ghoul', 'legionary', 'senator',
  'astronomerNpc', 'teaMasterNpc', 'ferrymanNpc', 'beachcomberNpc', 'shepherdNpc',
  'perfumerNpc', 'mycologistNpc',
  'jarlNpc', 'nomadNpc', 'prospectorNpc', 'pirateCaptainNpc', 'harbormasterNpc', 'herbalistNpc', 'pearlDiverNpc', 'crystalSageNpc'
])

const interactions = useWorldInteractions({
  tileSize,
  objects: worldMap.objects,
  movingTypes: ROAMER_TYPES,
  movingTargets: () => roamers,
  onPetCat: (now: number) => {
    cat.mode = 'sit'
    cat.modeUntil = now + CAT_PET_SIT_MS
    cat.sitting = true
    cat.staring = false
    cat.moving = false
    cat.stepping = false
    resetCatSteering()
    dispatchCatMeow()
    willowPetted(now)
  },
  onHarvest: (key: string, harvested: boolean) => {
    renderer.setObjectHidden(key, harvested)
  },
  onSit: () => {
    // The render state reads interactions.sitting directly.
  },
  isGone: (key: string) => game.state.taken.includes(key),
  onBeforeInteract: (target, now) => adventureInteract(target, now),
  onTeleport: (fromKey: string) => {
    const gates = worldMap.objects.filter((object) => object.type === 'portalGate')
    const dest = pickGate(gates, fromKey)
    if (!dest) return
    const name = (dest.message ?? 'a far gate').split('.')[0]!
    const from = gates.find((gate) => objectKey(gate) === fromKey)
    if (from) {
      warpTrail.fromX = from.x + (from.width ?? 1) / 2
      warpTrail.fromY = from.y + (from.height ?? 1) / 2
      warpTrail.toX = dest.x + (dest.width ?? 1) / 2
      warpTrail.toY = dest.y + (dest.height ?? 1) / 2
      warpTrail.bornAt = performance.now()
      warpTrail.active = true
    }
    warpUntil = performance.now() + 900
    warpFlash.value = false
    requestAnimationFrame(() => { warpFlash.value = true })
    // Jump while the flash is at full white, then step out of the far gate.
    window.setTimeout(() => {
      const w = dest.width ?? 1
      const h = dest.height ?? 1
      const tx = dest.x + Math.floor(w / 2)
      // The first open tile in front of the gate, spiralling out if blocked.
      let placed = false
      for (let r = 0; r < 4 && !placed; r++) {
        for (let dx = -r; dx <= r && !placed; dx++) {
          const x = (tx + dx) * tileSize + tileSize / 2
          const y = (dest.y + h + r + 1) * tileSize - PLAYER_HALF_H - 1
          if (!boxBlocked(x, y)) {
            player.x = x
            player.y = y
            placed = true
          }
        }
      }
      if (!placed) return
      player.direction = 'down'
      // Willow comes through too, landing right beside you.
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, 0]] as const) {
        const cx = player.x + ox * tileSize
        const cy = player.y + oy * tileSize
        if (!catBoxBlocked(cx, cy)) {
          cat.x = cx
          cat.y = cy
          break
        }
      }
      cat.targetX = cat.x
      cat.targetY = cat.y
      cat.direction = 'right'
      resetCatSteering()
      knockback.active = false
      const target = cameraTarget()
      camera.x = target.x
      camera.y = target.y
      updateNearby(Math.floor(player.x / tileSize), Math.floor(player.y / tileSize))
      interactions.arrive(dest, `Whoosh! The portal spits you out at ${name}.`)
      game.noteGate(objectKey(dest), dest.x + Math.floor((dest.width ?? 1) / 2), dest.y + (dest.height ?? 1) + 1)
      if (from) game.noteGate(fromKey, from.x + Math.floor((from.width ?? 1) / 2), from.y + (from.height ?? 1) + 1)
      combat.grantInvuln(performance.now(), 1500)
      window.dispatchEvent(new CustomEvent('pw:interact', { detail: { cue: 'interact', type: 'portalGate', x: dest.x, y: dest.y } }))
    }, 260)
    window.setTimeout(() => { warpFlash.value = false }, 1300)
  },
  onKnockback: (fromX: number, fromY: number, tiles: number, durationMs: number, mode: 'away' | 'toward' = 'away') => {
    const dx = player.x - fromX
    const dy = player.y - fromY
    const len = Math.hypot(dx, dy) || 1
    // A lure pulls the player toward its target; everything else shoves away.
    const dir = mode === 'toward' ? -1 : 1
    // Walk the shove out pixel by pixel so it stops flush at the first obstacle.
    const maxTravel = tiles * tileSize
    const stepX = (dx / len) * 4 * dir
    const stepY = (dy / len) * 4 * dir
    let endX = player.x
    let endY = player.y
    for (let travelled = 0; travelled < maxTravel; travelled += 4) {
      if (boxBlocked(endX + stepX, endY + stepY)) break
      endX += stepX
      endY += stepY
    }
    if (Math.abs(endX - player.x) < 1 && Math.abs(endY - player.y) < 1) return
    knockback.startX = player.x
    knockback.startY = player.y
    knockback.endX = endX
    knockback.endY = endY
    knockback.bornAt = performance.now()
    knockback.durationMs = durationMs
    knockback.active = true
  }
})

watch(interactions.prompt, () => refreshPrompt())

watch(interactions.toast, (toast) => {
  emit('interaction-toast', toast ? toast.text : null)
})

/* ------------------------------------------------------------------ */
/* Autopilot                                                           */
/* ------------------------------------------------------------------ */

/** How far from a place you found yourself the autopilot may wander. */
const AUTOPILOT_REACH_TILES = 22

/** The autopilot only goes near places you discovered on foot, so exploring stays yours. */
function autopilotMayGo(tileX: number, tileY: number): boolean {
  for (const landmark of worldMap.landmarks) {
    if (!discovered.has(landmark.id)) continue
    if (Math.max(Math.abs(landmark.x - tileX), Math.abs(landmark.y - tileY)) <= AUTOPILOT_REACH_TILES) return true
  }
  return false
}

const autopilot = useAutopilot({
  tileSize,
  blocked: () => collisionGrid,
  objects: worldMap.objects,
  landmarks: worldMap.landmarks,
  onInteract: () => interactions.interact(performance.now()),
  allowed: autopilotMayGo
})

watch(
  autopilot.status,
  (status) => {
    emit('autopilot-status', { ...status })
  },
  { deep: true }
)

const camera = { x: 0, y: 0 }
let walkTime = 0
let activeLandmarkId: string | null = null
let activeMessage: string | null = null
let lastTileX = -1
let lastTileY = -1
let rafId = 0
let lastFrameTime = 0
let ctx2d: CanvasRenderingContext2D | null = null
/** Throttle state for the decoupled movement cue. */
let lastMoveCueAt = 0
let moveCueMoving = false

/** The collision grid marks solid tiles (water, props) as true. */
function blockedAt(tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= worldMap.width || ty >= worldMap.height) return true
  if (collisionGrid[ty]?.[tx] !== true) return false
  return !(canSwim && swimmable[ty]?.[tx] === true)
}

/** True when the player's small feet-box overlaps any solid tile. */
function boxBlocked(x: number, y: number): boolean {
  const left = Math.floor((x - PLAYER_HALF_W) / tileSize)
  const right = Math.floor((x + PLAYER_HALF_W) / tileSize)
  const top = Math.floor((y - PLAYER_HALF_H) / tileSize)
  const bottom = Math.floor((y + PLAYER_HALF_H) / tileSize)
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (blockedAt(tx, ty)) return true
    }
  }
  return false
}

/** Sub-pixel stepping per axis, so the player stops flush against walls and slides along them. */
function tryMove(dx: number, dy: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
  const stepX = dx / steps
  const stepY = dy / steps
  for (let step = 0; step < steps; step++) {
    if (stepX !== 0 && !boxBlocked(player.x + stepX, player.y)) player.x += stepX
    if (stepY !== 0 && !boxBlocked(player.x, player.y + stepY)) player.y += stepY
  }
}

function directionFrom(x: number, y: number): PlayerDirection {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  if (ax > ay) return x > 0 ? 'right' : 'left'
  if (ay > ax) return y > 0 ? 'down' : 'up'
  return player.direction
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Reused camera target, written in place each frame to keep the loop allocation-free. */
const cameraTargetPoint = { x: 0, y: 0 }

/** Follow the player, clamped to the world; a world smaller than the
 * viewport centers instead of pinning to its top-left corner. */
function cameraAxis(value: number, worldPx: number, viewPx: number): number {
  const span = worldPx - viewPx
  return span <= 0 ? span / 2 : clamp(value - viewPx / 2, 0, span)
}

function cameraTarget(): { x: number; y: number } {
  cameraTargetPoint.x = cameraAxis(player.x, worldMap.width * tileSize, VIEW_W)
  cameraTargetPoint.y = cameraAxis(player.y, worldMap.height * tileSize, VIEW_H)
  return cameraTargetPoint
}

/** Reused render payload; `WorldRenderer.render` reads it synchronously, so
 * the fields can be overwritten in place every frame. */
const companionState: RenderCompanionState = {
  x: 0,
  y: 0,
  moving: false,
  running: false,
  sitting: true,
  staring: false,
  frame: 0,
  direction: 'left'
}

/* ------------------------------------------------------------------ */
/* Roaming NPCs                                                        */
/* ------------------------------------------------------------------ */

/** A roamer spawns from a placed map object and walks its home area. */
const roamerSpawns = worldMap.objects
  .filter((object) => ROAMER_TYPES.has(object.type))
  .map((object) => ({
    type: object.type,
    key: `${object.type}:${object.x}:${object.y}`,
    x: object.x * tileSize + tileSize / 2,
    y: (object.y + (object.height ?? 1)) * tileSize - PLAYER_HALF_H - 1
  }))
const { roamers, update: updateRoamers } = useWorldRoamers(roamerSpawns, boxBlocked, tileSize)

// Hide the static entries for every roaming object: the roamer's animated
// position draws in the scene pass, so the anchor sprite must go.
for (const spawn of roamerSpawns) renderer.setObjectHidden(spawn.key, true)

const renderState: RenderState = {
  player: { x: 0, y: 0, direction: 'down', frame: 0, moving: false },
  camera: { x: 0, y: 0 },
  activeLandmarkId: null,
  companion: companionState,
  roamers,
  sky: null,
  regionId: null,
  reducedMotion
}

/** Tile distance from (tileX, tileY) to the object's whole footprint, so a
 * big barn reads up close along any wall, not just beside one corner. */
function footprintDistance(object: WorldObject, tileX: number, tileY: number): number {
  const width = Math.max(1, Math.floor(object.width ?? 1))
  const height = Math.max(1, Math.floor(object.height ?? 1))
  const dx = Math.max(object.x - tileX, 0, tileX - (object.x + width - 1))
  const dy = Math.max(object.y - tileY, 0, tileY - (object.y + height - 1))
  return Math.max(dx, dy)
}

/** Mark every landmark within reach as found, announcing each new one. */
function discoverNear(tileX: number, tileY: number): void {
  // Discoveries are yours: nothing counts as found while the autopilot drives.
  if (autopilot.status.value.active) return
  for (const landmark of worldMap.landmarks) {
    if (discovered.has(landmark.id)) continue
    if (Math.abs(landmark.x - tileX) > DISCOVER_RANGE || Math.abs(landmark.y - tileY) > DISCOVER_RANGE) continue
    discovered.add(landmark.id)
    emit('discovery', { id: landmark.id, label: landmark.label, count: discovered.size, total: worldMap.landmarks.length })
    drawMinimap(performance.now(), true)
    persist(performance.now())
  }
}

/** Write the journal now; the tick calls it on a slow cadence too. */
function persist(now: number): void {
  if (!import.meta.client) return
  nextSaveAt = now + SAVE_EVERY_MS
  const tileX = Math.floor(player.x / tileSize)
  const tileY = Math.floor(player.y / tileSize)
  // Only remember ground the player can actually stand on.
  if (boxBlocked(player.x, player.y)) return
  saveJournal({ tileX, tileY, hour: clock.hourAt(now), discovered: [...discovered], started: titleSeen, mapRev: MAP_REV })
}

/** Only objects that carry a message can speak; scanned on tile change. */
const messageObjects = worldMap.objects.filter((object) => object.message)

function updateNearby(tileX: number, tileY: number): void {
  if (tileX === lastTileX && tileY === lastTileY) return
  lastTileX = tileX
  lastTileY = tileY

  const landmark = getLandmarkAt(tileX, tileY)
  if (landmark) {
    if (landmark.id !== activeLandmarkId) {
      activeLandmarkId = landmark.id
      emit('location-change', { id: landmark.id, label: landmark.label })
      dispatchLandmarkCue(landmark)
    }
  } else if (activeLandmarkId !== null) {
    activeLandmarkId = null
    emit('location-change', null)
  }

  discoverNear(tileX, tileY)

  let message: string | null = null
  for (const object of messageObjects) {
    if (footprintDistance(object, tileX, tileY) <= MESSAGE_RANGE) {
      message = object.message ?? null
      break
    }
  }
  if (message !== activeMessage) {
    activeMessage = message
    emit('message-change', message)
  }
}

/* ------------------------------------------------------------------ */
/* Adventure: combat, loot, quests, abilities                          */
/* ------------------------------------------------------------------ */

const game = useGameState()
const zoneTiles = new Map<string, Array<readonly [number, number]>>()
let havens: Set<number> | null = null
function spawnTilesFor(zone: string): readonly (readonly [number, number])[] {
  const cached = zoneTiles.get(zone)
  if (cached) return cached
  if (zone.includes('@')) {
    // A boss lair by a landmark, or its whole region when the landmark is missing.
    const tiles = lairSpawnTiles(zone, {
      landmarks: worldMap.landmarks,
      regionTiles: spawnTilesFor,
      free: (x, y) => x >= 0 && y >= 0 && x < worldMap.width && y < worldMap.height && !collisionGrid[y]?.[x] && worldMap.ground[y]?.charAt(x) !== '-'
    })
    zoneTiles.set(zone, [...tiles])
    return tiles
  }
  const out: Array<readonly [number, number]> = []
  const region = regions.find((r) => r.id === zone)
  if (region) {
    // Roaming foes keep clear of villagers and gates, so towns stay calm.
    havens ??= havenTiles(worldMap.objects, worldMap.width)
    for (let y = region.y0; y <= region.y1; y++) {
      for (let x = region.x0; x <= region.x1; x++) {
        if (!collisionGrid[y]?.[x] && worldMap.ground[y]?.charAt(x) !== '-' && !havens.has(y * worldMap.width + x)) out.push([x, y])
      }
    }
  }
  zoneTiles.set(zone, out)
  return out
}
const combat = createCombat({
  tileSize,
  blocked: (x, y) => {
    const tx = Math.floor(x / tileSize)
    const ty = Math.floor(y / tileSize)
    if (tx < 0 || ty < 0 || tx >= worldMap.width || ty >= worldMap.height) return true
    return collisionGrid[ty]?.[tx] === true
  },
  spawnTiles: spawnTilesFor
})
const enemyStates: RenderEnemy[] = []
let dashState: RenderDash | null = null
let dashReadyAt = 0
let fallen = false
let inCombat = false
let combatUntil = 0
function sfx(name: string): void {
  window.dispatchEvent(new CustomEvent('pw:sfx', { detail: name }))
}
/** Hit-stop freezes the fight for a beat; shake jolts the camera. */
let hitStopUntil = 0
let shakeUntil = 0
let shakeMag = 0
function jolt(now: number, mag: number, ms: number, stop = 0): void {
  if (mag >= shakeMag || now >= shakeUntil) { shakeMag = mag; shakeUntil = now + ms }
  if (stop) hitStopUntil = Math.max(hitStopUntil, now + stop)
}
let swimming = false

/** Shove the player away from a point, stopping flush at walls. */
function shovePlayer(fromX: number, fromY: number, tiles: number, durationMs: number): void {
  const dx = player.x - fromX
  const dy = player.y - fromY
  const len = Math.hypot(dx, dy) || 1
  let endX = player.x
  let endY = player.y
  for (let t = 0; t < tiles * tileSize; t += 4) {
    const nx = endX + (dx / len) * 4
    const ny = endY + (dy / len) * 4
    if (boxBlocked(nx, ny)) break
    endX = nx
    endY = ny
  }
  knockback.startX = player.x
  knockback.startY = player.y
  knockback.endX = endX
  knockback.endY = endY
  knockback.bornAt = performance.now()
  knockback.durationMs = durationMs
  knockback.active = true
}

/** Hash a key to a stable 0..1, so each chest always holds the same loot. */
function keyRoll(key: string, salt: number): number {
  let h = 2166136261 ^ salt
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

/** Every rune barrier joined to this one, so a whole wall opens at once. */
function barrierWall(start: { x: number; y: number }): WorldObject[] {
  const all = worldMap.objects.filter((o) => o.type === 'runeBarrier')
  const wall: WorldObject[] = []
  const queue = [start]
  const seen = new Set<string>()
  while (queue.length) {
    const at = queue.pop()!
    for (const o of all) {
      const k = objectKey(o)
      if (seen.has(k)) continue
      if (Math.abs(o.x - at.x) <= 1 && Math.abs(o.y - at.y) <= 1) {
        seen.add(k)
        wall.push(o)
        queue.push(o)
      }
    }
  }
  return wall
}

function openBarrier(o: WorldObject): void {
  renderer.setObjectHidden(objectKey(o), true)
  for (const t of getObjectFootprint(o)) {
    const row = collisionGrid[t.y]
    if (row) row[t.x] = false
  }
}

/** Apply what the save says is already taken: open chests, gone relics, opened walls. */
function applyTaken(): void {
  const taken = new Set(game.state.taken)
  for (const o of worldMap.objects) {
    const key = objectKey(o)
    if (!taken.has(key)) continue
    if (o.type === 'chest') renderer.setObjectSprite(key, 'chestOpen')
    else if (o.type === 'runeBarrier') openBarrier(o)
    else renderer.setObjectHidden(key, true)
  }
}

type AdvTarget = { key: string; type: string; x: number; y: number; width: number; height: number }
function adventureInteract(target: AdvTarget, now: number): boolean {
  // The idle show keeps its own story: no menus or shops while it drives.
  if (autopilot.status.value.active) return false
  game.noteAction(target.type)
  if (game.talkTo(target.type)) return true
  if ((target.type === 'ferryBell' || target.type === 'ferryBoat') && boardFerry(target, now)) return true
  const life = lifeInteract(target, now)
  if (life) return true
  const scene = (text: string, consequence: Parameters<typeof interactions.arrive>[2]): void => {
    interactions.arrive(target, text, consequence)
    window.dispatchEvent(new CustomEvent('pw:interact', { detail: { cue: 'interact', type: target.type, x: target.x, y: target.y } }))
  }
  switch (target.type) {
    case 'chest': {
      if (!game.take(target.key)) return true
      renderer.setObjectSprite(target.key, 'chestOpen')
      game.state.chestsOpened += 1
      sfx('chest')
      const roll = keyRoll(target.key, 7)
      let text: string
      if (roll < 0.12 && game.state.maxHearts < 12) {
        game.addItem('heartContainer')
        text = 'A Heart Container! Your life grows.'
        game.banner('Heart Container!', 'One more heart, forever')
      } else if (roll < 0.5) {
        const n = 1 + Math.floor(keyRoll(target.key, 3) * 2)
        game.addItem('potion', n)
        text = `You found ${n} healing potion${n > 1 ? 's' : ''}!`
      } else {
        const coins = 10 + Math.floor(keyRoll(target.key, 5) * 30)
        game.addItem('coin', coins)
        text = `You found ${coins} gold coins!`
      }
      scene(text, 'ship-coins')
      return true
    }
    case 'relic': {
      if (!game.take(target.key)) return true
      renderer.setObjectHidden(target.key, true)
      game.addItem('relic')
      sfx('relic')
      const found = game.state.taken.filter((k) => k.startsWith('relic:')).length
      game.banner('Ancient Relic found!', `${found} of 12`)
      scene('A golden relic from a lost age. Old Inga in the Frozen Crags collects these.', 'temple-light')
      return true
    }
    case 'digSpot': {
      if (!game.take(target.key)) return true
      renderer.setObjectHidden(target.key, true)
      game.state.life.dug += 1
      sfx('chest')
      const roll = keyRoll(target.key, 11)
      let text: string
      if (roll < 0.06 && game.state.maxHearts < 12) {
        game.addItem('heartContainer')
        text = 'You dig up an iron box... a Heart Container! Your life grows.'
        game.banner('Buried treasure!', 'A Heart Container')
      } else if (roll < 0.31) {
        game.addItem('potion')
        text = 'Under the X: a stoppered bottle, still good. A healing potion!'
      } else {
        const coins = 15 + Math.floor(keyRoll(target.key, 13) * 31)
        game.addItem('coin', coins)
        text = `You dig and dig... clunk! A sea chest with ${coins} gold coins.`
        if (coins >= 38) game.banner('Buried treasure!', `${coins} gold coins`)
      }
      scene(text, 'ship-coins')
      return true
    }
    case 'glowcap': {
      if (!game.take(target.key)) return true
      renderer.setObjectHidden(target.key, true)
      game.addItem('glowcap')
      sfx('coin')
      scene(`You pick a glowing mushroom. (${game.count('glowcap')} glowcaps)`, 'harvest-pop')
      return true
    }
    case 'runeBarrier': {
      if (!game.hasAbility('unseal')) {
        scene('The runes are sealed tight. A Rune Key might open them.', 'statue-eyes')
        return true
      }
      for (const o of barrierWall(target)) {
        game.take(objectKey(o))
        openBarrier(o)
      }
      sfx('unseal')
      scene('The Rune Key glows, and the barrier dissolves into light!', 'aurora-burst')
      return true
    }
  }
  return false
}

/* ------------------------------------------------------------------ */
/* Ferries: ring the bell on a pier and a boat carries you across      */
/* ------------------------------------------------------------------ */

/** Boat routes, found on first use: `${ferry id}:${side}` to the route, or null. */
const ferryRoutes = new Map<string, FerryEnd[] | null>()
/** The crossing under way, if any: input waits and the camera rides along. */
/** At the ferry's tiller: you steer it across yourself, and step off at any shore. */
let ferryRide: { far: FerryEnd; place: string; launchedAt: number } | null = null
/** The sailing hint under the HUD: where the far pier lies from here. */
const ferryHint = ref('')
let ferryHintAt = 0
/** How far (tiles) a bell or moored ferry may stand from the pier end it serves. */
const FERRY_OBJECT_REACH = FERRY_REACH + 2
/** Brisk crossing pace, in tiles a second, and the time bounds on any crossing. */
/** The ferry under sail: a steady pace, a little quicker than walking. */
const FERRY_SPEED = 1.5

/** The ferry a bell or boat at (x, y) serves; null when it serves none. */
function ferryAt(x: number, y: number): FerryChoice | null {
  return nearestFerryEnd(worldMap.ferries, x, y, FERRY_OBJECT_REACH)
}

/**
 * Where a ferry lands: the far end's own name from the ferry's name
 * ("A – B Ferry"), else the nearest landmark close by, else its region.
 */
function ferryPlaceName(pick: FerryChoice): string {
  const names = ferryEndNames(pick.ferry)
  if (names) return pick.side === 'a' ? names.b : names.a
  const end = pick.far
  let best: string | null = null
  let bestD = 16 * 16
  for (const landmark of worldMap.landmarks) {
    const d = (landmark.x - end.x) ** 2 + (landmark.y - end.y) ** 2
    if (d < bestD) {
      bestD = d
      best = landmark.label
    }
  }
  return best ?? regionAt(regions, end.x, end.y)?.label ?? 'the far shore'
}

/** The prompt for a ferry bell or boat: where it will take you. */
function ferryPrompt(type: string, x: number, y: number): string | null {
  const pick = ferryAt(x, y)
  if (!pick) return null
  const place = ferryPlaceName(pick)
  return type === 'ferryBoat' ? `Board the ferry – sail to ${place}` : `Ring the bell – sail to ${place}`
}

function ferryRoute(pick: FerryChoice): FerryEnd[] | null {
  const key = `${pick.ferry.id}:${pick.side}`
  if (!ferryRoutes.has(key)) ferryRoutes.set(key, findWaterRoute(worldMap.ground, pick.near, pick.far))
  return ferryRoutes.get(key) ?? null
}

/** Ring the bell (or step aboard): pay the fare and cast off. */
function boardFerry(target: AdvTarget, now: number): boolean {
  if (ferryRide) return true
  const pick = ferryAt(target.x + Math.floor(target.width / 2), target.y + Math.floor(target.height / 2))
  if (!pick) return false
  const place = ferryPlaceName(pick)
  const paid = game.state.coins >= FERRY_FARE
  if (paid) game.state.coins -= FERRY_FARE
  if (paid) sfx('coin')
  interactions.stand()
  if (fishing) stopFishing()
  // A horse does not fit on the ferry: you lead it aboard and ride on foot.
  riding = false
  interactions.arrive(target, paid
    ? `Clang! The ferry pulls alongside. ${FERRY_FARE} coins, and she is yours to sail to ${place}.`
    : `Clang! The ferryman eyes your empty purse and lends you the ferry anyway. Sail her to ${place}.`, 'bell-ring')
  window.dispatchEvent(new CustomEvent('pw:interact', { detail: { cue: 'interact', type: target.type, x: target.x, y: target.y } }))
  const route = ferryRoute(pick)
  if (!route) {
    // No water joins the two piers (a map in the making): a quick fade across.
    warpUntil = now + 900
    warpFlash.value = false
    requestAnimationFrame(() => { warpFlash.value = true })
    window.setTimeout(() => landFerry(pick.far, place), 260)
    window.setTimeout(() => { warpFlash.value = false }, 1100)
    return true
  }
  // Push off from the pier: you take the tiller on the first open water.
  const launch = route.find((p) => swimmable[p.y]?.[p.x] === true && collisionGrid[p.y]?.[p.x] === true) ?? route[1] ?? route[0]
  if (launch) {
    player.x = launch.x * tileSize + tileSize / 2
    player.y = launch.y * tileSize + tileSize / 2
  }
  ferryRide = { far: pick.far, place, launchedAt: now }
  say(`The ferryman hands you the tiller. Steer for ${place}: the bearing is shown above, and the lane is dotted on your map. Run ashore anywhere to tie up.`)
  updateFerryHint(now, true)
  refreshPrompt()
  return true
}

/** While you hold the tiller: keep Willow aboard, update the bearing, and tie up at the shore. */
function sailFerry(now: number): void {
  const ride = ferryRide
  if (!ride) return
  cat.x = player.x
  cat.y = player.y
  cat.targetX = cat.x
  cat.targetY = cat.y
  updateFerryHint(now)
  // Run her onto any shore (after a moment clear of the launch) to step off.
  if (!swimming && now - ride.launchedAt > 600) {
    ferryRide = null
    ferryHint.value = ''
    const tx = Math.floor(player.x / tileSize)
    const ty = Math.floor(player.y / tileSize)
    const atPier = Math.abs(tx - ride.far.x) + Math.abs(ty - ride.far.y) <= 6
    landFerry({ x: tx, y: ty }, ride.place, atPier)
  }
}

/** The bearing line: how far, and which way, to the far pier. */
function updateFerryHint(now: number, force = false): void {
  const ride = ferryRide
  if (!ride || (!force && now - ferryHintAt < 250)) return
  ferryHintAt = now
  const dx = ride.far.x - player.x / tileSize
  const dy = ride.far.y - player.y / tileSize
  const dist = Math.round(Math.hypot(dx, dy))
  const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']
  const arrow = arrows[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]
  ferryHint.value = dist <= 3 ? `⛴ ${ride.place} is right here: run her ashore` : `⛴ Sail to ${ride.place}  ${arrow} ${dist} tiles`
}

/** Step off onto the far pier (or the first open tile beside it). */
function landFerry(end: FerryEnd, place: string, atPier = true): void {
  let placed = false
  for (let r = 0; r < 4 && !placed; r++) {
    for (let dy = -r; dy <= r && !placed; dy++) {
      for (let dx = -r; dx <= r && !placed; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
        const x = (end.x + dx) * tileSize + tileSize / 2
        const y = (end.y + dy) * tileSize + tileSize / 2
        if (!boxBlocked(x, y)) {
          player.x = x
          player.y = y
          placed = true
        }
      }
    }
  }
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, 1], [0, -1], [0, 0]] as const) {
    const cx = player.x + ox * tileSize
    const cy = player.y + oy * tileSize
    if (!catBoxBlocked(cx, cy)) {
      cat.x = cx
      cat.y = cy
      break
    }
  }
  cat.targetX = cat.x
  cat.targetY = cat.y
  resetCatSteering()
  knockback.active = false
  const target = cameraTarget()
  camera.x = target.x
  camera.y = target.y
  updateNearby(Math.floor(player.x / tileSize), Math.floor(player.y / tileSize))
  combat.grantInvuln(performance.now(), 1500)
  say(atPier
    ? `You bring the ferry in to the pier at ${place} and tie her up. Neatly done!`
    : 'You run the ferry up the beach and hop off. The ferryman will fetch her back.')
  refreshPrompt()
}

/** Ferry routes on a map: a dotted line from pier to pier, a little boat midway. */
function drawFerryLayer(ctx: CanvasRenderingContext2D, S: number): void {
  const ferries = worldMap.ferries
  if (!ferries || ferries.length === 0) return
  ctx.save()
  for (const ferry of ferries) {
    // The real route once sailed; until then, a straight line between piers.
    const route = ferryRoutes.get(`${ferry.id}:a`) ?? ferryRoutes.get(`${ferry.id}:b`)?.slice().reverse() ?? [ferry.a, ferry.b]
    const pts = route.map((p) => ({ x: p.x * S + S / 2, y: p.y * S + S / 2 }))
    ctx.setLineDash([Math.max(2, S * 1.5), Math.max(2, S * 1.5)])
    ctx.lineWidth = Math.max(1.5, S * 0.6)
    ctx.strokeStyle = 'rgba(44, 36, 22, 0.55)'
    ctx.beginPath()
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + 1, p.y + 1) : ctx.lineTo(p.x + 1, p.y + 1)))
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.95)'
    ctx.beginPath()
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    ctx.stroke()
    ctx.setLineDash([])
    // A little boat at the halfway point of the line.
    const mid = pointAlong(route, 0.5)
    const bx = mid.x * S + S / 2
    const by = mid.y * S + S / 2
    const u = Math.max(1, Math.round(S / 2))
    ctx.fillStyle = '#2c2416'
    ctx.fillRect(bx - 4 * u, by - u, 8 * u, 3 * u)
    ctx.fillStyle = '#94603a'
    ctx.fillRect(bx - 3 * u, by, 6 * u, u)
    ctx.fillStyle = '#fbf6e6'
    ctx.fillRect(bx - u, by - 4 * u, 2 * u, 3 * u)
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* Life: fishing, farming, cooking, sleeping, riding, shops, boards    */
/* ------------------------------------------------------------------ */

let riding = false
/** The mount drawn under you right now, picked by the ground underfoot. */
let mount: MountId = 'horse'
/** Riding a turtle or a boat across open water. */
let afloat = false

function hasMount(m: MountId): boolean {
  return m === 'horse' ? game.hasAbility('ride') : game.state.mounts.includes(m)
}
function anyMount(): boolean {
  return (Object.keys(MOUNTS) as MountId[]).some(hasMount)
}
/** The best mount for open water: the boat outruns the turtle. */
function waterMount(): MountId | null {
  return hasMount('boat') ? 'boat' : hasMount('turtle') ? 'turtle' : null
}
const isSnowy = (ch: string): boolean => ch === 'n' || ch === 'i'
const isSandy = (ch: string): boolean => ch === 's' || ch === 'r'
/** The best land mount for this ground: yak on snow, camel on sand, else the horse. */
function landMount(ch: string): MountId | null {
  if (isSnowy(ch) && hasMount('yak')) return 'yak'
  if (isSandy(ch) && hasMount('camel')) return 'camel'
  if (hasMount('horse')) return 'horse'
  return hasMount('yak') ? 'yak' : hasMount('camel') ? 'camel' : null
}
/** How many times walking pace each mount makes over this ground. */
function rideSpeed(m: MountId, ch: string): number {
  switch (m) {
    case 'horse': return isSnowy(ch) || isSandy(ch) ? 1.3 : 1.9
    case 'yak': return 1.6
    case 'camel': return isSandy(ch) ? 1.7 : 1.4
    case 'turtle': return afloat ? 1.5 : 1
    case 'boat': return afloat ? 2.2 : 0.9
  }
}
/** The ground character under the player's feet. */
function groundUnder(): string {
  return worldMap.ground[Math.floor(player.y / tileSize)]?.charAt(Math.floor(player.x / tileSize)) ?? '.'
}
function winMount(m: MountId, target: AdvTarget, text: string): void {
  if (!game.state.mounts.includes(m)) game.state.mounts.push(m)
  game.banner(`You won a ${MOUNTS[m].name}!`, MOUNTS[m].water ? 'Press R by the water and ride out to sea' : 'Press R to ride: the right mount comes for the ground')
  sfx('ability')
  interactions.arrive(target, text, 'harvest-pop')
}
let fishing: RenderFishing & { biteAt: number; strikeUntil: number } | null = null
const crops: RenderCrop[] = []
let cropsAt = 0
let lastTrophyCheck = 0
let pendingOffer: { kind: 'sword' | 'armor'; until: number } | null = null
const HOUSE_TYPES = new Set(['cottage', 'house', 'hut', 'tent', 'farmhouse', 'villageHouseA', 'villageHouseB', 'villageHouseC', 'teaHouse', 'armyTent', 'commandTent'])

function say(text: string): void {
  interactions.say(text)
}

function isNightHour(now: number): boolean {
  const h = clock.hourAt(now)
  return h >= 20 || h < 5.5
}

/** The tile in front of the player, and the one underfoot. */
function frontTiles(): Array<[number, number]> {
  const tx = Math.floor(player.x / tileSize)
  const ty = Math.floor((player.y + PLAYER_HALF_H) / tileSize)
  const fx = player.direction === 'left' ? -1 : player.direction === 'right' ? 1 : 0
  const fy = player.direction === 'up' ? -1 : player.direction === 'down' ? 1 : 0
  return [[tx + fx, ty + fy], [tx + fx * 2, ty + fy * 2], [tx, ty]]
}

const objectAt = new Set(worldMap.objects.flatMap((o) => getObjectFootprint(o).map((t) => `${t.x}:${t.y}`)))
function bareSoil(x: number, y: number): boolean {
  return worldMap.ground[y]?.charAt(x) === 'd' && !objectAt.has(`${x}:${y}`)
}

/** Soil in front or underfoot, planted or bare: farming wins E over nearby props. */
function farmTile(): [number, number] | null {
  const tiles = frontTiles()
  for (const [x, y] of [tiles[0]!, tiles[2]!]) {
    if (game.state.plots[`${x}:${y}`] !== undefined || bareSoil(x, y)) return [x, y]
  }
  return null
}

type LifePrompt = { label: string; verb: string; type: string }
/** What E would do with no object in reach: harvest, plant, or fish. */
function lifeHint(): LifePrompt | null {
  if (fishing) return fishing.bite ? { label: 'Strike!', verb: 'Strike', type: 'fishing' } : { label: 'Reel in your line', verb: 'Reel', type: 'fishing' }
  const tiles = frontTiles()
  for (const [x, y] of [tiles[0]!, tiles[2]!]) {
    const key = `${x}:${y}`
    const planted = game.state.plots[key]
    if (planted !== undefined) {
      const kind: CropKind = game.state.plotKind[key] ?? 'carrot'
      const name = CROPS[kind].name
      const stage = cropStage(planted, Date.now(), kind)
      if (stage >= 2) return { label: `Harvest the ${name}`, verb: 'Pick', type: 'crop' }
      if (game.state.watered[key] !== stage) return { label: `Water the ${name} (grows faster)`, verb: 'Water', type: 'crop' }
      return { label: `${name.charAt(0).toUpperCase()}${name.slice(1)} growing...`, verb: 'Look', type: 'crop' }
    }
    if (bareSoil(x, y)) {
      const seed = chosenSeed()
      if (!seed) return { label: 'Bare soil · seeds at the blue and green stalls', verb: 'Look', type: 'soil' }
      const both = game.count('seeds') > 0 && game.count('pumpkinSeeds') > 0
      const left = game.count(CROPS[seed].seed)
      return { label: `Plant ${seed === 'pumpkin' ? 'pumpkin' : 'carrot'} seeds (${left})${both ? ' · Tab switches' : ''}`, verb: 'Plant', type: 'soil' }
    }
  }
  for (const [x, y] of [tiles[0]!, tiles[1]!]) if (worldMap.ground[y]?.charAt(x) === '~' && !swimming) return { label: 'Cast your line', verb: 'Fish', type: 'water' }
  return null
}

/** The seed E would sow: your pick if you have it, else whatever you have. */
function chosenSeed(): CropKind | null {
  const pick = game.state.seedChoice
  if (game.count(CROPS[pick].seed) > 0) return pick
  const other: CropKind = pick === 'carrot' ? 'pumpkin' : 'carrot'
  return game.count(CROPS[other].seed) > 0 ? other : null
}

/** The prompt the HUD shows: farming and fishing win over nearby props. */
let shownPrompt = ''
function refreshPrompt(): void {
  const object = interactions.prompt.value
  const life = fishing || farmTile() || !object ? lifeHint() : null
  const ferryLabel = object && (object.type === 'ferryBell' || object.type === 'ferryBoat')
    ? ferryPrompt(object.type, object.x + Math.floor((object.width ?? 1) / 2), object.y + Math.floor((object.height ?? 1) / 2))
    : null
  // Aboard the ferry there is nothing to do but watch the sea go by.
  const next = ferryRide ? null : life ?? (object ? { label: ferryLabel ?? object.spec.label, verb: object.spec.verb, type: object.type } : null)
  const key = next ? `${next.type}|${next.label}` : ''
  if (key === shownPrompt) return
  shownPrompt = key
  emit('interaction-prompt', next)
}

/** E, Space, a tap on the prompt, or the touch button. */
function pressInteract(now: number): void {
  if (ferryRide) return
  if (game.ui.dialog) {
    game.ui.dialog = null
    return
  }
  if (fishing || farmTile() || !interactions.prompt.value) {
    if (freeAction(now)) return
  }
  // Ringing a ferry bell is your own doing: it takes the helm back from the
  // idle show, which otherwise keeps menus, shops and voyages to itself.
  const target = interactions.prompt.value?.type
  if (target === 'ferryBell' || target === 'ferryBoat') autopilot.noteUserInput(now)
  interactions.interact(now)
}

function stopFishing(text?: string): void {
  fishing = null
  if (text) say(text)
}

function freeAction(now: number): boolean {
  if (fishing) {
    if (fishing.bite && now <= fishing.strikeUntil) {
      const got = rollRegionalCatch(Math.random(), Math.random(), activeRegionId)
      fishing = null
      game.state.life.fishCaught += got === 'junk' ? 0 : 1
      if (got !== 'junk') game.state.caught[got] = (game.state.caught[got] ?? 0) + 1
      if (got === 'junk') {
        game.addItem('coin', 2)
        say('You reel in an old boot... with two coins inside!')
      } else {
        game.addItem(got)
        if (got === 'goldenFish') game.banner('A Golden Fish!', 'The merchant will pay a fortune')
        const local = got === 'icefish' || got === 'parrotfish' || got === 'mudEel'
        if (local && (game.state.caught[got] ?? 0) === 1) game.banner(`A ${ITEMS[got].name}!`, 'These only bite in these waters')
        say(`You caught a ${got === 'fish' ? 'fish' : got === 'bigFish' ? 'big pike' : got === 'goldenFish' ? 'golden fish' : ITEMS[got].name.toLowerCase()}! Cook it at a campfire.`)
      }
      sfx(got === 'goldenFish' ? 'relic' : 'coin')
      return true
    }
    stopFishing(fishing.bite ? 'Too slow, it got away!' : 'You reel in your line.')
    return true
  }
  const tiles = frontTiles()
  for (const [x, y] of [tiles[0]!, tiles[2]!]) {
    const key = `${x}:${y}`
    const planted = game.state.plots[key]
    if (planted !== undefined) {
      const kind: CropKind = game.state.plotKind[key] ?? 'carrot'
      const stage = cropStage(planted, Date.now(), kind)
      if (stage < 2) {
        if (game.state.watered[key] === stage) { say(`Already watered. The ${CROPS[kind].name} are drinking it up.`); return true }
        // Watering skips most of the current stage.
        game.state.plots[key] = planted - CROPS[kind].stageMs * 0.6
        game.state.watered[key] = cropStage(game.state.plots[key]!, Date.now(), kind)
        game.state.life.watered += 1
        sfx('potion')
        combat.floaters.push({ x: (x + 0.5) * tileSize, y: y * tileSize, text: 'splash!', color: '#8ac8f0', bornAt: now })
        say(`You water the ${CROPS[kind].name}. They perk right up!`)
        cropsAt = 0
        return true
      }
      delete game.state.plots[key]
      delete game.state.plotKind[key]
      delete game.state.watered[key]
      if (kind === 'pumpkin') {
        game.addItem('pumpkin', 1)
        if (Math.random() < 0.4) game.addItem('pumpkinSeeds')
        game.state.life.pumpkins += 1
        game.state.life.harvested += 1
        sfx('chest')
        say('You heave up a big round pumpkin!')
      } else {
        const n = 2 + (Math.random() < 0.35 ? 1 : 0)
        game.addItem('carrot', n)
        if (Math.random() < 0.5) game.addItem('seeds')
        game.state.life.harvested += n
        sfx('coin')
        say(`You pull up ${n} plump carrots!`)
      }
      cropsAt = 0
      return true
    }
    if (bareSoil(x, y)) {
      const seed = chosenSeed()
      if (!seed) { say('You need seeds. Carrot seeds at the blue stall, pumpkin seeds at the green stall in Hearthwick.'); return true }
      const item = CROPS[seed].seed
      game.state.items[item] = game.count(item) - 1
      game.state.plots[key] = Date.now()
      if (seed === 'pumpkin') game.state.plotKind[key] = 'pumpkin'
      sfx('dash')
      say(seed === 'pumpkin' ? 'You plant a pumpkin seed. Pumpkins take a while; water them to help.' : 'You sow carrot seeds. Water them to grow faster.')
      cropsAt = 0
      return true
    }
  }
  for (const [x, y] of [tiles[0]!, tiles[1]!]) {
    if (worldMap.ground[y]?.charAt(x) !== '~' || swimming) continue
    fishing = { x: (x + 0.5) * tileSize, y: (y + 0.5) * tileSize, castAt: now, bite: false, biteAt: now + BITE_MIN_MS + Math.random() * (BITE_MAX_MS - BITE_MIN_MS), strikeUntil: 0 }
    sfx('swing')
    return true
  }
  return false
}

function updateLife(now: number): void {
  if (fishing && !fishing.bite && now >= fishing.biteAt) {
    fishing.bite = true
    fishing.strikeUntil = now + STRIKE_MS
    sfx('tink')
  } else if (fishing && fishing.bite && now > fishing.strikeUntil) {
    stopFishing('It got away! Press E the moment the float dips.')
  }
  if (riding && swimming && !afloat) { riding = false; say(`Your ${MOUNTS[mount].name.toLowerCase()} will not swim. You hop off.`) }
  // Crops near the view, refreshed every second.
  if (now - cropsAt > 1000) {
    cropsAt = now
    crops.length = 0
    const wall = Date.now()
    for (const [key, at] of Object.entries(game.state.plots)) {
      const [x, y] = key.split(':').map(Number) as [number, number]
      const kind: CropKind = game.state.plotKind[key] ?? 'carrot'
      const stage = cropStage(at, wall, kind)
      crops.push({ x: (x + 0.5) * tileSize, y: (y + 1) * tileSize - 1, stage, kind, wet: stage < 2 && game.state.watered[key] === stage })
    }
  }
  // Night and day.
  const night = isNightHour(now)
  if (night !== combat.night) {
    combat.setNight(night, now, player.x, player.y)
    game.banner(night ? 'Night falls' : 'Dawn breaks', night ? 'Wraiths rise and monsters grow bold. Coins drop double.' : 'The night-born fade away')
  }
  refreshPrompt()
  if (now - lastTrophyCheck > 1000) {
    lastTrophyCheck = now
    for (const name of game.checkTrophies()) {
      game.banner('Trophy unlocked!', name)
      sfx('ability')
    }
  }
}

function toggleRide(now: number): void {
  if (!anyMount()) { say('You need a mount. Bring a horse a carrot to win it over.'); return }
  if (fishing) return
  if (!riding && swimming && !waterMount()) return
  if (riding && afloat && !game.hasAbility('swim')) { say('Not out here! Ride to the shore before you climb down.'); return }
  riding = !riding
  if (riding) {
    game.state.life.rides += 1
    mount = (swimming ? waterMount() : landMount(groundUnder()) ?? waterMount()) ?? mount
  }
  sfx('dash')
  autopilot.noteUserInput(now)
}

let dayCount = 1
function sleep(now: number, target: AdvTarget): void {
  const night = isNightHour(now)
  sleepScene.value = { night, text: night ? 'Zzz...' : 'A little nap...' }
  warpUntil = now + (night ? 3400 : 2200)
  sfx('faint')
  window.setTimeout(() => {
    if (night) {
      clock.setHour(performance.now(), 7)
      dayCount += 1
    } else {
      clock.setHour(performance.now(), (clock.hourAt(performance.now()) + 2) % 24)
    }
    game.state.health = game.state.maxHearts * 2
    game.state.energy = night ? 100 : Math.min(100, game.state.energy + 40)
    game.state.hunger = Math.max(0, game.state.hunger - (night ? 20 : 8))
    game.state.respawn = { x: target.x + Math.floor(target.width / 2), y: target.y + target.height }
    if (sleepScene.value) sleepScene.value = { night, text: night ? `Day ${dayCount} · 7:00 am` : 'Feeling better!' }
  }, night ? 1700 : 1100)
  window.setTimeout(() => {
    sleepScene.value = null
    game.banner(night ? 'Good morning!' : 'What a nice nap', night ? 'Rested and healed. Grab some breakfast!' : 'Hearts restored, a little more energy')
    sfx('heart')
  }, night ? 3400 : 2200)
}

/* ---------------- What the autopilot does for you ---------------- */

/*
 * While idle, the hero keeps living: swings at monsters that come close,
 * eats when hungry, grills a fish at a fire it passes and looks after
 * Willow. Rewards from all of it come in at AUTOPLAY_REWARD.
 */
const CHORE_SWING_MS = 420
const CHORE_EAT_MS = 6000
const CHORE_CAT_MS = 2500
/** A pet now and then even when she asks for nothing, so her bond grows slowly while you're away. */
const CHORE_PET_MS = 45000
const CHORE_COOK_MS = 12000
let choreSwingAt = 0
let choreEatAt = 0
let choreCatAt = 0
let chorePetAt = 0
let choreCookAt = 0

function autoplayChores(now: number): void {
  if (!autopilot.status.value.active || fallen || sleepScene.value || game.ui.dialog || game.ui.panel) return
  if (now >= choreSwingAt && autoplayFight(now)) { choreSwingAt = now + CHORE_SWING_MS; return }
  if (now >= choreEatAt) {
    choreEatAt = now + CHORE_EAT_MS
    const hurt = game.state.health <= game.state.maxHearts
    if (game.state.hunger < 35 || hurt) {
      const used = game.eatOrDrink()
      if (used) afterEat(now, used, FOOD.find((f) => f.item === used)?.buff?.id)
    }
  }
  if (now >= choreCatAt && catDistanceTiles() <= 2.6 && (game.state.willow.want || now >= chorePetAt)) {
    choreCatAt = now + CHORE_CAT_MS
    chorePetAt = now + CHORE_PET_MS
    careForWillow(now)
  }
  if (now >= choreCookAt && !cooking && game.count('fish') > 0 && game.count('cookedFish') < 2) {
    const fireSpot = (o: WorldObject) => ({ x: (o.x + (o.width ?? 1) / 2) * tileSize, y: (o.y + (o.height ?? 1)) * tileSize - tileSize * 0.5 })
    const fire = worldMap.objects.find((o) => o.type === 'campfire' && Math.hypot(fireSpot(o).x - player.x, fireSpot(o).y - player.y) < tileSize * 2)
    if (fire) {
      choreCookAt = now + CHORE_COOK_MS
      cookFire = fireSpot(fire)
      game.ui.cookAt = 'camp'
      startCooking('grill')
      autopilot.holdFor(now, COOK_MS + 400)
    }
  }
}

/** Face the nearest monster within a sword's reach and swing. Monsters don't attack during autoplay, so this is the hero tidying up, never a risk. */
const SWORD_REACH = 1.5
const CHASE_REACH = 3.5
/** Where the hero steps to close in on a monster just out of reach, or null. */
let choreChase: { x: number; y: number } | null = null

function autoplayFight(now: number): boolean {
  choreChase = null
  let best: (typeof combat.enemies)[number] | null = null
  let bestD = tileSize * CHASE_REACH
  for (const e of combat.enemies) {
    if (!e.alive) continue
    const d = Math.hypot(e.x - player.x, e.y - player.y)
    if (d < bestD) { best = e; bestD = d }
  }
  if (!best) return false
  const dx = best.x - player.x
  const dy = best.y - player.y
  if (bestD > tileSize * SWORD_REACH) {
    choreChase = { x: (dx / bestD) * 0.55, y: (dy / bestD) * 0.55 }
    return false
  }
  player.direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')
  attack(now, true)
  // Stand and finish the fight rather than strolling off mid-swing.
  autopilot.holdFor(now, CHORE_SWING_MS + 80)
  return true
}

/* Cooking, eating and needs. */
let cookFire: { x: number; y: number } | null = null
let cooking: { recipe: string; x: number; y: number; bornAt: number; durationMs: number } | null = null
let eating: { bornAt: number } | null = null
let regenAt = 0
let starveAt = 0
let warned = { hungry: false, starving: false, tired: false }
const sleepScene = ref<{ night: boolean; text: string } | null>(null)

function startCooking(recipe: string): void {
  const now = performance.now()
  if (cooking || !cookFire) return
  const def = RECIPES.find((r) => r.id === recipe)
  if (!def || game.cookable(def) <= 0) return
  cooking = { recipe, x: cookFire.x, y: cookFire.y, bornAt: now, durationMs: COOK_MS }
  game.ui.cooking = recipe
  sfx('sizzle')
}

function eatItem(item: string): void {
  const now = performance.now()
  const food = game.eat(item as never)
  if (!food) return
  afterEat(now, item, food.buff?.id)
}

function afterEat(now: number, item: string, buff?: string): void {
  eating = { bornAt: now }
  sfx(item === 'potion' ? 'potion' : 'eat')
  combat.floaters.push({ x: player.x, y: player.y - tileSize, text: item === 'potion' ? '+\u2665' : 'nom!', color: item === 'potion' ? '#ff5a6a' : '#ffd27a', bornAt: now })
  if (buff === 'mending') combat.floaters.push({ x: player.x, y: player.y - tileSize * 1.5, text: 'Mending', color: '#8ef07a', bornAt: now + 200 })
  if (buff === 'lucky') game.banner('Lucky!', 'Coins drop double for two minutes')
}

/* ------------------------------ Willow ------------------------------ */

/** Treasure Willow can sniff out: chests, relics and glowcaps not yet taken. */
const TREASURE = worldMap.objects.filter((o) => o.type === 'chest' || o.type === 'relic' || o.type === 'glowcap')
let catBubble: RenderCatBubble | null = null
/** A one-off bubble (gift, treasure, hiss, love) shows over her want for a while. */
let catBubbleUntil = 0
let giftClock = 0
let sniffAt = 0
let hissAt = 0

function catDistanceTiles(): number {
  return Math.hypot(cat.x - player.x, cat.y - player.y) / tileSize
}

function showCatBubble(kind: RenderCatBubble['kind'], now: number, ms: number, dx = 0, dy = 0): void {
  catBubble = { kind, dx, dy, bornAt: now }
  catBubbleUntil = now + ms
}

/* ----------------------- Willow's notes ----------------------- */

/** Touch players can't press C: they tap Willow herself, and her notes say so. */
const coarsePointer = ref(false)
const noteSeen = new Set<WillowNoteId>()
const noteQueue: WillowNoteId[] = []
const willowNoteId = shallowRef<WillowNoteId | null>(null)
const willowNoteSegments = computed(() => (willowNoteId.value ? willowNote(willowNoteId.value, coarsePointer.value) : []))
const willowNoteEl = ref<{ $el: HTMLElement } | null>(null)
const catTapEl = ref<HTMLElement | null>(null)
const NOTE_MS = 9000
let noteUntil = 0
/** Seconds of hands-on play, so the hello note waits until you've looked around. */
let activePlayS = 0

function queueNote(id: WillowNoteId): void {
  if (noteSeen.has(id) || noteQueue.includes(id) || willowNoteId.value === id) return
  noteQueue.push(id)
}

function dismissNote(): void {
  willowNoteId.value = null
}

function updateNotes(now: number): void {
  if (willowNoteId.value && now > noteUntil) willowNoteId.value = null
  if (willowNoteId.value || noteQueue.length === 0 || mapOpen.value || travelScene.value || sleepScene.value || game.ui.dialog) return
  const id = noteQueue.shift()!
  willowNoteId.value = id
  noteUntil = now + NOTE_MS
  noteSeen.add(id)
  saveSeenNotes(noteSeen)
}

/** Pins the note above Willow and the touch target over her, straight on the DOM every frame. */
function placeWillowOverlays(): void {
  const left = `${((cat.x - camera.x) / VIEW_W) * 100}%`
  const top = `${((cat.y - camera.y) / VIEW_H) * 100}%`
  const note = willowNoteEl.value?.$el
  if (note) { note.style.left = left; note.style.top = top }
  const tap = catTapEl.value
  if (tap) { tap.style.left = left; tap.style.top = top }
}

/** Tapping her on a touch screen: you can see she's yours, so a few tiles off still counts. */
function petFromTap(): void {
  careForWillow(performance.now(), 7)
}

/** C: give Willow what she wants. A fish when she asks for one, else a pet. */
function careForWillow(now: number, reachTiles = 2.6): void {
  if (catDistanceTiles() > reachTiles) { say('Willow is too far away. She follows you, so walk a few steps and try again.'); return }
  const w = game.state.willow
  const treat = FISH_TREATS.find((t) => game.count(t.item) > 0)
  if (w.want === 'food' && treat) { feedWillow(now, treat); return }
  if (w.want === 'food') { say('Willow wants a fish. Catch one at any water, or grill one at a fire.'); queueNote('noFish') }
  cat.mode = 'sit'
  cat.modeUntil = now + 1400
  cat.sitting = true
  cat.moving = false
  resetCatSteering()
  dispatchCatMeow()
  willowPetted(now)
}

function willowPetted(now: number): void {
  const w = game.state.willow
  const wanted = w.want === 'pet'
  w.mood = Math.min(100, w.mood + PET_MOOD * (wanted ? 1.5 : 1))
  const wall = Date.now()
  let gained = 0
  if (wall - w.lastBondPetAt > PET_BOND_COOLDOWN_MS || wanted) {
    gained = PET_BOND * (wanted ? 2 : 1)
    w.lastBondPetAt = wall
  }
  if (wanted) w.want = null
  bondUp(now, gained)
  showCatBubble('love', now, 1400)
  // Friendly and up: her purr mends you.
  if (bondLevel(w.bond) >= 2 && wall - w.lastPurrAt > PURR_COOLDOWN_MS && game.state.health < game.state.maxHearts * 2 && w.mood >= GRUMPY_BELOW) {
    w.lastPurrAt = wall
    game.state.health = Math.min(game.state.maxHearts * 2, game.state.health + 1)
    combat.floaters.push({ x: player.x, y: player.y - tileSize, text: 'purr +\u2665', color: '#ff9ab0', bornAt: now })
  }
}

function feedWillow(now: number, treat: (typeof FISH_TREATS)[number]): void {
  const w = game.state.willow
  game.state.items[treat.item] = game.count(treat.item) - 1
  w.mood = Math.min(100, w.mood + treat.mood)
  w.want = null
  game.state.life.catFed += 1
  bondUp(now, treat.bond)
  cat.mode = 'sit'
  cat.modeUntil = now + 2200
  dispatchCatMeow()
  sfx('eat')
  showCatBubble('love', now, 1800)
  say(treat.item === 'cookedFish' ? 'Willow gobbles the grilled fish and purrs like a little engine.' : 'Willow munches the fish happily.')
}

function bondUp(now: number, points: number): void {
  if (points <= 0) return
  if (game.ui.autoplay) points = Math.max(1, Math.floor(points * AUTOPLAY_REWARD))
  const w = game.state.willow
  const before = bondLevel(w.bond)
  w.bond += points
  const after = bondLevel(w.bond)
  combat.floaters.push({ x: cat.x, y: cat.y - tileSize, text: `+${points} bond`, color: '#ff9ab0', bornAt: now })
  if (after > before) {
    const level = BOND_LEVELS[after]!
    game.banner(`Willow is ${level.name}!`, level.perk)
    sfx('ability')
    const note = LEVEL_NOTES[after]
    if (note) queueNote(note)
  }
}

function updateWillow(now: number, dt: number, active: boolean): void {
  const w = game.state.willow
  const level = bondLevel(w.bond)
  if (active) {
    w.mood = Math.max(0, w.mood - MOOD_PER_S * dt)
    if (w.want === null && w.mood < WANT_BELOW) w.want = Math.random() < 0.55 ? 'pet' : 'food'
    if (w.mood >= 85) w.want = null
    if (w.want === 'pet') queueNote('wantPet')
    if (w.want === 'food') queueNote('wantFish')
    activePlayS += dt
    if (activePlayS > 15 && level === 0) queueNote('hello')
  }
  updateNotes(now)
  const happy = w.mood >= GRUMPY_BELOW
  // Trusting: a present every so often while she is content.
  if (active && level >= 3 && w.mood >= 50) {
    giftClock += dt * 1000
    if (giftClock >= GIFT_EVERY_MS) {
      giftClock = 0
      const gift = rollGift(Math.random())
      game.addItem(gift.item, gift.count)
      game.state.life.gifts += 1
      showCatBubble('gift', now, 3000)
      sfx('chest')
      say(`Willow drops ${gift.text} at your feet!`)
    }
  }
  // Devoted: she noses out treasure nearby and points the way.
  if (level >= 4 && happy && now >= sniffAt) {
    sniffAt = now + SNIFF_EVERY_MS
    let best: { dx: number; dy: number; d: number } | null = null
    const cx = cat.x / tileSize
    const cy = cat.y / tileSize
    for (const o of TREASURE) {
      if (game.state.taken.includes(objectKey(o))) continue
      const dx = o.x + 0.5 - cx
      const dy = o.y + 0.5 - cy
      const d = Math.hypot(dx, dy)
      if (d <= SNIFF_RANGE_TILES && d > 1.5 && (!best || d < best.d)) best = { dx, dy, d }
    }
    if (best && now >= catBubbleUntil) showCatBubble('sense', now, 3200, best.dx, best.dy)
  }
  // Soulmate: at night she hisses, and nearby foes flee.
  if (level >= 5 && happy && combat.night && now >= hissAt) {
    const scared = combat.enemies.filter((e) => e.alive && Math.hypot(e.x - cat.x, e.y - cat.y) < HISS_RANGE_TILES * tileSize)
    if (scared.length > 0) {
      hissAt = now + HISS_EVERY_MS
      for (const e of scared) {
        const d = Math.hypot(e.x - cat.x, e.y - cat.y) || 1
        e.kx = ((e.x - cat.x) / d) * 0.9
        e.ky = ((e.y - cat.y) / d) * 0.9
        e.hurtUntil = now + 900
      }
      showCatBubble('hiss', now, 1500)
      say('Willow arches her back and HISSES. The night creatures back away!')
    }
  }
  // Bubble: a one-off moment first, else what she wants.
  if (now >= catBubbleUntil) {
    catBubble = w.want ? { kind: w.want === 'pet' ? 'heart' : 'fish', bornAt: catBubble?.kind === (w.want === 'pet' ? 'heart' : 'fish') ? catBubble.bornAt : now } : null
  }
  renderState.catBubble = catBubble
}

/** Walk away from the fire and the cooking menu folds itself away. */
function updateCookRange(): void {
  if (game.ui.panel !== 'cook' || !cookFire) return
  if (Math.hypot(player.x - cookFire.x, player.y - cookFire.y) > tileSize * 3.2) {
    game.ui.panel = null
    if (cooking) {
      cooking = null
      game.ui.cooking = null
      say('You walked away from the fire. Nothing burned, at least.')
    }
  }
}

let needsTickAt = 0
function updateNeeds(now: number, dt: number): void {
  updateCookRange()
  if (now - needsTickAt > 500) { needsTickAt = now; tickNeeds.value++ }
  if (cooking && now - cooking.bornAt >= cooking.durationMs) {
    const home = game.ui.cookAt === 'home'
    const made = game.cook(cooking.recipe, home ? 2 : 1)
    if (made && home) game.state.life.homeCooked += 1
    cooking = null
    game.ui.cooking = null
    if (made) {
      sfx('chest')
      combat.floaters.push({ x: player.x, y: player.y - tileSize, text: home ? 'Home cooked! x2' : 'Cooked!', color: '#ffd27a', bornAt: now })
    }
  }
  if (eating && now - eating.bornAt > 700) eating = null
  const active = !autopilot.status.value.active && !fallen && !sleepScene.value && !game.ui.dialog && !game.ui.panel
  updateWillow(now, dt, active)
  if (active) {
    const ground = groundUnder()
    // A yak keeps you warm in the snow; a camel hardly lets you hunger on the sand.
    const drain = riding ? (mount === 'yak' && isSnowy(ground) ? 0.5 : 0.8) : 1
    const hungerDrain = riding && mount === 'camel' && isSandy(ground) ? 0.3 : 1
    game.state.hunger = Math.max(0, game.state.hunger - HUNGER_PER_S * dt * hungerDrain)
    game.state.energy = Math.max(0, game.state.energy - ENERGY_PER_S * dt * drain)
  }
  const hp = game.state.health
  const full = game.state.maxHearts * 2
  // Mending food heals fast; simply being well fed heals slowly.
  const every = game.buffActive('mending') ? 3500 : game.state.hunger >= WELL_FED ? 12000 : 0
  if (every && hp < full && hp > 0 && now - regenAt > every) {
    regenAt = now
    game.heal(1)
  }
  if (game.state.hunger < 25 && !warned.hungry) { warned.hungry = true; say('Your tummy rumbles. Time for a snack (Q).') }
  if (game.state.hunger >= 30) warned.hungry = false
  if (game.state.hunger <= 0 && active) {
    if (!warned.starving) { warned.starving = true; game.banner('Starving!', 'Eat something, or you will slowly weaken') }
    if (now - starveAt > 30000 && hp > 1) { starveAt = now; game.state.health = hp - 1; game.ui.hurtAt = Date.now() }
  } else warned.starving = false
  if (game.state.energy < TIRED && !warned.tired) { warned.tired = true; game.banner('Getting sleepy...', 'You walk slower. Sleep in a cottage or tent.') }
  if (game.state.energy >= TIRED + 10) warned.tired = false
}

function speedFactor(): number {
  const e = game.state.energy
  return e <= 0 ? 0.65 : e < TIRED ? 0.82 : 1
}

/** Life interactions on objects. True when handled. */
/* ---------------------------- the far country ---------------------------- */

/** When each apple tree was last shaken (wall clock), so it regrows. */
const appleShakenAt = new Map<string, number>()
const APPLE_REGROW_MS = 90000
let springAt = 0
let teaAt = 0

/** The compass direction from the player to a tile, in words. */
function directionTo(tx: number, ty: number): string {
  const dx = tx - player.x / tileSize
  const dy = ty - player.y / tileSize
  const a = Math.atan2(dy, dx)
  const names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']
  return names[(Math.round(a / (Math.PI / 4)) + 8) % 8]!
}

/** New land, new things to do: pickups, apples, stars, balloons, baths, tea. */
function frontierInteract(target: AdvTarget, now: number): boolean | null {
  const t = target.type
  if (t === 'seashell' || t === 'moonPetal') {
    if (!game.take(target.key)) return true
    renderer.setObjectHidden(target.key, true)
    game.addItem(t)
    sfx('coin')
    const n = game.count(t)
    interactions.arrive(target, t === 'seashell' ? `A pretty seashell, pink inside. (${n} shell${n === 1 ? '' : 's'})` : `The petal glows softly in your hand. (${n} moon petal${n === 1 ? '' : 's'})`, 'harvest-pop')
    return true
  }
  if (t === 'appleTree') {
    const wall = Date.now()
    const last = appleShakenAt.get(target.key) ?? 0
    if (wall - last < APPLE_REGROW_MS) {
      interactions.arrive(target, 'You shake the tree, but only leaves fall. The apples will grow back soon.', 'tree-sway')
      return true
    }
    appleShakenAt.set(target.key, wall)
    const n = 1 + (Math.random() < 0.45 ? 1 : 0)
    game.addItem('apple', n)
    sfx('coin')
    interactions.arrive(target, `Thump${n > 1 ? ', thump' : ''}! ${n > 1 ? 'Two apples drop' : 'An apple drops'} into your hands.`, 'tree-sway')
    return true
  }
  if (t === 'telescope') {
    if (!isNightHour(now)) {
      interactions.arrive(target, 'Only blue sky up there. Come back after dark, when the stars are out.', 'aurora-burst')
      return true
    }
    let best: { label: string; x: number; y: number; d: number } | null = null
    for (const l of worldMap.landmarks) {
      if (discovered.has(l.id)) continue
      const d = Math.hypot(l.x - player.x / tileSize, l.y - player.y / tileSize)
      if (!best || d < best.d) best = { label: l.label, x: l.x, y: l.y, d }
    }
    sfx('relic')
    interactions.arrive(target, best
      ? `A shooting star falls to the ${directionTo(best.x, best.y)}. Something waits that way: ${best.label}, about ${Math.round(best.d)} steps off.`
      : 'The stars wheel overhead. You have found every place in the world. The sky seems to approve.', 'aurora-burst')
    return true
  }
  if (t === 'hotAirBalloon') {
    // From up high you can see for miles: every place nearby is revealed.
    const tx = player.x / tileSize
    const ty = player.y / tileSize
    let found = 0
    for (const l of worldMap.landmarks) {
      if (discovered.has(l.id)) continue
      if (Math.hypot(l.x - tx, l.y - ty) > 90) continue
      discovered.add(l.id)
      found += 1
    }
    if (found) {
      drawMinimap(now, true)
      persist(now)
    }
    sfx('ability')
    game.banner('Up, up and away!', found ? `You spot ${found} new place${found === 1 ? '' : 's'} from the sky` : 'The whole country spreads out below')
    interactions.arrive(target, found
      ? `The balloon rises over the downs. Far below you spot ${found} place${found === 1 ? '' : 's'} you had never seen, and mark ${found === 1 ? 'it' : 'them'} on your map.`
      : 'The balloon rises over the downs, and the whole world lies below, quilted and quiet.', 'isle-drift')
    return true
  }
  if (t === 'hotSpring') {
    const wall = Date.now()
    if (wall - springAt < 45000) { interactions.arrive(target, 'You are still pink and glowing from your last soak.', 'water-sprinkle'); return true }
    springAt = wall
    game.state.health = game.state.maxHearts * 2
    game.state.energy = Math.min(100, game.state.energy + 30)
    sfx('potion')
    interactions.arrive(target, 'You sink into the warm spring. Every ache melts away. (Hearts full, energy up)', 'water-sprinkle')
    return true
  }
  if (t === 'teaHouse' && !isNightHour(now)) {
    const wall = Date.now()
    if (wall - teaAt < 60000) return null
    teaAt = wall
    game.state.energy = Math.min(100, game.state.energy + 35)
    game.state.hunger = Math.min(100, game.state.hunger + 10)
    sfx('potion')
    interactions.arrive(target, 'A cup of blossom tea, poured slow. You feel wide awake and calm. (Energy up)', 'tea-steam')
    return true
  }
  return null
}

function lifeInteract(target: AdvTarget, now: number): boolean {
  const t = target.type
  const far = frontierInteract(target, now)
  if (far !== null) return far
  const goods = STALL_GOODS[t]
  if (goods) {
    const name = goods.item === 'seeds' ? 'carrot seeds' : goods.item === 'carrot' ? 'a carrot' : 'a healing potion'
    if (game.state.coins < goods.price) {
      say(`${goods.count > 1 ? `${goods.count} ` : ''}${name} for ${goods.price} coins. Come back with more gold!`)
      return true
    }
    game.state.coins -= goods.price
    game.addItem(goods.item, goods.count)
    sfx('coin')
    interactions.arrive(target, `You buy ${goods.count > 1 ? `${goods.count} ` : ''}${name} for ${goods.price} coins.`, 'market-coins')
    return true
  }
  if (t === 'bountyBoard') { game.visitBoard(); sfx('chest'); return true }
  if (t === 'campfire' || t === 'homeKitchen') {
    // The cooking menu: pick a recipe, and it sizzles over this fire.
    // The home kitchen's fire pit sits on the left of its prep table.
    const fireX = t === 'homeKitchen' ? target.x * tileSize + 21 : (target.x + target.width / 2) * tileSize
    cookFire = { x: fireX, y: (target.y + target.height) * tileSize - tileSize * 0.5 }
    game.ui.panel = 'cook'
    game.ui.cookAt = t === 'homeKitchen' ? 'home' : 'camp'
    return true
  }
  if (t === 'horse') {
    if (game.hasAbility('ride')) return false
    if (game.count('carrot') <= 0) { interactions.arrive(target, 'The horse sniffs your empty hands. A carrot might win it over.', 'harvest-pop'); return true }
    game.state.items.carrot = game.count('carrot') - 1
    game.addItem('horseshoe')
    game.state.abilities.push('ride')
    game.banner('You befriended a horse!', 'Press R anywhere to whistle and ride')
    sfx('ability')
    interactions.arrive(target, 'The horse munches the carrot and nuzzles you. It will come when you whistle.', 'harvest-pop')
    return true
  }
  if (t === 'yak') {
    if (hasMount('yak')) return false
    if (game.count('apple') <= 0) { interactions.arrive(target, 'The yak snorts a cloud of frost at your empty hands. It looks like an apple sort of yak.', 'harvest-pop'); return true }
    game.state.items.apple = game.count('apple') - 1
    winMount('yak', target, 'The yak crunches the apple and leans its shaggy head on you. It will carry you through the snow.')
    return true
  }
  if (t === 'camel') {
    if (hasMount('camel')) return false
    if (game.count('pumpkin') <= 0) { interactions.arrive(target, 'The camel looks down its long nose at you. Rumour says camels would do anything for a pumpkin.', 'harvest-pop'); return true }
    game.state.items.pumpkin = game.count('pumpkin') - 1
    winMount('camel', target, 'The camel devours the pumpkin, rind and all, and kneels for you. The sands are yours.')
    return true
  }
  if (t === 'seaTurtle') {
    if (hasMount('turtle')) return false
    const fish = game.count('fish')
    if (fish < 3) { interactions.arrive(target, `The turtle blinks at your basket. Three fish might win it over${fish > 0 ? ` (you have ${fish})` : ''}.`, 'harvest-pop'); return true }
    game.state.items.fish = fish - 3
    winMount('turtle', target, 'The turtle gulps down three fish and grows and grows... a giant sea turtle! It will carry you across the sea.')
    return true
  }
  if (t === 'shipwrightNpc') {
    if (hasMount('boat')) {
      interactions.arrive(target, '"She handles well? Mind the reefs out past the atolls, and wave to the whales for me."', 'villager-chat')
      return true
    }
    if (game.state.coins < BOAT_PRICE) {
      interactions.arrive(target, `"A sailboat of your own? Finest hulls on the coast: ${BOAT_PRICE} coins. Come back when your purse is heavier."`, 'villager-chat')
      return true
    }
    game.state.coins -= BOAT_PRICE
    sfx('coin')
    winMount('boat', target, `"Sold! She's moored and waiting. Press R at the water's edge and the sea is yours." (-${BOAT_PRICE} coins)`)
    return true
  }
  if (HOUSE_TYPES.has(t) && (isNightHour(now) || game.state.health < game.state.maxHearts * 2 || game.state.energy < 70)) {
    sleep(now, target)
    interactions.arrive(target, isNightHour(now) ? 'You curl up in a warm bed and sleep till morning...' : 'You lie down for a quick nap...', 'harvest-pop')
    return true
  }
  if (t === 'smithNpc' || t === 'merchantNpc') {
    const sword = t === 'smithNpc'
    const level = sword ? game.state.swordLevel : game.state.armorLevel
    const tiers = sword ? SWORD_TIERS : ARMOR_TIERS
    const speaker = sword ? 'Smith Garrick' : 'Merchant Pell'
    let lead = ''
    if (!sword) {
      const earned = game.sellProduce()
      if (earned) { lead = `I'll buy your produce: ${earned} coins! `; sfx('coin') }
    }
    const next = tiers[level + 1]
    if (!next) { game.ui.dialog = { speaker, text: `${lead}${sword ? 'Your blade is the finest I can make.' : 'You have the best armour I sell. Bring me fish and carrots any time!'}` }; return true }
    const kind = sword ? 'sword' : 'armor'
    if (pendingOffer?.kind === kind && now < pendingOffer.until && game.state.coins >= next.price) {
      game.state.coins -= next.price
      if (sword) game.state.swordLevel += 1
      else game.state.armorLevel += 1
      pendingOffer = null
      game.banner(`${next.name}!`, sword ? 'Your sword hits harder' : 'You take less damage')
      sfx('ability')
      game.ui.dialog = { speaker, text: sword ? `There. A fine ${next.name}. Swing it well.` : `${next.name}, a perfect fit. Stay safe out there.` }
      return true
    }
    pendingOffer = { kind, until: now + 12000 }
    const afford = game.state.coins >= next.price
    game.ui.dialog = {
      speaker,
      text: `${lead}${sword ? `I can forge you an ${next.name}` : `I can sell you ${next.name}`} for ${next.price} coins.${afford ? ' Talk to me again to buy it.' : ` You have ${game.state.coins}.`}`,
      reward: sword ? '+1 sword damage' : 'Blocks half a heart from every hit'
    }
    return true
  }
  return false
}

function onCookEvent(event: Event): void { startCooking((event as CustomEvent<string>).detail) }
function onEatEvent(event: Event): void { eatItem((event as CustomEvent<string>).detail) }

function onTouchAct(event: Event): void {
  const name = (event as CustomEvent<string>).detail
  const now = performance.now()
  if (name === 'attack') attack(now)
  else if (name === 'dash') dash(now)
  else if (name === 'potion') { const used = game.eatOrDrink(); if (used) afterEat(now, used) }
  else if (name === 'interact') {
    pressInteract(now)
  }
}

function attack(now: number, byAutopilot = false): void {
  if (fallen || now < warpUntil || interactions.sitting.value) return
  if (fishing) stopFishing('You drop the rod and draw your sword!')
  const silver = game.count('silverSword') > 0
  const level = game.state.swordLevel
  const tier: SwordTier = silver ? 'silver' : level >= 2 ? 'steel' : level === 1 ? 'iron' : 'wood'
  const events = combat.attack(now, player.x, player.y, player.direction, 1 + level + (silver ? 1 : 0), silver, tier)
  if (!byAutopilot) autopilot.noteUserInput(now)
  onKills(now, events.killed)
  if (events.killed.length) jolt(now, 5, 180, 90)
  else if (events.hits) jolt(now, 3, 110, 55)
  sfx('swing')
  if (events.killed.length) sfx('kill')
  else if (events.hits) sfx('hit')
  if (events.deflected) sfx('tink')
}

function dash(now: number): void {
  if (!game.hasAbility('dash') || fallen || now < dashReadyAt || now < warpUntil) return
  const fx = player.direction === 'left' ? -1 : player.direction === 'right' ? 1 : 0
  const fy = player.direction === 'up' ? -1 : player.direction === 'down' ? 1 : 0
  const fromX = player.x
  const fromY = player.y
  for (let t = 0; t < tileSize * 3.5; t += 4) {
    if (boxBlocked(player.x + fx * 4, player.y + fy * 4)) break
    player.x += fx * 4
    player.y += fy * 4
  }
  dashState = { fromX, fromY, toX: player.x, toY: player.y, bornAt: now }
  dashReadyAt = now + 650
  sfx('dash')
  combat.grantInvuln(now, 260)
  autopilot.noteUserInput(now)
}

function fall(now: number): void {
  fallen = true
  game.banner('You fainted...', 'You wake at the last portal gate')
  sfx('faint')
  window.setTimeout(() => {
    const at = game.state.respawn ?? { x: worldMap.spawn.x, y: worldMap.spawn.y }
    player.x = at.x * tileSize + tileSize / 2
    player.y = (at.y + 1) * tileSize - PLAYER_HALF_H - 1
    cat.x = player.x - tileSize
    cat.y = player.y
    resetCatSteering()
    const target = cameraTarget()
    camera.x = target.x
    camera.y = target.y
    game.state.health = game.state.maxHearts * 2
    combat.grantInvuln(performance.now(), 2500)
    fallen = false
  }, 1600)
  warpUntil = now + 1600
}

/** Quest markers, refreshed a few times a second. */
const markers: { x: number; y: number; kind: '!' | '?' }[] = []
let markersAt = 0
const staticGivers = worldMap.objects
  .filter((o) => game.givers.has(o.type) && !ROAMER_TYPES.has(o.type))
  .map((o) => ({ type: o.type, x: (o.x + (o.width ?? 1) / 2) * tileSize, y: (o.y + (o.height ?? 1)) * tileSize - 1 }))
function refreshMarkers(now: number): void {
  if (now - markersAt < 250) return
  markersAt = now
  markers.length = 0
  const marks = new Map<string, '!' | '?' | null>()
  const mark = (type: string): '!' | '?' | null => {
    if (!marks.has(type)) marks.set(type, game.giverMark(type))
    return marks.get(type) ?? null
  }
  const near = (x: number, y: number): boolean => Math.abs(x - player.x) < VIEW_W && Math.abs(y - player.y) < VIEW_H
  for (const r of roamers) {
    if (!game.givers.has(r.type) || !near(r.x, r.y)) continue
    const kind = mark(r.type)
    if (kind) markers.push({ x: r.x, y: r.y, kind })
  }
  for (const g of staticGivers) {
    if (!near(g.x, g.y)) continue
    const kind = mark(g.type)
    if (kind) markers.push({ x: g.x, y: g.y, kind })
  }
}

function bossInfo(type: string): RenderEnemy['boss'] {
  const def = ENEMIES[type]
  return def?.boss ? { scale: def.boss.scale, sprite: def.sprite, name: def.name } : undefined
}

/** Shown once per approach, when a boss first notices you. */
const bossSeen = new Map<number, number>()
function bossCheck(now: number): void {
  for (const e of combat.enemies) {
    const def = ENEMIES[e.type]
    if (!def?.boss || !e.alive) continue
    const d = Math.hypot(e.x - player.x, e.y - player.y)
    if (d < def.aggro * tileSize && now - (bossSeen.get(e.id) ?? -1e9) > 60000) {
      bossSeen.set(e.id, now)
      game.banner(def.boss.title, 'A mighty foe approaches!')
      jolt(now, 4, 400)
    }
  }
}

function onKills(now: number, killed: readonly string[]): void {
  for (const type of killed) {
    game.noteKill(type)
    if (combat.night) game.state.life.nightKills += 1
    const def = ENEMIES[type]
    if (!def?.boss) continue
    jolt(now, 9, 500, 160)
    if (!game.state.bosses.includes(type)) {
      game.state.bosses.push(type)
      // The vast-land bosses leave spoils on their first fall.
      const spoils = def.boss.reward
      if (spoils) {
        if (spoils.coins) game.addItem('coin', spoils.coins)
        if (spoils.item) game.addItem(spoils.item, spoils.count ?? 1)
      }
      game.banner(`${def.name} defeated!`, spoils?.text ?? 'Its treasure scatters across the ground')
    } else {
      game.banner(`${def.name} defeated!`, 'It will return, in time')
    }
    window.dispatchEvent(new CustomEvent('pw:sfx', { detail: 'ability' }))
  }
}

function updateAdventure(now: number, dt: number): void {
  // Reading a quest or the bag counts as being at the controls.
  if (game.ui.dialog || game.ui.panel) autopilot.noteUserInput(now)
  // A turtle or a boat under the saddle crosses open water like a swimmer.
  const waterRide = riding && waterMount() !== null
  canSwim = game.hasAbility('swim') || waterRide || ferryRide !== null
  const ptx = Math.floor(player.x / tileSize)
  const pty = Math.floor(player.y / tileSize)
  swimming = canSwim && swimmable[pty]?.[ptx] === true && collisionGrid[pty]?.[ptx] === true
  afloat = swimming && (waterRide || ferryRide !== null)
  if (ferryRide) sailFerry(now)
  if (riding) {
    // With no land mount, a boat is dragged and a turtle crawls down to the shore.
    const next = afloat ? waterMount() : landMount(worldMap.ground[pty]?.charAt(ptx) ?? '.') ?? waterMount()
    if (next) mount = next
  }
  // The idle show never takes the helm at sea: it plans on land only.
  if (afloat) autopilot.noteUserInput(now)
  const hostile = !autopilot.status.value.active && !fallen && now >= warpUntil && !game.ui.dialog && !ferryRide
  const events = combat.update(now, now < hitStopUntil ? 0 : dt * 1000, player.x, player.y, hostile)
  for (const p of events.picked) {
    if (p.kind === 'coin') game.addItem('coin', Math.round(p.value * (game.buffActive('lucky') ? 2 : 1) * (bondLevel(game.state.willow.bond) >= 5 ? 1.25 : 1)))
    else game.heal(p.value)
    sfx(p.kind)
  }
  if (events.thrown) sfx('throw')
  if (events.engaged) bossCheck(now)
  refreshMarkers(now)
  if (game.state.discovered !== discovered.size) game.state.discovered = discovered.size
  // Battle music while something is hunting you, and a few seconds after.
  if (events.engaged) combatUntil = now + 3500
  const fighting = now < combatUntil && !fallen
  if (fighting !== inCombat) {
    inCombat = fighting
    window.dispatchEvent(new CustomEvent('pw:combat', { detail: fighting }))
  }
  if (events.hurt) {
    jolt(now, 7, 240)
    sfx('hurt')
    if (game.hurt(events.hurt.damage)) fall(now)
    else shovePlayer(events.hurt.fromX, events.hurt.fromY, 1.2, 220)
  }
  // Only enemies near the camera are handed to the renderer.
  enemyStates.length = 0
  const cx = camera.x + VIEW_W / 2
  const cy = camera.y + VIEW_H / 2
  const range = Math.max(VIEW_W, VIEW_H)
  for (const e of combat.enemies) {
    if (Math.abs(e.x - cx) > range || Math.abs(e.y - cy) > range) continue
    const deadMs = e.alive ? undefined : now - e.diedAt
    if (deadMs !== undefined && deadMs > 450) continue
    enemyStates.push({
      type: e.type, x: e.x, y: e.y, frame: e.frame, moving: e.moving, direction: e.direction,
      hurt: now < e.hurtUntil, hpFrac: Math.max(0, e.hp / e.maxHp), flies: ENEMIES[e.type]?.flies === true, deadMs,
      boss: bossInfo(e.type)
    })
  }
  if (dashState && now - dashState.bornAt > 400) dashState = null
}

function tick(now: number): void {
  rafId = requestAnimationFrame(tick)
  const dt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastFrameTime) / 1000))
  lastFrameTime = now

  const input = controls.axis.value
  let moveX = 0
  let moveY = 0
  if (knockback.active) {
    // The shove owns this frame: input and the autopilot wait it out.
    const t = clamp((now - knockback.bornAt) / knockback.durationMs, 0, 1)
    const eased = 1 - (1 - t) * (1 - t)
    const targetX = knockback.startX + (knockback.endX - knockback.startX) * eased
    const targetY = knockback.startY + (knockback.endY - knockback.startY) * eased
    const dx = targetX - player.x
    const dy = targetY - player.y
    player.x = targetX
    player.y = targetY
    const thrown = Math.hypot(dx, dy) > 0.5
    player.moving = thrown
    if (thrown) {
      player.direction = directionFrom(dx, dy)
      walkTime += dt * 1000
      player.frame = frameAt(walkTime, playerWalkAnimation)
    }
    if (interactions.sitting.value) interactions.stand()
    if (t >= 1) knockback.active = false
    autopilot.noteUserInput(now)
  } else if (controls.isMoving.value) {
    // The user always wins: a real axis input resets the idle clock and
    // the autopilot contributes nothing to this frame's movement.
    autopilot.noteUserInput(now)
    moveX = input.x
    moveY = input.y
  } else {
    autopilot.update(now, player.x, player.y)
    autoplayChores(now)
    const autoAxis = (autopilot.status.value.active ? choreChase : null) ?? autopilot.axis(now, player.x, player.y)
    moveX = autoAxis.x
    moveY = autoAxis.y
  }

  const autoplay = autopilot.status.value.active
  if (game.ui.autoplay !== autoplay) game.ui.autoplay = autoplay

  if (now < warpUntil) {
    player.moving = false
  } else if (!knockback.active) {
    player.moving = moveX !== 0 || moveY !== 0
    if (player.moving) {
      player.direction = directionFrom(moveX, moveY)
      const speed = ferryRide
        ? MOVE_SPEED * FERRY_SPEED
        : (riding ? MOVE_SPEED * rideSpeed(mount, groundUnder()) : MOVE_SPEED) * speedFactor()
      tryMove(moveX * speed * dt, moveY * speed * dt)
      if (fishing) stopFishing('You reel in your line.')

      // The walk cycle runs on the shared animation clock: `walkTime` only
      // advances while moving, and `frameAt` picks the schedule's frame.
      walkTime += dt * 1000
      player.frame = frameAt(walkTime, playerWalkAnimation)
    } else {
      walkTime = 0
      player.frame = 0
    }
  }

  // Walking away cancels the sit pose; the prompt then follows the player.
  if (player.moving && interactions.sitting.value) interactions.stand()
  interactions.update(now, player.x, player.y, cat.x, cat.y)

  dispatchPlayerMoveCue(now)
  updateCat(now, dt)
  if (afloat) {
    // Willow will not swim: at sea she curls up aboard and steps off with you.
    cat.x = player.x
    cat.y = player.y
    cat.targetX = cat.x
    cat.targetY = cat.y
  }
  updateRoamers(now, dt, player.x, player.y)
  updateAdventure(now, dt)
  updateLife(now)
  updateNeeds(now, dt)

  const target = cameraTarget()
  const follow = 1 - Math.exp(-CAMERA_LERP * dt)
  camera.x += (target.x - camera.x) * follow
  camera.y += (target.y - camera.y) * follow

  updateNearby(Math.floor(player.x / tileSize), Math.floor(player.y / tileSize))
  updateWorldTime(now)
  if (now >= nextSaveAt) persist(now)

  if (ctx2d) {
    renderState.player.x = player.x
    renderState.player.y = player.y
    renderState.player.direction = player.direction
    renderState.player.frame = player.frame
    renderState.player.moving = player.moving
    renderState.player.sitting = interactions.sitting.value
    renderState.player.actionPose = interactions.action.value !== null
    renderState.player.hurt = combat.invulnerable(now) && Date.now() - game.ui.hurtAt < 1000
    renderState.player.swimming = swimming && !afloat
    renderState.player.riding = riding
    renderState.player.mount = mount
    renderState.player.afloat = afloat
    if (ferryRide) {
      renderState.player.riding = true
      renderState.player.mount = 'ferry'
      renderState.player.afloat = true
      renderState.player.swimming = false
      renderState.player.sitting = false
    }
    renderState.player.tired = game.state.energy < TIRED
    renderState.cooking = cooking
    renderState.eating = eating
    renderState.crops = crops
    renderState.fishing = fishing
    renderState.enemies = enemyStates
    renderState.pickups = combat.pickups
    renderState.swing = combat.swing
    renderState.floaters = combat.floaters
    renderState.dash = dashState
    renderState.projectiles = combat.projectiles
    renderState.markers = markers
    renderState.effects = interactions.effects.value
    renderState.action = interactions.action.value
    const shaking = now < shakeUntil && !reducedMotion
    const k = shaking ? (shakeUntil - now) / 240 : 0
    renderState.camera.x = camera.x + (shaking ? (Math.random() * 2 - 1) * shakeMag * Math.min(1, k + 0.3) : 0)
    renderState.camera.y = camera.y + (shaking ? (Math.random() * 2 - 1) * shakeMag * Math.min(1, k + 0.3) : 0)
    renderState.activeLandmarkId = activeLandmarkId
    companionState.x = cat.x
    companionState.y = cat.y
    companionState.moving = cat.moving
    companionState.running = cat.running
    companionState.sitting = cat.sitting
    companionState.staring = cat.staring
    companionState.frame = cat.frame
    companionState.direction = cat.direction
    companionState.aboard = afloat
    renderer.render(ctx2d, renderState, now)
    placeWillowOverlays()
    if (!firstFrameDrawn) {
      firstFrameDrawn = true
      performance.mark('pw:first-frame')
      emit('ready')
    }
  }
  drawMinimap(now)
}
/** Set once the first world frame is drawn. */
let firstFrameDrawn = false

/* ------------------------------------------------------------------ */
/* Minimap                                                             */
/* ------------------------------------------------------------------ */

const minimapEl = ref<HTMLCanvasElement | null>(null)
let minimapCtx: CanvasRenderingContext2D | null = null
let minimapBase: HTMLCanvasElement | null = null
let minimapNextAt = 0
/** The minimap shows a window round the player, not the whole vast world. */
const MINI_SPAN = 120
/** Canvas pixels per tile in the minimap window. */
const MINI_PX = 3
const MINI_SIZE = MINI_SPAN * MINI_PX
/** The M key folds the minimap away and brings it back. */
const minimapVisible = ref(true)
/** The M key opens the whole continent as a full-screen map. */
const mapOpen = ref(false)
/** Region names laid over the open map, in percent of the map box. */
const mapLabels = regions
  .filter((region) => region.x1 - region.x0 >= 30)
  .map((region) => ({
    id: region.id,
    label: region.label.replace(/^The /, ''),
    left: `${(((region.x0 + region.x1 + 1) / 2) / worldMap.width) * 100}%`,
    top: `${(((region.y0 + region.y1 + 1) / 2) / worldMap.height) * 100}%`
  }))
const discoveredCount = ref(discovered.size)

/** Biome floors, one pixel per tile; the same palette as the preview script. */
const MINIMAP_GROUND: Readonly<Record<string, string>> = {
  '.': '#6fae5c', '-': '#b89a6a', s: '#d9c489', '~': '#3f7fae', f: '#d989b0',
  t: '#4f8a4c', n: '#dfe9ef', v: '#c2542f', C: '#4a4f57',
  B: '#8a6a44', D: '#8a6a44', A: '#8a6a44',
  a: '#585149', j: '#3f6a41', m: '#5c6148', g: '#8a8a8a',
  i: '#b8d4de', p: '#9a948a', r: '#a86a4f', X: '#2f343b'
}

/** Object families colored by what they mean at one pixel per tile. */
const MINIMAP_TREES = new Set([
  'pine', 'oak', 'willow', 'bush', 'cherryTree', 'snowPine', 'palm', 'cactus',
  'blossomArch', 'vineArch', 'hangingVines', 'tent'
])
const MINIMAP_HAUNTED = new Set(['hauntedTree', 'hauntedBush', 'deadTree', 'skullPile', 'magicMushroom', 'mistPatch'])
const MINIMAP_STONE = new Set([
  'rock', 'stoneWall', 'stonePost', 'cairn', 'basaltColumn', 'volcanicRock',
  'ashMound', 'pillar', 'mossyStatue', 'gemVein', 'mountainShrine', 'mineEntrance',
  'bones', 'gravestone', 'well', 'waterfall', 'ropeBridge', 'frozenFalls'
])
const MINIMAP_BUILDINGS = new Set([
  'cottage', 'house', 'barn', 'store', 'hut', 'mudHut', 'windmill', 'waterWheelHouse',
  'teaHouse', 'stable', 'chapel', 'gatehouse', 'keep', 'tower', 'castleWall',
  'witchHouse', 'hauntedHouse', 'brokenTemple', 'waterWheel', 'banner'
])
const MINIMAP_VIOLET = new Set(['dragonDenBig', 'princessTower', 'dragon', 'hoard'])
const MINIMAP_ICE = new Set(['glacier', 'iceCave', 'iceShard', 'snowman'])
const MINIMAP_FIRE = new Set([
  'volcanoMassif', 'volcanoBig', 'lavaFlow', 'lavaPool', 'lavaFall',
  'fireVent', 'emberVent', 'steamVent', 'burntTree', 'charredTree', 'brazier', 'campfire', 'homeKitchen'
])

function minimapObjectColor(type: string): string | null {
  if (MINIMAP_TREES.has(type)) return '#2f6a33'
  if (MINIMAP_HAUNTED.has(type)) return '#4a3a5c'
  if (MINIMAP_STONE.has(type)) return '#7a7a7a'
  if (MINIMAP_BUILDINGS.has(type)) return '#c9a76a'
  if (MINIMAP_VIOLET.has(type)) return '#7a4ab8'
  if (MINIMAP_ICE.has(type)) return '#cfe8f2'
  if (MINIMAP_FIRE.has(type)) return '#d95a24'
  return null
}

/** Ground colours by character code, read once per tile while rasterising. */
const GROUND_RGB = paletteByCode(MINIMAP_GROUND)
const GROUND_FALLBACK = hexRgb('#6fae5c')

/**
 * Rasterize the whole continent once: biome floors, then object footprints.
 * Pixels are written straight into one buffer: a million fillRect calls on
 * the vast map took the best part of a second, this takes a few ms.
 */
function buildMinimapBase(): void {
  const minimap = minimapEl.value
  if (!minimap) return
  minimapCtx = minimap.getContext('2d')
  if (!minimapCtx) return
  const W = worldMap.width
  const H = worldMap.height
  const base = document.createElement('canvas')
  base.width = W
  base.height = H
  const baseCtx = base.getContext('2d')
  if (!baseCtx) return
  const image = baseCtx.createImageData(W, H)
  paintMinimap(image.data, worldMap.ground, W, H, GROUND_RGB, GROUND_FALLBACK, worldMap.objects, minimapObjectColor)
  baseCtx.putImageData(image, 0, 0)
  minimapBase = base
  // The full chart is only needed once the map opens: paint it when the
  // browser is idle after the first frames, or on the first open.
  scheduleBigMapBase()
  drawMinimap(performance.now(), true)
}

let bigMapIdle = 0
function scheduleBigMapBase(): void {
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
  if (idle) bigMapIdle = idle(() => { if (!bigMapBase) buildBigMapBase() }, { timeout: 8000 })
  else bigMapIdle = window.setTimeout(() => { if (!bigMapBase) buildBigMapBase() }, 3000)
}

/* ---- The full-size world map: four pixels per tile, drawn like a chart ---- */
const MAP_SCALE = 4
const bigMapEl = ref<HTMLCanvasElement | null>(null)
let bigMapCtx: CanvasRenderingContext2D | null = null
let bigMapBase: HTMLCanvasElement | null = null

function mapHash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function shadeHex(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number): number => Math.max(0, Math.min(255, Math.round(v * f)))
  return `rgb(${c((n >> 16) & 255)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`
}

const BIG_ROOF: Readonly<Record<string, string>> = {
  villageHouseA: '#b5523a', villageHouseB: '#c9a24a', villageHouseC: '#4f6aa0', bakery: '#a8432e',
  tavern: '#8a4a2a', chapelSmall: '#5a6278', waterWheelHouse: '#a8502e', cottage: '#b5523a',
  house: '#b5523a', barn: '#a8322a', windmill: '#c9b48a', keep: '#7a7680', gatehouse: '#7a7680',
  tower: '#6a6a7a', castleWall: '#8a8690', armyTent: '#5a7ab8', commandTent: '#b83a3a'
}

function buildBigMapBase(): void {
  const canvas = bigMapEl.value
  if (!canvas) return
  bigMapCtx = canvas.getContext('2d')
  const S = MAP_SCALE
  const base = document.createElement('canvas')
  base.width = worldMap.width * S
  base.height = worldMap.height * S
  const ctx = base.getContext('2d')
  if (!ctx || !bigMapCtx) return
  const W = worldMap.width
  const H = worldMap.height
  // The floor goes straight into a pixel buffer: four million fillRect calls
  // on the vast map would hold the main thread for over a second. It is
  // painted in strips through one small buffer, not one the chart's size
  // (64 MB on the vast map), to keep the memory peak low on phones.
  const STRIP = 64
  const image = ctx.createImageData(W * S, Math.min(STRIP, H) * S)
  for (let y0 = 0; y0 < H; y0 += STRIP) {
    const y1 = Math.min(H, y0 + STRIP)
    paintChartFloor(image.data, worldMap.ground, W, H, S, GROUND_RGB, GROUND_FALLBACK, mapHash, y0, y1)
    ctx.putImageData(image, 0, y0 * S, 0, 0, W * S, (y1 - y0) * S)
  }
  for (const object of worldMap.objects) {
    const w = Math.max(1, Math.floor(object.width ?? 1))
    const h = Math.max(1, Math.floor(object.height ?? 1))
    const px = object.x * S
    const py = object.y * S
    const roof = BIG_ROOF[object.type]
    if (MINIMAP_TREES.has(object.type) || MINIMAP_HAUNTED.has(object.type)) {
      // A round canopy with a lit top-left and a shadow below.
      const dark = MINIMAP_HAUNTED.has(object.type) ? '#3a2f4a' : object.type === 'cherryTree' ? '#c97aa0' : '#2f6a33'
      ctx.fillStyle = 'rgba(10, 20, 10, 0.35)'
      ctx.fillRect(px + 1, py + 3, 3, 1)
      ctx.fillStyle = dark
      ctx.fillRect(px + 1, py, 2, 3)
      ctx.fillRect(px, py + 1, 4, 1)
      ctx.fillStyle = shadeHex(dark.length === 7 ? dark : '#2f6a33', 1.45)
      ctx.fillRect(px + 1, py, 1, 1)
    } else if (roof || MINIMAP_BUILDINGS.has(object.type)) {
      const color = roof ?? '#c9a76a'
      ctx.fillStyle = 'rgba(10, 14, 10, 0.35)'
      ctx.fillRect(px + 1, py + 1, w * S, h * S)
      ctx.fillStyle = color
      ctx.fillRect(px, py, w * S, h * S - 1)
      ctx.fillStyle = shadeHex(color, 1.25)
      ctx.fillRect(px, py, w * S, 1)
      ctx.fillStyle = shadeHex(color, 0.6)
      ctx.fillRect(px, py + h * S - 1, w * S, 1)
    } else {
      const color = minimapObjectColor(object.type)
      if (color === null) continue
      ctx.fillStyle = color
      ctx.fillRect(px + 1, py + 1, Math.max(2, w * S - 2), Math.max(2, h * S - 2))
    }
  }
  bigMapBase = base
}

/** Willow's face, for the travel card and the journey scene. */
const willowIcon = ref('')
onMounted(() => {
  coarsePointer.value = isTouchDevice()
  for (const id of readSeenNotes()) noteSeen.add(id)
})

onMounted(() => {
  const sprite = (propSprites as unknown as Record<string, { palette: Record<string, string>; frames: string[][] }>).iconWillow
  const rows = sprite?.frames[0]
  if (!sprite || !rows) return
  const c = document.createElement('canvas')
  c.width = rows[0]!.length
  c.height = rows.length
  const g = c.getContext('2d')
  if (!g) return
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const col = sprite.palette[row.charAt(x)]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1) } } })
  willowIcon.value = c.toDataURL()
})

/** Your farmhouse, the one place on the map that is home. */
const HOME = (() => {
  const house = worldMap.objects.find((o) => o.type === 'farmhouse')
  return house ? { x: house.x + (house.width ?? 1) / 2, y: house.y + (house.height ?? 1) / 2 } : null
})()

/** A little house icon over your home, on the minimap and the world map. */
function drawHomePin(ctx: CanvasRenderingContext2D, S: number, labelled: boolean): void {
  if (!HOME) return
  const u = S === 1 ? 2 : Math.max(2, Math.round(S / 2))
  const x = Math.round(HOME.x * S)
  const y = Math.round(HOME.y * S)
  // A 7x7 house (roof, walls, door) in pixel units of u, outlined in ink.
  const rows = ['...o...', '..oRo..', '.oRRRo.', 'oRRRRRo', '.oWWWo.', '.oWDWo.', '.ooooo.']
  const colours: Record<string, string> = { o: '#2c2416', R: '#e8553a', W: '#fff4d8', D: '#8a5a34' }
  const left = x - Math.floor(3.5 * u)
  const top = y - 7 * u
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const c = colours[row.charAt(rx)]
      if (!c) continue
      ctx.fillStyle = c
      ctx.fillRect(left + rx * u, top + ry * u, u, u)
    }
  })
  if (labelled) {
    ctx.font = `bold ${Math.max(10, S * 2.2)}px ui-monospace, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.lineWidth = 3
    ctx.strokeStyle = '#2c2416'
    ctx.strokeText('Home', x, top - u)
    ctx.fillStyle = '#fff4d8'
    ctx.fillText('Home', x, top - u)
  }
}

function drawBigMap(now: number): void {
  if (!bigMapBase) buildBigMapBase()
  const ctx = bigMapCtx
  if (!ctx || !bigMapBase) return
  const S = MAP_SCALE
  ctx.clearRect(0, 0, worldMap.width * S, worldMap.height * S)
  ctx.drawImage(bigMapBase, 0, 0)
  for (const landmark of worldMap.landmarks) {
    const x = landmark.x * S + S / 2
    const y = landmark.y * S + S / 2
    if (discovered.has(landmark.id)) {
      // A gold map pin.
      ctx.fillStyle = '#2c2416'
      ctx.fillRect(x - 4, y - 9, 8, 8)
      ctx.fillRect(x - 1, y - 2, 2, 3)
      ctx.fillStyle = '#ffd24a'
      ctx.fillRect(x - 3, y - 8, 6, 6)
      ctx.fillStyle = '#fff4c0'
      ctx.fillRect(x - 2, y - 7, 2, 2)
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
      ctx.fillRect(x - 1, y - 1, 3, 3)
    }
  }
  drawFerryLayer(ctx, S)
  drawPortalLayer(ctx, S, now)
  drawHomePin(ctx, S, true)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.lineWidth = 2
  ctx.strokeRect(camera.x / tileSize * S, camera.y / tileSize * S, VIEW_W / tileSize * S, VIEW_H / tileSize * S)
  ctx.fillStyle = '#ff9c40'
  ctx.fillRect(cat.x / tileSize * S - 2, cat.y / tileSize * S - 2, 4, 4)
  const px = player.x / tileSize * S
  const py = player.y / tileSize * S
  const pulse = 5 + Math.abs(Math.sin(now / 350)) * 4
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(px, py, pulse, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ff3b30'
  ctx.fillRect(px - 2, py - 2, 5, 5)
}

/** The zoom at which the map covers the whole screen. */
function mapCoverZoom(): number {
  const box = mapBoxEl.value
  const overlay = box?.closest('.pixel-world__map') as HTMLElement | null
  if (!box || !overlay || !box.offsetWidth || !box.offsetHeight) return 1
  const cover = Math.max(overlay.clientWidth / box.offsetWidth, overlay.clientHeight / box.offsetHeight)
  return Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, cover))
}

/** Fill the screen with the map (cover) instead of fitting it whole. */
function fillMapScreen(): void {
  const cover = mapCoverZoom()
  const target = Math.abs(mapZoom.value - cover) < 0.05 ? 1 : cover
  mapZoom.value = Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, target))
  if (target === 1) mapPan.value = { x: 0, y: 0 }
  else centerMapOnPlayer()
}

/** Live overlay: landmarks, the camera frame, Willow, and the player dot. */
/** Fold the minimap away or bring it back; the HUD button and the M key share this. */
function toggleMinimap(): void {
  minimapVisible.value = !minimapVisible.value
  if (minimapVisible.value) drawMinimap(performance.now(), true)
  emit('minimap-visibility', minimapVisible.value)
}

function toggleMap(open = !mapOpen.value): void {
  if (open === mapOpen.value) return
  mapOpen.value = open
  if (open) {
    drawMinimap(performance.now(), true)
    // Open full size: the map fills the whole screen, centred on the player.
    // The fill button flips back to the whole world at a glance.
    mapZoom.value = 1
    void nextTick(() => {
      mapZoom.value = mapCoverZoom()
      centerMapOnPlayer()
    })
  }
  emit('map-open', open)
}

/* ---- The open map: drag to pan, pinch or wheel to zoom ---- */
const mapBoxEl = ref<HTMLElement | null>(null)
const mapZoom = ref(1)
const mapPan = ref({ x: 0, y: 0 })
const MAP_ZOOM_MIN = 1
const MAP_ZOOM_MAX = 10
const mapPointers = new Map<number, { x: number; y: number }>()
let mapPinchDistance = 0

const mapAspect = {
  aspectRatio: `${worldMap.width} / ${worldMap.height}`,
  '--pw-map-w': String(worldMap.width),
  '--pw-map-h': String(worldMap.height)
}
const mapBoxStyle = computed(() => (mapOpen.value
  ? { transform: `translate(${mapPan.value.x}px, ${mapPan.value.y}px) scale(${mapZoom.value})` }
  : undefined))
const mapLabelScale = computed(() => (mapOpen.value ? `translate(-50%, -50%) scale(${1 / mapZoom.value})` : undefined))

function clampMapPan(): void {
  const box = mapBoxEl.value
  if (!box) return
  // Keep at least a third of the map on screen whatever the zoom.
  const limitX = (box.offsetWidth * mapZoom.value) / 2 + box.offsetWidth * 0.2
  const limitY = (box.offsetHeight * mapZoom.value) / 2 + box.offsetHeight * 0.2
  mapPan.value = {
    x: Math.max(-limitX, Math.min(limitX, mapPan.value.x)),
    y: Math.max(-limitY, Math.min(limitY, mapPan.value.y))
  }
}

function centerMapOnPlayer(): void {
  requestAnimationFrame(() => {
    const box = mapBoxEl.value
    if (!box) return
    const u = player.x / tileSize / worldMap.width - 0.5
    const v = player.y / tileSize / worldMap.height - 0.5
    mapPan.value = { x: -u * box.offsetWidth * mapZoom.value, y: -v * box.offsetHeight * mapZoom.value }
    clampMapPan()
  })
}

/** Zoom by `factor` keeping the screen point (fx, fy), relative to the box centre, fixed. */
function zoomMap(factor: number, fx = 0, fy = 0): void {
  const next = Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, mapZoom.value * factor))
  const applied = next / mapZoom.value
  mapPan.value = { x: fx - (fx - mapPan.value.x) * applied, y: fy - (fy - mapPan.value.y) * applied }
  mapZoom.value = next
  clampMapPan()
}

function mapCentre(): { x: number; y: number } {
  const overlay = mapBoxEl.value?.parentElement?.parentElement
  const rect = overlay?.getBoundingClientRect()
  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: 0, y: 0 }
}

/** Where a press on the map began, to tell a tap from a drag. */
let mapTapStart: { x: number; y: number; id: number } | null = null

function onMapPointerDown(event: PointerEvent): void {
  if (!mapOpen.value) return
  if (event.target instanceof Element && event.target.closest('button, .travel-tag')) return
  mapTapStart = mapPointers.size === 0 ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null
  mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
  if (mapPointers.size === 2) {
    const [a, b] = [...mapPointers.values()]
    mapPinchDistance = Math.hypot(a!.x - b!.x, a!.y - b!.y)
  }
}

function onMapPointerMove(event: PointerEvent): void {
  const last = mapPointers.get(event.pointerId)
  if (!last) return
  const now = { x: event.clientX, y: event.clientY }
  if (mapPointers.size === 1) {
    mapPan.value = { x: mapPan.value.x + now.x - last.x, y: mapPan.value.y + now.y - last.y }
    clampMapPan()
  }
  mapPointers.set(event.pointerId, now)
  if (mapPointers.size === 2) {
    const [a, b] = [...mapPointers.values()]
    const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    if (mapPinchDistance > 0) {
      const c = mapCentre()
      zoomMap(distance / mapPinchDistance, (a!.x + b!.x) / 2 - c.x, (a!.y + b!.y) / 2 - c.y)
    }
    mapPinchDistance = distance
  }
}

function onMapPointerUp(event: PointerEvent): void {
  const tap = mapTapStart
  if (tap && tap.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 7) mapTap(event.clientX, event.clientY)
  mapTapStart = null
  mapPointers.delete(event.pointerId)
  if (mapPointers.size < 2) mapPinchDistance = 0
}

/* --------------------- Willow's secret paths ---------------------- */

/** A tap on the world map: pick the found place (or home) under it. */
function mapTap(clientX: number, clientY: number): void {
  const canvas = bigMapEl.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  const pxPerTile = rect.width / worldMap.width
  const tx = (clientX - rect.left) / pxPerTile
  const ty = (clientY - rect.top) / pxPerTile
  const reach = Math.max(2.5, 22 / pxPerTile)
  let best: { id: string; name: string; x: number; y: number; d: number; home?: boolean } | null = null
  for (const landmark of worldMap.landmarks) {
    if (!discovered.has(landmark.id)) continue
    const d = Math.hypot(landmark.x + 0.5 - tx, landmark.y + 0.5 - ty)
    if (d <= reach && (!best || d < best.d)) best = { id: landmark.id, name: landmark.label, x: landmark.x, y: landmark.y, d }
  }
  if (HOME) {
    // The house icon sits just above the farmhouse centre.
    const d = Math.hypot(HOME.x - tx, HOME.y - 1.5 - ty)
    if (d <= reach * 1.2 && (!best || d < best.d)) best = { id: 'home', name: 'Home', x: Math.round(HOME.x), y: Math.round(HOME.y + 2), d, home: true }
  }
  game.ui.travel = best ? { id: best.id, name: best.name, x: best.x, y: best.y, home: best.home } : null
}

/** Why Willow can't lead you right now, or null when she can. */
const travelBlock = computed((): string | null => {
  void tickNeeds.value
  const w = game.state.willow
  if (bondLevel(w.bond) < 1) return 'Willow does not trust you enough yet. Pet her (C) and share a fish when she asks.'
  if (w.mood < TRAVEL_MOOD_NEEDED) return 'Willow is grumpy. Give her some attention (C) first.'
  if (game.state.energy < TRAVEL_ENERGY_COST) return 'You are too tired for the journey. Sleep first.'
  if (performance.now() < combatUntil) return 'Not in the middle of a fight!'
  return null
})
/** Bumped by the needs loop so the travel card re-checks mood and energy. */
const tickNeeds = ref(0)

const travelScene = ref<{ name: string } | null>(null)

/* H hides every piece of HUD for a clean view; a class on <html> reaches the page HUD too. */
watch(() => game.ui.hudHidden || !!travelScene.value, (hidden) => {
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('pw-hud-hidden', hidden)
})


function startTravel(): void {
  const dest = game.ui.travel
  if (!dest || travelBlock.value) return
  game.ui.travel = null
  toggleMap(false)
  if (riding) riding = false
  stopFishing()
  travelScene.value = { name: dest.name }
  sfx('dash')
  const now = performance.now()
  warpUntil = now + 2400
  combat.grantInvuln(now, 3200)
  window.setTimeout(() => {
    // Land on the first open tile around the place, spiralling out.
    let placed = false
    for (let r = 1; r < 7 && !placed; r++) {
      for (let dy = -r; dy <= r && !placed; dy++) {
        for (let dx = -r; dx <= r && !placed; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
          const x = (dest.x + dx) * tileSize + tileSize / 2
          const y = (dest.y + dy + 1) * tileSize - PLAYER_HALF_H - 1
          if (!boxBlocked(x, y) && worldMap.ground[dest.y + dy]?.charAt(dest.x + dx) !== '~') {
            player.x = x
            player.y = y
            placed = true
          }
        }
      }
    }
    player.direction = 'down'
    cat.x = player.x - tileSize
    cat.y = player.y
    if (catBoxBlocked(cat.x, cat.y)) cat.x = player.x + tileSize
    cat.targetX = cat.x
    cat.targetY = cat.y
    resetCatSteering()
    knockback.active = false
    const target = cameraTarget()
    camera.x = target.x
    camera.y = target.y
    updateNearby(Math.floor(player.x / tileSize), Math.floor(player.y / tileSize))
    const w = game.state.willow
    w.mood = Math.max(0, w.mood - TRAVEL_MOOD_COST)
    game.state.energy = Math.max(0, game.state.energy - TRAVEL_ENERGY_COST)
    game.state.life.travels += 1
    const t = performance.now()
    clock.setHour(t, (clock.hourAt(t) + 1) % 24)
  }, 1150)
  window.setTimeout(() => {
    travelScene.value = null
    game.banner(dest.name, 'Willow found the way')
    showCatBubble('love', performance.now(), 1600)
  }, 2300)
}

function onMapWheel(event: WheelEvent): void {
  if (!mapOpen.value) return
  const c = mapCentre()
  zoomMap(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX - c.x, event.clientY - c.y)
}

function onMapClick(): void {
  // The corner minimap opens the full map with a tap.
  if (!mapOpen.value) toggleMap(true)
}

/**
 * Portal gates on a map drawn at S px per tile: pulsing teal diamonds, and
 * after a jump a comet of light arcing from the gate you left to the one
 * you came out of, with a ripple where it lands.
 */
function drawPortalLayer(ctx: CanvasRenderingContext2D, S: number, now: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(now / 260)
  const r = Math.max(2, Math.round(S * 0.9))
  for (const point of portalPoints) {
    const x = Math.round(point.x * S)
    const y = Math.round(point.y * S)
    ctx.fillStyle = '#05303a'
    ctx.beginPath()
    ctx.moveTo(x, y - r - 1); ctx.lineTo(x + r + 1, y); ctx.lineTo(x, y + r + 1); ctx.lineTo(x - r - 1, y)
    ctx.fill()
    ctx.fillStyle = pulse > 0.5 ? '#7ff0f4' : '#2fc4d4'
    ctx.beginPath()
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, y, 1, 1)
  }
  if (!warpTrail.active) return
  const age = now - warpTrail.bornAt
  if (age > WARP_TRAIL_MS) {
    warpTrail.active = false
    return
  }
  const fx = warpTrail.fromX * S
  const fy = warpTrail.fromY * S
  const tx = warpTrail.toX * S
  const ty = warpTrail.toY * S
  // A gentle arc, lifted toward the top of the map like a thrown spark.
  const mx = (fx + tx) / 2
  const my = (fy + ty) / 2 - Math.hypot(tx - fx, ty - fy) * 0.3
  const at = (k: number): [number, number] => [
    (1 - k) * (1 - k) * fx + 2 * (1 - k) * k * mx + k * k * tx,
    (1 - k) * (1 - k) * fy + 2 * (1 - k) * k * my + k * k * ty
  ]
  const travel = Math.min(1, age / 900)
  const head = 1 - (1 - travel) ** 3
  const fade = age < 900 ? 1 : Math.max(0, 1 - (age - 900) / (WARP_TRAIL_MS - 900))
  // The trail: a widening, fading ribbon behind the head.
  ctx.save()
  ctx.lineCap = 'round'
  for (const [width, color] of [[Math.max(3, S * 1.6), `rgba(47, 196, 212, ${0.35 * fade})`], [Math.max(1, S * 0.6), `rgba(220, 255, 255, ${0.9 * fade})`]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    const [sx, sy] = at(0)
    ctx.moveTo(sx, sy)
    for (let i = 1; i <= 32; i++) {
      const [x, y] = at((i / 32) * head)
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  // The comet head while it flies.
  if (travel < 1) {
    const [hx, hy] = at(head)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(hx, hy, Math.max(2, S * 1.2), 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 5; i++) {
      const [sx, sy] = at(Math.max(0, head - i * 0.03))
      ctx.fillStyle = `rgba(127, 240, 244, ${0.7 - i * 0.12})`
      ctx.fillRect(Math.round(sx + Math.sin(now / 40 + i) * S), Math.round(sy + Math.cos(now / 50 + i) * S), Math.max(1, Math.round(S / 2)), Math.max(1, Math.round(S / 2)))
    }
  }
  // Ripples at the departure gate, then the arrival gate.
  const ring = (x: number, y: number, k: number): void => {
    if (k <= 0 || k >= 1) return
    ctx.strokeStyle = `rgba(127, 240, 244, ${1 - k})`
    ctx.lineWidth = Math.max(1, S * 0.4)
    ctx.beginPath()
    ctx.arc(x, y, (2 + k * 10) * Math.max(1, S * 0.8), 0, Math.PI * 2)
    ctx.stroke()
  }
  ring(fx, fy, age / 700)
  ring(tx, ty, (age - 800) / 1200)
  ring(tx, ty, (age - 1100) / 1200)
  ctx.restore()
}

function drawMinimap(now: number, force = false): void {
  if (!minimapCtx || !minimapBase) return
  if (!minimapVisible.value && !mapOpen.value) return
  if (!force && now < minimapNextAt) return
  minimapNextAt = now + (warpTrail.active ? 33 : 90)
  if (mapOpen.value) {
    drawBigMap(now)
    return
  }
  const ctx = minimapCtx
  const S = MINI_PX
  const span = MINI_SPAN
  // A window that follows you: three screens of world round your feet,
  // held inside the map at the edges.
  const ox = clampTile(Math.round(player.x / tileSize - span / 2), worldMap.width - span)
  const oy = clampTile(Math.round(player.y / tileSize - span / 2), worldMap.height - span)
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, MINI_SIZE, MINI_SIZE)
  ctx.drawImage(minimapBase, ox, oy, span, span, 0, 0, span * S, span * S)
  ctx.save()
  ctx.translate(-ox * S, -oy * S)
  const inView = (x: number, y: number): boolean => x >= ox - 2 && y >= oy - 2 && x <= ox + span + 2 && y <= oy + span + 2
  // Found landmarks are gold pins; the rest are faint, waiting to be found.
  discoveredCount.value = discovered.size
  for (const landmark of worldMap.landmarks) {
    if (!inView(landmark.x, landmark.y)) continue
    const lx = landmark.x * S + S / 2
    const ly = landmark.y * S + S / 2
    if (discovered.has(landmark.id)) {
      ctx.fillStyle = '#2c2416'
      ctx.fillRect(lx - 4, ly - 4, 9, 9)
      ctx.fillStyle = '#ffd700'
      ctx.fillRect(lx - 3, ly - 3, 7, 7)
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
      ctx.fillRect(lx - 1, ly - 1, 3, 3)
    }
  }
  drawFerryLayer(ctx, S)
  drawPortalLayer(ctx, S, now)
  drawHomePin(ctx, S, false)
  // The camera frame: what the main canvas is showing right now.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 2
  ctx.strokeRect(
    (camera.x / tileSize) * S,
    (camera.y / tileSize) * S,
    (Math.min(worldMap.width * tileSize - camera.x, VIEW_W) / tileSize) * S,
    (Math.min(worldMap.height * tileSize - camera.y, VIEW_H) / tileSize) * S
  )
  // Willow trails the player in orange.
  ctx.fillStyle = '#ff9c40'
  ctx.fillRect(Math.round((cat.x / tileSize) * S) - 2, Math.round((cat.y / tileSize) * S) - 2, 5, 5)
  // The player: a pulsing white ring with a red core, readable on any biome.
  const px = Math.round((player.x / tileSize) * S)
  const py = Math.round((player.y / tileSize) * S)
  const pulse = 8 + Math.round(Math.abs(Math.sin(now / 350)) * 3)
  ctx.fillStyle = '#2c2416'
  ctx.fillRect(px - pulse - 2, py - pulse - 2, pulse * 2 + 5, pulse * 2 + 5)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(px - pulse, py - pulse, pulse * 2 + 1, pulse * 2 + 1)
  ctx.fillStyle = '#2c2416'
  ctx.fillRect(px - 6, py - 6, 13, 13)
  ctx.fillStyle = '#ff3b30'
  ctx.fillRect(px - 5, py - 5, 11, 11)
  ctx.restore()
}

/** Clamp a window origin (in tiles) between 0 and max. */
function clampTile(v: number, max: number): number {
  return Math.max(0, Math.min(max, v))
}

function focus(): void {
  canvasEl.value?.focus()
}

/** Only swallow interaction keys pressed while the game surface itself has focus. */
function ownsEventTarget(event: KeyboardEvent): boolean {
  const element = rootEl.value
  const node = event.target
  if (!element || !(node instanceof Node)) return false
  // After a HUD button closes itself, focus falls back to <body>: still ours.
  if (node === document.body || node === document.documentElement) return true
  return node === element || element.contains(node)
}

function onInteractionKey(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'KeyM') {
    if (!ownsEventTarget(event)) return
    event.preventDefault()
    toggleMap()
    return
  }
  if (event.code === 'Escape' && mapOpen.value) {
    event.preventDefault()
    toggleMap(false)
    return
  }
  if (!ownsEventTarget(event)) return
  const now = performance.now()
  // At the tiller your hands are full: no riding, fighting or fishing.
  if (ferryRide && ['KeyE', 'KeyR', 'KeyF', 'Space', 'KeyC', 'KeyQ'].includes(event.code)) return
  if (event.code === 'Escape' && (game.ui.dialog || game.ui.panel)) {
    event.preventDefault()
    game.ui.dialog = null
    game.ui.panel = null
    return
  }
  if (event.code === 'KeyF' || event.code === 'KeyX') { event.preventDefault(); attack(now); return }
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') { event.preventDefault(); dash(now); return }
  if (event.code === 'KeyQ') {
    event.preventDefault()
    const used = game.eatOrDrink()
    if (used) afterEat(now, used, FOOD.find((f) => f.item === used)?.buff?.id)
    else say('You are full, and your hearts are full too.')
    return
  }
  if (event.code === 'KeyI' || event.code === 'KeyB') { event.preventDefault(); game.ui.panel = game.ui.panel === 'bag' ? null : 'bag'; return }
  if (event.code === 'KeyR') { event.preventDefault(); toggleRide(now); return }
  if (event.code === 'KeyC') { event.preventDefault(); careForWillow(now); return }
  if (event.code === 'KeyH') { event.preventDefault(); game.ui.hudHidden = !game.ui.hudHidden; return }
  if (event.code === 'Tab' && farmTile()) {
    event.preventDefault()
    game.state.seedChoice = game.state.seedChoice === 'carrot' ? 'pumpkin' : 'carrot'
    say(`You'll sow ${game.state.seedChoice} seeds.`)
    shownPrompt = ''
    return
  }
  if (event.code === 'KeyJ') { event.preventDefault(); game.ui.panel = game.ui.panel === 'journal' ? null : 'journal'; return }
  if (event.code === 'KeyG') { event.preventDefault(); game.ui.panel = game.ui.panel === 'guide' ? null : 'guide'; return }
  if (event.code !== 'KeyE' && event.code !== 'Space') return
  event.preventDefault()
  pressInteract(now)
}

/** Region and clock bookkeeping, once per frame; emits only on change. */
function updateWorldTime(now: number): void {
  const tileX = Math.floor(player.x / tileSize)
  const tileY = Math.floor(player.y / tileSize)
  const region = regionAt(regions, tileX, tileY)
  const regionId = region?.id ?? null
  if (regionId !== activeRegionId) {
    activeRegionId = regionId
    if (regionId && !game.state.regionsSeen.includes(regionId)) game.state.regionsSeen.push(regionId)
    emit('region-change', region ? { id: region.id, label: region.label, biome: region.biome } : null)
  }
  const hour = clock.hourAt(now)
  const step = Math.floor(hour * 6)
  if (step !== lastClockStep) {
    lastClockStep = step
    emit('clock-change', { hour, label: formatHour(hour), night: hour >= 20 || hour < 5.5 })
  }
  renderState.sky = skyAt(hour)
  renderState.regionId = regionId
}

onMounted(() => {
  // URL controls for checking any hour or weather: ?time=21&rain=1
  const params = new URLSearchParams(window.location.search)
  const startHour = Number(params.get('time'))
  if (params.has('time') && Number.isFinite(startHour)) clock.setHour(performance.now(), startHour)
  if (params.has('rain')) renderer.atmosphere.setRain(params.get('rain') !== '0', performance.now())
  else if (journal && !params.has('time')) clock.setHour(performance.now(), journal.hour)
  emit('discovery', { id: null, label: null, count: discovered.size, total: worldMap.landmarks.length })
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('orientationchange', onViewportChange)
  // Dev-only handle for poking at live state from the console or a test.
  if (import.meta.dev) Object.assign(window, { __pw: { autopilot, player, cat, roamers, controls, clock, renderer, combat, game, interactions, worldMap, boardFerry } })
  window.addEventListener('keydown', onInteractionKey)
  window.addEventListener('pw:act', onTouchAct)
  window.addEventListener('pw:cook', onCookEvent)
  window.addEventListener('pw:eat', onEatEvent)
  const canvas = canvasEl.value
  if (!canvas) return
  applyViewport()
  ctx2d = canvas.getContext('2d')
  buildMinimapBase()
  const target = cameraTarget()
  camera.x = target.x
  camera.y = target.y
  updateNearby(Math.floor(player.x / tileSize), Math.floor(player.y / tileSize))
  applyTaken()
  combat.populate(performance.now(), player.x, player.y)
  // Give her first meow and first activity a full idle beat rather than
  // firing on frame one.
  cat.nextMeowAt = performance.now() + catRange(CAT_MEOW_MIN_MS, CAT_MEOW_MAX_MS)
  cat.modeUntil = performance.now() + catRange(CAT_IDLE_PAUSE_MIN_MS, CAT_IDLE_PAUSE_MAX_MS)
  lastFrameTime = performance.now()
  rafId = requestAnimationFrame(tick)
})

/** Refit the view after a rotation or resize, keeping the camera on the player. */
let resizeTimer: ReturnType<typeof setTimeout> | null = null
function applyViewport(): void {
  const next = fitView(window.innerWidth, window.innerHeight)
  if (next.w === VIEW_W && next.h === VIEW_H) return
  VIEW_W = next.w
  VIEW_H = next.h
  renderer.resize(VIEW_W, VIEW_H)
  viewSize.value = next
  const target = cameraTarget()
  camera.x = target.x
  camera.y = target.y
}
function onViewportChange(): void {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(applyViewport, 120)
}

function onPageHide(): void {
  persist(performance.now())
}

onBeforeUnmount(() => {
  const cancelIdle = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
  if (cancelIdle) cancelIdle(bigMapIdle)
  else window.clearTimeout(bigMapIdle)
  persist(performance.now())
  window.removeEventListener('pagehide', onPageHide)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('orientationchange', onViewportChange)
  if (resizeTimer) clearTimeout(resizeTimer)
  window.removeEventListener('keydown', onInteractionKey)
  window.removeEventListener('pw:act', onTouchAct)
  window.removeEventListener('pw:cook', onCookEvent)
  window.removeEventListener('pw:eat', onEatEvent)
  interactions.dispose()
  autopilot.dispose()
  cancelAnimationFrame(rafId)
  rafId = 0
})

defineExpose({
  focus,
  interact: () => pressInteract(performance.now()),
  setAutopilot: (value: boolean) => autopilot.setEnabled(value),
  toggleMinimap,
  toggleMap,
  /** The held touch stick, for the page to draw. */
  stick: controls.stick,
  setStickAnchor: controls.setAnchor,
  /** Jump the in-game clock, e.g. from a HUD control. */
  setHour: (hour: number) => clock.setHour(performance.now(), hour),
  /** The title card was dismissed: remember it in the journal. */
  markStarted: () => {
    titleSeen = true
    persist(performance.now())
  }
})
</script>

<template>
  <div ref="rootEl" class="pixel-world" :style="frameStyle">
    <div v-if="warpFlash" class="pixel-world__warp" aria-hidden="true"></div>
    <div v-if="ferryHint" class="pixel-world__ferry-hint" role="status">{{ ferryHint }}</div>
    <div v-if="sleepScene" class="pixel-world__sleep" :class="{ 'pixel-world__sleep--day': !sleepScene.night }" aria-hidden="true">
      <div class="pixel-world__sleep-moon"></div>
      <div class="pixel-world__sleep-z"><span>z</span><span>z</span><span>Z</span></div>
      <div class="pixel-world__sleep-text">{{ sleepScene.text }}</div>
    </div>
    <div v-if="travelScene" class="pw-journey" aria-hidden="true">
      <div class="pw-journey__trail">
        <span v-for="i in 9" :key="i" class="pw-journey__paw" :style="{ animationDelay: (i * 0.11) + 's', left: (6 + i * 9.5) + '%', top: (52 + Math.sin(i * 1.2) * 9) + '%' }">🐾</span>
        <img v-if="willowIcon" :src="willowIcon" alt="" class="pw-journey__cat" />
      </div>
      <p class="pw-journey__text">Willow leads you along a secret path to <b>{{ travelScene.name }}</b>…</p>
    </div>
    <ClientOnly><GameHud v-show="!mapOpen" :minimap="minimapVisible" /></ClientOnly>
    <canvas
      ref="canvasEl"
      class="pixel-world__canvas"
      :width="viewSize.w"
      :height="viewSize.h"
      tabindex="0"
      role="img"
      :aria-label="ariaLabel"
    />
    <WillowNote v-if="willowNoteId && !mapOpen" ref="willowNoteEl" :key="willowNoteId" :segments="willowNoteSegments" @dismiss="dismissNote" />
    <button
      v-if="coarsePointer && !mapOpen && !travelScene"
      ref="catTapEl"
      type="button"
      class="pw-cat-tap"
      data-no-stick
      aria-label="Pet Willow"
      @pointerdown.stop
      @click="petFromTap"
    ></button>
    <div
      v-show="minimapVisible || mapOpen"
      class="pixel-world__map"
      :class="{ 'pixel-world__map--open': mapOpen }"
      data-no-stick
      @click="onMapClick"
      @pointerdown="onMapPointerDown"
      @pointermove="onMapPointerMove"
      @pointerup="onMapPointerUp"
      @pointercancel="onMapPointerUp"
      @wheel.prevent="onMapWheel"
    >
      <div v-if="mapOpen" class="pixel-world__map-tools">
        <button type="button" aria-label="Zoom in" @click.stop="zoomMap(1.5)">+</button>
        <button type="button" aria-label="Zoom out" @click.stop="zoomMap(1 / 1.5)">−</button>
        <button type="button" aria-label="Centre on me" @click.stop="centerMapOnPlayer">◎</button>
        <button type="button" aria-label="Fill the screen with the map" @click.stop="fillMapScreen">⤢</button>
        <button type="button" class="pixel-world__map-close" aria-label="Close the map" @click.stop="toggleMap(false)">✕</button>
      </div>
      
      <div class="pixel-world__map-stage">
      <div ref="mapBoxEl" class="pixel-world__map-box" :style="[mapAspect, mapBoxStyle]">
        <canvas
          v-show="!mapOpen"
          ref="minimapEl"
          class="pixel-world__minimap"
          :width="MINI_SIZE"
          :height="MINI_SIZE"
          aria-hidden="true"
        />
        <canvas
          v-show="mapOpen"
          ref="bigMapEl"
          class="pixel-world__minimap"
          :width="worldMap.width * MAP_SCALE"
          :height="worldMap.height * MAP_SCALE"
          aria-hidden="true"
        />
        <TravelTag
          v-if="mapOpen && game.ui.travel"
          :key="game.ui.travel.id"
          :name="game.ui.travel.name"
          :block="travelBlock"
          :energy-cost="TRAVEL_ENERGY_COST"
          :mood-cost="TRAVEL_MOOD_COST"
          :icon="willowIcon || undefined"
          :u="(game.ui.travel.x + 0.5) / worldMap.width"
          :v="(game.ui.travel.y + 0.5) / worldMap.height"
          :scale="1 / mapZoom"
          @go="startTravel"
          @cancel="game.ui.travel = null"
        />
        <template v-if="mapOpen">
          <span
            v-for="label in mapLabels"
            :key="label.id"
            class="pixel-world__map-label"
            :style="{ left: label.left, top: label.top, transform: mapLabelScale }"
          >{{ label.label }}</span>
        </template>
      </div>
      </div>
      <p v-if="mapOpen" class="pixel-world__map-caption">
        <span>{{ discoveredCount }} / {{ worldMap.landmarks.length }} places found</span>
        <span v-if="!game.ui.travel">tap a <b>gold pin</b> or <b>Home</b> to follow Willow</span>
        <span class="pixel-world__map-caption-help">drag to look · pinch or scroll to zoom</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
.pixel-world {
  position: relative;
  width: 100%;
  user-select: none;
  -webkit-user-select: none;
}

.pixel-world__canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  image-rendering: crisp-edges;
  image-rendering: pixelated;
  outline: none;
}

.pixel-world__canvas:focus-visible {
  outline: 3px solid rgba(242, 201, 138, 0.85);
  outline-offset: -3px;
}

/* The corner minimap; the same box grows into the full world map on M. */
.pixel-world__map {
  position: absolute;
  top: max(2.5%, env(safe-area-inset-top, 0px));
  right: max(1.8%, env(safe-area-inset-right, 0px));
  width: 17%;
  min-width: 96px;
  max-width: 260px;
  pointer-events: auto;
  cursor: zoom-in;
  z-index: 3;
}

.pixel-world__map-stage {
  display: contents;
}

.pixel-world__map-box {
  position: relative;
  border: 2px solid #2c2416;
  border-radius: 3px;
  background: #16211a;
  box-shadow:
    inset 0 0 0 1px rgba(255, 252, 240, 0.35),
    0 3px 0 0 #2c2416,
    0 6px 14px rgba(8, 10, 16, 0.4);
  overflow: hidden;
}

.pixel-world__minimap {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}

.pixel-world__map--open {
  inset: 0;
  top: 0;
  right: 0;
  width: auto;
  min-width: 0;
  max-width: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  background: rgba(10, 14, 11, 0.72);
  backdrop-filter: blur(2px);
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  overflow: hidden;
  animation: pw-map-in 180ms cubic-bezier(0.22, 0.9, 0.32, 1) both;
}

.pixel-world__map--open .pixel-world__map-stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  display: flex;
  flex: 1;
  width: 100%;
  min-height: 0;
  align-items: center;
  justify-content: center;
}

.pixel-world__map--open .pixel-world__map-box {
  /* As tall as fits, but never wider than the screen (portrait phones). */
  /* As big as the screen allows while keeping the whole map visible. */
  height: min(100%, calc(100vw * var(--pw-map-h, 356) / var(--pw-map-w, 256)));
  border-width: 3px;
  transform-origin: center;
  will-change: transform;
}

.pixel-world__map-tools {
  position: absolute;
  top: max(0.8rem, env(safe-area-inset-top, 0px));
  right: max(0.8rem, env(safe-area-inset-right, 0px));
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.pixel-world__map-tools button {
  width: 2.9rem;
  height: 2.9rem;
  font-family: 'Pixelify Sans', var(--pw-font-mono);
  font-size: 1.35rem;
  line-height: 1;
  color: #2c2416;
  background: #f4e8cf;
  border: 2px solid #2c2416;
  border-radius: 4px;
  box-shadow: 0 3px 0 #2c2416;
  cursor: pointer;
}

.pixel-world__map-tools button:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #2c2416;
}

.pixel-world__map-tools .pixel-world__map-close {
  margin-bottom: 0.4rem;
  order: -1;
  background: #e8b0a0;
}

.pixel-world__map-label {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 0.1rem 0.35rem;
  font-family: 'Pixelify Sans', var(--pw-font-mono);
  font-size: clamp(0.55rem, 0.9vmin, 0.85rem);
  letter-spacing: 0.04em;
  white-space: nowrap;
  color: #fbf4e4;
  background: rgba(22, 33, 26, 0.62);
  border-radius: 2px;
  text-shadow: 0 1px 0 #101a13;
  pointer-events: none;
}

.pixel-world__map-caption {
  position: absolute;
  left: 50%;
  bottom: 0;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.2rem 0.9rem;
  width: max-content;
  max-width: calc(100% - 2rem);
  margin: 0 0 max(0.8rem, env(safe-area-inset-bottom, 0px));
  padding: 0.35rem 0.9rem;
  transform: translateX(-50%);
  pointer-events: none;
  font-family: 'Pixelify Sans', var(--pw-font-mono);
  font-size: clamp(0.68rem, 1.1vmin, 0.92rem);
  letter-spacing: 0.05em;
  color: #f1e2c4;
  background: rgba(22, 30, 24, 0.82);
  border: 1px solid rgba(241, 226, 196, 0.25);
  border-radius: 4px;
}
.pixel-world__map-caption b { color: #ffd24a; }
.pixel-world__map-caption-help { opacity: 0.7; }
@media (pointer: coarse) { .pixel-world__map-caption-help { display: none; } }

@keyframes pw-map-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media (orientation: portrait) {
  .pixel-world__map:not(.pixel-world__map--open) {
    width: 26%;
  }
}

/* Short landscape screens: size the corner map by height, not width. */
@media (max-height: 480px) and (orientation: landscape) {
  .pixel-world__map:not(.pixel-world__map--open) {
    width: calc(34vh * var(--pw-map-w, 256) / var(--pw-map-h, 356));
    min-width: 0;
  }
}
.pw-cat-tap {
  position: absolute;
  z-index: 3;
  width: 3.4rem;
  height: 3.4rem;
  padding: 0;
  background: none;
  border: 0;
  border-radius: 50%;
  transform: translate(-50%, -70%);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
@keyframes pw-cat-bob { 50% { transform: translateY(-3px) rotate(-3deg); } }

/* The journey: night-blue parchment, paw prints stepping across, Willow trotting ahead. */
.pw-journey {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  background: radial-gradient(ellipse at 50% 55%, #2a3256 0%, #141a2c 70%);
  animation: pw-journey 2.3s ease-in-out forwards;
}
.pw-journey__trail { position: absolute; inset: 0; }
.pw-journey__paw { position: absolute; font-size: 1.3rem; opacity: 0; filter: sepia(1) saturate(3) hue-rotate(-10deg) brightness(1.2); animation: pw-paw 1.6s ease-out forwards; }
.pw-journey__paw:nth-child(even) { margin-top: 1.4rem; }
.pw-journey__cat { position: absolute; top: 44%; left: 4%; width: 3.6rem; height: 3.6rem; image-rendering: pixelated; animation: pw-trot 1.9s cubic-bezier(0.45, 0.05, 0.55, 0.95) forwards; }
.pw-journey__text { position: absolute; bottom: 22%; margin: 0; font-family: var(--pw-font-pixel); font-size: 1rem; letter-spacing: 0.04em; color: #e5d0a8; text-align: center; }
.pw-journey__text b { color: #ffd24a; }
@keyframes pw-journey { 0% { opacity: 0; } 14% { opacity: 1; } 82% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pw-paw { 0% { opacity: 0; transform: scale(0.4); } 30% { opacity: 1; transform: scale(1); } 100% { opacity: 0.25; } }
@keyframes pw-trot { 0% { left: 4%; transform: translateY(0); } 25% { transform: translateY(-6px); } 50% { transform: translateY(0); } 75% { transform: translateY(-6px); } 100% { left: 92%; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  .pw-journey__cat, .pw-journey__paw { animation: none; opacity: 1; }
}

.pixel-world__sleep {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  background: #05040c;
  animation: pw-sleep 3.4s ease-in-out forwards;
  display: grid;
  place-items: center;
  color: #f6ead0;
}
.pixel-world__sleep--day { animation-duration: 2.2s; background: #1a1424; }
.pixel-world__sleep-moon {
  position: absolute; top: 28%; left: 50%; width: 3.2rem; height: 3.2rem; margin-left: -1.6rem; border-radius: 50%;
  box-shadow: inset -0.9rem -0.3rem 0 0 #f8e6a0; animation: pw-moon 3.4s ease-in-out forwards;
}
.pixel-world__sleep-z { position: absolute; top: 40%; left: 54%; font-size: 1.4rem; color: #c8d4ff; }
.pixel-world__sleep-z span { display: inline-block; opacity: 0; animation: pw-z 1.5s ease-out infinite; }
.pixel-world__sleep-z span:nth-child(2) { animation-delay: 0.4s; font-size: 1.1em; }
.pixel-world__sleep-z span:nth-child(3) { animation-delay: 0.8s; font-size: 1.3em; }
.pixel-world__sleep-text { position: absolute; top: 56%; width: 100%; text-align: center; font-size: 1.2rem; letter-spacing: 0.06em; text-shadow: 0 2px 0 #000; }
@keyframes pw-sleep { 0% { opacity: 0; } 20%, 80% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pw-moon { 0% { transform: translateY(0); box-shadow: inset -0.9rem -0.3rem 0 0 #f8e6a0; } 55% { transform: translateY(-1rem); } 100% { transform: translateY(-1.5rem); box-shadow: inset 0 0 0 2rem #ffd86a; } }
@keyframes pw-z { 0% { opacity: 0; transform: translate(0, 0); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(0.8rem, -1.6rem); } }
@media (prefers-reduced-motion: reduce) { .pixel-world__sleep-z span, .pixel-world__sleep-moon { animation: none; } }
.pixel-world__ferry-hint {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 6;
  padding: 6px 14px;
  border: 3px solid #2c2416;
  border-radius: 4px;
  background: #fbf1d6;
  color: #2c2416;
  font: inherit;
  font-size: 13px;
  letter-spacing: 0.04em;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 3px 0 rgba(44, 36, 22, 0.35);
}
.pixel-world__warp {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  background:
    radial-gradient(circle at 50% 55%, #ffffff 0%, #d4fbfb 18%, #5fd3da 42%, rgba(15, 112, 132, 0.9) 70%, rgba(4, 34, 44, 0.95) 100%);
  animation: pw-warp 1.3s ease-out forwards;
}

@keyframes pw-warp {
  0% { opacity: 0; transform: scale(0.2) rotate(-40deg); filter: blur(6px); }
  18% { opacity: 1; transform: scale(1.4) rotate(0deg); filter: blur(0); }
  32% { opacity: 1; transform: scale(1.4); }
  100% { opacity: 0; transform: scale(2.2); }
}

@media (prefers-reduced-motion: reduce) {
  .pixel-world__warp { animation-duration: 0.6s; }
}
</style>
