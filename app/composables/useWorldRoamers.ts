import { type Ref, ref } from 'vue'

/**
 * Roaming NPC types: the garrison knights and the witch.
 * These walk their home area so the world reads alive even at rest.
 */
export type RoamerDirection = 'down' | 'up' | 'left' | 'right'

export interface Roamer {
  /** The prop sprite key: 'knight' or 'witch'. */
  readonly type: string
  /** Home anchor in world pixels; the roamer never strays far from it. */
  readonly homeX: number
  readonly homeY: number
  /** Live position in world pixels. */
  x: number
  y: number
  direction: RoamerDirection
  frame: number
  moving: boolean
  /** Idle-to-walk-to-idle timer, in ms since the last state change. */
  stateTimer: number
  state: 'idle' | 'walking'
  /** Walk target in world pixels. */
  targetX: number
  targetY: number
  /** Animation clock for walk frames, advanced while moving. */
  walkPhase: number
  /** Per-roamer seed so no two roamers share a cadence. */
  readonly seed: number
}

export interface WorldRoamers {
  roamers: Readonly<Ref<readonly Roamer[]>>
  /** Advance every roamer's AI; call once per game tick. */
  update: (now: number, dt: number) => void
}

/** How far from home a roamer wanders, in tiles. */
const WANDER_RADIUS_TILES = 5
/** How long a roamer stands still between strolls, in ms. */
const IDLE_MIN_MS = 1800
const IDLE_MAX_MS = 5200
/** Roam speed in tiles per second — a slow measured patrol. */
const ROAM_SPEED_TILES = 1.8
/** Walk cycle cadence in ms per frame. */
const WALK_FRAME_MS = 260

/** Deterministic per-roamer pseudo-random from seed + salt. */
function roamerRand(seed: number, salt: number): number {
  const x = Math.sin(seed * 9301 + salt * 49297) * 233280
  return x - Math.floor(x)
}

export function useWorldRoamers(
  /** Spawns: [{ type, x, y }] in world pixels. */
  spawns: ReadonlyArray<{ type: string; x: number; y: number }>,
  /** Collision check in world pixels: true if the feet box is blocked. */
  isBlocked: (x: number, y: number) => boolean,
  tileSize: number
): WorldRoamers {
  const roamers = ref<Roamer[]>(
    spawns.map((spawn, index) => ({
      type: spawn.type,
      homeX: spawn.x,
      homeY: spawn.y,
      x: spawn.x,
      y: spawn.y,
      direction: 'down',
      frame: 0,
      moving: false,
      stateTimer: 0,
      state: 'idle',
      targetX: spawn.x,
      targetY: spawn.y,
      walkPhase: 0,
      seed: (index + 1) * 137
    }))
  )

  function pickTarget(roamer: Roamer, salt: number): void {
    const radius = WANDER_RADIUS_TILES * tileSize
    const angle = roamerRand(roamer.seed, salt) * Math.PI * 2
    const distance = (0.3 + roamerRand(roamer.seed, salt + 7) * 0.7) * radius
    roamer.targetX = roamer.homeX + Math.cos(angle) * distance
    roamer.targetY = roamer.homeY + Math.sin(angle) * distance
  }

  function update(now: number, dt: number): void {
    const speed = ROAM_SPEED_TILES * tileSize
    for (const roamer of roamers.value) {
      roamer.stateTimer += dt * 1000

      if (roamer.state === 'idle') {
        roamer.moving = false
        const idleFor = IDLE_MIN_MS + roamerRand(roamer.seed, 3) * (IDLE_MAX_MS - IDLE_MIN_MS)
        if (roamer.stateTimer > idleFor) {
          pickTarget(roamer, roamer.stateTimer)
          roamer.state = 'walking'
          roamer.stateTimer = 0
          roamer.walkPhase = 0
        }
        continue
      }

      // Walking: step toward the target, sliding on collision.
      const dx = roamer.targetX - roamer.x
      const dy = roamer.targetY - roamer.y
      const dist = Math.hypot(dx, dy)

      if (dist < tileSize * 0.4 || roamer.stateTimer > 8000) {
        // Arrived (or gave up): settle.
        roamer.state = 'idle'
        roamer.stateTimer = 0
        roamer.moving = false
        continue
      }

      const stepX = (dx / dist) * speed * dt
      const stepY = (dy / dist) * speed * dt

      // Axis-priority stepping: try the dominant axis first, then the other,
      // so a wall-slide naturally follows corners.
      const moved = Math.abs(stepX) > Math.abs(stepY)
      let didMove = false
      if (moved) {
        if (!isBlocked(roamer.x + stepX, roamer.y)) { roamer.x += stepX; didMove = true }
        if (!isBlocked(roamer.x, roamer.y + stepY)) { roamer.y += stepY; didMove = true }
      } else {
        if (!isBlocked(roamer.x, roamer.y + stepY)) { roamer.y += stepY; didMove = true }
        if (!isBlocked(roamer.x + stepX, roamer.y)) { roamer.x += stepX; didMove = true }
      }

      if (!didMove) {
        // Blocked on both axes: pick a new target.
        pickTarget(roamer, roamer.stateTimer + 11)
        continue
      }

      roamer.moving = true
      roamer.walkPhase += dt * 1000
      roamer.frame = Math.floor(roamer.walkPhase / WALK_FRAME_MS)

      // Face the dominant travel direction.
      if (Math.abs(dx) > Math.abs(dy)) {
        roamer.direction = dx > 0 ? 'right' : 'left'
      } else {
        roamer.direction = dy > 0 ? 'down' : 'up'
      }
    }
  }

  return { roamers, update }
}
