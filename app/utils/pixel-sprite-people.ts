/**
 * The castle army and the villagers: twelve walkers painted by one shared
 * humanoid painter. Art canvas is 16x32 (1 tile wide, 2 tiles tall; the
 * person is 28 rows high, the extra rows are for spears and plumes), 4 frames
 * (stand, step, stand, step), feet on the bottom row, facing the viewer and
 * lit from the top left. The engine mirrors them when walking left.
 */
import { Paint, mix, rampDither, shade, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]

/* ------------------------------ palettes ------------------------------ */

const STEEL: Ramp = ['#2c3850', '#485a78', '#6f86a6', '#9db4cf', '#cfdceb', '#ffffff']
const STEEL_DK: Ramp = ['#1e2738', '#313f58', '#4a5d7c', '#6e84a3']
const MAIL: Ramp = ['#3a4252', '#5a6478', '#7f8a9e', '#a9b3c4']
const BLUE: Ramp = ['#14234a', '#1f3c84', '#2f59b4', '#4d80dc']
const GOLD: Ramp = ['#6e4a12', '#a8771c', '#dca830', '#f8d85c', '#fff3a8']
const RED: Ramp = ['#4c0e16', '#82161f', '#bd2c2c', '#e2573f']
const LEATHER: Ramp = ['#26180f', '#43291a', '#6a4327', '#91603a']
const WOOD: Ramp = ['#2e1c10', '#52331b', '#7a5128', '#a37a43']
const GREEN: Ramp = ['#17301c', '#244a29', '#3a7438', '#58a04a']
const CREAM: Ramp = ['#7a6a52', '#a8967a', '#d2c29e', '#efe4c6']
const PURPLE: Ramp = ['#2c1244', '#4a2275', '#6e3aa6', '#9660d0']
const TEAL: Ramp = ['#123a40', '#1c5c62', '#2c8584', '#4cb0a6']
const RUST: Ramp = ['#4a1c10', '#7c3118', '#b0502a', '#d57a46']
const DENIM: Ramp = ['#1a2c4c', '#2a4a7c', '#3d6ba8', '#5f90cc']
const SUN: Ramp = ['#a07a1c', '#cfa22e', '#eac850', '#fbe990']
const LINEN: Ramp = ['#8a7e6a', '#b9ad92', '#e0d6bc', '#f7f0dc']
const GREY_CLOTH: Ramp = ['#3a3a42', '#585862', '#7b7b86', '#a2a2ac']
const SOOT: Ramp = ['#1c1a20', '#2e2b34', '#454049', '#615b66']
const WHEAT: Ramp = ['#8a6428', '#b98c3c', '#dcb35a', '#f2d686']
const PLUM: Ramp = ['#36162a', '#5c2646', '#8a3e68', '#b5648c']

const SKIN: Record<string, Ramp> = {
  pale: ['#9a5a4c', '#d08e72', '#eeb596', '#fad3b4'],
  tan: ['#74452c', '#b57649', '#d49a68', '#ebbc88'],
  dark: ['#36200f', '#623822', '#8c5636', '#b27650'],
  ruddy: ['#8a4236', '#c26852', '#df8c70', '#f2b294'],
  olive: ['#6a4628', '#a07242', '#c49659', '#e0b87c'],
}

const HAIR: Record<string, Ramp> = {
  brown: ['#24150c', '#432816', '#6a4224', '#8d5e36'],
  blond: ['#8c6422', '#c69a3c', '#e8c466', '#f8e6a0'],
  black: ['#0c0a10', '#201a24', '#392f40', '#54485c'],
  red: ['#5c1e0e', '#9a3e1a', '#cc6528', '#ec8f46'],
  grey: ['#5c5c64', '#8e9096', '#c0c2c6', '#eceef0'],
  chestnut: ['#3a1810', '#63301c', '#8c4a2a', '#b06a40'],
}

const EYE: Hex = '#241519'

/* ------------------------------ model ------------------------------ */

interface Pose {
  f: number
  b: number
  liftL: number
  liftR: number
  armL: number
  armR: number
  sway: number
}

interface Geo {
  top: number
  tTop: number
  tBot: number
  half: number
  armLen: number
  hip: number
}

const ADULT: Geo = { top: 4, tTop: 10, tBot: 20, half: 4, armLen: 8, hip: 19 }
const CHILD: Geo = { top: 12, tTop: 17, tBot: 22, half: 3, armLen: 5, hip: 21 }

const FOOT = 31

interface Ctx {
  s: PersonSpec
  g: Geo
  po: Pose
  /** head top row, with bob and hunch applied */
  ht: number
  /** head centre x */
  hc: number
  /** torso top row with bob */
  tt: number
  /** torso bottom row with bob */
  tb: number
  /** hand position for each arm */
  handL: readonly [number, number]
  handR: readonly [number, number]
}

type Draw = (p: Paint, c: Ctx) => void

export interface PersonSpec {
  child?: boolean
  skin: Ramp
  torso: Ramp
  /** a mail-style texture over the torso */
  texture?: 'mail' | 'quilt' | 'plank'
  sleeve?: Ramp
  hands?: Ramp
  legs: Ramp
  boots: Ramp
  belt?: Hex
  buckle?: Hex
  skirt?: { ramp: Ramp; flare: number; hem?: Hex }
  half?: number
  armW?: number
  belly?: boolean
  hunch?: number
  bareLegs?: boolean
  back?: Draw
  deco?: Draw
  head: Draw
  propL?: Draw
  propR?: Draw
}

const POSES: readonly Pose[] = [
  { f: 0, b: 0, liftL: 0, liftR: 0, armL: 0, armR: 0, sway: 0 },
  { f: 1, b: 1, liftL: 2, liftR: 0, armL: 1, armR: -1, sway: 1 },
  { f: 2, b: 0, liftL: 0, liftR: 0, armL: 0, armR: 0, sway: 0 },
  { f: 3, b: 1, liftL: 0, liftR: 2, armL: -1, armR: 1, sway: -1 },
]

/* ------------------------------ helpers ------------------------------ */

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/** Shader for rectangles (u,v 0..1), lit from the top left. */
function lit(r: Ramp, base = 0.78, sx = 0.5, sy = 0.2): (x: number, y: number, u: number, v: number) => Hex {
  return (x, y, u, v) => rampDither(r, clamp01(base - u * sx - v * sy), x, y)
}

/** Shader for ellipses (u,v -1..1), lit from the top left. */
function litE(r: Ramp, base = 0.62, k = 0.3): (x: number, y: number, u: number, v: number) => Hex {
  return (x, y, u, v) => rampDither(r, clamp01(base - u * k - v * k), x, y)
}

function fillRows(p: Paint, x0: number, x1: number, y0: number, y1: number, fill: Hex | ((x: number, y: number, u: number, v: number) => Hex | null)): void {
  p.rect(x0, y0, x1 - x0 + 1, y1 - y0 + 1, fill)
}

/* ------------------------------ body parts ------------------------------ */

function leg(p: Paint, c: Ctx, x0: number, w: number, lift: number): void {
  const { s, g } = c
  const end = FOOT - lift
  const bootH = c.s.child ? 2 : 3
  const colorTop = g.hip
  const bootTop = end - bootH + 1
  if (!s.skirt) {
    fillRows(p, x0, x0 + w - 1, colorTop, bootTop - 1, (x, y, u, v) => {
      if (s.bareLegs && y >= bootTop - 3) return rampDither(SKIN.tan!, 0.7 - u * 0.4, x, y)
      return rampDither(s.legs, clamp01(0.7 - u * 0.45 - v * 0.1), x, y)
    })
  }
  fillRows(p, x0, x0 + w - 1, bootTop, end, (x, y, u, v) => rampDither(s.boots, clamp01(0.75 - u * 0.5 - v * 0.2), x, y))
  // sole and toe highlight
  p.set(x0, bootTop, shade(s.boots[s.boots.length - 1]!, 1.12))
  p.rect(x0, end, w, 1, shade(s.boots[0]!, 0.8))
}

function legs(p: Paint, c: Ctx): void {
  const { g, s } = c
  const w = s.child ? 2 : 3
  const half = s.half ?? g.half
  const lx = 8 - half
  const rx = 8 + half - w
  // hips: full width block under the torso
  fillRows(p, 8 - half, 7 + half, g.hip, g.hip + 3, lit(s.legs, 0.72, 0.4, 0.1))
  leg(p, c, lx, w, c.po.liftL)
  leg(p, c, rx, w, c.po.liftR)
}

function skirt(p: Paint, c: Ctx): void {
  const sk = c.s.skirt!
  const g = c.g
  const half = c.s.half ?? g.half
  const bottom = FOOT - 2
  const top = c.tb - (c.s.belly ? 6 : 2)
  const sway = c.po.sway
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / Math.max(1, bottom - top)
    const bump = c.s.belly ? Math.round(2.2 * Math.sin(Math.min(1, t * 2.4) * Math.PI)) : 0
    const w = half + bump + Math.round(t * sk.flare)
    const off = Math.round(t * t * sway * 0.5)
    for (let x = 8 - w; x < 8 + w; x++) {
      const u = (x - (8 - w)) / Math.max(1, 2 * w - 1)
      let col = rampDither(sk.ramp, clamp01(0.74 - u * 0.55 - t * 0.12), x, y)
      // soft fold lines
      if ((x - 8 + 40) % 4 === 0 && t > 0.15) col = shade(col, 0.88)
      p.set(x + off, y, col)
    }
    if (sk.hem && y >= bottom - 0) for (let x = 8 - w; x < 8 + w; x++) p.set(x + off, y, sk.hem)
  }
}

function torso(p: Paint, c: Ctx): void {
  const { s, g, tt, tb } = c
  const half = s.half ?? g.half
  const x0 = 8 - half
  const x1 = 7 + half
  if (s.belly) {
    p.ellipse(8, tb - 3.2, half + 1.7, 5.2, litE(s.torso, 0.7, 0.34))
  }
  fillRows(p, x0, x1, tt, tb, lit(s.torso, 0.8, 0.5, 0.18))
  // shoulder corners
  p.set(x0, tt, null)
  p.set(x1, tt, null)
  if (s.texture === 'mail') {
    p.map((x, y, col) => (y >= tt && y <= tb + 1 && x >= x0 && x <= x1 && (x + y) % 2 === 0 ? shade(col, 0.84) : col))
  } else if (s.texture === 'quilt') {
    p.map((x, y, col) => (y >= tt && y <= tb + 1 && x >= x0 && x <= x1 && (y % 3 === 1 || (x + Math.floor(y / 3) * 2) % 4 === 0) ? shade(col, 0.86) : col))
  }
  if (s.belt) {
    const bw = s.belly ? half + 1 : half
    fillRows(p, 8 - bw, 7 + bw, tb, tb, s.belt)
    if (s.buckle) p.rect(7, tb, 2, 1, s.buckle)
  }
}

function arm(p: Paint, c: Ctx, side: 'L' | 'R'): void {
  const { s, g, po } = c
  const aw = s.armW ?? 2
  const half = s.half ?? g.half
  const x0 = side === 'L' ? 8 - half - aw : 8 + half
  const dy = side === 'L' ? po.armL : po.armR
  const y0 = c.tt + 1
  const len = g.armLen + dy
  const sleeve = s.sleeve ?? s.torso
  const handH = s.child ? 1 : 2
  const hand = s.hands ?? s.skin
  const sleeveEnd = y0 + len - handH
  fillRows(p, x0, x0 + aw - 1, y0, sleeveEnd, lit(sleeve, 0.75, 0.55, 0.15))
  fillRows(p, x0, x0 + aw - 1, sleeveEnd + 1, y0 + len, lit(hand, 0.7, 0.5, 0.1))
  // the arm tucks into the shoulder: darken inside edge
  const inner = side === 'L' ? x0 + aw - 1 : x0
  for (let y = y0 + 1; y <= sleeveEnd; y++) p.set(inner, y, shade(p.get(inner, y) ?? sleeve[1]!, 0.88))
}

/* ------------------------------ heads ------------------------------ */

function faceBase(p: Paint, c: Ctx, skin: Ramp, rx = 3.5, ry = 3.5): void {
  const cy = c.ht + ry
  p.ellipse(c.hc, cy, rx, ry, litE(skin, 0.7, 0.3))
}

function eyes(p: Paint, c: Ctx, skin: Ramp, opts: { brow?: Hex; mouth?: boolean; blush?: boolean; dy?: number } = {}): void {
  const y = c.ht + 3 + (opts.dy ?? 0)
  p.set(c.hc - 2, y, EYE)
  p.set(c.hc + 1, y, EYE)
  p.set(c.hc, y + 1, skin[1]!) // nose shadow
  if (opts.mouth !== false) {
    p.set(c.hc - 1, y + 2, shade(skin[1]!, 0.8))
    p.set(c.hc, y + 2, shade(skin[1]!, 0.8))
  }
  if (opts.brow) {
    p.set(c.hc - 2, y - 1, opts.brow)
    p.set(c.hc + 1, y - 1, opts.brow)
  }
  if (opts.blush) {
    p.set(c.hc - 3, y + 1, mix(skin[2]!, '#e8605a', 0.35))
    p.set(c.hc + 2, y + 1, mix(skin[2]!, '#e8605a', 0.3))
  }
}

/** Hair that caps the head: the top rows plus sideburns. */
function hairCap(p: Paint, c: Ctx, hair: Ramp, depth = -0.4, side = 0.1): void {
  const cy = c.ht + (c.s.child ? 3 : 3.5)
  p.ellipse(c.hc, cy, 3.9, c.s.child ? 3.4 : 3.9, (x, y, u, v) => {
    if (v < depth || (v < side && Math.abs(u) > 0.7) || (v < 0.5 && Math.abs(u) > 0.9)) return rampDither(hair, clamp01(0.55 - u * 0.3 - v * 0.5), x, y)
    return null
  })
}

/** Beard over the lower face. */
function beard(p: Paint, c: Ctx, hair: Ramp, len = 1, moustache = true): void {
  const top = c.ht
  p.ellipse(c.hc, top + 3.5, 3.5, 3.5, (x, y, u, v) => {
    if (v > 0.5 || (v > 0.1 && Math.abs(u) > 0.86)) return rampDither(hair, clamp01(0.6 - u * 0.3 - v * 0.1), x, y)
    return null
  })
  if (moustache) {
    p.set(c.hc - 1, top + 5, hair[2]!)
    p.set(c.hc, top + 5, hair[2]!)
    p.set(c.hc + 1, top + 5, hair[1]!)
  }
  for (let i = 0; i < len; i++) {
    const y = top + 7 + i
    const w = 2 - Math.floor(i / 2)
    for (let x = c.hc - w; x < c.hc + w; x++) p.set(x, y, rampDither(hair, 0.5 - (x - c.hc) * 0.1, x, y))
  }
}

function plainHead(hair: Ramp, skin: Ramp, opts: { brow?: boolean; blush?: boolean } = {}): Draw {
  return (p, c) => {
    faceBase(p, c, skin)
    hairCap(p, c, hair)
    eyes(p, c, skin, { blush: opts.blush, brow: opts.brow ? hair[1] : undefined })
  }
}

/* ------------------------------ props ------------------------------ */

function swordProp(p: Paint, hx: number, hy: number, len: number, blade: Ramp, guard: Hex, grip: Hex): void {
  for (let i = 1; i <= len; i++) {
    p.set(hx, hy - 1 - i, blade[3]!)
    p.set(hx + 1, hy - 1 - i, blade[1]!)
  }
  p.set(hx, hy - 2 - len, blade[5] ?? '#fff')
  p.set(hx + 1, hy - 2 - len, blade[3]!)
  p.rect(hx - 1, hy - 1, 4, 1, guard)
  p.set(hx, hy, grip)
  p.set(hx + 1, hy, shade(grip, 0.8))
  p.set(hx, hy + 1, guard)
}

function shieldRound(p: Paint, cx: number, cy: number, r: number, field: Ramp, rim: Hex, boss: Hex): void {
  p.ellipse(cx, cy, r, r, litE(field, 0.7, 0.35))
  // rim
  p.ellipse(cx, cy, r, r, (_x, _y, u, v) => (u * u + v * v > 0.62 ? mix(rim, '#000000', 0.15 + (u + v) * 0.1) : null))
  p.set(Math.round(cx - 0.5), Math.round(cy - 0.5), boss)
  p.set(Math.round(cx), Math.round(cy - 0.5), boss)
  p.set(Math.round(cx - 0.5), Math.round(cy), shade(boss, 0.8))
}

function kiteShield(p: Paint, c: Ctx): void {
  const [, hy] = c.handL
  const x0 = 0
  const top = c.tt + 1 + c.po.armL
  void hy
  const rows = 12
  for (let r = 0; r < rows; r++) {
    const w = r < 7 ? 6 : 6 - Math.ceil((r - 6) * 1.0)
    if (w <= 0) break
    const cx = 2.5
    for (let x = 0; x < w; x++) {
      const xx = Math.round(cx - w / 2 + x + 0.01)
      const u = x / Math.max(1, w - 1)
      p.set(xx + x0, top + r, rampDither(BLUE, clamp01(0.7 - u * 0.45 - r * 0.012), xx, top + r))
    }
  }
  // gold rim along the top and a heraldic cross
  for (let x = 0; x < 6; x++) p.set(x, top, GOLD[3]!)
  for (let r = 1; r <= 8; r++) p.set(2, top + r, GOLD[2]!)
  p.set(3, top + 2, GOLD[2]!)
  p.set(1, top + 2, GOLD[3]!)
  p.set(4, top + 2, GOLD[1]!)
  p.set(0, top + 2, GOLD[1]!)
  p.set(2, top + 2, GOLD[4]!)
  p.set(2, top + 1, GOLD[3]!)
  p.set(3, top + 5, GOLD[1]!)
  p.set(1, top + 5, GOLD[2]!)
  p.set(2, top + 9, GOLD[2]!)
}

/* ------------------------------ painter ------------------------------ */

export function paintPerson(spec: PersonSpec, frame: number): Paint {
  const po = POSES[frame]!
  const g = spec.child ? CHILD : ADULT
  const p = new Paint(16, 32)
  const hunch = spec.hunch ?? 0
  const tt = g.tTop + po.b
  const tb = g.tBot + po.b
  const aw = spec.armW ?? 2
  const half = spec.half ?? g.half
  const handH = spec.child ? 1 : 2
  const handY = (dy: number): number => tt + 1 + g.armLen + dy - (handH - 1)
  const c: Ctx = {
    s: spec,
    g,
    po,
    ht: g.top + po.b + hunch,
    hc: hunch > 0 ? 9 : 8,
    tt,
    tb,
    handL: [8 - half - aw + 0, handY(po.armL)],
    handR: [8 + half + aw - 1, handY(po.armR)],
  }
  spec.back?.(p, c)
  legs(p, c)
  if (spec.skirt) skirt(p, c)
  torso(p, c)
  spec.deco?.(p, c)
  arm(p, c, 'L')
  arm(p, c, 'R')
  spec.head(p, c)
  p.outline(0.55)
  // held props sit on their own layer so thin blades keep their highlights
  const held = new Paint(16, 32)
  spec.propL?.(held, c)
  spec.propR?.(held, c)
  held.outline(0.72)
  p.blit(held, 0, 0)
  return p
}

function walker(spec: PersonSpec): PixelSprite {
  return spriteFrom([0, 1, 2, 3].map((f) => paintPerson(spec, f)), 220)
}

/* ============================== soldiers ============================== */

/** Blue tabard with gold trim over the torso. */
function tabard(p: Paint, c: Ctx, opts: { emblem?: boolean; hemExtra?: number; ramp?: Ramp; trim?: Hex } = {}): void {
  const ramp = opts.ramp ?? BLUE
  const trim = opts.trim ?? GOLD[2]!
  const x0 = 5
  const x1 = 10
  const top = c.tt + 1
  const bot = c.tb + (opts.hemExtra ?? 3)
  fillRows(p, x0, x1, top, bot, lit(ramp, 0.82, 0.55, 0.12))
  // dagged hem
  p.set(x0, bot, null)
  p.set(x1, bot, null)
  p.set(7, bot, null)
  for (let x = x0; x <= x1; x++) if (p.get(x, bot - 1)) p.set(x, bot - 1, trim)
  // vertical fold shade
  for (let y = top; y < bot - 1; y++) p.set(8, y, shade(p.get(8, y) ?? ramp[1]!, 0.88))
  if (opts.emblem) {
    const cx = 7
    const ey = top + 2
    // cross pattee in gold
    for (let i = 0; i < 5; i++) {
      p.set(cx, ey + i, GOLD[3]!)
      p.set(cx + 1, ey + i, GOLD[2]!)
    }
    p.set(cx - 1, ey + 1, GOLD[3]!)
    p.set(cx + 2, ey + 1, GOLD[1]!)
    p.set(cx - 1, ey + 2, GOLD[4]!)
    p.set(cx + 2, ey + 2, GOLD[2]!)
    p.set(cx, ey - 1, GOLD[4]!)
    p.set(cx + 1, ey - 1, GOLD[3]!)
    p.set(cx - 1, ey - 1, null)
  } else {
    // simple gold stripe down the centre
    for (let y = top + 1; y < bot - 1; y++) p.set(7, y, y % 2 ? ramp[3]! : ramp[2]!)
  }
}

function pauldrons(p: Paint, c: Ctx, ramp: Ramp, trim?: Hex): void {
  const y = c.tt + 1.4
  p.ellipse(3.6, y, 2.5, 2.3, litE(ramp, 0.7, 0.35))
  p.ellipse(12.4, y, 2.5, 2.3, litE(ramp, 0.5, 0.35))
  p.set(2, Math.round(y - 1), ramp[ramp.length - 1]!)
  p.set(3, Math.round(y - 1), ramp[ramp.length - 1]!)
  if (trim) {
    p.set(2, Math.round(y + 1), trim)
    p.set(3, Math.round(y + 2), trim)
    p.set(13, Math.round(y + 1), trim)
    p.set(12, Math.round(y + 2), trim)
  }
}

function greatHelm(p: Paint, c: Ctx): void {
  const top = c.ht
  const cx = c.hc
  // red plume sweeping back and flicking with the step
  const sw = c.po.sway
  const plume: ReadonlyArray<readonly [number, number, number]> = [
    [cx - 1, top - 1, 3],
    [cx, top - 2, 3],
    [cx + 1, top - 3, 3],
    [cx + 2, top - 3, 2],
    [cx + 3 + (sw > 0 ? 1 : 0), top - 2 + (sw < 0 ? 1 : 0), 2],
    [cx + 4 + (sw > 0 ? 1 : 0), top - 1 + (sw < 0 ? 1 : 0), 1],
    [cx + 4 + (sw !== 0 ? 1 : 0), top + (sw < 0 ? 2 : 1), 0],
    [cx + 3, top + 0, 1],
  ]
  for (const [x, y, k] of plume) p.set(x, y, RED[k]!)
  for (const [x, y] of plume.slice(1, 6)) p.set(x, y + 1, RED[2]!)
  p.set(cx, top - 1, RED[3]!)
  p.set(cx + 1, top - 2, RED[3]!)
  p.set(cx, top - 1, RED[3]!)
  p.set(cx + 2, top - 2, RED[2]!)
  // helm dome
  p.ellipse(cx, top + 3.6, 3.8, 3.9, (x, y, u, v) => rampDither(STEEL, clamp01(0.78 - u * 0.55 - v * 0.22 + (u < -0.35 && u > -0.65 && v < 0.2 ? 0.2 : 0)), x, y))
  // gold crest band down the middle
  for (let y = top; y <= top + 7; y++) p.set(cx, y, GOLD[y % 2 ? 2 : 3]!)
  // visor slit and breaths
  for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 3, '#0c1018')
  p.set(cx - 3, top + 2, STEEL[4]!)
  p.set(cx - 2, top + 2, STEEL[3]!)
  for (const x of [cx - 2, cx + 1]) {
    p.set(x, top + 5, '#1a2230')
    p.set(x, top + 6, STEEL[1]!)
  }
  p.set(cx - 3, top + 4, STEEL[3]!)
  p.set(cx + 2, top + 4, STEEL[1]!)
  // rivets
  p.set(cx - 3, top + 1, STEEL[5]!)
}

const knightSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: STEEL,
  texture: undefined,
  sleeve: STEEL,
  hands: STEEL_DK,
  legs: STEEL,
  boots: STEEL_DK,
  belt: GOLD[2]!,
  buckle: GOLD[4]!,
  deco: (p, c) => {
    tabard(p, c, { emblem: true, hemExtra: 4 })
    pauldrons(p, c, STEEL, GOLD[2]!)
  },
  head: greatHelm,
  propL: kiteShield,
  propR: (p, c) => {
    const [hx, hy] = c.handR
    swordProp(p, hx + 1, hy, 11, STEEL, GOLD[3]!, LEATHER[2]!)
  },
}

/* soldier */
function kettleHelm(p: Paint, c: Ctx): void {
  const top = c.ht
  const cx = c.hc
  faceBase(p, c, SKIN.tan!)
  eyes(p, c, SKIN.tan!, { dy: 1 })
  // dome
  p.ellipse(cx, top + 1.8, 3.4, 2.4, litE(STEEL, 0.72, 0.4))
  // wide brim
  p.ellipse(cx, top + 2.6, 5.4, 1.2, (x, y, u, v) => rampDither(STEEL, clamp01(0.66 - u * 0.4 - v * 0.4), x, y))
  // brim shadow on forehead
  for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 4, shade(SKIN.tan![1]!, 0.85))
  p.set(cx - 2, top + 4, EYE)
  p.set(cx + 1, top + 4, EYE)
  p.set(cx - 3, top + 1, STEEL[5]!)
  p.set(cx - 2, top, STEEL[4]!)
}

const soldierSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: MAIL,
  texture: 'mail',
  sleeve: MAIL,
  hands: SKIN.tan!,
  legs: GREY_CLOTH,
  boots: LEATHER,
  belt: LEATHER[1]!,
  buckle: GOLD[2]!,
  deco: (p, c) => tabard(p, c, { hemExtra: 3 }),
  head: kettleHelm,
  propL: (p, c) => {
    const [hx, hy] = c.handL
    shieldRound(p, hx + 1, hy - 1, 3.3, WOOD, STEEL[2]!, GOLD[3]!)
    p.set(hx + 1, hy, c.s.skin[2]!)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    // short sword angled out
    p.line(hx, hy - 1, hx + 1, hy - 6, STEEL[3]!, 1)
    p.set(hx + 1, hy - 7, STEEL[5]!)
    p.rect(hx - 1, hy - 1, 3, 1, GOLD[2]!)
    p.set(hx, hy, LEATHER[2]!)
  },
}

/* archer */
function hoodHead(p: Paint, c: Ctx): void {
  const top = c.ht
  const cx = c.hc
  // hood: dome around head
  p.ellipse(cx, top + 3.6, 3.9, 3.9, litE(GREEN, 0.62, 0.35))
  // face opening
  p.ellipse(cx, top + 4.6, 2.5, 2.5, litE(SKIN.olive!, 0.72, 0.3))
  // hood peak above the brow
  for (let x = cx - 2; x <= cx + 1; x++) p.set(x, top + 2, shade(GREEN[2]!, 0.9))
  p.set(cx + 4, top + 2, GREEN[1]!)
  p.set(cx - 1, top + 1, GREEN[3]!)
  p.set(cx - 2, top + 2, GREEN[3]!)
  p.set(cx - 2, top + 4, EYE)
  p.set(cx + 1, top + 4, EYE)
  p.set(cx, top + 5, SKIN.olive![1]!)
  p.set(cx - 1, top + 6, shade(SKIN.olive![1]!, 0.85))
  p.set(cx, top + 6, shade(SKIN.olive![1]!, 0.85))
  // stray hair
  p.set(cx - 3, top + 5, HAIR.brown![2]!)
}

const archerSpec: PersonSpec = {
  skin: SKIN.olive!,
  torso: GREEN,
  sleeve: GREEN,
  hands: LEATHER,
  legs: ['#2e3a24', '#46563a', '#64784c', '#86a066'],
  boots: LEATHER,
  belt: LEATHER[0]!,
  buckle: GOLD[2]!,
  back: (p, c) => {
    // quiver slung across the back: fletching shows over the right shoulder
    const t = c.tt
    p.line(10, t + 4, 13, t - 1, (_x, _y, u) => LEATHER[u > 0.5 ? 2 : 1]!, 2)
    p.set(13, t - 2, '#f3efe0')
    p.set(14, t - 3, '#d24a3a')
    p.set(12, t - 2, '#d24a3a')
    p.set(13, t - 3, '#f3efe0')
    p.set(14, t - 2, WOOD[3]!)
    p.set(12, t - 3, '#f3efe0')
  },
  deco: (p, c) => {
    // leather jerkin down the front, laced, over the green cloak
    const t = c.tt
    fillRows(p, 5, 10, t + 2, c.tb - 1, lit(LEATHER, 0.8, 0.5, 0.1))
    p.set(5, t + 2, null)
    p.set(10, t + 2, null)
    for (let y = t + 3; y < c.tb - 1; y += 2) {
      p.set(7, y, LEATHER[3]!)
      p.set(8, y, LEATHER[0]!)
    }
    // cloak mantle over the shoulders with a gold clasp
    p.ellipse(8, t + 1.2, 5.2, 2.2, (x, y, u, v) => (v < 0.5 ? rampDither(GREEN, clamp01(0.78 - u * 0.4 - v * 0.15), x, y) : null))
    p.set(7, t + 2, GOLD[3]!)
    p.set(8, t + 2, GOLD[2]!)
    // cloak edges hang past the hip
    p.rect(4, c.tb - 1, 1, 3, GREEN[1]!)
    p.rect(11, c.tb - 1, 1, 3, GREEN[0]!)
  },
  head: hoodHead,
  propL: (p, c) => {
    const [hx, hy] = c.handL
    // vertical longbow with a drawn string
    const midY = hy - 1
    const topY = midY - 10
    const botY = midY + 9
    for (let y = topY; y <= botY; y++) {
      const t = (y - midY) / 10
      const x = Math.round(2 - 2 * (1 - t * t))
      p.set(x, y, WOOD[(y + 1) % 3 === 0 ? 2 : 3]!)
    }
    for (let y = topY + 1; y < botY; y++) p.set(2, y, '#cfc6a8')
    p.set(hx - 1, midY, LEATHER[3]!)
    p.set(hx, midY, LEATHER[2]!)
  },
}

/* spearman */
function nasalHelm(p: Paint, c: Ctx): void {
  const top = c.ht
  const cx = c.hc
  faceBase(p, c, SKIN.ruddy!)
  eyes(p, c, SKIN.ruddy!, { dy: 1 })
  p.ellipse(cx, top + 1.8, 3.8, 2.5, litE(STEEL, 0.7, 0.4))
  // band edge above brow
  for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 3, STEEL[1]!)
  // nasal bar
  p.set(cx - 1, top + 3, STEEL[3]!)
  p.set(cx - 1, top + 4, STEEL[4]!)
  p.set(cx - 1, top + 5, STEEL[2]!)
  p.set(cx - 3, top + 1, STEEL[5]!)
  p.set(cx - 2, top, STEEL[4]!)
  p.set(cx, top - 0, STEEL[3]!)
  // eyes were overpainted by the band? repaint
  p.set(cx - 2, top + 4, EYE)
  p.set(cx + 1, top + 4, EYE)
}

const spearmanSpec: PersonSpec = {
  skin: SKIN.ruddy!,
  torso: ['#6e5836', '#9a8050', '#c4a76c', '#e6d094'],
  texture: 'quilt',
  sleeve: ['#6e5836', '#9a8050', '#c4a76c', '#e6d094'],
  hands: SKIN.ruddy!,
  legs: ['#2e2a30', '#463f48', '#625a62', '#827880'],
  boots: LEATHER,
  belt: LEATHER[1]!,
  buckle: STEEL[3]!,
  deco: (p, c) => {
    // blue collar and sash
    p.rect(6, c.tt, 4, 1, BLUE[2]!)
    for (let i = 0; i < 6; i++) p.set(5 + i, c.tt + 1 + Math.floor(i * 1.4), BLUE[1 + (i % 2)]!)
  },
  head: nasalHelm,
  propL: (p, c) => {
    const [hx, hy] = c.handL
    shieldRound(p, hx, hy - 1, 2.6, BLUE, STEEL[2]!, STEEL[4]!)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    const x = hx + 1
    for (let y = 1; y <= 30; y++) p.set(x, y + (y < hy ? 0 : 0), WOOD[y % 2 ? 2 : 3]!)
    // blade
    p.set(x, 0, STEEL[5]!)
    p.set(x - 1, 1, STEEL[3]!)
    p.set(x, 1, STEEL[4]!)
    p.set(x + 0, 2, STEEL[3]!)
    p.set(x - 1, 2, STEEL[2]!)
    p.set(x, 3, STEEL[1]!)
    // pennant
    p.set(x - 1, 4, RED[3]!)
    p.set(x - 2, 4, RED[2]!)
    p.set(x - 1, 5, RED[2]!)
    p.set(x - 2, 5, RED[1]!)
    p.set(x - 2, 6, RED[1]!)
    p.rect(x - 1, hy, 3, 1, GOLD[1]!)
    p.set(hx, hy, c.s.skin[2]!)
  },
}

/* captain */
const captainSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: STEEL,
  sleeve: STEEL,
  hands: GOLD,
  legs: STEEL,
  boots: STEEL_DK,
  belt: GOLD[3]!,
  buckle: GOLD[4]!,
  back: (p, c) => {
    // flowing red cape behind
    const t = c.tt
    const sw = c.po.sway
    for (let y = t; y <= 27; y++) {
      const k = (y - t) / (27 - t)
      const left = 2 - Math.round(k * 1.2) - (k > 0.5 ? (sw > 0 ? 1 : 0) : 0)
      const right = 13 + Math.round(k * 1.4) + (k > 0.5 ? (sw < 0 ? 1 : sw > 0 ? 0 : 0) : 0)
      for (let x = left; x <= right; x++) {
        const u = (x - left) / Math.max(1, right - left)
        let col = rampDither(RED, clamp01(0.7 - u * 0.5 - k * 0.15), x, y)
        if (y >= 26) col = mix(col, GOLD[2]!, 0.8)
        p.set(x, y, col)
      }
    }
  },
  deco: (p, c) => {
    tabard(p, c, { emblem: true, hemExtra: 4 })
    pauldrons(p, c, STEEL, GOLD[3]!)
    // gold collar
    p.rect(6, c.tt, 4, 1, GOLD[3]!)
  },
  head: (p, c) => {
    const top = c.ht
    const cx = c.hc
    faceBase(p, c, SKIN.tan!)
    eyes(p, c, SKIN.tan!, { mouth: false, dy: 1 })
    beard(p, c, HAIR.chestnut!, 2)
    // open helm: steel cap, gold rim, nose guard
    p.ellipse(cx, top + 1.6, 3.9, 2.4, litE(STEEL, 0.72, 0.4))
    for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 3, GOLD[2 + (x % 2)]!)
    p.set(cx - 1, top + 4, STEEL[3]!)
    p.set(cx - 1, top + 5, STEEL[2]!)
    p.set(cx - 2, top + 4, EYE)
    p.set(cx + 1, top + 4, EYE)
    // cheek guards
    p.set(cx - 4, top + 4, STEEL[2]!)
    p.set(cx + 3, top + 4, STEEL[1]!)
    p.set(cx - 3, top + 1, STEEL[5]!)
    p.set(cx - 2, top, STEEL[4]!)
    // crest
    for (let y = top - 1; y <= top + 1; y++) p.set(cx, y, GOLD[3]!)
    p.set(cx + 1, top - 1, GOLD[2]!)
    // red short plume
    p.set(cx + 1, top - 2, RED[3]!)
    p.set(cx + 2, top - 2, RED[2]!)
    p.set(cx + 2, top - 1, RED[1]!)
  },
  propL: (p, c) => {
    // round golden-bossed buckler on the arm
    const [hx, hy] = c.handL
    shieldRound(p, hx + 0.5, hy - 2, 3.1, BLUE, GOLD[2]!, GOLD[4]!)
    p.set(hx + 1, hy, c.s.skin[2]!)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    swordProp(p, hx + 1, hy, 10, STEEL, GOLD[3]!, LEATHER[2]!)
  },
}

/* ============================== villagers ============================== */

const villagerManSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: TEAL,
  sleeve: TEAL,
  hands: SKIN.tan!,
  legs: LEATHER,
  boots: ['#2a1a10', '#3f281a', '#5c3a24', '#7a5030'],
  belt: LEATHER[0]!,
  buckle: GOLD[2]!,
  deco: (p, c) => {
    // tunic hem over the hips, V neckline
    fillRows(p, 4, 11, c.tb + 1, c.tb + 2, lit(TEAL, 0.72, 0.5, 0.1))
    p.set(7, c.tt, c.s.skin[1]!)
    p.set(8, c.tt, c.s.skin[1]!)
    p.set(7, c.tt + 1, c.s.skin[0]!)
    p.set(8, c.tt + 1, c.s.skin[0]!)
    p.set(4, c.tb + 2, null)
    p.set(11, c.tb + 2, null)
  },
  head: plainHead(HAIR.brown!, SKIN.tan!, { brow: true }),
}

const villagerWomanSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: PLUM,
  sleeve: PLUM,
  hands: SKIN.pale!,
  legs: PLUM,
  boots: LEATHER,
  skirt: { ramp: PLUM, flare: 1.3 },
  belt: GOLD[1]!,
  back: (p, c) => {
    // hair falls behind the shoulders
    fillRows(p, 4, 11, c.ht + 3, c.tt + 3, lit(HAIR.blond!, 0.6, 0.3, 0.1))
  },
  deco: (p, c) => {
    // cream apron with a tied waist
    const top = c.tt + 4
    fillRows(p, 5, 10, top + 1, c.tb + 7, lit(LINEN, 0.85, 0.4, 0.05))
    p.set(5, c.tb + 7, null)
    p.set(10, c.tb + 7, null)
    for (let x = 5; x <= 10; x++) p.set(x, c.tb + 6, shade(LINEN[1]!, 0.95))
    p.rect(5, top, 6, 1, RED[2]!)
    // apron bib with straps
    p.rect(6, c.tt + 2, 4, 2, lit(LINEN, 0.85, 0.4, 0.05))
    p.set(6, c.tt + 1, LINEN[2]!)
    p.set(9, c.tt + 1, LINEN[1]!)
    // neckline
    p.set(7, c.tt, SKIN.pale![1]!)
    p.set(8, c.tt, SKIN.pale![1]!)
  },
  head: (p, c) => {
    const top = c.ht
    const cx = c.hc
    faceBase(p, c, SKIN.pale!)
    eyes(p, c, SKIN.pale!, { blush: true })
    // headscarf: rust red with a tied knot and cream dots
    p.ellipse(cx, top + 3.4, 3.9, 3.9, (x, y, u, v) => (v < -0.28 || (v < 0.2 && Math.abs(u) > 0.84) ? rampDither(RUST, clamp01(0.6 - u * 0.35 - v * 0.3), x, y) : null))
    p.set(cx - 2, top + 1, LINEN[3]!)
    p.set(cx + 1, top + 1, LINEN[3]!)
    p.set(cx - 1, top + 2, LINEN[2]!)
    p.set(cx + 2, top + 2, RUST[1]!)
    // knot at the back-right
    p.set(cx + 3, top + 1, RUST[2]!)
    p.set(cx + 4, top + 1, RUST[3]!)
    p.set(cx + 4, top + 2, RUST[1]!)
    // golden hair peeks out
    p.set(cx - 3, top + 3, HAIR.blond![2]!)
    p.set(cx - 3, top + 4, HAIR.blond![1]!)
    p.set(cx + 2, top + 3, HAIR.blond![1]!)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    // wicker basket with bread and apples
    p.ellipse(hx - 0.5, hy + 2.6, 2.8, 2.1, (x, y, u, v) => rampDither(WHEAT, clamp01(0.55 - u * 0.3 - v * 0.2 + ((x + y) % 2 ? 0 : -0.18)), x, y))
    p.rect(hx - 3, hy + 1, 5, 1, WHEAT[3]!)
    p.set(hx - 2, hy, '#d8453a')
    p.set(hx - 1, hy, '#e86a4a')
    p.set(hx, hy, '#c8962c')
    p.set(hx + 1, hy, '#d8453a')
    p.set(hx - 2, hy - 1, WHEAT[1]!)
    p.set(hx + 1, hy - 1, WHEAT[1]!)
    p.set(hx + 1, hy - 2, WHEAT[0]!)
    p.set(hx - 2, hy - 2, WHEAT[0]!)
  },
}

const villagerChildSpec: PersonSpec = {
  child: true,
  skin: SKIN.olive!,
  torso: ['#9a6a0c', '#cf9a1c', '#f0c336', '#ffe27a'],
  sleeve: ['#9a6a0c', '#cf9a1c', '#f0c336', '#ffe27a'],
  hands: SKIN.olive!,
  legs: ['#2a5a2c', '#3c7c3a', '#58a050', '#7cc468'],
  boots: LEATHER,
  belt: RED[2]!,
  bareLegs: true,
  head: (p, c) => {
    faceBase(p, c, SKIN.olive!, 3.6, 3)
    hairCap(p, c, HAIR.red!, -0.3, 0.2)
    eyes(p, c, SKIN.olive!, { blush: true })
    // tuft that bobs
    p.set(c.hc, c.ht - 1, HAIR.red![3]!)
    p.set(c.hc + 1, c.ht - 1 + (c.po.sway > 0 ? 1 : 0), HAIR.red![2]!)
  },
}

const farmerSpec: PersonSpec = {
  skin: SKIN.ruddy!,
  torso: DENIM,
  sleeve: ['#8a2a2a', '#b83c34', '#dc5a48', '#f08a68'],
  hands: SKIN.ruddy!,
  legs: DENIM,
  boots: LEATHER,
  belt: undefined,
  deco: (p, c) => {
    // red shirt chest above the bib, denim straps, patch pocket
    p.rect(6, c.tt, 4, 3, lit(['#8a2a2a', '#b83c34', '#dc5a48', '#f08a68'], 0.8, 0.4, 0.1))
    p.set(5, c.tt + 1, DENIM[2]!)
    p.set(10, c.tt + 1, DENIM[1]!)
    p.set(6, c.tt + 2, DENIM[2]!)
    p.set(9, c.tt + 2, DENIM[1]!)
    p.set(6, c.tt + 3, GOLD[2]!)
    p.set(9, c.tt + 3, GOLD[1]!)
    p.rect(6, c.tt + 6, 3, 2, DENIM[3]!)
    p.rect(6, c.tt + 7, 3, 1, DENIM[2]!)
  },
  head: (p, c) => {
    const top = c.ht
    const cx = c.hc
    faceBase(p, c, SKIN.ruddy!)
    eyes(p, c, SKIN.ruddy!, { blush: true })
    // wide straw hat
    p.ellipse(cx, top + 1.8, 2.9, 2, litE(SUN, 0.7, 0.35))
    p.ellipse(cx + 0.2, top + 2.5, 6, 1.7, (x, y, u, v) => rampDither(SUN, clamp01(0.62 - u * 0.3 - v * 0.4 + ((x + y) % 3 === 0 ? -0.12 : 0)), x, y))
    for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 2, RUST[2]!)
    for (let x = cx - 3; x <= cx + 3; x++) p.set(x, top + 4, shade(SKIN.ruddy![1]!, 0.88))
    p.set(cx - 2, top + 4, EYE)
    p.set(cx + 1, top + 4, EYE)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    const x = hx + 1
    for (let y = 5; y <= 30; y++) p.set(x, y, WOOD[y % 2 ? 2 : 3]!)
    // three tines
    for (let y = 1; y <= 4; y++) {
      p.set(x - 2, y, STEEL[3]!)
      p.set(x, y, STEEL[4]!)
      p.set(x + 1 > 15 ? 15 : x + 1, y, STEEL[2]!)
    }
    p.set(x - 2, 0, STEEL[5]!)
    p.set(x, 0, STEEL[5]!)
    p.set(x - 2, 5, STEEL[2]!)
    p.set(x - 1, 5, STEEL[2]!)
    p.set(x, 5, STEEL[2]!)
    p.set(hx, hy, c.s.skin[2]!)
  },
}

const merchantSpec: PersonSpec = {
  skin: SKIN.ruddy!,
  torso: PURPLE,
  sleeve: PURPLE,
  hands: SKIN.ruddy!,
  legs: PURPLE,
  boots: ['#1c1226', '#2e2040', '#443060', '#5e4684'],
  skirt: { ramp: PURPLE, flare: 1.6, hem: GOLD[2]! },
  belt: GOLD[2]!,
  buckle: GOLD[4]!,
  half: 5,
  belly: true,
  armW: 2,
  deco: (p, c) => {
    // gold trim down the front and a rich collar
    for (let y = c.tt + 1; y < c.tb + 6; y++) {
      p.set(7, y, GOLD[y % 3 === 0 ? 3 : 2]!)
      p.set(8, y, GOLD[1]!)
    }
    p.rect(4, c.tt, 8, 1, GOLD[3]!)
    // coin purse at the belt
    p.ellipse(3.6, c.tb + 2.2, 1.9, 2, litE(LEATHER, 0.7, 0.3))
    p.set(4, c.tb, GOLD[3]!)
    p.set(3, c.tb + 3, GOLD[4]!)
    p.set(5, c.tb + 1, GOLD[2]!)
    // belly highlight
    p.set(6, c.tb - 4, PURPLE[3]!)
    p.set(6, c.tb - 3, PURPLE[3]!)
  },
  head: (p, c) => {
    const top = c.ht
    const cx = c.hc
    faceBase(p, c, SKIN.ruddy!, 3.6, 3.5)
    eyes(p, c, SKIN.ruddy!, { blush: true })
    // curled moustache and small beard
    p.set(cx - 2, top + 5, HAIR.chestnut![2]!)
    p.set(cx - 1, top + 5, HAIR.chestnut![1]!)
    p.set(cx, top + 5, HAIR.chestnut![1]!)
    p.set(cx + 1, top + 5, HAIR.chestnut![2]!)
    p.set(cx - 1, top + 6, HAIR.chestnut![2]!)
    p.set(cx, top + 6, HAIR.chestnut![3]!)
    // fancy round velvet hat with gold band and feather
    p.ellipse(cx, top + 0.8, 3.8, 2, litE(PLUM, 0.72, 0.4))
    for (let x = cx - 3; x <= cx + 3; x++) p.set(x, top + 2, GOLD[x % 2 ? 2 : 3]!)
    p.set(cx + 3, top + 1, '#f4efe0')
    p.set(cx + 4, top, '#f4efe0')
    p.set(cx + 4, top - 1, '#d8d0bc')
    p.set(cx + 5, top - 1, '#f4efe0')
    p.set(cx - 2, top, PLUM[3]!)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    // holds up a gold coin
    p.set(hx, hy - 2, GOLD[4]!)
    p.set(hx + 1, hy - 2, GOLD[3]!)
    p.set(hx, hy - 3, GOLD[3]!)
    p.set(hx + 1, hy - 3, GOLD[2]!)
  },
}

const elderSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: ['#3a3a52', '#555a7a', '#7a82a6', '#a4acd0'],
  sleeve: ['#3a3a52', '#555a7a', '#7a82a6', '#a4acd0'],
  hands: SKIN.pale!,
  legs: ['#3a3a52', '#555a7a', '#7a82a6', '#a4acd0'],
  boots: LEATHER,
  skirt: { ramp: ['#3a3a52', '#555a7a', '#7a82a6', '#a4acd0'], flare: 0.8 },
  belt: ROPE(),
  hunch: 2,
  back: (p, c) => {
    // rounded back hump under the robe
    p.ellipse(5.2, c.tt + 3, 3.4, 3.4, litE(['#3a3a52', '#555a7a', '#7a82a6', '#a4acd0'], 0.55, 0.2))
  },
  deco: (p, c) => {
    // hood-like collar and rope belt
    p.rect(6, c.tt, 4, 1, CREAM[2]!)
    p.set(7, c.tt + 1, CREAM[1]!)
    p.set(8, c.tt + 1, CREAM[1]!)
    for (let y = c.tt + 2; y < c.tb; y++) p.set(7, y, shade(p.get(7, y) ?? '#555a7a', 0.9))
  },
  head: (p, c) => {
    const top = c.ht
    const cx = c.hc
    faceBase(p, c, SKIN.pale!)
    // thin white hair with a bald crown
    hairCap(p, c, HAIR.grey!, -0.55, 0.3)
    eyes(p, c, SKIN.pale!, { brow: HAIR.grey![3], mouth: false })
    beard(p, c, HAIR.grey!, 3)
    p.set(cx - 2, top + 3, EYE)
    p.set(cx + 1, top + 3, EYE)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    const x = hx + 1
    for (let y = 6; y <= 30; y++) p.set(x, y, WOOD[y % 2 ? 1 : 2]!)
    p.set(x, 5, WOOD[3]!)
    p.set(x - 1, 4, WOOD[3]!)
    p.set(x, 4, WOOD[2]!)
    p.set(x + 0, 3, WOOD[2]!)
    p.set(x - 1, 3, WOOD[3]!)
    p.set(hx, hy, c.s.skin[2]!)
  },
}

function ROPE(): Hex {
  return '#c2a86c'
}

const smithSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: SOOT,
  sleeve: SKIN.tan!,
  hands: SKIN.tan!,
  legs: SOOT,
  boots: ['#1c1410', '#2e211a', '#463226', '#5e4636'],
  armW: 3,
  half: 4,
  belt: LEATHER[0]!,
  buckle: STEEL[3]!,
  deco: (p, c) => {
    // bare chest at the top, long leather apron below
    p.rect(5, c.tt, 6, 3, lit(SKIN.tan!, 0.8, 0.4, 0.1))
    p.set(7, c.tt + 2, SKIN.tan![0]!)
    p.set(8, c.tt + 2, SKIN.tan![0]!)
    fillRows(p, 5, 10, c.tt + 3, c.tb + 4, lit(LEATHER, 0.95, 0.5, 0.1))
    p.set(5, c.tb + 4, null)
    p.set(10, c.tb + 4, null)
    for (let x = 6; x <= 9; x++) p.set(x, c.tb + 3, LEATHER[1]!)
    // apron straps and sooty smudges
    p.set(5, c.tt + 3, LEATHER[3]!)
    p.set(10, c.tt + 3, LEATHER[1]!)
    p.set(5, c.tt + 2, LEATHER[2]!)
    p.set(10, c.tt + 2, LEATHER[1]!)
    p.set(7, c.tb - 1, SOOT[1]!)
    p.set(9, c.tb + 2, SOOT[1]!)
    // muscle highlights on bare arms
    p.set(1, c.tt + 3, SKIN.tan![3]!)
    p.set(12, c.tt + 3, SKIN.tan![2]!)
  },
  head: (p, c) => {
    const top = c.ht
    const cx = c.hc
    faceBase(p, c, SKIN.tan!, 3.6, 3.5)
    hairCap(p, c, HAIR.chestnut!, -0.5, 0.0)
    eyes(p, c, SKIN.tan!, { brow: HAIR.black![1], mouth: false })
    // heavy beard and a rag sweatband
    beard(p, c, HAIR.chestnut!, 1)
    for (let x = cx - 3; x <= cx + 2; x++) p.set(x, top + 1, RED[2 + (x % 2)]!)
    p.set(cx + 3, top + 2, RED[1]!)
    p.set(cx + 4, top + 3, RED[1]!)
  },
  propR: (p, c) => {
    const [hx, hy] = c.handR
    // war hammer, head swinging with the arm
    const hxx = hx + 1
    for (let y = hy - 9; y <= hy + 1; y++) p.set(hxx, y, WOOD[y % 2 ? 2 : 3]!)
    p.rect(hxx - 2, hy - 11, 4, 3, (x, y, u, v) => rampDither(STEEL, clamp01(0.7 - u * 0.4 - v * 0.4), x, y))
    p.set(hxx - 2, hy - 11, STEEL[5]!)
    p.set(hxx - 1, hy - 11, STEEL[4]!)
    p.set(hx, hy, c.s.skin[2]!)
  },
}

/* ============================ far-country folk ============================ */

const NIGHT: Ramp = ['#0e1230', '#1c2456', '#2c3a80', '#4a5cb0']
const SAKURA: Ramp = ['#6a2440', '#a43e64', '#d86c90', '#f4a8c0']
const MOSS: Ramp = ['#22301a', '#3a4e26', '#5a7438', '#82a050']
const STRIPE: Ramp = ['#5a6a7a', '#a8b8c8', '#e6eef4', '#ffffff']
const WOOL: Ramp = ['#8a8270', '#b8b09a', '#e2dcc6', '#fbf7ea']

/** A wide-brimmed hat: a flat brim and a rounded crown. */
function brimHat(p: Paint, c: Ctx, ramp: Ramp, band?: Hex, wide = 6): void {
  const top = c.ht
  const cx = c.hc
  p.ellipse(cx - 0.5, top + 1.2, 2.8, 2, (x, y, u, v) => rampDither(ramp, clamp01(0.62 - u * 0.3 - v * 0.25), x, y))
  for (let x = cx - wide; x <= cx + wide - 1; x++) p.set(x, top + 2.6 | 0, x < cx ? ramp[2]! : ramp[1]!)
  if (band) for (let x = cx - 3; x <= cx + 2; x++) p.set(x, (top + 2.6 | 0) - 1, band)
}

const astronomerSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: NIGHT,
  sleeve: NIGHT,
  hands: SKIN.pale!,
  legs: NIGHT,
  boots: LEATHER,
  skirt: { ramp: NIGHT, flare: 1.4, hem: GOLD[3]! },
  belt: GOLD[2]!,
  back: (p, c) => fillRows(p, 4, 11, c.ht + 3, c.tt + 4, lit(HAIR.grey!, 0.7, 0.3, 0.1)),
  deco: (p, c) => {
    // little golden stars stitched on the robe
    for (const [x, y] of [[5, 3], [9, 6], [6, 10], [10, 12], [7, 15]] as const) p.set(x, c.tt + y, GOLD[4]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.pale!)
    eyes(p, c, SKIN.pale!, { blush: true })
    // tall pointed hat with a crescent moon
    const top = c.ht
    const cx = c.hc
    for (let r = 0; r < 6; r++) {
      const w = 1 + r
      for (let x = 0; x < w; x++) p.set(cx - Math.floor(w / 2) + x + 1, top - 5 + r, rampDither(NIGHT, clamp01(0.7 - x / w * 0.5), x, r))
    }
    for (let x = cx - 4; x <= cx + 4; x++) p.set(x, top + 1, NIGHT[2]!)
    p.set(cx, top - 2, GOLD[4]!)
    p.set(cx + 1, top - 3, GOLD[3]!)
    p.set(cx - 3, top + 3, HAIR.grey![2]!)
    p.set(cx + 2, top + 3, HAIR.grey![2]!)
  },
  propR: (p, c) => {
    // a brass spyglass
    const [hx, hy] = c.handR
    for (let i = 0; i < 6; i++) p.set(hx + 1, hy - 1 - i, i < 2 ? GOLD[1]! : GOLD[2 + (i % 2)]!)
    p.set(hx + 1, hy - 7, GOLD[4]!)
  },
}

const teaMasterSpec: PersonSpec = {
  skin: SKIN.olive!,
  torso: SAKURA,
  sleeve: SAKURA,
  hands: SKIN.olive!,
  legs: SAKURA,
  boots: SOOT,
  skirt: { ramp: SAKURA, flare: 1.05 },
  belt: CREAM[3]!,
  deco: (p, c) => {
    // wide obi sash and a crossed collar
    p.rect(4, c.tt + 7, 8, 2, lit(CREAM, 0.8, 0.4, 0.1))
    p.set(7, c.tt, CREAM[3]!)
    p.set(8, c.tt + 1, CREAM[3]!)
    p.set(9, c.tt + 2, CREAM[2]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.olive!)
    hairCap(p, c, HAIR.black!, -0.25, 0.15)
    eyes(p, c, SKIN.olive!, { blush: true })
    // a neat bun with a pink hairpin
    p.ellipse(c.hc, c.ht - 0.5, 1.8, 1.4, (x, y) => rampDither(HAIR.black!, 0.6, x, y))
    p.set(c.hc + 2, c.ht - 1, SAKURA[3]!)
  },
  propR: (p, c) => {
    // a round clay teapot
    const [hx, hy] = c.handR
    p.ellipse(hx, hy + 2, 2.2, 1.7, (x, y, u, v) => rampDither(RUST, clamp01(0.6 - u * 0.3 - v * 0.3), x, y))
    p.set(hx + 2, hy + 1, RUST[2]!)
    p.set(hx, hy, RUST[3]!)
  },
}

const ferrymanSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: MOSS,
  sleeve: MOSS,
  hands: SKIN.tan!,
  legs: LEATHER,
  boots: SOOT,
  belt: LEATHER[1]!,
  buckle: STEEL[3]!,
  head: (p, c) => {
    faceBase(p, c, SKIN.tan!)
    eyes(p, c, SKIN.tan!, { brow: '#3a2a1a' })
    beard(p, c, HAIR.grey!, 1, true)
    brimHat(p, c, WHEAT, RED[2]!, 6)
  },
  propR: (p, c) => {
    // a long punting pole
    const [hx, hy] = c.handR
    for (let y = hy - 16; y <= hy + 8; y++) p.set(hx + 1, y, y % 3 ? WOOD[2]! : WOOD[3]!)
  },
}

const beachcomberSpec: PersonSpec = {
  skin: SKIN.dark!,
  torso: STRIPE,
  sleeve: SKIN.dark!,
  hands: SKIN.dark!,
  legs: DENIM,
  boots: SKIN.dark!,
  bareLegs: true,
  deco: (p, c) => {
    // sailor stripes
    for (let y = c.tt + 1; y <= c.tb; y += 2) for (let x = 4; x <= 11; x++) if (p.get(x, y)) p.set(x, y, DENIM[2]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.dark!)
    hairCap(p, c, HAIR.black!, -0.4, 0.1)
    eyes(p, c, SKIN.dark!, { mouth: true })
    brimHat(p, c, SUN, TEAL[2]!, 5)
  },
  propR: (p, c) => {
    // a little bucket of shells
    const [hx, hy] = c.handR
    p.rect(hx - 1, hy + 1, 4, 3, TEAL[2]!)
    p.rect(hx - 1, hy + 1, 4, 1, TEAL[3]!)
    p.set(hx, hy, '#f4c8b0')
    p.set(hx + 1, hy, '#fff0dc')
    p.set(hx - 1, hy - 1 + 1, STEEL[3]!)
  },
}

const shepherdSpec: PersonSpec = {
  skin: SKIN.ruddy!,
  torso: WOOL,
  sleeve: MOSS,
  hands: SKIN.ruddy!,
  legs: LEATHER,
  boots: LEATHER,
  belt: LEATHER[1]!,
  back: (p, c) => fillRows(p, 3, 12, c.tt, c.tb + 4, lit(MOSS, 0.55, 0.3, 0.1)),
  deco: (p, c) => {
    p.set(7, c.tt, MOSS[3]!)
    p.set(8, c.tt, MOSS[3]!)
  },
  head: plainHead(HAIR.chestnut!, SKIN.ruddy!, { brow: true, blush: true }),
  propL: (p, c) => {
    // a hooked crook
    const [hx, hy] = c.handL
    for (let y = hy - 14; y <= hy + 9; y++) p.set(hx - 1, y, WOOD[2]!)
    p.set(hx, hy - 15, WOOD[2]!)
    p.set(hx + 1, hy - 15, WOOD[3]!)
    p.set(hx + 2, hy - 14, WOOD[2]!)
    p.set(hx + 2, hy - 13, WOOD[1]!)
  },
}

/** Lavendale's perfumer: a lavender smock, a straw hat and a basket of sprigs. */
const perfumerSpec: PersonSpec = {
  skin: SKIN.olive!,
  torso: PURPLE,
  sleeve: LINEN,
  hands: SKIN.olive!,
  legs: PLUM,
  boots: LEATHER,
  belt: LINEN[2]!,
  deco: (p, c) => {
    // an apron bib
    for (let y = c.tt + 2; y <= c.tb; y++) for (let x = 6; x <= 9; x++) if (p.get(x, y)) p.set(x, y, LINEN[3 - ((x + y) % 2)]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.olive!)
    hairCap(p, c, HAIR.brown!, -0.3, 0.2)
    eyes(p, c, SKIN.olive!, { mouth: true })
    brimHat(p, c, WHEAT, PURPLE[3]!, 5)
  },
  propR: (p, c) => {
    // a basket of lavender sprigs
    const [hx, hy] = c.handR
    p.rect(hx - 2, hy + 1, 5, 3, WOOD[2]!)
    p.rect(hx - 2, hy + 1, 5, 1, WOOD[3]!)
    for (let i = 0; i < 4; i++) { p.set(hx - 1 + i, hy - 1 - (i % 2), PURPLE[3]!); p.set(hx - 1 + i, hy, PURPLE[2]!) }
  },
}

/** Glowcap Hollow's forager: a moss cloak, a red toadstool hat, a little lantern. */
const mycologistSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: GREEN,
  sleeve: GREEN,
  hands: SKIN.pale!,
  legs: LEATHER,
  boots: LEATHER,
  belt: LEATHER[1]!,
  back: (p, c) => fillRows(p, 3, 12, c.tt, c.tb + 3, lit(GREEN, 0.45, 0.3, 0.1)),
  head: (p, c) => {
    faceBase(p, c, SKIN.pale!)
    hairCap(p, c, HAIR.red!, -0.4, 0.1)
    eyes(p, c, SKIN.pale!, { mouth: true })
    // a wide red toadstool cap with white spots
    for (let x = 2; x <= 13; x++) for (let y = c.ht - 3; y <= c.ht; y++) {
      const edge = Math.abs(x - 7.5) > 5 - (c.ht - y) * 1.2
      if (!edge) p.set(x, y, y === c.ht ? RED[1]! : RED[2 + ((x * 3 + y) % 5 === 0 ? 1 : 0)]!)
    }
    for (const [x, y] of [[5, c.ht - 2], [9, c.ht - 1], [11, c.ht - 2], [7, c.ht - 3]] as const) p.set(x, y, '#fff6e8')
  },
  propL: (p, c) => {
    // a little lantern with a green glow
    const [hx, hy] = c.handL
    p.set(hx, hy + 1, WOOD[1]!)
    p.rect(hx - 1, hy + 2, 3, 3, '#9cf0a0')
    p.set(hx, hy + 3, '#e8ffe0')
  },
}

/** Port Saltmere's shipwright: a leather apron, rolled sleeves, a mallet. */
const shipwrightSpec: PersonSpec = {
  skin: SKIN.ruddy!,
  torso: DENIM,
  sleeve: LINEN,
  hands: SKIN.ruddy!,
  legs: GREY_CLOTH,
  boots: LEATHER,
  belt: LEATHER[1]!,
  deco: (p, c) => {
    // a leather apron over the shirt
    for (let y = c.tt + 1; y <= c.tb + 2; y++) for (let x = 5; x <= 10; x++) if (p.get(x, y)) p.set(x, y, LEATHER[2 + ((x + y) % 3 === 0 ? 1 : 0)]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.ruddy!)
    hairCap(p, c, HAIR.grey!, -0.5, 0.2)
    eyes(p, c, SKIN.ruddy!, { mouth: true })
    // a red knit cap
    for (let x = 4; x <= 11; x++) for (let y = c.ht - 2; y <= c.ht; y++) p.set(x, y, RED[y === c.ht ? 1 : 2]!)
  },
  propR: (p, c) => {
    // a wooden mallet
    const [hx, hy] = c.handR
    p.rect(hx, hy - 4, 1, 6, WOOD[2]!)
    p.rect(hx - 1, hy - 6, 3, 2, WOOD[3]!)
  },
}

/* ============================ the vast lands ============================ */

const FUR: Ramp = ['#3a2a1c', '#5e4630', '#86684a', '#b0946e']
const ROBE_SAND: Ramp = ['#7a6040', '#a88a5e', '#d2b884', '#efdcae']
const INDIGO: Ramp = ['#1a1c4a', '#2c3278', '#4450a8', '#6a78cc']
const NAVY: Ramp = ['#0e1a30', '#1a2c4e', '#2a4270', '#405c94']
const CORAL_RED: Ramp = ['#5a1018', '#8e1c22', '#c4302c', '#e85a44']
const VIOLET: Ramp = ['#24143e', '#3e2468', '#5e3a98', '#8a62c8']
const SEA: Ramp = ['#0e3a46', '#16606a', '#228c8e', '#48b8ae']
const DUSTY_HAT: Ramp = ['#5a4632', '#7e6446', '#a68a62', '#c8ae84']

/** Frostfjord's jarl: a fur cloak, a round steel cap, a long braided beard. */
const jarlSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: RUST,
  sleeve: FUR,
  hands: LEATHER,
  legs: GREY_CLOTH,
  boots: FUR,
  belt: LEATHER[0]!,
  buckle: GOLD[3]!,
  back: (p, c) => fillRows(p, 3, 12, c.tt - 1, c.tb + 4, lit(FUR, 0.6, 0.3, 0.15)),
  deco: (p, c) => {
    // a thick fur collar over the shoulders
    for (let x = 4; x <= 11; x++) { p.set(x, c.tt, FUR[3 - (x % 2)]!); p.set(x, c.tt + 1, FUR[2]!) }
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.pale!)
    eyes(p, c, SKIN.pale!, { brow: HAIR.red![1]! })
    beard(p, c, HAIR.red!, 4, true)
    // two beard braids with bronze rings
    p.set(c.hc - 2, c.ht + 11, HAIR.red![2]!); p.set(c.hc + 1, c.ht + 11, HAIR.red![2]!)
    p.set(c.hc - 2, c.ht + 12, GOLD[2]!); p.set(c.hc + 1, c.ht + 12, GOLD[2]!)
    // a rounded steel cap with a nose guard, no horns
    p.ellipse(c.hc, c.ht + 1.8, 3.9, 2.6, litE(STEEL, 0.68, 0.4))
    for (let x = c.hc - 4; x <= c.hc + 3; x++) p.set(x, c.ht + 3, GOLD[1]!)
    p.set(c.hc - 1, c.ht + 4, STEEL[3]!)
    p.set(c.hc - 2, c.ht + 4, EYE)
    p.set(c.hc + 1, c.ht + 4, EYE)
  },
  propR: (p, c) => {
    // a round shield on the arm
    const [hx, hy] = c.handR
    shieldRound(p, hx + 1, hy - 1, 3, RED, WOOD[1]!, STEEL[4]!)
  },
}

/** Sunscorch's nomad: a sand robe, an indigo headscarf wound round the face, a tall staff. */
const nomadSpec: PersonSpec = {
  skin: SKIN.dark!,
  torso: ROBE_SAND,
  sleeve: ROBE_SAND,
  hands: SKIN.dark!,
  legs: ROBE_SAND,
  boots: LEATHER,
  skirt: { ramp: ROBE_SAND, flare: 1.2, hem: INDIGO[2]! },
  belt: INDIGO[2]!,
  head: (p, c) => {
    faceBase(p, c, SKIN.dark!)
    eyes(p, c, SKIN.dark!, { mouth: false })
    // a wrapped headscarf: crown, a tail down the back, a veil over the mouth
    p.ellipse(c.hc, c.ht + 2.4, 4.1, 3, litE(INDIGO, 0.62, 0.35))
    for (let x = c.hc - 3; x <= c.hc + 2; x++) p.set(x, c.ht + 6, INDIGO[x % 2 ? 2 : 3]!)
    for (let x = c.hc - 2; x <= c.hc + 1; x++) p.set(x, c.ht + 7, INDIGO[2]!)
    for (let y = c.ht + 3; y <= c.ht + 9; y++) p.set(c.hc + 4, y, INDIGO[1]!)
    p.set(c.hc - 2, c.ht + 4, EYE)
    p.set(c.hc + 1, c.ht + 4, EYE)
  },
  propL: (p, c) => {
    // a tall walking staff topped with a tassel
    const [hx, hy] = c.handL
    for (let y = hy - 14; y <= hy + 7; y++) p.set(hx, y, WOOD[(y % 4) ? 2 : 3]!)
    p.set(hx, hy - 15, INDIGO[3]!)
    p.set(hx - 1, hy - 14, INDIGO[2]!)
  },
}

/** Redrock's prospector: dusty overalls, a battered wide hat, a pickaxe on the shoulder. */
const prospectorSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: DENIM,
  sleeve: RUST,
  hands: LEATHER,
  legs: DENIM,
  boots: LEATHER,
  belt: LEATHER[1]!,
  deco: (p, c) => {
    // overall straps and a bib pocket
    for (let y = c.tt; y <= c.tt + 3; y++) { p.set(6, y, DENIM[3]!); p.set(9, y, DENIM[3]!) }
    p.rect(7, c.tt + 4, 2, 2, DENIM[1]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.tan!)
    eyes(p, c, SKIN.tan!, { brow: HAIR.grey![1]! })
    beard(p, c, HAIR.grey!, 1, true)
    brimHat(p, c, DUSTY_HAT, RUST[1]!, 7)
  },
  propR: (p, c) => {
    // a pickaxe resting on the shoulder
    const [hx, hy] = c.handR
    for (let i = 0; i < 9; i++) p.set(hx - Math.floor(i / 3), hy - i, WOOD[2]!)
    for (let x = -3; x <= 3; x++) p.set(hx - 3 + x, hy - 9 + Math.floor(Math.abs(x) / 2), Math.abs(x) === 3 ? STEEL[4]! : STEEL[2]!)
  },
}

/** The Corsair Isles' captain: a red greatcoat, a tricorn, an eyepatch and a black beard. */
const pirateCaptainSpec: PersonSpec = {
  skin: SKIN.ruddy!,
  torso: CORAL_RED,
  sleeve: CORAL_RED,
  hands: SKIN.ruddy!,
  legs: SOOT,
  boots: SOOT,
  belt: LEATHER[0]!,
  buckle: GOLD[3]!,
  skirt: { ramp: CORAL_RED, flare: 0.8, hem: GOLD[3]! },
  deco: (p, c) => {
    // gold buttons down the coat and a white shirt at the throat
    for (let y = c.tt + 2; y <= c.tb; y += 2) p.set(7, y, GOLD[4]!)
    p.set(7, c.tt, LINEN[3]!); p.set(8, c.tt, LINEN[3]!); p.set(7, c.tt + 1, LINEN[2]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.ruddy!)
    eyes(p, c, SKIN.ruddy!, { brow: '#1a1418' })
    beard(p, c, HAIR.black!, 2, true)
    // an eyepatch and its strap
    p.set(c.hc - 2, c.ht + 3, '#0c0a10'); p.set(c.hc - 3, c.ht + 3, '#0c0a10')
    p.set(c.hc - 2, c.ht + 4, '#0c0a10')
    // the tricorn: a wide upturned brim with a gold edge and a crown
    p.ellipse(c.hc - 0.5, c.ht + 0.6, 3.2, 1.8, litE(SOOT, 0.6, 0.35))
    for (let x = c.hc - 6; x <= c.hc + 5; x++) {
      const lift = Math.abs(x - c.hc + 0.5) > 4 ? 1 : 0
      p.set(x, c.ht + 2 - lift, SOOT[1]!)
      p.set(x, c.ht + 1 - lift, x % 2 ? GOLD[3]! : GOLD[2]!)
    }
    p.set(c.hc, c.ht - 1, '#f4f0e8')
  },
  propR: (p, c) => {
    // a cutlass
    const [hx, hy] = c.handR
    swordProp(p, hx, hy, 7, STEEL, GOLD[3]!, LEATHER[1]!)
  },
}

/** Port Saltmere's harbourmaster: a navy coat with brass buttons, a peaked cap, a spyglass. */
const harbormasterSpec: PersonSpec = {
  skin: SKIN.olive!,
  torso: NAVY,
  sleeve: NAVY,
  hands: SKIN.olive!,
  legs: LINEN,
  boots: SOOT,
  belt: SOOT[0]!,
  buckle: GOLD[3]!,
  deco: (p, c) => {
    // two rows of brass buttons and a light collar
    for (let y = c.tt + 1; y <= c.tb; y += 2) { p.set(6, y, GOLD[3]!); p.set(9, y, GOLD[3]!) }
    for (let x = 5; x <= 10; x++) p.set(x, c.tt, NAVY[3]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.olive!)
    eyes(p, c, SKIN.olive!, { brow: HAIR.grey![2]! })
    beard(p, c, HAIR.grey!, 1, true)
    // a peaked captain's cap: white crown, navy band, black visor, gold badge
    p.ellipse(c.hc, c.ht + 1.2, 4, 1.9, litE(LINEN, 0.82, 0.3))
    for (let x = c.hc - 4; x <= c.hc + 3; x++) p.set(x, c.ht + 2, NAVY[1]!)
    for (let x = c.hc - 5; x <= c.hc; x++) p.set(x, c.ht + 3, '#0c0a10')
    p.set(c.hc - 1, c.ht + 2, GOLD[4]!)
    p.set(c.hc - 2, c.ht + 4, EYE)
    p.set(c.hc + 1, c.ht + 4, EYE)
  },
  propR: (p, c) => {
    // a brass spyglass
    const [hx, hy] = c.handR
    for (let i = 0; i < 6; i++) p.set(hx + 1, hy - 4 + i, i < 2 ? GOLD[4]! : i < 4 ? GOLD[3]! : GOLD[2]!)
    p.set(hx + 2, hy - 4, GOLD[4]!)
  },
}

/** Mangrove Bayou's herbalist: a plum skirt, a sea-green shawl, a basket of herbs and roots. */
const herbalistSpec: PersonSpec = {
  skin: SKIN.dark!,
  torso: MOSS,
  sleeve: MOSS,
  hands: SKIN.dark!,
  legs: PLUM,
  boots: LEATHER,
  skirt: { ramp: PLUM, flare: 1.5, hem: GOLD[2]! },
  belt: LEATHER[1]!,
  deco: (p, c) => {
    // a knotted shawl over the shoulders
    for (let y = c.tt; y <= c.tt + 4; y++) {
      const w = 4 - Math.floor((y - c.tt) / 2)
      for (let x = 8 - w; x <= 7 + w; x++) if (p.get(x, y)) p.set(x, y, SEA[(x + y) % 2 ? 2 : 1]!)
    }
    p.set(7, c.tt + 5, SEA[3]!); p.set(8, c.tt + 5, SEA[3]!)
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.dark!)
    hairCap(p, c, HAIR.black!, -0.2, 0.3)
    eyes(p, c, SKIN.dark!, { mouth: true })
    // a headwrap tied on top, a feather tucked in
    p.ellipse(c.hc, c.ht + 1.6, 4, 2.2, litE(SEA, 0.6, 0.35))
    p.set(c.hc + 2, c.ht - 1, SEA[3]!); p.set(c.hc + 3, c.ht - 1, SEA[2]!)
    p.set(c.hc - 3, c.ht - 1, GOLD[3]!); p.set(c.hc - 3, c.ht - 2, GOLD[4]!)
  },
  propL: (p, c) => {
    // a basket of herbs and roots
    const [hx, hy] = c.handL
    p.rect(hx - 2, hy + 1, 5, 3, WOOD[2]!)
    p.rect(hx - 2, hy + 1, 5, 1, WOOD[3]!)
    p.set(hx - 1, hy, GREEN[3]!); p.set(hx, hy - 1, GREEN[2]!); p.set(hx + 1, hy, GREEN[3]!); p.set(hx + 2, hy - 1, PLUM[3]!)
  },
}

/** The Coral Atolls' pearl diver: a sea-green swimsuit, bare legs, goggles pushed up, a net of pearls. */
const pearlDiverSpec: PersonSpec = {
  skin: SKIN.tan!,
  torso: SEA,
  sleeve: SKIN.tan!,
  hands: SKIN.tan!,
  legs: SEA,
  boots: SKIN.tan!,
  bareLegs: true,
  deco: (p, c) => {
    // a shell necklace
    for (let x = 6; x <= 9; x++) p.set(x, c.tt + (x === 6 || x === 9 ? 0 : 1), x % 2 ? '#f4e2d0' : '#e8a8a0')
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.tan!)
    hairCap(p, c, HAIR.black!, -0.1, 0.4)
    eyes(p, c, SKIN.tan!, { mouth: true, blush: true })
    // diving goggles pushed up on the forehead
    for (let x = c.hc - 4; x <= c.hc + 3; x++) p.set(x, c.ht + 2, SOOT[2]!)
    p.rect(c.hc - 3, c.ht + 1, 2, 2, '#9ce0f0')
    p.rect(c.hc + 1, c.ht + 1, 2, 2, '#9ce0f0')
    p.set(c.hc - 3, c.ht + 1, '#e8fbff'); p.set(c.hc + 1, c.ht + 1, '#e8fbff')
  },
  propR: (p, c) => {
    // a little net bag with pearls
    const [hx, hy] = c.handR
    p.rect(hx - 1, hy + 1, 4, 4, '#c8b48a')
    for (const [x, y] of [[0, 2], [2, 2], [1, 3], [1, 4]] as const) p.set(hx - 1 + x, hy + 1 + y, '#fbf6f0')
  },
}

/** The Crystal Isle's sage: a violet robe, a silver beard, a staff crowned with a glowing crystal. */
const crystalSageSpec: PersonSpec = {
  skin: SKIN.pale!,
  torso: VIOLET,
  sleeve: VIOLET,
  hands: SKIN.pale!,
  legs: VIOLET,
  boots: SOOT,
  skirt: { ramp: VIOLET, flare: 1.4, hem: '#8ef0ff' },
  belt: '#8ef0ff',
  deco: (p, c) => {
    // crystal shards stitched on the robe
    for (const [x, y] of [[5, 4], [10, 7], [6, 11], [9, 14]] as const) p.set(x, c.tt + y, '#b8f6ff')
  },
  head: (p, c) => {
    faceBase(p, c, SKIN.pale!)
    eyes(p, c, SKIN.pale!, { brow: HAIR.grey![3]! })
    beard(p, c, HAIR.grey!, 5, true)
    // a deep hood
    p.ellipse(c.hc, c.ht + 2.4, 4.2, 3.2, (x, y, u, v) => (v < 0.15 || Math.abs(u) > 0.78 ? rampDither(VIOLET, clamp01(0.6 - u * 0.3 - v * 0.3), x, y) : null))
  },
  propL: (p, c) => {
    // a staff crowned with a glowing crystal
    const [hx, hy] = c.handL
    for (let y = hy - 12; y <= hy + 7; y++) p.set(hx, y, WOOD[(y % 3) ? 1 : 2]!)
    p.set(hx, hy - 13, '#5ee0f8'); p.set(hx, hy - 14, '#b8f6ff'); p.set(hx, hy - 15, '#5ee0f8')
    p.set(hx - 1, hy - 14, '#2cb8e0'); p.set(hx + 1, hy - 14, '#2cb8e0')
  },
}

/* ------------------------------ exports ------------------------------ */

export const knightSprite: PixelSprite = walker(knightSpec)
export const soldierSprite: PixelSprite = walker(soldierSpec)
export const archerSprite: PixelSprite = walker(archerSpec)
export const spearmanSprite: PixelSprite = walker(spearmanSpec)
export const captainSprite: PixelSprite = walker(captainSpec)
export const villagerManSprite: PixelSprite = walker(villagerManSpec)
export const villagerWomanSprite: PixelSprite = walker(villagerWomanSpec)
export const villagerChildSprite: PixelSprite = walker(villagerChildSpec)
export const farmerNpcSprite: PixelSprite = walker(farmerSpec)
export const merchantNpcSprite: PixelSprite = walker(merchantSpec)
export const elderNpcSprite: PixelSprite = walker(elderSpec)
export const smithNpcSprite: PixelSprite = walker(smithSpec)
export const astronomerNpcSprite: PixelSprite = walker(astronomerSpec)
export const teaMasterNpcSprite: PixelSprite = walker(teaMasterSpec)
export const ferrymanNpcSprite: PixelSprite = walker(ferrymanSpec)
export const beachcomberNpcSprite: PixelSprite = walker(beachcomberSpec)
export const shepherdNpcSprite: PixelSprite = walker(shepherdSpec)
export const perfumerNpcSprite: PixelSprite = walker(perfumerSpec)
export const mycologistNpcSprite: PixelSprite = walker(mycologistSpec)
export const shipwrightNpcSprite: PixelSprite = walker(shipwrightSpec)
export const jarlNpcSprite: PixelSprite = walker(jarlSpec)
export const nomadNpcSprite: PixelSprite = walker(nomadSpec)
export const prospectorNpcSprite: PixelSprite = walker(prospectorSpec)
export const pirateCaptainNpcSprite: PixelSprite = walker(pirateCaptainSpec)
export const harbormasterNpcSprite: PixelSprite = walker(harbormasterSpec)
export const herbalistNpcSprite: PixelSprite = walker(herbalistSpec)
export const pearlDiverNpcSprite: PixelSprite = walker(pearlDiverSpec)
export const crystalSageNpcSprite: PixelSprite = walker(crystalSageSpec)

export const peopleSprites = {
  knight: knightSprite,
  soldier: soldierSprite,
  archer: archerSprite,
  spearman: spearmanSprite,
  captain: captainSprite,
  villagerMan: villagerManSprite,
  villagerWoman: villagerWomanSprite,
  villagerChild: villagerChildSprite,
  farmerNpc: farmerNpcSprite,
  merchantNpc: merchantNpcSprite,
  elderNpc: elderNpcSprite,
  smithNpc: smithNpcSprite,
  astronomerNpc: astronomerNpcSprite,
  teaMasterNpc: teaMasterNpcSprite,
  ferrymanNpc: ferrymanNpcSprite,
  beachcomberNpc: beachcomberNpcSprite,
  shepherdNpc: shepherdNpcSprite,
  perfumerNpc: perfumerNpcSprite,
  mycologistNpc: mycologistNpcSprite,
  shipwrightNpc: shipwrightNpcSprite,
  jarlNpc: jarlNpcSprite,
  nomadNpc: nomadNpcSprite,
  prospectorNpc: prospectorNpcSprite,
  pirateCaptainNpc: pirateCaptainNpcSprite,
  harbormasterNpc: harbormasterNpcSprite,
  herbalistNpc: herbalistNpcSprite,
  pearlDiverNpc: pearlDiverNpcSprite,
  crystalSageNpc: crystalSageNpcSprite,
}
