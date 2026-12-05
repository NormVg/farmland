/**
 * The Frozen Crags: charming, characterful set pieces for the ice region.
 * A grand ice palace, an igloo, a fishing hut, a shipwreck, a hot spring,
 * a mammoth, a yeti, sled dogs, spires, an aurora stone, a giant's ruin, a
 * skating pond, a lantern, a polar bear and a parka-clad villager.
 *
 * Art is painted at 16 px per tile (supersampled 2x) and lit from the top left.
 */
import { Paint, mix, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'
import { paintPerson, type PersonSpec } from '~/utils/pixel-sprite-people'

type Ramp = readonly Hex[]
type Shader = (x: number, y: number, u: number, v: number) => Hex | null

/* ------------------------------ palettes ------------------------------ */

const SNOWR: Ramp = ['#7f95b8', '#a6bcd6', '#cfe0ee', '#eef6fb', '#ffffff']
const ICE: Ramp = ['#2f5683', '#4381ae', '#63a9cc', '#8fcfe2', '#bfe9f3', '#e9fafd']
const DEEP: Ramp = ['#162c4d', '#1f4670', '#2b6690', '#3a88aa']
const GLOW: Ramp = ['#1f8fb8', '#44c4e2', '#86ecf8', '#c9fcff', '#f4ffff']
const WARM: Ramp = ['#8a3a14', '#c4621c', '#f0942c', '#ffc65a', '#ffe9a0']
const WOOD: Ramp = ['#2e1c10', '#4f3220', '#744a2c', '#9a6a40']
const RED: Ramp = ['#4a1414', '#7a1f1c', '#a52e27', '#c8463a', '#e0674f']
const STONE: Ramp = ['#2f3948', '#47546a', '#617188', '#7f90a6', '#a3b3c4', '#c5d3de']
const FUR: Ramp = ['#2a1a12', '#46291a', '#6a4128', '#8d5e3a', '#b07d52']
const IVORY: Ramp = ['#7c6b52', '#b4a285', '#dccdab', '#f6ecd2']
const HUSKY: Ramp = ['#3b4150', '#5d6577', '#8d96a6', '#c3cad4', '#f0f3f6']
const BEAR: Ramp = ['#9fb0c0', '#c4d2de', '#e2ebf2', '#f8fbfd']
const TURQ: Ramp = ['#1b7f8c', '#2aa8a8', '#4fd0c0', '#8fe8d4', '#c8f8e8']
const YETI_FACE: Ramp = ['#4d6788', '#6f8cae', '#93b0cc', '#b6cfe2']
const STEAM: Ramp = ['#cfe6ee', '#e4f2f6', '#f6fbfd']

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))
const R = rampDither

/* ------------------------------ helpers ------------------------------ */

/** Rect shader (u,v 0..1), lit from the top left. */
function lit(r: Ramp, base = 0.8, kx = 0.5, ky = 0.2): Shader {
  return (x, y, u, v) => R(r, clamp01(base - u * kx - v * ky), x, y)
}

/** Ellipse shader (u,v -1..1), lit from the top left. */
function litE(r: Ramp, base = 0.62, k = 0.3): Shader {
  return (x, y, u, v) => R(r, clamp01(base - u * k - v * k), x, y)
}

/** A one-pixel sparkle: a bright core with four soft arms. */
function glint(p: Paint, fx: number, fy: number, big = false): void {
  p.setFine(fx, fy, '#ffffff')
  p.setFine(fx - 1, fy, '#dff8ff')
  p.setFine(fx + 1, fy, '#dff8ff')
  p.setFine(fx, fy - 1, '#dff8ff')
  p.setFine(fx, fy + 1, '#dff8ff')
  if (big) {
    p.setFine(fx - 2, fy, '#bfeefa')
    p.setFine(fx + 2, fy, '#bfeefa')
    p.setFine(fx, fy - 2, '#bfeefa')
    p.setFine(fx, fy + 2, '#bfeefa')
  }
}

/** Hanging icicles along a ledge. */
function icicles(p: Paint, x0: number, x1: number, y: number, seed: number, maxLen = 5, gap = 2): void {
  for (let x = x0; x <= x1; x += gap) {
    const n = noise(x, y, seed)
    if (n < 0.25) continue
    const len = 2 + Math.floor(n * maxLen)
    for (let i = 0; i < len; i++) {
      const tip = i >= len - 1
      p.set(x, y + i, tip ? ICE[5]! : i === 0 ? ICE[3]! : ICE[4]!)
    }
    p.set(x, y + len - 1, '#ffffff')
  }
}

/** A lumpy snow drift. */
function drift(p: Paint, cx: number, cy: number, rx: number, ry: number, seed = 1): void {
  p.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
    const t = 0.78 - u * 0.22 - v * 0.42 + (smooth(x / 3, y / 2, seed) - 0.5) * 0.16
    return R(SNOWR, t, x, y)
  })
}

/** A little mound of snow settled on top of something, one row thick. */
function snowCap(p: Paint, x0: number, x1: number, y: number, thick = 2, seed = 3): void {
  for (let x = x0; x <= x1; x++) {
    const th = thick + Math.round((smooth(x / 2.2, 0, seed) - 0.4) * 2.2)
    const edge = Math.min(x - x0, x1 - x)
    const t2 = edge < 1 ? th - 1 : th
    for (let i = 0; i < t2; i++) p.set(x, y + i, i === 0 ? SNOWR[4]! : i === t2 - 1 ? SNOWR[1]! : SNOWR[3 - (x % 3 === 0 ? 1 : 0)]!)
  }
}

/** Wall shader for ice blocks. */
function blocks(r: Ramp, base: number, seed: number, rowH = 7): Shader {
  return (x, y, u, v) => {
    let t = base - u * 0.42 - v * 0.14 + (smooth(x / 5, y / 9, seed) - 0.5) * 0.22
    if (y % rowH === 0) t -= 0.16
    else if ((x + (Math.floor(y / rowH) % 2) * 5) % 10 === 0) t -= 0.08
    return R(r, t, x, y)
  }
}

/** A two-tone faceted crystal prism with a pointed tip: lit left, dark right. */
function prism(p: Paint, cx: number, baseY: number, tipY: number, halfW: number, r: Ramp, lean = 0, waist = 0.35): void {
  const midY = baseY - (baseY - tipY) * waist
  const tipX = cx + lean
  const L: Array<readonly [number, number]> = [[cx - halfW, baseY], [cx - halfW, midY], [tipX, tipY], [tipX, baseY]]
  const Rr: Array<readonly [number, number]> = [[tipX, baseY], [tipX, tipY], [cx + halfW, midY], [cx + halfW, baseY]]
  p.poly(L, (x, y, u, v) => R(r, clamp01(0.86 - v * 0.34 + (smooth(x / 3, y / 5, 4) - 0.5) * 0.1 - u * 0.1), x, y))
  p.poly(Rr, (x, y, u, v) => R(r, clamp01(0.5 - v * 0.3 - u * 0.12 + (smooth(x / 3, y / 5, 5) - 0.5) * 0.1), x, y))
  // bright ridge
  p.line(tipX, tipY + 1, tipX, midY, r[r.length - 1]!)
}

/* ============================== ICE PALACE ============================== */

function window(p: Paint, x: number, y: number, w: number, h: number, f: number): void {
  const pulse = 0.6 + 0.16 * Math.sin((f + x * 0.37) * 1.6)
  // deep blue frame first so the glow pops against pale walls
  p.poly([[x - 1, y + h + 1], [x - 1, y + 2], [x + w / 2, y - 2], [x + w + 1, y + 2], [x + w + 1, y + h + 1]], DEEP[1]!)
  p.poly([[x, y + h], [x, y + 3], [x + w / 2, y], [x + w, y + 3], [x + w, y + h]], (px, py, u, v) => R(GLOW, clamp01(pulse + 0.3 - v * 0.55 - u * 0.15), px, py))
  // frame, mullion and sill
  p.line(x + w / 2, y + 2, x + w / 2, y + h, DEEP[2]!)
  p.rect(x - 1, y + h + 1, w + 2, 1, ICE[5]!)
}

function palaceFrame(f: number): Paint {
  const p = new Paint(96, 112)
  const wall = (seed: number): Shader => blocks(ICE, 0.74, seed)

  // central tower and its tall spire (behind the hall)
  p.rect(36, 40, 24, 36, wall(1))
  prism(p, 48, 42, 3, 12, ICE, 1, 0.62)
  // little crystal turrets on the hall roof
  p.rect(28, 56, 10, 14, wall(2))
  prism(p, 33, 58, 40, 6, ICE, -1, 0.4)
  p.rect(59, 52, 10, 18, wall(3))
  prism(p, 64, 54, 32, 6, ICE, 1, 0.4)
  // the long hall
  p.rect(18, 66, 60, 38, wall(4))
  // side towers (in front, different heights)
  p.rect(6, 54, 20, 50, wall(5))
  prism(p, 16, 56, 22, 11, ICE, -1, 0.42)
  p.rect(70, 46, 20, 58, wall(6))
  prism(p, 80, 48, 12, 11, ICE, 1, 0.4)
  // crystal teeth along the hall roof
  for (let x = 20; x < 76; x += 8) {
    if (x > 26 && x < 70 && (x + 4) % 8 === 0) continue
    p.poly([[x, 67], [x + 3, 61], [x + 6, 67]], (px, py, u, v) => R(ICE, clamp01(0.82 - u * 0.4 - v * 0.2), px, py))
  }
  // buttress shadows between tower and hall
  p.rect(26, 68, 2, 36, (x, y) => R(ICE, 0.3 + (y % 5 === 0 ? 0.06 : 0), x, y))
  p.rect(68, 68, 2, 36, (x, y) => R(ICE, 0.3 + (y % 5 === 0 ? 0.06 : 0), x, y))

  // grand arched gate: bright frame, deep interior, warm-cyan glow on the floor
  p.ellipse(48, 84, 9.6, 9.6, (x, y, u, v) => R(ICE, clamp01(0.95 - u * 0.25 - v * 0.2), x, y))
  p.rect(38.4, 84, 19.2, 20, (x, y, u) => R(ICE, clamp01(0.9 - u * 0.3), x, y))
  p.ellipse(48, 85, 7.2, 7.8, (x, y, u, v) => R(DEEP, clamp01(0.45 - v * 0.3 - u * 0.1), x, y))
  p.rect(40.8, 85, 14.4, 19, (x, y, _u, v) => R([...DEEP, ...GLOW.slice(0, 3)], clamp01(0.25 + v * 0.62), x, y))
  for (let i = 0; i < 4; i++) p.rect(41 + i, 100 + i, 14 - i * 2, 1, (x, y) => R(GLOW, 0.4 + (i % 2) * 0.1, x, y))
  // keystone glints
  p.set(48, 74, ICE[5]!)
  p.set(47, 74, ICE[4]!)

  // glowing windows
  window(p, 44, 46, 8, 14, f)
  window(p, 21, 78, 5, 12, f + 1)
  window(p, 70, 78, 5, 12, f + 2)
  window(p, 13, 72, 6, 12, f + 3)
  window(p, 76, 66, 6, 12, f + 2)
  window(p, 31, 63, 4, 6, f + 2)
  window(p, 62, 59, 4, 6, f + 1)

  // snow resting on every ledge, icicles beneath
  snowCap(p, 36, 59, 70, 3, 1)
  snowCap(p, 20, 34, 66, 3, 2)
  snowCap(p, 62, 76, 66, 3, 5)
  snowCap(p, 6, 25, 55, 3, 6)
  snowCap(p, 70, 89, 47, 3, 7)
  snowCap(p, 28, 38, 56, 2, 8)
  snowCap(p, 59, 68, 52, 2, 9)
  icicles(p, 20, 75, 69, 11, 6, 3)
  icicles(p, 7, 24, 58, 12, 7, 2)
  icicles(p, 71, 88, 50, 13, 7, 2)
  icicles(p, 38, 58, 73, 14, 5, 3)

  // front drifts bury the foot
  drift(p, 48, 108, 46, 6, 2)
  drift(p, 12, 106, 14, 6, 3)
  drift(p, 84, 106, 14, 6, 4)
  // steps up to the gate
  for (let i = 0; i < 3; i++) p.rect(41 - i * 2, 103 + i, 14 + i * 4, 1, (x, y) => R(SNOWR, 0.85 - i * 0.12, x, y))

  p.outline(0.5)

  // shimmer sweeps across the facets
  const band = f * 44 - 24
  p.map((x, y, c) => {
    const d = Math.abs(((x + y * 0.55 - band) % 176 + 176) % 176 - 88) - 80
    if (d > -5 && d < 0 && c !== '#ffffff') return shade(c, 1.28)
    return c
  })
  const spots: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[48, 8], [20, 32], [74, 66]],
    [[84, 22], [14, 70], [50, 54]],
    [[33, 44], [78, 90], [47, 22]],
    [[16, 40], [66, 40], [28, 86]],
  ]
  for (const [i, [x, y]] of spots[f % 4]!.entries()) glint(p, x * 2, y * 2, i === 0)
  return p
}
export const frostPalaceSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(palaceFrame), 380)

/* ============================== IGLOO ============================== */

function iglooFrame(f: number): Paint {
  const p = new Paint(40, 30)
  const cx = 20
  const cy = 24
  // chimney hole and wisp live behind the top
  // dome of snow blocks: ring seams that follow the curve, staggered joints
  p.ellipse(cx, cy, 18, 18, (x, y, u, v) => {
    if (y > 28) return null
    const row = Math.floor((y + 1) / 4)
    let t = 0.84 - u * 0.34 - v * 0.2 + (smooth(x / 4, y / 3, 2) - 0.5) * 0.12
    const seamY = (y + 1) % 4 === 0
    const off = (row % 2) * 4
    const w = 8 - row * 0.4
    const seamX = !seamY && Math.floor((x + off) % w) === 0
    if (seamY) t -= 0.34
    else if (seamX) t -= 0.24
    return R(SNOWR, t, x, y)
  })
  p.rect(0, 28, 40, 2, null)
  // entrance tunnel (a short snow barrel) in front
  p.rect(12, 20, 17, 10, (x, y, u, v) => {
    const row = Math.floor(y / 3)
    let t = 0.88 - u * 0.4 - v * 0.2
    if (y % 3 === 0) t -= 0.17
    else if ((x + (row % 2) * 3) % 6 === 0) t -= 0.1
    return R(SNOWR, t, x, y)
  })
  p.ellipse(20.5, 20.4, 8.5, 5, litE(SNOWR, 0.75, 0.3))
  // dark doorway with a warm glow deep inside
  p.ellipse(20.5, 27, 5, 5.6, (x, y, u, v) => R([DEEP[0]!, DEEP[1]!, '#5a3a3a', WARM[1]!, WARM[2]!, WARM[3]!], clamp01(0.1 + (1 - Math.abs(u)) * 0.2 + Math.max(0, v + 0.45) * 0.75), x, y))
  p.rect(14, 28, 13, 2, (x, y) => R(SNOWR, 0.5 + (x % 2) * 0.1, x, y))
  // little glow spilling on the snow
  for (let x = 17; x <= 24; x++) p.set(x, 29, mix(WARM[3]!, SNOWR[3]!, 0.35))
  // chimney vent
  p.rect(25, 4, 3, 2, STONE[2]!)
  p.rect(25, 4, 3, 1, STONE[4]!)
  // icicles over the door
  icicles(p, 16, 25, 21, 5, 2, 4)
  p.outline(0.58)
  // smoke wisp
  const sm: ReadonlyArray<readonly [number, number]> = [[26, 3], [27, 2], [26, 1], [27, 0]]
  for (let i = 0; i < sm.length; i++) {
    const [sx, sy] = sm[i]!
    const sh = f === 0 ? 0 : (i % 2 ? 1 : -1)
    p.setFine((sx + sh * 0.5) * 2, sy * 2 + 1, STEAM[i < 2 ? 2 : 1]!)
    p.setFine((sx + sh * 0.5) * 2 + 1, sy * 2, STEAM[i < 2 ? 1 : 0]!)
    p.setFine((sx + sh * 0.5) * 2, sy * 2, STEAM[0]!)
  }
  glint(p, 22, 14)
  return p
}
export const iglooSprite: PixelSprite = spriteFrom([0, 1].map(iglooFrame), 600)

/* ============================== ICE FISHING HUT ============================== */

function huntFrame(f: number): Paint {
  const p = new Paint(32, 36)
  // the frozen patch the hut stands on
  p.ellipse(16, 29, 16, 7, (x, y, u, v) => R(ICE, clamp01(0.9 - u * 0.2 - v * 0.35 + (smooth(x / 4, y / 2, 3) - 0.5) * 0.15), x, y))
  p.ellipse(16, 28, 14, 5.4, (x, y, u, v) => R(SNOWR, clamp01(0.75 - u * 0.2 - v * 0.3), x, y))
  // fishing hole
  p.ellipse(25, 31, 4.4, 2.2, (x, y, u, v) => R(DEEP, clamp01(0.5 - v * 0.35 + u * 0.1), x, y))
  p.rect(22, 30, 2, 1, ICE[3]!)
  // shack: red planks
  p.rect(4, 14, 16, 15, (x, y, u, v) => {
    let t = 0.8 - u * 0.4 - v * 0.15
    if ((x - 4) % 3 === 0) t -= 0.12
    return R(RED, t, x, y)
  })
  // gable roof with snow
  p.poly([[2, 15], [12, 7], [22, 15]], (x, y, u, v) => R(WOOD, clamp01(0.75 - u * 0.4 - v * 0.2), x, y))
  p.poly([[1, 15], [12, 5], [23, 15], [20, 15], [12, 9], [4, 15]], (x, y, u) => R(SNOWR, clamp01(0.95 - u * 0.2), x, y))
  p.rect(2, 14, 20, 2, (x, y) => R(SNOWR, 0.82 + (x % 3 === 0 ? 0.1 : -0.05), x, y))
  // door and window with warm light
  p.rect(7, 19, 5, 10, (x, y, u, v) => R(WOOD, clamp01(0.5 - u * 0.3 - v * 0.1), x, y))
  p.set(10, 24, WARM[3]!)
  p.rect(14, 19, 4, 4, (x, y, _u, v) => R(WARM, clamp01(0.85 - v * 0.3), x, y))
  p.rect(14, 19, 4, 4, (x, y) => ((x === 15 || y === 20) && (x + y) % 1 === 0 ? WOOD[1]! : null))
  p.rect(13, 23, 6, 1, WOOD[2]!)
  // stove pipe
  p.rect(16, 5, 2, 6, STONE[1]!)
  p.rect(15, 4, 4, 1, STONE[3]!)
  // rod leaning on the shack, line into the hole, red bobber
  p.line(21, 27, 28, 12, WOOD[3]!)
  p.outline(0.55)
  p.line(28, 12, 25, 31, '#e6f2f8', 1)
  p.set(25, 30, '#e8483a')
  p.set(25, 29, '#ffffff')
  // smoke
  for (let i = 0; i < 4; i++) {
    const sx = 17 + (f ? (i % 2 ? 1 : 0) : (i % 2 ? 0 : 1)) + i * 0.4
    p.setFine(sx * 2, (3 - i) * 2 + 1, STEAM[i < 2 ? 2 : 1]!)
    p.setFine(sx * 2 + 1, (3 - i) * 2, STEAM[i < 2 ? 1 : 0]!)
  }
  snowCap(p, 3, 21, 14, 1, 4)
  glint(p, 10, 58)
  return p
}
export const iceFishingHutSprite: PixelSprite = spriteFrom([0, 1].map(huntFrame), 650)

/* ============================== MAMMOTH ============================== */

/** Shaggy fur shader: vertical strands over a lit base. */
function furShader(r: Ramp, seed: number, base = 0.6, k = 0.3): Shader {
  return (x, y, u, v) => {
    const strand = smooth(x / 1.3, y / 5, seed) - 0.5
    return R(r, clamp01(base - u * k - v * k + strand * 0.55), x, y)
  }
}

function mammothFrame(f: number): Paint {
  const p = new Paint(48, 40)
  const bob = f === 1 ? 1 : 0
  // legs: shaggy columns with ragged hems
  const legs: ReadonlyArray<readonly [number, number, number]> = [[31, 24, 1], [38, 26, 2], [10, 25, 3], [19, 27, 4]]
  for (const [lx, top, sd] of legs) {
    p.rect(lx, top, 7, 40 - top, (x, y, u, v) => R(FUR, clamp01(0.55 - u * 0.35 - v * 0.1 + (smooth(x / 1.2, y / 4, sd) - 0.5) * 0.5 - (lx > 25 ? 0.12 : 0)), x, y))
    for (let x = lx; x < lx + 7; x++) if (noise(x, lx, 7) > 0.55) p.set(x, 39, null)
    p.rect(lx + 1, 38, 5, 1, FUR[0]!)
  }
  // body: a big domed barrel with a high shoulder hump
  p.ellipse(28, 19 + bob, 19, 13, furShader(FUR, 11, 0.64, 0.3))
  p.ellipse(15, 13 + bob, 10, 11, furShader(FUR, 12, 0.7, 0.28))
  // long fringe along the belly
  for (let x = 12; x <= 44; x++) {
    const n = noise(x, 3, 5)
    const len = 1 + Math.floor(n * 4)
    for (let i = 0; i < len; i++) p.set(x, 30 + i + Math.round(Math.sin(x * 0.7)), R(FUR, 0.28 - (x - 12) * 0.002 + n * 0.1, x, 30 + i))
  }
  // back leg shading band between body and legs
  // trunk: curved, ringed, swaying
  const sw = f === 1 ? 2 : 0
  const trunk: ReadonlyArray<readonly [number, number]> = [[9, 17 + bob], [7, 22], [6.5, 27], [6.5 + sw * 0.6, 31], [7 + sw, 34]]
  for (let i = 0; i < trunk.length - 1; i++) {
    const [x0, y0] = trunk[i]!
    const [x1, y1] = trunk[i + 1]!
    p.line(x0, y0, x1, y1, (x, y, t) => R(FUR, 0.55 - t * 0.0 + (y % 3 === 0 ? -0.12 : 0.05) - (x % 2) * 0.04, x, y), 5.2 - i * 0.7)
  }
  p.ellipse(7.5 + sw, 35, 2.4, 1.6, FUR[1]!)
  p.set(7 + sw, 36, FUR[0]!)
  // tusks sweeping forward and up
  const tusk: ReadonlyArray<readonly [number, number]> = [[12, 21 + bob], [8, 27], [3, 29], [0, 25], [0, 19]]
  for (let i = 0; i < tusk.length - 1; i++) {
    const [x0, y0] = tusk[i]!
    const [x1, y1] = tusk[i + 1]!
    p.line(x0, y0, x1, y1, (x, y, t) => R(IVORY, 0.85 - t * 0.2 - ((x + y) % 2) * 0.08, x, y), 3 - i * 0.55)
  }
  p.set(0, 19, IVORY[3]!)
  // ear, brow, eye
  p.ellipse(18, 15 + bob, 2.4, 3.2, litE(FUR, 0.4, 0.2))
  p.rect(10, 13 + bob, 4, 1, FUR[0]!)
  p.set(10, 14 + bob, '#140c0a')
  p.set(11, 14 + bob, '#140c0a')
  p.setFine(21, 29 + bob * 2, '#ffe9c0')
  // top tuft of the head
  for (let i = 0; i < 5; i++) p.set(11 + i, 3 + bob - (i % 2), FUR[2 + (i % 2)]!)
  p.outline(0.5)
  // dusting of snow on the hump
  for (let x = 19; x <= 36; x++) if (noise(x, 9, 2) > 0.45) p.set(x, 8 + bob + Math.round((x - 28) * (x - 28) * 0.012), SNOWR[3]!)
  return p
}
export const mammothSprite: PixelSprite = spriteFrom([0, 1].map(mammothFrame), 700)

/* ============================== YETI ============================== */

function yetiFrame(f: number): Paint {
  const p = new Paint(32, 40)
  const fur = (seed: number, base = 0.66): Shader => furShader(SNOWR, seed, base, 0.3)
  // feet
  p.ellipse(10, 37, 5.2, 2.6, litE(YETI_FACE, 0.7, 0.25))
  p.ellipse(22, 37, 5.2, 2.6, litE(YETI_FACE, 0.5, 0.25))
  for (const x of [7, 10, 13, 19, 22, 25]) p.set(x, 38, YETI_FACE[0]!)
  // legs and body
  p.rect(7, 30, 7, 7, fur(3, 0.6))
  p.rect(18, 30, 7, 7, fur(4, 0.5))
  p.ellipse(16, 24, 12, 12, fur(5, 0.7))
  // belly patch
  p.ellipse(16, 27, 6.5, 6.5, (x, y, u, v) => R(SNOWR, clamp01(0.9 - u * 0.2 - v * 0.25), x, y))
  // arms: left hangs; right (viewer's right) waves in frame 1
  p.ellipse(5, 25, 4, 9, fur(6, 0.62))
  p.ellipse(4.5, 33, 3.4, 3, litE(YETI_FACE, 0.6, 0.25))
  if (f === 0) {
    p.ellipse(27, 25, 4, 9, fur(7, 0.5))
    p.ellipse(27.5, 33, 3.4, 3, litE(YETI_FACE, 0.45, 0.25))
  } else {
    p.poly([[23, 20], [30, 17], [31, 9], [27, 9], [26, 14], [22, 16]], fur(7, 0.55))
    p.ellipse(28.5, 7.5, 3.3, 3.2, litE(YETI_FACE, 0.5, 0.25))
    for (const x of [26.5, 28.5, 30.5]) p.set(x, 4, YETI_FACE[1]!)
  }
  // head: shaggy mane and a blue-grey face
  p.ellipse(15, 12, 9.5, 9, fur(8, 0.74))
  for (let x = 7; x <= 23; x += 2) p.set(x, 3 - (x % 4 === 1 ? 1 : 0), SNOWR[3]!)
  p.ellipse(14.4, 13, 6, 5.4, (x, y, u, v) => R(YETI_FACE, clamp01(0.78 - u * 0.25 - v * 0.2), x, y))
  // brow, eyes, cheeks, nose, smile
  p.rect(9, 10, 11, 1, SNOWR[2]!)
  if (f === 1) {
    p.rect(10, 12, 3, 1, '#1c2538')
    p.rect(16, 12, 3, 1, '#1c2538')
  } else {
    p.rect(10, 11, 3, 3, '#1c2538')
    p.rect(16, 11, 3, 3, '#1c2538')
    p.setFine(21, 23, '#ffffff')
    p.setFine(33, 23, '#ffffff')
  }
  p.set(13, 15, YETI_FACE[0]!)
  p.set(14, 15, YETI_FACE[0]!)
  p.set(10, 15, mix(YETI_FACE[2]!, '#e88a98', 0.5))
  p.set(18, 15, mix(YETI_FACE[2]!, '#e88a98', 0.5))
  p.rect(11, 17, 7, 1, '#1c2538')
  p.set(10, 16, '#1c2538')
  p.set(18, 16, '#1c2538')
  p.set(12, 18, '#ffffff')
  p.set(15, 18, '#ffffff')
  p.outline(0.6)
  return p
}
export const yetiSprite: PixelSprite = spriteFrom([0, 1].map(yetiFrame), 650)

/* ============================== SLED DOGS ============================== */

function husky(p: Paint, x: number, y: number, f: number, seed: number): void {
  // legs
  const step = (f + seed) % 2
  p.rect(x + 3, y + 7, 2, 4 + (step ? 0 : 0), lit(HUSKY, 0.7, 0.4, 0))
  p.rect(x + 8, y + 7, 2, 4, lit(HUSKY, 0.5, 0.4, 0))
  p.rect(x + 3 + step, y + 10, 2, 1, HUSKY[0]!)
  p.rect(x + 8 - step, y + 10, 2, 1, HUSKY[0]!)
  // body
  p.ellipse(x + 7, y + 5.5, 6, 3.6, (px, py, u, v) => R(HUSKY, clamp01(0.84 - u * 0.2 - v * 0.55 + (v < -0.2 ? 0.0 : 0) - (v > 0.1 ? 0.1 : 0)), px, py))
  // white belly and chest
  p.ellipse(x + 5, y + 7.6, 3.4, 1.4, HUSKY[4]!)
  // head facing left, with a cream mask
  p.ellipse(x + 2.6, y + 3.4, 3, 2.7, litE(HUSKY, 0.68, 0.2))
  p.ellipse(x + 1.6, y + 4.4, 1.9, 1.4, HUSKY[4]!)
  // ears
  p.poly([[x + 2, y + 1.5], [x + 3, y - 1], [x + 4.5, y + 1.6]], HUSKY[1]!)
  p.poly([[x + 4, y + 1.7], [x + 5.4, y - 0.5], [x + 6.2, y + 2]], HUSKY[0]!)
  p.set(x - 0.5, y + 4, '#191a22')
  p.set(x + 2, y + 3, '#e8f6ff')
  p.setFine(x * 2 + 5, y * 2 + 6, '#1a2438')
  // tongue on alternate frames
  if (step) p.set(x + 0.5, y + 6, '#e8607a')
  // tail curled up and wagging
  const tw = step ? -1 : 1
  p.line(x + 12, y + 4, x + 13 + tw, y + 1, HUSKY[3]!, 1.6)
  p.set(x + 13 + tw, y + 1, HUSKY[4]!)
}

function sledDogsFrame(f: number): Paint {
  const p = new Paint(56, 24)
  // traces from the dogs to the sled
  const dogs: ReadonlyArray<readonly [number, number, number]> = [[0, 10, 0], [12, 7, 1], [24, 4, 2]]
  // the sled: a wooden basket on curved runners, cargo under a tarp
  const sx = 38
  p.rect(sx, 17, 18, 2, lit(WOOD, 0.8, 0.5, 0.3))
  p.line(sx - 3, 16, sx + 1, 20, WOOD[3]!, 1.4)
  p.line(sx + 1, 21, sx + 18, 21, '#c9d6de', 1.4)
  p.line(sx - 3, 18, sx + 1, 21, '#c9d6de', 1.4)
  p.rect(sx + 2, 8, 15, 9, (x, y, u, v) => R(WOOD, clamp01(0.82 - u * 0.4 - v * 0.2 - (y % 3 === 0 ? 0.12 : 0)), x, y))
  p.rect(sx + 3, 5, 13, 4, (x, y, u, v) => R(RED, clamp01(0.82 - u * 0.4 - v * 0.2), x, y))
  p.rect(sx + 3, 4, 13, 1, SNOWR[3]!)
  p.rect(sx + 8, 5, 1, 12, '#6b4a32')
  p.rect(sx + 14, 3, 3, 2, FUR[3]!)
  p.line(sx + 17, 8, sx + 19, 3, WOOD[3]!, 1)
  for (const [dx, dy, s] of dogs) {
    p.line(dx + 14, dy + 5, sx, 14, '#5b4030', 1)
    husky(p, dx, dy, f, s)
  }
  p.outline(0.55)
  return p
}
export const sledDogsSprite: PixelSprite = spriteFrom([0, 1].map(sledDogsFrame), 300)

/* ============================== ICE BEAR ============================== */

function bearFrame(f: number): Paint {
  const p = new Paint(36, 24)
  const bob = f === 1 ? 1 : 0
  const fur = (seed: number, base: number): Shader => (x, y, u, v) => R(BEAR, clamp01(base - u * 0.3 - v * 0.3 + (smooth(x / 1.4, y / 3, seed) - 0.5) * 0.35), x, y)
  // legs: front pair and back pair, stepping
  const st = f === 1 ? 1 : 0
  p.rect(23 + st, 15, 5, 9, fur(2, 0.42))
  p.rect(14 - st, 15, 5, 9, fur(3, 0.5))
  p.rect(8 + st, 15, 5, 9, fur(1, 0.7))
  p.rect(28 - st, 15, 5, 9, fur(4, 0.5))
  for (const x of [8 + st, 14 - st, 23 + st, 28 - st]) {
    p.rect(x, 23, 5, 1, BEAR[0]!)
    p.set(x + 2, 22, BEAR[0]!)
  }
  // body: long and low with a shoulder hump
  p.ellipse(21, 12 + bob * 0.5, 13, 7.4, (x, y, u, v) => R(BEAR, clamp01(0.82 - u * 0.25 - v * 0.5 + (smooth(x / 1.4, y / 3, 5) - 0.5) * 0.3), x, y))
  p.ellipse(11, 11, 6, 6.5, fur(6, 0.8))
  // head: long snout low to the ground-left
  p.ellipse(6, 12 + bob, 5.2, 4.6, fur(7, 0.82))
  p.ellipse(2.4, 14 + bob, 3, 2.3, fur(8, 0.82))
  p.rect(0, 13 + bob, 2, 2, '#1c2230')
  p.set(5, 10 + bob, '#1c2230')
  p.setFine(11, 21 + bob * 2, '#ffffff')
  p.set(3, 16 + bob, '#d96a7a')
  // ears
  p.ellipse(8.5, 8 + bob, 1.7, 1.7, litE(BEAR, 0.6, 0.2))
  p.ellipse(9.2, 8.2 + bob, 0.8, 0.8, BEAR[0]!)
  p.outline(0.6)
  return p
}
export const iceBearSprite: PixelSprite = spriteFrom([0, 1].map(bearFrame), 700)

/* ============================== SNOW VILLAGER ============================== */

const PARKA: Ramp = ['#5a1c1c', '#8a2a26', '#b94736', '#dc6a4a']
const FURW: Ramp = ['#8a8aa0', '#b8bccb', '#e2e5ec', '#faf8f4']
const MITT: Ramp = ['#3a2418', '#5a3a26', '#82583a', '#a87a52']
const SKIN_IN: Ramp = ['#9a5a4c', '#d08e72', '#eeb596', '#fad3b4']
const PANTS: Ramp = ['#2a3a4a', '#3e566a', '#5a7890', '#7898b0']
const BOOT: Ramp = ['#4a3426', '#6c4c36', '#8f6a4c', '#b08a68']

const villagerSpec: PersonSpec = {
  skin: SKIN_IN,
  torso: PARKA,
  sleeve: PARKA,
  hands: MITT,
  legs: PANTS,
  boots: BOOT,
  skirt: { ramp: PARKA, flare: 0.9, hem: FURW[2]! },
  belt: '#2c8584',
  deco: (p, c) => {
    // zig-zag trim across the chest and a fur collar
    for (let x = 4; x <= 11; x++) p.set(x, c.tt + 4 + (x % 2), x % 2 ? '#f4e4b0' : '#2c8584')
    for (let x = 5; x <= 10; x++) p.set(x, c.tt, FURW[3 - (x % 2)]!)
  },
  head: (p, c) => {
    const cx = c.hc
    const top = c.ht
    // fur-trimmed hood, face peeking out
    p.ellipse(cx, top + 4, 5.1, 5, (x, y, u, v) => R(FURW, clamp01(0.82 - u * 0.3 - v * 0.2 + (smooth(x / 1.2, y / 1.2, 9) - 0.5) * 0.4), x, y))
    p.ellipse(cx - 0.2, top + 4.4, 3.5, 3.4, (x, y, u, v) => R(SKIN_IN, clamp01(0.72 - u * 0.25 - v * 0.2), x, y))
    p.set(cx - 2, top + 4, '#241519')
    p.set(cx + 1, top + 4, '#241519')
    p.set(cx - 3, top + 5, '#e87a78')
    p.set(cx + 2, top + 5, '#e87a78')
    p.set(cx - 1, top + 6, shade(SKIN_IN[1]!, 0.85))
    p.set(cx, top + 6, shade(SKIN_IN[1]!, 0.85))
    // pointed hood peak in parka red
    p.poly([[cx - 3, top + 0.4], [cx, top - 2], [cx + 3, top + 0.4]], (x, y, u, v) => R(PARKA, clamp01(0.7 - u * 0.4 - v * 0.2), x, y))
    p.set(cx, top - 2, FURW[3]!)
  },
}
export const snowVillagerSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map((f) => paintPerson(villagerSpec, f)), 220)

/* ============================== SNOW LANTERN ============================== */

function lanternFrame(f: number): Paint {
  const p = new Paint(12, 28)
  // stepped stone base and post
  p.rect(2, 24, 8, 4, lit(STONE, 0.85, 0.5, 0.3))
  p.rect(3, 12, 6, 12, lit(STONE, 0.8, 0.5, 0.1))
  p.set(4, 17, STONE[1]!)
  p.set(7, 20, STONE[1]!)
  // lamp box with warm light
  const fl = f === 0 ? 0.85 : 0.7
  p.rect(2, 6, 8, 7, lit(STONE, 0.7, 0.4, 0.2))
  p.rect(3, 7, 6, 5, (x, y, u, v) => R(WARM, clamp01(fl - v * 0.35 - Math.abs(u - 0.5) * 0.25), x, y))
  p.rect(5, 7, 1, 5, WARM[0]!)
  // snow-capped roof
  p.poly([[0.5, 7], [6, 2], [11.5, 7]], lit(STONE, 0.75, 0.5, 0.2))
  p.ellipse(6, 3.6, 4.7, 2.2, litE(SNOWR, 0.85, 0.15))
  p.rect(1, 6, 10, 1, SNOWR[3]!)
  p.set(5, 0, SNOWR[4]!)
  p.set(6, 0, SNOWR[3]!)
  snowCap(p, 1, 10, 24, 1, 7)
  p.outline(0.55)
  p.setFine(11 + f, 18, WARM[4]!)
  return p
}
export const snowLanternSprite: PixelSprite = spriteFrom([0, 1].map(lanternFrame), 340)

/* ============================== FROZEN SHIPWRECK ============================== */

function shipwreckFrame(): Paint {
  const p = new Paint(80, 56)
  const plank = (seed: number, base: number): Shader => (x, y, u, v) => {
    let t = base - u * 0.25 - v * 0.34 + (smooth(x / 6, y / 1.2, seed) - 0.5) * 0.2
    if ((y + Math.floor(x / 11)) % 4 === 0) t -= 0.17
    return R(WOOD, t, x, y)
  }
  // the ice the ship is locked in
  p.ellipse(40, 47, 39, 9, (x, y, u, v) => R(ICE, clamp01(0.88 - u * 0.2 - v * 0.38 + (smooth(x / 4, y / 2, 4) - 0.5) * 0.18), x, y))
  // stern ribs showing through the broken side (right end)
  for (let i = 0; i < 4; i++) p.line(60 + i * 4, 31 + i * 0.6, 62 + i * 4, 46, WOOD[1]!, 1.8)
  // hull listing to the right: bow high on the left
  p.poly([[3, 20], [14, 33], [38, 40], [64, 40], [68, 32], [66, 43], [46, 50], [22, 49], [9, 40]], plank(2, 0.8))
  // deck seen along the upper edge, gunwale and wale
  p.poly([[4, 20], [68, 31], [66, 34], [8, 24]], (x, y, u) => R(WOOD, clamp01(0.95 - u * 0.3), x, y))
  p.line(3, 20, 68, 31, WOOD[3]!, 1.4)
  p.line(8, 28, 64, 38, WOOD[0]!, 1)
  // bowsprit
  p.line(3, 20, -0.3, 15.5, WOOD[3]!, 1.8)
  // broken mast leaning, with its jagged top
  p.line(40, 31, 34, 5, WOOD[2]!, 3.4)
  p.poly([[31, 6], [34, 1], [35, 6], [37, 4], [37, 9]], WOOD[3]!)
  p.line(26, 15, 49, 14, WOOD[3]!, 1.4)
  // frozen torn sail: stiff, pale, hanging with ragged tatters
  p.poly([[27, 15], [49, 14], [48, 25], [45, 28], [42, 24], [38, 30], [34, 25], [31, 29], [28, 23]], (x, y, u, v) => R(SNOWR, clamp01(0.86 - u * 0.2 - v * 0.35 + (smooth(x / 2, y / 6, 3) - 0.5) * 0.3), x, y))
  for (const [x, y] of [[32, 19], [39, 20], [45, 18]] as const) p.line(x, y, x + 1, y + 4, SNOWR[1]!, 1)
  // rigging
  p.line(34, 7, 4, 20, '#c8d8e2', 1)
  p.line(36, 8, 66, 31, '#c8d8e2', 1)
  // portholes, one glowing faintly
  p.ellipse(20, 36, 1.8, 1.8, DEEP[0]!)
  p.ellipse(30, 39, 1.8, 1.8, GLOW[1]!)
  p.ellipse(46, 42, 1.8, 1.8, DEEP[0]!)
  // broken planks gaping near the stern
  p.poly([[54, 36], [60, 38], [58, 44], [53, 42]], DEEP[0]!)
  // ice crusting the hull
  for (let x = 4; x < 68; x++) {
    const y0 = 20 + (x - 3) * 0.17
    if (noise(x, 1, 6) > 0.35) p.set(x, y0 - 1, SNOWR[4]!)
    if (noise(x, 2, 6) > 0.45) p.set(x, y0, SNOWR[3]!)
  }
  for (let x = 8; x < 66; x += 2) {
    const n = noise(x, 5, 3)
    const yy = 30 + (x - 8) * 0.12
    if (n > 0.4) for (let i = 0; i < 2 + n * 4; i++) p.set(x, Math.round(yy + i), ICE[4 - (i % 2)]!)
  }
  drift(p, 20, 48, 20, 5, 5)
  drift(p, 58, 50, 18, 4, 6)
  drift(p, 40, 53, 14, 3.4, 7)
  p.outline(0.5)
  glint(p, 56, 84)
  glint(p, 120, 70)
  glint(p, 20, 98)
  return p
}
export const frozenShipwreckSprite: PixelSprite = spriteFrom([shipwreckFrame()], 1000)

/* ============================== HOT SPRING ============================== */

function hotSpringFrame(f: number): Paint {
  const p = new Paint(48, 32)
  // snowy ground ring
  p.ellipse(24, 22, 23, 10, (x, y, u, v) => R(SNOWR, clamp01(0.85 - u * 0.2 - v * 0.3), x, y))
  // water: turquoise, lighter in the middle, with a glossy rim
  p.ellipse(24, 21, 17.5, 7.6, (x, y, u, v) => R(TURQ, clamp01(0.45 + (1 - Math.hypot(u, v)) * 0.45 - v * 0.15 + (smooth(x / 3 + f * 0.9, y / 1.5, 2) - 0.5) * 0.22), x, y))
  p.ellipse(24, 21, 17.5, 7.6, (_x, _y, u, v) => (u * u + v * v > 0.86 ? TURQ[4]! : null))
  // rocks around the edge, in front and behind
  const rocks: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [5, 20, 5, 4.4, 1], [10, 12, 5, 4, 2], [20, 8, 4.6, 3.6, 3], [32, 8.6, 5, 3.8, 4], [41, 13, 5, 4.4, 5],
    [43, 21, 4.6, 4.4, 6], [36, 28, 5.6, 3.6, 7], [24, 29.4, 6.5, 2.6, 8], [12, 27.6, 5.6, 3.8, 9],
  ]
  for (const [rx, ry, w, h, sd] of rocks) {
    p.ellipse(rx, ry, w, h, (x, y, u, v) => R(STONE, clamp01(0.68 - u * 0.3 - v * 0.3 + (smooth(x / 2, y / 2, sd) - 0.5) * 0.3), x, y))
    p.ellipse(rx - 0.6, ry - h * 0.45, w * 0.8, h * 0.45, (x, y, u, v) => R(SNOWR, clamp01(0.92 - u * 0.2 - v * 0.2), x, y))
  }
  p.outline(0.58)
  // bubbles
  for (let i = 0; i < 3; i++) {
    const bx = 17 + i * 6 + (f % 2)
    const by = 20 + ((i + f) % 3)
    p.set(bx, by, TURQ[4]!)
  }
  // steam rising in lazy curls, phase-shifted per frame
  for (let i = 0; i < 5; i++) {
    for (let k = 0; k < 3; k++) {
      const t = ((k * 10 + f * 2.5 + i * 4) % 30) / 30
      const x = 12 + i * 6 + Math.sin(t * 6 + i * 2) * 2
      const y = 17 - t * 15
      const c = t < 0.35 ? '#ffffff' : t < 0.7 ? STEAM[2]! : STEAM[1]!
      const r = 1.3 + t * 1.3
      p.ellipse(x, y, r, r * 0.8, c)
    }
  }
  return p
}
export const hotSpringSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(hotSpringFrame), 260)

/* ============================== FROST GIANT RUIN ============================== */

function giantFrame(f: number): Paint {
  const p = new Paint(64, 56)
  const rock = (seed: number, base: number): Shader => (x, y, u, v) => R(STONE, clamp01(base - u * 0.35 - v * 0.3 + (smooth(x / 3, y / 3, seed) - 0.5) * 0.32), x, y)
  // ear blocks, then the squared skull and jaw (half buried, tilted back)
  p.rect(3, 24, 5, 10, rock(3, 0.5))
  p.rect(43, 24, 5, 10, rock(4, 0.4))
  p.poly([[8, 42], [7, 16], [12, 6], [24, 2], [36, 3], [43, 8], [45, 18], [44, 42], [36, 46], [16, 46]], rock(1, 0.8))
  // horned helm with a studded band
  p.poly([[7, 17], [12, 6], [24, 2], [36, 3], [43, 8], [45, 17], [26, 14]], rock(2, 0.74))
  p.line(7, 17, 45, 17, STONE[0]!, 1)
  for (let x = 11; x < 44; x += 5) p.set(x, 18, STONE[5]!)
  p.poly([[8, 9], [3, 3], [2, 0], [8, 4], [12, 7]], (x, y, u) => R(IVORY, clamp01(0.8 - u * 0.1), x, y))
  p.poly([[41, 6], [46, 1], [49, 0], [47, 5], [44, 10]], (x, y, u) => R(IVORY, clamp01(0.6 - u * 0.2), x, y))
  // heavy brow, cheekbones and nose
  p.rect(10, 21, 32, 3, (x, y, u) => R(STONE, 0.22 + u * 0.1 + (x % 3 === 0 ? 0.05 : 0), x, y))
  p.poly([[11, 31], [17, 33], [15, 37], [10, 35]], rock(5, 0.86))
  p.poly([[41, 31], [35, 33], [37, 37], [42, 35]], rock(5, 0.5))
  p.poly([[24, 24], [28, 24], [31, 35], [23, 35]], (x, y, u) => R(STONE, 0.28 + u * 0.4, x, y))
  p.rect(23, 35, 3, 1, STONE[0]!)
  p.rect(27, 35, 3, 1, STONE[0]!)
  // sunken eyes with a cold glow
  const gl = f === 0 ? 2 : 3
  p.poly([[12, 26], [21, 25], [21, 29], [14, 30]], DEEP[0]!)
  p.poly([[31, 25], [40, 26], [38, 30], [31, 29]], DEEP[0]!)
  p.poly([[15, 27], [20, 26.5], [20, 28.5], [16, 29]], GLOW[gl - 1]!)
  p.poly([[32, 26.5], [37, 27], [36, 29], [32, 28.5]], GLOW[gl - 1]!)
  p.set(18, 27, GLOW[4]!)
  p.set(34, 27, GLOW[4]!)
  // grim mouth with chipped teeth
  p.rect(16, 39, 20, 2, STONE[0]!)
  for (let x = 17; x < 36; x += 3) p.rect(x, 39, 2, 1, STONE[5]!)
  // cracks
  p.line(40, 8, 36, 18, STONE[0]!, 1)
  p.line(36, 18, 38, 24, STONE[0]!, 1)
  p.line(12, 30, 13, 40, STONE[0]!, 1)
  // missing chunk at the lower right, showing broken stone
  p.poly([[39, 36], [47, 38], [45, 46], [38, 43]], (x, y) => R(STONE, 0.5 + (x + y) % 3 * 0.06, x, y))
  // ice beard frozen on the jaw
  for (let x = 10; x <= 42; x += 2) {
    const len = 5 + Math.floor(noise(x, 4, 9) * 7)
    for (let i = 0; i < len; i++) p.set(x, 42 + i, ICE[5 - Math.min(2, Math.floor(i / 4))]!)
    p.set(x + 1, 42, ICE[4]!)
  }
  // snow piled on the crown and half-burying the base
  snowCap(p, 14, 38, 2, 3, 4)
  drift(p, 26, 51, 28, 6, 2)
  drift(p, 5, 51, 8, 5, 3)
  // shattered axe: handle slanting from the snow, blade half buried
  p.line(61, 50, 53, 20, WOOD[2]!, 2.4)
  p.line(60, 50, 52, 20, WOOD[3]!, 1)
  p.poly([[53, 20], [49, 12], [53, 14], [56, 11], [59, 17], [54, 23]], (x, y, u, v) => R(ICE_STEEL, clamp01(0.85 - u * 0.4 - v * 0.2), x, y))
  p.poly([[57, 46], [63, 43], [63, 52], [58, 54]], (x, y, u) => R(ICE_STEEL, clamp01(0.75 - u * 0.4), x, y))
  drift(p, 56, 55, 8, 3, 5)
  // fallen stone fragments
  for (const [x, y, w] of [[4, 54, 2.6], [45, 53, 2], [15, 54, 1.8]] as const) p.ellipse(x, y, w, w * 0.7, rock(7, 0.7))
  p.outline(0.5)
  glint(p, 60, 24)
  glint(p, 112, 18)
  return p
}
const ICE_STEEL: Ramp = ['#34455c', '#5b7490', '#89a6bd', '#bcd4e2', '#e6f3f8']
export const frostGiantRuinSprite: PixelSprite = spriteFrom([0, 1].map(giantFrame), 700)

/* ============================== ICE SPIRE ============================== */

function spireFrame(f: number): Paint {
  const p = new Paint(24, 48)
  drift(p, 12, 45, 11, 3, 2)
  // clustered crystals
  prism(p, 6, 44, 28, 3, ICE, -1, 0.35)
  prism(p, 18, 45, 24, 4, ICE, 1, 0.38)
  prism(p, 12, 45, 2, 6, ICE, 0, 0.55)
  // glowing core inside the main crystal
  const glow = f === 0 ? 1 : 2
  p.ellipse(12, 30, 2.1, 9, (x, y, u, v) => R(GLOW, clamp01(0.5 + glow * 0.12 + (1 - Math.abs(v)) * 0.25 - Math.abs(u) * 0.2), x, y))
  p.set(12, 28, GLOW[4]!)
  drift(p, 12, 46, 10, 2.6, 4)
  p.outline(0.5)
  glint(p, f === 0 ? 20 : 17, f === 0 ? 14 : 30)
  glint(p, f === 0 ? 8 : 12, f === 0 ? 70 : 24, true)
  return p
}
export const iceSpireSprite: PixelSprite = spriteFrom([0, 1].map(spireFrame), 700)

/* ============================== AURORA STONE ============================== */

function auroraFrame(f: number): Paint {
  const p = new Paint(24, 40)
  // a tall, leaning standing stone, carved smooth on the front
  p.poly([[4, 38], [4, 15], [7, 6], [11, 1], [16, 3], [19, 10], [20, 38]], (x, y, u, v) => R(STONE, clamp01(0.62 - u * 0.35 - v * 0.15 + (smooth(x / 3, y / 4, 3) - 0.5) * 0.28), x, y))
  p.poly([[11, 1], [16, 3], [19, 10], [14, 8]], (x, y) => R(STONE, 0.45 + (x % 2) * 0.05, x, y))
  const col = (i: number, t0: number): Hex => {
    const t = (Math.sin(f * 1.5708 - i * 0.9) + 1) / 2
    return mix(i % 2 ? '#8a5cff' : '#3dffa2', '#f2fff8', clamp01(t * 0.5 + t0))
  }
  // carved runes: strokes that pulse in a travelling wave
  const runes: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number]>> = [
    [[12, 6, 12, 10], [9, 8, 15, 8]],
    [[8, 14, 12, 12], [12, 12, 16, 14], [12, 12, 12, 17]],
    [[9, 21, 15, 21], [9, 21, 12, 25], [15, 21, 12, 25]],
    [[12, 28, 12, 33], [9, 30, 12, 28], [15, 30, 12, 28]],
  ]
  runes.forEach((r, i) => {
    const c = col(i, 0.1)
    // soft aura on the stone around each rune
    for (const [x0, y0, x1, y1] of r) p.line(x0, y0, x1, y1, mix(c, STONE[2]!, 0.7), 3)
  })
  runes.forEach((r, i) => {
    for (const [x0, y0, x1, y1] of r) p.line(x0, y0, x1, y1, col(i, 0.15), 1)
  })
  snowCap(p, 8, 16, 2, 2, 3)
  drift(p, 12, 38, 11, 2.6, 6)
  p.outline(0.5)
  const a = f % 2 ? '#8a5cff' : '#3dffa2'
  p.setFine(3 + f * 3, 24 - f * 7, a)
  p.setFine(42 - f * 4, 40 - f * 6, mix(a, '#ffffff', 0.5))
  p.setFine(24 + f * 2, 4 + f * 3, mix(a, '#ffffff', 0.4))
  return p
}
export const auroraStoneSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(auroraFrame), 320)

/* ============================== SKATING POND ============================== */

function pondFrame(): Paint {
  const p = new Paint(64, 32)
  p.ellipse(32, 16, 32, 16, (x, y, u, v) => R(SNOWR, clamp01(0.8 - u * 0.15 - v * 0.2 + (smooth(x / 3, y / 2, 3) - 0.5) * 0.3), x, y))
  p.ellipse(32, 16.4, 29, 13.4, (x, y, u, v) => R(ICE, clamp01(0.78 - u * 0.18 - v * 0.34 + Math.sin((x + y * 1.5) * 0.35) * 0.04 + (smooth(x / 6, y / 3, 6) - 0.5) * 0.14), x, y))
  // skate scratches: long pale arcs and figure-eights
  const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, c: Hex): void => {
    for (let i = 0; i <= 40; i++) {
      const a = a0 + ((a1 - a0) * i) / 40
      p.setFine((cx + Math.cos(a) * rx) * 2, (cy + Math.sin(a) * ry) * 2, c)
    }
  }
  arc(24, 16, 14, 7, 0.3, 4.6, ICE[5]!)
  arc(38, 17, 12, 6, 3.5, 8.4, ICE[5]!)
  arc(32, 15, 22, 9, 0.9, 2.8, ICE[4]!)
  arc(32, 18, 18, 7, 4.0, 5.6, ICE[4]!)
  arc(30, 16, 8, 4, 1, 6, '#ffffff')
  // glossy highlight streaks
  p.line(12, 12, 20, 8, '#f4ffff', 1)
  p.line(44, 24, 52, 20, ICE[5]!, 1)
  glint(p, 42, 14)
  glint(p, 90, 38)
  // a little crack
  p.line(46, 12, 50, 15, ICE[2]!, 1)
  p.line(50, 15, 49, 18, ICE[2]!, 1)
  return p
}
export const skatingPondSprite: PixelSprite = spriteFrom([pondFrame()], 1000)

/* ------------------------------ bundle ------------------------------ */

export const frostPalace = frostPalaceSprite
export const igloo = iglooSprite
export const iceFishingHut = iceFishingHutSprite
export const frozenShipwreck = frozenShipwreckSprite
export const hotSpring = hotSpringSprite
export const mammoth = mammothSprite
export const yeti = yetiSprite
export const sledDogs = sledDogsSprite
export const iceSpire = iceSpireSprite
export const auroraStone = auroraStoneSprite
export const frostGiantRuin = frostGiantRuinSprite
export const skatingPond = skatingPondSprite
export const snowLantern = snowLanternSprite
export const iceBear = iceBearSprite
export const snowVillager = snowVillagerSprite

export const frostSprites = {
  frostPalace,
  igloo,
  iceFishingHut,
  frozenShipwreck,
  hotSpring,
  mammoth,
  yeti,
  sledDogs,
  iceSpire,
  auroraStone,
  frostGiantRuin,
  skatingPond,
  snowLantern,
  iceBear,
  snowVillager,
}
