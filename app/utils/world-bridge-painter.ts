/**
 * Whole bridges, painted per crossing.
 *
 * Every crossing in the map is one rectangular block of deck characters.
 * Instead of stamping fixed pieces, each block is painted once at its exact
 * size: a paved or planked deck, parapets or rope rails, arches and piers in
 * the water, newel posts and rubble footings that merge into both banks.
 *
 * Art is 16 px per tile, exported at 2x. The painted canvas carries one tile
 * of margin on every side; `PAD_TILES` tells the renderer to offset by it.
 */
import { Paint, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

export type BridgeKind = 'stone' | 'pale' | 'basalt' | 'wood' | 'dam'

export interface BridgeBlock {
  kind: BridgeKind
  /** 'h': the deck runs east-west; 'v': north-south. */
  dir: 'h' | 'v'
  /** Length along the deck, in tiles. */
  len: number
  /** Width across the deck, in tiles. */
  thick: number
  /** For a dam: which tiles along its length stand in the river (sluices go there). */
  water?: boolean[]
}

/** Margin around the deck block in the painted canvas, in tiles. */
export const PAD_TILES = 1
const T = 16
const PAD = PAD_TILES * T

type Ramp = readonly Hex[]

const STONES: Record<Exclude<BridgeKind, 'wood' | 'dam'>, { stone: Ramp; mortar: Hex; accent: Hex }> = {
  stone: { stone: ['#3d3638', '#564c4c', '#706361', '#8a7c76', '#a3958b', '#bbad9f', '#d3c6b6'], mortar: '#463d3d', accent: '#ffcf6e' },
  pale: { stone: ['#4d4a52', '#68656e', '#85828a', '#a29fa5', '#bebbbf', '#d8d6d6', '#efeeec'], mortar: '#5c5960', accent: '#a8e0ff' },
  basalt: { stone: ['#141216', '#211d22', '#302a30', '#413940', '#544a50', '#6a5e62', '#827474'], mortar: '#5a2014', accent: '#ff8a3a' }
}
const WOOD: Ramp = ['#2e1d12', '#4a2f1c', '#6a4428', '#8a5c36', '#a87648', '#c4935e']
const ROPE: Hex = '#c9a66a'
const FOAM: Hex = '#e8f6fb'
const UNDER: Hex = '#123049'
const RUBBLE: Ramp = ['#2f2c30', '#45414a', '#5d5961', '#77727a', '#938e94']

/** Small rounded boulders: footings where a bridge meets its bank. */
function boulder(p: Paint, cx: number, cy: number, r: number, ramp: Ramp, seed: number): void {
  p.ellipse(cx, cy, r, r * 0.75, (x, y, u, v) => rampDither(ramp, 0.55 - u * 0.25 - v * 0.35 + (noise(x, y, seed) - 0.5) * 0.2, x, y))
}

/** A newel post: a stone pier rising above the parapet with a cap and lamp. */
function newel(p: Paint, x: number, y: number, ramp: Ramp, accent: Hex, lamp: boolean): void {
  p.rect(x - 2, y - 6, 5, 8, (px, py, u) => rampDither(ramp, 0.7 - u * 0.45, px, py))
  p.rect(x - 3, y - 7, 7, 2, (px, py, u) => rampDither(ramp, 0.9 - u * 0.4, px, py))
  if (lamp) {
    p.rect(x - 1, y - 10, 3, 3, accent)
    p.set(x, y - 11, ramp[1]!)
    p.set(x, y - 10, '#fff4c8')
  }
}

/* ------------------------------------------------------------------ */
/* Stone, east-west                                                    */
/* ------------------------------------------------------------------ */

function stoneH(b: BridgeBlock, look: (typeof STONES)['stone']): Paint {
  const W = (b.len + 2 * PAD_TILES) * T
  const H = (b.thick + 2 * PAD_TILES) * T
  const p = new Paint(W, H)
  const { stone, mortar, accent } = look
  const x0 = PAD - 6
  const x1 = PAD + b.len * T + 5
  const deckTop = PAD + 2
  const deckBottom = PAD + b.thick * T - 3
  const span = b.len * T

  // South face with arches, drawn first so the deck overlaps its top.
  const faceTop = deckBottom + 1
  const spring = deckBottom + 13
  const pier = 6
  const arches = Math.max(1, Math.round(span / 42))
  const archW = (span - pier * (arches + 1)) / arches
  for (let y = faceTop; y <= spring + 2; y++) {
    for (let x = PAD; x < PAD + span; x++) {
      // Inside an arch opening? Leave it open to the water.
      const local = x - PAD - pier
      const k = Math.floor(local / (archW + pier))
      const within = local - k * (archW + pier)
      if (local >= 0 && k < arches && within < archW) {
        const u = (within + 0.5 - archW / 2) / (archW / 2)
        const crown = faceTop + 4
        const archY = spring - (spring - crown) * Math.sqrt(Math.max(0, 1 - u * u))
        if (y > archY + 1.5) {
          // The shadowed soffit just inside the ring, then open water.
          if (y < archY + 4) p.set(x, y, UNDER)
          continue
        }
        if (y > archY - 1.5) {
          // Voussoirs: a ring of lighter wedge stones.
          p.set(x, y, rampDither(stone, (Math.floor(within / 3) % 2 ? 0.62 : 0.72) - (y - faceTop) * 0.01, x, y))
          continue
        }
      }
      const course = Math.floor((y - faceTop) / 3)
      const joint = (y - faceTop) % 3 === 0 || (x + course * 3) % 7 === 0
      p.set(x, y, joint ? mortar : rampDither(stone, 0.45 - (y - faceTop) * 0.012 + (noise(x, y, 5) - 0.5) * 0.12, x, y))
    }
  }
  // Pier cutwaters and foam at the waterline.
  for (let k = 0; k <= arches; k++) {
    const px = PAD + k * (archW + pier) + pier / 2
    p.poly([[px - pier / 2 - 1, spring + 1], [px + pier / 2 + 1, spring + 1], [px, spring + 6]], (x, y, u) => rampDither(stone, 0.5 - u * 0.3, x, y))
    for (let i = -4; i <= 4; i++) if (noise(i, k, 7) > 0.35) p.set(px + i, spring + 6 + (Math.abs(i) > 2 ? 0 : 1), FOAM)
  }

  // The deck: flagstones in running courses, worn smooth down the middle.
  for (let y = deckTop; y <= deckBottom; y++) {
    for (let x = x0; x <= x1; x++) {
      const row = Math.floor((y - deckTop) / 4)
      const joint = (y - deckTop) % 4 === 0 || (x + row * 3 + (row % 2) * 2) % 8 === 0
      const mid = 1 - Math.abs((y - (deckTop + deckBottom) / 2) / ((deckBottom - deckTop) / 2 + 1))
      p.set(x, y, joint ? shade(stone[3]!, 0.8) : rampDither(stone, 0.6 + mid * 0.15 + (noise(x, y, 9) - 0.5) * 0.1, x, y))
    }
  }
  // North parapet: a low wall behind the deck, coping lit from above.
  p.rect(x0, deckTop - 5, x1 - x0 + 1, 2, (x, y) => rampDither(stone, 0.9, x, y))
  p.rect(x0, deckTop - 3, x1 - x0 + 1, 3, (x, y) => ((x + y) % 6 === 0 ? mortar : rampDither(stone, 0.5, x, y)))
  // South parapet: coping on the near edge with its face dropping into the arch wall.
  p.rect(x0, deckBottom - 1, x1 - x0 + 1, 2, (x, y) => rampDither(stone, 0.85, x, y))
  p.rect(x0, deckBottom + 1, x1 - x0 + 1, 2, (x, y) => ((x + y) % 6 === 0 ? mortar : rampDither(stone, 0.38, x, y)))
  // Newel posts with lanterns at both banks, and rubble footings.
  for (const nx of [x0 + 2, x1 - 2]) {
    newel(p, nx, deckTop - 3, stone, accent, true)
    newel(p, nx, deckBottom + 2, stone, accent, false)
  }
  for (const [bx, side] of [[PAD - 8, -1], [PAD + span + 7, 1]] as const) {
    boulder(p, bx, deckBottom + 5, 5, RUBBLE, 3)
    boulder(p, bx + side * 5, deckBottom + 8, 3.5, RUBBLE, 4)
    boulder(p, bx - side * 2, deckTop - 6, 3, RUBBLE, 5)
  }
  p.outline(0.55)
  return p
}

/* ------------------------------------------------------------------ */
/* Stone, north-south                                                  */
/* ------------------------------------------------------------------ */

function stoneV(b: BridgeBlock, look: (typeof STONES)['stone']): Paint {
  const W = (b.thick + 2 * PAD_TILES) * T
  const H = (b.len + 2 * PAD_TILES) * T
  const p = new Paint(W, H)
  const { stone, mortar, accent } = look
  const left = PAD + 1
  const right = PAD + b.thick * T - 2
  const y0 = PAD - 6
  const y1 = PAD + b.len * T + 5
  // Piers with cutwaters jutting into the current on both sides.
  const piers = Math.max(1, Math.round(b.len / 3))
  for (let k = 0; k < piers; k++) {
    const py = PAD + ((k + 0.5) / piers) * b.len * T
    for (const dir of [-1, 1]) {
      const base = dir < 0 ? left : right
      p.poly([[base, py - 4], [base + dir * 5, py], [base, py + 4]], (x, y, _u, v) => rampDither(stone, 0.55 - v * 0.3 - (dir > 0 ? 0.15 : 0), x, y))
      for (let i = -3; i <= 3; i++) if (noise(i, k * dir, 11) > 0.4) p.set(base + dir * 6, py + i, FOAM)
    }
  }
  // Shadow cast on the water to the east.
  for (let y = y0 + 4; y <= y1 - 4; y++) for (let x = right + 1; x <= right + 2; x++) if (!p.get(x, y)) p.set(x, y, UNDER)
  // The deck: courses run across, worn down the centre line.
  for (let y = y0; y <= y1; y++) {
    for (let x = left + 2; x <= right - 2; x++) {
      const col = Math.floor((x - left) / 4)
      const joint = (y + col * 2) % 5 === 0 || (x - left) % 4 === 0 && (y % 5) === 2
      const mid = 1 - Math.abs((x - (left + right) / 2) / ((right - left) / 2))
      p.set(x, y, joint ? shade(stone[3]!, 0.8) : rampDither(stone, 0.58 + mid * 0.15 + (noise(x, y, 13) - 0.5) * 0.1, x, y))
    }
  }
  // Parapets on both sides: coping strips, the west one lit, the east one shaded.
  p.rect(left - 1, y0, 3, y1 - y0 + 1, (x, y) => ((y % 6) === 0 ? mortar : rampDither(stone, 0.85 - (x - left + 1) * 0.12, x, y)))
  p.rect(right - 1, y0, 3, y1 - y0 + 1, (x, y) => ((y % 6) === 0 ? mortar : rampDither(stone, 0.55 - (x - right + 1) * 0.12, x, y)))
  // The south end shows a little of the parapet face.
  p.rect(left - 1, y1 + 1, right - left + 3, 2, (x, y) => rampDither(stone, 0.35, x, y))
  for (const ny of [y0 + 3, y1 - 1]) {
    newel(p, left, ny, stone, accent, ny < PAD)
    newel(p, right, ny, stone, accent, ny < PAD)
  }
  for (const [by, side] of [[PAD - 7, -1], [PAD + b.len * T + 7, 1]] as const) {
    boulder(p, left - 5, by, 4, RUBBLE, 21 + side)
    boulder(p, right + 5, by + side, 4.5, RUBBLE, 23 + side)
  }
  p.outline(0.55)
  return p
}

/* ------------------------------------------------------------------ */
/* Timber                                                              */
/* ------------------------------------------------------------------ */

function woodH(b: BridgeBlock): Paint {
  const W = (b.len + 2 * PAD_TILES) * T
  const H = (b.thick + 2 * PAD_TILES) * T
  const p = new Paint(W, H)
  const x0 = PAD - 5
  const x1 = PAD + b.len * T + 4
  const deckTop = PAD + 3
  const deckBottom = PAD + b.thick * T - 3
  // Piles under the south edge, wet and dark, ringed with foam.
  for (let x = x0 + 4; x <= x1 - 4; x += 8) {
    p.rect(x - 1, deckBottom + 1, 3, 8, (px, py, u) => rampDither(WOOD, 0.35 - u * 0.2 - (py - deckBottom) * 0.02, px, py))
    for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) p.set(x + i, deckBottom + 9, FOAM)
  }
  // Planks laid across the run, each its own tone, with gaps and nails.
  for (let x = x0; x <= x1; x++) {
    const plank = Math.floor((x - x0) / 3)
    const gap = (x - x0) % 3 === 2
    const tone = 0.5 + (noise(plank, 0, 31) - 0.5) * 0.35
    for (let y = deckTop; y <= deckBottom; y++) {
      if (gap) { p.set(x, y, WOOD[0]!); continue }
      const grain = smooth(x * 2, y / 3, plank) * 0.15
      p.set(x, y, rampDither(WOOD, tone + grain - (y - deckTop) / (deckBottom - deckTop + 1) * 0.12, x, y))
    }
    if (!gap && (x - x0) % 3 === 0) {
      p.set(x, deckTop + 1, '#2a2420')
      p.set(x, deckBottom - 1, '#2a2420')
    }
  }
  // Rails: posts along both edges with rope sagging between them.
  for (const edge of [deckTop - 1, deckBottom + 1]) {
    for (let x = x0 + 1; x <= x1 - 1; x += 8) {
      p.rect(x - 1, edge - 6, 2, 7, (px, py, u) => rampDither(WOOD, 0.75 - u * 0.4, px, py))
      p.set(x - 1, edge - 7, WOOD[5]!)
      if (x + 8 <= x1) for (let i = 0; i <= 8; i++) p.set(x + i, edge - 5 + Math.round(Math.sin((i / 8) * Math.PI) * 1.5), ROPE)
    }
  }
  // Stone footings where the deck lands.
  for (const bx of [PAD - 6, PAD + b.len * T + 5]) {
    boulder(p, bx, deckBottom + 4, 4, RUBBLE, 41)
    boulder(p, bx + 3, deckTop - 2, 3, RUBBLE, 42)
  }
  p.outline(0.5)
  return p
}

function woodV(b: BridgeBlock): Paint {
  const W = (b.thick + 2 * PAD_TILES) * T
  const H = (b.len + 2 * PAD_TILES) * T
  const p = new Paint(W, H)
  const left = PAD + 2
  const right = PAD + b.thick * T - 3
  const y0 = PAD - 5
  const y1 = PAD + b.len * T + 4
  // Piles either side, foam where they stand.
  for (let y = y0 + 6; y <= y1 - 6; y += 8) {
    for (const x of [left - 1, right + 1]) {
      p.rect(x - 1, y - 1, 3, 3, (px, py) => rampDither(WOOD, 0.3, px, py))
      p.set(x + (x < left ? -2 : 2), y, FOAM)
    }
  }
  for (let y = y0; y <= y1; y++) for (let x = right + 2; x <= right + 3; x++) if (!p.get(x, y)) p.set(x, y, UNDER)
  // Planks laid across (east-west), gaps and nails.
  for (let y = y0; y <= y1; y++) {
    const plank = Math.floor((y - y0) / 3)
    const gap = (y - y0) % 3 === 2
    const tone = 0.5 + (noise(plank, 1, 33) - 0.5) * 0.35
    for (let x = left; x <= right; x++) {
      if (gap) { p.set(x, y, WOOD[0]!); continue }
      p.set(x, y, rampDither(WOOD, tone + smooth(x / 3, y * 2, plank) * 0.15 - (x - left) / (right - left + 1) * 0.15, x, y))
    }
    if (!gap && (y - y0) % 3 === 0) {
      p.set(left + 1, y, '#2a2420')
      p.set(right - 1, y, '#2a2420')
    }
  }
  // Posts and rope down both sides.
  for (const x of [left - 1, right + 1]) {
    for (let y = y0 + 1; y <= y1 - 1; y += 8) {
      p.rect(x - 1, y - 5, 2, 6, (px, py, u) => rampDither(WOOD, 0.75 - u * 0.4, px, py))
      if (y + 8 <= y1) for (let i = 0; i <= 8; i++) p.set(x + (x < left ? -0 : 0), y + i - 4, ROPE)
    }
  }
  for (const by of [PAD - 6, PAD + b.len * T + 5]) {
    boulder(p, left - 4, by, 3.5, RUBBLE, 51)
    boulder(p, right + 4, by, 3.5, RUBBLE, 52)
  }
  p.outline(0.5)
  return p
}

/* ------------------------------------------------------------------ */
/* The weir dam                                                         */
/* ------------------------------------------------------------------ */

const DAM_STONE: Ramp = ['#3b3a3e', '#525057', '#6b6870', '#86828a', '#a29ea3', '#bfbbbd', '#dad6d4']
const WATER_R: Ramp = ['#1d4f7a', '#2a6a9a', '#3f86b6', '#62a7cf', '#8fc8e2', '#c4e6f2', '#f2fbff']
const MOSS_R: Ramp = ['#2d4a2a', '#3f6a38', '#58884a']

/**
 * A stone weir across the river: a walkway along the crest with posts and
 * a chain rail, an upstream pool held level behind it, and timber sluice
 * gates over the channel where white water spills down the stepped face
 * into churning foam. Four frames of falling water.
 */
function damFrame(b: BridgeBlock, phase: number): Paint {
  const W = (b.len + 2 * PAD_TILES) * T
  const H = (1 + 2 * PAD_TILES) * T
  const p = new Paint(W, H)
  const x0 = PAD - 6
  const x1 = PAD + b.len * T + 5
  const crestTop = PAD + 1
  const crestBottom = PAD + 8
  const faceBottom = PAD + T + 6
  const inWater = (x: number): boolean => {
    const i = Math.floor((x - PAD) / T)
    return i >= 0 && i < b.len && (b.water?.[i] ?? false)
  }
  // Held-back pool: a calm, brighter band of water upstream of the crest.
  for (let y = PAD - 6; y < crestTop; y++) {
    for (let x = PAD; x < PAD + b.len * T; x++) {
      if (!inWater(x)) continue
      const glint = (x * 3 + y * 5 + phase * 2) % 23 === 0
      p.set(x, y, glint ? WATER_R[6]! : rampDither(WATER_R, 0.45 + (y - PAD + 6) * 0.03, x, y))
    }
  }
  // Downstream face: stepped masonry with water sheeting over the sluices.
  for (let y = crestBottom + 1; y <= faceBottom; y++) {
    const step = Math.floor((y - crestBottom - 1) / 4)
    for (let x = x0 + 2 + step; x <= x1 - 2 - step; x++) {
      if (inWater(x)) {
        const gate = ((x - PAD) % T)
        const sill = gate < 2 || gate > T - 3
        if (!sill) {
          const streak = smooth(x * 0.9, (y - phase * 3) / 3, 7)
          p.set(x, y, rampDither(WATER_R, 0.62 + streak * 0.35 - (y - crestBottom) * 0.008, x, y + phase))
          continue
        }
      }
      const joint = (y - crestBottom - 1) % 4 === 0 || (x + step * 3) % 6 === 0
      p.set(x, y, joint ? DAM_STONE[1]! : rampDither(DAM_STONE, 0.42 - (y - crestBottom) * 0.012 + (noise(x, y, 3) - 0.5) * 0.12, x, y))
    }
  }
  // Moss where the spray keeps the stone wet.
  p.map((x, y, c) => (y > crestBottom + 6 && !inWater(x) && smooth(x / 3, y / 2, 9) > 0.62 ? rampDither(MOSS_R, 0.5, x, y) : c))
  // Foam churning at the foot of each sluice.
  for (let x = PAD; x < PAD + b.len * T; x++) {
    if (!inWater(x)) continue
    for (let k = 0; k < 4; k++) {
      const y = faceBottom + 1 + k
      if (noise(x, k, phase + 11) < 0.55 - k * 0.12) p.set(x, y, k < 2 ? WATER_R[6]! : WATER_R[5]!)
    }
  }
  // The crest walkway: dressed coping stones, lit on top.
  for (let y = crestTop; y <= crestBottom; y++) {
    for (let x = x0; x <= x1; x++) {
      const joint = (x - x0) % 7 === 0
      const l = y === crestTop ? 0.9 : y === crestBottom ? 0.35 : 0.68 - (y - crestTop) * 0.03
      p.set(x, y, joint && y > crestTop ? DAM_STONE[2]! : rampDither(DAM_STONE, l + (noise(x, y, 5) - 0.5) * 0.08, x, y))
    }
  }
  // Timber sluice gates with iron winches over the channel.
  for (let i = 0; i < b.len; i++) {
    if (!b.water?.[i]) continue
    const gx = PAD + i * T + T / 2
    p.rect(gx - 5, crestTop - 5, 10, 4, (x, y, u) => rampDither(WOOD, 0.65 - u * 0.4 + ((x % 3) === 0 ? -0.15 : 0), x, y))
    p.rect(gx - 6, crestTop - 7, 2, 7, (x, y) => rampDither(WOOD, 0.5, x, y))
    p.rect(gx + 4, crestTop - 7, 2, 7, (x, y) => rampDither(WOOD, 0.35, x, y))
    p.rect(gx - 6, crestTop - 8, 12, 1, WOOD[4]!)
    p.ellipse(gx, crestTop - 9, 1.6, 1.6, '#4a4f58')
    p.set(gx - 1, crestTop - 10, '#8a909a')
  }
  // Posts and a sagging chain along the downstream edge.
  for (let x = x0 + 2; x <= x1 - 2; x += 8) {
    p.rect(x - 1, crestBottom - 5, 2, 6, (px, py, u) => rampDither(DAM_STONE, 0.75 - u * 0.4, px, py))
    if (x + 8 <= x1 - 2) for (let i = 1; i < 8; i++) p.set(x + i, crestBottom - 4 + Math.round(Math.sin((i / 8) * Math.PI) * 1.5), '#4a4f58')
  }
  // Bank footings.
  for (const bx of [PAD - 8, PAD + b.len * T + 7]) {
    boulder(p, bx, crestBottom + 3, 5, RUBBLE, 61)
    boulder(p, bx, crestTop - 2, 3.5, RUBBLE, 62)
  }
  p.outline(0.55)
  // Spray drifting over the foam.
  for (let i = 0; i < 8; i++) {
    const x = PAD + ((i * 13 + phase * 5) % (b.len * T))
    if (inWater(x)) p.set(x, faceBottom - 2 - ((i * 7 + phase * 3) % 6), '#ffffff')
  }
  return p
}

/** Paint one crossing. The canvas has `PAD_TILES` of margin on every side. */
export function paintBridge(b: BridgeBlock): PixelSprite {
  if (b.kind === 'dam') return spriteFrom([0, 1, 2, 3].map((k) => damFrame(b, k)), 130)
  const canvas = b.kind === 'wood'
    ? (b.dir === 'h' ? woodH(b) : woodV(b))
    : (b.dir === 'h' ? stoneH(b, STONES[b.kind]) : stoneV(b, STONES[b.kind]))
  return spriteFrom([canvas], 1000)
}

