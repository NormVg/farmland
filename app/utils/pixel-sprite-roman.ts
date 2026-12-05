/**
 * Roman art: the sun-worshippers' ruined Temple of Dawn in the sandy hills,
 * and Aurelia, a living ancient-Rome-style city quarter (original designs).
 * Painted in code with pixel-paint, lit from the top left, 16 art px per tile.
 */
import { Paint, mix, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import { paintPerson, type PersonSpec } from '~/utils/pixel-sprite-people'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]
type Shader = (x: number, y: number, u: number, v: number) => Hex | null

/* ------------------------------ palettes ------------------------------ */

/** warm travertine, dark to light */
const TRAV: Ramp = ['#6a553c', '#8c7455', '#b09870', '#d0ba90', '#e8d8b0', '#f7ecd0']
/** marble with cool shadows */
const MARBLE: Ramp = ['#646f84', '#8a96aa', '#b4bdca', '#d6dce4', '#eef1f4', '#ffffff']
/** weathered, sandy stone for the ruins */
const RUIN: Ramp = ['#5e4d3a', '#7e6a4e', '#a08a64', '#c2aa80', '#dcc698', '#eddcb2']
const TERRA: Ramp = ['#53200f', '#82361c', '#b0502a', '#cf703e', '#e8925a']
const CLAY: Ramp = ['#4e2412', '#7a3c20', '#a65a32', '#c97c4a', '#e2a068']
const BRONZE: Ramp = ['#43290e', '#74501c', '#a67a2c', '#d2a444', '#f2cf72']
const GOLD: Ramp = ['#7a5410', '#b88418', '#e2b232', '#f8d85c', '#fff4a8']
const RED: Ramp = ['#4a0e16', '#7e1620', '#b02a2c', '#d84c3c']
const PURPLE: Ramp = ['#2e1048', '#52207c', '#7a3aa8', '#a266d0']
const IVY: Ramp = ['#1c3a1c', '#2c5a2a', '#44803a', '#68a84c', '#92c86a']
const SAND: Ramp = ['#a98e5c', '#c8ac76', '#e0c88e', '#f0e0a8']
const WOOD: Ramp = ['#2e1c10', '#52331b', '#7a5128', '#a37a43']
const WATER: Ramp = ['#2a6c98', '#3c92bc', '#68bcd8', '#a4e0ee', '#e4f8fc']
const STEAM: Ramp = ['#c8d2dc', '#e4eaf0', '#ffffff']
const FLAME: Ramp = ['#c4301c', '#ec6a22', '#fbb22e', '#ffe678']

/* ------------------------------ helpers ------------------------------ */

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/** Rectangle shader lit from the top left (u,v 0..1). */
function lit(r: Ramp, base = 0.8, sx = 0.5, sy = 0.25): Shader {
  return (x, y, u, v) => rampDither(r, clamp01(base - u * sx - v * sy), x, y)
}

/** Ellipse shader lit from the top left (u,v -1..1). */
function litE(r: Ramp, base = 0.62, k = 0.3): Shader {
  return (x, y, u, v) => rampDither(r, clamp01(base - u * k - v * k), x, y)
}

/** Masonry: courses of blocks with seams, tinted over what is painted. */
function bricks(p: Paint, x0: number, y0: number, w: number, h: number, ramp: Ramp, seed: number, bw = 6, bh = 3, base = 0.78): void {
  p.rect(x0, y0, w, h, (x, y, u, v) => {
    const row = Math.floor((y - y0) / bh)
    const off = row % 2 ? bw / 2 : 0
    const cx = Math.floor((x - x0 + off) / bw)
    let t = base - u * 0.4 - v * 0.2 + (noise(cx, row, seed) - 0.5) * 0.22
    if ((y - y0) % bh === bh - 1) t -= 0.2
    else if ((x - x0 + off) % bw === bw - 1) t -= 0.15
    return rampDither(ramp, clamp01(t), x, y)
  })
}

/** Greenery creeping over painted stone, thicker low down and on flat tops. */
function overgrow(p: Paint, seed: number, amount: number, bias = 0.6): void {
  p.map((x, y, c) => {
    const n = smooth(x / 2.2, y / 1.8, seed) * 0.6 + noise(x, y, seed + 5) * 0.4
    const topEdge = !p.solid(x, y - 1)
    const th = 0.93 - amount * (0.1 + (y / p.h) * bias * 0.32) - (topEdge ? 0.07 : 0)
    if (n > th) return rampDither(IVY, clamp01(0.25 + noise(x, y, seed + 2) * 0.45 + (topEdge ? 0.22 : 0)), x, y)
    return c
  })
}

/** Erase every pixel where `test` holds (works at fine resolution). */
function cut(p: Paint, test: (x: number, y: number) => boolean): void {
  for (let fy = 0; fy < p.fh; fy++) for (let fx = 0; fx < p.fw; fx++) if (test((fx + 0.5) / p.res, (fy + 0.5) / p.res)) p.setFine(fx, fy, null)
}

/** A hanging strand of ivy. */
function vine(p: Paint, x: number, y0: number, len: number, seed: number): void {
  for (let i = 0; i < len; i++) {
    const sway = Math.round(Math.sin(i * 0.7 + seed) * 0.8)
    p.set(x + sway, y0 + i, IVY[1 + (i % 2)]!)
    if (i % 3 === 1) p.set(x + sway + (i % 2 ? 1 : -1), y0 + i, IVY[3]!)
  }
  p.set(x, y0 + len, IVY[4]!)
}

function grassTuft(p: Paint, x: number, y: number, seed: number): void {
  p.set(x, y, IVY[2]!)
  p.set(x - 1, y - 1, IVY[3]!)
  p.set(x + 1, y - 1 - (seed % 2), IVY[3]!)
  p.set(x, y - 1, IVY[1]!)
  p.set(x, y - 2, IVY[4]!)
}

/** A fluted shaft, cylinder-shaded left to right. */
function shaft(p: Paint, x0: number, y0: number, w: number, h: number, ramp: Ramp, flute = 2): void {
  p.rect(x0, y0, w, h, (x, y, u) => {
    let t = 0.98 - Math.pow(u, 1.15) * 0.82
    if (flute > 0) {
      const k = (x - x0) % flute
      if (k === flute - 1) t -= 0.16
      else if (k === 0) t += 0.05
    }
    return rampDither(ramp, clamp01(t), x, y)
  })
}

/** A Corinthian capital whose abacus top is at y; 7 rows tall. */
function capital(p: Paint, cx: number, y: number, w: number, ramp: Ramp): void {
  const hw = w / 2
  p.rect(cx - hw - 1, y, w + 2, 2, lit(ramp, 0.9, 0.45, 0.3))
  p.poly(
    [
      [cx - hw - 0.5, y + 2],
      [cx + hw + 0.5, y + 2],
      [cx + hw - 0.3, y + 7],
      [cx - hw + 0.3, y + 7],
    ],
    lit(ramp, 0.8, 0.5, 0.2)
  )
  // acanthus leaf scallops and volutes
  for (let x = Math.ceil(cx - hw); x < cx + hw; x++) {
    p.set(x, y + 3, shade(ramp[2]!, x % 2 ? 0.78 : 0.95))
    p.set(x, y + 5, shade(ramp[2]!, x % 2 ? 0.92 : 0.74))
  }
  p.set(Math.round(cx - hw - 1), y + 2, ramp[3]!)
  p.set(Math.round(cx + hw), y + 2, shade(ramp[1]!, 0.95))
}

/** A column base: torus and plinth, bottom at y + 4. */
function colBase(p: Paint, cx: number, y: number, w: number, ramp: Ramp): void {
  const hw = w / 2
  p.rect(cx - hw - 1, y, w + 2, 2, lit(ramp, 0.82, 0.5, 0.2))
  p.rect(cx - hw - 2, y + 2, w + 4, 2, lit(ramp, 0.74, 0.5, 0.3))
}

/** Cracks: darker pixel runs. */
function crack(p: Paint, x: number, y: number, len: number, seed: number, dark = 0.6): void {
  let cx = x
  for (let i = 0; i < len; i++) {
    const c = p.get(cx, y + i)
    if (c) p.set(cx, y + i, shade(c, dark))
    cx += noise(i, seed, 3) > 0.6 ? 1 : noise(i, seed, 4) < 0.25 ? -1 : 0
  }
}

/** Small contact-dark pixels. */
function contact(p: Paint, x0: number, x1: number, y: number, c: Hex = '#3a2c22'): void {
  for (let x = x0; x <= x1; x++) if (p.solid(x, y)) p.set(x, y, c)
}

/** A blocky stone pediment (triangle) with a recessed tympanum. */
function pediment(p: Paint, x0: number, x1: number, yBase: number, apex: number, ramp: Ramp, rim = true): void {
  const cx = (x0 + x1) / 2
  p.poly(
    [
      [x0, yBase],
      [cx, apex],
      [x1, yBase],
    ],
    lit(ramp, 0.74, 0.35, 0.25)
  )
  if (rim) {
    p.line(x0, yBase - 0.5, cx, apex, ramp[4]!, 1)
    p.line(cx, apex, x1, yBase - 0.5, ramp[2]!, 1)
  }
}

/* ============================== small ruins ============================== */

/** A segment of a lying column across one tile-wide drum. */
function drum(p: Paint, x0: number, y0: number, w: number, h: number, ramp: Ramp): void {
  p.rect(x0, y0, w, h, (x, y, _u, v) => {
    let t = 0.98 - v * 0.9
    if ((y - y0) % 2 === 1) t -= 0.1
    return rampDither(ramp, clamp01(t), x, y)
  })
}

function fallenColumnFrame(): Paint {
  const p = new Paint(48, 16)
  // lying capital at the left, then two drums, the last one snapped
  p.rect(1, 3, 3, 12, lit(RUIN, 0.9, 0.2, 0.3)) // abacus slab seen edge-on
  drum(p, 4, 4, 13, 11, RUIN)
  p.ellipse(4, 9.5, 1.6, 5.5, litE(RUIN, 0.78, 0.2)) // round end face
  drum(p, 18, 5, 12, 10, RUIN)
  p.ellipse(18, 10, 1.4, 5, litE(RUIN, 0.74, 0.2))
  // snapped end: jagged
  drum(p, 31, 6, 11, 9, RUIN)
  p.ellipse(31, 10.5, 1.3, 4.5, litE(RUIN, 0.74, 0.2))
  for (let i = 0; i < 9; i++) {
    const cut = Math.floor(noise(i, 3, 8) * 3)
    for (let x = 42 - cut; x < 44; x++) p.set(x, 6 + i, null)
  }
  // acanthus on the capital
  for (let y = 4; y < 14; y += 2) p.set(2, y, shade(RUIN[2]!, 0.78))
  // rubble
  p.ellipse(45, 13.4, 1.8, 1.4, litE(RUIN, 0.6))
  p.ellipse(43, 14.4, 1.2, 0.9, litE(RUIN, 0.5))
  p.ellipse(11, 15, 1.4, 0.8, litE(RUIN, 0.55))
  overgrow(p, 21, 0.55, 0.9)
  grassTuft(p, 17, 14, 1)
  grassTuft(p, 30, 14, 2)
  p.outline(0.5)
  contact(p, 5, 40, 15)
  return p
}
export const fallenColumnSprite: PixelSprite = spriteFrom([fallenColumnFrame()], 400)

function standingColumnFrame(): Paint {
  const p = new Paint(16, 48)
  colBase(p, 8, 43, 8, RUIN)
  shaft(p, 4, 13, 8, 30, RUIN)
  // drum joins
  for (const y of [22, 32]) p.rect(4, y, 8, 1, (x) => shade(RUIN[1]!, x < 7 ? 1.05 : 0.85))
  capital(p, 8, 5, 8, RUIN)
  // chipped corners of the capital and a broken tooth in the abacus
  p.set(2, 5, null)
  p.set(3, 5, null)
  p.set(13, 6, null)
  p.set(14, 6, null)
  p.set(12, 5, null)
  crack(p, 6, 14, 12, 4)
  crack(p, 10, 26, 9, 9, 0.7)
  overgrow(p, 14, 0.7, 1.1)
  vine(p, 5, 24, 9, 1)
  vine(p, 10, 12, 6, 2)
  grassTuft(p, 3, 47, 1)
  p.outline(0.5)
  return p
}
export const standingColumnSprite: PixelSprite = spriteFrom([standingColumnFrame()], 400)

function brokenStatueFrame(): Paint {
  const p = new Paint(24, 40)
  // plinth
  p.rect(3, 33, 18, 7, lit(RUIN, 0.86, 0.5, 0.3))
  p.rect(2, 31, 20, 3, lit(RUIN, 0.92, 0.45, 0.3))
  p.rect(5, 36, 14, 2, (x, y) => rampDither(RUIN, 0.34 + (x < 12 ? 0.05 : 0), x, y))
  // robed body: flaring toga
  p.poly(
    [
      [8, 9],
      [16, 9],
      [18, 14],
      [19, 31],
      [5, 31],
      [6, 14],
    ],
    lit(MARBLE, 0.82, 0.55, 0.15)
  )
  // folds
  for (const [x, a] of [[8, 0.5], [11, 0.4], [14, 0.6], [17, 0.5]] as const) {
    for (let y = 15; y < 31; y++) {
      const c = p.get(x + (y > 22 ? Math.sign(x - 12) : 0), y)
      if (c) p.set(x + (y > 22 ? Math.sign(x - 12) : 0), y, shade(c, 1 - a * 0.3))
    }
  }
  // shoulders and the stump of the neck
  p.rect(10, 6, 4, 4, lit(MARBLE, 0.7, 0.5, 0.1))
  p.set(10, 6, null)
  p.set(13, 6, null)
  p.set(11, 5, MARBLE[1]!)
  p.set(12, 5, null)
  // missing right arm (stump) and left arm bent across the chest
  p.rect(4, 10, 3, 6, lit(MARBLE, 0.7, 0.5, 0.2))
  p.set(4, 15, null)
  p.rect(16, 10, 3, 9, lit(MARBLE, 0.65, 0.5, 0.2))
  p.rect(12, 15, 7, 2, lit(MARBLE, 0.7, 0.4, 0.2))
  // drapery across shoulder
  p.line(7, 10, 17, 21, MARBLE[1]!, 1)
  overgrow(p, 5, 0.75, 1.0)
  vine(p, 6, 28, 5, 3)
  grassTuft(p, 2, 39, 2)
  grassTuft(p, 21, 39, 1)
  p.outline(0.5)
  return p
}
export const brokenStatueSprite: PixelSprite = spriteFrom([brokenStatueFrame()], 400)

function flameTongue(p: Paint, cx: number, base: number, h: number, w: number, sway: number): void {
  for (let i = 0; i < h; i++) {
    const t = i / h
    const ww = Math.max(0.5, w * (1 - t) * (0.6 + Math.sin(t * 3) * 0.5))
    const x = cx + sway * t * t * 2
    p.rect(x - ww, base - i, ww * 2, 1, (px, py) => rampDither(FLAME, clamp01(0.85 - t * 0.9 + (Math.abs(px - x) < 0.8 ? 0.2 : 0)), px, py))
  }
}

function sunAltarFrame(f: number): Paint {
  const p = new Paint(32, 28)
  // stepped base
  p.rect(1, 22, 30, 6, lit(RUIN, 0.84, 0.5, 0.3))
  p.rect(4, 16, 24, 6, lit(RUIN, 0.9, 0.5, 0.2))
  p.rect(2, 12, 28, 4, lit(RUIN, 0.96, 0.45, 0.25))
  bricks(p, 4, 16, 24, 6, RUIN, 3, 6, 3, 0.8)
  // sun relief on the front face
  p.ellipse(16, 19, 3.2, 3.2, litE(GOLD, 0.62, 0.3))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    p.set(16 + Math.cos(a) * 4.6 - 0.5, 19 + Math.sin(a) * 4.6 * 0.9 - 0.5, GOLD[1]!)
  }
  // sun bowl
  p.ellipse(16, 11, 9, 3.4, litE(GOLD, 0.7, 0.25))
  p.ellipse(16, 10.4, 7, 2.2, (x, y, u, v) => rampDither(['#5a3a10', '#8a5a14', '#c48a20'], clamp01(0.5 - v * 0.3 - u * 0.2), x, y))
  // flame
  const sw = f === 0 ? 0 : 1
  flameTongue(p, 16, 10, 10, 2.6, sw)
  flameTongue(p, 12.5, 10, 6 + f, 1.7, -sw)
  flameTongue(p, 19.5, 10, 7 - f, 1.7, sw)
  p.set(16 + (f ? 2 : -2), 1 + f, FLAME[3]!)
  overgrow(p, 17, 0.35, 1.2)
  p.outline(0.5)
  return p
}
export const sunAltarSprite: PixelSprite = spriteFrom([sunAltarFrame(0), sunAltarFrame(1)], 260)

function overgrownArchFrame(): Paint {
  const p = new Paint(48, 48)
  // one mass of masonry: piers and a round crown
  bricks(p, 3, 22, 42, 25, RUIN, 2, 5, 3)
  p.ellipse(24, 24, 21, 20, (x, y, u, v) => {
    const row = Math.floor(y / 3)
    const t = 0.86 - u * 0.3 - v * 0.2 + (noise(Math.floor(x / 5), row, 4) - 0.5) * 0.2 - (y % 3 === 2 ? 0.16 : 0)
    return rampDither(RUIN, clamp01(t), x, y)
  })
  p.rect(1, 44, 46, 4, lit(RUIN, 0.76, 0.4, 0.2))
  // the opening
  cut(p, (x, y) => y > 24 && x > 14 && x < 34 && y < 44)
  cut(p, (x, y) => ((x - 24) / 10) ** 2 + ((y - 24) / 13) ** 2 < 1 && y <= 24)
  cut(p, (x, y) => y >= 44 && x > 14 && x < 34 && y < 48 && noise(Math.floor(x), 1, 7) > 0.4)
  // the right side has crumbled away
  cut(p, (x, y) => x > 30 + (y - 6) * 0.55 && y < 22 + noise(Math.floor(x), 2, 5) * 4 && x > 29)
  cut(p, (x, y) => x > 34 && y < 20 + noise(Math.floor(x), 3, 6) * 4)
  // voussoir seams
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.55 + i * 0.1)
    for (let r = 10.5; r < 15; r += 0.5) {
      const x = 24 + Math.cos(a) * r * 1.0
      const y = 24 - Math.sin(a) * (r * 1.3)
      const c = p.get(x, y)
      if (c) p.set(x, y, shade(c, 0.78))
    }
  }
  // keystone
  p.rect(22, 3, 4, 4, lit(RUIN, 1.0, 0.3, 0.2))
  // fallen blocks
  p.rect(26, 43, 6, 4, lit(RUIN, 0.7, 0.4, 0.2))
  p.rect(18, 45, 5, 3, lit(RUIN, 0.64, 0.4, 0.2))
  overgrow(p, 8, 0.9, 0.9)
  for (const [x, y, l] of [[6, 24, 12], [12, 26, 9], [17, 14, 7], [10, 10, 6], [30, 14, 6], [38, 21, 10], [43, 23, 8]] as const) vine(p, x, y, l, x)
  grassTuft(p, 14, 47, 1)
  grassTuft(p, 35, 47, 2)
  p.outline(0.5)
  return p
}
export const overgrownArchSprite: PixelSprite = spriteFrom([overgrownArchFrame()], 400)

function amphoraeFrame(): Paint {
  const p = new Paint(20, 20)
  const amph = (cx: number, top: number, h: number, bw: number, tilt = 0): void => {
    // belly
    p.ellipse(cx, top + h * 0.55, bw, h * 0.34, litE(CLAY, 0.66, 0.35))
    // lower taper
    p.poly(
      [
        [cx - bw * 0.7, top + h * 0.7],
        [cx + bw * 0.7, top + h * 0.7],
        [cx + 0.9, top + h],
        [cx - 0.9, top + h],
      ],
      lit(CLAY, 0.64, 0.5, 0.1)
    )
    // neck and rim
    p.rect(cx - 1.5 + tilt, top + 1, 3, h * 0.25, lit(CLAY, 0.7, 0.5, 0.1))
    p.rect(cx - 2.2 + tilt, top, 4.4, 1.4, lit(CLAY, 0.85, 0.4, 0.1))
    // handles
    p.set(cx - 2.5, top + 2, CLAY[2]!)
    p.set(cx - 3, top + 3, CLAY[2]!)
    p.set(cx + 2.5, top + 2, CLAY[1]!)
    p.set(cx + 3, top + 3, CLAY[1]!)
    // decorative dark band
    p.rect(cx - bw + 0.4, top + h * 0.5, bw * 2 - 0.8, 1, (x) => (x % 2 ? CLAY[0]! : CLAY[1]!))
  }
  amph(5, 4, 12, 3.2)
  amph(14, 1, 15, 4.2)
  // one lying on its side
  p.ellipse(8.5, 17.6, 5, 2.2, litE(CLAY, 0.68, 0.3))
  p.rect(12.5, 16.3, 3, 2.4, lit(CLAY, 0.72, 0.4, 0.2))
  p.ellipse(4.2, 17.6, 1.1, 1.8, litE(CLAY, 0.4, 0.3))
  p.outline(0.5)
  return p
}
export const amphoraeSprite: PixelSprite = spriteFrom([amphoraeFrame()], 400)

function emperorStatueFrame(): Paint {
  const p = new Paint(24, 48)
  // tall travertine plinth with cornice and an inscription band
  p.rect(4, 42, 16, 6, lit(TRAV, 0.74, 0.45, 0.2))
  p.rect(5, 29, 14, 13, lit(TRAV, 0.86, 0.5, 0.15))
  p.rect(3, 27, 18, 3, lit(TRAV, 0.96, 0.4, 0.25))
  for (let x = 7; x < 17; x += 2) p.set(x, 34, TRAV[1]!)
  for (let x = 8; x < 16; x += 2) p.set(x, 36, TRAV[1]!)
  p.rect(5, 29, 14, 1, TRAV[1]!)
  // figure in toga, marble
  p.poly(
    [
      [8, 12],
      [16, 12],
      [18, 18],
      [18, 27],
      [6, 27],
      [6, 18],
    ],
    lit(MARBLE, 0.84, 0.55, 0.15)
  )
  p.line(7, 13, 17, 24, MARBLE[2]!, 1) // sash of the toga
  for (let y = 19; y < 27; y += 1) {
    p.set(9 + (y % 2), y, shade(MARBLE[2]!, 0.8))
    p.set(14 - (y % 2), y, shade(MARBLE[2]!, 0.86))
  }
  // outstretched arm holding a scroll, other arm at the side
  p.rect(4, 13, 4, 3, lit(MARBLE, 0.8, 0.5, 0.2))
  p.rect(3, 9, 3, 6, lit(MARBLE, 0.8, 0.5, 0.2))
  p.rect(2, 7, 2, 4, lit(MARBLE, 0.97, 0.2, 0.2))
  p.rect(17, 14, 2, 6, lit(MARBLE, 0.6, 0.5, 0.2))
  // head and laurel
  p.ellipse(12, 7.6, 3.6, 4.2, litE(MARBLE, 0.75, 0.3))
  p.rect(10, 11, 4, 2, lit(MARBLE, 0.6, 0.4, 0.2))
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.05 + i / 6.4)
    p.set(12 - Math.cos(a) * 3.5, 6 - Math.sin(a) * 1.2 + 1.5, GOLD[2 + (i % 2)]!)
  }
  p.set(9, 7, GOLD[1]!)
  p.set(15, 7, GOLD[1]!)
  p.set(10.5, 8, MARBLE[1]!)
  p.set(13, 8, MARBLE[1]!)
  p.set(11.5, 10, MARBLE[1]!)
  p.outline(0.55)
  return p
}
export const emperorStatueSprite: PixelSprite = spriteFrom([emperorStatueFrame()], 400)

/* ============================== people ============================== */

type HeadDraw = PersonSpec['head']

const STEEL: Ramp = ['#2c3850', '#485a78', '#6f86a6', '#9db4cf', '#cfdceb', '#ffffff']
const TAN: Ramp = ['#74452c', '#b57649', '#d49a68', '#ebbc88']
const OLIVE: Ramp = ['#6a4628', '#a07242', '#c49659', '#e0b87c']
const LEATHER: Ramp = ['#26180f', '#43291a', '#6a4327', '#91603a']
const LINEN: Ramp = ['#8a8aa0', '#b8b8cc', '#e4e2ec', '#fbf9ff']
const EYE: Hex = '#241519'

function face(p: Paint, hc: number, ht: number, skin: Ramp): void {
  p.ellipse(hc, ht + 3.5, 3.5, 3.5, litE(skin, 0.7, 0.3))
}

const legionaryHead: HeadDraw = (p, c) => {
  face(p, c.hc, c.ht, TAN)
  // brow band, eyes under the helmet
  p.set(c.hc - 2, c.ht + 4, EYE)
  p.set(c.hc + 1, c.ht + 4, EYE)
  p.set(c.hc, c.ht + 5, TAN[1]!)
  p.set(c.hc - 1, c.ht + 6, shade(TAN[1]!, 0.8))
  p.set(c.hc, c.ht + 6, shade(TAN[1]!, 0.8))
  // iron helmet with cheek guards
  p.ellipse(c.hc, c.ht + 1.5, 4, 2.4, litE(STEEL, 0.7, 0.4))
  p.rect(c.hc - 4, c.ht + 2, 1, 4, lit(STEEL, 0.5, 0.2, 0.2))
  p.rect(c.hc + 3, c.ht + 2, 1, 4, lit(STEEL, 0.35, 0.2, 0.2))
  for (let x = c.hc - 3; x <= c.hc + 2; x++) p.set(x, c.ht + 3, STEEL[1]!)
  p.set(c.hc - 2, c.ht + 1, STEEL[4]!)
  // transverse crest in imperial red
  p.rect(c.hc - 3, c.ht - 2, 7, 2, lit(RED, 0.8, 0.5, 0.3))
  p.set(c.hc - 3, c.ht - 2, RED[3]!)
  p.set(c.hc + 3, c.ht - 1, RED[0]!)
}

const legionarySpec: PersonSpec = {
  skin: TAN,
  torso: STEEL,
  sleeve: RED,
  hands: TAN,
  legs: TAN,
  boots: LEATHER,
  belt: LEATHER[1]!,
  buckle: BRONZE[3]!,
  deco: (p, c) => {
    // segmented armour plates
    for (let y = c.tt + 1; y <= c.tb - 1; y += 2) {
      for (let x = 4; x <= 11; x++) p.set(x, y, shade(p.get(x, y) ?? STEEL[2]!, 0.8))
    }
    for (let x = 4; x <= 11; x++) p.set(x, c.tt, STEEL[x < 8 ? 4 : 3]!)
    // red tunic skirt with leather strips
    p.rect(4, c.tb + 1, 8, 3, (x, y) => (x % 2 ? rampDither(RED, 0.75 - (x - 4) * 0.06, x, y) : rampDither(LEATHER, 0.65, x, y)))
    p.set(4, c.tb + 3, null)
    p.set(11, c.tb + 3, null)
  },
  head: legionaryHead,
  propL: (p, c) => {
    // tall red scutum with a bronze boss
    const [hx, hy] = c.handL
    const x0 = hx - 2
    const y0 = hy - 8
    p.rect(x0, y0, 5, 12, (x, y, u, v) => rampDither(RED, clamp01(0.78 - u * 0.45 - v * 0.2), x, y))
    p.rect(x0, y0, 5, 1, BRONZE[3]!)
    p.rect(x0, y0 + 11, 5, 1, BRONZE[2]!)
    p.rect(x0 + 2, y0 + 5, 1, 2, BRONZE[4]!)
    p.set(x0 + 1, y0 + 5, BRONZE[2]!)
  },
  propR: (p, c) => {
    // spear: shaft, leaf blade
    const [hx, hy] = c.handR
    const x = hx + 1
    for (let y = 2; y <= 30; y++) p.set(x, y, WOOD[y % 2 ? 2 : 3]!)
    p.set(x, 0, STEEL[5]!)
    p.set(x, 1, STEEL[4]!)
    p.set(x - 1, 2, STEEL[3]!)
    p.set(x, 2, STEEL[4]!)
    p.set(x, 3, STEEL[2]!)
    p.set(x - 1, hy, WOOD[1]!)
    p.set(c.handR[0], hy, TAN[2]!)
  },
}

function personFrames(spec: PersonSpec): Paint[] {
  return [0, 1, 2, 3].map((f) => paintPerson(spec, f))
}
export const legionarySprite: PixelSprite = spriteFrom(personFrames(legionarySpec), 220)

const senatorHead: HeadDraw = (p, c) => {
  face(p, c.hc, c.ht, OLIVE)
  // grey hair at the sides and a gold-green laurel wreath
  p.ellipse(c.hc, c.ht + 3.2, 3.9, 3.7, (x, y, u, v) => (v < -0.35 || (v < 0.2 && Math.abs(u) > 0.78) ? rampDither(['#8e9096', '#c0c2c6', '#eceef0'], clamp01(0.7 - u * 0.3 - v * 0.3), x, y) : null))
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (0.02 + i / 7.6)
    p.set(c.hc - Math.cos(a) * 3.9 - 0.5, c.ht + 2.4 - Math.sin(a) * 1.2, i % 2 ? GOLD[3]! : IVY[3]!)
  }
  p.set(c.hc - 2, c.ht + 4, EYE)
  p.set(c.hc + 1, c.ht + 4, EYE)
  p.set(c.hc, c.ht + 5, OLIVE[1]!)
  p.set(c.hc - 1, c.ht + 6, shade(OLIVE[1]!, 0.8))
  p.set(c.hc, c.ht + 6, shade(OLIVE[1]!, 0.8))
}

const senatorSpec: PersonSpec = {
  skin: OLIVE,
  torso: LINEN,
  sleeve: LINEN,
  hands: OLIVE,
  legs: LINEN,
  boots: LEATHER,
  skirt: { ramp: LINEN, flare: 1.4, hem: PURPLE[2]! },
  deco: (p, c) => {
    // purple clavus down the front and the toga's diagonal drape
    for (let y = c.tt + 1; y <= 28; y++) p.set(9, y, y % 5 === 0 ? PURPLE[3]! : PURPLE[2]!)
    for (let i = 0; i < 7; i++) p.set(4 + i, c.tt + 1 + Math.floor(i * 1.3), LINEN[1]!)
    for (let i = 0; i < 6; i++) p.set(4 + i, c.tt + 2 + Math.floor(i * 1.3), LINEN[0]!)
    p.set(7, c.tt, OLIVE[1]!)
    p.set(8, c.tt, OLIVE[1]!)
  },
  head: senatorHead,
  propR: (p, c) => {
    // a rolled scroll in hand
    const [hx, hy] = c.handR
    p.rect(hx - 1, hy - 3, 2, 5, lit(['#a08a58', '#d8c68c', '#f4e8c0'], 0.8, 0.5, 0.1))
    p.set(hx - 1, hy - 3, PURPLE[2]!)
    p.set(hx - 1, hy + 1, PURPLE[2]!)
  },
}
export const senatorSprite: PixelSprite = spriteFrom(personFrames(senatorSpec), 220)

/* ============================== Temple of Dawn ============================== */

/** A sunlit mound of drifted sand. */
function drift(p: Paint, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  p.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
    if (v > 0.2 && noise(x, y, seed) < (v - 0.2) * 0.5) return null
    return rampDither(SAND, clamp01(0.82 - u * 0.25 - (v + 1) * 0.25 + (y < cy - ry * 0.4 ? 0.1 : 0)), x, y)
  })
}

function dawnTempleBase(): Paint {
  const p = new Paint(128, 112)
  const cols = [14, 28, 42, 56, 70, 84, 98, 112]
  // cella wall behind, in half shade, ragged at its right end
  bricks(p, 18, 42, 92, 56, RUIN, 11, 7, 4, 0.5)
  cut(p, (x, y) => x > 82 && y < 56 + noise(Math.floor(x / 2), 1, 5) * 12 + (x - 82) * 0.15)
  cut(p, (x, y) => x > 20 && x < 34 && y < 48 + noise(Math.floor(x), 2, 8) * 5)
  // doorway with arched head, deep in shadow
  p.rect(54, 66, 20, 32, (x, y, _u, v) => rampDither(['#14100e', '#241c18', '#3c2f26'], clamp01(0.2 + (1 - v) * 0.15 + (x < 58 ? 0.25 : 0)), x, y))
  p.ellipse(64, 66, 10, 7, (x, y, _u, v) => (v < 0.2 ? rampDither(['#14100e', '#241c18'], 0.3, x, y) : null))
  p.rect(52, 60, 24, 3, lit(RUIN, 0.9, 0.3, 0.3))
  p.rect(52, 63, 2, 35, lit(RUIN, 0.8, 0.5, 0.2))
  p.rect(74, 63, 2, 35, lit(RUIN, 0.6, 0.5, 0.2))
  // a shaft of dawn light on the threshold
  p.rect(60, 92, 10, 6, (x, y) => rampDither(['#3c2f26', '#8a6a34', '#d2a84a'], 0.4 + (98 - y) * 0.04 - (x - 60) * 0.02, x, y))
  // front steps (stylobate), three tiers
  p.rect(2, 106, 124, 6, lit(RUIN, 0.74, 0.35, 0.5))
  p.rect(6, 102, 116, 4, lit(RUIN, 0.84, 0.35, 0.5))
  p.rect(10, 98, 108, 4, lit(RUIN, 0.94, 0.3, 0.4))
  for (let x = 6; x < 124; x += 9) {
    p.set(x, 107, RUIN[0]!)
    p.set(x + 3, 103, RUIN[1]!)
    p.set(x + 5, 99, RUIN[1]!)
  }
  cut(p, (x, y) => y >= 106 && x < 10 + noise(Math.floor(y), 1, 2) * 3)
  cut(p, (x, y) => y >= 98 && y < 102 && x > 96 + noise(Math.floor(x), 6, 2) * 6 && x < 108)
  // columns: [centre, top y of shaft/ruin, hasCapital]
  const spec: Array<[number, number, boolean]> = [
    [cols[0]!, 46, true],
    [cols[1]!, 46, true],
    [cols[2]!, 46, true],
    [cols[3]!, 66, false],
    [cols[4]!, 46, true],
    [cols[5]!, 82, false],
    [cols[6]!, 96, false],
    [cols[7]!, 46, true],
  ]
  for (const [cx, top, hasCap] of spec) {
    colBase(p, cx, 94, 7, RUIN)
    shaft(p, cx - 3.5, top, 7, 94 - top, RUIN)
    if (hasCap) capital(p, cx, 38, 7, RUIN)
    else {
      // snapped: jagged top
      for (let x = cx - 4; x < cx + 4; x++) {
        const k = Math.floor(noise(x, top, 3) * 4)
        for (let y = top - 1; y < top + k; y++) p.set(x, y, null)
      }
      for (let x = cx - 3; x < cx + 3; x++) p.set(x, top + Math.floor(noise(x, top, 3) * 4), RUIN[4]!)
    }
    // drum seams
    for (let y = 60; y < 92; y += 14) if (y > top + 2) p.rect(cx - 3.5, y, 7, 1, (x) => shade(RUIN[1]!, x < cx ? 1.0 : 0.82))
  }
  // entablature: only where the columns still carry it
  const entab = (x0: number, x1: number): void => {
    p.rect(x0, 31, x1 - x0, 3, lit(RUIN, 1.0, 0.2, 0.3)) // cornice
    p.rect(x0, 34, x1 - x0, 4, (x, y) => (x % 4 === 1 ? rampDither(RUIN, 0.2, x, y) : rampDither(RUIN, 0.72, x, y))) // frieze with triglyphs
    p.rect(x0, 38, x1 - x0, 6, lit(RUIN, 0.84, 0.15, 0.4)) // architrave
    p.rect(x0, 43, x1 - x0, 1, shade(RUIN[1]!, 0.9))
  }
  entab(6, 78)
  entab(104, 122)
  // chip the ends
  cut(p, (x, y) => x > 70 && x < 82 && y > 30 && y < 46 && noise(Math.floor(x), Math.floor(y / 2), 7) > 0.78 - (x - 70) * 0.04)
  cut(p, (x, y) => x > 72 && x < 80 && y > 30 && y < 46 && y < 30 + (x - 72) * 2.2)
  // pediment: a wide triangle, broken on the right
  pediment(p, 5, 123, 31, 6, RUIN)
  // recessed tympanum
  p.poly(
    [
      [14, 29],
      [64, 9],
      [114, 29],
    ],
    (x, y, u, v) => rampDither(RUIN, clamp01(0.36 + v * 0.1 - u * 0.04 + (noise(x, y, 5) - 0.5) * 0.1), x, y)
  )
  cut(p, (x, y) => x > 84 && y < 26 + (x - 84) * 0.5 + (noise(Math.floor(x), 4, 5) - 0.5) * 6 && y < 31)
  cut(p, (x, y) => x > 96 && y < 33)
  cut(p, (x, y) => x < 14 && y < 20 + (14 - x) * 0.2 && x > 6 && noise(Math.floor(x), Math.floor(y), 5) > 0.35 && y < 24)
  // fallen drums and blocks on the steps
  for (const [x, y, w] of [[26, 103, 11], [86, 105, 10], [58, 108, 8]] as const) {
    p.rect(x, y, w, 5, (px, py, _u, v) => rampDither(RUIN, clamp01(0.95 - v * 0.8 - (py % 2) * 0.05), px, py))
    p.ellipse(x, y + 2.5, 1.3, 2.5, litE(RUIN, 0.74, 0.2))
  }
  p.rect(94, 100, 6, 4, lit(RUIN, 0.7, 0.4, 0.3))
  p.rect(100, 102, 5, 3, lit(RUIN, 0.55, 0.4, 0.3))
  return p
}

function dawnTempleFrame(base: Paint, f: number): Paint {
  const p = base.clone()
  const SX = 64
  const SY = 22
  // greenery reclaiming the stone
  overgrow(p, 31, 0.55, 0.9)
  for (const [x, y, l] of [
    [10, 44, 14], [24, 44, 9], [38, 44, 16], [48, 44, 7], [60, 43, 8], [68, 44, 12], [76, 44, 6], [16, 58, 8],
    [112, 44, 11], [118, 44, 6], [30, 12, 6], [44, 18, 8], [80, 31, 9], [94, 33, 6],
  ] as const) vine(p, x, y, l, x)
  // bushes at the column feet
  for (const [x, y, r] of [[8, 104, 4], [34, 100, 3], [48, 100, 3.5], [78, 100, 4], [100, 100, 5], [118, 104, 4], [92, 108, 3]] as const) {
    p.ellipse(x, y, r, r * 0.7, (px, py, u, v) => rampDither(IVY, clamp01(0.55 - u * 0.2 - v * 0.3 + noise(px, py, 4) * 0.2), px, py))
    p.set(x - 1, y - 2, IVY[4]!)
    p.set(x + 1, y - 1, IVY[3]!)
  }
  for (const x of [20, 44, 66, 74, 90, 110]) grassTuft(p, x, 98 + (x % 3) * 4, x)
  // sand drifts piling against the steps
  drift(p, 12, 110, 16, 4, 1)
  drift(p, 108, 109, 20, 5, 2)
  drift(p, 62, 111, 22, 3, 3)
  p.outline(0.5)
  // the sun disc relief: gold with rays, glowing in the tympanum
  const g = [0.55, 0.8, 1, 0.8][f]!
  p.map((x, y, c) => {
    const d = Math.hypot(x + 0.5 - SX, (y + 0.5 - SY) * 1.1)
    if (d < 17 + g * 3 && d > 8 && !(y > 31)) {
      const k = (1 - (d - 8) / (9 + g * 3)) * 0.55 * g
      return mix(c, GOLD[3]!, clamp01(k))
    }
    return c
  })
  p.ellipse(SX, SY, 7.4, 7.4, (x, y, u, v) => {
    const t = clamp01(0.72 - (u + v) * 0.22 + (g - 0.8) * 0.3)
    return rampDither(GOLD, t, x, y)
  })
  p.ellipse(SX, SY, 4.6, 4.6, (x, y, u, v) => rampDither(GOLD, clamp01(0.92 + (g - 0.8) * 0.3 - (u + v) * 0.2), x, y))
  // face-less sun: a ring of rays
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const r0 = 8.2
    const r1 = 10.6 + (i % 2) * 1.6
    for (let r = r0; r <= r1; r += 0.5) p.set(SX + Math.cos(a) * r - 0.5, SY + Math.sin(a) * r - 0.5, i % 2 ? GOLD[3]! : mix(GOLD[2]!, GOLD[4]!, g * 0.6))
  }
  // drifting golden motes
  for (let i = 0; i < 5; i++) {
    const t = (f * 0.25 + i * 0.21) % 1
    const x = SX - 12 + i * 6.5 + Math.sin((t + i) * 6) * 2
    const y = 26 - t * 22 - (i % 2) * 3
    p.setFine(x * 2, y * 2, mix(GOLD[3]!, '#ffffff', 0.4))
    if (i % 2 === 0) p.setFine(x * 2 + 1, y * 2, GOLD[2]!)
  }
  return p
}

const dawnBase = dawnTempleBase()
export const dawnTempleSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map((f) => dawnTempleFrame(dawnBase, f)), 260)

/* ============================== Aurelia ============================== */

/** Outline that wraps left/right, for pieces that tile horizontally. */
function wrapOutline(p: Paint, factor = 0.55): void {
  const at = (fx: number, fy: number): boolean => fy >= 0 && fy < p.fh && p.getFine(((fx % p.fw) + p.fw) % p.fw, fy) !== null
  const edges: Array<[number, number]> = []
  for (let fy = 0; fy < p.fh; fy++) {
    for (let fx = 0; fx < p.fw; fx++) {
      if (!at(fx, fy)) continue
      if (!at(fx - 1, fy) || !at(fx + 1, fy) || !at(fx, fy - 1)) edges.push([fx, fy])
    }
  }
  for (const [fx, fy] of edges) p.setFine(fx, fy, shade(p.getFine(fx, fy)!, factor))
}

function aqueductFrame(): Paint {
  const p = new Paint(32, 64)
  // masonry, lit only top-down so neighbours match at the seams
  p.rect(0, 6, 32, 58, (x, y, _u, v) => {
    const row = Math.floor((y - 6) / 3)
    const off = row % 2 ? 4 : 0
    const bx = Math.floor((x + off) / 8)
    let t = 0.8 - v * 0.12 + (noise(bx, row, 12) - 0.5) * 0.2
    if ((y - 6) % 3 === 2) t -= 0.17
    else if ((x + off) % 8 === 7) t -= 0.12
    return rampDither(TRAV, clamp01(t), x, y)
  })
  // water channel on top with parapet lips
  p.rect(0, 2, 32, 4, (x, y) => {
    if (y === 2) return TRAV[4]!
    const t = y === 3 ? 0.7 : y === 4 ? 0.5 : 0.3
    return rampDither(WATER, t + (noise(x, 1, 3) - 0.5) * 0.12, x, y)
  })
  for (const x of [5, 6, 19, 26]) p.set(x, 3, WATER[4]!)
  p.rect(0, 6, 32, 1, TRAV[5]!)
  // cornices
  p.rect(0, 28, 32, 2, (x, y) => (y === 28 ? TRAV[4]! : shade(TRAV[2]!, 0.8)))
  p.rect(0, 44, 32, 1, TRAV[4]!)
  // upper arcade: two arches
  for (const cx of [8, 24]) {
    cut(p, (x, y) => y > 13 && y < 28 && Math.abs(x - cx) < 5 && (y > 17 || ((x - cx) / 5) ** 2 + ((17 - y) / 4) ** 2 < 1))
  }
  // lower arch, wide
  cut(p, (x, y) => y > 46 && Math.abs(x - 16) < 12 && (y > 56 || ((x - 16) / 12) ** 2 + ((56 - y) / 10) ** 2 < 1))
  cut(p, (x, y) => y >= 56 && Math.abs(x - 16) < 12)
  // keystones
  for (const [cx, ty] of [[8, 12], [24, 12], [16, 45]] as const) p.rect(cx - 1, ty, 2, 2, TRAV[4]!)
  // inner arch shadow ring: a dark stone line along the intrados
  for (let a = 0; a <= 20; a++) {
    const t = (a / 20) * Math.PI
    const x = 16 + Math.cos(t) * 12.5
    const y = 56 - Math.sin(t) * 10.5
    if (p.solid(x, y)) p.set(x, y, TRAV[1]!)
  }
  wrapOutline(p, 0.55)
  return p
}
export const aqueductSprite: PixelSprite = spriteFrom([aqueductFrame()], 400)

/* ------------------------------ forum temple ------------------------------ */

function forumTempleFrame(): Paint {
  const p = new Paint(96, 96)
  // terracotta roof behind the pediment
  p.poly(
    [
      [6, 25],
      [24, 1],
      [72, 1],
      [90, 25],
    ],
    (x, y, u, v) => rampDither(TERRA, clamp01(0.82 - u * 0.3 - v * 0.15 - (y % 3 === 0 ? 0.22 : 0) + (x % 4 === 1 && y % 3 === 1 ? 0.08 : 0)), x, y)
  )
  p.rect(24, 0, 48, 1, TERRA[4]!)
  // pediment and tympanum
  p.poly(
    [
      [3, 27],
      [48, 6],
      [93, 27],
    ],
    lit(MARBLE, 0.92, 0.3, 0.2)
  )
  p.poly(
    [
      [12, 25],
      [48, 10],
      [84, 25],
    ],
    (x, y, u, v) => rampDither(MARBLE, clamp01(0.5 - u * 0.12 + v * 0.1 + (noise(x, y, 4) - 0.5) * 0.06), x, y)
  )
  // relief figures: standing and reclining, in marble white
  for (const [x, h] of [[26, 3], [33, 5], [40, 7], [48, 8], [55, 7], [62, 5], [69, 3]] as const) {
    p.rect(x - 1, 25 - h, 2, h, MARBLE[4]!)
    p.set(x - 1, 24 - h, MARBLE[5]!)
    p.set(x, 24 - h, MARBLE[3]!)
  }
  p.line(3, 27, 48, 6, TERRA[3]!, 1)
  p.line(48, 6, 93, 27, TERRA[1]!, 1)
  p.rect(46, 3, 4, 3, BRONZE[3]!)
  // entablature
  p.rect(2, 27, 92, 2, lit(MARBLE, 1.0, 0.1, 0.2))
  p.rect(2, 29, 92, 3, (x, y) => (x % 3 === 0 ? MARBLE[1]! : rampDither(MARBLE, 0.78, x, y)))
  p.rect(2, 32, 92, 3, lit(MARBLE, 0.8, 0.1, 0.4))
  // cella wall, in shade, with bronze double doors
  bricks(p, 12, 35, 72, 43, TRAV, 6, 8, 4, 0.5)
  p.rect(38, 46, 20, 32, (x, y, u, v) => rampDither(BRONZE, clamp01(0.7 - u * 0.3 - v * 0.2 + (x === 47 || x === 48 ? -0.3 : 0)), x, y))
  for (const [px, py] of [[40, 49], [51, 49], [40, 60], [51, 60], [40, 70], [51, 70]] as const) {
    p.rect(px, py, 6, 8, (x, y, u, v) => rampDither(BRONZE, clamp01(0.5 + (1 - v) * 0.2 - u * 0.1), x, y))
    p.set(px + 1, py + 1, BRONZE[4]!)
  }
  p.rect(36, 44, 24, 2, lit(TRAV, 0.95, 0.2, 0.3))
  p.rect(36, 46, 2, 32, lit(TRAV, 0.85, 0.5, 0.2))
  p.rect(58, 46, 2, 32, lit(TRAV, 0.6, 0.5, 0.2))
  // eight Corinthian columns
  for (let i = 0; i < 8; i++) {
    const cx = 10 + i * 10.4
    shaft(p, Math.round(cx) - 3, 41, 6, 33, MARBLE, 2)
    colBase(p, Math.round(cx), 74, 6, MARBLE)
    capital(p, Math.round(cx), 34, 6, MARBLE)
  }
  // podium with a moulded cap, plinth, and the front stair
  p.rect(2, 78, 92, 3, lit(MARBLE, 1.0, 0.1, 0.2))
  bricks(p, 3, 81, 90, 11, TRAV, 9, 9, 5, 0.8)
  p.rect(1, 92, 94, 4, lit(TRAV, 0.76, 0.2, 0.4))
  for (let i = 0; i < 5; i++) {
    const w = 30 + i * 3
    p.rect(48 - w / 2, 81 + i * 3, w, 3, (x, y) => (y === 81 + i * 3 ? TRAV[5]! : rampDither(TRAV, 0.62 + (x < 48 ? 0.12 : 0), x, y)))
  }
  p.outline(0.55)
  return p
}
export const forumTempleSprite: PixelSprite = spriteFrom([forumTempleFrame()], 400)

/* ------------------------------ bath house ------------------------------ */

function bathHouseBase(): Paint {
  const p = new Paint(96, 72)
  // low wings with terracotta roofs, central block, big dome
  bricks(p, 2, 40, 92, 31, TRAV, 14, 8, 4, 0.82)
  p.poly(
    [
      [0, 41],
      [8, 30],
      [88, 30],
      [96, 41],
    ],
    (x, y, u, v) => rampDither(TERRA, clamp01(0.78 - u * 0.25 - v * 0.2 - (y % 3 === 0 ? 0.2 : 0)), x, y)
  )
  p.rect(0, 40, 96, 2, lit(TRAV, 1.0, 0.1, 0.3))
  // drum under the dome
  bricks(p, 26, 22, 44, 19, TRAV, 8, 8, 4, 0.9)
  p.rect(24, 40, 48, 2, lit(TRAV, 1.0, 0.1, 0.3))
  // dome: terracotta with ribs
  p.ellipse(48, 24, 25, 22, (x, y, u, v) => (v > 0.12 ? null : rampDither(TERRA, clamp01(0.74 - u * 0.3 - (v + 1) * -0.18 - (v > -0.1 ? 0.12 : 0) + (Math.abs(((x - 48) * 1.5) % 5) < 0.7 ? -0.2 : 0)), x, y)))
  p.rect(24, 22, 48, 2, lit(TRAV, 0.95, 0.2, 0.3))
  // oculus cap and finial
  p.rect(44, 1, 8, 3, lit(BRONZE, 0.8, 0.3, 0.3))
  p.rect(46, 0, 4, 1, BRONZE[4]!)
  // vents on the roof
  for (const vx of [14, 78]) {
    p.rect(vx - 3, 30, 6, 6, lit(TRAV, 0.84, 0.4, 0.3))
    p.rect(vx - 4, 28, 8, 3, lit(TRAV, 1.0, 0.2, 0.2))
    p.rect(vx - 2, 29, 4, 1, '#2a2018')
  }
  // arched windows in the drum and big ones in the wings
  for (const wx of [32, 42, 54, 64]) {
    p.rect(wx - 2, 28, 4, 8, (x, y) => rampDither(['#1f2a3c', '#3a5a7a', '#76a8c4'], 0.35 + (x < wx ? 0.1 : 0) - (y - 28) * 0.02, x, y))
    p.ellipse(wx, 28, 2, 2, (x, y) => (y < 28 ? rampDither(['#1f2a3c', '#3a5a7a'], 0.5, x, y) : null))
  }
  for (const wx of [10, 24, 72, 86]) {
    p.rect(wx - 3, 48, 6, 13, (x, y) => rampDither(['#1d2230', '#2a4a68', '#5e90b0'], 0.4 + (x < wx ? 0.12 : 0) + (y > 54 ? 0.1 : 0), x, y))
    p.ellipse(wx, 48, 3, 3, (x, y) => (y < 48 ? rampDither(['#1d2230', '#2a4a68'], 0.5, x, y) : null))
    p.rect(wx - 4, 61, 8, 1, TRAV[5]!)
  }
  // central grand entry
  p.rect(41, 52, 14, 19, (x, y, u, v) => rampDither(['#241a16', '#43322a', '#6a4a36'], clamp01(0.3 + (1 - v) * 0.2 - u * 0.1), x, y))
  p.ellipse(48, 52, 7, 7, (x, y) => (y < 52 ? rampDither(['#241a16', '#43322a'], 0.3, x, y) : null))
  p.rect(38, 48, 2, 23, lit(TRAV, 0.9, 0.5, 0.2))
  p.rect(56, 48, 2, 23, lit(TRAV, 0.6, 0.5, 0.2))
  p.rect(36, 44, 24, 3, lit(TRAV, 1.0, 0.2, 0.3))
  // step
  p.rect(36, 69, 24, 2, TRAV[3]!)
  p.outline(0.55)
  return p
}

function steamPuff(p: Paint, cx: number, cy: number, r: number, a: number): void {
  p.ellipse(cx, cy, r, r * 0.8, (x, y, u, v) => (noise(x, y, 5) < a * 1.3 - (u * u + v * v) * 0.35 ? rampDither(STEAM, clamp01(0.8 - (u + v) * 0.2), x, y) : null))
}

function bathFrame(base: Paint, f: number): Paint {
  const p = base.clone()
  for (const [vx, vy] of [[14, 27], [78, 27], [48, 0]] as const) {
    for (let k = 0; k < 3; k++) {
      const t = (f / 3 + k / 3) % 1
      const y = vy - t * 14 - 1
      const x = vx + Math.sin((t + vx) * 5) * 2
      if (y < 0 && vx === 48) continue
      steamPuff(p, x, Math.max(3, y), 2.4 + t * 3, 1 - t * 0.65)
    }
  }
  return p
}
const bathBase = bathHouseBase()
export const bathHouseSprite: PixelSprite = spriteFrom([0, 1, 2].map((f) => bathFrame(bathBase, f)), 300)

/* ------------------------------ villa ------------------------------ */

function cypress(p: Paint, cx: number, base: number, h: number): void {
  p.rect(cx - 3, base - 5, 6, 5, lit(TERRA, 0.8, 0.5, 0.3))
  p.rect(cx - 4, base - 6, 8, 2, lit(TERRA, 0.95, 0.3, 0.3))
  p.ellipse(cx, base - 6 - h / 2, 4, h / 2, (x, y, u, v) => rampDither(IVY, clamp01(0.5 - u * 0.3 - v * 0.15 + (noise(x, y, 6) - 0.5) * 0.25), x, y))
  p.set(cx - 1, base - 6 - h + 2, IVY[4]!)
}

function romanVillaFrame(): Paint {
  const p = new Paint(80, 64)
  // white walls (rear block)
  p.rect(6, 22, 68, 42, lit(['#8a8a98', '#b8b8c6', '#dcdce4', '#f6f4f0'], 0.85, 0.3, 0.3))
  // terracotta hipped roof
  p.poly(
    [
      [2, 28],
      [16, 4],
      [64, 4],
      [78, 28],
    ],
    (x, y, u, v) => rampDither(TERRA, clamp01(0.84 - u * 0.3 - v * 0.2 - (y % 3 === 0 ? 0.22 : 0) + (x % 4 === 0 && y % 3 === 1 ? 0.1 : 0)), x, y)
  )
  p.rect(16, 3, 48, 2, TERRA[4]!)
  // portico roof, a lean-to over the colonnade
  p.poly(
    [
      [8, 40],
      [14, 31],
      [66, 31],
      [72, 40],
    ],
    (x, y, u, v) => rampDither(TERRA, clamp01(0.88 - u * 0.25 - v * 0.2 - (y % 3 === 0 ? 0.2 : 0)), x, y)
  )
  p.rect(8, 40, 64, 2, lit(MARBLE, 0.9, 0.1, 0.3))
  // back wall of the portico in shade, with door and windows
  p.rect(14, 42, 52, 20, lit(['#4c4a56', '#74727e', '#9c9aa6'], 0.62, 0.2, 0.2))
  p.rect(35, 46, 10, 16, (x, y, _u, v) => rampDither(['#2a1d16', '#43302a', '#6a4a36'], 0.3 + (1 - v) * 0.2, x, y))
  p.ellipse(40, 46, 5, 4, (x, y) => (y < 46 ? rampDither(['#2a1d16', '#43302a'], 0.3, x, y) : null))
  for (const wx of [20, 60]) {
    p.rect(wx - 3, 46, 6, 8, (x, y) => rampDither(['#28324a', '#4a6a8c', '#8ab4ce'], 0.4 + (x < wx ? 0.1 : 0), x, y))
    p.rect(wx - 3, 54, 6, 1, MARBLE[3]!)
  }
  // slender colonnade
  for (let i = 0; i < 6; i++) {
    const cx = 15 + i * 10
    shaft(p, cx - 2, 44, 4, 17, MARBLE, 0)
    p.rect(cx - 3, 42, 6, 2, lit(MARBLE, 0.95, 0.4, 0.2))
    p.rect(cx - 3, 61, 6, 2, lit(MARBLE, 0.8, 0.4, 0.2))
  }
  // stylobate and step
  p.rect(6, 62, 68, 2, lit(MARBLE, 0.9, 0.1, 0.4))
  p.outline(0.55)
  cypress(p, 4, 64, 26)
  cypress(p, 76, 64, 22)
  p.outline(0.5)
  return p
}
export const romanVillaSprite: PixelSprite = spriteFrom([romanVillaFrame()], 400)

/* ------------------------------ triumphal arch ------------------------------ */

function triumphalArchFrame(): Paint {
  const p = new Paint(64, 80)
  // the monument body and its attic
  bricks(p, 2, 22, 60, 58, TRAV, 21, 8, 4, 0.86)
  p.rect(5, 9, 54, 13, (x, y, u, v) => rampDither(TRAV, clamp01(0.84 - u * 0.3 - v * 0.15), x, y))
  p.rect(3, 7, 58, 3, lit(TRAV, 1.0, 0.15, 0.3))
  p.rect(1, 21, 62, 3, lit(TRAV, 1.0, 0.15, 0.3))
  // inscription and relief panels on the attic
  for (let x = 20; x < 44; x += 2) p.set(x, 13, TRAV[1]!)
  for (let x = 22; x < 42; x += 2) p.set(x, 16, TRAV[1]!)
  for (const px of [8, 47]) {
    p.rect(px, 11, 9, 9, lit(TRAV, 0.55, 0.3, 0.3))
    for (let i = 0; i < 4; i++) {
      p.rect(px + 1 + i * 2, 15 - (i % 2), 1, 5 + (i % 2), TRAV[4]!)
      p.set(px + 1 + i * 2, 14 - (i % 2), TRAV[5]!)
    }
  }
  // openings
  cut(p, (x, y) => y >= 24 && x > 24 && x < 40 && (y > 42 || ((x - 32) / 8) ** 2 + ((42 - y) / 11) ** 2 < 1))
  for (const cx of [13, 51]) cut(p, (x, y) => y >= 24 && Math.abs(x - cx) < 5 && (y > 56 || ((x - cx) / 5) ** 2 + ((56 - y) / 7) ** 2 < 1))
  // darker passage walls inside the central arch
  // engaged marble columns flank the great arch
  for (const cx of [21, 43]) {
    shaft(p, cx - 2, 33, 4, 43, MARBLE, 0)
    capital(p, cx, 26, 4, MARBLE)
    colBase(p, cx, 76, 4, MARBLE)
  }
  // victory reliefs in the spandrels, bronze on the stone
  for (const [x, y] of [[27, 27], [29, 29], [35, 29], [37, 27], [8, 41], [10, 43], [54, 43], [56, 41]] as const) {
    p.set(x, y, BRONZE[3]!)
    p.set(x + 1, y, BRONZE[2]!)
    p.set(x, y + 1, BRONZE[1]!)
  }
  // quadriga on top: bronze chariot and horses
  p.rect(12, 4, 40, 4, lit(BRONZE, 0.85, 0.3, 0.4))
  p.ellipse(24, 3.4, 4, 4, (x, y, u, v) => (u * u + v * v > 0.35 ? rampDither(BRONZE, 0.6 - u * 0.2, x, y) : null)) // wheel
  p.rect(22, 0, 8, 4, lit(BRONZE, 0.8, 0.4, 0.2))
  for (let i = 0; i < 4; i++) {
    const hx = 33 + i * 5
    p.rect(hx, 1 + (i % 2), 4, 4, lit(BRONZE, 0.85, 0.5, 0.2))
    p.rect(hx + 3, 0, 2, 3, lit(BRONZE, 0.95, 0.3, 0.2))
    p.set(hx + 4, 0, BRONZE[4]!)
  }
  p.outline(0.55)
  return p
}
export const triumphalArchSprite: PixelSprite = spriteFrom([triumphalArchFrame()], 400)

/* ------------------------------ fountain ------------------------------ */

function fountainFrame(f: number): Paint {
  const p = new Paint(48, 40)
  // basin: front wall, rim, water
  p.ellipse(24, 33, 22, 7.2, litE(MARBLE, 0.55, 0.25))
  p.rect(2, 31, 44, 3, lit(MARBLE, 0.62, 0.55, 0.1))
  p.ellipse(24, 31, 22, 7.6, litE(MARBLE, 0.8, 0.2))
  p.ellipse(24, 31.4, 19.4, 5.6, (x, y, u, v) => {
    const ripple = Math.sin(Math.hypot(u * 1.6, v * 2.6) * 7 - f * 1.6)
    return rampDither(WATER, clamp01(0.5 + ripple * 0.14 + (v < -0.2 ? 0.1 : 0) - (u + v) * 0.1), x, y)
  })
  // front-wall blocks
  for (let x = 6; x < 44; x += 6) for (let y = 33; y < 38; y++) if (p.solid(x, y)) p.set(x, y, shade(p.get(x, y)!, 0.85))
  // pedestal, bowl and a robed figure holding an urn
  p.rect(21, 17, 6, 14, lit(MARBLE, 0.85, 0.7, 0.1))
  p.ellipse(24, 28, 6, 2.2, litE(MARBLE, 0.75, 0.25))
  p.ellipse(24, 19, 9, 3.2, litE(MARBLE, 0.85, 0.25))
  p.ellipse(24, 18.6, 7.2, 2, (x, y, u, v) => rampDither(WATER, clamp01(0.55 - (u + v) * 0.15), x, y))
  p.rect(21, 7, 6, 11, lit(MARBLE, 0.85, 0.6, 0.15))
  p.ellipse(24, 5, 2.4, 2.8, litE(MARBLE, 0.8, 0.3))
  p.rect(26, 2, 3, 5, lit(CLAY, 0.7, 0.4, 0.2)) // urn on the shoulder
  p.set(27, 2, CLAY[4]!)
  // water leaping from the urn and bowl in arcs, drops travelling per frame
  const jets: Array<[number, number, number, number, number]> = [
    [27.5, 4, 36, 29.5, 5],
    [27.5, 4, 14, 29, 4],
    [30, 19, 41, 30, 3],
    [18, 19, 7, 30, 3],
    [24, 19, 24, 27, 2],
  ]
  for (const [x0, y0, x1, y1, lift] of jets) {
    for (let i = 0; i < 9; i++) {
      const t = (i + f / 4) / 9
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t - lift * 4 * t * (1 - t)
      p.setFine(x * 2, y * 2, i % 2 ? WATER[4]! : WATER[3]!)
      p.setFine(x * 2 + 1, y * 2 + 1, WATER[2]!)
    }
  }
  p.outline(0.55)
  return p
}
export const romanFountainSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(fountainFrame), 180)

/* ------------------------------ chariot ------------------------------ */

const HORSE: Ramp = ['#2e1a10', '#5a3420', '#8a5430', '#b27a48']

function chariotFrame(f: number): Paint {
  const p = new Paint(40, 28)
  // horse, facing right
  const bob = f ? 1 : 0
  const leg = (x0: number, x1: number): void => p.line(x0, 17 + bob, x1, 26, HORSE[f ? 1 : 2]!, 1.4)
  leg(28, f ? 26 : 29)
  leg(31, f ? 33 : 30)
  p.ellipse(31, 14 + bob, 8, 4.4, litE(HORSE, 0.62, 0.3))
  leg(36, f ? 35 : 38)
  leg(33, f ? 36 : 32)
  p.poly(
    [
      [34, 12 + bob],
      [38, 5 + bob],
      [40, 7 + bob],
      [38, 14 + bob],
    ],
    lit(HORSE, 0.7, 0.4, 0.2)
  )
  p.ellipse(38.4, 7.4 + bob, 2.4, 1.8, litE(HORSE, 0.7, 0.3))
  p.set(37, 3 + bob, HORSE[0]!)
  p.set(38, 4 + bob, HORSE[0]!)
  p.line(34, 6 + bob, 37, 11 + bob, HORSE[0]!, 1) // mane
  p.line(23, 11 + bob, 22, 19, HORSE[0]!, 1.5) // tail
  p.set(38, 7 + bob, EYE)
  p.rect(27, 12 + bob, 1, 5, RED[2]!) // harness
  // yoke and pole
  p.line(15, 17, 28, 14 + bob, WOOD[2]!, 1)
  // car: a curved front rail, red with gold trim
  p.poly(
    [
      [2, 18],
      [3, 8],
      [16, 8],
      [18, 11],
      [17, 18],
    ],
    lit(RED, 0.85, 0.5, 0.35)
  )
  p.rect(2, 17, 16, 2, lit(GOLD, 0.7, 0.3, 0.3))
  p.line(3, 8, 16, 8, GOLD[3]!, 1)
  p.line(16, 8, 18, 11, GOLD[2]!, 1)
  // wheel
  p.ellipse(9, 20, 6, 6, (x, y, u, v) => (u * u + v * v > 0.52 ? rampDither(WOOD, clamp01(0.6 - (u + v) * 0.3), x, y) : null))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + f * 0.4
    p.line(9 - Math.cos(a) * 4.6, 20 - Math.sin(a) * 4.6, 9 + Math.cos(a) * 4.6, 20 + Math.sin(a) * 4.6, WOOD[3]!, 1)
  }
  p.rect(8, 19, 2, 2, BRONZE[3]!)
  p.outline(0.55)
  return p
}
export const chariotSprite: PixelSprite = spriteFrom([0, 1].map(chariotFrame), 280)

/* ------------------------------ colosseum ------------------------------ */

const CX = 96
const TOPY = 46
const BOTY = 100
const CRX = 92
const CRY = 38
const CROWD: Ramp = ['#c0392b', '#2d5fa0', '#f0e6d0', '#d8a830', '#7a3a8a', '#3c8a54']

function colosseumFrame(f: number): Paint {
  const p = new Paint(192, 144)
  p.rect(0, 0, 192, 144, (x, y) => {
    const px = x + 0.5
    const py = y + 0.5
    const dx = (px - CX) / CRX
    if (Math.abs(dx) >= 1) return null
    const h = CRY * Math.sqrt(1 - dx * dx)
    const yFront = TOPY + h
    if (py < TOPY - h || py > BOTY + h) return null
    const wv = clamp01((px - 120) / 46)
    const wsm = wv * wv * (3 - 2 * wv)
    const drop = wsm * 36 + (noise(Math.floor(px / 3), 0, 9) - 0.5) * 7 * wsm
    const lightT = 0.88 - (dx + 1) * 0.3
    if (py <= yFront) {
      const ix = (px - CX) / 80
      const iy = (py - TOPY) / 30
      const r2 = ix * ix + iy * iy
      if (r2 > 1) {
        if (wsm > 0.3 && smooth(px / 5, py / 4, 3) < wsm * 0.6) return null
        return rampDither(TRAV, clamp01(1.0 - (dx + 1) * 0.2 - (noise(x, y, 8) - 0.5) * 0.1), x, y)
      }
      const fx = (px - CX) / 50
      const fy = (py - 62) / 12
      const fr2 = fx * fx + fy * fy
      if (fr2 <= 1) return rampDither(SAND, clamp01(0.5 + (noise(x, y, 2) - 0.5) * 0.35 + (py - 50) * 0.012 - (fr2 > 0.8 ? 0.25 : 0)), x, y)
      if (fr2 <= 1.22) return rampDither(TRAV, 0.35 + (dx < 0 ? 0.1 : 0), x, y)
      // tiers of seating, stepped up toward the outer rim
      const q = 1 - Math.sqrt(r2)
      if (q > 0.78) return rampDither(TRAV, 0.3 + (dx < 0 ? 0.08 : 0), x, y)
      const s = q * 6
      const fr = s - Math.floor(s)
      if (py < 62 && fr > 0.4 && fr < 0.95 && q < 0.78 && noise(x, y, 1) > 0.8) {
        const shim = noise(x, y, 50) > 0.7 ? f : 0
        return CROWD[Math.floor(noise(x, y, 100 + shim) * 6)]!
      }
      return rampDither(TRAV, clamp01((fr > 0.45 ? 0.82 : 0.42) - (dx + 1) * 0.1 - (1 - q) * 0.08), x, y)
    }
    // outer wall
    const wyFull = py - yFront
    if (wyFull - drop < 0) {
      // the wall has fallen: a cut through the tiered seating inside
      const band = (py + (px - 120) * 0.35) / 3.5
      const fr = band - Math.floor(band)
      return rampDither(TRAV, clamp01((fr > 0.5 ? 0.78 : 0.3) - (py - TOPY) * 0.002), x, y)
    }
    const sb = (Math.asin(dx) * CRX) / 9
    const bay = Math.floor(sb)
    const u = sb - bay
    const pier = noise(bay, 3, 5) - 0.5
    if (wyFull < 10) {
      // attic: slit windows and a crowning cornice
      if (wyFull > 3 && wyFull < 8 && Math.abs(u - 0.5) < 0.12) return rampDither(['#2a201a', '#4a382c'], 0.4, x, y)
      if (wyFull < 1.5) return TRAV[5]!
      return rampDither(TRAV, clamp01(lightT + pier * 0.1 - (wyFull > 8.5 ? 0.15 : 0)), x, y)
    }
    if (wyFull >= 52) return rampDither(TRAV, clamp01(lightT - 0.25), x, y)
    const ty0 = wyFull - 10
    const tier = Math.floor(ty0 / 14)
    const ty = ty0 - tier * 14
    const hw = (u - 0.5) / 0.27
    const open = Math.abs(u - 0.5) < 0.27 && ty >= 1.5 && ty < 13 && (ty >= 5 || hw * hw + ((5 - ty) / 3.5) ** 2 < 1)
    if (open) {
      if (tier === 1 && noise(bay, 7, 3) > 0.62 && ty > 7 && Math.abs(u - 0.5) < 0.07) return MARBLE[3]!
      return rampDither(['#1e1612', '#34261e', '#5a4234'], clamp01(0.28 + (ty / 14) * 0.15 + (u < 0.5 ? 0.12 : 0)), x, y)
    }
    if (ty >= 13) return TRAV[4]!
    if (ty >= 12) return rampDither(TRAV, clamp01(lightT - 0.25), x, y)
    const pil = u < 0.1 || u > 0.9
    return rampDither(TRAV, clamp01(lightT + pier * 0.14 + (pil ? 0.1 : 0) - (ty / 14) * 0.06 - (u > 0.7 ? 0.08 : 0)), x, y)
  })
  // banners flutter on tall poles along the far rim
  for (const bx of [24, 40, 68, 124]) {
    const dx = (bx - CX) / CRX
    const by = Math.round(TOPY - CRY * Math.sqrt(1 - dx * dx) + 6)
    for (let y = by - 15; y <= by; y++) p.set(bx, y, WOOD[2]!)
    p.set(bx, by - 16, GOLD[3]!)
    for (let i = 1; i <= 8; i++) {
      const wv = Math.round(Math.sin(i * 0.9 + f * 1.6 + bx) * 1.1)
      for (let j = 0; j < 6; j++) p.set(bx + i, by - 15 + j + wv, j === 2 || j === 3 ? GOLD[2 + (i % 2)]! : rampDither(RED, 0.8 - i * 0.04 - j * 0.04, bx + i, by + j))
    }
    p.set(bx + 9, by - 13 + Math.round(Math.sin(9 * 0.9 + f * 1.6 + bx) * 1.1), RED[1]!)
  }
  p.outline(0.5)
  return p
}
export const colosseumSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(colosseumFrame), 220)

/* ------------------------------ bundle ------------------------------ */

export const romanSprites = {
  dawnTemple: dawnTempleSprite,
  fallenColumn: fallenColumnSprite,
  standingColumn: standingColumnSprite,
  brokenStatue: brokenStatueSprite,
  sunAltar: sunAltarSprite,
  overgrownArch: overgrownArchSprite,
  colosseum: colosseumSprite,
  aqueduct: aqueductSprite,
  forumTemple: forumTempleSprite,
  bathHouse: bathHouseSprite,
  romanVilla: romanVillaSprite,
  triumphalArch: triumphalArchSprite,
  emperorStatue: emperorStatueSprite,
  romanFountain: romanFountainSprite,
  amphorae: amphoraeSprite,
  chariot: chariotSprite,
  legionary: legionarySprite,
  senator: senatorSprite,
}
