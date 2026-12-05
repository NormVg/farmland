/**
 * Witchwood art: a grand crooked witch's manor, a ritual cauldron-well and
 * the small magical set dressing around it, plus the haunted Victorian
 * manor, its gate, statue, ghost, dead fountain and jack-o'-lanterns.
 * Painted in code with pixel-paint (16 art px per tile, exported at 2x),
 * lit from the top left. `p.setFine` is used for single screen pixel glints.
 */
import { Paint, mix, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]
type Pts = ReadonlyArray<readonly [number, number]>

/* ------------------------------ palettes ------------------------------ */

const PLASTER: Ramp = ['#241b33', '#372a47', '#4d3b5e', '#684f78', '#8a6b95']
const STONE_P: Ramp = ['#1f1a2b', '#2f2a40', '#443d58', '#5d5574', '#7a7192']
const WOOD: Ramp = ['#1f130e', '#35201a', '#503022', '#6e4630', '#8d6040']
const SHING_P: Ramp = ['#1d1030', '#31194f', '#4a2877', '#6639a0', '#8556c4']
const SHING_T: Ramp = ['#0a2530', '#10404a', '#185e66', '#25807f', '#44a89b']
const GLOW_G: Ramp = ['#16602a', '#31a837', '#6fd946', '#b9fa72', '#effec0']
const GLOW_V: Ramp = ['#3d1580', '#6c34c4', '#9a6af0', '#cfb0ff', '#f5ecff']
const LEAF: Ramp = ['#1c3f21', '#2c6529', '#47923a', '#78c453']
const CAND: Ramp = ['#a8400f', '#e5801f', '#ffc247', '#fff2a8']
const IRON: Ramp = ['#14121a', '#23202c', '#363340', '#4e4a5c', '#6b6679']
const RUST: Ramp = ['#2a1710', '#43241a', '#613424', '#82482c', '#a06038']
const SLATE: Ramp = ['#12131d', '#1c1e2d', '#2a2e42', '#3d4360', '#56607f']
const MANOR: Ramp = ['#15131f', '#221f31', '#33304a', '#494563', '#625d7f']
const BONE: Ramp = ['#403c50', '#625e74', '#8b879b', '#b3afbf']
const GHOSTLY: Ramp = ['#7f9fcc', '#a9c3e6', '#cfe0f5', '#eef6ff']
const PUMPKIN: Ramp = ['#5e2208', '#8f3a0c', '#c4571a', '#ee7d2a', '#ffa550']
const MOSSY: Ramp = ['#2e4a26', '#3f6430', '#55803c', '#7aa84a']
const GREY: Ramp = ['#24262f', '#363943', '#4d515d', '#696e7a', '#8b909a', '#aeb3ba']

const pulseOf = (t: number): number => [0, 0.5, 1, 0.5][t % 4]!

/* ------------------------------ helpers ------------------------------ */

/** Dry-stone / brick courses, lit from the left. */
function masonry(p: Paint, pts: Pts, ramp: Ramp, seed: number, bh = 4, bw = 7, bias = 0): void {
  p.poly(pts, (x, y, u) => {
    const row = Math.floor(y / bh)
    const col = Math.floor((x + row * 3) / bw)
    let l = 0.72 - u * 0.42 + bias + (noise(col, row, seed) - 0.5) * 0.26 + (noise(x, y, seed + 4) - 0.5) * 0.1
    if (y % bh === 0) l -= 0.2
    else if ((x + row * 3) % bw === 0) l -= 0.12
    return rampDither(ramp, l, x, y)
  })
}

/** Plaster with mottled patches and the odd exposed brick. */
function plaster(p: Paint, pts: Pts, ramp: Ramp, seed: number): void {
  p.poly(pts, (x, y, u, v) => {
    let l = 0.7 - u * 0.36 - v * 0.1 + (smooth(x / 4, y / 3, seed) - 0.5) * 0.5
    if (smooth(x / 5, y / 4, seed + 7) > 0.8 && (x + (y >> 1) * 2) % 5 !== 0 && y % 3 !== 0) l = 0.18
    return rampDither(ramp, l, x, y)
  })
}

/** Overlapping shingles with patched teal/purple repairs. */
function shingles(p: Paint, pts: Pts, a: Ramp, b: Ramp, seed: number, sh = 3, sw = 4, bias = 0): void {
  p.poly(pts, (x, y, u) => {
    const row = Math.floor(y / sh)
    const off = (row % 2) * (sw >> 1)
    const col = Math.floor((x + off) / sw)
    const ramp = noise(col >> 1, row >> 1, seed) > 0.68 ? b : a
    let l = 0.62 - u * 0.3 + bias + (noise(col, row, seed + 2) - 0.5) * 0.3
    const iy = y % sh
    if (iy === sh - 1) l -= 0.3
    else if (iy === 0) l += 0.1
    if ((x + off) % sw === 0) l -= 0.18
    return rampDither(ramp, l, x, y)
  })
}

function beam(p: Paint, x0: number, y0: number, x1: number, y1: number, w = 2): void {
  p.line(x0, y0, x1, y1, (x, y) => rampDither(WOOD, 0.5 - (x % 3) * 0.08 + (noise(x, y, 3) - 0.5) * 0.3, x, y), w)
}

/** A twisted witch-hat cone with a flared brim; `bend` pushes the tip sideways. */
function hat(p: Paint, cx: number, by: number, bw: number, h: number, bend: number, a: Ramp, b: Ramp, seed: number, sag = 0): void {
  const L: Array<[number, number]> = []
  const R: Array<[number, number]> = []
  const N = 12
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const half = (bw / 2) * (1 - t) ** 1.7 + (t > 0.92 ? 0 : 0.6)
    const mid = cx + bend * t * t
    const y = by - h * t + (t > 0.82 ? (t - 0.82) * sag * 4 : 0)
    L.push([mid - half, y])
    R.unshift([mid + half, y])
  }
  shingles(p, [...L, ...R], a, b, seed, 3, 4)
  // belt with a buckle
  const tb = 0.16
  const half = (bw / 2) * (1 - tb) ** 1.7
  const mid = cx + bend * tb * tb
  p.rect(mid - half, by - h * tb - 1, half * 2, 2, '#1a0e26')
  p.rect(mid - 1, by - h * tb - 1, 3, 2, '#e8b83a')
  // brim, lit on its upper-left rim
  p.ellipse(cx, by + 1, bw * 0.62, 2.8, (_x, _y, u, v) => rampDither(a, 0.5 - u * 0.25 - v * 0.2, _x, _y))
  p.ellipse(cx, by + 2, bw * 0.55, 1.2, (x, y) => rampDither(a, 0.12, x, y))
}

/** A hanging lamp on a chain. */
function lantern(p: Paint, x: number, y: number, chain: number, t: number, seed: number): void {
  p.line(x, y - chain, x, y, '#2a2030', 1)
  p.rect(x - 2, y, 4, 1, IRON[2]!)
  const flick = 0.55 + 0.4 * noise(t, seed, 5)
  p.rect(x - 2, y + 1, 4, 5, (_x, _y, u, v) => rampDither(CAND, flick + 0.2 - Math.abs(u - 0.5) * 0.5 + (1 - v) * 0.1, _x, _y))
  p.rect(x - 3, y + 6, 6, 1, IRON[2]!)
  p.setFine(x * 2 - 1, y * 2 + 5, '#fff7c8')
}

function vine(p: Paint, x: number, y: number, len: number, seed: number, dir = 1, ramp: Ramp = LEAF): void {
  for (let i = 0; i < len; i++) {
    const xx = Math.round(x + Math.sin(i / 3.5 + seed) * 1.6)
    p.set(xx, y + i, ramp[i % 5 === 0 ? 1 : 2]!)
    if (i % 4 === 2) {
      p.set(xx + dir, y + i, ramp[3]!)
      p.set(xx + dir * 2, y + i - 1, ramp[2]!)
    }
    if (i % 7 === 3) p.set(xx - dir, y + i + 1, ramp[1]!)
  }
}

function roundWindow(p: Paint, cx: number, cy: number, r: number, glow: Ramp, pulse: number): void {
  p.ellipse(cx, cy, r + 1.4, r + 1.4, (x, y, u, v) => rampDither(WOOD, 0.55 - u * 0.3 - v * 0.15, x, y))
  p.ellipse(cx, cy, r, r, (x, y, u, v) => rampDither(glow, 0.95 - (u * u + v * v) * 0.75 + pulse * 0.2 - 0.05, x, y))
  p.line(cx - r, cy, cx + r - 1, cy, WOOD[1]!, 1)
  p.line(cx, cy - r, cx, cy + r - 1, WOOD[1]!, 1)
  p.setFine(cx * 2 - r + 1, cy * 2 - r + 1, glow[4]!)
}

/** Arched window frame fill (x,y,w,h in logical px). */
function archFill(p: Paint, x: number, y: number, w: number, h: number, fill: (px: number, py: number, v: number) => Hex | null): void {
  const f = (px: number, py: number): Hex | null => fill(px, py, (py - y) / h)
  p.rect(x, y + w / 2, w, h - w / 2, f)
  p.ellipse(x + w / 2, y + w / 2, w / 2, w / 2, f)
}

/** A bulb of flame. */
function flame(p: Paint, x: number, y: number, s: number, t: number): void {
  const w = s * (1 + 0.15 * Math.sin(t * 1.7 + x))
  p.ellipse(x, y, w * 0.7, s * 1.1, (px, py, u, v) => rampDither(CAND, 0.78 - v * 0.2 - Math.abs(u) * 0.35, px, py))
  p.set(x, y + 0.4, CAND[3]!)
}


/* ============================ grand witch house ============================ */

function witchHouseFrame(t: number): Paint {
  const p = new Paint(112, 128)
  const pu = pulseOf(t)

  // Main hall wall, a touch crooked
  plaster(p, [[24, 74], [90, 70], [91, 127], [22, 127]], PLASTER, 5)
  masonry(p, [[22, 114], [91, 114], [91, 127], [22, 127]], STONE_P, 9, 4, 6)
  beam(p, 24, 74, 23, 123, 3)
  beam(p, 89, 70, 90, 123, 3)
  beam(p, 24, 98, 90, 96, 2)
  beam(p, 56, 88, 56, 97, 2)
  beam(p, 26, 99, 40, 113, 2)
  beam(p, 88, 99, 74, 113, 2)

  // Great sagging roof (patched shingles)
  shingles(p, [[11, 82], [30, 56], [48, 40], [58, 36], [66, 40], [84, 54], [102, 80], [100, 86], [14, 88]], SHING_P, SHING_T, 11, 3, 4)
  p.rect(14, 86, 86, 2, (x, y) => rampDither(SHING_P, 0.1, x, y)) // eave shadow
  // gable round window
  roundWindow(p, 58, 55, 6, GLOW_G, pu)

  // Chimney on the left slope
  masonry(p, [[32, 62], [45, 60], [45, 36], [32, 38]], STONE_P, 21, 3, 5)
  p.rect(30, 33, 17, 4, (x, y, u) => rampDither(STONE_P, 0.7 - u * 0.4, x, y))
  p.rect(33, 34, 11, 2, '#0b0912')

  // Left tower, leaning out
  const lt: Pts = [[6, 120], [31, 120], [27, 60], [1, 60]]
  masonry(p, lt, STONE_P, 31, 4, 6)
  p.rect(2, 60, 26, 3, (x, y, u) => rampDither(WOOD, 0.55 - u * 0.3, x, y))
  hat(p, 14, 60, 34, 38, -12, SHING_P, SHING_T, 41, 1)
  roundWindow(p, 15, 80, 5, GLOW_V, pu)
  archFill(p, 11, 100, 6, 9, (x, y, v) => rampDither(GLOW_G, 0.8 - v * 0.4 + pu * 0.1, x, y))
  // little balcony on the left tower
  p.rect(2, 92, 15, 2, (x, y) => rampDither(WOOD, 0.6, x, y))
  for (let x = 2; x <= 16; x += 3) p.rect(x, 88, 1, 4, WOOD[2]!)
  p.rect(2, 88, 15, 1, WOOD[3]!)

  // Right tower, taller and leaning the other way
  const rt: Pts = [[80, 124], [107, 124], [110, 36], [84, 36]]
  masonry(p, rt, STONE_P, 51, 4, 6)
  p.rect(82, 34, 29, 3, (x, y, u) => rampDither(WOOD, 0.55 - u * 0.3, x, y))
  hat(p, 97, 35, 36, 32, 8, SHING_P, SHING_T, 61, 1)
  roundWindow(p, 97, 52, 6, GLOW_V, 1 - pu)
  roundWindow(p, 97, 78, 5, GLOW_G, pu)
  archFill(p, 93, 100, 7, 11, (x, y, v) => rampDither(GLOW_V, 0.7 - v * 0.35 + pu * 0.1, x, y))
  // right balcony on the main wall + telescope
  p.rect(62, 86, 20, 2, (x, y) => rampDither(WOOD, 0.62, x, y))
  p.rect(62, 87, 20, 1, WOOD[1]!)
  for (let x = 62; x <= 80; x += 3) p.rect(x, 82, 1, 4, WOOD[2]!)
  p.rect(62, 82, 19, 1, WOOD[3]!)
  p.line(70, 85, 73, 76, IRON[3]!, 1)
  p.line(76, 85, 73, 76, IRON[3]!, 1)
  p.line(73, 77, 78, 68, '#b88a3a', 3)
  p.line(73, 77, 75, 73, '#8a6228', 3)
  p.setFine(155, 134, '#fff0a8')
  p.set(78, 67, '#7be0e0')

  // Crooked door with a crescent moon
  const door: Pts = [[47, 126], [66, 126], [66, 104], [62, 99], [52, 98], [47, 103]]
  p.poly(door, (x, y, u) => rampDither(WOOD, 0.62 - u * 0.25 + (x % 4 === 0 ? -0.18 : 0) + (noise(x, y, 8) - 0.5) * 0.15, x, y))
  p.rect(46, 124, 22, 3, (x, y, u) => rampDither(STONE_P, 0.75 - u * 0.4, x, y))
  p.ellipse(56.5, 108, 4.2, 4.2, (x, y, u, v) => (Math.hypot(u - 0.4, v + 0.2) < 0.78 ? null : rampDither(CAND, 0.9 - u * 0.2 + 0.1, x, y)))
  p.set(62, 118, '#e8b83a')
  roundWindow(p, 37, 106, 4, GLOW_G, pu)
  roundWindow(p, 77, 104, 4, GLOW_V, 1 - pu)

  // Hanging lanterns and vines
  lantern(p, 24, 90, 5, t, 1)
  lantern(p, 88, 92, 6, t + 1, 2)
  lantern(p, 44, 88, 4, t + 2, 3)
  vine(p, 30, 84, 28, 1, 1)
  vine(p, 88, 86, 30, 4, -1)
  vine(p, 5, 100, 20, 2, 1)
  vine(p, 108, 98, 24, 5, -1)
  vine(p, 70, 90, 12, 7, 1)

  // Chimney smoke in potion colours (loops every 4 frames)
  const cols: Ramp[] = [GLOW_G, GLOW_V, ['#7a2a62', '#b8489a', '#e57cc4', '#ffc0ec'], SHING_T]
  for (let i = 0; i < 5; i++) {
    const age = i * 8 + t * 2
    const y = 32 - age
    const a = age / 40
    const x = 38 + Math.sin(age / 6 + i) * 3 + age * 0.15
    const c = cols[i % 4]!
    const r = 2.6 + a * 4.2
    if (y - r < -2) continue
    p.ellipse(x, y, r, r * 0.85, (px, py, u, v) => rampDither(c, 0.75 - u * 0.25 - v * 0.25 - a * 0.3 + 0.2, px, py))
    p.ellipse(x - r * 0.7, y + r * 0.3, r * 0.6, r * 0.5, (px, py) => rampDither(c, 0.6 - a * 0.3, px, py))
  }

  // Tufts and stones at the base
  for (let x = 4; x < 110; x += 5) {
    const h = 1 + Math.floor(noise(x, 1, 4) * 3)
    p.rect(x, 127 - h, 1, h, LEAF[1 + (x % 3)]!)
  }
  p.outline(0.5)
  return p
}
export const grandWitchHouse: PixelSprite = spriteFrom([0, 1, 2, 3].map(witchHouseFrame), 320)

/* ============================== cauldron well ============================== */

const RUNES: ReadonlyArray<readonly string[]> = [
  ['.#.', '###', '#.#', '.#.'],
  ['#.#', '.#.', '###', '#.#'],
  ['##.', '.##', '#.#', '.#.'],
  ['.#.', '#.#', '.#.', '###'],
  ['###', '.#.', '#.#', '#.#']
]

function cauldronFrame(t: number): Paint {
  const p = new Paint(64, 56)
  // ring side + base
  const side = (x: number, y: number, u: number): Hex => {
    const row = Math.floor(y / 4)
    let l = 0.72 - u * 0.4 + (noise(Math.floor((x + row * 3) / 6), row, 3) - 0.5) * 0.3
    if (y % 4 === 0) l -= 0.18
    else if ((x + row * 3) % 6 === 0) l -= 0.12
    return rampDither(STONE_P, l, x, y)
  }
  p.ellipse(32, 42, 29, 13, (x, y, u) => side(x, y, (u + 1) / 2))
  p.rect(3, 32, 58, 10, (x, y, u) => side(x, y, u))
  // top ring surface
  p.ellipse(32, 32, 29, 14, (x, y, u, v) => rampDither(STONE_P, 0.85 - u * 0.2 - v * 0.2 + (smooth(x / 3, y / 3, 3) - 0.5) * 0.3, x, y))
  // dark well opening
  p.ellipse(32, 33, 23, 10, (x, y, _u, v) => rampDither(['#05100e', '#0b2220', '#143a32'], 0.3 + v * 0.3, x, y))
  // cauldron body (iron), rim, green brew
  p.ellipse(32, 26, 18, 14, (x, y, u, v) => rampDither(IRON, 0.62 - u * 0.4 - v * 0.2 + (u < -0.6 && v < 0 ? 0.2 : 0), x, y))
  p.ellipse(32, 16, 17, 6, (x, y, u, v) => rampDither(IRON, 0.7 - u * 0.25 - v * 0.2, x, y))
  p.ellipse(32, 16.5, 15, 4.6, (x, y, u, v) => rampDither(GLOW_G, 0.7 - v * 0.15 - u * 0.1 + pulseOf(t) * 0.1, x, y))
  // brew ripples & popping bubbles
  for (let i = 0; i < 6; i++) {
    const ph = (t + i) % 4
    const bx = 22 + i * 3.8 + (i % 2) * 1
    const by = 15 + ((i * 5) % 4) * 0.8
    const r = ph === 3 ? 0 : 1 + ph * 0.45
    if (r === 0) {
      p.set(bx, by, GLOW_G[4]!)
      continue
    }
    p.ellipse(bx, by, r + 0.4, r * 0.8 + 0.3, (x, y, u, v) => (u * u + v * v > 0.55 ? GLOW_G[4]! : GLOW_G[3]!))
  }
  // bolts and handles
  p.ellipse(13, 21, 2.2, 2.2, (x, y) => rampDither(IRON, 0.45, x, y))
  p.ellipse(51, 21, 2.2, 2.2, (x, y) => rampDither(IRON, 0.3, x, y))
  p.rect(30, 30, 4, 1, IRON[4]!)
  // front half of the ring rim over the pot
  p.ellipse(32, 32, 29, 14, (x, y, u, v) => {
    if (y < 33) return null
    const du = (x + 0.5 - 32) / 23
    const dv = (y + 0.5 - 33) / 10
    if (du * du + dv * dv <= 1) return null
    return rampDither(STONE_P, 0.9 - u * 0.2 - v * 0.15 + (smooth(x / 3, y / 3, 3) - 0.5) * 0.3, x, y)
  })
  p.ellipse(32, 33, 23, 10, (x, y) => (y > 36 ? rampDither(['#05100e', '#0b2220'], 0.5, x, y) : null))
  // glowing runes on the front wall
  for (let i = 0; i < 5; i++) {
    const rx = 8 + i * 11.5
    const ry = 44 + (i % 2 ? 0 : 1) + Math.round(Math.abs(i - 2) * 0.8)
    const g = RUNES[i]!
    const on = (t + i) % 4 < 2
    for (let y = 0; y < g.length; y++) for (let x = 0; x < 3; x++) if (g[y]![x] === '#') p.set(rx + x, ry + y, on ? GLOW_G[3]! : GLOW_G[1]!)
  }
  // steam
  for (let i = 0; i < 4; i++) {
    const age = i * 3.5 + t * 0.9
    const y = 11 - age
    const x = 32 + Math.sin(age / 2 + i * 2) * 6 - 3 + i * 2
    p.ellipse(x, y, 2.4 + age * 0.12, 1.8, (px, py) => rampDither(GLOW_G, 0.78 - age * 0.04, px, py))
  }
  p.outline(0.5)
  return p
}
export const cauldronWell: PixelSprite = spriteFrom([0, 1, 2, 3].map(cauldronFrame), 260)

/* ============================== small props ============================== */

function candlesFrame(t: number): Paint {
  const p = new Paint(24, 32)
  const spec: ReadonlyArray<readonly [number, number, number, number]> = [[6, 20, 6, 0], [16, 12, 7, 1.5], [11, 26, 5, 3]]
  for (const [x, y0, h, ph] of spec) {
    const y = y0 + Math.round(Math.sin(t * (Math.PI / 2) + ph) * 1.4)
    p.rect(x - 1, y, 3, h, (px, py, u) => rampDither(['#8a7458', '#cfc2a0', '#f6efd6'], 0.9 - u * 0.6, px, py))
    p.rect(x - 1, y + 1, 1, 2, '#fffbe8')
    p.set(x + 1, y + 1, '#8a7458')
    p.rect(x - 2, y + h, 5, 1, '#3a2c4a')
    flame(p, x, y - 2.2, 1.8, t + ph)
    p.set(x, y - 0.6, '#2a1c20')
  }
  p.outline(0.5)
  return p
}
export const floatingCandles: PixelSprite = spriteFrom([0, 1, 2, 3].map(candlesFrame), 300)

function bottle(p: Paint, x: number, y: number, c: Ramp, glint: boolean): void {
  p.rect(x + 0.5, y, 2, 2, WOOD[3]!)
  p.rect(x, y + 2, 3, 5, (px, py, u, v) => rampDither(c, 0.9 - u * 0.5 - v * 0.15, px, py))
  p.setFine(x * 2 + 1, y * 2 + 5, '#ffffff')
  if (glint) p.setFine(x * 2 + 4, y * 2 + 10, c[4]!)
}

function gardenFrame(t: number): Paint {
  const p = new Paint(32, 24)
  p.poly([[1, 12], [31, 12], [32, 22], [0, 22]], (x, y, u, v) => rampDither(['#20140f', '#33211a', '#4a3024', '#61402d'], 0.55 - u * 0.2 - v * 0.2 + (noise(x, y, 6) - 0.5) * 0.4, x, y))
  p.rect(0, 22, 32, 2, (x, y) => rampDither(WOOD, 0.5 + (x % 6 === 0 ? -0.2 : 0), x, y))
  p.rect(0, 12, 2, 12, WOOD[3]!)
  p.rect(30, 12, 2, 12, WOOD[3]!)
  const sway = Math.round(Math.sin(t * 1.57))
  // glowing bulb plants
  const bulbs: ReadonlyArray<readonly [number, number, Ramp]> = [[6, 9, GLOW_V], [13, 11, GLOW_G], [20, 8, SHING_T], [27, 11, GLOW_V]]
  for (const [x, y, c] of bulbs) {
    p.line(x, y + 3, x, 20, LEAF[2]!, 1)
    p.line(x, 18, x - 2, 16, LEAF[3]!, 1)
    p.line(x, 16, x + 2, 14, LEAF[2]!, 1)
    p.ellipse(x + sway * (x % 2), y, 3, 3, (px, py, u, v) => rampDither(c, 0.85 - u * 0.4 - v * 0.2 + pulseOf(t) * 0.1, px, py))
    p.setFine((x + sway * (x % 2)) * 2 - 1, y * 2 - 2, '#ffffff')
  }
  // curly tendrils
  for (let i = 0; i < 3; i++) {
    const x = 9 + i * 7
    for (let k = 0; k < 6; k++) p.set(x + Math.round(Math.sin(k) * 1.5), 19 - k, LEAF[3]!)
  }
  // potion bottles on sticks
  p.line(3, 5, 3, 16, WOOD[2]!, 1)
  bottle(p, 1.5, 0, ['#5a1a3a', '#c43a7a', '#ff82b8', '#ffd0e8', '#fff0f8'], t % 2 === 0)
  p.line(17, 6, 17, 17, WOOD[2]!, 1)
  bottle(p, 15.5, 0, ['#103a50', '#1c8eb0', '#58d6ea', '#b8f4fa', '#f0ffff'], t % 2 === 1)
  p.line(24, 3, 24, 15, WOOD[2]!, 1)
  bottle(p, 22.5, 0, ['#4a3a08', '#c49a1c', '#ffd44a', '#fff0a0', '#ffffe0'], t % 2 === 0)
  // sparkles
  p.set(10 + t * 6 % 14, 6, '#ffffff')
  p.outline(0.5)
  return p
}
export const potionGarden: PixelSprite = spriteFrom([0, 1, 2, 3].map(gardenFrame), 420)

function mushroomFrame(t: number): Paint {
  const p = new Paint(16, 16)
  const g = t % 2
  const shroom = (cx: number, by: number, r: number, c: Ramp): void => {
    p.rect(cx - 1, by - r, 3, r, (x, y, u) => rampDither(['#8a8aa0', '#c8c8dc', '#eeeef8'], 0.9 - u * 0.5, x, y))
    p.ellipse(cx + 0.5, by - r - 0.5, r * 1.3, r * 0.9, (x, y, u, v) => rampDither(c, 0.9 - u * 0.35 - v * 0.35 + g * 0.1, x, y))
    p.rect(cx - r, by - r + 0.5, r * 2 + 1, 1, shade(c[1]!, 0.8))
    p.set(cx - 1, by - r - 1.5, c[4]!)
    p.set(cx + 1, by - r - 0.5, c[3]!)
  }
  shroom(4, 15, 4, GLOW_V)
  shroom(11, 15, 3, SHING_T)
  shroom(8, 16, 2, GLOW_G)
  p.set(1, 15, LEAF[2]!)
  p.set(14, 15, LEAF[1]!)
  p.set(g ? 13 : 2, 4, '#e8fff8')
  p.set(g ? 3 : 14, 8, '#e8fff8')
  p.outline(0.5)
  return p
}
export const glowMushrooms: PixelSprite = spriteFrom([0, 1].map(mushroomFrame), 600)

function broomFrame(): Paint {
  const p = new Paint(20, 28)
  const broom = (x0: number, x1: number, bristle: Ramp, kink: number): void => {
    // handle leaning from foot at x1/ground up to x0
    p.line(x1, 21, x0, 1, (x, y) => rampDither(WOOD, 0.7 - (noise(x, y, 2) - 0.5) * 0.3, x, y), 1.5)
    if (kink) p.set(x0 + kink, 3, WOOD[4]!)
    // bristles
    const bx = x1
    p.poly([[bx - 1.5, 17], [bx + 1.5, 17], [bx + 4.5, 27], [bx - 4.5, 27]], (x, y, u, v) => rampDither(bristle, 0.85 - u * 0.4 - v * 0.2 + (x % 2 ? -0.1 : 0.05), x, y))
    p.rect(bx - 2, 18, 4, 2, '#2d2034')
    p.rect(bx - 2, 18, 4, 1, '#5a3d6e')
  }
  // rack: posts, crossbar
  p.rect(1, 6, 2, 22, (x, y) => rampDither(WOOD, 0.55 - (x % 2) * 0.15, x, y))
  p.rect(17, 6, 2, 22, (x, y) => rampDither(WOOD, 0.4 - (x % 2) * 0.15, x, y))
  p.rect(0, 5, 20, 2, (x, y, _u, v) => rampDither(WOOD, 0.75 - v * 0.5, x, y))
  broom(5, 5, ['#6e4a14', '#a8761f', '#d8a640', '#f4d27a'], 0)
  broom(10, 10, ['#3a3a2a', '#6a6a3c', '#9a9a58', '#c8c880'], 1)
  broom(15, 15, ['#5a1f35', '#903a4c', '#c46a5a', '#ec9d7e'], -1)
  p.rect(0, 12, 20, 1, WOOD[2]!)
  p.rect(1, 27, 3, 1, '#12100a')
  p.rect(16, 27, 3, 1, '#12100a')
  p.outline(0.5)
  return p
}
export const broomRack: PixelSprite = spriteFrom([broomFrame()], 1000)

function crystalFrame(t: number): Paint {
  const p = new Paint(16, 28)
  // claw stand
  p.ellipse(8, 26, 7, 2.2, (x, y, u) => rampDither(IRON, 0.6 - u * 0.4, x, y))
  p.rect(6, 20, 4, 6, (x, y, u) => rampDither(IRON, 0.7 - u * 0.5, x, y))
  p.rect(4, 22, 8, 1, IRON[4]!)
  p.line(8, 21, 2, 15, IRON[3]!, 1.5)
  p.line(8, 21, 14, 15, IRON[2]!, 1.5)
  p.line(8, 21, 8, 17, IRON[3]!, 1)
  p.set(2, 15, '#e8b83a')
  p.set(14, 15, '#e8b83a')
  // ball
  p.ellipse(8, 10, 7.4, 7.4, (x, y, u, v) => {
    const a = Math.atan2(v, u) + t * 1.57
    const d = Math.hypot(u, v)
    const s = smooth(Math.cos(a + d * 3) * 2 + 4, Math.sin(a + d * 3) * 2 + 4, 4)
    return rampDither(GLOW_V, 0.25 + s * 0.6 + (1 - d) * 0.25 - v * 0.1, x, y)
  })
  p.ellipse(8, 10, 7.4, 7.4, (x, y, u, v) => (u * u + v * v > 0.8 ? rampDither(GLOW_V, 0.25 + (u < 0 ? 0.2 : 0), x, y) : null))
  p.ellipse(5, 6, 2, 1.2, '#f5ecff')
  p.setFine(8, 8, '#ffffff')
  p.set(11, 14, GLOW_V[3]!)
  p.set(3 + ((t * 5) % 9), 9 + (t % 3), '#ffffff')
  p.outline(0.5)
  return p
}
export const crystalBall: PixelSprite = spriteFrom([0, 1, 2, 3].map(crystalFrame), 260)

function circleFrame(t: number): Paint {
  const p = new Paint(48, 32)
  const cx = 24
  const cy = 16
  const rx = 22.5
  const ry = 14.5
  const on = t % 2 === 0
  const A = on ? GLOW_V[3]! : GLOW_V[2]!
  const B = on ? GLOW_G[3]! : GLOW_G[2]!
  const pt = (a: number, k = 1): [number, number] => [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]
  // faint scorched ground
  p.ellipse(cx, cy, rx + 0.5, ry + 0.5, (x, y, u, v) => (u * u + v * v > 0.5 ? rampDither(['#1d1a2a', '#2a2540'], 0.5 - v * 0.2, x, y) : null))
  const ring = (k: number, c: Hex): void => {
    for (let i = 0; i < 160; i++) {
      const [x, y] = pt((i / 160) * Math.PI * 2, k)
      p.set(x, y, c)
    }
  }
  ring(1, A)
  ring(0.88, GLOW_V[1]!)
  ring(0.46, B)
  // pentagram
  for (let i = 0; i < 5; i++) {
    const a0 = -Math.PI / 2 + i * ((Math.PI * 4) / 5)
    const a1 = -Math.PI / 2 + (i + 1) * ((Math.PI * 4) / 5)
    const [x0, y0] = pt(a0, 0.86)
    const [x1, y1] = pt(a1, 0.86)
    p.line(x0, y0, x1, y1, A, 1)
  }
  // rune ticks between the rings
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3
    const [x, y] = pt(a, 0.94)
    p.set(x, y, (i + t) % 3 === 0 ? '#ffffff' : B)
  }
  // candles dots at star tips
  for (let i = 0; i < 5; i++) {
    const [x, y] = pt(-Math.PI / 2 + i * ((Math.PI * 2) / 5), 0.86)
    p.set(x, y, on ? CAND[3]! : CAND[2]!)
  }
  p.set(cx, cy, '#ffffff')
  return p
}
export const spellCircle: PixelSprite = spriteFrom([0, 1].map(circleFrame), 700)

/* ============================== haunted manor ============================== */

type WinState = 'glow' | 'dark' | 'boarded' | 'shutter'

function manorWindow(p: Paint, x: number, y: number, w: number, h: number, st: WinState, t: number, ghost: 0 | 1, seed: number): void {
  // stone surround
  archFill(p, x - 1, y - 1, w + 2, h + 2, (px, py) => rampDither(BONE, 0.45 - (px - x) / (w + 2) * 0.3, px, py))
  archFill(p, x, y, w, h, (px, py, v) => {
    if (st === 'glow') return rampDither(GLOW_G, 0.78 - v * 0.4 + 0.1 * pulseOf(t) - Math.abs((px - x) / w - 0.5) * 0.3, px, py)
    return rampDither(['#07060d', '#12111e', '#1e2436'], 0.35 + (1 - v) * 0.25 + (noise(px, py, seed) - 0.5) * 0.2, px, py)
  })
  p.rect(x + w / 2 - 0.5, y + 2, 1, h - 2, st === 'glow' ? GLOW_G[0]! : '#07060d')
  p.rect(x, y + h * 0.45, w, 1, st === 'glow' ? GLOW_G[0]! : '#07060d')
  if (st === 'glow' && ghost) {
    p.ellipse(x + w / 2, y + h * 0.4, w * 0.3, w * 0.34, (px, py, u, v) => rampDither(GHOSTLY, 0.95 - v * 0.35, px, py))
    p.rect(x + w / 2 - 2, y + h * 0.4 - 1, 1, 2, '#12203a')
    p.rect(x + w / 2 + 1, y + h * 0.4 - 1, 1, 2, '#12203a')
    p.rect(x + w / 2 - 1, y + h * 0.4 + 2, 2, 2, '#12203a')
    p.poly([[x + w / 2 - 3, y + h * 0.55], [x + w / 2 + 3, y + h * 0.55], [x + w / 2 + 4, y + h - 1], [x + w / 2 - 4, y + h - 1]], (px, py, u, v) => rampDither(GHOSTLY, 0.7 - v * 0.4, px, py))
  }
  if (st === 'boarded') {
    p.line(x - 1, y + h * 0.3, x + w + 1, y + h * 0.4, (px, py) => rampDither(WOOD, 0.42 + (noise(px, py, 2) - 0.5) * 0.3, px, py), 2)
    p.line(x - 1, y + h * 0.7, x + w + 1, y + h * 0.6, (px, py) => rampDither(WOOD, 0.35 + (noise(px, py, 3) - 0.5) * 0.3, px, py), 2)
    p.set(x, y + h * 0.3, '#9a8a6a')
  }
  if (st === 'shutter') {
    p.poly([[x - 4, y + 2], [x - 1, y + 2], [x - 1, y + h], [x - 3, y + h - 3]], (px, py) => rampDither(['#14281f', '#1f4030', '#2f5a42'], 0.4 + (px % 2) * 0.2, px, py))
    p.poly([[x + w + 1, y + 4], [x + w + 4, y + 1], [x + w + 4, y + h - 6], [x + w + 1, y + h - 5]], (px, py) => rampDither(['#14281f', '#1f4030', '#2f5a42'], 0.3 + (py % 2) * 0.2, px, py))
  }
  // sill
  p.rect(x - 2, y + h + 1, w + 4, 2, (px, py) => rampDither(BONE, 0.6, px, py))
}

function slateRoof(p: Paint, pts: Pts, seed: number): void {
  p.poly(pts, (x, y, u) => {
    const row = Math.floor(y / 3)
    const off = (row % 2) * 2
    let l = 0.58 - u * 0.3 + (noise(Math.floor((x + off) / 4), row, seed) - 0.5) * 0.3
    if (y % 3 === 2) l -= 0.25
    if ((x + off) % 4 === 0) l -= 0.15
    return rampDither(SLATE, l, x, y)
  })
}

function cresting(p: Paint, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 3)
  p.line(x0, y0, x1, y1, IRON[2]!, 1)
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    const y = y0 + ((y1 - y0) * i) / n
    p.set(x, y - 1, IRON[3]!)
    if (i % 2 === 0) p.set(x, y - 2, IRON[4]!)
  }
}

function cobweb(p: Paint, x: number, y: number, dx: number, size: number): void {
  const c = '#c4c4d4'
  p.line(x, y, x + dx * size, y, c, 1)
  p.line(x, y, x, y + size, c, 1)
  p.line(x, y, x + dx * size, y + size, c, 1)
  for (let k = 2; k < size; k += 2) p.line(x + dx * k, y, x, y + k, mix(c, '#505068', 0.4), 1)
}

function manorFrame(t: number): Paint {
  const p = new Paint(128, 128)
  // ghost-window schedule per frame
  const showA = t === 0 || t === 3
  const showB = t === 1
  const showC = t === 2 || t === 3

  // wings
  masonry(p, [[4, 70], [54, 70], [54, 127], [4, 127]], MANOR, 5, 4, 8)
  masonry(p, [[74, 64], [124, 64], [124, 127], [74, 127]], MANOR, 15, 4, 8)
  slateRoof(p, [[0, 72], [9, 52], [49, 52], [58, 72]], 21)
  slateRoof(p, [[70, 66], [79, 44], [119, 44], [128, 66]], 22)
  p.rect(2, 71, 54, 2, '#0a0a12')
  p.rect(72, 65, 54, 2, '#0a0a12')
  cresting(p, 9, 52, 49, 52)
  cresting(p, 79, 44, 119, 44)
  // storey band
  p.rect(4, 90, 50, 2, (x, y) => rampDither(BONE, 0.5, x, y))
  p.rect(74, 90, 50, 2, (x, y) => rampDither(BONE, 0.5, x, y))
  // dormers
  for (const [dx, dy, st] of [[18, 56, 'boarded'], [36, 56, 'dark'], [88, 48, 'glow'], [106, 48, 'boarded']] as const) {
    slateRoof(p, [[dx - 2, dy + 2], [dx + 4, dy - 5], [dx + 10, dy + 2]], dx)
    manorWindow(p, dx, dy + 2, 8, 9, st, t, 0, dx)
  }
  // wing windows
  const wings: ReadonlyArray<readonly [number, number, WinState, 0 | 1]> = [
    [10, 76, 'shutter', 0], [30, 76, 'glow', showB ? 1 : 0], [44, 76, 'dark', 0],
    [10, 98, 'dark', 0], [30, 98, 'boarded', 0],
    [82, 70, 'glow', showC ? 1 : 0], [100, 70, 'boarded', 0], [114, 70, 'dark', 0],
    [82, 98, 'boarded', 0], [102, 98, 'glow', showA ? 1 : 0], [114, 98, 'shutter', 0]
  ]
  for (const [x, y, st, g] of wings) manorWindow(p, x, y, 8, 13, st, t, g, x + y)

  // central tower
  masonry(p, [[44, 38], [84, 38], [84, 127], [44, 127]], MANOR, 31, 4, 8, 0.04)
  p.rect(44, 62, 40, 2, (x, y) => rampDither(BONE, 0.5, x, y))
  p.rect(44, 90, 40, 2, (x, y) => rampDither(BONE, 0.5, x, y))
  slateRoof(p, [[40, 40], [50, 22], [78, 22], [88, 40]], 41)
  p.rect(42, 39, 44, 2, '#0a0a12')
  cresting(p, 50, 22, 78, 22)
  cresting(p, 40, 40, 50, 22)
  cresting(p, 88, 40, 78, 22)
  // spire
  p.poly([[54, 22], [64, 4], [74, 22]], (x, y, u) => rampDither(SLATE, 0.6 - u * 0.3 + (x % 3 === 0 ? -0.15 : 0), x, y))
  p.line(64, 4, 64, 0, IRON[3]!, 1)
  p.set(64, 3, '#e8b83a')
  // crooked weathervane
  p.line(60, 1, 70, 3, IRON[4]!, 1)
  p.poly([[69, 1], [72, 3], [69, 5]], IRON[4]!)
  p.set(60, 0, IRON[4]!)
  // tower windows
  manorWindow(p, 51, 44, 8, 13, 'glow', t, showC || showB ? 1 : 0, 61)
  manorWindow(p, 69, 44, 8, 13, 'boarded', t, 0, 62)
  manorWindow(p, 60, 66, 8, 16, 'glow', t, t === 2 ? 0 : showA ? 1 : 0, 63)
  manorWindow(p, 48, 70, 7, 14, 'dark', t, 0, 64)
  manorWindow(p, 73, 70, 7, 14, 'shutter', t, 0, 65)

  // porch: columns, roof, door, steps
  p.rect(38, 94, 52, 3, (x, y, _u, v) => rampDither(BONE, 0.55 - v * 0.3, x, y))
  p.rect(36, 90, 56, 5, (x, y, _u, v) => rampDither(['#16151f', '#262435', '#3a3750'], 0.6 - v * 0.4, x, y))
  p.poly([[52, 126], [76, 126], [76, 102], [72, 97], [56, 97], [52, 102]], (x, y, u) => rampDither(WOOD, 0.4 - u * 0.2 + (x % 4 === 0 ? -0.15 : 0), x, y))
  p.rect(63, 112, 1, 14, WOOD[0]!)
  p.set(70, 113, '#e8b83a')
  p.ellipse(64, 104, 4, 3, (x, y, u, v) => rampDither(GLOW_G, 0.6 - v * 0.3, x, y))
  for (const cx of [39, 46, 82, 89]) {
    p.rect(cx, 97, 3, 27, (x, y, u) => rampDither(BONE, 0.85 - u * 0.6, x, y))
    p.rect(cx - 1, 96, 5, 2, BONE[3]!)
    p.rect(cx - 1, 123, 5, 4, BONE[1]!)
  }
  // railing between columns
  for (let x = 40; x < 90; x += 3) if (x < 50 || x > 78) p.rect(x, 114, 1, 9, IRON[3]!)
  p.rect(40, 113, 11, 1, IRON[4]!)
  p.rect(77, 113, 13, 1, IRON[4]!)
  p.rect(34, 124, 60, 3, (x, y) => rampDither(STONE_P, 0.5 + (noise(x >> 2, 2, 1) - 0.5) * 0.4, x, y))
  p.rect(48, 122, 32, 2, (x, y) => rampDither(STONE_P, 0.6, x, y))
  // lantern on the porch
  p.rect(51, 100, 2, 3, CAND[2]!)

  // dead ivy
  const DEAD: Ramp = ['#2a2018', '#4a3a24', '#6a5632', '#8a7444']
  vine(p, 6, 74, 42, 1, 1, DEAD)
  vine(p, 52, 72, 50, 3, -1, DEAD)
  vine(p, 76, 70, 46, 2, 1, DEAD)
  vine(p, 122, 68, 36, 5, -1, DEAD)
  vine(p, 46, 40, 34, 4, 1, DEAD)
  vine(p, 24, 92, 28, 7, 1, DEAD)
  vine(p, 98, 94, 24, 9, -1, DEAD)
  // cobwebs
  cobweb(p, 5, 74, 1, 7)
  cobweb(p, 123, 68, -1, 7)
  cobweb(p, 45, 66, 1, 6)

  // overgrown base
  for (let x = 2; x < 126; x += 4) {
    const h = 1 + Math.floor(noise(x, 2, 8) * 3)
    p.rect(x, 127 - h, 1, h, DEAD[1 + (x % 3)]!)
  }
  p.outline(0.5)
  return p
}
export const grandManor: PixelSprite = spriteFrom([0, 1, 2, 3].map(manorFrame), 420)

function gateFrame(): Paint {
  const p = new Paint(64, 48)
  const pillar = (x: number): void => {
    masonry(p, [[x, 14], [x + 12, 14], [x + 12, 48], [x, 48]], GREY, x, 4, 6)
    p.rect(x - 1, 10, 14, 5, (px, py, _u, v) => rampDither(GREY, 0.8 - v * 0.4, px, py))
    p.rect(x + 1, 6, 10, 4, (px, py, u) => rampDither(GREY, 0.75 - u * 0.35, px, py))
    p.poly([[x + 2, 6], [x + 6, 0], [x + 10, 6]], (px, py, u) => rampDither(GREY, 0.8 - u * 0.4, px, py))
    p.rect(x - 1, 44, 14, 4, (px, py, u) => rampDither(GREY, 0.6 - u * 0.3, px, py))
    for (let i = 0; i < 5; i++) p.set(x + 1 + Math.floor(noise(i, x, 1) * 9), 17 + Math.floor(noise(x, i, 2) * 26), MOSSY[1 + (i % 3)]!)
  }
  pillar(2)
  pillar(50)
  // gate bars
  const bars = (x0: number, x1: number, droop: number): void => {
    for (let x = x0; x <= x1; x += 3) {
      const top = 16 + droop + Math.abs(((x - x0) % 6) - 3) * 0.3
      p.rect(x, top, 1, 47 - top, (px, py) => rampDither(RUST, 0.55 - (px % 2) * 0.1 + (noise(px, py, 4) - 0.5) * 0.4, px, py))
      p.poly([[x - 1, top + 1], [x, top - 3], [x + 2, top + 1]], RUST[4]!)
    }
    p.rect(x0, 26 + droop, x1 - x0 + 1, 2, RUST[2]!)
    p.rect(x0, 40 + droop / 2, x1 - x0 + 1, 2, RUST[1]!)
  }
  bars(16, 30, 0)
  bars(34, 47, 2)
  p.rect(30, 24, 4, 10, IRON[2]!)
  p.set(31, 29, '#e8b83a')
  // arch frame, crooked, with a blank plaque hanging
  p.line(14, 8, 22, 3, IRON[3]!, 1.5)
  p.line(22, 3, 32, 1, IRON[3]!, 1.5)
  p.line(32, 1, 42, 3, IRON[3]!, 1.5)
  p.line(42, 3, 50, 9, IRON[2]!, 1.5)
  for (let x = 18; x <= 46; x += 4) p.set(x, 2 + Math.abs(x - 32) * 0.15, IRON[4]!)
  p.line(26, 4, 26, 9, IRON[3]!, 1)
  p.line(38, 4, 38, 8, IRON[3]!, 1)
  p.poly([[24, 9], [40, 8], [41, 16], [25, 17]], (x, y, u) => rampDither(RUST, 0.5 - u * 0.2, x, y))
  p.poly([[26, 11], [38, 10], [39, 15], [27, 16]], (x, y) => rampDither(IRON, 0.35, x, y))
  p.outline(0.5)
  return p
}
export const manorGate: PixelSprite = spriteFrom([gateFrame()], 1000)

function statueFrame(): Paint {
  const p = new Paint(20, 36)
  const S = (x: number, y: number, u: number, v = 0): Hex => rampDither(GREY, 0.85 - u * 0.5 - v * 0.2 + (smooth(x / 2, y / 2, 2) - 0.5) * 0.3, x, y)
  // plinth
  p.rect(2, 29, 16, 7, (x, y, u) => S(x, y, u))
  p.rect(1, 27, 18, 3, (x, y, u) => S(x, y, u, -0.2))
  p.rect(4, 31, 12, 1, GREY[1]!)
  // wings behind
  p.poly([[2, 27], [-1, 14], [1, 4], [6, 8], [8, 27]], (x, y, u) => S(x, y, u + 0.25))
  p.poly([[18, 27], [21, 14], [19, 4], [14, 8], [12, 27]], (x, y, u) => S(x, y, u + 0.55, 0.1))
  for (let k = 0; k < 4; k++) { p.line(2 + k, 8 + k * 3, 3 + k, 24, GREY[1]!, 1); p.line(18 - k, 8 + k * 3, 17 - k, 24, GREY[1]!, 1) }
  // robe
  p.poly([[4, 28], [16, 28], [13, 16], [7, 16]], (x, y, u, v) => S(x, y, u, v))
  // arms/hands over the face, head bowed
  p.ellipse(10, 11, 3.6, 4, (x, y, u, v) => S(x, y, (u + 1) / 2, (v + 1) / 2))
  p.ellipse(10, 12, 3.2, 2.2, (x, y, u) => S(x, y, (u + 1) / 2 + 0.1, 0.3))
  p.line(7, 16, 8, 11, GREY[2]!, 2)
  p.line(13, 16, 12, 11, GREY[1]!, 2)
  // tear streaks and moss
  p.line(8, 12, 8, 17, GREY[0]!, 1)
  p.line(12, 12, 12, 16, GREY[0]!, 1)
  for (let i = 0; i < 20; i++) {
    const x = 1 + Math.floor(noise(i, 1, 9) * 18)
    const y = 8 + Math.floor(noise(i, 2, 9) * 27)
    if (p.solid(x, y) && (y > 26 || i % 3 === 0)) p.set(x, y, MOSSY[1 + (i % 3)]!)
  }
  p.setFine(14, 12, '#d0d4da')
  p.outline(0.5)
  return p
}
export const ghostStatue: PixelSprite = spriteFrom([statueFrame()], 1000)

function ghostFrame(t: number): Paint {
  const p = new Paint(20, 24)
  const bob = [0, 1, 2, 1][t]!
  const top = 3 + bob
  const w = (y: number): number => {
    const v = (y - top) / 17
    return v < 0.3 ? 5.2 * Math.sqrt(Math.max(0, 1 - ((0.3 - v) / 0.3) ** 2)) : 5.2 + (v - 0.3) * 1.5
  }
  for (let y = top; y < top + 18; y++) {
    const half = w(y)
    const wave = y > top + 13 ? Math.sin((y - top) * 0.9 + t * 1.57) * 1.2 : 0
    p.rect(10 - half + wave, y, half * 2, 1, (x, yy, u) => rampDither(GHOSTLY, 0.85 - u * 0.35 - (y - top) / 40, x, yy))
  }
  // scalloped hem
  for (let i = 0; i < 4; i++) {
    const x = 5 + i * 3.4
    p.ellipse(x + 1.5, top + 18 - (i % 2) * 1 + ((i + t) % 2) * 0.6, 1.9, 1.7, (x2, y2, u) => rampDither(GHOSTLY, 0.65 - u * 0.2, x2, y2))
  }
  // arms
  const wave = t >= 2
  p.ellipse(4, top + 10 + (wave ? -1 : 1), 2, 1.4, (x, y) => rampDither(GHOSTLY, 0.7, x, y))
  p.ellipse(16, top + 10 + (wave ? -5 + (t === 3 ? 1 : 0) : 1), 2, 1.5, (x, y) => rampDither(GHOSTLY, 0.7, x, y))
  // face
  p.ellipse(7.5, top + 7, 1.2, 1.8, '#1b2a4e')
  p.ellipse(12.5, top + 7, 1.2, 1.8, '#1b2a4e')
  p.setFine(14, top * 2 + 12, '#ffffff')
  p.setFine(24, top * 2 + 12, '#ffffff')
  p.ellipse(10, top + 11, 1.4, 1.1, '#1b2a4e')
  p.set(5, top + 9, '#f0b8d0')
  p.set(14, top + 9, '#f0b8d0')
  p.outline(0.5, '#8fb2de')
  return p
}
export const ghost: PixelSprite = spriteFrom([0, 1, 2, 3].map(ghostFrame), 240)

function fountainFrame(): Paint {
  const p = new Paint(40, 32)
  const S = (x: number, y: number, u: number, v = 0): Hex => rampDither(GREY, 0.82 - u * 0.4 - v * 0.2 + (smooth(x / 2, y / 2, 5) - 0.5) * 0.35, x, y)
  p.ellipse(20, 23, 19, 9, (x, y, u) => S(x, y, (u + 1) / 2))
  p.rect(1, 20, 38, 3, (x, y, u) => S(x, y, u))
  p.ellipse(20, 20, 19, 9, (x, y, u, v) => S(x, y, (u + 1) / 2, (v + 1) / 2 * 0.3 - 0.1))
  // dry bowl floor
  p.ellipse(20, 20.5, 15, 6.5, (x, y, u, v) => rampDither(['#2a2a32', '#3e3e48', '#54545e'], 0.45 - v * 0.2 - u * 0.1 + (noise(x, y, 3) - 0.5) * 0.3, x, y))
  // central pillar and cracked upper bowl
  p.rect(17, 7, 6, 14, (x, y, u) => S(x, y, u))
  p.ellipse(20, 10, 9, 3.4, (x, y, u, v) => S(x, y, (u + 1) / 2, (v + 1) / 2 * 0.2))
  p.ellipse(20, 10.4, 6.5, 2, (x, y) => rampDither(['#2a2a32', '#3e3e48'], 0.4, x, y))
  p.poly([[17, 7], [20, 1], [23, 7]], (x, y, u) => S(x, y, u))
  p.poly([[19, 3], [21, 3], [20, 7]], '#15151c')
  // cracks
  p.line(5, 18, 11, 24, GREY[0]!, 1)
  p.line(34, 20, 30, 28, GREY[0]!, 1)
  p.line(20, 11, 18, 19, GREY[0]!, 1)
  // dead leaves and moss
  const LEAVES = ['#6a3a14', '#8a4e1a', '#a8661f', '#c48a2c']
  for (let i = 0; i < 16; i++) {
    const x = 7 + Math.floor(noise(i, 3, 4) * 26)
    const y = 16 + Math.floor(noise(i, 5, 4) * 8)
    p.rect(x, y, 2, 1, LEAVES[i % 4]!)
    if (i % 3 === 0) p.set(x + 1, y + 1, LEAVES[(i + 1) % 4]!)
  }
  for (let i = 0; i < 14; i++) {
    const x = 2 + Math.floor(noise(i, 7, 4) * 36)
    const y = 21 + Math.floor(noise(i, 9, 4) * 10)
    if (p.solid(x, y)) p.set(x, y, MOSSY[1 + (i % 3)]!)
  }
  p.outline(0.5)
  return p
}
export const deadFountain: PixelSprite = spriteFrom([fountainFrame()], 1000)

function pumpkinFrame(t: number): Paint {
  const p = new Paint(24, 16)
  const pump = (cx: number, by: number, rx: number, ry: number, face: number): void => {
    const cy = by - ry
    p.rect(cx - 1, cy - ry - 2, 3, 3, ['#3b5a22'].map((c) => c)[0]!)
    p.set(cx + 1, cy - ry - 3, '#4f7a2c')
    p.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
      const rib = Math.abs(Math.sin(u * 3.2))
      return rampDither(PUMPKIN, 0.62 - u * 0.3 - v * 0.25 - rib * 0.18 + (u < -0.3 && v < 0 ? 0.12 : 0), x, y)
    })
    const on = (t + face) % 2 === 0
    const glow = on ? CAND[3]! : CAND[2]!
    // carved face
    p.poly([[cx - rx * 0.6, cy - ry * 0.1], [cx - rx * 0.25, cy - ry * 0.5], [cx - rx * 0.1, cy - ry * 0.05]], glow)
    p.poly([[cx + rx * 0.6, cy - ry * 0.1], [cx + rx * 0.25, cy - ry * 0.5], [cx + rx * 0.1, cy - ry * 0.05]], glow)
    p.rect(cx - rx * 0.5, cy + ry * 0.3, rx, 1.5, glow)
    p.rect(cx - rx * 0.25, cy + ry * 0.3, 1, 1, PUMPKIN[1]!)
    p.rect(cx + rx * 0.25, cy + ry * 0.3, 1, 1, PUMPKIN[1]!)
    p.rect(cx - rx * 0.5, cy + ry * 0.3 + 1, 1, 1, CAND[1]!)
  }
  pump(8, 15, 7, 5.5, 0)
  pump(18, 15, 5, 4, 1)
  p.outline(0.5)
  return p
}
export const jackOLanterns: PixelSprite = spriteFrom([0, 1].map(pumpkinFrame), 450)

export const witchwoodSprites = { grandWitchHouse, cauldronWell, floatingCandles, potionGarden, glowMushrooms, broomRack, crystalBall, spellCircle, grandManor, manorGate, ghostStatue, ghost, deadFountain, jackOLanterns }
