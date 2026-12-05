/**
 * Siege engines and military camp props, painted in code with pixel-paint:
 * catapult, ballista, trebuchet, tents, training gear, barrels, a forge,
 * banners, a spear rack and a supply cart. Lit from the top left, selective
 * outlines only, organic silhouettes.
 *
 * Art is painted at 16 px per tile and exported at 2x.
 */
import { Paint, noise, rampDither, shade, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]

const WOOD: Ramp = ['#2f1d10', '#4d301a', '#6b4526', '#8a5d34', '#a97a47', '#c99c62']
const IRON: Ramp = ['#22252d', '#363a44', '#4f545f', '#6f7580', '#9299a3', '#c2c8cf']
const CANVAS: Ramp = ['#8f8470', '#b3a78e', '#d2c7ac', '#e8dfc8', '#f7f1de']
const BLUE: Ramp = ['#1f3463', '#2c4b8a', '#3c66b0', '#5585cf', '#7aa5e6']
const RED: Ramp = ['#5e1519', '#8a1f24', '#b5302f', '#d4503f', '#ea7a58']
const GOLD: Ramp = ['#6e4a12', '#a8741c', '#d49b2a', '#f0c24a', '#fbe38a']
const STONE: Ramp = ['#34363d', '#4c4f57', '#666a72', '#81858b', '#9fa3a6', '#bcbfbd']
const STRAW: Ramp = ['#7a5a1e', '#a8802c', '#cfa647', '#e6c566', '#f4dc8c']
const ROPE: Ramp = ['#5e4a2a', '#8a7142', '#b39a62', '#d4bd84']
const LEATHER: Ramp = ['#3d2415', '#5e3a20', '#7f5230', '#a06c42']
const FIRE: Ramp = ['#9c1f12', '#d4421b', '#f2762a', '#ffad3b', '#ffe07a', '#fff6c8']

/** Dithered colour from a ramp at light level l (0 dark .. 1 light). */
const rd = (r: Ramp, l: number, x: number, y: number): Hex => rampDither(r, l, x, y)

/* ------------------------------ helpers ------------------------------ */

/** Lit box: gradient from the top-left, with a darker right edge and bottom. */
function box(p: Paint, x: number, y: number, w: number, h: number, r: Ramp, base = 0.6, grain = 0.06): void {
  p.rect(x, y, w, h, (px, py, u, v) => {
    let l = base - u * 0.2 - v * 0.2 + (noise(px, py, 5) - 0.5) * grain * 2
    if (px === x) l += 0.15
    if (py === y) l += 0.15
    if (px === x + w - 1) l -= 0.15
    if (py === y + h - 1) l -= 0.15
    return rd(r, l, px, py)
  })
}

/** A round beam: shaded across its width, lit from the top-left. */
function beam(p: Paint, x0: number, y0: number, x1: number, y1: number, w: number, r: Ramp = WOOD, base = 0.55): void {
  const dx = x1 - x0
  const dy = y1 - y0
  const len2 = dx * dx + dy * dy || 1
  p.line(x0, y0, x1, y1, (px, py) => {
    const cx = px + 0.5
    const cy = py + 0.5
    const t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / len2))
    const ox = cx - (x0 + dx * t)
    const oy = cy - (y0 + dy * t)
    const side = (ox * -0.7 + oy * -0.7) / Math.max(0.8, w / 2)
    return rd(r, base + side * 0.28 + (noise(px, py, 2) - 0.5) * 0.08, px, py)
  }, w)
}

/** Iron band / bolt dot. */
function band(p: Paint, x: number, y: number, w: number, h: number): void {
  box(p, x, y, w, h, IRON, 0.62, 0.02)
}

function sphere(p: Paint, cx: number, cy: number, r: number, ramp: Ramp, seed = 1): void {
  p.ellipse(cx, cy, r, r, (px, py, u, v) => {
    const l = 0.62 - u * 0.32 - v * 0.38 + (noise(px, py, seed) - 0.5) * 0.12
    return rd(ramp, l, px, py)
  })
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (d <= r && d > r - 0.9) p.set(x, y, x + y > cx + cy ? ramp[0]! : ramp[1]!)
    }
  }
  p.set(Math.round(cx - r * 0.45), Math.round(cy - r * 0.5), ramp[ramp.length - 1]!)
}

/** A spoked wheel with an iron tyre; rot turns the spokes. */
function wheel(p: Paint, cx: number, cy: number, r: number, rot: number, far = false): void {
  const dim = far ? 0.8 : 1
  const col = (c: Hex): Hex => (far ? shade(c, dim) : c)
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d > r) continue
      const lit = (-dx - dy) / (r * 1.4)
      if (d > r - 1.1) p.set(x, y, col(rd(IRON, 0.5 + lit * 0.35, x, y)))
      else if (d > r - 2.6) p.set(x, y, col(rd(WOOD, 0.5 + lit * 0.3, x, y)))
    }
  }
  const spokes = r > 5 ? 8 : 6
  for (let i = 0; i < spokes; i++) {
    const a = rot + (i * Math.PI * 2) / spokes
    p.line(cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), (px, py) => col(rd(WOOD, 0.5 + (-(px - cx) - (py - cy)) / (r * 2.5), px, py)))
  }
  p.ellipse(cx, cy, 1.6, 1.6, (px, py) => col(rd(IRON, 0.55 - ((px - cx) + (py - cy)) * 0.12, px, py)))
}

function rope(p: Paint, x0: number, y0: number, x1: number, y1: number, sag = 0): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    p.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag, ROPE[1 + ((i >> 1) & 1)]!)
  }
}

function sack(p: Paint, cx: number, cy: number, rx: number, ry: number, seed: number, tied = true): void {
  p.ellipse(cx, cy + 0.5, rx, ry, (px, py, u, v) => rd(CANVAS, 0.58 - u * 0.25 - v * 0.22 + (noise(px, py, seed) - 0.5) * 0.12, px, py))
  if (tied) {
    p.rect(Math.round(cx - 1), Math.round(cy - ry - 0.5), 3, 2, (px, py) => rd(CANVAS, 0.4, px, py))
    p.line(cx - rx * 0.6, cy - ry * 0.45, cx + rx * 0.6, cy - ry * 0.45, ROPE[1]!)
  }
}

/** One barrel seen from the front with a little of its lid. */
function barrel(p: Paint, cx: number, top: number, hgt: number, rx: number, tap = false): void {
  const bot = top + hgt
  for (let y = top; y < bot; y++) {
    const t = (y - top) / hgt
    const bulge = rx * (0.8 + Math.sin(t * Math.PI) * 0.2)
    for (let x = Math.floor(cx - bulge); x <= Math.ceil(cx + bulge - 1); x++) {
      const u = (x + 0.5 - cx) / bulge
      if (Math.abs(u) > 1) continue
      let l = 0.62 - u * 0.4 + (noise(x, 0, 3) - 0.5) * 0.1
      if (Math.abs(((x * 2) % 5) - 2) < 0.5) l -= 0.1
      p.set(x, y, rd(WOOD, l, x, y))
    }
  }
  for (const f of [0.18, 0.78]) {
    const y = Math.round(top + hgt * f)
    const bulge = rx * (0.8 + Math.sin(f * Math.PI) * 0.2)
    for (let x = Math.floor(cx - bulge); x < Math.ceil(cx + bulge); x++) p.set(x, y, rd(IRON, 0.55 - ((x + 0.5 - cx) / bulge) * 0.3, x, y))
  }
  p.ellipse(cx, top, rx * 0.92, 1.9, (px, py, u, v) => rd(WOOD, 0.75 - u * 0.2 - v * 0.15, px, py))
  p.ellipse(cx, top, rx * 0.92 - 1.2, 0.9, (px, py) => rd(WOOD, 0.45, px, py))
  if (tap) {
    p.rect(Math.round(cx + 1), Math.round(top + hgt * 0.5), 3, 2, IRON[3]!)
    p.set(Math.round(cx + 3), Math.round(top + hgt * 0.5) + 2, IRON[2]!)
    p.set(Math.round(cx + 1), Math.round(top + hgt * 0.5), IRON[5]!)
  }
}

/* ------------------------------ catapult ------------------------------ */

function catapultFrame(raise: number): Paint {
  const p = new Paint(40, 34)
  // far wheels and far frame (darker)
  wheel(p, 15, 24, 4, 0.3, true)
  wheel(p, 35, 23, 4, 0.1, true)
  beam(p, 17, 23, 22, 10, 2.5, WOOD, 0.4)
  beam(p, 29, 23, 24, 10, 2.5, WOOD, 0.4)
  // chassis top plane and near rail
  p.poly([[3, 26], [7, 22], [38, 22], [36, 26]], (x, y, u) => rd(WOOD, 0.72 - u * 0.2, x, y))
  for (let x = 8; x < 36; x += 3) p.set(x, 23 + ((x >> 1) & 1), WOOD[2]!)
  box(p, 3, 26, 33, 3, WOOD, 0.6)
  // near wheels
  wheel(p, 9, 28, 5, 0.2)
  wheel(p, 31, 28, 5, 0.5)
  p.rect(8, 27, 3, 2, (x, y) => rd(IRON, 0.5, x, y))
  // near A-frame
  beam(p, 14, 26, 20, 10, 3, WOOD, 0.58)
  beam(p, 27, 26, 21, 10, 3, WOOD, 0.5)
  beam(p, 16, 20, 25, 20, 2, WOOD, 0.55)
  band(p, 18, 9, 4, 3)
  band(p, 14, 24, 3, 2)
  band(p, 25, 24, 3, 2)
  // torsion bundle (rope wrapped cylinder) between the frames
  p.line(20, 13, 23, 10, (x, y, t) => rd(ROPE, 0.55 + ((x + y) % 2) * 0.2 - t * 0.1, x, y), 4)
  for (let i = 0; i < 4; i++) p.set(19 + i * 1, 14 - i, ROPE[0]!)
  // winch cable back to the arm
  rope(p, 34, 21, 6, 22 - raise + 1, 1.5)
  p.rect(33, 19, 3, 4, (x, y) => rd(WOOD, 0.45 + (x - 33) * -0.1, x, y))
  band(p, 33, 20, 3, 1)
  // throwing arm: long end down-left, short stub up-right
  const bx = 6
  const by = 22 - raise
  beam(p, 30, 7, 21, 12, 2.5, WOOD, 0.62)
  beam(p, 21, 12, bx + 1, by - 1, 3, WOOD, 0.68)
  band(p, 12 + Math.round(raise * 0.2), 15 + Math.round(raise * 0.1) + Math.round(-raise * 0.25), 2, 3)
  // bucket + stone
  p.poly([[bx - 4, by - 1], [bx + 4, by - 1], [bx + 3, by + 3], [bx - 3, by + 3]], (x, y, u, v) => rd(WOOD, 0.62 - u * 0.2 - v * 0.2, x, y))
  p.rect(bx - 4, by + 1, 8, 1, (x, y) => rd(IRON, 0.5, x, y))
  sphere(p, bx, by - 3, 2.8, STONE, 4)
  p.outline(0.5)
  return p
}

export const catapultSprite: PixelSprite = spriteFrom([catapultFrame(0), catapultFrame(2)], 700)

/* ------------------------------ ballista ------------------------------ */

function ballista(): Paint {
  const p = new Paint(36, 24)
  // far wheel and trestle legs
  wheel(p, 13, 18, 4, 0.2, true)
  p.poly([[3, 18], [8, 15], [31, 15], [28, 19]], (x, y, u) => rd(WOOD, 0.7 - u * 0.2, x, y))
  box(p, 3, 19, 25, 2, WOOD, 0.58)
  wheel(p, 8, 20, 4, 0.5)
  wheel(p, 24, 20, 4, 0.1)
  // trestle uprights holding the stock
  beam(p, 12, 19, 15, 11, 3, WOOD, 0.6)
  beam(p, 21, 19, 18, 11, 3, WOOD, 0.5)
  band(p, 14, 10, 5, 2)
  // stock
  const sx = 5
  const sy = 15
  beam(p, sx, sy, 30, 6, 3.2, WOOD, 0.68)
  box(p, sx - 1, sy - 2, 4, 4, IRON, 0.55)
  // the bow: thick spring arms curved forward from the front of the stock
  const fx = 26
  const fy = 7.5
  beam(p, fx, fy, 22, 3.5, 3, WOOD, 0.7)
  beam(p, 22, 3.5, 17, 1.6, 2.6, WOOD, 0.74)
  beam(p, fx, fy, 29, 13, 3, WOOD, 0.5)
  beam(p, 29, 13, 31, 18.5, 2.6, WOOD, 0.44)
  band(p, fx - 2, fy - 2, 4, 5)
  band(p, 20, 2, 2, 3)
  // drawn string to the trigger block
  p.line(16, 1, sx + 2, sy - 1, ROPE[3]!)
  p.line(31, 18, sx + 2, sy - 1, ROPE[3]!)
  // the bolt: shaft along the stock, fletching at the rear, big iron tip
  p.line(sx + 3, sy - 3, 31, 3, (x, y) => rd(WOOD, 0.95 - (x % 3) * 0.06, x, y), 1.4)
  p.poly([[sx + 1, sy - 2], [sx + 4, sy - 5], [sx + 6, sy - 3]], (x, y) => rd(RED, 0.6, x, y))
  p.poly([[30, 6], [36, -0], [33, 6]], (x, y, u, v) => rd(IRON, 0.95 - u * 0.3 - v * 0.2, x, y))
  p.poly([[29, 3], [36, 0], [31, 5]], (x, y, u) => rd(IRON, 0.85 - u * 0.25, x, y))
  p.outline(0.5)
  return p
}

export const ballistaSprite: PixelSprite = spriteFrom([ballista()], 800)

/* ------------------------------ trebuchet ------------------------------ */

function trebuchetFrame(sway: number): Paint {
  const p = new Paint(44, 72)
  // rear frame (far side, dim)
  beam(p, 12, 60, 25, 13, 2.4, WOOD, 0.3)
  beam(p, 40, 60, 27, 13, 2.4, WOOD, 0.26)
  // base: sled with a top plane
  p.poly([[1, 64], [6, 59], [43, 59], [40, 64]], (x, y, u) => rd(WOOD, 0.72 - u * 0.2, x, y))
  box(p, 1, 64, 39, 4, WOOD, 0.58)
  box(p, 4, 58, 3, 3, WOOD, 0.5)
  wheel(p, 8, 67, 5, 0.3)
  wheel(p, 33, 67, 5, 0.7)
  // front A-frame
  beam(p, 7, 63, 21, 11, 4, WOOD, 0.6)
  beam(p, 34, 63, 24, 11, 4, WOOD, 0.5)
  beam(p, 12, 46, 30, 46, 3, WOOD, 0.55)
  beam(p, 16, 30, 26, 30, 3, WOOD, 0.55)
  band(p, 9, 56, 3, 3)
  band(p, 31, 56, 3, 3)
  band(p, 13, 45, 3, 3)
  band(p, 27, 45, 3, 3)
  // axle and arm: long end up-left, short end down-right with counterweight
  const px = 22.5
  const py = 12
  band(p, 18, 10, 9, 4)
  beam(p, px, py, 3, 3, 4, WOOD, 0.74)
  beam(p, px, py, 31, 19, 4, WOOD, 0.62)
  band(p, 10, 6, 2, 4)
  band(p, 4, 2, 3, 3)
  // counterweight box hung from the short end
  p.line(29, 18, 29, 24, ROPE[2]!)
  p.line(34, 18, 34, 24, ROPE[1]!)
  box(p, 26, 24, 11, 12, WOOD, 0.55)
  for (let y = 27; y < 36; y += 4) p.rect(26, y, 11, 1, (x, yy) => rd(IRON, 0.45 - (x - 26) * 0.02, x, yy))
  for (let y = 26; y < 35; y += 3) for (let x = 28; x < 36; x += 3) p.set(x, y, STONE[5 - ((x + y) % 3)]!)
  band(p, 26, 24, 11, 2)
  p.rect(26, 35, 11, 1, (x, y) => rd(WOOD, 0.2, x, y))
  // sling and boulder swaying under the long end
  const bx = 5 + sway * 1.5
  const by = 26
  p.line(4, 4, bx - 1, by - 3, ROPE[2]!)
  p.line(5, 4, bx + 2, by - 3, ROPE[1]!)
  p.poly([[bx - 3, by - 2], [bx + 4, by - 2], [bx + 3, by + 2], [bx - 2, by + 2]], (x, y) => rd(LEATHER, 0.6, x, y))
  sphere(p, bx + 0.5, by - 3, 4, STONE, 7)
  p.outline(0.5)
  return p
}

export const trebuchetSprite: PixelSprite = spriteFrom([trebuchetFrame(-2), trebuchetFrame(0), trebuchetFrame(2), trebuchetFrame(0)], 500)

/* ------------------------------ tents ------------------------------ */

function pennant(p: Paint, x: number, y: number, len: number, h: number, ramp: Ramp, phase: number): void {
  p.line(x, y + h + 4, x, y, (px, py) => rd(WOOD, 0.8, px, py))
  p.set(x, y - 1, GOLD[3]!)
  for (let i = 1; i <= len; i++) {
    const wave = Math.round(Math.sin(i * 0.9 + phase * Math.PI) * 1.2)
    const thick = Math.max(1, Math.round(h * (1 - i / (len + 1))))
    for (let j = 0; j < thick; j++) p.set(x + i, y + j + wave, rd(ramp, 0.65 - i * 0.03 - j * 0.1, x + i, y + j))
  }
}

function armyTentFrame(phase: number): Paint {
  const p = new Paint(36, 30)
  const apex = 18
  const ty = 6
  const by = 29
  // canvas body: gable, vertical blue/cream stripes
  p.poly([[apex, ty], [35, by - 1], [1, by - 1]], (x, y, u, v) => {
    const stripe = Math.floor((x + 1) / 4) % 2 === 0
    const lit = 0.62 - u * 0.22 - v * 0.05 + (noise(x, y, 8) - 0.5) * 0.06
    return stripe ? rd(BLUE, lit - 0.05, x, y) : rd(CANVAS, lit + 0.12, x, y)
  })
  // ridge highlight on the lit slope and a dark shaded right edge
  p.line(apex, ty, 2, by - 2, (x, y) => rd(CANVAS, 0.95, x, y))
  p.line(apex + 1, ty + 1, 34, by - 2, (x, y) => rd(BLUE, 0.2, x, y))
  // front skirt hem
  p.rect(1, by - 3, 34, 2, (x, y) => ((x >> 1) & 1 ? rd(CANVAS, 0.3, x, y) : rd(BLUE, 0.15, x, y)))
  // open flap: dark interior with two folded-back panels
  p.poly([[apex, 11], [apex + 6, by - 1], [apex - 6, by - 1]], (x, y, u, v) => rd(['#120d0c', '#231815', '#3a2a22'], 0.2 + v * 0.35 + (noise(x, y, 2) > 0.8 ? 0.2 : 0), x, y))
  p.poly([[apex - 1, 10], [apex - 8, by - 1], [apex - 5, by - 1]], (x, y, u) => rd(CANVAS, 0.7 - u * 0.1, x, y))
  p.poly([[apex + 1, 10], [apex + 8, by - 1], [apex + 5, by - 1]], (x, y, u) => rd(CANVAS, 0.45 - u * 0.1, x, y))
  // pennant
  pennant(p, apex, 1, 10, 5, RED, phase)
  p.outline(0.5)
  // guy ropes and pegs (after outline so they stay thin)
  rope(p, 8, 14, 0, 26, 0)
  rope(p, 28, 14, 35, 26, 0)
  for (const x of [0, 35]) { p.set(x, 27, WOOD[1]!); p.set(x, 28, WOOD[3]!) }
  // contact pixels
  for (let x = 3; x < 33; x += 2) p.set(x, 29, '#2b2a24')
  return p
}

export const armyTentSprite: PixelSprite = spriteFrom([armyTentFrame(0), armyTentFrame(1)], 450)

function commandTentFrame(phase: number): Paint {
  const p = new Paint(52, 40)
  const wallTop = 21
  const by = 39
  // walls
  p.rect(5, wallTop, 42, by - wallTop, (x, y, u, v) => {
    const stripe = Math.floor((x - 5) / 6) % 2 === 0
    const lit = 0.6 - u * 0.2 - v * 0.08 + (noise(x, y, 4) - 0.5) * 0.06
    return stripe ? rd(RED, lit, x, y) : rd(RED, lit + 0.13, x, y)
  })
  // hip roof
  p.poly([[26, 6], [50, wallTop + 1], [2, wallTop + 1]], (x, y, u, v) => {
    const seam = ((x + (y >> 1)) % 7) === 0
    const l = 0.7 - u * 0.28 - v * 0.05 + (noise(x, y, 6) - 0.5) * 0.06
    return rd(RED, seam ? l - 0.2 : l, x, y)
  })
  p.line(26, 6, 3, wallTop, (x, y) => rd(RED, 0.95, x, y))
  // gold trim along the roof edges
  p.line(26, 6, 2, wallTop + 1, (x, y) => rd(GOLD, 0.8, x, y))
  p.line(27, 6, 50, wallTop + 1, (x, y) => rd(GOLD, 0.35, x, y))
  // scalloped gold valance
  for (let i = 0; i < 12; i++) {
    const cx = 4 + i * 4 + 2
    p.ellipse(cx, wallTop + 2, 2.2, 3, (x, y, u, v) => rd(GOLD, 0.7 - u * 0.2 - v * 0.2 + (i % 2) * -0.15, x, y))
    p.set(cx, wallTop + 4, RED[0]!)
  }
  p.rect(3, wallTop - 1, 46, 2, (x, y) => rd(GOLD, 0.62 - (x - 3) * 0.006, x, y))
  // open front: dark interior with curtains tied back
  p.rect(19, wallTop + 4, 14, by - wallTop - 4, (x, y, u, v) => rd(['#140d0c', '#2a1a16', '#4a3022'], 0.1 + v * 0.45 + (u > 0.3 && u < 0.7 && v > 0.55 ? 0.1 : 0), x, y))
  p.rect(23, 33, 6, 3, (x, y) => rd(WOOD, 0.35 + (x - 23) * 0.04, x, y))
  p.poly([[19, wallTop + 4], [24, wallTop + 4], [19, by]], (x, y, u) => rd(RED, 0.65 - u * 0.2, x, y))
  p.poly([[33, wallTop + 4], [28, wallTop + 4], [33, by]], (x, y, u) => rd(RED, 0.4 + u * 0.1, x, y))
  p.rect(19, 30, 3, 1, (x, y) => rd(GOLD, 0.8, x, y))
  p.rect(30, 30, 3, 1, (x, y) => rd(GOLD, 0.5, x, y))
  // corner posts
  for (const x of [5, 46]) p.rect(x, wallTop + 2, 2, by - wallTop - 2, (px, py) => rd(WOOD, px === 5 ? 0.6 : 0.4, px, py))
  // flag pole and banner
  p.rect(26, 0, 1, 8, (x, y) => rd(WOOD, 0.85, x, y))
  for (let i = 1; i <= 12; i++) {
    const wave = Math.round(Math.sin(i * 0.7 + phase * Math.PI) * 1.4)
    const thick = Math.max(2, Math.round(7 - i * 0.4))
    for (let j = 0; j < thick; j++) {
      const stripe = j === Math.floor(thick / 2)
      p.set(27 + i, 1 + j + wave, stripe ? GOLD[3]! : rd(RED, 0.7 - i * 0.02 - j * 0.07, 27 + i, j))
    }
  }
  p.set(26, -1, GOLD[4]!)
  p.outline(0.5)
  for (let x = 6; x < 46; x += 2) p.set(x, 39, '#2b2a24')
  return p
}

export const commandTentSprite: PixelSprite = spriteFrom([commandTentFrame(0), commandTentFrame(1)], 450)

/* ------------------------------ training dummy ------------------------------ */

function dummy(): Paint {
  const p = new Paint(16, 26)
  // base cross and post
  box(p, 3, 24, 10, 2, WOOD, 0.5)
  box(p, 7, 10, 2, 15, WOOD, 0.6)
  // crossbar arms with straw tufts
  box(p, 1, 11, 14, 2, WOOD, 0.62)
  for (const [x, y] of [[0, 10], [1, 12], [15, 10], [14, 12], [0, 12]] as const) p.set(x, y, STRAW[3]!)
  // stuffed torso sack
  p.ellipse(8, 17, 4.2, 5.2, (x, y, u, v) => rd(CANVAS, 0.5 - u * 0.2 - v * 0.2 + (noise(x, y, 3) - 0.5) * 0.2, x, y))
  p.line(5, 16, 11, 16, ROPE[1]!)
  p.line(5, 19, 11, 19, ROPE[1]!)
  // head sack with painted target face
  p.ellipse(8, 6, 4, 4.2, (x, y, u, v) => rd(CANVAS, 0.62 - u * 0.25 - v * 0.2, x, y))
  p.ellipse(8.5, 6.5, 2.6, 2.6, (x, y) => rd(RED, 0.5, x, y))
  p.ellipse(8.5, 6.5, 1.5, 1.5, (x, y) => rd(CANVAS, 0.9, x, y))
  p.set(8, 6, RED[2]!)
  p.set(9, 7, RED[2]!)
  // knot and straws poking out of the head
  p.rect(7, 10, 3, 1, ROPE[1]!)
  for (const [x, y] of [[6, 1], [8, 0], [10, 2], [5, 3], [11, 4], [7, 2]] as const) p.set(x, y, STRAW[2 + (x % 2)]!)
  p.set(4, 14, STRAW[3]!)
  p.set(12, 15, STRAW[2]!)
  p.set(11, 21, STRAW[3]!)
  p.outline(0.5)
  return p
}

export const trainingDummySprite: PixelSprite = spriteFrom([dummy()], 1000)

/* ------------------------------ archery target ------------------------------ */

function archeryTarget(): Paint {
  const p = new Paint(18, 24)
  // easel legs
  beam(p, 5, 23, 8, 12, 2.4, WOOD, 0.45)
  beam(p, 13, 23, 10, 12, 2.4, WOOD, 0.4)
  beam(p, 9, 23, 9, 14, 2.2, WOOD, 0.35)
  p.rect(6, 19, 7, 1, (x, y) => rd(WOOD, 0.5, x, y))
  // straw disc with rings
  const cx = 9
  const cy = 9
  p.ellipse(cx, cy, 8.5, 8.5, (x, y, u, v) => {
    const d = Math.hypot(u, v) * 8.5
    const l = 0.6 - u * 0.15 - v * 0.15
    if (d > 7.4) return rd(STRAW, 0.45 + (noise(x, y, 1) - 0.5) * 0.4 - u * 0.2, x, y)
    if (d > 5.8) return rd(CANVAS, l + 0.1, x, y)
    if (d > 4.2) return rd(RED, l, x, y)
    if (d > 2.6) return rd(CANVAS, l + 0.1, x, y)
    if (d > 1.3) return rd(RED, l, x, y)
    return rd(GOLD, l + 0.2, x, y)
  })
  // arrows: shaft, fletching
  p.line(10, 8, 15, 3, (x, y) => rd(WOOD, 0.85, x, y))
  p.set(15, 2, RED[3]!)
  p.set(16, 3, RED[3]!)
  p.set(15, 3, CANVAS[3]!)
  p.line(7, 6, 3, 1, (x, y) => rd(WOOD, 0.75, x, y))
  p.set(2, 1, CANVAS[4]!)
  p.set(3, 0, CANVAS[3]!)
  p.set(2, 0, RED[3]!)
  p.outline(0.5)
  return p
}

export const archeryTargetSprite: PixelSprite = spriteFrom([archeryTarget()], 1000)

/* ------------------------------ barrel stack ------------------------------ */

function barrelStack(): Paint {
  const p = new Paint(20, 22)
  for (const [cx, top, tap] of [[5, 10, false], [15, 10, true], [10, 1, false]] as const) {
    const b = new Paint(20, 22)
    barrel(b, cx, top, 11, 5.4, tap)
    b.outline(0.45)
    p.blit(b, 0, 0)
  }
  for (let x = 2; x < 18; x += 2) p.set(x, 21, '#2b2a24')
  return p
}

export const barrelStackSprite: PixelSprite = spriteFrom([barrelStack()], 1000)

/* ------------------------------ ammo pile ------------------------------ */

function ammoPile(): Paint {
  const p = new Paint(18, 12)
  const counts = [4, 3, 2]
  counts.forEach((n, ri) => {
    const y = 9.3 - ri * 3.4
    const x0 = 2.6 + ri * 2.1
    for (let i = 0; i < n; i++) {
      const iron = (ri === 0 && i === 3) || (ri === 1 && i === 0)
      sphere(p, x0 + i * 4.2, y, 2.6, iron ? IRON : STONE, ri * 5 + i)
    }
  })
  p.outline(0.45)
  return p
}

export const ammoPileSprite: PixelSprite = spriteFrom([ammoPile()], 1000)

/* ------------------------------ forge ------------------------------ */

function forgeFrame(f: number): Paint {
  const p = new Paint(36, 34)
  // chimney and hood
  p.rect(14, 0, 8, 12, (x, y, u, v) => {
    const brick = (y % 3 === 0) || ((x + (y >> 1) * 2) % 4 === 0)
    return rd(STONE, 0.56 - u * 0.22 + (brick ? -0.14 : 0.04) + (noise(x, y, 2) - 0.5) * 0.1, x, y)
  })
  p.rect(13, 0, 10, 2, (x, y) => rd(STONE, 0.78 - (x - 13) * 0.04, x, y))
  p.poly([[12, 10], [24, 10], [28, 17], [8, 17]], (x, y, u, v) => rd(STONE, 0.62 - u * 0.2 - v * 0.1, x, y))
  // main stone body
  p.rect(2, 17, 28, 16, (x, y, u, v) => {
    const row = Math.floor((y - 17) / 4)
    const brick = ((y - 17) % 4 === 0) || ((x + row * 3) % 6 === 0)
    return rd(STONE, 0.58 - u * 0.25 - v * 0.08 + (brick ? -0.15 : 0.03) + (noise(x, y, 9) - 0.5) * 0.14, x, y)
  })
  p.rect(1, 16, 30, 2, (x, y) => rd(STONE, 0.82 - (x - 1) * 0.012, x, y))
  // hearth opening with glowing coals
  p.rect(9, 21, 14, 8, (x, y, u, v) => rd(['#120a08', '#2a120c', '#531c10', '#9c2a12'], 0.2 + v * 0.5 + u * 0.05, x, y))
  p.rect(8, 20, 16, 1, (x, y) => rd(STONE, 0.3, x, y))
  p.rect(8, 29, 16, 1, (x, y) => rd(STONE, 0.7, x, y))
  p.rect(10, 26, 12, 3, (x, y, u, v) => rd(['#8a1a0e', '#d4421b', '#f2762a', '#ffb347'], 0.35 + (noise(x, y, f * 7 + 1) - 0.4) * 0.8 + (1 - v) * 0.1, x, y))
  const flick = [[0, 0], [1, -1], [-1, 1]][f]!
  for (const [fx, fh, fw] of [[13, 5 + (f === 1 ? 1 : 0), 3], [16, 6 + (f === 2 ? 1 : 0) - (f === 1 ? 1 : 0), 4], [19, 4 + (f === 0 ? 1 : 0), 3]] as const) {
    for (let yy = 0; yy < fh; yy++) {
      const t = yy / fh
      const half = Math.max(0, (fw / 2) * (1 - t * 0.9))
      for (let xx = -Math.floor(half); xx <= Math.floor(half); xx++) {
        const e = Math.abs(xx) / Math.max(0.5, half)
        p.set(fx + xx + (t > 0.5 ? flick[0]! : 0), 26 - yy, rd(FIRE, (1 - e) * 0.65 + (1 - t) * 0.4, fx + xx, yy))
      }
    }
  }
  // sparks
  const sparks: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[12, 17], [20, 15]],
    [[14, 15], [22, 17], [18, 12]],
    [[11, 16], [18, 14], [24, 15]]
  ]
  for (const [sx, sy] of sparks[f]!) p.set(sx, sy, FIRE[4]!)
  // glow around the opening
  p.set(8, 25, FIRE[1]!)
  p.set(23, 25, FIRE[1]!)
  // bellows on the left (leather concertina) and nozzle
  p.poly([[0, 19], [7, 22], [7, 29], [0, 31]], (x, y, u, v) => rd(LEATHER, 0.6 - v * 0.15 + (((x + y) >> 1) % 2) * -0.15, x, y))
  p.rect(0, 18, 2, 1, WOOD[4]!)
  p.rect(0, 31, 2, 1, WOOD[2]!)
  p.line(1, 17, 1, 19, (x, y) => rd(WOOD, 0.8, x, y))
  p.rect(7, 24, 2, 2, IRON[3]!)
  // tongs hanging on the right
  p.line(29, 18, 29, 25, IRON[4]!)
  p.line(30, 18, 31, 25, IRON[2]!)
  p.set(29, 17, IRON[5]!)
  // anvil in front on a stump
  p.rect(25, 29, 6, 4, (x, y, u) => rd(WOOD, 0.55 - u * 0.2, x, y))
  p.poly([[22, 24], [32, 24], [31, 26], [29, 27], [28, 29], [26, 29], [26, 27], [24, 26]], (x, y, u, v) => rd(IRON, 0.8 - u * 0.25 - v * 0.2, x, y))
  p.rect(22, 24, 11, 1, (x, y) => rd(IRON, 0.98, x, y))
  p.poly([[32, 24], [35, 25], [32, 26]], (x, y) => rd(IRON, 0.5, x, y))
  p.outline(0.5)
  for (let x = 3; x < 30; x += 2) p.set(x, 33, '#2b2a24')
  return p
}

export const forgeSprite: PixelSprite = spriteFrom([forgeFrame(0), forgeFrame(1), forgeFrame(2)], 150)

/* ------------------------------ war banner ------------------------------ */

function warBannerFrame(phase: number): Paint {
  const p = new Paint(12, 40)
  // pole
  for (let y = 3; y < 39; y++) p.set(2, y, rd(WOOD, y % 5 === 0 ? 0.35 : 0.62, 2, y))
  for (let y = 3; y < 39; y++) p.set(3, y, rd(WOOD, 0.4, 3, y))
  // foot
  box(p, 0, 37, 6, 3, STONE, 0.55)
  // finial
  p.ellipse(2.5, 2, 1.8, 1.8, (x, y, u, v) => rd(GOLD, 0.7 - u * 0.2 - v * 0.2, x, y))
  p.set(2, 0, GOLD[4]!)
  // cross bar
  p.rect(2, 4, 10, 1, (x, y) => rd(WOOD, 0.75 - (x - 2) * 0.03, x, y))
  p.set(11, 4, GOLD[3]!)
  // banner cloth with a swallowtail end and waving sway
  const top = 5
  const bot = 32
  for (let y = top; y < bot; y++) {
    const t = (y - top) / (bot - top)
    const sway = Math.round(Math.sin(t * 5 + phase * Math.PI * 2 / 3) * 1.1 * t)
    const tail = y > bot - 6 ? (bot - y) : 99
    const x0 = 4 + sway
    for (let x = x0; x < x0 + 7; x++) {
      const u = (x - x0) / 6
      if (tail < 99) {
        const cut = Math.abs(u - 0.5) * 2
        if (cut < (6 - tail) / 6 * 0.0 + (tail < 3 ? 0.5 - tail * 0.15 : 0)) continue
        if (u > 0.4 && u < 0.6 && tail < 3) continue
      }
      let l = 0.62 - u * 0.25 + (noise(x, y, 3) - 0.5) * 0.06
      if (Math.floor(y / 4 + phase) % 2 === 0) l += 0.05
      if (x === x0 || x === x0 + 6) p.set(x, y, GOLD[2]!)
      else p.set(x, y, rd(BLUE, l, x, y))
    }
    if (y === top) for (let x = 4 + sway; x < 11 + sway; x++) p.set(x, y, GOLD[3]!)
  }
  // gold lion crest: mane ring, face, ears, eyes
  const ox = 7 + Math.round(Math.sin(0.35 * 5 + phase * Math.PI * 2 / 3) * 0.4)
  const oy = 14
  p.ellipse(ox, oy, 3.2, 3.4, (x, y, u, v) => rd(GOLD, 0.6 - u * 0.2 - v * 0.2 + (noise(x, y, 2) - 0.5) * 0.3, x, y))
  p.ellipse(ox, oy + 0.4, 1.9, 2, (x, y) => rd(GOLD, 0.9 - (x - ox) * 0.1, x, y))
  p.set(ox - 1, oy - 0.5, BLUE[0]!)
  p.set(ox + 1, oy - 0.5, BLUE[0]!)
  p.set(ox, oy + 1, GOLD[0]!)
  p.set(ox - 1, oy + 2, GOLD[1]!)
  p.set(ox + 1, oy + 2, GOLD[1]!)
  p.outline(0.5)
  return p
}

export const warBannerSprite: PixelSprite = spriteFrom([warBannerFrame(0), warBannerFrame(1), warBannerFrame(2)], 300)

/* ------------------------------ spear rack ------------------------------ */

function spearRack(): Paint {
  const p = new Paint(22, 24)
  // spears behind the rack, leaning slightly
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 3.6
    const tx = x + (i % 2 === 0 ? 1 : 0)
    p.line(tx, 6, x, 22, (px, py) => rd(WOOD, 0.66 - (i % 2) * 0.1 + (noise(px, py, i) - 0.5) * 0.1, px, py), 1.4)
    p.poly([[tx, 0], [tx + 2, 6], [tx - 1, 6]], (px, py, u, v) => rd(IRON, 0.98 - u * 0.4 - v * 0.1, px, py))
    p.rect(tx - 1, 6, 3, 1, (px, py) => rd(RED, 0.5, px, py))
  }
  // posts and rails
  box(p, 0, 9, 2, 14, WOOD, 0.58)
  box(p, 14, 9, 2, 14, WOOD, 0.5)
  box(p, 0, 12, 17, 2, WOOD, 0.68)
  box(p, 0, 18, 17, 2, WOOD, 0.58)
  box(p, 0, 22, 4, 2, WOOD, 0.45)
  box(p, 12, 22, 4, 2, WOOD, 0.4)
  // heater shield leaning on the right
  p.poly([[14, 10], [22, 10], [22, 17], [18, 23], [14, 17]], (x, y, u, v) => {
    if (u > 0.4 && u < 0.62) return rd(GOLD, 0.7 - v * 0.2, x, y)
    return rd(BLUE, 0.62 - u * 0.25 - v * 0.15, x, y)
  })
  p.rect(14, 10, 8, 1, (x, y) => rd(IRON, 0.75, x, y))
  p.set(18, 14, IRON[5]!)
  p.outline(0.5)
  return p
}

export const spearRackSprite: PixelSprite = spriteFrom([spearRack()], 1000)

/* ------------------------------ supply cart ------------------------------ */

function supplyCart(): Paint {
  const p = new Paint(36, 24)
  // shafts down to the ground on the left
  beam(p, 1, 22, 12, 14, 2.4, WOOD, 0.64)
  beam(p, 4, 22, 12, 16, 2, WOOD, 0.46)
  // load behind: barrel, crate, sacks
  barrel(p, 29, 1, 9, 4.6)
  box(p, 10, 2, 9, 9, WOOD, 0.74)
  p.line(10, 2, 18, 10, (x, y) => rd(WOOD, 0.4, x, y))
  p.line(18, 2, 10, 10, (x, y) => rd(WOOD, 0.4, x, y))
  box(p, 10, 2, 9, 1, WOOD, 0.98)
  sack(p, 22, 7.5, 3.6, 3.6, 3)
  sack(p, 15, 11.5, 3.6, 2.8, 6)
  sack(p, 34, 9, 2.8, 3.2, 7)
  // cart bed: front face with planks
  p.rect(8, 11, 28, 1, (x, y) => rd(WOOD, 0.9, x, y))
  p.rect(8, 12, 28, 6, (x, y, u, v) => rd(WOOD, 0.6 - u * 0.12 - v * 0.15 + ((x + 1) % 5 === 0 ? -0.18 : 0), x, y))
  band(p, 8, 12, 1, 6)
  band(p, 35, 12, 1, 6)
  band(p, 8, 14, 28, 1)
  p.rect(9, 10, 1, 2, WOOD[4]!)
  p.rect(34, 10, 2, 2, WOOD[2]!)
  // wheel under the bed
  p.rect(18, 18, 6, 2, (x, y) => rd(IRON, 0.4, x, y))
  wheel(p, 21, 18, 6, 0.4)
  p.outline(0.5)
  p.set(1, 23, '#2b2a24')
  p.set(4, 23, '#2b2a24')
  return p
}

export const supplyCartSprite: PixelSprite = spriteFrom([supplyCart()], 1000)

export const armySprites = {
  catapult: catapultSprite,
  ballista: ballistaSprite,
  trebuchet: trebuchetSprite,
  armyTent: armyTentSprite,
  commandTent: commandTentSprite,
  trainingDummy: trainingDummySprite,
  archeryTarget: archeryTargetSprite,
  barrelStack: barrelStackSprite,
  ammoPile: ammoPileSprite,
  forge: forgeSprite,
  warBanner: warBannerSprite,
  spearRack: spearRackSprite,
  supplyCart: supplyCartSprite
}
