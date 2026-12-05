/**
 * Copperdeep Mines: a working quarry with shafts, a headframe, a stamp mill,
 * rails, ore heaps, crystals, lamps and two miners. Painted in code with
 * pixel-paint at 16 art px per tile and exported at 2x. Lit from the top
 * left; silhouettes are organic, outlines are selective.
 */
import { Paint, mix, noise, rampDither, shade, spriteFrom, bayer, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'
import { paintPerson, type PersonSpec } from '~/utils/pixel-sprite-people'
import { GREY_ROCK, rockMass } from '~/utils/pixel-sprite-landmarks'

type Ramp = readonly Hex[]
type Ctx = Parameters<NonNullable<PersonSpec['deco']>>[1]

/* ------------------------------ palettes ------------------------------ */

const TIMBER: Ramp = ['#24150c', '#3e2616', '#5e3d22', '#805a33', '#a3794a', '#c49a64']
const TIMBER_OLD: Ramp = ['#2a1e16', '#43322a', '#614a3a', '#836a54', '#a48b70']
const IRON: Ramp = ['#1c1e24', '#2f323a', '#464a54', '#646a76', '#8a909c', '#b4bac4']
const COPPER_ROCK: Ramp = ['#2e2420', '#4a3a32', '#675246', '#85705e']
const COPPER: Ramp = ['#5a2410', '#8e3c18', '#c0622c', '#e8904a', '#ffc27a']
const VERDI: Ramp = ['#17504a', '#238072', '#3caa8e', '#7fd8b0']
const RUSTY: Ramp = ['#3a2218', '#5e3a26', '#8a5a38', '#b0804e']
const GOLD: Ramp = ['#7a5410', '#b88a1c', '#e8bc30', '#fbe068', '#fffbd0']
const CRYSTAL: Ramp = ['#241a58', '#3d3294', '#5f55d8', '#8d86f5', '#c8c4ff', '#f4f2ff']
const STONE_WARM: Ramp = ['#2e2824', '#463e38', '#625850', '#82766a', '#a4978a']
const FLAME: Ramp = ['#c05418', '#f08c28', '#ffc850', '#fff0a0']

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/* ------------------------------ helpers ------------------------------ */

function lit(r: Ramp, base = 0.8, sx = 0.45, sy = 0.15): (x: number, y: number, u: number, v: number) => Hex {
  return (x, y, u, v) => rampDither(r, clamp01(base - u * sx - v * sy + (noise(x, y, 5) - 0.5) * 0.1), x, y)
}

/** A timber/metal beam of given thickness; light on its top/left edge. */
function beam(p: Paint, x0: number, y0: number, x1: number, y1: number, w: number, r: Ramp, seed = 1): void {
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0)
  const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = x0 + (x1 - x0) * t
    const y = y0 + (y1 - y0) * t
    for (let k = 0; k < w; k++) {
      const a = w > 1 ? k / (w - 1) : 0
      const px = steep ? Math.round(x) + k : Math.round(x)
      const py = steep ? Math.round(y) : Math.round(y) + k
      let l = 0.88 - a * 0.62 + (noise(px, py, seed) - 0.5) * 0.14
      if (noise(px * 3, py, seed + 4) > 0.93) l -= 0.25
      p.set(px, py, rampDither(r, clamp01(l), px, py))
    }
  }
}

/** Dithered warm light that only lands on empty pixels or tints painted ones. */
function glow(p: Paint, cx: number, cy: number, r: number, color: Hex, k = 0.6): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy) / r
      if (d >= 1) continue
      const t = (1 - d) * k
      const ex = p.get(x, y)
      if (ex) p.set(x, y, mix(ex, color, t * 0.7))
      else if (t * 1.6 > bayer(x, y) + 0.25) p.set(x, y, mix(color, '#ffb040', 0.3))
    }
  }
}

/**
 * A heap of chunky ore: voronoi cells shaded by a top-left light, some of
 * them seamed with a vein colour. `shape` decides which pixels are inside.
 */
function chunkHeap(
  p: Paint,
  shape: (x: number, y: number) => boolean,
  rock: Ramp,
  vein: Ramp | null,
  seed: number,
  cell = 3.6,
  veinRate = 0.4
): void {
  const pts: Array<[number, number, number]> = []
  for (let gy = -2; gy < Math.ceil(p.h / cell) + 2; gy++) {
    for (let gx = -2; gx < Math.ceil(p.w / cell) + 2; gx++) {
      pts.push([(gx + 0.15 + noise(gx, gy, seed) * 0.7) * cell, (gy + 0.15 + noise(gx, gy, seed + 7) * 0.7) * cell, noise(gx, gy, seed + 13)])
    }
  }
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!shape(x, y)) continue
      let d1 = 1e9
      let d2 = 1e9
      let best: [number, number, number] = pts[0]!
      for (const q of pts) {
        const d = Math.hypot(x + 0.5 - q[0], (y + 0.5 - q[1]) * 1.15)
        if (d < d1) { d2 = d1; d1 = d; best = q } else if (d < d2) d2 = d
      }
      const edge = d2 - d1
      const isVein = vein !== null && best[2] < veinRate
      const dx = (x + 0.5 - best[0]) / cell
      const dy = (y + 0.5 - best[1]) / cell
      let l = 0.66 - dx * 0.55 - dy * 0.55 + (best[2] - 0.5) * 0.3
      l -= (y / p.h) * 0.12
      if (edge < 0.9) l -= 0.3
      p.set(x, y, rampDither(isVein ? vein : rock, clamp01(l + (isVein ? 0.1 : 0)), x, y))
    }
  }
}

function sparkle(p: Paint, x: number, y: number, c: Hex, arm = 1): void {
  p.set(x, y, c)
  for (let i = 1; i <= arm; i++) {
    p.set(x - i, y, mix(c, '#ffffff', 0.2))
    p.set(x + i, y, mix(c, '#ffffff', 0.2))
    p.set(x, y - i, mix(c, '#ffffff', 0.2))
    p.set(x, y + i, mix(c, '#ffffff', 0.2))
  }
}

/* ------------------------------ headframe ------------------------------ */

function headframeFrame(f: number): Paint {
  const p = new Paint(48, 76)
  const lx = (y: number): number => 7 + ((74 - y) * 10) / 62
  const rx = (y: number): number => 33 - ((74 - y) * 10) / 62
  // shaft collar: stacked cribbing with a dark hole
  p.rect(9, 66, 23, 10, (x, y, u, v) => rampDither(TIMBER_OLD, clamp01(0.7 - u * 0.3 - v * 0.15 + (noise(x, y, 2) - 0.5) * 0.2), x, y))
  for (let y = 67; y < 76; y += 3) p.rect(9, y, 23, 1, TIMBER_OLD[0]!)
  p.rect(12, 67, 17, 8, (x, y, u, v) => rampDither(['#050407', '#0d0b11', '#1b1620', '#2b2230'], clamp01(0.45 - v * 0.35 + u * 0.1), x, y))
  // back strut and deck
  beam(p, 6, 75, 16, 12, 3, TIMBER, 2)
  beam(p, 33, 75, 23, 12, 3, TIMBER, 3)
  // cross braces
  for (const y of [60, 46, 32]) {
    beam(p, Math.round(lx(y)), y, Math.round(rx(y)) + 2, y, 2, TIMBER, y)
  }
  beam(p, Math.round(lx(60)) + 1, 60, Math.round(rx(46)), 46, 2, TIMBER_OLD, 6)
  beam(p, Math.round(rx(60)) + 1, 60, Math.round(lx(46)) + 2, 46, 2, TIMBER_OLD, 7)
  beam(p, Math.round(lx(46)) + 1, 46, Math.round(rx(32)), 32, 2, TIMBER_OLD, 8)
  beam(p, Math.round(rx(46)) + 1, 46, Math.round(lx(32)) + 2, 32, 2, TIMBER_OLD, 9)
  // iron brackets
  for (const y of [60, 46, 32]) {
    p.set(Math.round(lx(y)) + 1, y, IRON[4]!)
    p.set(Math.round(rx(y)) + 1, y, IRON[3]!)
  }
  // top deck and wheel mount
  p.rect(12, 20, 17, 3, lit(TIMBER, 0.85, 0.4, 0.3))
  p.rect(14, 12, 13, 3, lit(TIMBER, 0.85, 0.4, 0.3))
  // winding cable: twisted strands sliding down
  for (let y = 22; y < 68; y++) {
    const on = (y + f) % 4 < 2
    p.set(20, y, on ? IRON[4]! : IRON[2]!)
    p.set(21, y, on ? IRON[2]! : IRON[1]!)
  }
  // winding wheel, six spokes turning 15 degrees a frame
  const cx = 20.5
  const cy = 12.5
  const ang = (f * Math.PI) / 12
  for (let k = 0; k < 6; k++) {
    const a = ang + (k * Math.PI) / 3
    const ex = cx + Math.cos(a) * 8
    const ey = cy + Math.sin(a) * 8
    p.line(cx, cy, ex, ey, TIMBER[3]!, 1)
    p.line(cx + 0.7, cy + 0.7, ex + 0.7, ey + 0.7, TIMBER[1]!, 1)
  }
  for (let y = 2; y <= 23; y++) {
    for (let x = 10; x <= 31; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (d >= 7.2 && d <= 9.6) {
        const l = 0.78 - ((x - cx) * 0.4 + (y - cy) * 0.4) / 9
        p.set(x, y, rampDither(d > 8.6 ? IRON : TIMBER, clamp01(l), x, y))
      }
    }
  }
  // rim studs follow the turn
  for (let k = 0; k < 6; k++) {
    const a = ang + (k * Math.PI) / 3 + Math.PI / 6
    p.set(cx + Math.cos(a) * 8.4, cy + Math.sin(a) * 8.4, IRON[5]!)
  }
  p.ellipse(cx, cy, 2.2, 2.2, (x, y, u, v) => rampDither(IRON, clamp01(0.7 - u * 0.3 - v * 0.3), x, y))
  p.set(cx - 1, cy - 1, IRON[5]!)
  // pennant on the apex
  const fl = f % 2
  p.rect(20, 0, 1, 3, TIMBER[2]!)
  p.rect(21, 0, 4, 1, '#d2512f')
  p.set(21 + 4 + fl, 0, '#b03a22')
  p.set(21, 1, '#9a3020')
  p.outline(0.5)
  // the foot shed
  const shed = new Paint(48, 76)
  shed.rect(31, 62, 16, 14, (x, y, u, v) => rampDither(TIMBER, clamp01(0.74 - u * 0.3 - v * 0.2 + (x % 2 === 0 ? -0.08 : 0)), x, y))
  for (let x = 33; x < 47; x += 3) shed.rect(x, 62, 1, 14, TIMBER[1]!)
  shed.rect(36, 66, 6, 10, (x, y, u, v) => rampDither(['#08060a', '#15101a', '#281c20'], clamp01(0.4 + v * 0.3 + u * 0.1), x, y))
  shed.rect(35, 65, 1, 11, TIMBER[4]!)
  shed.rect(42, 65, 1, 11, TIMBER[2]!)
  shed.rect(35, 64, 8, 1, TIMBER[3]!)
  shed.poly([[29, 63], [33, 53], [47, 53], [48, 63]], (x, y, u, v) => rampDither(['#3c2418', '#5a3724', '#7c4e30', '#a06a40'], clamp01(0.7 - u * 0.25 - v * 0.2 + ((x + (y % 2) * 2) % 4 === 0 ? -0.15 : 0)), x, y))
  shed.rect(29, 62, 19, 1, '#2a1810')
  shed.rect(33, 53, 14, 1, '#b07848')
  shed.set(39, 70, GOLD[3]!)
  shed.outline(0.5)
  p.blit(shed, 0, 0)
  // lantern at the shed door
  glow(p, 38.5, 64, 4, '#ffb848', 0.5)
  p.set(38, 63, FLAME[2]!)
  p.set(39, 63, FLAME[3]!)
  return p
}

/* ------------------------------ mine shaft ------------------------------ */

function shaftFrame(f: number): Paint {
  const p = new Paint(48, 40)
  rockMass(p, 24, 22, 23.5, 18.5, GREY_ROCK, 3, { light: 0.05 })
  rockMass(p, 6, 33, 6.5, 6, GREY_ROCK, 11)
  rockMass(p, 42, 34, 6.5, 5.5, GREY_ROCK, 17)
  // cut interior
  p.rect(16, 15, 16, 25, (x, y, u, v) => rampDither(['#050407', '#0c0a10', '#17121a', '#241a22'], clamp01(0.3 + v * 0.2 - Math.abs(u - 0.5) * 0.15), x, y))
  // deep lantern glow at the end of the tunnel
  const flick = f === 0 ? 1 : 0.82
  glow(p, 24, 26, 9 * flick + 1, '#ff9a3c', 0.9)
  p.set(24, 25, FLAME[3]!)
  p.set(24, 26, FLAME[2]!)
  p.set(23, 26, FLAME[1]!)
  p.set(25, 26, FLAME[1]!)
  if (f === 1) p.set(24, 24, FLAME[2]!)
  // rails coming out in perspective
  for (let y = 27; y < 40; y++) {
    const t = (y - 27) / 12
    const lx = Math.round(23 - 1 - t * 4)
    const rx = Math.round(25 + t * 4)
    p.set(lx, y, IRON[4]!)
    p.set(lx + 1, y, IRON[2]!)
    p.set(rx, y, IRON[3]!)
    p.set(rx + 1, y, IRON[1]!)
    if ((y - 27) % 4 === 2) p.rect(lx - 1, y, rx - lx + 4, 1, TIMBER[Math.min(5, 2 + Math.round(t * 2))]!)
  }
  // gravel apron
  for (let x = 12; x < 38; x++) {
    for (let y = 36; y < 40; y++) if (noise(x, y, 4) > 0.55 && p.get(x, y) !== null && p.get(x, y)! < '#3') p.set(x, y, STONE_WARM[2 + (x % 3 === 0 ? 1 : 0)]!)
  }
  // timber portal: two posts, a lintel and a cap beam
  beam(p, 12, 39, 12, 12, 4, TIMBER, 21)
  beam(p, 32, 39, 32, 12, 4, TIMBER, 22)
  p.rect(10, 9, 28, 5, lit(TIMBER, 0.9, 0.35, 0.5))
  p.rect(8, 7, 32, 3, lit(TIMBER, 0.95, 0.3, 0.5))
  p.rect(10, 13, 28, 1, TIMBER[1]!)
  p.rect(16, 14, 2, 3, TIMBER[2]!)
  p.rect(30, 14, 2, 3, TIMBER[1]!)
  // iron straps and bolts
  for (const x of [13, 33]) for (const y of [14, 24, 34]) { p.rect(x - 1, y, 4, 1, IRON[3]!); p.set(x, y + 1, IRON[5]!) }
  p.set(20, 10, IRON[5]!)
  p.set(28, 10, IRON[4]!)
  // hanging sign
  p.rect(23, 13, 2, 3, IRON[2]!)
  p.rect(21, 16, 6, 3, TIMBER[3]!)
  p.rect(22, 17, 4, 1, GOLD[2]!)
  // loose rocks and ore flecks
  for (const [x, y] of [[5, 36], [9, 38], [40, 37], [44, 36], [36, 38]] as const) p.ellipse(x, y, 2, 1.4, (px, py, u, v) => rampDither(GREY_ROCK, clamp01(0.6 - u * 0.3 - v * 0.3), px, py))
  for (const [x, y] of [[7, 30], [41, 28], [4, 26], [44, 31]] as const) p.set(x, y, COPPER[3]!)
  p.set(10, 22, VERDI[3]!)
  p.outline(0.5)
  return p
}

/* ------------------------------ mine cart ------------------------------ */

function cartPaint(): Paint {
  const p = new Paint(20, 16)
  // ore heap over the box
  chunkHeap(p, (x, y) => y >= 1 && y <= 7 && ((x - 10) / 7.3) ** 2 + ((y - 7) / 6.3) ** 2 <= 1, COPPER_ROCK, COPPER, 31, 2.6, 0.55)
  for (const [x, y] of [[7, 3], [11, 2], [13, 4], [9, 5]] as const) p.set(x, y, VERDI[3]!)
  p.set(10, 1, COPPER[4]!)
  // tapered box
  p.poly([[1, 6], [19, 6], [17, 13], [3, 13]], (x, y, u, v) => rampDither(TIMBER, clamp01(0.78 - u * 0.4 - v * 0.2 + (x % 3 === 0 ? -0.08 : 0)), x, y))
  p.rect(1, 6, 18, 1, IRON[4]!)
  p.rect(2, 9, 16, 1, IRON[2]!)
  p.rect(3, 12, 14, 1, IRON[1]!)
  for (const x of [5, 10, 15]) p.rect(x, 7, 1, 6, IRON[3]!)
  p.set(10, 7, IRON[5]!)
  // wheels
  for (const cx of [5.5, 14.5]) {
    p.ellipse(cx, 13.5, 2.4, 2.4, (x, y, u, v) => rampDither(IRON, clamp01(0.6 - u * 0.3 - v * 0.3), x, y))
    p.set(cx - 0.5, 13, IRON[5]!)
    p.set(cx + 0.5, 14, IRON[0]!)
  }
  p.outline(0.5)
  return p
}

/* ------------------------------ rails ------------------------------ */

function railHPaint(): Paint {
  const p = new Paint(16, 8)
  for (const x of [1, 5, 9, 13]) {
    p.rect(x, 0, 2, 8, (px, py, u) => rampDither(TIMBER, 0.52 - u * 0.2 + (noise(px, py, 8) - 0.5) * 0.15, px, py))
    p.set(x, 7, TIMBER[0]!)
    p.set(x + 1, 7, TIMBER[0]!)
  }
  p.rect(0, 1, 16, 1, IRON[5]!)
  p.rect(0, 2, 16, 1, IRON[2]!)
  p.rect(0, 5, 16, 1, IRON[5]!)
  p.rect(0, 6, 16, 1, IRON[2]!)
  for (const x of [1, 5, 9, 13]) {
    p.set(x, 1, '#e4e8ee')
    p.set(x, 5, '#e4e8ee')
  }
  return p
}

function railVPaint(): Paint {
  const p = new Paint(8, 16)
  for (const y of [1, 5, 9, 13]) {
    p.rect(0, y, 8, 2, (px, py, u) => rampDither(TIMBER, 0.56 - u * 0.15 + (noise(px, py, 9) - 0.5) * 0.15, px, py))
    p.rect(0, y + 1, 8, 1, TIMBER[1]!)
  }
  p.rect(1, 0, 1, 16, IRON[5]!)
  p.rect(2, 0, 1, 16, IRON[2]!)
  p.rect(5, 0, 1, 16, IRON[5]!)
  p.rect(6, 0, 1, 16, IRON[2]!)
  for (const y of [1, 5, 9, 13]) {
    p.set(1, y, '#e4e8ee')
    p.set(5, y, '#e4e8ee')
  }
  return p
}

/* ------------------------------ ore heaps ------------------------------ */

function heap(rock: Ramp, vein: Ramp | null, seed: number, rate: number): Paint {
  const p = new Paint(18, 12)
  const shape = (x: number, y: number): boolean => {
    const u = (x + 0.5 - 9) / 8.8
    const v = (y + 0.5 - 11) / 10
    return y >= 2 && y <= 11 && (u * u + v * v <= 1 || (y >= 9 && Math.abs(u) < 1.0 && noise(x, y, seed) > 0.25))
  }
  chunkHeap(p, shape, rock, vein, seed, 3.3, rate)
  return p
}

const oreCopperPaint = (): Paint => {
  const p = heap(COPPER_ROCK, COPPER, 41, 0.45)
  for (const [x, y] of [[5, 6], [9, 4], [12, 7], [7, 9], [14, 9], [10, 7]] as const) p.set(x, y, VERDI[2 + (x % 2)]!)
  p.set(9, 3, COPPER[4]!)
  p.set(4, 8, COPPER[4]!)
  p.set(13, 6, COPPER[4]!)
  p.outline(0.5)
  return p
}

const oreIronPaint = (): Paint => {
  const p = heap(['#26272c', '#3e3f46', '#575860', '#72737c'], RUSTY, 53, 0.4)
  for (const [x, y] of [[5, 5], [10, 4], [12, 8], [7, 8]] as const) p.set(x, y, '#a3532c')
  for (const [x, y] of [[8, 3], [4, 9], [13, 6]] as const) p.set(x, y, '#a8acb8')
  p.outline(0.5)
  return p
}

function oreGoldPaint(f = 0): Paint {
  const p = heap(['#2e2a26', '#4a433a', '#675c4c', '#857862'], GOLD, 67, 0.5)
  const pos: ReadonlyArray<readonly [number, number]> = [[5, 5], [9, 4], [12, 7], [7, 9], [3, 8]]
  p.set(pos[f % 5]![0], pos[f % 5]![1], '#ffffff')
  p.set(9, 3, GOLD[4]!)
  p.set(13, 8, GOLD[4]!)
  p.outline(0.5)
  return p
}

/* ------------------------------ crystal ore ------------------------------ */

function crystal(p: Paint, bx: number, by: number, w: number, h: number, lean: number): void {
  const tipX = bx + w / 2 + lean
  const tipY = by - h
  const shoulderY = by - h * 0.72
  const leftPts: Array<[number, number]> = [[bx, by], [bx, shoulderY + 1], [tipX, tipY]]
  p.poly([...leftPts, [tipX, by]], (x, y, u, v) => rampDither(CRYSTAL, clamp01(0.82 - u * 0.2 - v * 0.2), x, y))
  p.poly([[tipX, tipY], [bx + w, shoulderY + 1], [bx + w, by], [tipX, by]], (x, y, u, v) => rampDither(CRYSTAL, clamp01(0.5 - u * 0.2 - v * 0.2), x, y))
  p.line(tipX - 0.5, tipY + 1, bx + 0.8, shoulderY + 1.5, CRYSTAL[5]!, 1)
}

function crystalFrame(f: number): Paint {
  const p = new Paint(16, 20)
  glow(p, 8, 10, 8, '#8a78ff', f === 0 ? 0.35 : 0.5)
  rockMass(p, 8, 15.5, 7.3, 4.6, GREY_ROCK, 5, { light: -0.05 })
  crystal(p, 4, 15, 4, 11, -1)
  crystal(p, 8, 15, 4, 14, 1)
  crystal(p, 11, 16, 3, 7, 1)
  crystal(p, 1, 16, 3, 6, -1)
  p.outline(0.5)
  const sp = f === 0 ? [[9, 3], [4, 7]] : [[5, 6], [10, 5]]
  for (const [x, y] of sp as Array<[number, number]>) sparkle(p, x, y, '#ffffff', f === 0 && x === 9 ? 2 : 1)
  p.set(12, 11, CRYSTAL[4]!)
  return p
}

/* ------------------------------ timber support ------------------------------ */

function supportFrame(): Paint {
  const p = new Paint(20, 26)
  // rock feet
  for (const x of [3.5, 16.5]) p.ellipse(x, 24, 3.4, 1.8, (px, py, u, v) => rampDither(GREY_ROCK, clamp01(0.6 - u * 0.3 - v * 0.3), px, py))
  beam(p, 2, 24, 2, 5, 3, TIMBER, 33)
  beam(p, 15, 24, 15, 5, 3, TIMBER, 34)
  p.rect(0, 2, 20, 4, lit(TIMBER, 0.92, 0.3, 0.6))
  p.rect(0, 2, 20, 1, TIMBER[5]!)
  p.rect(0, 5, 20, 1, TIMBER[1]!)
  // diagonal knee braces
  beam(p, 5, 6, 7, 10, 2, TIMBER_OLD, 3)
  beam(p, 15, 6, 13, 10, 2, TIMBER_OLD, 4)
  p.set(3, 14, IRON[4]!)
  p.set(16, 14, IRON[3]!)
  // lantern on a chain
  p.rect(10, 6, 1, 4, IRON[3]!)
  p.rect(8, 10, 5, 1, IRON[4]!)
  p.rect(8, 11, 5, 5, (x, y, u) => rampDither(FLAME, clamp01(0.95 - u * 0.3), x, y))
  p.rect(8, 11, 1, 5, IRON[2]!)
  p.rect(12, 11, 1, 5, IRON[1]!)
  p.rect(8, 16, 5, 1, IRON[1]!)
  p.set(10, 9, IRON[4]!)
  p.outline(0.5)
  glow(p, 10.5, 13.5, 6.5, '#ffb040', 0.55)
  return p
}

/* ------------------------------ stamp mill ------------------------------ */

const STAMP_LIFT = [0, 4, 8, 4]

function stampMillFrame(f: number): Paint {
  const p = new Paint(48, 48)
  // stone footing and mortar trough
  p.rect(10, 43, 36, 5, (x, y, u, v) => rampDither(STONE_WARM, clamp01(0.7 - u * 0.2 - v * 0.3 + (noise(x >> 1, y >> 1, 6) - 0.5) * 0.4), x, y))
  p.rect(14, 37, 31, 7, lit(TIMBER, 0.85, 0.3, 0.3))
  p.rect(14, 37, 31, 1, TIMBER[5]!)
  p.rect(15, 38, 29, 2, (x, y) => rampDither(COPPER_ROCK, 0.5 + noise(x, y, 3) * 0.4, x, y))
  for (const x of [17, 24, 31, 38]) { p.rect(x, 40, 1, 4, IRON[3]!); p.set(x, 41, IRON[5]!) }
  p.rect(14, 41, 31, 1, IRON[2]!)
  // rear uprights, crossbars (guides)
  beam(p, 14, 42, 14, 8, 3, TIMBER, 40)
  beam(p, 42, 42, 42, 8, 3, TIMBER, 41)
  for (const y of [19, 29]) p.rect(14, y, 31, 3, lit(TIMBER, 0.9, 0.25, 0.5))
  // cam shaft with cams
  p.rect(12, 11, 35, 2, lit(IRON, 0.8, 0.2, 0.5))
  // stamps
  const xs = [21, 29, 37]
  xs.forEach((sx, i) => {
    const lift = STAMP_LIFT[(f + i) % 4]!
    const cam = (f + i) % 4
    p.ellipse(sx + 0.5, 12, 2.2, 2.2 - (cam === 2 ? 0 : 0.6), lit(TIMBER, 0.8, 0.3, 0.3) as never)
    p.rect(sx, 13 - lift + 1, 2, 36 - 13 - 1 + lift - lift, (x, y, u) => rampDither(IRON, clamp01(0.85 - u * 0.5), x, y))
    p.rect(sx - 1, 33 - lift, 4, 4, (x, y, u, v) => rampDither(IRON, clamp01(0.8 - u * 0.5 - v * 0.2), x, y))
    p.rect(sx - 1, 33 - lift, 1, 4, IRON[5]!)
    p.rect(sx - 1, 36 - lift, 4, 1, IRON[0]!)
    // tappet collar
    p.rect(sx - 1, 24 - lift, 4, 2, TIMBER[4]!)
    p.rect(sx - 1, 25 - lift, 4, 1, TIMBER[1]!)
    // dust at the strike and after
    const ph = (f + i) % 4
    if (ph === 0) {
      for (const [dx, dy] of [[-4, -1], [-3, -3], [4, -1], [5, -3], [-1, -4], [2, -5]] as const) p.set(sx + dx, 37 + dy, '#f0e6d0')
      p.set(sx - 5, 36, '#d8ccb4')
      p.set(sx - 4, 35, '#d8ccb4')
      p.set(sx + 5, 35, '#d8ccb4')
    } else if (ph === 1) {
      for (const [dx, dy] of [[-5, -4], [-3, -6], [6, -4], [4, -7], [0, -8]] as const) p.set(sx + dx, 37 + dy, bayer(sx + dx, dy) > 0.4 ? '#cfc4ad' : '#b0a590')
    }
  })
  // bolts on frame
  for (const y of [20, 30]) { p.set(15, y, IRON[5]!); p.set(43, y, IRON[4]!) }
  // hopper and chute
  p.poly([[1, 20], [14, 20], [10, 33], [5, 33]], (x, y, u, v) => rampDither(TIMBER, clamp01(0.78 - u * 0.4 - v * 0.2), x, y))
  p.rect(1, 20, 13, 1, IRON[4]!)
  p.rect(2, 26, 11, 1, IRON[2]!)
  chunkHeap(p, (x, y) => y >= 16 && y <= 20 && ((x - 7.5) / 6.5) ** 2 + ((y - 20) / 4.8) ** 2 <= 1, COPPER_ROCK, COPPER, 77, 2.6, 0.5)
  beam(p, 8, 33, 16, 37, 3, TIMBER_OLD, 12)
  beam(p, 5, 34, 5, 42, 2, TIMBER, 14)
  beam(p, 11, 34, 11, 42, 2, TIMBER, 15)
  // roof
  p.poly([[8, 9], [12, 1], [46, 1], [50, 9]], (x, y, u, v) => rampDither(['#3c2418', '#5a3724', '#7c4e30', '#a06a40'], clamp01(0.7 - u * 0.3 - v * 0.2 + ((x + (y % 2) * 2) % 4 === 0 ? -0.15 : 0)), x, y))
  p.rect(8, 8, 41, 1, '#2a1810')
  p.rect(12, 1, 34, 1, '#b07848')
  p.outline(0.5)
  return p
}

/* ------------------------------ miner lamp ------------------------------ */

function lampFrame(f: number): Paint {
  const p = new Paint(10, 26)
  p.rect(2, 23, 5, 3, (x, y, u, v) => rampDither(STONE_WARM, clamp01(0.7 - u * 0.3 - v * 0.2), x, y))
  beam(p, 3, 24, 3, 8, 2, TIMBER, 55)
  p.rect(3, 5, 6, 2, lit(TIMBER, 0.9, 0.3, 0.5))
  beam(p, 4, 14, 6, 10, 1, TIMBER_OLD, 3)
  p.set(7, 7, IRON[3]!)
  p.set(7, 8, IRON[4]!)
  const k = f === 0 ? 1 : 0
  p.rect(6, 9, 3, 4, (x, y) => rampDither(FLAME, 0.9 - (y - 9) * 0.1 - k * 0.1, x, y))
  p.set(6, 9, IRON[4]!)
  p.set(8, 9, IRON[3]!)
  p.set(6, 13, IRON[1]!)
  p.set(7, 13, IRON[1]!)
  p.set(8, 13, IRON[1]!)
  p.outline(0.5)
  p.set(7, 11 - (f === 0 ? 0 : 0), FLAME[3]!)
  glow(p, 7.5, 11, f === 0 ? 4.8 : 4, '#ffb040', f === 0 ? 0.7 : 0.55)
  return p
}

/* ------------------------------ tool rack ------------------------------ */

function toolRackPaint(): Paint {
  const p = new Paint(20, 22)
  // tools hang behind the rack bars
  const handle = (x: number, y0: number, y1: number, lean = 0): void => {
    for (let y = y0; y <= y1; y++) p.set(x + Math.round(((y - y0) / (y1 - y0)) * lean), y, TIMBER[y % 2 ? 4 : 3]!)
  }
  // pickaxe
  handle(5, 5, 19, 0)
  p.poly([[1, 4], [5, 2], [9, 4], [9, 5], [5, 3], [1, 6]], (x, y, u) => rampDither(IRON, clamp01(0.95 - u * 0.4), x, y))
  p.set(2, 4, IRON[5]!)
  // shovel
  handle(10, 3, 14, 0)
  p.poly([[8, 14], [13, 14], [12, 20], [9, 20]], (x, y, u, v) => rampDither(IRON, clamp01(0.85 - u * 0.4 - v * 0.2), x, y))
  p.rect(9, 3, 3, 1, TIMBER[4]!)
  p.set(9, 3, TIMBER[5]!)
  // sledgehammer
  handle(15, 7, 20, 0)
  p.rect(12, 3, 7, 4, (x, y, u, v) => rampDither(IRON, clamp01(0.92 - u * 0.35 - v * 0.4), x, y))
  p.rect(12, 3, 7, 1, IRON[5]!)
  p.rect(14, 7, 3, 1, IRON[1]!)
  // rack frame
  beam(p, 0, 21, 0, 4, 2, TIMBER, 61)
  beam(p, 18, 21, 18, 4, 2, TIMBER, 62)
  p.rect(0, 9, 20, 2, lit(TIMBER, 0.92, 0.2, 0.7))
  p.rect(0, 9, 20, 1, TIMBER[5]!)
  p.rect(0, 16, 20, 2, lit(TIMBER, 0.9, 0.2, 0.7))
  p.rect(0, 16, 20, 1, TIMBER[4]!)
  p.set(1, 9, IRON[5]!)
  p.set(18, 16, IRON[5]!)
  p.outline(0.5)
  return p
}

/* ------------------------------ rubble ------------------------------ */

function rubblePaint(): Paint {
  const p = new Paint(20, 14)
  chunkHeap(p, (x, y) => y >= 3 && ((x + 0.5 - 10) / 9.4) ** 2 + ((y + 0.5 - 13) / 10) ** 2 <= 1 + (noise(x, y, 9) - 0.5) * 0.15, GREY_ROCK, null, 91, 3.4)
  for (const [x, y, r] of [[2, 12, 1.4], [17, 12, 1.6], [6, 1.5, 1.4], [13, 2.5, 1.3]] as const) {
    p.ellipse(x, y, r + 0.4, r, (px, py, u, v) => rampDither(GREY_ROCK, clamp01(0.62 - u * 0.3 - v * 0.3), px, py))
  }
  for (const [x, y] of [[0, 13], [19, 13], [4, 13], [15, 13]] as const) p.set(x, y, STONE_WARM[2]!)
  p.set(9, 6, COPPER[3]!)
  p.set(12, 9, COPPER[2]!)
  p.outline(0.5)
  return p
}

/* ------------------------------ miners ------------------------------ */

const SKIN_TAN: Ramp = ['#74452c', '#b57649', '#d49a68', '#ebbc88']
const EYE: Hex = '#241519'
const DUST_CLOTH: Ramp = ['#4a3a2c', '#6c5640', '#8e7556', '#ad9470']
const DUNGAREE: Ramp = ['#2a2a2e', '#434349', '#5e5e66', '#7c7c86']
const BOOT: Ramp = ['#1c1410', '#2e211a', '#463226', '#5e4636']
const LEATHER: Ramp = ['#26180f', '#43291a', '#6a4327', '#91603a']

function faceBase(p: Paint, c: Ctx, skin: Ramp): void {
  p.ellipse(c.hc, c.ht + 3.5, 3.5, 3.5, (x, y, u, v) => rampDither(skin, clamp01(0.7 - u * 0.3 - v * 0.3), x, y))
}

function minerHead(p: Paint, c: Ctx): void {
  const top = c.ht
  const cx = c.hc
  faceBase(p, c, SKIN_TAN)
  // soot smudges, eyes
  p.set(cx - 2, top + 3, EYE)
  p.set(cx + 1, top + 3, EYE)
  p.set(cx, top + 4, SKIN_TAN[1]!)
  p.set(cx - 1, top + 5, shade(SKIN_TAN[1]!, 0.8))
  p.set(cx, top + 5, shade(SKIN_TAN[1]!, 0.8))
  for (const [dx, dy] of [[-3, 4], [-2, 5], [2, 4], [1, 6], [-1, 2]] as const) p.set(cx + dx, top + dy, mix(SKIN_TAN[1]!, '#2a2024', 0.6))
  // leather helmet with a brim
  p.ellipse(cx, top + 1.2, 4.2, 2.3, (x, y, u, v) => rampDither(LEATHER, clamp01(0.85 - u * 0.4 - v * 0.4), x, y))
  for (let x = cx - 4; x <= cx + 3; x++) p.set(x, top + 2, LEATHER[1]!)
  // lamp
  p.rect(cx - 1, top, 3, 2, IRON[3]!)
  p.set(cx - 1, top, IRON[5]!)
  p.set(cx, top + 1, FLAME[3]!)
  p.set(cx + 1, top + 1, FLAME[2]!)
  p.set(cx, top - 1, mix('#ffe9a0', '#ffffff', 0.4))
  p.set(cx - 1, top - 1, FLAME[1]!)
  p.set(cx + 1, top - 1, FLAME[1]!)
}

const minerSpec: PersonSpec = {
  skin: SKIN_TAN,
  torso: DUST_CLOTH,
  sleeve: DUST_CLOTH,
  hands: SKIN_TAN,
  legs: DUNGAREE,
  boots: BOOT,
  belt: LEATHER[1]!,
  buckle: IRON[4]!,
  deco: (p, c) => {
    // suspenders, soot and dust patches, a rolled kerchief
    for (const x of [5, 10]) for (let y = c.tt; y <= c.tb; y++) p.set(x, y, LEATHER[2]!)
    p.set(7, c.tt + 2, shade(DUST_CLOTH[1]!, 0.8))
    p.set(8, c.tt + 3, shade(DUST_CLOTH[1]!, 0.8))
    p.set(6, c.tb - 1, DUST_CLOTH[3]!)
    p.rect(6, c.tt, 4, 1, '#a8412a')
  },
  head: minerHead,
  propR: (p, c) => {
    const [hx, hy] = c.handR
    // pickaxe leaning on the shoulder, head behind the ear
    const x = hx
    for (let y = 3; y <= hy + 1; y++) p.set(x - Math.floor((hy - y) / 8), y, TIMBER[y % 2 ? 4 : 3]!)
    const hxx = x - Math.floor((hy - 3) / 8)
    p.set(hxx - 3, 3, IRON[3]!)
    p.set(hxx - 2, 2, IRON[4]!)
    p.set(hxx - 1, 2, IRON[5]!)
    p.rect(hxx, 2, 2, 2, IRON[4]!)
    p.set(hxx + 1, 2, IRON[5]!)
    p.set(hxx + 2, 3, IRON[3]!)
    p.set(hxx + 3, 4, IRON[2]!)
    p.set(hx, hy, SKIN_TAN[2]!)
  },
}

function foremanHead(p: Paint, c: Ctx): void {
  const top = c.ht
  const cx = c.hc
  const skin: Ramp = ['#8a4236', '#c26852', '#df8c70', '#f2b294']
  faceBase(p, c, skin)
  p.set(cx - 2, top + 3, EYE)
  p.set(cx + 1, top + 3, EYE)
  p.set(cx - 2, top + 2, '#4a3a30')
  p.set(cx + 1, top + 2, '#4a3a30')
  p.set(cx, top + 4, skin[1]!)
  // big moustache
  const hair: Ramp = ['#5c5c64', '#8e9096', '#c0c2c6', '#eceef0']
  for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 5, hair[x <= cx - 1 ? 2 : 1]!)
  p.set(cx - 3, top + 6, hair[1]!)
  p.set(cx + 2, top + 6, hair[0]!)
  // sideburns
  p.set(cx - 4, top + 3, hair[1]!)
  p.set(cx + 3, top + 3, hair[0]!)
  // flat cap
  p.ellipse(cx, top + 1.6, 4, 2, (x, y, u, v) => rampDither(['#232b36', '#364252', '#4e5d72', '#6a7a92'], clamp01(0.8 - u * 0.35 - v * 0.4), x, y))
  for (let x = cx - 4; x <= cx + 4; x++) p.set(x, top + 2, '#1c222c')
  p.rect(cx - 1, top + 2, 6, 1, '#1c222c')
  p.set(cx - 2, top, '#8a98ae')
}

const foremanSpec: PersonSpec = {
  skin: ['#8a4236', '#c26852', '#df8c70', '#f2b294'],
  torso: ['#8a8070', '#b9ad92', '#e0d6bc', '#f7f0dc'],
  sleeve: ['#8a8070', '#b9ad92', '#e0d6bc', '#f7f0dc'],
  hands: ['#8a4236', '#c26852', '#df8c70', '#f2b294'],
  legs: ['#1f1f26', '#33333c', '#4a4a56', '#656572'],
  boots: BOOT,
  belt: LEATHER[0]!,
  buckle: GOLD[2]!,
  deco: (p, c) => {
    // dark green waistcoat with a watch chain and buttons
    const vest: Ramp = ['#162a1c', '#234030', '#365a42', '#4e7a5a']
    p.rect(5, c.tt, 6, c.tb - c.tt, (x, y, u, v) => rampDither(vest, clamp01(0.75 - u * 0.4 - v * 0.15), x, y))
    p.rect(7, c.tt, 2, c.tb - c.tt, (x, y) => rampDither(['#8a8070', '#b9ad92', '#e0d6bc'], 0.7 + (y % 2) * 0.1, x, y))
    for (const y of [c.tt + 2, c.tt + 4]) p.set(6, y, GOLD[3]!)
    p.set(9, c.tt + 3, GOLD[2]!)
    p.set(10, c.tt + 4, GOLD[1]!)
    p.rect(7, c.tt, 2, 1, '#8a4236')
  },
  head: foremanHead,
  propL: (p, c) => {
    const [hx, hy] = c.handL
    // hanging lantern
    p.set(hx, hy + 1, IRON[3]!)
    p.set(hx, hy + 2, IRON[3]!)
    p.rect(hx - 1, hy + 3, 3, 3, (x, y) => rampDither(FLAME, 0.95 - (y - hy - 3) * 0.1, x, y))
    p.set(hx - 1, hy + 3, IRON[4]!)
    p.set(hx + 1, hy + 3, IRON[2]!)
    p.set(hx - 1, hy + 6, IRON[1]!)
    p.set(hx, hy + 6, IRON[1]!)
    p.set(hx + 1, hy + 6, IRON[1]!)
    glow(p, hx, hy + 4.5, 3.2, '#ffb040', 0.45)
    p.set(hx, hy, '#df8c70')
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    // clipboard held at the side
    p.rect(hx - 2, hy - 4, 4, 5, (x, y, u, v) => rampDither(['#8a6a3a', '#b08a52', '#d2ab6e'], clamp01(0.8 - u * 0.3 - v * 0.2), x, y))
    p.rect(hx - 1, hy - 3, 2, 3, '#efe4c6')
    p.set(hx - 1, hy - 2, '#5c4a3a')
    p.set(hx, hy - 1, '#5c4a3a')
    p.set(hx - 1, hy - 4, IRON[4]!)
    p.set(hx, hy, '#df8c70')
  },
}

const walk = (spec: PersonSpec): PixelSprite => spriteFrom([0, 1, 2, 3].map((f) => paintPerson(spec, f)), 220)

/* ------------------------------ exports ------------------------------ */

export const mineHeadframe: PixelSprite = spriteFrom([0, 1, 2, 3].map(headframeFrame), 140)
export const mineShaft: PixelSprite = spriteFrom([0, 1].map(shaftFrame), 320)
export const mineCart: PixelSprite = spriteFrom([cartPaint()], 400)
export const railH: PixelSprite = spriteFrom([railHPaint()], 400)
export const railV: PixelSprite = spriteFrom([railVPaint()], 400)
export const oreCopper: PixelSprite = spriteFrom([oreCopperPaint()], 400)
export const oreIron: PixelSprite = spriteFrom([oreIronPaint()], 400)
export const oreGold: PixelSprite = spriteFrom([oreGoldPaint(0), oreGoldPaint(2), oreGoldPaint(4)], 380)
export const crystalOre: PixelSprite = spriteFrom([0, 1].map(crystalFrame), 420)
export const timberSupport: PixelSprite = spriteFrom([supportFrame()], 400)
export const stampMill: PixelSprite = spriteFrom([0, 1, 2, 3].map(stampMillFrame), 200)
export const minerLamp: PixelSprite = spriteFrom([0, 1].map(lampFrame), 240)
export const toolRack: PixelSprite = spriteFrom([toolRackPaint()], 400)
export const rubblePile: PixelSprite = spriteFrom([rubblePaint()], 400)
export const minerNpc: PixelSprite = walk(minerSpec)
export const foremanNpc: PixelSprite = walk(foremanSpec)

export const miningSprites = {
  mineHeadframe,
  mineShaft,
  mineCart,
  railH,
  railV,
  oreCopper,
  oreIron,
  oreGold,
  crystalOre,
  timberSupport,
  stampMill,
  minerLamp,
  toolRack,
  rubblePile,
  minerNpc,
  foremanNpc,
}

