/**
 * A tiny pixel painter for authoring sprites in code.
 *
 * Paint at art resolution with shapes, shaders, dithering and selective
 * outlines, then `toSprite` turns one or more canvases into a PixelSprite
 * (palette + row strings), upscaled so one art pixel matches the chunky
 * density of the rest of the world (16 art px per tile, 32 screen px).
 */
import type { PixelSprite } from '~/utils/pixel-sprite-types'

export type Hex = string
type Fill = Hex | null | ((x: number, y: number, u: number, v: number) => Hex | null)

/* ------------------------------ colour ------------------------------ */

function parse(hex: Hex): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function toHex(r: number, g: number, b: number): Hex {
  const c = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Linear blend of two colours. */
export function mix(a: Hex, b: Hex, t: number): Hex {
  const [ar, ag, ab] = parse(a)
  const [br, bg, bb] = parse(b)
  return toHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t)
}

/** Scale brightness; values below 1 also cool the shadow slightly. */
export function shade(c: Hex, f: number): Hex {
  const [r, g, b] = parse(c)
  if (f < 1) return toHex(r * f * 0.96, g * f * 0.98, b * f + (1 - f) * 18)
  return toHex(r + (255 - r) * (f - 1), g + (255 - g) * (f - 1), b + (255 - b) * (f - 1) * 0.8)
}

/** Pick from a ramp (dark to light) by t in [0, 1]. */
export function ramp(colors: readonly Hex[], t: number): Hex {
  const i = Math.max(0, Math.min(colors.length - 1, Math.round(t * (colors.length - 1))))
  return colors[i]!
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** Ordered-dither threshold in [0, 1) for a pixel. */
export function bayer(x: number, y: number): number {
  return (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16
}

/** Dithered pick between ramp steps: smooth gradients in few colours. */
export function rampDither(colors: readonly Hex[], t: number, x: number, y: number): Hex {
  const s = Math.max(0, Math.min(0.9999, t)) * (colors.length - 1)
  const i = Math.floor(s)
  return colors[Math.min(colors.length - 1, i + (s - i > bayer(x, y) ? 1 : 0))]!
}

/** Deterministic hash noise in [0, 1). */
export function noise(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth value noise in [0, 1). */
export function smooth(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = noise(ix, iy, seed)
  const b = noise(ix + 1, iy, seed)
  const c = noise(ix, iy + 1, seed)
  const d = noise(ix + 1, iy + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/* ------------------------------ canvas ------------------------------ */

export class Paint {
  readonly w: number
  readonly h: number
  private px: (Hex | null)[]

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.px = new Array<Hex | null>(w * h).fill(null)
  }

  clone(): Paint {
    const p = new Paint(this.w, this.h)
    p.px = this.px.slice()
    return p
  }

  get(x: number, y: number): Hex | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null
    return this.px[(y | 0) * this.w + (x | 0)] ?? null
  }

  set(x: number, y: number, c: Hex | null): void {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    this.px[y * this.w + x] = c
  }

  private fillAt(x: number, y: number, fill: Fill, u: number, v: number): void {
    const c = typeof fill === 'function' ? fill(x, y, u, v) : fill
    if (c !== null) this.set(x, y, c)
  }

  rect(x0: number, y0: number, w: number, h: number, fill: Fill): void {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) this.fillAt(x, y, fill, (x - x0) / Math.max(1, w - 1), (y - y0) / Math.max(1, h - 1))
    }
  }

  /** Filled ellipse; u/v passed to a shader are -1..1 across the shape. */
  ellipse(cx: number, cy: number, rx: number, ry: number, fill: Fill): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx
        const v = (y + 0.5 - cy) / ry
        if (u * u + v * v <= 1) this.fillAt(x, y, fill, u, v)
      }
    }
  }

  /** Filled polygon (even-odd); u/v are 0..1 across its bounding box. */
  poly(points: ReadonlyArray<readonly [number, number]>, fill: Fill): void {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const [x, y] of points) {
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
        const px = x + 0.5
        const py = y + 0.5
        let inside = false
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i]!
          const [xj, yj] = points[j]!
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
        }
        if (inside) this.fillAt(x, y, fill, (x - minX) / Math.max(1, maxX - minX), (y - minY) / Math.max(1, maxY - minY))
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, fill: Fill, width = 1): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t
      if (width <= 1) this.fillAt(Math.round(x), Math.round(y), fill, t, 0)
      else this.ellipse(x, y, width / 2, width / 2, typeof fill === 'function' ? (px, py) => fill(px, py, t, 0) : fill)
    }
  }

  /** Remap every painted pixel. */
  map(fn: (x: number, y: number, c: Hex) => Hex | null): void {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.px[y * this.w + x]
        if (c) this.px[y * this.w + x] = fn(x, y, c)
      }
    }
  }

  solid(x: number, y: number): boolean {
    return this.get(x, y) !== null
  }

  /**
   * Selective outline: every edge pixel of the silhouette takes a darker
   * version of its own colour (or `color`), so outlines read but never box.
   */
  outline(factor = 0.45, color?: Hex): void {
    const edges: number[] = []
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!this.solid(x, y)) continue
        if (!this.solid(x - 1, y) || !this.solid(x + 1, y) || !this.solid(x, y - 1) || !this.solid(x, y + 1)) edges.push(y * this.w + x)
      }
    }
    for (const i of edges) this.px[i] = color ?? shade(this.px[i]!, factor)
  }

  /** Paint `other` on top at an offset (transparent pixels skipped). */
  blit(other: Paint, dx: number, dy: number): void {
    for (let y = 0; y < other.h; y++) {
      for (let x = 0; x < other.w; x++) {
        const c = other.get(x, y)
        if (c) this.set(x + dx, y + dy, c)
      }
    }
  }

  /** Mirror horizontally. */
  flipped(): Paint {
    const p = new Paint(this.w, this.h)
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.set(this.w - 1 - x, y, this.get(x, y))
    return p
  }
}

/* ------------------------------ export ------------------------------ */

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-/:;<=>?@[]^_{|}~`\'"\\'

/**
 * Build a PixelSprite from canvases sharing one palette. `scale` repeats
 * each art pixel (2 = one art pixel per 2x2 screen pixels at 32 px tiles).
 */
export function toSprite(frames: readonly Paint[], frameMs = 400, scale = 2): PixelSprite {
  const palette: Record<string, string> = {}
  const index = new Map<Hex, string>()
  const outFrames: string[][] = []
  for (const frame of frames) {
    const rows: string[] = []
    for (let y = 0; y < frame.h; y++) {
      let row = ''
      for (let x = 0; x < frame.w; x++) {
        const c = frame.get(x, y)
        let ch = '.'
        if (c) {
          let key = index.get(c)
          if (!key) {
            key = CHARS[index.size] ?? CHARS[CHARS.length - 1]!
            index.set(c, key)
            palette[key] = c
          }
          ch = key
        }
        row += ch.repeat(scale)
      }
      for (let k = 0; k < scale; k++) rows.push(row)
    }
    outFrames.push(rows)
  }
  return { palette, frames: outFrames, frameMs }
}

/**
 * Reduce a set of canvases to at most `max` colours by snapping each to the
 * nearest of the most frequent ones, so `toSprite` never runs out of chars.
 */
export function limitColors(frames: readonly Paint[], max = CHARS.length): void {
  const counts = new Map<Hex, number>()
  for (const f of frames) f.map((_x, _y, c) => { counts.set(c, (counts.get(c) ?? 0) + 1); return c })
  if (counts.size <= max) return
  const keep = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([c]) => [c, parse(c)] as const)
  const memo = new Map<Hex, Hex>()
  for (const f of frames) {
    f.map((_x, _y, c) => {
      let out = memo.get(c)
      if (!out) {
        const [r, g, b] = parse(c)
        let best = keep[0]![0]
        let bestD = Infinity
        for (const [k, [kr, kg, kb]] of keep) {
          const d = (kr - r) ** 2 + (kg - g) ** 2 + (kb - b) ** 2
          if (d < bestD) { bestD = d; best = k }
        }
        out = best
        memo.set(c, out)
      }
      return out
    })
  }
}

/** Convenience: limit colours then export. */
export function spriteFrom(frames: readonly Paint[], frameMs = 400, scale = 2): PixelSprite {
  limitColors(frames)
  return toSprite(frames, frameMs, scale)
}
