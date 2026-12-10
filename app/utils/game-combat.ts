/**
 * Light combat: enemies that wander their region, chase when you come near,
 * hurt on contact, and fall to your sword. Pure logic over plain objects so
 * the game loop owns timing and the renderer only reads positions.
 *
 * Units: world pixels and milliseconds. Positions mark an enemy's feet.
 */
import { BOSS_LAIRS, ENEMIES, ENEMY_ZONES, type ProjectileKind } from '~/utils/game-data'

export interface Enemy {
  id: number
  type: string
  zone: string
  x: number
  y: number
  hp: number
  maxHp: number
  direction: 'down' | 'up' | 'left' | 'right'
  frame: number
  moving: boolean
  alive: boolean
  /** Hit flash and stagger end time. */
  hurtUntil: number
  /** Knockback velocity, px per ms, decaying. */
  kx: number
  ky: number
  wanderX: number
  wanderY: number
  nextThink: number
  respawnAt: number
  /** Time of death, for the poof. */
  diedAt: number
  /** Cooldown before this enemy can bite again. */
  biteReadyAt: number
  walkMs: number
  /** Next time a ranged enemy may throw. */
  throwReadyAt: number
  /** Split off a boss: gone for good once beaten. */
  summoned?: boolean
  /** Spawned by nightfall; fades at dawn. */
  night?: boolean
}

export interface Pickup {
  kind: 'coin' | 'heart'
  x: number
  y: number
  bornAt: number
  value: number
}

export interface Swing {
  x: number
  y: number
  direction: 'down' | 'up' | 'left' | 'right'
  bornAt: number
  durationMs: number
  silver: boolean
  tier?: 'wood' | 'iron' | 'steel' | 'silver'
}

export interface Projectile {
  x: number
  y: number
  vx: number
  vy: number
  bornAt: number
  damage: number
  kind: ProjectileKind
}

export interface Floater {
  x: number
  y: number
  text: string
  color: string
  bornAt: number
}

export interface CombatWorld {
  tileSize: number
  /** True when an enemy's feet cannot stand at this world pixel. */
  blocked: (x: number, y: number) => boolean
  /** Spawn candidates per zone, in tiles. */
  spawnTiles: (zone: string) => readonly (readonly [number, number])[]
}

export interface CombatEvents {
  /** Half-hearts the player took this frame, and from where. */
  hurt: { damage: number; fromX: number; fromY: number } | null
  killed: string[]
  hits: number
  /** Something is chasing the player this frame. */
  engaged?: boolean
  /** A projectile was thrown this frame. */
  thrown?: boolean
  /** The sword knocked a projectile away. */
  deflected?: boolean
}

export const SWING_MS = 260
export const PLAYER_INVULN_MS = 900
const PICKUP_LIFE_MS = 14000
const RESPAWN_MS = 40000
const TILE_REACH = 1.5

let nextId = 1

function rand(seed: number): number {
  const s = Math.sin(seed * 12.9898) * 43758.5453
  return s - Math.floor(s)
}

export function createCombat(world: CombatWorld) {
  const enemies: Enemy[] = []
  const pickups: Pickup[] = []
  const floaters: Floater[] = []
  const projectiles: Projectile[] = []
  let swing: Swing | null = null
  let invulnUntil = 0
  const T = world.tileSize

  function spawnOne(zone: string, type: string, now: number, avoidX: number, avoidY: number): Enemy | null {
    const tiles = world.spawnTiles(zone)
    if (tiles.length === 0) return null
    for (let attempt = 0; attempt < 12; attempt++) {
      const pick = tiles[Math.floor(Math.random() * tiles.length)]!
      const x = (pick[0] + 0.5) * T
      const y = (pick[1] + 0.5) * T
      if (Math.hypot(x - avoidX, y - avoidY) < 10 * T) continue
      if (world.blocked(x, y)) continue
      const def = ENEMIES[type]!
      return {
        id: nextId++, type, zone, x, y, hp: def.hp, maxHp: def.hp, direction: 'down', frame: 0,
        moving: false, alive: true, hurtUntil: 0, kx: 0, ky: 0, wanderX: x, wanderY: y,
        nextThink: now + Math.random() * 1500, respawnAt: 0, diedAt: 0, biteReadyAt: 0, walkMs: 0, throwReadyAt: now + 1500 + Math.random() * 2000
      }
    }
    return null
  }

  /** Fill every zone to its head count. Call once, after the map is ready. */
  function populate(now: number, playerX: number, playerY: number): void {
    for (const [zone, spec] of Object.entries(ENEMY_ZONES)) {
      for (let i = 0; i < spec.count; i++) {
        const type = spec.types[i % spec.types.length]!
        const enemy = spawnOne(zone, type, now, playerX, playerY)
        if (enemy) enemies.push(enemy)
      }
    }
    for (const [type, zone] of Object.entries(BOSS_LAIRS)) {
      const boss = spawnOne(zone, type, now, playerX, playerY)
      if (boss) enemies.push(boss)
    }
  }

  /** Enemy body radius in px: bosses are big targets. */
  function bodyScale(type: string): number {
    return ENEMIES[type]?.boss?.scale ?? 1
  }

  function tryStep(enemy: Enemy, dx: number, dy: number): void {
    // Bats fly over anything; everything else walks around obstacles.
    const free = enemy.type === 'batEnemy'
    if (dx !== 0 && (free || !world.blocked(enemy.x + dx, enemy.y))) enemy.x += dx
    if (dy !== 0 && (free || !world.blocked(enemy.x, enemy.y + dy))) enemy.y += dy
  }

  function facing(dx: number, dy: number, fallback: Enemy['direction']): Enemy['direction'] {
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
    if (Math.abs(dy) > 0) return dy > 0 ? 'down' : 'up'
    return fallback
  }

  /**
   * Advance enemies, pickups and floaters. `hostile` is false while the
   * autopilot is strolling, so the idle show never gets the player killed.
   */
  let isNight = false
  /**
   * Nightfall: extra wraiths and bats rise in every wild zone, and every foe
   * grows bolder. At dawn the night-born fade (unless they are on you).
   */
  function setNight(on: boolean, now: number, playerX: number, playerY: number): void {
    if (on === isNight) return
    isNight = on
    if (on) {
      for (const zone of Object.keys(ENEMY_ZONES)) {
        for (let i = 0; i < 4; i++) {
          const e = spawnOne(zone, i % 2 === 0 ? 'wraith' : 'batEnemy', now, playerX, playerY)
          if (e) { e.night = true; e.summoned = true; enemies.push(e) }
        }
      }
    } else {
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i]!
        if (e.night && Math.hypot(e.x - playerX, e.y - playerY) > 8 * T) enemies.splice(i, 1)
      }
    }
  }

  function update(now: number, dt: number, playerX: number, playerY: number, hostile: boolean): CombatEvents & { picked: Pickup[] } {
    const events: CombatEvents & { picked: Pickup[] } = { hurt: null, killed: [], hits: 0, picked: [] }
    // Split-off slimes vanish for good a moment after they pop.
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i]!
      if (e.summoned && !e.alive && now - e.diedAt > 600) enemies.splice(i, 1)
    }
    for (const enemy of enemies) {
      const def = ENEMIES[enemy.type]!
      if (!enemy.alive) {
        if (enemy.summoned) continue
        if (now >= enemy.respawnAt && Math.hypot(enemy.x - playerX, enemy.y - playerY) > 14 * T) {
          const fresh = spawnOne(enemy.zone, enemy.type, now, playerX, playerY)
          if (fresh) Object.assign(enemy, fresh, { id: enemy.id })
        }
        continue
      }
      // Knockback slides first and decays fast.
      if (enemy.kx !== 0 || enemy.ky !== 0) {
        tryStep(enemy, enemy.kx * dt, enemy.ky * dt)
        enemy.kx *= Math.pow(0.004, dt / 1000)
        enemy.ky *= Math.pow(0.004, dt / 1000)
        if (Math.abs(enemy.kx) + Math.abs(enemy.ky) < 0.01) { enemy.kx = 0; enemy.ky = 0 }
      }
      const dx = playerX - enemy.x
      const dy = playerY - enemy.y
      const dist = Math.hypot(dx, dy)
      let mx = 0
      let my = 0
      const staggered = now < enemy.hurtUntil
      if (!staggered) {
        if (hostile && dist < def.aggro * T * (isNight ? 1.3 : 1)) {
          events.engaged = true
          mx = dx / (dist || 1)
          my = dy / (dist || 1)
          // Bats swoop in a wobbling line.
          if (enemy.type === 'batEnemy') {
            const w = Math.sin(now / 160 + enemy.id) * 0.8
            const ox = -my * w
            const oy = mx * w
            mx += ox
            my += oy
          }
        } else {
          if (now >= enemy.nextThink) {
            const a = rand(enemy.id * 7 + Math.floor(now / 1000)) * Math.PI * 2
            const r = (1 + rand(enemy.id + now) * 3) * T
            enemy.wanderX = enemy.x + Math.cos(a) * r
            enemy.wanderY = enemy.y + Math.sin(a) * r
            enemy.nextThink = now + 1800 + rand(enemy.id * 3 + now) * 2600
          }
          const wx = enemy.wanderX - enemy.x
          const wy = enemy.wanderY - enemy.y
          const wd = Math.hypot(wx, wy)
          if (wd > 3) {
            mx = (wx / wd) * 0.45
            my = (wy / wd) * 0.45
          }
        }
      }
      const speed = (def.speed * T * (isNight ? 1.15 : 1)) / 1000
      const len = Math.hypot(mx, my)
      if (len > 0) {
        const step = (speed * dt) / Math.max(1, len)
        tryStep(enemy, mx * step, my * step)
        enemy.direction = facing(mx, my, enemy.direction)
        enemy.moving = true
        enemy.walkMs += dt
        enemy.frame = Math.floor(enemy.walkMs / 150)
      } else {
        enemy.moving = false
        if (enemy.type === 'batEnemy' || enemy.type === 'wraith' || enemy.type.endsWith('lime')) {
          enemy.walkMs += dt
          enemy.frame = Math.floor(enemy.walkMs / 180)
        }
      }
      // Ranged foes lob a projectile when you are in range but not in reach.
      const ranged = def.ranged
      if (ranged && hostile && !staggered && now >= enemy.throwReadyAt && dist > 1.4 * T && dist < ranged.range * T) {
        const v = (ranged.speed * T) / 1000
        const shots = ranged.volley ?? 1
        const aim = Math.atan2(dy, dx)
        for (let s = 0; s < shots; s++) {
          const a = aim + (shots > 1 ? (s / (shots - 1) - 0.5) * 0.9 : 0)
          projectiles.push({ x: enemy.x, y: enemy.y - T * 0.4 * bodyScale(enemy.type), vx: Math.cos(a) * v, vy: Math.sin(a) * v, bornAt: now, damage: Math.min(2, def.damage), kind: ranged.kind ?? 'bone' })
        }
        events.thrown = true
        enemy.throwReadyAt = now + ranged.cooldownMs * (0.8 + Math.random() * 0.4)
      }
      // Contact bite.
      if (hostile && dist < 0.7 * T * (0.6 + bodyScale(enemy.type) * 0.4) && now >= invulnUntil && now >= enemy.biteReadyAt && !staggered) {
        events.hurt = { damage: def.damage, fromX: enemy.x, fromY: enemy.y }
        invulnUntil = now + PLAYER_INVULN_MS
        enemy.biteReadyAt = now + 1200
      }
    }
    // Projectiles fly straight, break on walls, and hurt on touch.
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]!
      p.x += p.vx * dt
      p.y += p.vy * dt
      const gone = now - p.bornAt > 2600 || world.blocked(p.x, p.y + T * 0.4)
      const hit = hostile && Math.hypot(playerX - p.x, playerY - T * 0.4 - p.y) < T * 0.45
      if (hit && now >= invulnUntil && !events.hurt) {
        events.hurt = { damage: p.damage, fromX: p.x - p.vx * 100, fromY: p.y - p.vy * 100 }
        invulnUntil = now + PLAYER_INVULN_MS
      }
      if (gone || hit) projectiles.splice(i, 1)
    }
    // Pickups: magnet in when close, collect on touch, expire after a while.
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i]!
      const d = Math.hypot(playerX - p.x, playerY - p.y)
      if (d < 2.2 * T && now - p.bornAt > 350) {
        p.x += (playerX - p.x) * Math.min(1, dt / 120)
        p.y += (playerY - p.y) * Math.min(1, dt / 120)
      }
      if (d < 0.5 * T && now - p.bornAt > 350) {
        events.picked.push(p)
        floaters.push({ x: p.x, y: p.y - T * 0.6, text: p.kind === 'coin' ? `+${p.value}` : '+♥', color: p.kind === 'coin' ? '#ffd84a' : '#ff5a6a', bornAt: now })
        pickups.splice(i, 1)
      } else if (now - p.bornAt > PICKUP_LIFE_MS) {
        pickups.splice(i, 1)
      }
    }
    for (let i = floaters.length - 1; i >= 0; i--) if (now - floaters[i]!.bornAt > 900) floaters.splice(i, 1)
    if (swing && now - swing.bornAt > swing.durationMs) swing = null
    return events
  }

  /** Swing the sword. Returns the enemies struck (already damaged and knocked back). */
  function attack(now: number, x: number, y: number, direction: Swing['direction'], damage: number, silver: boolean, tier?: Swing['tier']): CombatEvents {
    const events: CombatEvents = { hurt: null, killed: [], hits: 0 }
    if (swing && now - swing.bornAt < SWING_MS * 0.8) return events
    swing = { x, y, direction, bornAt: now, durationMs: SWING_MS, silver, tier }
    const fx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0
    const fy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0
    // The blade sweeps a wide arc in front, centred a little ahead of the chest.
    const ox = x + fx * T * 0.5
    const oy = y - T * 0.35 + fy * T * 0.5
    // The blade knocks thrown bones out of the air.
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]!
      if (Math.hypot(p.x - ox, p.y - oy) < TILE_REACH * T) {
        floaters.push({ x: p.x, y: p.y - T * 0.3, text: 'tink!', color: '#bfe6ff', bornAt: now })
        projectiles.splice(i, 1)
        events.deflected = true
      }
    }
    for (const enemy of enemies) {
      if (!enemy.alive) continue
      const flies = ENEMIES[enemy.type]?.flies === true
      const ey = enemy.y - (flies ? T * 0.6 : T * 0.3)
      const dx = enemy.x - ox
      const dy = ey - oy
      const dist = Math.hypot(dx, dy)
      const body = (bodyScale(enemy.type) - 1) * T * 0.45
      if (dist > TILE_REACH * T + body) continue
      // Inside a 150 degree cone in front (always hit when overlapping).
      if (dist > T * 0.5 + body && (dx * fx + dy * fy) / dist < -0.25) continue
      enemy.hp -= damage
      const boss = ENEMIES[enemy.type]?.boss
      enemy.hurtUntil = now + (boss ? 140 : 260)
      const kd = dist || 1
      const push = boss ? 0.08 : 0.26
      enemy.kx = (dx / kd) * push
      enemy.ky = (dy / kd) * push
      // The King of Slimes splits when struck.
      if (enemy.type === 'slimeKing' && enemy.hp > 0 && Math.random() < 0.45) {
        const a = Math.random() * Math.PI * 2
        const sx = enemy.x + Math.cos(a) * T
        const sy = enemy.y + Math.sin(a) * T
        if (!world.blocked(sx, sy)) {
          const def = ENEMIES.slime!
          enemies.push({
            id: nextId++, type: 'slime', zone: enemy.zone, x: sx, y: sy, hp: def.hp, maxHp: def.hp, direction: 'down', frame: 0,
            moving: false, alive: true, hurtUntil: now + 300, kx: Math.cos(a) * 0.2, ky: Math.sin(a) * 0.2, wanderX: sx, wanderY: sy,
            nextThink: now, respawnAt: 0, diedAt: 0, biteReadyAt: now + 800, walkMs: 0, throwReadyAt: 0, summoned: true
          })
        }
      }
      events.hits += 1
      floaters.push({ x: enemy.x, y: ey - T * 0.5, text: `-${damage}`, color: '#ffffff', bornAt: now })
      if (enemy.hp <= 0) {
        enemy.alive = false
        enemy.diedAt = now
        const def = ENEMIES[enemy.type]!
        enemy.respawnAt = now + (def.boss?.respawnMs ?? RESPAWN_MS)
        events.killed.push(enemy.type)
        if (def.boss) {
          for (let c = 0; c < 6; c++) pickups.push({ kind: 'coin', x: enemy.x + (Math.random() - 0.5) * T * 2, y: enemy.y + (Math.random() - 0.5) * T * 1.4, bornAt: now, value: Math.round(def.coins / 6) })
          pickups.push({ kind: 'heart', x: enemy.x, y: enemy.y + T * 0.5, bornAt: now, value: 6 })
        } else if (!enemy.summoned || enemy.night) pickups.push({ kind: 'coin', x: enemy.x, y: enemy.y, bornAt: now, value: def.coins * (isNight ? 2 : 1) })
        if (!def.boss && Math.random() < 0.25) pickups.push({ kind: 'heart', x: enemy.x + T * 0.4, y: enemy.y, bornAt: now, value: 2 })
      }
    }
    return events
  }

  function invulnerable(now: number): boolean {
    return now < invulnUntil
  }

  /** Grace period, e.g. after a respawn or a portal jump. */
  function grantInvuln(now: number, ms: number): void {
    invulnUntil = Math.max(invulnUntil, now + ms)
  }

  return {
    enemies,
    pickups,
    floaters,
    projectiles,
    get swing () { return swing },
    populate,
    setNight,
    get night () { return isNight },
    update,
    attack,
    invulnerable,
    grantInvuln
  }
}

export type Combat = ReturnType<typeof createCombat>
