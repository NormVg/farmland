/**
 * Region sky and weather moments, layered over the lit scene:
 *
 *  - aurora curtains rippling across the top of the view on northern nights
 *  - fog banks drifting through the marshes, mires and misty isles
 *  - a warm haze and a heat shimmer over the deserts at midday
 *  - bioluminescent specks pulsing on open sea on tropical nights
 *  - the odd shooting star on any clear night
 *
 * Every effect fades in and out over a couple of seconds as you cross region
 * borders. All drawing goes through a handful of cached canvases and
 * gradients: nothing walks the screen pixel by pixel.
 */

/** Regions each effect belongs to, by id (ids that do not exist yet are harmless). */
const AURORA_REGIONS: ReadonlySet<string> = new Set([
  'frostfjord', 'aurora-tundra', 'frozen-crags', 'old-peaks', 'starfall-highlands', 'cloudwool-downs'
])
const FOG_REGIONS: ReadonlySet<string> = new Set([
  'fogbound-isles', 'mistwillow-marsh', 'haunted-deep', 'mangrove-bayou'
])
const HAZE_REGIONS: ReadonlySet<string> = new Set([
  'sunscorch-savanna', 'redrock-canyons', 'golden-dunes', 'temple-of-dawn'
])
const GLOW_REGIONS: ReadonlySet<string> = new Set([
  'coral-atolls', 'turquoise-lagoon', 'coral-coast', 'whalesong-sea'
])

/** How fast an effect eases toward its target, per second (about 2.5s to settle). */
const BLEND_RATE = 1.6

export interface SkyFxView {
  now: number
  camX: number
  camY: number
  /** View size in CSS pixels (the renderer's view). */
  w: number
  h: number
  tileSize: number
  hour: number
  /** 0 at noon, 1 at deep night. */
  darkness: number
  rain: number
  regionId: string | null
  reducedMotion: boolean
  /** Ground character at a tile ('~' is open water). */
  groundAt: (tx: number, ty: number) => string
}

interface ShootingStar {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Small deterministic hash for tile speckles. */
function tileHash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

export class SkyFx {
  private aurora = 0
  private fog = 0
  private haze = 0
  private glow = 0
  private lastNow = 0
  private stars: ShootingStar[] = []
  private nextStarAt = 0
  private curtain: HTMLCanvasElement | null = null
  private fogTex: HTMLCanvasElement | null = null
  private speck: HTMLCanvasElement | null = null

  /** Draw the region's sky moments over the already-lit frame (identity transform). */
  draw(ctx: CanvasRenderingContext2D, v: SkyFxView): void {
    const dt = this.lastNow ? Math.min(0.25, Math.max(0, (v.now - this.lastNow) / 1000)) : 0
    this.lastNow = v.now
    const id = v.regionId ?? ''
    // Instant on the first frame, then ease as regions change.
    const k = dt === 0 ? 1 : 1 - Math.exp(-BLEND_RATE * dt)
    this.aurora += ((AURORA_REGIONS.has(id) ? 1 : 0) - this.aurora) * k
    this.fog += ((FOG_REGIONS.has(id) ? 1 : 0) - this.fog) * k
    this.haze += ((HAZE_REGIONS.has(id) ? 1 : 0) - this.haze) * k
    this.glow += ((GLOW_REGIONS.has(id) ? 1 : 0) - this.glow) * k

    const clear = 1 - smooth(0.05, 0.5, v.rain)
    const night = smooth(0.55, 0.95, v.darkness)
    const t = v.reducedMotion ? 0 : v.now

    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const fogAmount = this.fog * this.fogStrength(v.hour)
    if (fogAmount > 0.01) this.drawFog(ctx, v, fogAmount, t)
    const hazeAmount = this.haze * smooth(9, 11.5, v.hour) * (1 - smooth(15, 17.5, v.hour)) * clear
    if (hazeAmount > 0.01) this.drawHaze(ctx, v, hazeAmount, t)
    const glowAmount = this.glow * smooth(0.45, 0.9, v.darkness)
    if (glowAmount > 0.01) this.drawSeaGlow(ctx, v, glowAmount, t)
    const auroraAmount = this.aurora * night * clear
    if (auroraAmount > 0.01) this.drawAurora(ctx, v, auroraAmount, t)
    if (!v.reducedMotion) this.updateStars(ctx, v, night * clear)
    ctx.restore()
  }

  /* ------------------------------ aurora ------------------------------ */

  /** One vertical ribbon: bright green at the hem, violet fading up into the night. */
  private curtainStrip(): HTMLCanvasElement | null {
    if (this.curtain) return this.curtain
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 128
    const g = c.getContext('2d')
    if (!g) return null
    const grad = g.createLinearGradient(0, 0, 0, 128)
    grad.addColorStop(0, 'rgba(150, 90, 220, 0)')
    grad.addColorStop(0.35, 'rgba(150, 100, 230, 0.35)')
    grad.addColorStop(0.72, 'rgba(80, 245, 140, 0.75)')
    grad.addColorStop(0.9, 'rgba(160, 255, 180, 0.95)')
    grad.addColorStop(1, 'rgba(120, 255, 190, 0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 4, 128)
    this.curtain = c
    return c
  }

  private drawAurora(ctx: CanvasRenderingContext2D, v: SkyFxView, amount: number, t: number): void {
    const strip = this.curtainStrip()
    if (!strip) return
    const cols = 150
    // Each ray overlaps its neighbour, so steps between rays melt together.
    const colW = (v.w / cols) * 2.2
    // The sky drifts very slowly against the camera: far away, not painted on.
    const drift = v.camX * 0.04
    ctx.globalCompositeOperation = 'lighter'
    for (let layer = 0; layer < 2; layer++) {
      const speed = layer === 0 ? 0.00011 : 0.00016
      const base = v.h * (layer === 0 ? 0.3 : 0.22)
      for (let i = 0; i < cols; i++) {
        const x = i * (v.w / cols)
        const u = (x + drift * (layer + 1)) / v.w
        // Folds: two sines beating against each other make the curtain ripple.
        const fold = Math.sin(u * 9.0 + t * speed * 6 + layer * 2.1) * 0.5 + Math.sin(u * 23.0 - t * speed * 9 + layer) * 0.5
        const band = Math.sin(u * 3.1 + t * speed * 2 + layer * 1.7)
        const a = (0.25 + 0.75 * Math.max(0, band * 0.6 + fold * 0.4)) * amount * (layer === 0 ? 0.36 : 0.24)
        if (a < 0.01) continue
        const height = v.h * (0.24 + 0.14 * (fold * 0.5 + 0.5))
        const y = base + Math.sin(u * 6.3 + t * speed * 4) * v.h * 0.035 - height * 0.6
        ctx.globalAlpha = a
        ctx.drawImage(strip, x, y, colW, height)
      }
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  /* ------------------------------ fog ------------------------------ */

  /** Fog is thickest at dawn, lingers through the night and thins by day. */
  private fogStrength(hour: number): number {
    const dawn = smooth(3.5, 5.5, hour) * (1 - smooth(8, 10.5, hour))
    const night = hour >= 20 || hour < 4 ? 0.75 : smooth(17, 20, hour) * 0.75
    return Math.max(0.32, dawn, night)
  }

  /** A wrap-around texture of soft fog puffs, built once. */
  private fogTexture(): HTMLCanvasElement | null {
    if (this.fogTex) return this.fogTex
    if (typeof document === 'undefined') return null
    const W = 512
    const H = 256
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d')
    if (!g) return null
    let seed = 0x5eed
    const rnd = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 42; i++) {
      const x = rnd() * W
      const y = rnd() * H
      const r = 30 + rnd() * 70
      const a = 0.12 + rnd() * 0.2
      // Draw each puff at its wrapped copies too, so the texture tiles seamlessly.
      for (const ox of [-W, 0, W]) {
        for (const oy of [-H, 0, H]) {
          const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
          grad.addColorStop(0, `rgba(255, 255, 255, ${a})`)
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
          g.fillStyle = grad
          g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2)
        }
      }
    }
    this.fogTex = c
    return c
  }

  private drawFog(ctx: CanvasRenderingContext2D, v: SkyFxView, amount: number, t: number): void {
    const tex = this.fogTexture()
    if (!tex) return
    const scale = 2
    const tw = tex.width * scale
    const th = tex.height * scale
    // Night fog takes on the blue of the dark; day fog stays milky.
    const tint = v.darkness
    for (let layer = 0; layer < 2; layer++) {
      // Each layer is anchored to the world, drifting with the wind.
      const speed = layer === 0 ? 0.006 : 0.011
      const ox = -(((v.camX * (layer === 0 ? 1 : 0.85) + t * speed) % tw) + tw) % tw
      const oy = -(((v.camY * (layer === 0 ? 1 : 0.85) + layer * 97) % th) + th) % th
      ctx.globalAlpha = Math.min(0.85, amount * (layer === 0 ? 0.55 : 0.4))
      for (let y = oy; y < v.h; y += th) {
        for (let x = Math.floor(ox); x < v.w; x += tw) ctx.drawImage(tex, x, Math.floor(y), tw, th)
      }
    }
    if (tint > 0.05) {
      // Cool the fog at night with a faint blue veil.
      ctx.globalAlpha = amount * tint * 0.12
      ctx.fillStyle = '#6a7ab8'
      ctx.fillRect(0, 0, v.w, v.h)
    }
    ctx.globalAlpha = 1
  }

  /* ------------------------------ heat haze ------------------------------ */

  private drawHaze(ctx: CanvasRenderingContext2D, v: SkyFxView, amount: number, t: number): void {
    // A warm wash, heavier toward the bottom where the ground bakes.
    const grad = ctx.createLinearGradient(0, 0, 0, v.h)
    grad.addColorStop(0, `rgba(255, 214, 150, ${(0.05 * amount).toFixed(3)})`)
    grad.addColorStop(1, `rgba(255, 170, 90, ${(0.13 * amount).toFixed(3)})`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, v.w, v.h)
    if (t === 0) return
    // Heat shimmer: thin horizontal slices of the frame nudged sideways on a
    // slow wave. The canvas is redrawn onto itself in device pixels.
    const canvas = ctx.canvas
    const sy = canvas.height / v.h
    const slice = 3
    const amp = 1.3 * amount
    ctx.globalAlpha = 0.55
    for (let y = Math.floor(v.h * 0.25); y < v.h; y += slice) {
      const shift = Math.sin(y * 0.09 + t * 0.0042) * amp * (0.4 + 0.6 * (y / v.h))
      if (Math.abs(shift) < 0.35) continue
      ctx.drawImage(canvas, 0, y * sy, canvas.width, slice * sy, shift, y, v.w, slice)
    }
    ctx.globalAlpha = 1
    // A few rising shimmer lines catch the light.
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 5; i++) {
      const phase = ((t * 0.00006 + i * 0.21) % 1)
      const y = v.h * (1 - phase)
      const a = Math.sin(phase * Math.PI) * 0.05 * amount
      ctx.fillStyle = `rgba(255, 236, 200, ${a.toFixed(3)})`
      ctx.fillRect(0, Math.round(y), v.w, 2)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /* ------------------------------ sea glow ------------------------------ */

  /** A soft cyan dot with a bright core, built once. */
  private speckSprite(): HTMLCanvasElement | null {
    if (this.speck) return this.speck
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 16
    const g = c.getContext('2d')
    if (!g) return null
    const grad = g.createRadialGradient(8, 8, 0, 8, 8, 8)
    grad.addColorStop(0, 'rgba(210, 255, 250, 1)')
    grad.addColorStop(0.25, 'rgba(90, 240, 230, 0.75)')
    grad.addColorStop(1, 'rgba(40, 160, 220, 0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 16, 16)
    this.speck = c
    return c
  }

  private drawSeaGlow(ctx: CanvasRenderingContext2D, v: SkyFxView, amount: number, t: number): void {
    const dot = this.speckSprite()
    if (!dot) return
    const ts = v.tileSize
    const tx0 = Math.floor(v.camX / ts) - 1
    const ty0 = Math.floor(v.camY / ts) - 1
    const tx1 = Math.ceil((v.camX + v.w) / ts) + 1
    const ty1 = Math.ceil((v.camY + v.h) / ts) + 1
    ctx.globalCompositeOperation = 'lighter'
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const h = tileHash(tx, ty)
        // About one tile in four carries a few specks.
        if ((h & 3) !== 0) continue
        if (v.groundAt(tx, ty) !== '~') continue
        const count = 1 + ((h >>> 3) % 3)
        for (let i = 0; i < count; i++) {
          const hh = tileHash(h + i * 7919, i)
          const period = 2200 + (hh % 2600)
          const pulse = Math.sin((t / period + (hh % 1000) / 1000) * Math.PI * 2)
          if (pulse < 0.1) continue
          const size = ts * (0.18 + ((hh >>> 10) % 10) / 40) * (0.7 + pulse * 0.4)
          const x = tx * ts - v.camX + ((hh >>> 4) % ts)
          const y = ty * ts - v.camY + ((hh >>> 14) % ts)
          ctx.globalAlpha = pulse * amount * 0.7
          ctx.drawImage(dot, x - size / 2, y - size / 2, size, size)
        }
      }
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  /* ------------------------------ shooting stars ------------------------------ */

  private updateStars(ctx: CanvasRenderingContext2D, v: SkyFxView, clearNight: number): void {
    if (clearNight > 0.6 && v.now >= this.nextStarAt) {
      if (this.nextStarAt !== 0) {
        const dir = Math.random() < 0.5 ? -1 : 1
        const speed = 0.9 + Math.random() * 0.6
        this.stars.push({
          x: v.w * (0.15 + Math.random() * 0.7),
          y: v.h * (0.05 + Math.random() * 0.3),
          vx: dir * speed * 0.8,
          vy: speed * 0.38,
          born: v.now,
          life: 700 + Math.random() * 500
        })
      }
      // Rare: one every half-minute to a minute and a half.
      this.nextStarAt = v.now + 30000 + Math.random() * 60000
    }
    if (this.stars.length === 0) return
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    this.stars = this.stars.filter((s) => v.now - s.born < s.life)
    for (const s of this.stars) {
      const age = v.now - s.born
      const k = age / s.life
      const hx = s.x + s.vx * age
      const hy = s.y + s.vy * age
      const tail = 70
      const grad = ctx.createLinearGradient(hx, hy, hx - s.vx * tail, hy - s.vy * tail)
      const a = Math.sin(k * Math.PI)
      grad.addColorStop(0, `rgba(255, 255, 240, ${(0.95 * a).toFixed(3)})`)
      grad.addColorStop(1, 'rgba(180, 200, 255, 0)')
      ctx.strokeStyle = grad
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(hx - s.vx * tail, hy - s.vy * tail)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /** For checks: the current blend of each effect, 0..1. */
  levels(): { aurora: number; fog: number; haze: number; glow: number } {
    return { aurora: this.aurora, fog: this.fog, haze: this.haze, glow: this.glow }
  }
}
