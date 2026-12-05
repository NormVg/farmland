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

/**
 * While a Paint fills fine pixels, the fine coordinate under the brush, so
 * dithering runs at full screen resolution even though shaders think in
 * logical art pixels. `null` outside a fill.
 */
let brush: { fx: number; fy: number; lx: number; ly: number; k: number } | null = null

/** Ordered-dither threshold in [0, 1) for a pixel. */
export function bayer(x: number, y: number): number {
  if (brush) {
    // Keep any offset the shader added (e.g. y + phase), at fine scale.
    x = brush.fx + Math.round((x - brush.lx) * brush.k)
    y = brush.fy + Math.round((y - brush.ly) * brush.k)
  }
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

/**
 * Supersampling factor: every logical art pixel is painted as RES x RES fine
 * pixels, so shapes get smooth edges, dithering and outlines run at the
 * game's native resolution (32 px per tile), and only deliberate `set`
 * details stay chunky.
 */
export const RES = 2

export class Paint {
  /** Logical size in art pixels (16 per tile). */
  readonly w: number
  readonly h: number
  /** Fine size in screen pixels. */
  readonly fw: number
  readonly fh: number
  /** Fine pixels per logical pixel: RES by default, 1 for native-resolution art. */
  readonly res: number
  private px: (Hex | null)[]

  /**
   * `res` 1 paints directly at native resolution (one logical pixel = one
   * screen pixel, 32 per tile); export such canvases with `spriteFrom(f, ms, 1)`.
   */
  constructor(w: number, h: number, res = RES) {
    this.w = w
    this.h = h
    this.res = res
    this.fw = w * res
    this.fh = h * res
    this.px = new Array<Hex | null>(this.fw * this.fh).fill(null)
  }

  clone(): Paint {
    const p = new Paint(this.w, this.h, this.res)
    p.px = this.px.slice()
    return p
  }

  /** The colour at a logical pixel (sampled at its centre). */
  get(x: number, y: number): Hex | null {
    const fx = Math.floor(x) * this.res + (this.res >> 1)
    const fy = Math.floor(y) * this.res + (this.res >> 1)
    return this.getFine(fx, fy)
  }

  getFine(fx: number, fy: number): Hex | null {
    if (fx < 0 || fy < 0 || fx >= this.fw || fy >= this.fh) return null
    return this.px[(fy | 0) * this.fw + (fx | 0)] ?? null
  }

  setFine(fx: number, fy: number, c: Hex | null): void {
    fx = Math.round(fx)
    fy = Math.round(fy)
    if (fx < 0 || fy < 0 || fx >= this.fw || fy >= this.fh) return
    this.px[fy * this.fw + fx] = c
  }

  /** Paint one whole logical pixel (a RES x RES block). */
  set(x: number, y: number, c: Hex | null): void {
    const lx = Math.round(x)
    const ly = Math.round(y)
    for (let dy = 0; dy < this.res; dy++) for (let dx = 0; dx < this.res; dx++) this.setFine(lx * this.res + dx, ly * this.res + dy, c)
  }

  /** Run a fill at one fine pixel, exposing logical coords to the shader. */
  private fillFine(fx: number, fy: number, fill: Fill, u: number, v: number): void {
    if (typeof fill !== 'function') {
      if (fill !== null) this.setFine(fx, fy, fill)
      return
    }
    const lx = Math.floor(fx / this.res)
    const ly = Math.floor(fy / this.res)
    brush = { fx, fy, lx, ly, k: this.res }
    const c = fill(lx, ly, u, v)
    brush = null
    if (c !== null) this.setFine(fx, fy, c)
  }

  rect(x0: number, y0: number, w: number, h: number, fill: Fill): void {
    const fx0 = Math.round(x0 * this.res)
    const fy0 = Math.round(y0 * this.res)
    const fw = Math.round(w * this.res)
    const fh = Math.round(h * this.res)
    for (let fy = fy0; fy < fy0 + fh; fy++) {
      for (let fx = fx0; fx < fx0 + fw; fx++) {
        this.fillFine(fx, fy, fill, (fx - fx0) / Math.max(1, fw - 1), (fy - fy0) / Math.max(1, fh - 1))
      }
    }
  }

  /** Filled ellipse; u/v passed to a shader are -1..1 across the shape. */
  ellipse(cx: number, cy: number, rx: number, ry: number, fill: Fill): void {
    // Logical centres sit at +0.5, matching the old one-pixel-per-art-pixel grid.
    for (let fy = Math.floor((cy - ry) * this.res) - 1; fy <= Math.ceil((cy + ry) * this.res) + 1; fy++) {
      for (let fx = Math.floor((cx - rx) * this.res) - 1; fx <= Math.ceil((cx + rx) * this.res) + 1; fx++) {
        const u = ((fx + 0.5) / this.res - cx) / rx
        const v = ((fy + 0.5) / this.res - cy) / ry
        if (u * u + v * v <= 1) this.fillFine(fx, fy, fill, u, v)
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
    for (let fy = Math.floor(minY * this.res); fy <= Math.ceil(maxY * this.res); fy++) {
      for (let fx = Math.floor(minX * this.res); fx <= Math.ceil(maxX * this.res); fx++) {
        const px = (fx + 0.5) / this.res
        const py = (fy + 0.5) / this.res
        let inside = false
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i]!
          const [xj, yj] = points[j]!
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
        }
        if (inside) this.fillFine(fx, fy, fill, (px - minX) / Math.max(1, maxX - minX), (py - minY) / Math.max(1, maxY - minY))
      }
    }
  }

  /** A line; width is in logical pixels (1 = one art pixel thick). */
  line(x0: number, y0: number, x1: number, y1: number, fill: Fill, width = 1): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 * this.res))
    const r = Math.max(0.5, width / 2)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t
      if (width <= 1) {
        // A crisp one-art-pixel stroke drawn as a fine square brush.
        const fx = Math.round(x * this.res)
        const fy = Math.round(y * this.res)
        for (let dy = 0; dy < this.res; dy++) for (let dx = 0; dx < this.res; dx++) this.fillFine(fx + dx, fy + dy, typeof fill === 'function' ? (px, py) => fill(px, py, t, 0) : fill, t, 0)
      } else {
        this.ellipse(x + 0.5, y + 0.5, r, r, typeof fill === 'function' ? (px, py) => fill(px, py, t, 0) : fill)
      }
    }
  }

  /** Remap every painted pixel (the callback sees logical coordinates). */
  map(fn: (x: number, y: number, c: Hex) => Hex | null): void {
    for (let fy = 0; fy < this.fh; fy++) {
      for (let fx = 0; fx < this.fw; fx++) {
        const c = this.px[fy * this.fw + fx]
        if (!c) continue
        const lx = Math.floor(fx / this.res)
        const ly = Math.floor(fy / this.res)
        brush = { fx, fy, lx, ly, k: this.res }
        this.px[fy * this.fw + fx] = fn(lx, ly, c)
        brush = null
      }
    }
  }

  solid(x: number, y: number): boolean {
    return this.get(x, y) !== null
  }

  /**
   * Selective outline: every edge pixel of the silhouette takes a darker
   * version of its own colour (or `color`), so outlines read but never box.
   * Runs at fine resolution: a crisp one-screen-pixel edge.
   */
  outline(factor = 0.45, color?: Hex): void {
    const edges: number[] = []
    const at = (fx: number, fy: number): boolean => fx >= 0 && fy >= 0 && fx < this.fw && fy < this.fh && this.px[fy * this.fw + fx] !== null
    for (let fy = 0; fy < this.fh; fy++) {
      for (let fx = 0; fx < this.fw; fx++) {
        if (!at(fx, fy)) continue
        if (!at(fx - 1, fy) || !at(fx + 1, fy) || !at(fx, fy - 1) || !at(fx, fy + 1)) edges.push(fy * this.fw + fx)
      }
    }
    for (const i of edges) this.px[i] = color ?? shade(this.px[i]!, factor)
  }

  /** Paint `other` on top at a logical offset (transparent pixels skipped). */
  blit(other: Paint, dx: number, dy: number): void {
    const ox = Math.round(dx * this.res)
    const oy = Math.round(dy * this.res)
    for (let fy = 0; fy < other.fh; fy++) {
      for (let fx = 0; fx < other.fw; fx++) {
        const c = other.getFine(fx, fy)
        if (c) this.setFine(fx + ox, fy + oy, c)
      }
    }
  }

  /** Mirror horizontally. */
  flipped(): Paint {
    const p = new Paint(this.w, this.h, this.res)
    for (let fy = 0; fy < this.fh; fy++) for (let fx = 0; fx < this.fw; fx++) p.setFine(this.fw - 1 - fx, fy, this.getFine(fx, fy))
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
  // `scale` is screen pixels per logical art pixel; the canvas already holds
  // RES fine pixels per art pixel, so each fine pixel repeats scale / RES.
  for (const frame of frames) {
    const repeat = Math.max(1, Math.round(scale / frame.res))
    const rows: string[] = []
    for (let y = 0; y < frame.fh; y++) {
      let row = ''
      for (let x = 0; x < frame.fw; x++) {
        const c = frame.getFine(x, y)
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
        row += ch.repeat(repeat)
      }
      for (let k = 0; k < repeat; k++) rows.push(row)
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
