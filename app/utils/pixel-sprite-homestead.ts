/**
 * The player's homestead: a cozy Stardew-style farm. Farmhouse, barn, silo,
 * coop, tilled soil and six crops, plus the little props that make a farm
 * feel lived in. Painted in code with pixel-paint, lit from the top left.
 *
 * Art is painted at 16 px per tile and exported at 2x.
 */
import { Paint, mix, noise, ramp, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Palettes and helpers                                                */
/* ------------------------------------------------------------------ */

type Ramp = readonly Hex[]

const SIDING: Ramp = ['#5e3f27', '#84603c', '#b08650', '#d2aa70', '#ead09c']
const TIMBER: Ramp = ['#2c1a10', '#43291a', '#5d3a24', '#7a4e30', '#97663c']
const PLANK: Ramp = ['#43281a', '#63402a', '#855a38', '#a8794a', '#c79862']
const SHINGLE: Ramp = ['#3d1c17', '#5f2a21', '#823a2b', '#a54c35', '#c46440']
const BARN_RED: Ramp = ['#46121a', '#701c20', '#9b2a27', '#c03a2f', '#dc5a40']
const SLATE: Ramp = ['#2d2e3a', '#43465a', '#5c6078', '#777b92', '#9498ac']
const TRIM: Ramp = ['#8e93a4', '#bcc0cb', '#e2e2e2', '#f6f3ea', '#ffffff']
const STONE: Ramp = ['#43434a', '#615f63', '#83807c', '#a29e94', '#c2bcac']
const STRAW: Ramp = ['#7c5018', '#aa7a26', '#d4a63a', '#efca58', '#fbe58a']
const LEAF: Ramp = ['#1c4220', '#2c6228', '#3f8434', '#5aa642', '#86c85a']
const SOIL: Ramp = ['#2c1a12', '#43291b', '#5a3a25', '#74502f', '#8d6a40']
const BRICK: Ramp = ['#4a1f1a', '#733028', '#9a4434', '#bb5c42', '#d27b58']
const TERRA: Ramp = ['#6e2c1a', '#964124', '#bc5a30', '#d9784a', '#ee9a66']

/** Lit-from-top-left shade of a ramp for a pixel at (u, v) of its shape. */
function lit(r: Ramp, base: number, u: number, v: number, x: number, y: number, grain = 0): Hex {
  return rampDither(r, base + (0.5 - u) * 0.18 + (0.5 - v) * 0.14 + (noise(x, y, 5) - 0.5) * grain, x, y)
}

/** A run of boards, horizontal (clapboard) or vertical, with seams. */
function boards(p: Paint, x: number, y: number, w: number, h: number, r: Ramp, o: { vertical?: boolean; step?: number; base?: number; seed?: number } = {}): void {
  const step = o.step ?? 3
  const base = o.base ?? 0.55
  const seed = o.seed ?? 1
  p.rect(x, y, w, h, (px, py, u, v) => {
    const k = o.vertical ? px - x : py - y
    const m = ((k % step) + step) % step
    let t = base + (0.5 - u) * 0.16 + (0.5 - v) * 0.14 + (noise(px, py, seed) - 0.5) * 0.1
    t += (noise(Math.floor(k / step), 7, seed) - 0.5) * 0.16
    if (m === step - 1) t -= 0.34
    else if (m === 0) t += 0.1
    return rampDither(r, t, px, py)
  })
}

/** Scalloped shingles over a polygon. */
function shingles(p: Paint, pts: ReadonlyArray<readonly [number, number]>, r: Ramp, base = 0.55, row = 3, seed = 2): void {
  p.poly(pts, (px, py, u, v) => {
    const ri = Math.floor(py / row)
    const off = (ri % 2) * 2
    const m = ((py % row) + row) % row
    const cx = (((px + off) % 4) + 4) % 4
    let t = base + (0.5 - u) * 0.16 + (0.5 - v) * 0.08 + (noise(Math.floor((px + off) / 4), ri, seed) - 0.5) * 0.28
    if (m === row - 1) t -= 0.3
    else if (m === 0) t += 0.1
    if (cx === 3) t -= 0.12
    return rampDither(r, t, px, py)
  })
}

/** A framed window, glass lit warm from inside. */
function windowPane(p: Paint, x: number, y: number, w: number, h: number, glow = true): void {
  p.rect(x - 1, y - 1, w + 2, h + 2, (px, py) => ramp(TRIM, 0.7 - (px - x) * 0.01 - (py - y) * 0.01))
  p.rect(x, y, w, h, (px, py, u, v) => {
    if (glow) return rampDither(['#e0902c', '#f8bc48', '#ffd878', '#fff0b0'], 0.75 - v * 0.55 - u * 0.1 + (noise(px, py, 2) - 0.5) * 0.1, px, py)
    return rampDither(['#3c607c', '#5a8aa8', '#8cc0d4', '#c4e8f0'], 0.7 - v * 0.5 - u * 0.2, px, py)
  })
  p.rect(x + Math.floor(w / 2), y, 1, h, ramp(TRIM, 0.5))
  p.rect(x, y + Math.floor(h / 2), w, 1, ramp(TRIM, 0.5))
  p.rect(x - 2, y + h + 1, w + 4, 1, ramp(TRIM, 0.3))
}

function stoneBlock(p: Paint, x: number, y: number, w: number, h: number, seed: number, cw = 5, ch = 3): void {
  p.rect(x, y, w, h, (px, py, u, v) => {
    const ri = Math.floor((py - y) / ch)
    const off = (ri % 2) * Math.floor(cw / 2)
    const cx = (px - x + off) % cw
    const cy = (py - y) % ch
    let t = 0.5 + (0.5 - u) * 0.18 + (0.5 - v) * 0.1 + (noise(Math.floor((px - x + off) / cw), ri, seed) - 0.5) * 0.35
    if (cy === ch - 1 || cx === cw - 1) t -= 0.32
    else if (cy === 0) t += 0.1
    return rampDither(STONE, t, px, py)
  })
}

/* ------------------------------------------------------------------ */
/* Farmhouse 80x80                                                     */
/* ------------------------------------------------------------------ */

function rockingChair(p: Paint, x: number, y: number): void {
  // legs and rockers
  p.line(x + 1, y + 9, x + 1, y + 10, ramp(PLANK, 0.3))
  p.line(x + 7, y + 9, x + 7, y + 10, ramp(PLANK, 0.3))
  p.line(x - 1, y + 12, x + 9, y + 12, ramp(PLANK, 0.2))
  p.setFine((x - 1) * 2, y * 2 + 23, ramp(PLANK, 0.2))
  // back slats
  p.rect(x + 1, y, 1, 8, ramp(PLANK, 0.7))
  p.rect(x + 6, y, 1, 8, ramp(PLANK, 0.45))
  p.rect(x + 2, y + 1, 4, 1, ramp(PLANK, 0.6))
  p.rect(x + 2, y + 3, 4, 1, ramp(PLANK, 0.5))
  // seat and cushion
  p.rect(x, y + 7, 9, 2, (px, py, u) => ramp(PLANK, 0.75 - u * 0.3))
  p.rect(x + 1, y + 5, 6, 2, (px, py, u) => mix('#c8483a', '#8c2a2c', u * 0.7))
  p.rect(x + 8, y + 5, 1, 4, ramp(PLANK, 0.35))
}

function pottedPlant(p: Paint, x: number, y: number, bloom: Hex): void {
  p.poly([[x, y + 4], [x + 6, y + 4], [x + 5, y + 8], [x + 1, y + 8]], (px, py, u, v) => lit(TERRA, 0.6, u, v, px, py))
  p.rect(x - 1, y + 3, 8, 2, (px, py, u) => ramp(TERRA, 0.75 - u * 0.3))
  p.ellipse(x + 3, y + 1.5, 4, 3.2, (px, py, u, v) => lit(LEAF, 0.55, (u + 1) / 2, (v + 1) / 2, px, py, 0.4))
  for (const [dx, dy] of [[1, 0], [4, -1], [5, 2], [2, 2]] as const) p.set(x + dx, y + dy, bloom)
  p.setFine((x + 1) * 2, y * 2, shade(bloom, 1.4))
}

function farmhouseFrame(f: number): Paint {
  const p = new Paint(80, 80)
  // stone foundation
  stoneBlock(p, 4, 71, 72, 5, 3)
  // lower and upper walls
  boards(p, 5, 52, 70, 20, SIDING, { step: 3, seed: 3 })
  boards(p, 7, 33, 66, 20, SIDING, { step: 3, seed: 4 })
  // belt beam and corner posts
  boards(p, 5, 51, 70, 3, TIMBER, { step: 3, base: 0.6, seed: 8 })
  for (const x of [5, 72]) boards(p, x, 52, 3, 19, TIMBER, { vertical: true, step: 3, base: 0.55, seed: 9 })
  for (const x of [7, 70]) boards(p, x, 33, 3, 19, TIMBER, { vertical: true, step: 3, base: 0.55, seed: 10 })
  // shadow under the porch roof
  p.map((x, y, c) => (x >= 8 && x < 53 && y >= 55 && y < 63 ? shade(c, 0.74 + (y - 55) * 0.025) : c))
  // upper windows with shutters
  for (const wx of [14, 35, 56]) {
    windowPane(p, wx, 38, 10, 11)
    for (const sx of [wx - 4, wx + 11]) boards(p, sx, 37, 3, 13, ['#1f4a44', '#2c6a5e', '#3f8a78', '#58a890'], { vertical: true, step: 3, base: 0.5, seed: 11 })
  }
  // lower right window
  windowPane(p, 58, 57, 10, 11)
  for (const sx of [54, 69]) boards(p, sx, 56, 3, 13, ['#1f4a44', '#2c6a5e', '#3f8a78', '#58a890'], { vertical: true, step: 3, base: 0.5, seed: 12 })
  // door
  boards(p, 25, 56, 11, 18, ['#3a1e14', '#5a2e1e', '#7c4228', '#9a5a34'], { vertical: true, step: 3, base: 0.5, seed: 13 })
  p.rect(25, 56, 11, 1, ramp(TRIM, 0.6))
  p.rect(25, 56, 1, 18, ramp(TRIM, 0.6))
  p.rect(35, 56, 1, 18, ramp(TRIM, 0.35))
  p.rect(28, 58, 5, 4, (px, py, u, v) => rampDither(['#e0902c', '#f8bc48', '#ffd878'], 0.8 - v * 0.5, px, py))
  p.set(33, 66, '#f6d060')
  // main roof, a hip roof seen from the front
  shingles(p, [[0, 37], [10, 14], [70, 14], [80, 37]], SHINGLE, 0.55, 3, 2)
  p.rect(0, 36, 80, 2, (px, py, u) => ramp(SHINGLE, 0.15 + u * -0.05))
  p.rect(0, 37, 80, 1, ramp(SHINGLE, 0.05))
  // ridge cap and eave highlight
  p.rect(10, 13, 60, 2, (px, py, u) => ramp(SHINGLE, 0.9 - u * 0.35))
  p.line(1, 36, 10, 14, ramp(SHINGLE, 0.95))
  // roof dormer
  p.poly([[31, 31], [31, 22], [40, 15], [49, 22], [49, 31]], (px, py, u, v) => lit(SIDING, 0.6, u, v, px, py, 0.1))
  windowPane(p, 35, 23, 10, 7)
  shingles(p, [[28, 23], [40, 12], [52, 23], [49, 23], [40, 15], [31, 23]], SHINGLE, 0.65, 2, 6)
  p.line(28, 23, 40, 12, ramp(SHINGLE, 0.95))
  // porch lean-to roof
  shingles(p, [[2, 58], [8, 47], [52, 47], [58, 58]], SHINGLE, 0.5, 3, 5)
  p.rect(2, 57, 56, 2, (px, py, u) => ramp(SHINGLE, 0.2 + (1 - u) * 0.05))
  p.rect(8, 46, 44, 1, ramp(SHINGLE, 0.95))
  // porch posts and railing
  for (const x of [5, 53]) boards(p, x, 58, 3, 17, ['#6a4a2e', '#9a7448', '#c6a06a', '#e6c898'], { vertical: true, step: 3, base: 0.65, seed: 14 })
  p.rect(5, 65, 19, 1, ramp(TRIM, 0.55))
  p.rect(37, 65, 18, 1, ramp(TRIM, 0.55))
  for (let x = 7; x < 24; x += 3) p.rect(x, 66, 1, 7, ramp(TRIM, 0.6))
  for (let x = 38; x < 53; x += 3) p.rect(x, 66, 1, 7, ramp(TRIM, 0.6))
  // porch deck
  boards(p, 2, 73, 58, 7, PLANK, { step: 2, base: 0.62, seed: 15 })
  p.rect(2, 73, 58, 1, ramp(PLANK, 0.9))
  // steps
  boards(p, 24, 76, 13, 3, PLANK, { step: 3, base: 0.7, seed: 16 })
  // welcome mat
  p.rect(25, 75, 11, 3, (px, py, u, v) => (px === 25 || px === 35 || py === 75 || py === 77 ? '#8c3a2a' : (px + py) % 2 === 0 ? '#d09a46' : '#c0843c'))
  // rocking chair rocks gently, pots
  rockingChair(p, 10 + (f === 1 ? 0 : 0), 62)
  pottedPlant(p, 41, 66, '#f2c640')
  pottedPlant(p, 48, 67, '#e26a8a')
  // chimney
  p.rect(55, 11, 9, 14, (px, py, u, v) => {
    const row = Math.floor((py - 11) / 3)
    const off = (row % 2) * 2
    const m = (px - 55 + off) % 4
    let t = 0.5 + (0.5 - u) * 0.2 + (noise(Math.floor((px - 55 + off) / 4), row, 6) - 0.5) * 0.3
    if ((py - 11) % 3 === 2 || m === 3) t -= 0.3
    return rampDither(BRICK, t, px, py)
  })
  p.rect(54, 9, 11, 3, (px, py, u) => ramp(STONE, 0.75 - u * 0.4))
  p.rect(57, 9, 5, 1, '#2a1c1a')
  // smoke, three frames
  const puffs: Array<Array<[number, number, number]>> = [
    [[59.5, 6.5, 2.4], [61, 3.2, 1.8], [63, 0.8, 1.2]],
    [[60, 6, 2.2], [62.5, 3, 2.2], [60.5, 0.8, 1.5]],
    [[60.5, 6.8, 2.2], [59, 3.4, 1.6], [61.5, 1, 2]],
  ]
  for (const [cx, cy, r] of puffs[f % 3]!) p.ellipse(cx, cy, r * 1.35, r * 1.1, (px, py, u, v) => rampDither(["#9aa0ae", "#c4c8d2", "#eceef2"], 0.72 - u * 0.25 - v * 0.3, px, py))
  p.outline(0.6)
  return p
}

export const farmhouseSprite: PixelSprite = spriteFrom([farmhouseFrame(0), farmhouseFrame(1), farmhouseFrame(2)], 520)
export const farmhouse = farmhouseSprite

/* ------------------------------------------------------------------ */
/* Big barn 96x88                                                      */
/* ------------------------------------------------------------------ */

function bigBarnFrame(f: number): Paint {
  const p = new Paint(96, 88)
  const outline: ReadonlyArray<readonly [number, number]> = [[8, 84], [8, 44], [17, 25], [48, 14], [79, 25], [88, 44], [88, 84]]
  // roof edge, a grey-brown shingle band along the gambrel
  shingles(p, [[3, 46], [13, 21], [48, 8], [83, 21], [93, 46], [88, 44], [79, 25], [48, 14], [17, 25], [8, 44]], SLATE, 0.45, 3, 4)
  // facade
  p.poly(outline, (px, py, u, v) => lit(BARN_RED, 0.55, u, v, px, py, 0.1))
  boards(p, 8, 44, 80, 40, BARN_RED, { vertical: true, step: 4, base: 0.52, seed: 21 })
  p.poly([[8, 44], [17, 25], [48, 14], [79, 25], [88, 44]], (px, py, u, v) => {
    const k = (px - 8) % 4
    let t = 0.52 + (0.5 - u) * 0.16 + (0.5 - v) * 0.12 + (noise(px, py, 21) - 0.5) * 0.1
    if (k === 3) t -= 0.34
    return rampDither(BARN_RED, t, px, py)
  })
  // white trim along the gambrel and corners
  p.line(8, 45, 17, 25, ramp(TRIM, 0.85), 2)
  p.line(17, 25, 48, 14, ramp(TRIM, 0.85), 2)
  p.line(48, 14, 79, 25, ramp(TRIM, 0.55), 2)
  p.line(79, 25, 88, 45, ramp(TRIM, 0.45), 2)
  p.rect(8, 44, 2, 40, ramp(TRIM, 0.85))
  p.rect(86, 44, 2, 40, ramp(TRIM, 0.4))
  p.rect(8, 44, 80, 1, ramp(TRIM, 0.7))
  // hay loft door
  p.rect(39, 24, 18, 19, ramp(TRIM, 0.75))
  p.rect(41, 26, 14, 17, (px, py, u, v) => rampDither(['#241210', '#3a1c16', '#5a2c1e'], 0.6 - v * 0.5, px, py))
  // hay poking out
  for (const [hx, hy, hw] of [[41, 37, 14], [43, 34, 10], [46, 31, 6]] as const) {
    p.rect(hx, hy, hw, 6 - (hy - 31) / 3, (px, py, u, v) => lit(STRAW, 0.65, u, v, px, py, 0.4))
  }
  for (let i = 0; i < 10; i++) {
    const hx = 40 + i * 1.7
    p.line(hx, 43, hx + (noise(i, 1, 4) - 0.5) * 3, 40 + noise(i, 2, 4) * 2, ramp(STRAW, 0.7 + noise(i, 3, 4) * 0.3))
  }
  p.rect(38, 43, 20, 2, ramp(TRIM, 0.5))
  p.rect(37, 23, 22, 2, ramp(TRIM, 0.9))
  // big double doors with X braces
  p.rect(32, 52, 33, 32, ramp(TRIM, 0.8))
  for (const dx of [34, 49]) {
    boards(p, dx, 54, 14, 30, BARN_RED, { vertical: true, step: 3, base: 0.5, seed: 22 })
    p.rect(dx, 54, 14, 1, ramp(BARN_RED, 0.85))
    p.line(dx + 1, 55, dx + 13, 83, ramp(TRIM, 0.78), 1.4)
    p.line(dx + 13, 55, dx + 1, 83, ramp(TRIM, 0.62), 1.4)
    p.rect(dx, 54, 14, 1, ramp(TRIM, 0.8))
    p.rect(dx, 83, 14, 1, ramp(TRIM, 0.5))
    p.rect(dx, 54, 1, 30, ramp(TRIM, 0.8))
    p.rect(dx + 13, 54, 1, 30, ramp(TRIM, 0.5))
  }
  p.rect(48, 54, 2, 30, '#1a0c0a')
  p.rect(46, 66, 1, 4, '#d6b050')
  p.rect(51, 66, 1, 4, '#d6b050')
  // small windows
  for (const wx of [15, 74]) {
    p.rect(wx - 1, 55, 9, 12, ramp(TRIM, 0.8))
    p.rect(wx, 56, 7, 10, (px, py, u, v) => rampDither(['#241816', '#3a2824', '#5a4238'], 0.7 - v * 0.4, px, py))
    p.rect(wx + 3, 56, 1, 10, ramp(TRIM, 0.6))
    p.rect(wx, 60, 7, 1, ramp(TRIM, 0.6))
  }
  // hay bale by the door
  p.rect(70, 74, 13, 10, (px, py, u, v) => lit(STRAW, 0.6, u, v, px, py, 0.3))
  p.rect(70, 78, 13, 1, ramp(STRAW, 0.2))
  p.rect(74, 74, 1, 10, ramp(STRAW, 0.15))
  p.rect(79, 74, 1, 10, ramp(STRAW, 0.15))
  p.rect(70, 74, 13, 1, ramp(STRAW, 0.95))
  // stone foundation
  stoneBlock(p, 6, 84, 84, 4, 6)
  // weathervane
  const swing = f === 0 ? 1 : -1
  p.line(48, 14, 48, 3, '#3a3238', 1)
  p.rect(45, 7, 7, 1, '#5a525a')
  p.rect(47, 6, 3, 3, '#d6b050')
  p.poly([[48 - 5 * swing, 4], [48 + 3 * swing, 3], [48 + 3 * swing, 5]], '#2a2228')
  p.poly([[48 + 4 * swing, 2], [48 + 8 * swing, 4], [48 + 4 * swing, 6]], '#c8483a')
  p.set(48, 1, '#d6b050')
  p.outline(0.55)
  return p
}

export const bigBarnSprite: PixelSprite = spriteFrom([bigBarnFrame(0), bigBarnFrame(1)], 900)
export const bigBarn = bigBarnSprite

/* ------------------------------------------------------------------ */
/* Silo 32x72                                                          */
/* ------------------------------------------------------------------ */

function siloFrame(): Paint {
  const p = new Paint(32, 72)
  const METAL: Ramp = ['#3a4458', '#566478', '#788aa0', '#9cb0c0', '#c4d4de']
  const cyl = (x0: number, x1: number, y0: number, y1: number, r: Ramp, seed: number, vert: boolean): void => {
    p.rect(x0, y0, x1 - x0, y1 - y0, (px, py, u, v) => {
      const d = (u - 0.5) * 2
      let t = 0.78 - (d + 1) * 0.36 + (noise(px, py, seed) - 0.5) * 0.06
      if (vert && (px - x0) % 3 === 2) t -= 0.12
      if (v < 0.04) t -= 0.1
      return rampDither(r, t, px, py)
    })
  }
  // dome cap
  p.ellipse(16, 14, 12, 9.5, (px, py, u, v) => rampDither(METAL, 0.62 - u * 0.3 - v * 0.34, px, py))
  p.rect(4, 14, 24, 4, (px, py, u) => ramp(METAL, 0.2 + (1 - u) * 0.3))
  p.ellipse(16, 4, 2.4, 1.8, (px, py, u, v) => rampDither(STONE, 0.7 - u * 0.3 - v * 0.2, px, py))
  p.line(16, 4, 16, 1, '#3a3238')
  // metal body with hoops
  cyl(4, 28, 14, 54, METAL, 3, true)
  for (const y of [18, 28, 38, 48]) {
    p.rect(4, y, 24, 1, (px, py, u) => ramp(METAL, 0.55 - u * 0.4))
    p.rect(4, y + 1, 24, 1, (px, py, u) => ramp(METAL, 0.12 + (1 - u) * 0.1))
  }
  // ladder up the front
  p.rect(18, 20, 1, 34, '#2a2630')
  p.rect(23, 20, 1, 34, '#2a2630')
  for (let y = 22; y < 54; y += 4) p.rect(18, y, 6, 1, '#4a4650')
  // stone base
  stoneBlock(p, 2, 54, 28, 18, 4, 5, 3)
  p.rect(2, 54, 28, 1, ramp(STONE, 0.95))
  p.rect(13, 60, 8, 12, '#1c1416')
  p.rect(13, 59, 8, 1, ramp(STONE, 0.2))
  p.ellipse(17, 60, 4, 2, '#1c1416')
  p.rect(12, 59, 10, 1, ramp(STONE, 0.15))
  p.outline(0.55)
  return p
}

export const siloSprite: PixelSprite = spriteFrom([siloFrame()], 1000)
export const silo = siloSprite

/* ------------------------------------------------------------------ */
/* Chicken coop 48x40                                                  */
/* ------------------------------------------------------------------ */

function coopFrame(f: number): Paint {
  const p = new Paint(48, 40)
  // stilts
  for (const x of [8, 18, 30]) boards(p, x, 26, 3, 13, PLANK, { vertical: true, step: 3, base: 0.5, seed: 31 })
  p.rect(8, 33, 25, 1, ramp(PLANK, 0.25))
  // dark floor underside
  p.rect(7, 26, 29, 3, ramp(PLANK, 0.1))
  // ramp
  p.poly([[11, 25], [18, 25], [24, 39], [15, 39]], (px, py, u, v) => lit(PLANK, 0.6, u, v, px, py, 0.1))
  for (let y = 28; y < 39; y += 3) p.line(12 + (y - 25) * 0.4, y, 17 + (y - 25) * 0.45, y, ramp(PLANK, 0.2))
  // house walls
  boards(p, 6, 10, 30, 16, ['#6e4a24', '#a06a34', '#d08c44', '#ecae60', '#f8cc88'], { step: 3, base: 0.55, seed: 32 })
  p.rect(6, 25, 30, 1, ramp(PLANK, 0.2))
  // pop door and the chicken
  p.rect(11, 14, 9, 12, ramp(PLANK, 0.85))
  p.rect(12, 15, 7, 11, (px, py, u, v) => rampDither(['#1c100c', '#341c14', '#4e2c1c'], 0.5 - v * 0.2, px, py))
  const bob = f === 1 ? 1 : 0
  // chicken: white body, red comb, yellow beak
  p.ellipse(15.5, 23 + bob, 3.4, 3.2, (px, py, u, v) => rampDither(['#b8b4bc', '#e4e0e4', '#fbfaf8'], 0.75 - u * 0.2 - v * 0.3, px, py))
  p.ellipse(14.5, 19.5 + bob, 2.2, 2.4, (px, py, u, v) => rampDither(['#c4c0c4', '#eceaec', '#ffffff'], 0.8 - u * 0.2 - v * 0.2, px, py))
  p.rect(13, 16.5 + bob, 3, 1, '#d83a3a')
  p.set(14, 16 + bob, '#e24848')
  p.rect(12, 20 + bob, 1, 1, '#f0b030')
  p.set(15, 19 + bob, '#1c1418')
  if (f === 1) p.set(14, 19, '#f0d0d0')
  p.rect(16, 21 + bob, 1, 1, '#d83a3a')
  // gable roof
  shingles(p, [[2, 13], [21, 1], [40, 13]], SHINGLE, 0.5, 3, 7)
  p.rect(2, 12, 38, 2, (px, py, u) => ramp(SHINGLE, 0.22 + (1 - u) * 0.05))
  p.line(2, 13, 21, 1, ramp(SHINGLE, 0.95))
  p.line(21, 1, 40, 13, ramp(SHINGLE, 0.1))
  // little window
  p.rect(24, 15, 7, 6, ramp(PLANK, 0.85))
  p.rect(25, 16, 5, 4, (px, py, u, v) => rampDither(['#e0902c', '#f8bc48', '#ffd878'], 0.8 - v * 0.5, px, py))
  // nesting box with a lid
  boards(p, 35, 15, 10, 11, PLANK, { step: 3, base: 0.6, seed: 33 })
  p.rect(37, 18, 6, 5, (px, py, u, v) => rampDither(['#241410', '#4a2c1c'], 0.5 - v * 0.2, px, py))
  p.rect(36, 22, 8, 2, (px, py, u, v) => lit(STRAW, 0.7, u, v, px, py, 0.5))
  p.poly([[34, 15], [37, 12], [44, 12], [46, 15]], (px, py, u, v) => lit(SHINGLE, 0.6, u, v, px, py))
  p.set(40, 21, '#fbf6e8')
  // straw by the stilts
  for (const [sx, sy] of [[26, 38], [34, 37]] as const) {
    p.line(sx, sy, sx + 2, sy - 1, ramp(STRAW, 0.7))
    p.line(sx + 1, sy, sx + 3, sy, ramp(STRAW, 0.55))
  }
  p.outline(0.55)
  return p
}

export const coopSprite: PixelSprite = spriteFrom([coopFrame(0), coopFrame(1)], 700)
export const coop = coopSprite

/* ------------------------------------------------------------------ */
/* Tilled soil 16x16 (seamless)                                        */
/* ------------------------------------------------------------------ */

function tilledSoilFrame(): Paint {
  const p = new Paint(16, 16)
  p.rect(0, 0, 16, 16, (x, y) => {
    const m = y % 4
    // 0 lit shoulder, 1 ridge top, 2 ridge side, 3 furrow
    let t = [0.78, 0.62, 0.42, 0.08][m]!
    t += (noise(x % 16, y % 16, 11) - 0.5) * 0.22
    if (noise((x + 5) % 16, y % 16, 12) > 0.93) t += 0.35
    return rampDither(SOIL, t, x, y)
  })
  // a few crumbs at native resolution
  for (const [x, y] of [[3, 1], [9, 5], [13, 2], [6, 9], [1, 13], [11, 14]] as const) p.setFine(x * 2 + 1, y * 2, SOIL[4]!)
  for (const [x, y] of [[5, 3], [12, 7], [2, 11], [8, 15]] as const) p.setFine(x * 2, y * 2 + 1, SOIL[0]!)
  return p
}

export const tilledSoilSprite: PixelSprite = spriteFrom([tilledSoilFrame()], 1000)
export const tilledSoil = tilledSoilSprite

/* ------------------------------------------------------------------ */
/* Crops 16x24                                                         */
/* ------------------------------------------------------------------ */

const GOLD: Ramp = ['#8a5c14', '#b8841f', '#dcaa32', '#f2cc54', '#fde68c']
const STEM: Ramp = ['#2c5a22', '#437a2c', '#62a03c', '#8cc858']
const PUMP: Ramp = ['#8a2c10', '#b84a14', '#dc6a1a', '#f2902c', '#ffb85a']
const CORN: Ramp = ['#a07a14', '#d2a824', '#f2cc3c', '#fde872']

function blades(p: Paint, x: number, y: number, n: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const bx = x + (noise(i, 1, seed) - 0.5) * 8
    p.line(bx, y, bx + (noise(i, 2, seed) - 0.5) * 3, y - 2 - noise(i, 3, seed) * 2, ramp(STEM, 0.5 + noise(i, 4, seed) * 0.4))
  }
}

function wheatFrame(f: number): Paint {
  const p = new Paint(16, 24)
  const sway = f === 1 ? 1 : 0
  const stalks: Array<[number, number, number]> = [[3, 6, -1.2], [5.5, 3.5, -0.5], [8, 2, 0], [10.5, 4, 0.5], [13, 7, 1.2], [7, 7, -0.2], [11.5, 8, 0.7]]
  for (const [bx, ty, lean] of stalks) {
    const tx = bx + lean + sway * (1 - ty / 14) * 1.2
    p.line(bx, 23, tx, ty + 3, (px, py, t) => ramp(['#6a8c34', '#a8a838', '#d8b848'], 0.2 + t * 0.55), 1)
  }
  blades(p, 8, 23, 9, 2)
  for (const [bx, ty, lean] of stalks) {
    const tx = bx + lean + sway * (1 - ty / 14) * 1.2
    p.ellipse(tx + 0.5, ty + 2, 1.6, 3.6, (px, py, u, v) => {
      const row = Math.floor((v + 1) * 3)
      return rampDither(GOLD, 0.72 - u * 0.3 - v * 0.08 + (row % 2 === 0 ? 0.08 : -0.08), px, py)
    })
    p.setFine(Math.round((tx + 0.5) * 2) - 1, ty * 2 - 4, GOLD[2]!)
    p.setFine(Math.round((tx + 0.5) * 2), ty * 2 - 6, GOLD[3]!)
    p.setFine(Math.round((tx + 0.5) * 2) + 1, ty * 2 - 5, GOLD[1]!)
  }
  p.outline(0.62)
  return p
}

function cornFrame(f: number): Paint {
  const p = new Paint(16, 24)
  const sw = f === 1 ? 1 : 0
  const stalk = (bx: number, top: number, lean: number, flip: number): void => {
    const tx = bx + lean + sw * 0.9
    const at = (y: number): number => bx + (tx - bx) * ((23 - y) / (23 - top)) ** 1.5
    p.line(bx, 23, tx, top, (px, py, t) => ramp(STEM, 0.7 - t * 0.25), 2)
    // long drooping leaves, alternating sides
    let side = flip
    for (let ly = top + 5; ly < 21; ly += 4) {
      const sx = at(ly)
      const len = 6.5 - (ly - top) * 0.05
      p.poly([[sx, ly], [sx + side * len * 0.45, ly - 2.2], [sx + side * len, ly + 2.4 + sw * 0.6], [sx + side * len * 0.5, ly + 0.2]], (px, py, u, v) => lit(STEM, 0.62, side > 0 ? u : 1 - u, v, px, py, 0.1))
      p.line(sx, ly, sx + side * len * 0.9, ly + 1.6 + sw * 0.4, ramp(STEM, 0.95))
      side = -side
    }
    // tassel
    for (let k = -2; k <= 2; k++) p.line(tx, top + 1.5, tx + k * 1.1, top - 0.6 - (2 - Math.abs(k)) * 0.5, ramp(CORN, 0.4 + (k + 2) * 0.1))
    // a husked cob, kernels showing at the tip
    const cy = top + 10
    const cx = at(cy) + flip * 2.4
    p.ellipse(cx, cy + 2.2, 1.7, 3.6, (px, py, u, v) => rampDither(CORN, 0.78 - u * 0.25 - v * 0.2, px, py))
    p.poly([[cx - 2, cy + 6.5], [cx - 1.8, cy + 1.8], [cx, cy + 3], [cx + 1.8, cy + 1.8], [cx + 2, cy + 6.5]], (px, py, u, v) => lit(STEM, 0.7, u, v, px, py, 0.1))
    p.set(cx, cy - 0.5, ramp(CORN, 0.9))
    p.setFine(Math.round(cx * 2), Math.round(cy * 2 - 3), '#a07a14')
  }
  stalk(5, 1, -0.4, 1)
  stalk(11, 4, 0.5, -1)
  blades(p, 8, 23, 7, 3)
  p.outline(0.6)
  return p
}

function pumpkinFrame(f: number): Paint {
  const p = new Paint(16, 24)
  const sw = f === 1 ? 1 : 0
  // vine
  p.line(2, 21, 6, 18, ramp(STEM, 0.5), 1)
  p.line(10, 17, 14, 21, ramp(STEM, 0.5), 1)
  // leaves
  for (const [lx, ly] of [[2.5, 18 + sw * 0.5], [13.5, 17.5 - sw * 0.5], [9, 11]] as const) {
    p.ellipse(lx, ly, 3, 2.4, (px, py, u, v) => lit(STEM, 0.65, (u + 1) / 2, (v + 1) / 2, px, py, 0.2))
    p.line(lx - 2, ly + 0.5, lx + 2, ly - 0.5, ramp(STEM, 0.2))
  }
  // fat ribbed pumpkin
  p.ellipse(8, 17, 7, 5.6, (px, py, u, v) => {
    const rib = Math.abs(Math.sin(u * 3.2 + 0.2))
    return rampDither(PUMP, 0.78 - u * 0.22 - v * 0.34 - (1 - rib) * 0.3, px, py)
  })
  p.ellipse(8, 17.5, 1.1, 5, (px, py, u, v) => rampDither(PUMP, 0.35 - u * 0.1, px, py))
  p.ellipse(3.8, 17.2, 0.6, 4, (px, py) => rampDither(PUMP, 0.38, px, py))
  p.ellipse(12.2, 17.2, 0.6, 4, (px, py) => rampDither(PUMP, 0.2, px, py))
  p.setFine(8, 28, PUMP[4]!)
  p.setFine(9, 29, PUMP[4]!)
  p.setFine(7, 30, PUMP[4]!)
  // stem and curl
  p.rect(7, 10, 2, 3, (px, py, u) => ramp(STEM, 0.4 + (1 - u) * 0.3))
  p.set(9 + sw, 9, ramp(STEM, 0.75))
  p.line(9, 11, 11 + sw, 9, ramp(STEM, 0.65), 1)
  p.outline(0.58)
  return p
}

function carrotFrame(f: number): Paint {
  const p = new Paint(16, 24)
  const sw = f === 1 ? 1 : 0
  // feathery tops
  const tops: Array<[number, number]> = [[4, 11], [8, 7], [12, 11], [6, 9], [10, 9]]
  for (const [bx, top] of tops) {
    const tx = bx + (bx - 8) * 0.25 + sw * 0.8
    for (let k = -2; k <= 2; k++) {
      p.line(bx, 19, tx + k * 1.3, top + Math.abs(k) * 1.4, ramp(STEM, 0.5 + (k + 2) * 0.1 - Math.abs(k) * 0.05), 1)
    }
    p.ellipse(tx, top + 1.5, 2.4, 2.4, (px, py, u, v) => lit(STEM, 0.62, (u + 1) / 2, (v + 1) / 2, px, py, 0.4))
  }
  // orange shoulders in the soil
  for (const sx of [4, 8, 12]) {
    p.ellipse(sx, 20.5, 2.5, 2.3, (px, py, u, v) => rampDither(['#a8420e', '#d2641c', '#f08a2c', '#ffae4c'], 0.72 - u * 0.25 - v * 0.3, px, py))
    p.set(sx, 19, '#79a838')
  }
  p.rect(2, 22, 12, 2, null)
  p.outline(0.6)
  return p
}

function sunflowerFrame(f: number): Paint {
  const p = new Paint(16, 24)
  const sw = f === 1 ? 1 : 0
  const hx = 8 + sw * 0.8
  // stalk
  p.line(8, 23, hx, 12, (px, py, t) => ramp(STEM, 0.6 - t * 0.2), 1.4)
  // leaves
  for (const [ly, dir] of [[20, -1], [17, 1], [14, -1]] as const) {
    const ex = 8 + dir * 6
    p.poly([[8, ly], [8 + dir * 3, ly - 2.4], [ex, ly + 1], [8 + dir * 3, ly + 1.2]], (px, py, u, v) => lit(STEM, 0.6, dir > 0 ? u : 1 - u, v, px, py, 0.1))
    p.line(8, ly, ex, ly + 0.5, ramp(STEM, 0.92))
  }
  // head: petals ring then seeds
  p.ellipse(hx, 7, 7.6, 7.2, (px, py, u, v) => {
    const a = Math.atan2(v, u)
    const pet = (Math.floor((a + Math.PI) / (Math.PI * 2) * 14) % 2 === 0)
    return rampDither(['#c27a10', '#e8a416', '#fcc82c', '#ffe46a'], 0.66 + (pet ? 0.1 : -0.06) - u * 0.2 - v * 0.2, px, py)
  })
  p.ellipse(hx, 7, 4.3, 4.1, (px, py, u, v) => {
    const t = 0.42 - u * 0.2 - v * 0.26 + (noise(px, py, 8) - 0.5) * 0.25
    return rampDither(['#241208', '#3e2210', '#5e3818', '#7a4e22'], t + 0.2, px, py)
  })
  for (const [dx, dy] of [[-1, -1], [1, 0], [0, 1], [-2, 1], [2, -1]] as const) p.setFine(Math.round(hx * 2) + dx * 2, 14 + dy * 2, '#a8742c')
  p.outline(0.58)
  return p
}

function cabbageFrame(f: number): Paint {
  const p = new Paint(16, 24)
  const sw = f === 1 ? 0.5 : 0
  const head = (cx: number, cy: number, r: number): void => {
    // outer leaves
    p.ellipse(cx, cy + 1, r + 1.7, r * 0.78 + 1.2, (px, py, u, v) => rampDither(['#1f5a2c', '#2e7a38', '#46a048', '#6cc060'], 0.5 - u * 0.2 - v * 0.2 + (Math.sin(Math.atan2(v, u) * 5) > 0.2 ? 0.1 : -0.04), px, py))
    // tight inner head
    p.ellipse(cx - 0.2, cy, r - 0.4, r * 0.82, (px, py, u, v) => {
      const swirl = Math.sin((u * 3 + v * 2.2) * 2.4) > 0.5
      return rampDither(['#4c9a50', '#7cc070', '#a8dc90', '#d8f2c0'], 0.7 - u * 0.3 - v * 0.34 + (swirl ? -0.12 : 0.04), px, py)
    })
    p.line(cx - r + 1, cy + 0.5, cx + 0.5, cy - r * 0.5, ramp(['#3a8a48', '#e8f6d8'], 0.9))
  }
  head(8, 17, 5.2)
  head(3.4, 20.5 + sw, 3.4)
  head(13.2, 20.5 - sw, 3.4)
  p.outline(0.56)
  return p
}

export const wheatCropSprite: PixelSprite = spriteFrom([wheatFrame(0), wheatFrame(1)], 700)
export const cornCropSprite: PixelSprite = spriteFrom([cornFrame(0), cornFrame(1)], 800)
export const pumpkinCropSprite: PixelSprite = spriteFrom([pumpkinFrame(0), pumpkinFrame(1)], 900)
export const carrotCropSprite: PixelSprite = spriteFrom([carrotFrame(0), carrotFrame(1)], 760)
export const sunflowerCropSprite: PixelSprite = spriteFrom([sunflowerFrame(0), sunflowerFrame(1)], 850)
export const cabbageCropSprite: PixelSprite = spriteFrom([cabbageFrame(0), cabbageFrame(1)], 950)
export const wheatCrop = wheatCropSprite
export const cornCrop = cornCropSprite
export const pumpkinCrop = pumpkinCropSprite
export const carrotCrop = carrotCropSprite
export const sunflowerCrop = sunflowerCropSprite
export const cabbageCrop = cabbageCropSprite

/* ------------------------------------------------------------------ */
/* Apple tree 40x56                                                    */
/* ------------------------------------------------------------------ */

function appleTreeFrame(): Paint {
  const p = new Paint(40, 56)
  // trunk
  p.poly([[16, 36], [24, 36], [25, 50], [28, 55], [12, 55], [15, 50]], (px, py, u, v) => {
    const bark = (px + Math.floor(py / 4)) % 3 === 0 ? -0.14 : 0
    return rampDither(['#2c1a10', '#4a2e1c', '#6a4428', '#8a5e38'], 0.72 - u * 0.5 - v * 0.08 + bark + (noise(px, py, 4) - 0.5) * 0.1, px, py)
  })
  p.line(19, 38, 12, 30, ramp(PLANK, 0.3), 2.4)
  p.line(21, 38, 29, 29, ramp(PLANK, 0.2), 2.4)
  // canopy blobs
  const blobs: Array<[number, number, number, number]> = [[20, 24, 16, 11], [10, 20, 10, 9], [30, 20, 10, 9], [20, 11, 12, 9], [12, 30, 9, 6], [29, 30, 9, 6], [20, 33, 11, 5]]
  for (const [cx, cy, rx, ry] of blobs) {
    p.ellipse(cx, cy, rx, ry, (px, py, u, v) => {
      const clump = smooth(px / 2.4, py / 2.2, 9)
      return rampDither(LEAF, 0.62 - u * 0.3 - v * 0.34 + (clump - 0.5) * 0.4, px, py)
    })
  }
  // leaf clump highlights on the lit side
  for (let i = 0; i < 26; i++) {
    const a = noise(i, 1, 6) * 6.28
    const rr = 6 + noise(i, 2, 6) * 10
    const x = 20 + Math.cos(a) * rr * 1.3
    const y = 19 + Math.sin(a) * rr * 0.7
    if (x < 6 || x > 34) continue
    p.ellipse(x - 1, y - 1, 1.6, 1.2, (px, py) => rampDither(LEAF, 0.85, px, py))
  }
  // dark gaps under the clumps
  for (let i = 0; i < 18; i++) {
    const x = 6 + noise(i, 3, 6) * 28
    const y = 14 + noise(i, 4, 6) * 20
    if (p.solid(x, y)) p.set(x, y, LEAF[0]!)
  }
  // apples
  const apples: Array<[number, number]> = [[9, 21], [15, 14], [23, 17], [30, 23], [13, 28], [21, 26], [27, 12], [33, 30], [18, 33], [8, 31], [26, 32], [20, 8], [5, 25]]
  for (const [ax, ay] of apples) {
    p.ellipse(ax + 0.5, ay + 0.5, 2, 2, (px, py, u, v) => (u + v < -0.7 ? '#f26c5a' : u + v > 0.7 ? '#8a1820' : '#d02a2a'))
    p.setFine(ax * 2 - 1, ay * 2 - 1, '#ffc0b0')
    p.setFine(ax * 2 + 1, ay * 2 - 3, '#2c5a22')
  }
  // fallen apples
  for (const [ax, ay] of [[9, 54], [32, 53]] as const) {
    p.ellipse(ax + 0.5, ay + 0.5, 1.8, 1.6, (px, py, u, v) => (u + v < -0.6 ? '#f26c5a' : u + v > 0.6 ? '#8a1820' : '#d02a2a'))
  }
  p.outline(0.5)
  return p
}

export const appleTreeSprite: PixelSprite = spriteFrom([appleTreeFrame()], 1000)
export const appleTree = appleTreeSprite

/* ------------------------------------------------------------------ */
/* Beehive 16x22                                                       */
/* ------------------------------------------------------------------ */

function beehiveFrame(f: number): Paint {
  const p = new Paint(16, 22)
  // stand
  for (const x of [3, 11]) boards(p, x, 15, 2, 7, PLANK, { vertical: true, step: 2, base: 0.45, seed: 41 })
  p.rect(3, 19, 10, 1, ramp(PLANK, 0.3))
  // base board
  boards(p, 2, 14, 12, 2, PLANK, { step: 2, base: 0.6 })
  // white supers
  const WHITE: Ramp = ['#9ea4b4', '#c6cad4', '#e8e8ec', '#fbfaf6']
  for (const [y, h] of [[10, 5], [5, 5]] as const) {
    p.rect(3, y, 10, h, (px, py, u, v) => rampDither(WHITE, 0.72 - u * 0.4 - v * 0.2, px, py))
    p.rect(3, y + h - 1, 10, 1, ramp(WHITE, 0.15))
    p.rect(2, y, 1, h, ramp(WHITE, 0.55))
    p.rect(13, y, 1, h, ramp(WHITE, 0.1))
  }
  // entrance
  p.rect(6, 13, 4, 1, '#1e1618')
  // roof
  p.poly([[1, 6], [3, 2], [13, 2], [15, 6]], (px, py, u, v) => lit(SLATE, 0.55, u, v, px, py))
  p.rect(1, 5, 14, 2, (px, py, u) => ramp(SLATE, 0.3 - u * 0.1))
  p.rect(3, 2, 10, 1, ramp(SLATE, 0.92))
  p.outline(0.55)
  // bees: dark body, golden stripe, pale wings, at fine resolution
  const bees: Array<[number, number, number]> = f === 0 ? [[2, 12, 0], [13, 8, 1], [6, 18, 1]] : [[3, 10, 1], [12, 11, 0], [5, 16, 0]]
  for (const [bx, by, w] of bees) {
    p.setFine(bx * 2, by * 2, '#2a2018')
    p.setFine(bx * 2 + 1, by * 2, '#f2c030')
    p.setFine(bx * 2 + 2, by * 2, '#2a2018')
    p.setFine(bx * 2 + 1, by * 2 - 1 - w, '#e8f2f8')
    p.setFine(bx * 2, by * 2 - 1 - w, '#c8dce8')
  }
  return p
}

export const beehiveSprite: PixelSprite = spriteFrom([beehiveFrame(0), beehiveFrame(1)], 260)
export const beehive = beehiveSprite

/* ------------------------------------------------------------------ */
/* Farm well 28x36                                                     */
/* ------------------------------------------------------------------ */

function farmWellFrame(): Paint {
  const p = new Paint(28, 36)
  // back posts and roof
  boards(p, 4, 8, 3, 20, PLANK, { vertical: true, step: 3, base: 0.55, seed: 51 })
  boards(p, 21, 8, 3, 20, PLANK, { vertical: true, step: 3, base: 0.45, seed: 52 })
  // well ring: stone cylinder
  p.rect(3, 22, 22, 13, (px, py, u, v) => {
    const row = Math.floor((py - 22) / 3)
    const off = (row % 2) * 2
    const cx = (px - 3 + off) % 5
    let t = 0.58 - (u - 0.2) * 0.4 + (noise(Math.floor((px - 3 + off) / 5), row, 12) - 0.5) * 0.3
    if ((py - 22) % 3 === 2 || cx === 4) t -= 0.3
    return rampDither(STONE, t, px, py)
  })
  p.ellipse(14, 22.5, 11, 4.2, (px, py, u, v) => rampDither(STONE, 0.78 - u * 0.3 - v * 0.2, px, py))
  p.ellipse(14, 23, 8.6, 2.9, (px, py, u, v) => rampDither(['#0e1620', '#1c2c3a', '#2c4a5c'], 0.55 - v * 0.4 - u * 0.1, px, py))
  p.rect(9, 22, 4, 1, '#5a90ac')
  // crossbeam with crank
  boards(p, 3, 9, 22, 3, PLANK, { step: 3, base: 0.6, seed: 53 })
  p.rect(3, 9, 22, 1, ramp(PLANK, 0.92))
  p.line(14, 12, 14, 19, '#d8c08a')
  p.rect(12, 19, 5, 5, (px, py, u, v) => lit(['#4a2c1c', '#7a5030', '#a87848', '#c8a070'], 0.55, u, v, px, py))
  p.rect(12, 19, 5, 1, '#d8d8e0')
  p.rect(13, 20, 3, 1, '#1a2c3c')
  p.rect(22, 9, 5, 2, ramp(PLANK, 0.35))
  p.rect(26, 9, 1, 4, ramp(PLANK, 0.3))
  // roof
  shingles(p, [[0, 10], [6, 1], [22, 1], [28, 10]], SHINGLE, 0.5, 3, 13)
  p.rect(0, 9, 28, 2, (px, py, u) => ramp(SHINGLE, 0.2 + (1 - u) * 0.05))
  p.rect(6, 0, 16, 1, ramp(SHINGLE, 0.95))
  p.outline(0.55)
  return p
}

export const farmWellSprite: PixelSprite = spriteFrom([farmWellFrame()], 1000)
export const farmWell = farmWellSprite

/* ------------------------------------------------------------------ */
/* Shipping bin 24x20                                                  */
/* ------------------------------------------------------------------ */

function shippingBinFrame(): Paint {
  const p = new Paint(24, 20)
  // inside back wall
  p.rect(2, 5, 20, 5, (px, py, u, v) => rampDither(PLANK, 0.28 - v * 0.1, px, py))
  // open lid leaning at the back
  boards(p, 2, 0, 20, 6, PLANK, { step: 3, base: 0.7, seed: 61 })
  p.rect(2, 5, 20, 1, ramp(PLANK, 0.15))
  p.rect(4, 0, 2, 6, ramp(PLANK, 0.35))
  p.rect(18, 0, 2, 6, ramp(PLANK, 0.3))
  // produce heaped in the bin
  p.ellipse(7, 9, 3.2, 3, (px, py, u, v) => rampDither(['#8a1c20', '#c8302c', '#ee5a44'], 0.7 - u * 0.2 - v * 0.3, px, py))
  p.ellipse(13, 8.5, 3.6, 3.2, (px, py, u, v) => rampDither(PUMP, 0.7 - u * 0.3 - v * 0.3, px, py))
  p.ellipse(18, 9.5, 3, 2.8, (px, py, u, v) => rampDither(['#3a8a44', '#62b058', '#a0dc86'], 0.7 - u * 0.3 - v * 0.3, px, py))
  p.rect(12, 5, 1, 2, ramp(STEM, 0.4))
  p.line(5, 8, 3, 4, ramp(GOLD, 0.7))
  p.line(9, 7, 9, 3, ramp(GOLD, 0.6))
  p.setFine(10, 15, '#ffb0a0')
  p.setFine(22, 14, PUMP[4]!)
  // front face with bands
  boards(p, 1, 10, 22, 9, PLANK, { step: 3, base: 0.55, seed: 62 })
  p.rect(1, 10, 22, 1, ramp(PLANK, 0.95))
  for (const x of [3, 19]) p.rect(x, 10, 2, 9, (px, py, u) => ramp(SLATE, 0.45 - u * 0.2))
  p.rect(1, 9, 22, 1, ramp(PLANK, 0.8))
  p.outline(0.55)
  return p
}

export const shippingBinSprite: PixelSprite = spriteFrom([shippingBinFrame()], 1000)
export const shippingBin = shippingBinSprite

/* ------------------------------------------------------------------ */
/* Tool shed 40x40                                                     */
/* ------------------------------------------------------------------ */

function toolShedFrame(): Paint {
  const p = new Paint(40, 40)
  boards(p, 4, 14, 32, 24, ['#3e3a40', '#5e5a60', '#847e7e', '#aaa49a', '#cfc8b8'], { step: 3, base: 0.5, seed: 71 })
  // corner posts
  for (const x of [4, 33]) boards(p, x, 14, 3, 24, PLANK, { vertical: true, step: 3, base: 0.5, seed: 72 })
  // door
  p.rect(14, 20, 13, 19, ramp(PLANK, 0.85))
  boards(p, 15, 21, 11, 18, PLANK, { vertical: true, step: 3, base: 0.42, seed: 73 })
  p.line(16, 23, 25, 37, ramp(PLANK, 0.75), 1)
  p.line(25, 23, 16, 37, ramp(PLANK, 0.28), 1)
  p.rect(23, 31, 2, 2, '#d6b050')
  // roof
  shingles(p, [[1, 15], [6, 3], [34, 3], [39, 15]], SHINGLE, 0.5, 3, 74)
  p.rect(1, 14, 38, 2, (px, py, u) => ramp(SHINGLE, 0.2 + (1 - u) * 0.05))
  p.rect(6, 2, 28, 1, ramp(SHINGLE, 0.95))
  // hoe on the right
  p.line(30, 37, 30, 19, '#d6a468', 2)
  p.rect(28, 17, 5, 2, '#c4ccd4')
  p.rect(28, 19, 2, 2, '#8a96a2')
  // watering can on the left
  p.rect(7, 31, 6, 5, (px, py, u, v) => lit(['#2c5870', '#3e7c98', '#62a8c0', '#92d0e0'], 0.6, u, v, px, py))
  p.line(13, 33, 17, 29, '#3e7c98', 1)
  p.rect(16, 28, 2, 1, '#92d0e0')
  p.line(8, 31, 11, 28, '#2c5870', 1)
  p.line(11, 28, 13, 31, '#2c5870', 1)
  p.rect(6, 36, 8, 1, ramp(PLANK, 0.15))
  p.line(9, 28, 9, 30, '#1c1418', 1)
  // shovel leaning, bucket
  p.rect(34, 32, 3, 6, (px, py, u, v) => lit(['#5a3a24', '#8a5e38', '#b08050'], 0.55, u, v, px, py))
  p.rect(34, 32, 3, 1, '#cfc8b8')
  p.outline(0.55)
  return p
}

export const toolShedSprite: PixelSprite = spriteFrom([toolShedFrame()], 1000)
export const toolShed = toolShedSprite

/* ------------------------------------------------------------------ */
/* Flower bed 32x16                                                    */
/* ------------------------------------------------------------------ */

function flowerBedFrame(): Paint {
  const p = new Paint(32, 16)
  // soil top
  p.rect(1, 7, 30, 4, (px, py, u, v) => rampDither(SOIL, 0.5 - v * 0.2, px, py))
  // stems and flowers
  const flowers: Array<[number, number, Hex, Hex]> = [
    [4, 3, '#e8486a', '#ffa0b4'], [8, 5, '#fcd84a', '#fff3a0'], [12, 2, '#f8f4ee', '#ffffff'],
    [16, 5, '#a066d8', '#d8b0f4'], [20, 2, '#f08a30', '#ffc070'], [24, 5, '#e8486a', '#ffa0b4'],
    [28, 3, '#fcd84a', '#fff3a0'], [6, 7, '#a066d8', '#d8b0f4'], [14, 8, '#e8486a', '#ffa0b4'],
    [22, 8, '#f8f4ee', '#ffffff'], [26, 8, '#f08a30', '#ffc070'], [18, 8, '#fcd84a', '#fff3a0'],
  ]
  for (const [fx, fy] of flowers) {
    p.line(fx, fy + 1, fx, 10, ramp(STEM, 0.45), 1)
    p.set(fx + 1, 8 + (fx % 2), ramp(STEM, 0.65))
  }
  for (const [fx, fy, c, hi] of flowers) {
    p.ellipse(fx + 0.5, fy + 0.5, 1.8, 1.8, (px, py, u, v) => (u + v < -0.5 ? hi : u + v > 0.7 ? shade(c, 0.7) : c))
    p.setFine(fx * 2 + 1, fy * 2 + 1, c === '#fcd84a' || c === '#f8f4ee' ? '#c87a18' : '#fcd84a')
  }
  // raised bed front
  boards(p, 0, 10, 32, 6, PLANK, { step: 3, base: 0.58, seed: 81 })
  p.rect(0, 10, 32, 1, ramp(PLANK, 0.95))
  for (const x of [0, 30]) p.rect(x, 9, 2, 7, (px, py, u) => ramp(PLANK, 0.5 - u * 0.2))
  p.outline(0.55)
  return p
}

export const flowerBedSprite: PixelSprite = spriteFrom([flowerBedFrame()], 1000)
export const flowerBed = flowerBedSprite

/* ------------------------------------------------------------------ */
/* Mailbox 12x22                                                       */
/* ------------------------------------------------------------------ */

function mailboxFrame(): Paint {
  const p = new Paint(12, 22)
  boards(p, 5, 10, 3, 12, PLANK, { vertical: true, step: 3, base: 0.5, seed: 91 })
  p.rect(3, 20, 7, 2, (px, py, u) => ramp(PLANK, 0.35 - u * 0.1))
  // loaf body
  p.poly([[1, 10], [1, 6], [3, 3], [8, 3], [10, 6], [10, 10]], (px, py, u, v) => rampDither(['#6a1418', '#a02a28', '#d04436', '#ee6a50'], 0.75 - u * 0.4 - v * 0.34, px, py))
  p.rect(1, 9, 9, 1, '#6a1418')
  p.rect(9, 6, 1, 4, '#6a1418')
  p.rect(2, 4, 4, 1, '#ff9a80')
  // flag up
  p.rect(10, 0, 2, 7, '#e8a420')
  p.rect(9, 0, 3, 3, (px, py, u, v) => rampDither(['#c8781c', '#f2b830', '#ffe070'], 0.8 - u * 0.2 - v * 0.3, px, py))
  p.rect(9, 5, 2, 1, '#4a3a2c')
  p.outline(0.55)
  return p
}

export const mailboxSprite: PixelSprite = spriteFrom([mailboxFrame()], 1000)
export const mailbox = mailboxSprite

/* ------------------------------------------------------------------ */
/* Compost bin 20x16                                                   */
/* ------------------------------------------------------------------ */

function compostFrame(): Paint {
  const p = new Paint(20, 16)
  // heap
  p.ellipse(10, 6, 8.2, 4.6, (px, py, u, v) => {
    const n = noise(px, py, 15)
    const c = n > 0.8 ? '#8cbc58' : n > 0.62 ? '#a8742c' : n > 0.45 ? '#6a4a2a' : '#3e2a1a'
    return u + v < -0.9 ? '#8a6a44' : c
  })
  p.setFine(7, 4, '#f0a030')
  p.setFine(8, 4, '#d86a28')
  p.setFine(14, 6, '#e8e0c0')
  p.setFine(11, 3, '#cc3a38')
  p.setFine(5, 8, '#e8e0c0')
  p.setFine(13, 3, '#62a03c')
  // dark interior
  p.rect(2, 7, 16, 8, (px, py, u, v) => rampDither(SOIL, 0.2 - v * 0.1, px, py))
  // slats
  for (const y of [8, 11, 14]) {
    boards(p, 1, y - 1, 18, 2, PLANK, { step: 2, base: 0.6, seed: 100 + y })
    p.rect(1, y - 1, 18, 1, ramp(PLANK, 0.9))
  }
  // corner posts
  for (const x of [1, 17]) boards(p, x, 5, 2, 11, PLANK, { vertical: true, step: 2, base: 0.55, seed: 101 })
  p.rect(1, 5, 2, 1, ramp(PLANK, 0.95))
  p.rect(17, 5, 2, 1, ramp(PLANK, 0.8))
  p.outline(0.55)
  return p
}

export const compostSprite: PixelSprite = spriteFrom([compostFrame()], 1000)
export const compost = compostSprite

/* ------------------------------------------------------------------ */
/* Wooden sign 20x22                                                   */
/* ------------------------------------------------------------------ */

function woodenSignFrame(): Paint {
  const p = new Paint(20, 22)
  boards(p, 9, 8, 3, 14, PLANK, { vertical: true, step: 3, base: 0.48, seed: 111 })
  p.rect(7, 20, 7, 2, (px, py, u) => ramp(PLANK, 0.3 - u * 0.1))
  // plank, pointed at the right
  p.poly([[1, 2], [16, 2], [19, 6], [16, 11], [1, 11]], (px, py, u, v) => {
    const grain = Math.sin(px * 0.7 + Math.sin(py * 0.9) * 1.4) * 0.07
    return rampDither(PLANK, 0.66 - u * 0.2 - v * 0.26 + grain + (noise(px, py, 4) - 0.5) * 0.1, px, py)
  })
  p.rect(1, 2, 16, 1, ramp(PLANK, 0.98))
  p.rect(1, 10, 16, 1, ramp(PLANK, 0.18))
  p.rect(3, 6, 6, 1, ramp(PLANK, 0.45))
  p.rect(2, 3, 1, 1, '#4a4a54')
  p.rect(2, 9, 1, 1, '#4a4a54')
  p.rect(14, 3, 1, 1, '#4a4a54')
  p.rect(14, 9, 1, 1, '#4a4a54')
  p.outline(0.55)
  return p
}

export const woodenSignSprite: PixelSprite = spriteFrom([woodenSignFrame()], 1000)
export const woodenSign = woodenSignSprite

export const homesteadSprites = {
  farmhouse,
  bigBarn,
  silo,
  coop,
  tilledSoil,
  wheatCrop,
  cornCrop,
  pumpkinCrop,
  carrotCrop,
  sunflowerCrop,
  cabbageCrop,
  appleTree,
  beehive,
  farmWell,
  shippingBin,
  toolShed,
  flowerBed,
  farmMailbox: mailbox,
  compost,
  woodenSign,
}
