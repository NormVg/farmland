/**
 * Ambient life: small things happening on their own, so the world feels
 * lived in even when you stand still.
 *
 * - Sailboats tack back and forth along the open water; on the widest
 *   seas a tall ship sails among them.
 * - Fish leap from the water near you, with a splash.
 * - Hot-air balloons lift off the Balloon Field and drift across the world,
 *   their shadows sliding over the land below.
 * - Flocks of birds cross the sky by day.
 * - At dusk, paper lanterns rise from the lakes and the bonfire.
 * - On clear nights, shooting stars streak overhead.
 *
 * Everything is a pure function of the clock (no per-frame state), so it
 * costs nothing off screen and never drifts out of sync.
 */

export interface AmbientView {
  camX: number
  camY: number
  w: number
  h: number
  /** performance.now() in ms. */
  time: number
  hour: number
  /** 0 by day, 1 at deep night. */
  darkness: number
  /** One art pixel in canvas pixels. */
  u: number
}

interface Lane { y: number; x0: number; x1: number; speed: number; phase: number; sail: string; boats: number; ship: boolean }
interface Spot { x: number; y: number }

function hash(a: number, b: number, s = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(s, 0x9e3779b1)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  return (h >>> 0) / 4294967296
}

const SAILS = ['#fbf6e8', '#f4e0c0', '#f8d0c8', '#e8f0f8', '#fff2b0']

export class AmbientLife {
  private readonly lanes: Lane[] = []
  private readonly lanterns: Spot[]
  private readonly balloonHome: Spot | null
  private halo: HTMLCanvasElement | null = null

  constructor(
    private readonly ground: readonly string[],
    private readonly tile: number,
    lanternSpots: readonly Spot[],
    balloonHome: Spot | null,
    /** The balloon sprite frame, drawn at sprite scale. */
    private readonly balloonSprite: (frame: number) => HTMLCanvasElement | null,
    /** A tall ship's frame, mirrored to sail right; drawn at sprite scale. */
    private readonly shipSprite: (frame: number, mirror: boolean) => HTMLCanvasElement | null = () => null
  ) {
    this.lanterns = lanternSpots.map((s) => ({ x: (s.x + 0.5) * tile, y: (s.y + 0.5) * tile }))
    this.balloonHome = balloonHome ? { x: (balloonHome.x + 0.5) * tile, y: balloonHome.y * tile } : null
    // Boat lanes: long runs of open water, a few rows apart.
    for (let y = 2; y < ground.length - 2; y += 5) {
      const row = ground[y]!
      let x = 0
      while (x < row.length) {
        if (row.charAt(x) !== '~') { x++; continue }
        let e = x
        while (e < row.length && row.charAt(e) === '~') e++
        const len = e - x
        // Wide water both above and below the lane, so hulls never beach.
        if (len >= 28 && ground[y - 1]?.charAt(x + (len >> 1)) === '~' && ground[y + 1]?.charAt(x + (len >> 1)) === '~' && hash(x, y, 3) < 0.55) {
          this.lanes.push({
            y: (y + 0.6) * tile,
            x0: (x + 2) * tile,
            x1: (e - 3) * tile,
            speed: 10 + hash(x, y, 4) * 12,
            phase: hash(x, y, 5) * 1000,
            sail: SAILS[Math.floor(hash(x, y, 6) * SAILS.length)]!,
            boats: Math.max(1, Math.floor(len / 34)),
            // Only the open sea is wide enough for a galleon to come about.
            ship: len >= 64 && ground[y - 2]?.charAt(x + (len >> 1)) === '~' && ground[y + 2]?.charAt(x + (len >> 1)) === '~' && hash(x, y, 7) < 0.6
          })
        }
        x = e
      }
    }
  }

  /** Drawn with the scene, before the light map: boats, fish, balloons, birds. */
  drawLow(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    this.drawBoats(ctx, v)
    this.drawFishJumps(ctx, v)
    this.drawBalloons(ctx, v)
    if (v.darkness < 0.55) this.drawBirds(ctx, v)
  }

  /** Drawn over the light map, so they glow: lanterns and shooting stars. */
  drawHigh(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const dusk = v.hour >= 18.4 || v.hour < 2.5
    if (dusk) this.drawLanterns(ctx, v)
    if (v.darkness > 0.75) this.drawShootingStars(ctx, v)
  }

  /* ------------------------------ boats ------------------------------ */

  private drawBoats(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const t = v.time / 1000
    const u = v.u
    for (const lane of this.lanes) {
      if (lane.y < v.camY - 60 || lane.y > v.camY + v.h + 60) continue
      if (lane.x1 < v.camX - 60 || lane.x0 > v.camX + v.w + 60) continue
      const span = lane.x1 - lane.x0
      if (span <= 0) continue
      for (let b = 0; b < lane.boats; b++) {
        const d = ((t * lane.speed * (1 + b * 0.13) + lane.phase * 37 + (b * span * 2) / lane.boats) % (span * 2) + span * 2) % (span * 2)
        const forward = d < span
        const x = lane.x0 + (forward ? d : span * 2 - d)
        const sx = Math.round(x - v.camX)
        const sy = Math.round(lane.y - v.camY + Math.sin(t * 1.6 + lane.phase) * u * 0.6)
        if (sx < -40 || sx > v.w + 40) continue
        const dir = forward ? 1 : -1
        if (lane.ship && b === 0 && this.drawShip(ctx, sx, sy, dir, t, u)) continue
        // wake
        ctx.fillStyle = 'rgba(255,255,255,0.45)'
        for (let i = 1; i <= 3; i++) {
          const wx = sx - dir * (7 + i * 4) * u
          const off = (Math.floor(t * 4 + i) % 2) * u
          ctx.fillRect(wx, sy + u + off, 2 * u, u)
          ctx.fillRect(wx, sy + 3 * u - off, 2 * u, u)
        }
        // hull
        ctx.fillStyle = '#5a3418'
        ctx.fillRect(sx - 6 * u, sy, 12 * u, 2 * u)
        ctx.fillRect(sx - 5 * u, sy + 2 * u, 10 * u, u)
        ctx.fillStyle = '#8a5428'
        ctx.fillRect(sx - 6 * u, sy, 12 * u, u)
        // mast and sail
        ctx.fillStyle = '#3a2210'
        ctx.fillRect(sx, sy - 10 * u, u, 10 * u)
        ctx.fillStyle = lane.sail
        for (let r = 0; r < 8; r++) {
          const w = Math.max(1, Math.round((r + 1) * 0.7))
          ctx.fillRect(dir > 0 ? sx + u : sx - w * u, sy - 9 * u + r * u, w * u, u)
        }
        ctx.fillStyle = 'rgba(0,0,0,0.12)'
        ctx.fillRect(dir > 0 ? sx + u : sx - 2 * u, sy - 2 * u, 2 * u, u)
        ctx.fillStyle = '#d83a2a'
        ctx.fillRect(sx + (dir > 0 ? -2 : 1) * u, sy - 11 * u, 2 * u, u)
      }
    }
  }

  /** A galleon under sail with a long white wake. False if there is no art for it. */
  private drawShip(ctx: CanvasRenderingContext2D, sx: number, sy: number, dir: number, t: number, u: number): boolean {
    const canvas = this.shipSprite(Math.floor(t / 1.4) % 2, dir > 0)
    if (!canvas) return false
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    for (let i = 1; i <= 6; i++) {
      const wx = sx - dir * (canvas.width * 0.42 + i * 6 * u)
      const off = (Math.floor(t * 3 + i) % 2) * u
      ctx.fillRect(wx, sy + 2 * u + off, 3 * u, u)
      ctx.fillRect(wx, sy + 6 * u - off, 3 * u, u)
    }
    ctx.drawImage(canvas, Math.round(sx - canvas.width / 2), Math.round(sy - canvas.height + 8 * u))
    return true
  }

  /* --------------------------- leaping fish --------------------------- */

  private drawFishJumps(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const SLOT = 1700
    const LIFE = 900
    const u = v.u
    const slot = Math.floor(v.time / SLOT)
    for (let k = slot - 1; k <= slot; k++) {
      const age = v.time - k * SLOT
      if (age < 0 || age > LIFE + 500) continue
      // Find open water in view for this slot.
      let spot: Spot | null = null
      for (let i = 0; i < 14 && !spot; i++) {
        const tx = Math.floor((v.camX + hash(k, i, 11) * v.w) / this.tile)
        const ty = Math.floor((v.camY + hash(k, i, 12) * v.h) / this.tile)
        const row = this.ground[ty]
        if (row?.charAt(tx) === '~' && row.charAt(tx + 1) === '~' && this.ground[ty - 1]?.charAt(tx) === '~') spot = { x: tx * this.tile, y: ty * this.tile }
      }
      if (!spot) continue
      const sx = spot.x - v.camX + this.tile * 0.5
      const sy = spot.y - v.camY + this.tile * 0.6
      const p = Math.min(1, age / LIFE)
      // ripple rings at launch and landing
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - Math.min(1, age / 1300))})`
      ctx.lineWidth = u * 0.6
      ctx.beginPath()
      ctx.ellipse(sx, sy, 3 * u + age / 120, 1.2 * u + age / 300, 0, 0, Math.PI * 2)
      ctx.stroke()
      if (p < 1) {
        const fx = sx + p * 9 * u
        const fy = sy - Math.sin(p * Math.PI) * 9 * u
        ctx.fillStyle = hash(k, 0, 13) < 0.5 ? '#f08a3a' : '#c8d8e8'
        ctx.fillRect(fx - u, fy - u * 0.5, 3 * u, u * 1.4)
        ctx.fillRect(fx - 2 * u, fy - u * (p < 0.5 ? 1 : 0), u, u)
      } else if (age < LIFE + 400) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)'
        const s = (age - LIFE) / 400
        ctx.fillRect(sx + 9 * u - u, sy - 3 * u * (1 - s), u, u)
        ctx.fillRect(sx + 9 * u + u, sy - 2 * u * (1 - s), u, u)
      }
    }
  }

  /* ----------------------------- balloons ----------------------------- */

  private drawBalloons(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const home = this.balloonHome
    if (!home) return
    const PERIOD = 1400
    const t = v.time / 1000
    for (let i = 0; i < 3; i++) {
      const age = (t + i * (PERIOD / 3)) % PERIOD
      // Lift off slowly, then drift south-west on the high wind.
      const lift = Math.min(1, age / 40)
      const alt = 30 + lift * 150
      const x = home.x + i * 90 - age * (7 + i * 1.5)
      const y = home.y + age * (4.5 - i * 0.8) + Math.sin(age * 0.05 + i) * 30
      const sx = Math.round(x - v.camX)
      const sy = Math.round(y - v.camY)
      if (sx < -200 || sx > v.w + 200 || sy - alt < -260 || sy > v.h + 200) continue
      const canvas = this.balloonSprite(Math.floor(t / 1.3 + i) % 2)
      // shadow on the ground
      ctx.fillStyle = `rgba(20,30,20,${0.16 * (1 - v.darkness * 0.7)})`
      ctx.beginPath()
      ctx.ellipse(sx, sy, 20 * (1 - lift * 0.3), 8 * (1 - lift * 0.3), 0, 0, Math.PI * 2)
      ctx.fill()
      if (canvas) ctx.drawImage(canvas, Math.round(sx - canvas.width / 2), Math.round(sy - alt - canvas.height))
    }
  }

  /* ------------------------------ birds ------------------------------ */

  private drawBirds(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const SLOT = 38000
    const LIFE = 16000
    const slot = Math.floor(v.time / SLOT)
    const age = v.time - slot * SLOT
    if (age > LIFE || hash(slot, 1, 21) < 0.35) return
    const p = age / LIFE
    const ltr = hash(slot, 2, 22) < 0.5
    const baseY = v.h * (0.12 + hash(slot, 3, 23) * 0.3)
    const lead = ltr ? -60 + p * (v.w + 120) : v.w + 60 - p * (v.w + 120)
    const n = 5 + Math.floor(hash(slot, 4, 24) * 4)
    const u = v.u
    ctx.fillStyle = `rgba(36,40,56,${0.75 * (1 - v.darkness)})`
    for (let i = 0; i < n; i++) {
      const rank = Math.ceil(i / 2)
      const side = i % 2 === 0 ? 1 : -1
      const bx = lead - (ltr ? 1 : -1) * rank * 7 * u
      const by = baseY + side * rank * 4 * u + Math.sin(v.time / 400 + i) * u
      const flap = Math.sin(v.time / 120 + i * 0.9) > 0
      const wy = flap ? -u : u
      ctx.fillRect(bx - u * 0.5, by, u, u)
      ctx.fillRect(bx - 2.5 * u, by + wy, 2 * u, u)
      ctx.fillRect(bx + 0.5 * u, by + wy, 2 * u, u)
    }
  }

  /* ----------------------------- lanterns ----------------------------- */

  private haloCanvas(): HTMLCanvasElement | null {
    if (this.halo) return this.halo
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = c.height = 48
    const g = c.getContext('2d')
    if (!g) return null
    const grad = g.createRadialGradient(24, 24, 1, 24, 24, 24)
    grad.addColorStop(0, 'rgba(255,200,110,0.85)')
    grad.addColorStop(0.35, 'rgba(255,160,70,0.35)')
    grad.addColorStop(1, 'rgba(255,140,60,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 48, 48)
    this.halo = c
    return c
  }

  private drawLanterns(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const PERIOD = 1300
    const LIFE = 18000
    const u = v.u
    // Strongest in the evening, thinning out after midnight.
    const h = v.hour < 12 ? v.hour + 24 : v.hour
    const strength = h < 19.5 ? (h - 18.4) / 1.1 : h > 25 ? Math.max(0, (26.5 - h) / 1.5) : 1
    if (strength <= 0) return
    const halo = this.haloCanvas()
    for (let s = 0; s < this.lanterns.length; s++) {
      const spot = this.lanterns[s]!
      if (spot.x < v.camX - 500 || spot.x > v.camX + v.w + 500 || spot.y < v.camY - 200 || spot.y > v.camY + v.h + 700) continue
      const first = Math.floor((v.time - LIFE) / PERIOD)
      const last = Math.floor(v.time / PERIOD)
      for (let i = first; i <= last; i++) {
        if (hash(i, s, 31) > strength) continue
        const age = (v.time - i * PERIOD) / 1000
        const x = spot.x + (hash(i, s, 32) - 0.5) * this.tile * 9 + Math.sin(age * 0.45 + i) * 12 + age * 3
        const y = spot.y + (hash(i, s, 33) - 0.5) * this.tile * 5 - age * 16
        const sx = Math.round(x - v.camX)
        const sy = Math.round(y - v.camY)
        if (sx < -30 || sx > v.w + 30 || sy < -30 || sy > v.h + 30) continue
        const a = Math.min(1, age / 1.2) * Math.min(1, (LIFE / 1000 - age) / 5)
        const flicker = 0.85 + Math.sin(v.time / 90 + i * 3) * 0.15
        ctx.globalAlpha = a * flicker
        if (halo) ctx.drawImage(halo, sx - 24, sy - 24)
        ctx.globalAlpha = a
        ctx.fillStyle = '#ffcf6a'
        ctx.fillRect(sx - 1.5 * u, sy - 2 * u, 3 * u, 4 * u)
        ctx.fillStyle = '#e8762a'
        ctx.fillRect(sx - 1.5 * u, sy - 2 * u, 3 * u, u)
        ctx.fillRect(sx - 1.5 * u, sy + 1 * u, 3 * u, u)
        ctx.fillStyle = '#fff4c8'
        ctx.fillRect(sx - 0.5 * u, sy - u, u, 2 * u)
      }
    }
    ctx.globalAlpha = 1
  }

  /* -------------------------- shooting stars -------------------------- */

  private drawShootingStars(ctx: CanvasRenderingContext2D, v: AmbientView): void {
    const SLOT = 6500
    const LIFE = 900
    const slot = Math.floor(v.time / SLOT)
    const age = v.time - slot * SLOT
    if (age > LIFE || hash(slot, 7, 41) < 0.45) return
    const p = age / LIFE
    const x0 = v.w * (0.15 + hash(slot, 8, 42) * 0.7)
    const y0 = v.h * (0.04 + hash(slot, 9, 43) * 0.25)
    const dx = (hash(slot, 10, 44) < 0.5 ? -1 : 1) * 280
    const dy = 120
    const hx = x0 + dx * p
    const hy = y0 + dy * p
    const grad = ctx.createLinearGradient(hx - dx * 0.35, hy - dy * 0.35, hx, hy)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(1, `rgba(255,250,230,${0.9 * (1 - p * 0.6)})`)
    ctx.strokeStyle = grad
    ctx.lineWidth = v.u
    ctx.beginPath()
    ctx.moveTo(hx - dx * 0.35, hy - dy * 0.35)
    ctx.lineTo(hx, hy)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(hx - v.u, hy - v.u, v.u * 2, v.u * 2)
  }
}
