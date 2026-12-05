/**
 * Nightfall Reach: an original gothic region. Duskmourne castle, the clock
 * tower, graveyard furniture, and its night-folk. Painted in code with
 * pixel-paint, lit by a cold moon from the top left with warm window glow.
 * Art is painted at 16 px per tile and exported at 2x.
 */
import { Paint, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import { paintPerson, type PersonSpec } from '~/utils/pixel-sprite-people'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]

/* ------------------------------ palettes ------------------------------ */

const STONE: Ramp = ['#0e0d14', '#191722', '#25222f', '#342f40', '#463f55', '#5c5470', '#7a7494']
const MOONLIT: Ramp = ['#3a3550', '#5c5878', '#8088a8', '#a8b8d6', '#d0def2']
const SLATE: Ramp = ['#100e18', '#1a1726', '#262238', '#36304e', '#4a4268', '#625a86']
const CRIM: Ramp = ['#26050e', '#450a18', '#6e1020', '#9c1828', '#cc2a38', '#f0505c']
const GLOW: Ramp = ['#4a1210', '#8c2a16', '#cc5a1c', '#f09a34', '#ffd070', '#fff0b8']
const IRON: Ramp = ['#08080c', '#131219', '#201e29', '#353240', '#504c60', '#78748c']
const WOOD: Ramp = ['#170f0e', '#2a1a16', '#412820', '#5c3a2a', '#7a503a']
const MOSS: Ramp = ['#1c2c22', '#2a4430', '#3c6040', '#548054']
const BONE: Ramp = ['#4c4a58', '#7c7a88', '#aaa8b4', '#d0d0d8', '#ecece8']

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/* ------------------------------ helpers ------------------------------ */

/** Dressed stone: bricks, lit from the left, with a slow noise stain. */
function brick(p: Paint, x: number, y: number, w: number, h: number, ramp: Ramp, seed: number, base = 0.62, course = 4): void {
  p.rect(x, y, w, h, (px, py, u, v) => {
    const row = Math.floor((py - y) / course)
    const off = (row % 2) * 3
    let l = base - u * 0.32 - v * 0.1 + (smooth(px / 5, py / 4, seed) - 0.5) * 0.22
    if ((py - y) % course === course - 1) l -= 0.2
    else if ((px - x + off) % 6 === 5) l -= 0.15
    if ((py - y) % course === 0 && u < 0.5) l += 0.05
    return rampDither(ramp, clamp01(l), px, py)
  })
}

/** A pointed (gothic) arch silhouette as polygon points. */
function archPts(cx: number, top: number, w: number, h: number): Array<[number, number]> {
  const hw = w / 2
  const sh = Math.min(h, hw * 1.5)
  const pts: Array<[number, number]> = [[cx - hw, top + h], [cx - hw, top + sh]]
  for (let i = 1; i < 5; i++) {
    const t = i / 5
    pts.push([cx - hw + hw * t, top + sh * (1 - Math.sin(t * Math.PI * 0.5)) * 0.95 + sh * 0.05 * (1 - t) - (t > 0.5 ? 0 : 0)])
  }
  pts.push([cx, top])
  for (let i = 4; i >= 1; i--) {
    const t = i / 5
    pts.push([cx + hw - hw * t, top + sh * (1 - Math.sin(t * Math.PI * 0.5)) * 0.95 + sh * 0.05 * (1 - t)])
  }
  pts.push([cx + hw, top + sh], [cx + hw, top + h])
  return pts
}

/** A lit window with a stone surround; `lvl` 0..1 brightness for flicker. */
function lancet(p: Paint, cx: number, top: number, w: number, h: number, lvl: number, ramp: Ramp = GLOW): void {
  p.poly(archPts(cx, top - 1, w + 2, h + 1), (x, y, u) => rampDither(STONE, clamp01(0.5 - u * 0.2), x, y))
  p.poly(archPts(cx, top, w, h), (x, y, u, v) => rampDither(ramp, clamp01(lvl * (0.95 - v * 0.55) - u * 0.08), x, y))
  if (w >= 4) p.rect(Math.round(cx) - (w % 2 === 0 ? 0 : 0), top + Math.max(2, w * 0.7), 1, h - Math.max(2, w * 0.7), ramp[0]!)
}

/** A slate spire, slightly concave, with courses and a lit left face. */
function spire(p: Paint, cx: number, baseY: number, halfW: number, topY: number, seed: number): void {
  const pts: Array<[number, number]> = [[cx - halfW, baseY]]
  const rows = 6
  for (let i = 1; i < rows; i++) {
    const t = i / rows
    pts.push([cx - halfW * (1 - t) ** 1.25, baseY + (topY - baseY) * t])
  }
  pts.push([cx, topY])
  for (let i = rows - 1; i >= 1; i--) {
    const t = i / rows
    pts.push([cx + halfW * (1 - t) ** 1.25, baseY + (topY - baseY) * t])
  }
  pts.push([cx + halfW, baseY])
  p.poly(pts, (x, y, u, v) => {
    const side = (x + 0.5 - cx) / halfW
    let l = 0.55 - side * 0.5 - v * 0.0 + (smooth(x / 4, y / 3, seed) - 0.5) * 0.12
    if ((y - Math.floor(topY)) % 3 === 0) l -= 0.18
    if (Math.abs(side) < 0.12) l += 0.1
    return rampDither(SLATE, clamp01(l), x, y)
  })
  // finial
  p.line(cx, topY - 1, cx, topY - 4, IRON[3]!, 1)
  p.set(cx, topY - 5, MOONLIT[2]!)
}

/** A bat: wings up (0) or down (1). */
function bat(p: Paint, x: number, y: number, wing: number): void {
  const c = '#3a3052'
  const d = '#1c1628'
  p.set(x, y, d)
  if (wing === 0) {
    p.set(x - 1, y - 1, c); p.set(x - 2, y - 1, c); p.set(x - 3, y - 2, d)
    p.set(x + 1, y - 1, c); p.set(x + 2, y - 1, c); p.set(x + 3, y - 2, d)
  } else {
    p.set(x - 1, y, c); p.set(x - 2, y + 1, c); p.set(x - 3, y + 1, d)
    p.set(x + 1, y, c); p.set(x + 2, y + 1, c); p.set(x + 3, y + 1, d)
  }
}

/** A hanging banner: `sway` shifts the hem. */
function banner(p: Paint, x: number, y: number, w: number, h: number, sway: number): void {
  for (let r = 0; r < h; r++) {
    const t = r / h
    const off = Math.round(sway * t * t * 2)
    const tw = r > h - 4 ? Math.max(1, w - (r - (h - 4)) * 1) : w
    for (let i = 0; i < tw; i++) {
      const u = i / Math.max(1, w - 1)
      let c = rampDither(CRIM, clamp01(0.72 - u * 0.5 - t * 0.1), x + i, y + r)
      if (r === 1 || (r > 2 && r < h - 4 && (i === 0 || i === w - 1))) c = '#a8782c'
      p.set(x + i + off - Math.floor((w - tw) / 2) * 0 + Math.floor((w - tw) / 2), y + r, c)
    }
  }
  p.set(x + Math.floor(w / 2), y + 5, '#c8963a')
  p.set(x + Math.floor(w / 2), y + 6, '#c8963a')
}

/* ============================== castle ============================== */

interface Tower {
  x: number
  w: number
  top: number
  spireTop: number
  back?: boolean
  win?: number[]
}

function towerBody(p: Paint, t: Tower, bot: number, frame: number, seed: number): void {
  const base = t.back ? 0.38 : 0.62
  brick(p, t.x, t.top, t.w, bot - t.top, STONE, seed, base)
  // corbel band under the eaves
  p.rect(t.x - 1, t.top, t.w + 2, 2, (x, y, u) => rampDither(STONE, clamp01(0.7 - u * 0.4 - (t.back ? 0.25 : 0)), x, y))
  p.rect(t.x - 1, t.top + 2, t.w + 2, 1, STONE[1]!)
  spire(p, t.x + t.w / 2, t.top, t.w / 2 + 1.5, t.spireTop, seed + 2)
  // lancet windows, a column of them
  const cx = t.x + t.w / 2
  let wy = t.top + 8
  let i = 0
  while (wy + 9 < bot - 14 && t.win !== undefined) {
    const lvl = t.back ? 0.55 : 0.85 + 0.15 * Math.sin((frame + i + seed) * 2.1)
    lancet(p, cx, wy, 4, 9, lvl * (noise(i, frame, seed) > 0.78 ? 0.55 : 1))
    wy += 16
    i++
  }
}

function castleFrame(frame: number): Paint {
  const p = new Paint(176, 176)

  // back towers (far, darker)
  const back: Tower[] = [
    { x: 52, w: 10, top: 62, spireTop: 30, back: true, win: [] },
    { x: 114, w: 10, top: 56, spireTop: 20, back: true, win: [] },
    { x: 8, w: 12, top: 108, spireTop: 84, back: true, win: [] },
    { x: 156, w: 12, top: 100, spireTop: 74, back: true, win: [] },
  ]
  back.forEach((t, i) => towerBody(p, t, 150, frame, 3 + i))

  // central spire over the hall gable
  brick(p, 78, 40, 20, 50, STONE, 11, 0.58)
  spire(p, 88, 40, 13, 2, 14)
  p.rect(77, 40, 22, 2, (x, y, u) => rampDither(STONE, clamp01(0.7 - u * 0.4), x, y))
  lancet(p, 88, 46, 6, 14, 0.9 + frame * 0.02)
  lancet(p, 88, 66, 4, 10, 0.8)

  // crag under the castle
  for (let y = 138; y < 176; y++) {
    for (let x = 0; x < 176; x++) {
      const edge = 138 + (smooth(x / 9, 1, 5) - 0.5) * 12 + Math.abs(x - 88) * 0.03 + (y > 160 ? 0 : 0)
      const inset = (y - 138) * 0.9 + (smooth(y / 4, 3, 7) - 0.5) * 10
      if (y < edge || x < inset - 2 || x > 176 - inset + 2) continue
      let l = 0.5 - (y - 138) * 0.008 - (x / 176) * 0.25 + (smooth(x / 5, y / 3, 9) - 0.5) * 0.4
      if (smooth(x / 7, y / 1.7, 4) > 0.72) l -= 0.2
      p.set(x, y, rampDither(STONE, clamp01(l), x, y))
    }
  }

  // great hall body
  brick(p, 54, 86, 68, 62, STONE, 21, 0.62)
  // battlement
  for (let x = 54; x < 122; x += 6) {
    brick(p, x, 80, 4, 6, STONE, 22 + x, 0.7, 3)
  }
  p.rect(53, 86, 70, 2, (x, y, u) => rampDither(STONE, clamp01(0.74 - u * 0.4), x, y))
  p.rect(53, 88, 70, 1, STONE[1]!)

  // rose window
  const rx = 88
  const ry = 106
  p.ellipse(rx, ry, 13, 13, (x, y, u, v) => rampDither(STONE, clamp01(0.62 - u * 0.25 - v * 0.2), x, y))
  const pulse = 0.88 + 0.12 * Math.sin(frame * 1.6)
  p.ellipse(rx, ry, 10.5, 10.5, (x, y, u, v) => {
    const r = Math.sqrt(u * u + v * v)
    const a = Math.atan2(v, u)
    const spoke = Math.abs(Math.sin(a * 4)) < 0.16 || r < 0.22 || (r > 0.55 && r < 0.62)
    if (spoke) return STONE[2]!
    return rampDither(CRIM, clamp01(pulse * (0.95 - r * 0.45) - u * 0.1 + (r > 0.62 ? 0.08 : 0)), x, y)
  })
  p.set(rx - 1, ry - 1, '#ffd0a0')
  p.set(rx, ry - 1, '#ffb080')
  p.set(rx - 1, ry, '#ff9070')

  // hall lancets, either side
  for (const wx of [62, 72, 104, 114]) lancet(p, wx, 92, 5, 15, 0.8 + 0.2 * Math.sin(frame * 2 + wx), GLOW)
  for (const wx of [62, 72, 104, 114]) lancet(p, wx, 118, 5, 14, noise(wx, frame, 8) > 0.7 ? 0.5 : 0.85, GLOW)

  // side towers (front)
  const front: Tower[] = [
    { x: 28, w: 16, top: 78, spireTop: 30, win: [1] },
    { x: 132, w: 16, top: 70, spireTop: 14, win: [1] },
    { x: 14, w: 11, top: 112, spireTop: 90, win: [] },
    { x: 151, w: 11, top: 106, spireTop: 84, win: [] },
  ]
  front.forEach((t, i) => towerBody(p, t, 148, frame, 31 + i))
  lancet(p, 22, 128, 3, 8, 0.8)
  lancet(p, 156, 124, 3, 8, noise(1, frame, 2) > 0.5 ? 0.9 : 0.6)

  // flying buttresses from outer towers into the hall
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 44 : 132
    const dir = side === 0 ? 1 : -1
    const xi = side === 0 ? 54 : 122
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      const x = x0 + dir * t * (Math.abs(xi - x0) + 0)
      const y = 100 - Math.sin(t * Math.PI * 0.5) * 8 + (1 - t) * 6 + (1 - t) ** 2 * 2
      p.ellipse(x, y + 4, 2.3, 2.3, (px, py, u, v) => rampDither(STONE, clamp01(0.7 - u * 0.3 - v * 0.2 - side * 0.12), px, py))
    }
    // pier
    p.rect(side === 0 ? 46 : 128, 108, 4, 40, (x, y, u, v) => rampDither(STONE, clamp01(0.66 - u * 0.35 - v * 0.05), x, y))
    p.poly([[side === 0 ? 45 : 127, 108], [side === 0 ? 51 : 133, 108], [side === 0 ? 48 : 130, 102]], STONE[4]!)
  }

  // gate and stair
  p.poly(archPts(88, 126, 22, 26), (x, y, u) => rampDither(STONE, clamp01(0.55 - u * 0.2), x, y))
  p.poly(archPts(88, 128, 17, 24), (x, y, u, v) => rampDither(GLOW, clamp01(0.55 + (1 - v) * 0.25 - Math.abs(u - 0.5) * 0.35 + frame * 0.01), x, y))
  p.rect(82, 138, 12, 12, (x, y, u, v) => (v < 0.9 ? rampDither(['#1a0c10', '#331216', '#4a1a14'], 0.4 + u * 0.1, x, y) : null))
  p.rect(87, 130, 2, 20, IRON[1]!)
  p.rect(82, 142, 12, 1, IRON[2]!)
  for (let s = 0; s < 8; s++) {
    const w = 18 + s * 4
    p.rect(88 - w / 2, 150 + s * 3, w, 3, (x, y, u) => rampDither(STONE, clamp01(0.72 - u * 0.4 - s * 0.03), x, y))
    p.rect(88 - w / 2, 150 + s * 3, w, 1, STONE[5]!)
  }
  // braziers flanking the gate
  for (const bx of [72, 103]) {
    p.rect(bx, 142, 2, 8, IRON[2]!)
    p.rect(bx - 1, 140, 4, 2, IRON[3]!)
    const f = (frame + bx) % 2
    p.poly([[bx - 1, 140], [bx + 3, 140], [bx + 1, 135 - f]], GLOW[3]!)
    p.poly([[bx, 140], [bx + 2, 140], [bx + 1, 137 - f]], GLOW[5]!)
  }

  // banners
  banner(p, 33, 82, 6, 16, Math.sin(frame * 1.57) * 1.5)
  banner(p, 137, 74, 6, 16, Math.sin(frame * 1.57 + 2) * 1.5)
  banner(p, 66, 130 - 8, 5, 12, Math.sin(frame * 1.57 + 1) * 1.2)
  // pennant on the highest spire
  const fy = 2 + (frame % 2)
  p.poly([[88, 0 + fy - 1], [95 + (frame % 2), 2 + fy - 1], [88, 4 + fy - 1]], CRIM[4]!)

  // bats circling
  const bp = [[40, 40, 1], [135, 38, 0], [108, 20, 1], [66, 20, 0]] as const
  bp.forEach(([bx, by, w], i) => bat(p, bx + Math.round(Math.cos(frame * 1.57 + i * 2) * 5), by + Math.round(Math.sin(frame * 1.57 + i * 2) * 3), (w + frame) % 2))

  p.outline(0.5)
  return p
}

export const duskmourneCastle: PixelSprite = spriteFrom([0, 1, 2, 3].map(castleFrame), 280)

/* ============================== clock tower ============================== */

function clockFrame(frame: number): Paint {
  const p = new Paint(48, 112)
  // shaft
  brick(p, 12, 48, 24, 64, STONE, 41, 0.6)
  // corner buttresses
  for (const bx of [8, 34]) {
    brick(p, bx, 52, 6, 60, STONE, 43 + bx, 0.66)
    p.poly([[bx, 52], [bx + 6, 52], [bx + 3, 46]], STONE[5]!)
  }
  // belfry with arcades
  brick(p, 12, 26, 24, 22, STONE, 45, 0.62)
  p.rect(10, 46, 28, 3, (x, y, u) => rampDither(STONE, clamp01(0.72 - u * 0.4), x, y))
  for (const bx of [18, 30]) {
    p.poly(archPts(bx, 29, 7, 16), STONE[0]!)
    p.rect(bx - 2, 36, 5, 8, (x, y) => ((y + (x % 2)) % 2 === 0 ? STONE[2]! : STONE[0]!))
  }
  // bell
  p.ellipse(24, 40, 2.5, 3, IRON[4]!)
  // roof
  p.rect(10, 24, 28, 3, (x, y, u) => rampDither(STONE, clamp01(0.74 - u * 0.4), x, y))
  spire(p, 24, 24, 15, 2, 47)
  for (const gx of [12, 36]) p.poly([[gx - 2, 24], [gx + 2, 24], [gx, 16]], (x, y, u) => rampDither(SLATE, 0.5 - u * 0.2, x, y))
  // clock
  p.ellipse(24, 64, 12, 12, (x, y, u, v) => rampDither(STONE, clamp01(0.65 - u * 0.3 - v * 0.2), x, y))
  p.ellipse(24, 64, 10, 10, (x, y, u, v) => rampDither(['#6a8a5c', '#a8c490', '#dce8b8', '#f4f6d8'], clamp01(0.75 - Math.sqrt(u * u + v * v) * 0.35 - u * 0.1), x, y))
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    p.set(24 + Math.cos(a) * 8, 64 + Math.sin(a) * 8, IRON[2]!)
  }
  const ha = (frame === 0 ? 0.55 : 0.62) * Math.PI * 2 - Math.PI / 2
  const ma = (frame === 0 ? 0.95 : 0.0) * Math.PI * 2 - Math.PI / 2
  p.line(24, 64, 24 + Math.cos(ha) * 5, 64 + Math.sin(ha) * 5, IRON[1]!, 1)
  p.line(24, 64, 24 + Math.cos(ma) * 8, 64 + Math.sin(ma) * 8, IRON[0]!, 1)
  // slit with pendulum
  p.poly(archPts(24, 82, 6, 18), STONE[0]!)
  const sw = frame === 0 ? -1 : 1
  p.line(24, 84, 24 + sw, 94, IRON[4]!, 1)
  p.ellipse(24 + sw + 0.5, 95, 1.6, 1.6, '#b08a3c')
  // windows and door
  lancet(p, 16, 96, 3, 6, 0.8)
  lancet(p, 32, 96, 3, 6, 0.8)
  p.poly(archPts(24, 100, 8, 12), (x, y, u) => rampDither(WOOD, clamp01(0.4 - u * 0.2), x, y))
  p.rect(24, 103, 1, 9, IRON[1]!)
  p.outline(0.5)
  return p
}
export const clockTower: PixelSprite = spriteFrom([0, 1].map(clockFrame), 700)

/* ============================== gate ============================== */

function skull(p: Paint, cx: number, cy: number): void {
  p.ellipse(cx, cy, 3.4, 3.2, (x, y, u, v) => rampDither(BONE, clamp01(0.75 - u * 0.3 - v * 0.2), x, y))
  p.rect(cx - 1.5, cy + 2, 3, 2, BONE[2]!)
  p.setFine(cx * 2 - 4, cy * 2 + 1, STONE[0]!)
  p.setFine(cx * 2 - 3, cy * 2 + 1, STONE[0]!)
  p.setFine(cx * 2 + 2, cy * 2 + 1, STONE[0]!)
  p.setFine(cx * 2 + 3, cy * 2 + 1, STONE[0]!)
  p.set(cx, cy + 1, STONE[1]!)
}

function gateFrame(): Paint {
  const p = new Paint(64, 56)
  // iron gate
  p.rect(12, 10, 40, 46, (x, y) => (y > 50 ? STONE[1]! : null))
  for (let x = 14; x < 52; x += 3) {
    if (x > 30 && x < 34) continue
    p.rect(x, 14, 1, 40, (px, py) => (px % 2 ? IRON[3]! : IRON[2]!))
    p.poly([[x - 1, 15], [x + 2, 15], [x + 0.5, 11]], IRON[4]!)
  }
  p.rect(13, 22, 38, 2, IRON[3]!)
  p.rect(13, 44, 38, 2, IRON[3]!)
  p.rect(31, 12, 2, 42, IRON[1]!)
  for (const cx of [22, 42]) {
    p.ellipse(cx, 33, 5, 5, null)
    p.ellipse(cx, 33, 5, 5, (x, y, u, v) => {
      const r = Math.sqrt(u * u + v * v)
      return r > 0.65 ? IRON[4]! : null
    })
    p.rect(cx - 1, 31, 2, 4, IRON[4]!)
  }
  // pillars
  for (const px of [0, 52]) {
    brick(p, px, 14, 12, 42, STONE, 51 + px, 0.64)
    p.rect(px - 1, 10, 14, 5, (x, y, u) => rampDither(STONE, clamp01(0.78 - u * 0.4), x, y))
    p.rect(px + 1, 6, 10, 4, (x, y, u) => rampDither(STONE, clamp01(0.72 - u * 0.4), x, y))
    skull(p, px + 6, 3)
  }
  p.outline(0.5)
  return p
}
export const gothicGate: PixelSprite = spriteFrom([gateFrame()], 1000)

/* ============================== crypt ============================== */

function cryptFrame(): Paint {
  const p = new Paint(48, 56)
  // steps
  for (let s = 0; s < 3; s++) p.rect(8 - s * 2, 52 + s, 32 + s * 4, 1, (x, y, u) => rampDither(STONE, clamp01(0.7 - u * 0.4), x, y))
  p.rect(4, 55, 40, 1, STONE[1]!)
  brick(p, 6, 24, 36, 28, STONE, 61, 0.6)
  // roof slab and pediment
  p.rect(2, 20, 44, 5, (x, y, u) => rampDither(STONE, clamp01(0.8 - u * 0.4), x, y))
  p.poly([[2, 20], [46, 20], [24, 4]], (x, y, u, v) => rampDither(STONE, clamp01(0.7 - u * 0.4 + v * 0.1), x, y))
  p.poly([[8, 19], [40, 19], [24, 7]], (x, y, u, v) => rampDither(STONE, clamp01(0.45 - u * 0.2 - v * 0.05), x, y))
  p.ellipse(24, 15, 3.5, 3.5, (x, y, u, v) => rampDither(STONE, clamp01(0.8 - u * 0.3 - v * 0.3), x, y))
  p.set(24, 15, STONE[1]!)
  p.rect(23, 12, 2, 6, STONE[1]!)
  p.rect(21, 14, 6, 1, STONE[1]!)
  // door
  p.poly(archPts(24, 30, 12, 22), IRON[0]!)
  p.poly(archPts(24, 32, 8, 20), (x, y, u) => rampDither(WOOD, clamp01(0.42 - u * 0.2), x, y))
  p.rect(23, 34, 2, 18, (x, y) => (y % 2 ? '#2a8a5a' : '#46d08a'))
  p.rect(23, 34, 1, 18, '#7cf0b0')
  p.rect(20, 40, 8, 1, IRON[3]!)
  p.rect(20, 46, 8, 1, IRON[3]!)
  // columns
  for (const cx of [10, 34]) {
    p.rect(cx, 25, 4, 27, (x, y, u) => rampDither(STONE, clamp01(0.86 - u * 0.6), x, y))
    p.rect(cx - 1, 24, 6, 2, STONE[5]!)
    p.rect(cx - 1, 50, 6, 2, STONE[4]!)
  }
  p.outline(0.5)
  return p
}
export const crypt: PixelSprite = spriteFrom([cryptFrame()], 1000)

/* ============================== gravestones ============================== */

function mossy(p: Paint, seed: number): void {
  const out: Array<[number, number, Hex]> = []
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (!p.solid(x, y)) continue
    if ((y > p.h - 6 || !p.solid(x, y - 1)) && smooth(x / 3, y / 2, seed) > 0.55) out.push([x, y, rampDither(MOSS, 0.3 + noise(x, y, seed) * 0.6, x, y)])
  }
  for (const [x, y, c] of out) p.set(x, y, c)
}

function graveA(): Paint {
  const p = new Paint(16, 20)
  p.ellipse(8, 20, 7, 2.2, (x, y, u) => rampDither(['#1c1a22', '#2a2630'], 0.5 + u * 0.2, x, y))
  p.rect(3, 6, 10, 13, (x, y, u, v) => rampDither(STONE, clamp01(0.82 - u * 0.5 - v * 0.1 + (smooth(x / 2, y / 2, 3) - 0.5) * 0.3), x, y))
  p.ellipse(8, 6.5, 5, 5, (x, y, u, v) => rampDither(STONE, clamp01(0.85 - u * 0.4 - v * 0.2), x, y))
  p.rect(6, 5, 4, 1, STONE[1]!)
  p.rect(7, 4, 2, 5, STONE[1]!)
  p.rect(5, 11, 6, 1, STONE[2]!)
  p.rect(5, 13, 5, 1, STONE[2]!)
  p.set(5, 8, STONE[6]!)
  mossy(p, 4)
  p.outline(0.5)
  return p
}
function graveB(): Paint {
  const p = new Paint(16, 24)
  p.ellipse(8, 24, 7, 2.2, (x, y, u) => rampDither(['#1c1a22', '#2a2630'], 0.5 + u * 0.2, x, y))
  p.rect(2, 19, 12, 5, (x, y, u) => rampDither(STONE, clamp01(0.7 - u * 0.4), x, y))
  p.rect(6, 4, 4, 17, (x, y, u) => rampDither(STONE, clamp01(0.85 - u * 0.55 + (smooth(x, y / 2, 8) - 0.5) * 0.3), x, y))
  p.rect(2, 8, 12, 4, (x, y, u, v) => rampDither(STONE, clamp01(0.88 - u * 0.5 - v * 0.2), x, y))
  p.rect(7, 2, 2, 3, STONE[5]!)
  p.set(6, 4, STONE[6]!)
  p.set(2, 8, STONE[6]!)
  p.set(3, 3, null)
  mossy(p, 6)
  p.outline(0.5)
  return p
}
export const gravestoneA: PixelSprite = spriteFrom([graveA()], 1000)
export const gravestoneB: PixelSprite = spriteFrom([graveB()], 1000)

/* ============================== coffin ============================== */

function coffinFrame(frame: number): Paint {
  const p = new Paint(20, 28)
  const gap = [0, 1, 2, 1][frame]!
  const body: Array<[number, number]> = [[6, 1], [14, 1], [18, 8], [15, 27], [5, 27], [2, 8]]
  p.poly(body, (x, y, u, v) => rampDither(WOOD, clamp01(0.75 - u * 0.45 - v * 0.15 + (smooth(x * 2, y / 6, 5) - 0.5) * 0.3), x, y))
  // lid bevel
  p.poly([[7, 4], [13, 4], [15.5, 9], [13, 25], [7, 25], [4.5, 9]], (x, y, u) => rampDither(WOOD, clamp01(0.62 - u * 0.3), x, y))
  // metal cross
  p.rect(9, 7, 2, 9, IRON[4]!)
  p.rect(7, 9, 6, 2, IRON[4]!)
  p.set(9, 9, IRON[5]!)
  if (gap > 0) {
    p.rect(11, 5, gap, 21, '#05030a')
    if (gap > 1) {
      p.setFine(22, 24, '#ff3040'); p.setFine(23, 24, '#ff3040')
      p.setFine(22, 25, '#c01828'); p.setFine(23, 25, '#c01828')
      p.setFine(26, 24, '#ff3040'); p.setFine(27, 24, '#ff3040')
      p.setFine(26, 25, '#c01828'); p.setFine(27, 25, '#c01828')
    }
  }
  p.set(7, 25, IRON[3]!)
  p.set(12, 25, IRON[3]!)
  p.outline(0.5)
  return p
}
export const coffin: PixelSprite = spriteFrom([0, 1, 2, 3].map(coffinFrame), 600)

/* ============================== lamp, candelabra ============================== */

function lampFrame(frame: number): Paint {
  const p = new Paint(12, 36)
  p.rect(3, 33, 6, 3, (x, y, u) => rampDither(IRON, 0.6 - u * 0.4, x, y))
  p.rect(4, 31, 4, 2, IRON[3]!)
  p.rect(5, 12, 2, 20, (x, y, u) => (u < 0.5 ? IRON[4]! : IRON[2]!))
  p.rect(4, 18, 4, 1, IRON[3]!)
  p.rect(3, 10, 6, 2, IRON[3]!)
  // lantern
  const l = frame % 2
  p.rect(3, 3, 6, 7, (x, y, u, v) => rampDither(frame ? ['#2f6a44', '#7cd09a', '#d8ffe0'] : ['#2f6a44', '#68c088', '#c0f0d0'], clamp01(0.85 - Math.abs(u - 0.5) * 0.8 - v * 0.2 - l * 0.05), x, y))
  p.rect(5, 4, 2, 5, l ? '#f0fff0' : '#d0f8d8')
  for (const lx of [2, 9]) p.rect(lx, 3, 1, 7, IRON[3]!)
  p.rect(2, 2, 8, 1, IRON[4]!)
  p.poly([[2, 2], [10, 2], [6, -0.5]], IRON[3]!)
  p.rect(5, 0, 2, 1, IRON[4]!)
  // scroll
  p.line(8, 14, 10, 12, IRON[3]!, 1)
  p.line(4, 14, 2, 12, IRON[3]!, 1)
  p.outline(0.55)
  return p
}
export const gothicLamp: PixelSprite = spriteFrom([0, 1].map(lampFrame), 260)

function candleFrame(frame: number): Paint {
  const p = new Paint(16, 32)
  p.poly([[3, 31], [13, 31], [10, 27], [6, 27]], (x, y, u) => rampDither(IRON, 0.6 - u * 0.4, x, y))
  p.rect(7, 12, 2, 16, (x, y, u) => (u < 0.5 ? IRON[4]! : IRON[2]!))
  p.rect(6, 20, 4, 1, IRON[3]!)
  // arms
  const tops: Array<[number, number]> = [[2, 9], [5, 6], [8, 5], [11, 6], [14, 9]]
  tops.forEach(([tx, ty], i) => {
    const sx = i === 2 ? 8 : tx
    p.line(8, 14, tx + (tx < 8 ? 0 : 0), ty + 4, IRON[3]!, 1)
    p.rect(tx - 1, ty + 4, 3, 1, IRON[4]!)
    p.rect(tx - 0.5, ty, 2, 4, (x, y, u) => (u < 0.5 ? BONE[4]! : BONE[2]!))
    p.set(tx, ty - 1, '#2a1c14')
    const fl = (frame + i) % 2
    p.set(tx, ty - 2 - fl, GLOW[5]!)
    p.setFine(tx * 2 + 1, (ty - 2) * 2 - 1 - fl * 2, GLOW[3]!)
    void sx
  })
  p.line(8, 14, 2, 12, IRON[3]!, 1)
  p.line(8, 14, 14, 12, IRON[3]!, 1)
  p.outline(0.55)
  return p
}
export const candelabra: PixelSprite = spriteFrom([0, 1].map(candleFrame), 220)

/* ============================== gnarled tree ============================== */

function treeFrame(): Paint {
  const p = new Paint(40, 56)
  const bark = (x: number, y: number, u: number): Hex => rampDither(['#0a080e', '#14111c', '#201c2c', '#34304a'], clamp01(0.4 - u * 0.4 + (smooth(x, y / 3, 2) - 0.5) * 0.4 + 0.3), x, y)
  const limb = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend: number): void => {
    const n = 14
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bend
      const y = y0 + (y1 - y0) * t
      const w = w0 + (w1 - w0) * t
      p.ellipse(x + 0.5, y + 0.5, w / 2, w / 2, (px, py, u) => bark(px, py, u))
    }
  }
  // roots and trunk
  limb(20, 54, 8, 55, 5, 2, 1)
  limb(20, 54, 33, 55, 5, 2, -1)
  limb(20, 54, 21, 30, 10, 6, -2)
  limb(20, 30, 11, 16, 6, 3, 2)
  limb(21, 30, 30, 14, 6, 3, -2)
  limb(18, 34, 5, 28, 4, 2, -2)
  limb(24, 36, 36, 30, 4, 2, 2)
  limb(11, 16, 6, 4, 3, 1, -2)
  limb(11, 16, 15, 2, 3, 1, 1)
  limb(30, 14, 34, 2, 3, 1, 1)
  limb(30, 14, 38, 10, 3, 1, -1)
  limb(8, 22, 2, 14, 2, 1, 0)
  limb(5, 28, 1, 22, 2, 1, 0)
  limb(36, 30, 39, 22, 2, 1, 0)
  // claw twigs
  for (const [tx, ty, dx, dy] of [[6, 4, -3, -2], [15, 2, 3, -1], [34, 2, -2, -1], [38, 10, 1, -3], [2, 14, -1, -3]] as const) {
    p.line(tx, ty, tx + dx, ty + dy, '#14111c', 1)
    p.line(tx, ty, tx + dx * 1.5 + 1, ty + dy * 0.5, '#14111c', 1)
  }
  // knot hole with faint glow
  p.ellipse(21, 42, 1.6, 2.2, '#07050a')
  p.map((x, y, c) => (x < 20 && !p.solid(x - 1, y) ? shade(c, 1.2) : c))
  p.outline(0.6)
  return p
}
export const gnarledTree: PixelSprite = spriteFrom([treeFrame()], 1000)

/* ============================== fountain ============================== */

function fountainFrame(frame: number): Paint {
  const p = new Paint(48, 40)
  // basin: rim ring in 3/4
  p.ellipse(24, 31, 23, 8.5, (x, y, u, v) => rampDither(STONE, clamp01(0.7 - u * 0.4 - v * 0.15), x, y))
  p.rect(1, 31, 46, 8, null)
  // front wall of basin
  p.rect(1, 30, 46, 8, (x, y, u, v) => {
    const px = (x - 24) / 23
    if (px * px > 1) return null
    const edge = Math.sqrt(1 - px * px) * 8.5 + 31
    if (y > edge) return null
    return rampDither(STONE, clamp01(0.6 - u * 0.4 - v * 0.2 + (smooth(x / 3, y, 3) - 0.5) * 0.2 - ((y - 30) % 4 === 3 ? 0.15 : 0)), x, y)
  })
  p.ellipse(24, 29, 23, 8, (x, y, u, v) => rampDither(STONE, clamp01(0.82 - u * 0.4 - v * 0.2), x, y))
  // water
  p.ellipse(24, 29.5, 20, 6.2, (x, y, u, v) => {
    const wave = Math.sin((x * 0.6 + frame * 1.57) + y * 0.9)
    const ring = Math.sin(Math.sqrt(u * u * 1.2 + v * v * 3) * 9 - frame * 1.57)
    return rampDither(CRIM, clamp01(0.4 + wave * 0.06 + ring * 0.12 - v * 0.15 - u * 0.1), x, y)
  })
  p.ellipse(24, 29.5, 20, 6.2, (x, y, u, v) => (Math.abs(u) + Math.abs(v) > 1.2 ? CRIM[1]! : null))
  // pedestal and upper bowl
  p.rect(21, 17, 6, 12, (x, y, u) => rampDither(STONE, clamp01(0.85 - u * 0.55), x, y))
  p.ellipse(24, 21, 8, 3, (x, y, u, v) => rampDither(STONE, clamp01(0.8 - u * 0.3 - v * 0.2), x, y))
  p.ellipse(24, 20.5, 6.4, 2, (x, y) => rampDither(CRIM, 0.5 + 0.1 * Math.sin(x + frame * 1.57), x, y))
  // falling streams
  for (const sx of [17, 31]) for (let y = 21; y < 29; y++) if ((y + frame * 2 + (sx % 3)) % 3 !== 0) p.set(sx + (sx < 24 ? -Math.floor((y - 21) / 5) : Math.floor((y - 21) / 5)), y, CRIM[4]!)
  // statue: veiled maiden with raised hands
  p.rect(22, 8, 4, 9, (x, y, u, v) => rampDither(MOONLIT, clamp01(0.85 - u * 0.5 - v * 0.15), x, y))
  p.poly([[21, 17], [27, 17], [26, 12], [22, 12]], (x, y, u) => rampDither(MOONLIT, clamp01(0.8 - u * 0.5), x, y))
  p.ellipse(24, 6, 2.4, 2.6, (x, y, u, v) => rampDither(MOONLIT, clamp01(0.95 - u * 0.4 - v * 0.2), x, y))
  p.line(22, 11, 19, 6, MOONLIT[3]!, 1)
  p.line(26, 11, 29, 6, MOONLIT[2]!, 1)
  p.set(24, 5, MOONLIT[0]!)
  p.outline(0.5)
  return p
}
export const moonFountain: PixelSprite = spriteFrom([0, 1, 2, 3].map(fountainFrame), 300)

/* ============================== gargoyle ============================== */

function gargoyleFrame(frame: number): Paint {
  const p = new Paint(20, 28)
  p.rect(2, 21, 16, 7, (x, y, u, v) => rampDither(STONE, clamp01(0.7 - u * 0.4 - v * 0.1 - ((y - 21) % 4 === 3 ? 0.15 : 0)), x, y))
  p.rect(1, 20, 18, 2, (x, y, u) => rampDither(STONE, clamp01(0.85 - u * 0.4), x, y))
  const s = (x: number, y: number, u: number, v: number): Hex => rampDither(STONE, clamp01(0.7 - u * 0.4 - v * 0.2 + (smooth(x, y, 6) - 0.5) * 0.15), x, y)
  // wings folded
  p.poly([[5, 17], [2, 8], [4, 3], [7, 10], [8, 6], [10, 14]], (x, y, u, v) => rampDither(STONE, clamp01(0.45 - u * 0.2 + v * 0.1), x, y))
  p.poly([[15, 17], [18, 8], [16, 3], [13, 10], [12, 6], [10, 14]], (x, y, u, v) => rampDither(STONE, clamp01(0.4 - u * 0.2 + v * 0.1), x, y))
  // crouched body and legs
  p.ellipse(10, 16, 5.5, 5, s)
  p.ellipse(6, 19, 2.2, 2.4, s)
  p.ellipse(14, 19, 2.2, 2.4, s)
  p.rect(4, 19, 3, 2, STONE[5]!)
  p.rect(13, 19, 3, 2, STONE[4]!)
  // head and horns
  p.ellipse(10, 9, 3.6, 3.2, s)
  p.poly([[6.5, 7], [5, 3], [8, 6]], STONE[4]!)
  p.poly([[13.5, 7], [15, 3], [12, 6]], STONE[3]!)
  p.rect(8, 11, 4, 2, STONE[3]!)
  p.set(9, 12, BONE[2]!)
  p.set(11, 12, BONE[2]!)
  p.rect(8, 7.5, 1, 0.5, STONE[1]!)
  if (frame === 0) {
    p.setFine(17, 18, '#ff6a50'); p.setFine(18, 18, '#ff6a50')
    p.setFine(22, 18, '#ff6a50'); p.setFine(23, 18, '#ff6a50')
  } else {
    p.setFine(17, 19, '#5a2430'); p.setFine(18, 19, '#5a2430')
    p.setFine(22, 19, '#5a2430'); p.setFine(23, 19, '#5a2430')
  }
  p.outline(0.5)
  return p
}
export const gargoyle: PixelSprite = spriteFrom([0, 1].map(gargoyleFrame), 900)

/* ============================== blood roses ============================== */

function rosesFrame(): Paint {
  const p = new Paint(16, 16)
  const LEAF: Ramp = ['#0c1210', '#16241c', '#223a2a', '#32503a']
  p.ellipse(8, 11, 7.5, 5, (x, y, u, v) => rampDither(LEAF, clamp01(0.55 - u * 0.35 - v * 0.25 + (smooth(x, y, 2) - 0.5) * 0.4), x, y))
  for (const [bx, by] of [[3, 14], [8, 15], [13, 14], [5, 10], [11, 10]] as const) p.line(bx, by, bx + (bx < 8 ? 1 : -1), by - 3, '#0c1210', 1)
  const rose = (cx: number, cy: number, r: number): void => {
    p.ellipse(cx, cy, r, r, (x, y, u, v) => rampDither(CRIM, clamp01(0.62 - u * 0.3 - v * 0.25 + Math.sin(Math.sqrt(u * u + v * v) * 8) * 0.12), x, y))
    p.set(cx - 0.5, cy - 0.5, CRIM[2]!)
    p.set(cx - 1, cy - 1, CRIM[5]!)
  }
  rose(4, 5, 2.4)
  rose(10, 4, 2.7)
  rose(7, 8, 2.2)
  rose(13, 9, 1.9)
  rose(3, 11, 1.8)
  // thorns
  for (const [tx, ty] of [[1, 8], [6, 13], [11, 13], [14, 12], [8, 1]] as const) p.set(tx, ty, '#3a1018')
  p.outline(0.5)
  return p
}
export const bloodRoses: PixelSprite = spriteFrom([rosesFrame()], 1000)

/* ============================== people ============================== */

type Draw = NonNullable<PersonSpec['deco']>

const PALE: Ramp = ['#5a4a6a', '#9a8aa8', '#c8bcd0', '#e6dcea']
const CLOAK: Ramp = ['#08070c', '#13111b', '#201c2c', '#322c44']
const GREY_GREEN: Ramp = ['#2c3a34', '#4a6058', '#6e8a7a', '#92ac98']

const vampireSpec: PersonSpec = {
  skin: PALE,
  torso: CLOAK,
  sleeve: CLOAK,
  hands: PALE,
  legs: ['#0c0a12', '#1a1622', '#2a2434', '#3a3248'],
  boots: ['#050408', '#0e0c14', '#1c1826', '#2c2638'],
  belt: '#6e1020',
  buckle: '#a8782c',
  back: (p, c) => {
    // cape with red lining at the hem edges
    for (let y = c.tt; y <= 29; y++) {
      const t = (y - c.tt) / (29 - c.tt)
      const w = 5 + Math.round(t * 2.5)
      for (let x = 8 - w; x < 8 + w; x++) {
        const edge = x === 8 - w || x === 7 + w
        const u = (x - (8 - w)) / (2 * w)
        p.set(x + Math.round(t * t * c.po.sway * 0.7), y, edge ? rampDither(CRIM, 0.55 - u * 0.3, x, y) : rampDither(CLOAK, clamp01(0.7 - u * 0.5), x, y))
      }
    }
  },
  deco: (p, c) => {
    // high collar and red cravat
    p.poly([[4, c.tt + 1], [5, c.tt - 3], [7, c.tt + 0.5]], CLOAK[2]!)
    p.poly([[12, c.tt + 1], [11, c.tt - 3], [9, c.tt + 0.5]], CLOAK[1]!)
    p.rect(7, c.tt, 2, 4, (x, y) => rampDither(CRIM, 0.7 - (y - c.tt) * 0.1, x, y))
    p.set(8, c.tt + 1, '#c8c0d0')
  },
  head: (p, c) => {
    p.ellipse(c.hc, c.ht + 3.5, 3.5, 3.5, (x, y, u, v) => rampDither(PALE, clamp01(0.82 - u * 0.3 - v * 0.3), x, y))
    p.ellipse(c.hc, c.ht + 3.5, 3.9, 3.9, (x, y, u, v) => (v < -0.35 || (v < 0.2 && Math.abs(u) > 0.9) ? rampDither(['#050408', '#120e18', '#241c30'], clamp01(0.5 - u * 0.2 - v * 0.3), x, y) : null))
    p.set(c.hc, c.ht + 2, '#050408')
    p.set(c.hc - 1, c.ht + 3, '#9a8aa8')
    p.set(c.hc, c.ht + 6, '#8a2c40')
    const ey = (c.ht + 4) * 2
    p.setFine(c.hc * 2 - 3, ey, '#ff2c3c')
    p.setFine(c.hc * 2 - 4, ey, '#a01426')
    p.setFine(c.hc * 2 + 2, ey, '#ff2c3c')
    p.setFine(c.hc * 2 + 3, ey, '#a01426')
  },
}

const hunterSpec: PersonSpec = {
  skin: ['#7a4a3a', '#b87c64', '#d8a088', '#efc4a8'],
  torso: ['#14100e', '#241c18', '#382a22', '#4c3a2e'],
  legs: ['#14110f', '#221c18', '#342a24', '#463a30'],
  boots: ['#0a0808', '#181210', '#2a2018', '#3e3024'],
  belt: '#8a8ea0',
  buckle: '#d0d6e4',
  skirt: { ramp: ['#0e0b0a', '#1c1512', '#2e231c', '#40322a'], flare: 2, hem: '#8a8ea0' },
  back: (p, c) => {
    // crossbow slung across the back, silver trimmed
    p.line(11, c.tt - 3, 12.5, c.tt + 8, '#5c3a22', 2)
    p.line(10, c.tt + 1, 15, c.tt + 0, '#8a8ea0', 1)
    p.set(11, c.tt - 3, '#d0d6e4')
    p.set(12, c.tt + 5, '#d0d6e4')
  },
  deco: (p, c) => {
    // scarf
    p.rect(5, c.tt - 1, 6, 2, (x, y, u) => rampDither(['#4a1218', '#7a2430', '#a8404a'], clamp01(0.7 - u * 0.4), x, y))
    p.rect(9, c.tt + 1, 2, 5, (x, y) => rampDither(['#4a1218', '#7a2430', '#a8404a'], 0.4 + (y % 2) * 0.1, x, y))
    // silver buttons
    for (let y = c.tt + 3; y < c.tb; y += 3) p.set(7, y, '#c8d0e0')
  },
  head: (p, c) => {
    const sk = ['#7a4a3a', '#b87c64', '#d8a088', '#efc4a8']
    p.ellipse(c.hc, c.ht + 4, 3.3, 3.2, (x, y, u, v) => rampDither(sk, clamp01(0.7 - u * 0.3 - v * 0.2), x, y))
    p.set(c.hc - 2, c.ht + 4, '#241519')
    p.set(c.hc + 1, c.ht + 4, '#241519')
    p.set(c.hc - 1, c.ht + 6, '#6a3a30')
    p.set(c.hc, c.ht + 6, '#6a3a30')
    // wide brimmed hat
    p.ellipse(c.hc, c.ht + 2, 7, 2.2, (x, y, u, v) => rampDither(['#0c0908', '#1c1512', '#2e231c', '#40322a'], clamp01(0.65 - u * 0.4 - v * 0.2), x, y))
    p.ellipse(c.hc, c.ht + 0.5, 3.6, 3, (x, y, u, v) => rampDither(['#0c0908', '#1c1512', '#2e231c', '#40322a'], clamp01(0.7 - u * 0.4 - v * 0.2), x, y))
    p.rect(c.hc - 3, c.ht + 1, 6, 1, '#8a8ea0')
  },
}

const ghoulSpec: PersonSpec = {
  skin: GREY_GREEN,
  torso: ['#2a2420', '#4a4036', '#6a5e4c', '#8a7c64'],
  hands: GREY_GREEN,
  legs: ['#2a2622', '#403a30', '#5a5042', '#6e6250'],
  boots: GREY_GREEN,
  hunch: 2,
  armW: 2,
  deco: (p, c) => {
    // rags and patches
    p.rect(6, c.tb - 1, 2, 3, '#4a4036')
    p.rect(9, c.tb, 2, 4, '#6a5e4c')
    p.set(10, c.tb + 4, null)
    p.set(6, c.tt + 3, GREY_GREEN[1]!)
    p.set(9, c.tt + 5, GREY_GREEN[2]!)
  },
  head: (p, c) => {
    p.ellipse(c.hc, c.ht + 3.5, 3.5, 3.6, (x, y, u, v) => rampDither(GREY_GREEN, clamp01(0.7 - u * 0.3 - v * 0.3), x, y))
    p.set(c.hc - 2, c.ht + 1, '#1c2822')
    p.set(c.hc + 1, c.ht, '#1c2822')
    p.set(c.hc - 3, c.ht + 2, '#2c3a34')
    p.rect(c.hc - 1, c.ht + 6, 3, 1, '#16201c')
    p.set(c.hc - 1, c.ht + 6, '#c8d0b0')
    p.set(c.hc + 1, c.ht + 6, '#c8d0b0')
    const ey = (c.ht + 3) * 2 + 1
    for (const ex of [c.hc * 2 - 4, c.hc * 2 + 2]) {
      p.setFine(ex, ey, '#e8ffd8'); p.setFine(ex + 1, ey, '#e8ffd8')
      p.setFine(ex, ey - 1, '#7ad0a0'); p.setFine(ex + 1, ey - 1, '#7ad0a0')
    }
  },
}
void (null as unknown as Draw)

function walker(spec: PersonSpec): PixelSprite {
  return spriteFrom([0, 1, 2, 3].map((f) => paintPerson(spec, f)), 220)
}
export const vampireLord: PixelSprite = walker(vampireSpec)
export const nightHunter: PixelSprite = walker(hunterSpec)
export const ghoul: PixelSprite = walker(ghoulSpec)

export const gothicSprites = {
  duskmourneCastle, clockTower, gothicGate, crypt, gravestoneA, gravestoneB, coffin, gothicLamp,
  gnarledTree, moonFountain, gargoyle, candelabra, vampireLord, nightHunter, ghoul, bloodRoses,
}
