/**
 * Roaming NPCs: the garrison knights and the witch walk their home ground so
 * the world reads alive even at rest.
 *
 * Roamers are plain objects updated in place every frame. They are not Vue
 * state on purpose: the game loop reads them synchronously, and deep
 * reactivity on per-frame writes would only cost time.
 */
export type RoamerDirection = 'down' | 'up' | 'left' | 'right'

export interface Roamer {
  /** The prop sprite key, e.g. 'knight' or 'witch'. */
  readonly type: string
  /** The placed map object's key (`type:x:y`), so interactions and cooldowns follow it. */
  readonly key: string
  /** Home anchor in world pixels; the roamer never strays far from it. */
  readonly homeX: number
  readonly homeY: number
  /** Live feet position in world pixels. */
  x: number
  y: number
  direction: RoamerDirection
  frame: number
  moving: boolean
  state: 'idle' | 'walking' | 'greeting'
  /** Milliseconds left in the current state. */
  stateLeft: number
  targetX: number
  targetY: number
  walkPhase: number
  /** Per-roamer PRNG state, so no two roamers share a cadence. */
  seed: number
}

export interface RoamerSpawn {
  type: string
  key: string
  x: number
  y: number
}

export interface WorldRoamers {
  roamers: readonly Roamer[]
  /** Advance every roamer; the player position lets them stop and face you. */
  update: (now: number, dt: number, playerX: number, playerY: number) => void
}

/** How far from home a roamer wanders, in tiles. */
const WANDER_RADIUS_TILES = 5
const IDLE_MIN_MS = 1800
const IDLE_MAX_MS = 5200
const WALK_TIMEOUT_MS = 7000
/** A slow, measured patrol. */
const ROAM_SPEED_TILES = 1.6
const WALK_FRAME_MS = 260
/** Within this many tiles of the player, a roamer stops and turns to face them. */
const GREET_RANGE_TILES = 1.6
const GREET_HOLD_MS = 1200

function nextRandom(roamer: Roamer): number {
  roamer.seed = (roamer.seed + 0x6d2b79f5) >>> 0
  let t = roamer.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function faceToward(roamer: Roamer, dx: number, dy: number): void {
  if (Math.abs(dx) > Math.abs(dy)) roamer.direction = dx > 0 ? 'right' : 'left'
  else roamer.direction = dy > 0 ? 'down' : 'up'
}

export function useWorldRoamers(
  spawns: readonly RoamerSpawn[],
  /** Collision check in world pixels: true if the feet box is blocked. */
  isBlocked: (x: number, y: number) => boolean,
  tileSize: number
): WorldRoamers {
  const roamers: Roamer[] = spawns.map((spawn, index) => ({
    type: spawn.type,
    key: spawn.key,
    homeX: spawn.x,
    homeY: spawn.y,
    x: spawn.x,
    y: spawn.y,
    direction: 'down',
    frame: 0,
    moving: false,
    state: 'idle',
    stateLeft: 600 + index * 377,
    targetX: spawn.x,
    targetY: spawn.y,
    walkPhase: 0,
    seed: (index + 1) * 0x9e3779b1
  }))

  /** A reachable-looking point near home: open ground with a clear feet box. */
  function pickTarget(roamer: Roamer): boolean {
    const radius = WANDER_RADIUS_TILES * tileSize
    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = nextRandom(roamer) * Math.PI * 2
      const distance = (0.25 + nextRandom(roamer) * 0.75) * radius
      const x = roamer.homeX + Math.cos(angle) * distance
      const y = roamer.homeY + Math.sin(angle) * distance
      if (!isBlocked(x, y)) {
        roamer.targetX = x
        roamer.targetY = y
        return true
      }
    }
    return false
  }

  function settle(roamer: Roamer): void {
    roamer.state = 'idle'
    roamer.moving = false
    roamer.frame = 0
    roamer.stateLeft = IDLE_MIN_MS + nextRandom(roamer) * (IDLE_MAX_MS - IDLE_MIN_MS)
  }

  function update(_now: number, dt: number, playerX: number, playerY: number): void {
    const step = ROAM_SPEED_TILES * tileSize * dt
    const greetRange = GREET_RANGE_TILES * tileSize
    for (const roamer of roamers) {
      roamer.stateLeft -= dt * 1000

      // Walk up to a roamer and it stops what it is doing to look at you.
      const pdx = playerX - roamer.x
      const pdy = playerY - roamer.y
      if (Math.hypot(pdx, pdy) < greetRange) {
        if (roamer.state !== 'greeting') {
          roamer.state = 'greeting'
          roamer.moving = false
          roamer.frame = 0
        }
        roamer.stateLeft = GREET_HOLD_MS
        faceToward(roamer, pdx, pdy)
        continue
      }

      if (roamer.state === 'greeting' || roamer.state === 'idle') {
        if (roamer.stateLeft > 0) continue
        if (pickTarget(roamer)) {
          roamer.state = 'walking'
          roamer.stateLeft = WALK_TIMEOUT_MS
          roamer.walkPhase = 0
        } else {
          settle(roamer)
        }
        continue
      }

      // Walking: step toward the target with per-axis wall sliding.
      const dx = roamer.targetX - roamer.x
      const dy = roamer.targetY - roamer.y
      const dist = Math.hypot(dx, dy)
      if (dist < tileSize * 0.3 || roamer.stateLeft <= 0) {
        settle(roamer)
        continue
      }
      const sx = (dx / dist) * Math.min(step, dist)
      const sy = (dy / dist) * Math.min(step, dist)
      let moved = false
      if (sx !== 0 && !isBlocked(roamer.x + sx, roamer.y)) { roamer.x += sx; moved = true }
      if (sy !== 0 && !isBlocked(roamer.x, roamer.y + sy)) { roamer.y += sy; moved = true }
      if (!moved) {
        // Pinned on both axes: give up this stroll and rest.
        settle(roamer)
        continue
      }
      roamer.moving = true
      roamer.walkPhase += dt * 1000
      roamer.frame = Math.floor(roamer.walkPhase / WALK_FRAME_MS)
      faceToward(roamer, dx, dy)
    }
  }

  return { roamers, update }
}
