/**
 * Haunted jungle sprite set for the world expansion.
 *
 * Shared 21-color jungle palette: near-black bark, moss green, bone, faint
 * ember, and pale mist. Every sprite draws from that one map so the set reads
 * as a single biome.
 *
 * - hauntedTreeA/B/C 96x128 (3x4 tiles), 3 sway frames each. A gnarled,
 *   twisted trunk with clawed bare branches, a hollow knot holding two faint
 *   ember eyes, and hanging moss. The three variants carry different trunk
 *   lean, branch spread, knot placement, and moss so a stand of them never
 *   repeats.
 * - hauntedBush 32x32 (1x1), 1 frame. A thorny dark bush with moss clumps.
 * - hangingVines 32x64 (1x2), 1 frame. Three vines with small leaves.
 * - skullPile 32x32 (1x1), 1 frame. Three skulls and scattered bones.
 * - mistPatch 64x64 (2x2), 2 frames. A soft pale mist that drifts.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in the shared palette; '.' is transparent.
 * - Hard pixels only: no anti-aliasing, no runtime transforms. The trees
 *   compose their sway frames at native resolution, so the renderer just
 *   swaps frames.
 * - Light falls from the top left: highlights sit on the upper-left of each
 *   form and shade piles into the lower right.
 * - The art's bottom row is the base line; the renderer anchors sprites there.
 * - `frameMs` is how long one frame is held. The three trees sway at
 *   different tempos so nothing moves in lockstep.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import {
  buildingRun,
  buildingSet,
  cellNoise,
  emptyBuildingGrid,
  outlineSilhouette,
} from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Palette                                                            */
/* ------------------------------------------------------------------ */

const JUNGLE_PALETTE: PixelPalette = {
  o: '#10140e', // outline, near-black
  n: '#060906', // hollow void, eye sockets
  t: '#232a1e', // bark base
  T: '#151a12', // bark shade
  k: '#3a4530', // bark light
  K: '#55634a', // bark highlight
  m: '#26381f', // moss shadow
  M: '#3f5c31', // moss
  L: '#668a44', // moss light
  e: '#8a3d1a', // ember dim
  E: '#e8824a', // ember bright
  b: '#b3aa93', // bone
  B: '#dcd3ba', // bone light
  d: '#7c7460', // bone shade
  v: '#1d2b18', // vine shadow
  V: '#33502a', // vine
  l: '#557a38', // leaf light
  s: '#0b0f0a', // ground shadow
  c: '#9fb0ad', // mist base
  C: '#c6d3d1', // mist light
  w: '#e9f0ee', // mist bright
}

/* ------------------------------------------------------------------ */
/* Shared limb renderer                                               */
/* ------------------------------------------------------------------ */

type Pt = readonly [number, number]

interface Limb {
  readonly pts: readonly Pt[]
  readonly w0: number
  readonly w1: number
}

interface LimbColors {
  readonly light: string
  readonly lit: string
  readonly base: string
  readonly shade: string
}

const BARK: LimbColors = { light: 'K', lit: 'k', base: 't', shade: 'T' }
const THORN: LimbColors = { light: 'K', lit: 'k', base: 'k', shade: 'T' }
const BONE: LimbColors = { light: 'B', lit: 'b', base: 'b', shade: 'd' }
const MOSS: LimbColors = { light: 'L', lit: 'M', base: 'M', shade: 'm' }

type BendFn = (x: number, y: number) => number
const NO_BEND: BendFn = () => 0

/**
 * Rasterize a tapered limb along a polyline. Each pixel keeps the offset of
 * the sample that covers it most deeply, so overlapping discs inside one limb
 * never fight over the shading. Light comes from the top left.
 */
function drawLimb(grid: string[][], limb: Limb, bend: BendFn = NO_BEND, colors: LimbColors = BARK): void {
  const pts = limb.pts.map(([x, y]) => [Math.round(x + bend(x, y)), y] as const)
  const segments = Math.max(pts.length - 1, 1)
  const best = new Map<number, { nx: number; ny: number; m: number }>()

  for (let s = 0; s < pts.length - 1; s++) {
    const p0 = pts[s]
    const p1 = pts[s + 1]
    if (!p0 || !p1) continue
    const [x0, y0] = p0
    const [x1, y1] = p1
    const len = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.max(1, Math.ceil(len))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const cx = x0 + (x1 - x0) * t
      const cy = y0 + (y1 - y0) * t
      const w = limb.w0 + (limb.w1 - limb.w0) * ((s + t) / segments)
      const r = Math.max(w / 2, 0.5)

      if (r <= 0.6) {
        best.set(Math.round(cy) * 1024 + Math.round(cx), { nx: 0, ny: 0, m: 0 })
        continue
      }

      const minX = Math.floor(cx - r)
      const maxX = Math.ceil(cx + r)
      const minY = Math.floor(cy - r)
      const maxY = Math.ceil(cy + r)
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const dx = px - cx
          const dy = py - cy
          const dist = Math.hypot(dx, dy)
          if (dist > r) continue
          const m = dist / r
          const key = py * 1024 + px
          const prev = best.get(key)
          if (!prev || m < prev.m) best.set(key, { nx: dx / r, ny: dy / r, m })
        }
      }
    }
  }

  for (const [key, v] of best) {
    const px = key % 1024
    const py = Math.floor(key / 1024)
    const light = -(v.nx + v.ny) / 1.414
    let ch = colors.base
    if (light > 0.52) ch = colors.light
    else if (light > 0.12) ch = colors.lit
    else if (light < -0.5) ch = colors.shade
    buildingSet(grid, px, py, ch)
  }
}

/** Break up flat bark with cracks and a little moss on the shaded side. */
function weatherBark(grid: string[][]): void {
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y]
    if (!row) continue
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch !== 't' && ch !== 'k' && ch !== 'T' && ch !== 'K') continue
      const n = cellNoise(x, y, 31)
      if (ch === 't' && n === 0) row[x] = 'T'
      else if (ch === 't' && n === 1) row[x] = 'k'
      else if (ch === 'k' && n === 2) row[x] = 'K'
      else if (ch === 'T' && n === 3) row[x] = 't'
      else if (ch === 'T' && cellNoise(x, y, 9) === 0) row[x] = 'm'
      else if (ch === 'T' && cellNoise(x, y, 13) === 1) row[x] = 'M'
    }
  }
}

/* ------------------------------------------------------------------ */
/* Haunted trees                                                      */
/* ------------------------------------------------------------------ */

const TREE_W = 96
const TREE_H = 128

interface TreeKnot {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
}

interface MossStrand {
  readonly x: number
  readonly y: number
  readonly len: number
}

interface TreeSpec {
  readonly trunk: Limb
  readonly roots: readonly Limb[]
  readonly branches: readonly Limb[]
  readonly claws: readonly Limb[]
  readonly burls: readonly Limb[]
  readonly knot: TreeKnot
  readonly moss: readonly MossStrand[]
  readonly shadow: readonly [number, number]
}

/** Horizontal sway, fixed at the base and growing toward the crown. */
function bendAt(x: number, y: number, lean: number): number {
  const t = Math.max(0, 1 - y / (TREE_H - 1))
  return lean * 2.6 * Math.pow(t, 1.5)
}

function drawKnot(grid: string[][], knot: TreeKnot, bend: BendFn): void {
  const cx = Math.round(knot.x + bend(knot.x, knot.y))
  const cy = knot.y

  // Raised rim: bark shade on the lower right, light on the upper left.
  for (let y = cy - knot.ry - 2; y <= cy + knot.ry + 2; y++) {
    for (let x = cx - knot.rx - 2; x <= cx + knot.rx + 2; x++) {
      const outer = ((x - cx) / (knot.rx + 1.6)) ** 2 + ((y - cy) / (knot.ry + 1.6)) ** 2
      const inner = ((x - cx) / knot.rx) ** 2 + ((y - cy) / knot.ry) ** 2
      if (outer <= 1 && inner > 1) {
        const light = -((x - cx) / knot.rx + (y - cy) / knot.ry) / 1.414
        buildingSet(grid, x, y, light > 0.2 ? 'k' : 'T')
      }
    }
  }

  // Hollow.
  for (let y = cy - knot.ry; y <= cy + knot.ry; y++) {
    for (let x = cx - knot.rx; x <= cx + knot.rx; x++) {
      const d = ((x - cx) / knot.rx) ** 2 + ((y - cy) / knot.ry) ** 2
      if (d <= 1) buildingSet(grid, x, y, 'n')
    }
  }

  // Faint ember eyes: two pixels wide, one bright pixel each.
  const ey = cy - 1
  for (const ex of [cx - 3, cx + 2]) {
    buildingSet(grid, ex, ey, 'E')
    buildingSet(grid, ex + 1, ey, 'e')
    buildingSet(grid, ex, ey + 1, 'e')
    buildingSet(grid, ex + 1, ey + 1, 'e')
  }
}

function drawMoss(grid: string[][], strand: MossStrand, lean: number): void {
  const ax = Math.round(strand.x + bendAt(strand.x, strand.y, lean))
  const ay = strand.y

  // Clump where the moss takes hold on the branch.
  for (let dy = -1; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue
      const ch = dx < 0 && dy < 1 ? 'M' : dx > 0 ? 'm' : 'M'
      buildingSet(grid, ax + dx, ay + dy, ch)
    }
  }

  // Strand, swaying more toward its tip.
  for (let i = 0; i < strand.len; i++) {
    const y = ay + i
    if (y >= grid.length) break
    const t = i / Math.max(strand.len - 1, 1)
    const sway = lean * 1.5 * t + Math.sin(i * 0.55 + strand.x) * 0.8 * t
    const x = Math.round(ax + sway)
    const thin = i > strand.len - 3
    buildingSet(grid, x, y, i % 7 === 0 ? 'L' : 'M')
    if (!thin) buildingSet(grid, x + 1, y, 'm')
    if (i > 2 && i % 6 === 4) {
      buildingSet(grid, x - 1, y, 'L')
      buildingSet(grid, x - 1, y + 1, 'm')
    }
  }
}

function drawGroundShadow(grid: string[][], span: readonly [number, number]): void {
  const [x0, x1] = span
  const cx = (x0 + x1) / 2
  const rx = (x1 - x0) / 2
  for (let y = TREE_H - 2; y < TREE_H; y++) {
    const t = y - (TREE_H - 2)
    const half = rx * (0.72 + 0.28 * t)
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const row = grid[y]
      if (row && row[x] === '.') row[x] = 's'
    }
  }
}

function composeHauntedTree(spec: TreeSpec, lean: number): PixelFrame {
  const grid = emptyBuildingGrid(TREE_W, TREE_H)
  const bend: BendFn = (x, y) => bendAt(x, y, lean)

  for (const root of spec.roots) drawLimb(grid, root, bend)
  drawLimb(grid, spec.trunk, bend)
  for (const burl of spec.burls) drawLimb(grid, burl, bend)
  for (const branch of spec.branches) drawLimb(grid, branch, bend)
  for (const claw of spec.claws) drawLimb(grid, claw, bend)

  weatherBark(grid)
  drawKnot(grid, spec.knot, bend)
  outlineSilhouette(grid)
  for (const strand of spec.moss) drawMoss(grid, strand, lean)
  drawGroundShadow(grid, spec.shadow)

  return grid.map((row) => row.join(''))
}

/* Variant A: tall, leaning left, high crown. */
const TREE_A: TreeSpec = {
  trunk: {
    pts: [[46, 127], [44, 118], [49, 108], [43, 98], [48, 88], [44, 78], [49, 68], [45, 58], [50, 50]],
    w0: 20,
    w1: 8,
  },
  roots: [
    { pts: [[46, 127], [36, 127], [28, 125], [22, 125]], w0: 8, w1: 2 },
    { pts: [[46, 127], [58, 127], [66, 125], [72, 126]], w0: 8, w1: 2 },
    { pts: [[45, 127], [40, 127], [36, 126]], w0: 4, w1: 2 },
  ],
  branches: [
    { pts: [[45, 100], [34, 96], [24, 90], [16, 82], [10, 72]], w0: 7, w1: 2 },
    { pts: [[47, 76], [36, 68], [26, 58], [18, 46], [12, 34]], w0: 6, w1: 2 },
    { pts: [[47, 90], [58, 84], [70, 76], [80, 66]], w0: 6, w1: 2 },
    { pts: [[47, 70], [58, 60], [68, 48], [76, 36]], w0: 5, w1: 2 },
    { pts: [[49, 50], [52, 40], [50, 30], [54, 20]], w0: 5, w1: 1 },
    { pts: [[44, 110], [34, 108], [28, 104]], w0: 3, w1: 1 },
  ],
  claws: [
    { pts: [[10, 72], [6, 68], [5, 62]], w0: 2, w1: 1 },
    { pts: [[10, 72], [13, 66], [12, 60]], w0: 2, w1: 1 },
    { pts: [[10, 72], [4, 76], [2, 80]], w0: 2, w1: 1 },
    { pts: [[12, 34], [8, 28], [7, 22]], w0: 2, w1: 1 },
    { pts: [[12, 34], [15, 26], [14, 20]], w0: 2, w1: 1 },
    { pts: [[12, 34], [19, 30], [22, 24]], w0: 2, w1: 1 },
    { pts: [[80, 66], [85, 60], [86, 54]], w0: 2, w1: 1 },
    { pts: [[80, 66], [77, 58], [78, 52]], w0: 2, w1: 1 },
    { pts: [[80, 66], [88, 62], [92, 58]], w0: 2, w1: 1 },
    { pts: [[76, 36], [80, 30], [81, 24]], w0: 2, w1: 1 },
    { pts: [[76, 36], [72, 28], [73, 22]], w0: 2, w1: 1 },
    { pts: [[76, 36], [84, 32], [88, 26]], w0: 2, w1: 1 },
    { pts: [[54, 20], [50, 14], [49, 8]], w0: 2, w1: 1 },
    { pts: [[54, 20], [58, 14], [59, 8]], w0: 2, w1: 1 },
    { pts: [[54, 20], [62, 16], [66, 10]], w0: 2, w1: 1 },
  ],
  burls: [
    { pts: [[42, 112], [42, 112]], w0: 7, w1: 7 },
    { pts: [[50, 84], [50, 84]], w0: 6, w1: 6 },
    { pts: [[44, 74], [44, 74]], w0: 5, w1: 5 },
  ],
  knot: { x: 45, y: 92, rx: 4, ry: 6 },
  moss: [
    { x: 31, y: 63, len: 14 },
    { x: 20, y: 86, len: 10 },
    { x: 74, y: 72, len: 16 },
    { x: 64, y: 80, len: 9 },
    { x: 40, y: 104, len: 12 },
    { x: 51, y: 35, len: 8 },
    { x: 13, y: 77, len: 7 },
    { x: 31, y: 106, len: 6 },
    { x: 24, y: 90, len: 12 },
    { x: 68, y: 48, len: 10 },
    { x: 18, y: 46, len: 9 },
    { x: 58, y: 60, len: 8 },
  ],
  shadow: [18, 74],
}

/* Variant B: twin forked trunk, two crowns leaning apart. */
const TREE_B: TreeSpec = {
  trunk: {
    pts: [[50, 127], [52, 116], [49, 106], [51, 98]],
    w0: 19,
    w1: 12,
  },
  roots: [
    { pts: [[50, 127], [38, 127], [30, 125], [24, 126]], w0: 8, w1: 2 },
    { pts: [[50, 127], [62, 127], [70, 125], [76, 126]], w0: 8, w1: 2 },
    { pts: [[51, 127], [56, 127], [60, 126]], w0: 4, w1: 2 },
  ],
  branches: [
    // Twin forks splitting from the trunk top.
    { pts: [[51, 98], [45, 88], [40, 76], [42, 64], [38, 54]], w0: 9, w1: 5 },
    { pts: [[51, 98], [58, 90], [62, 78], [60, 66], [64, 56]], w0: 9, w1: 5 },
    // Left crown.
    { pts: [[40, 76], [28, 72], [18, 64], [10, 54]], w0: 5, w1: 2 },
    { pts: [[42, 64], [30, 56], [20, 46], [14, 36]], w0: 5, w1: 2 },
    { pts: [[38, 54], [34, 42], [36, 30], [32, 20]], w0: 4, w1: 1 },
    // Right crown.
    { pts: [[62, 78], [74, 72], [84, 62]], w0: 5, w1: 2 },
    { pts: [[60, 66], [72, 58], [80, 46]], w0: 4, w1: 2 },
    { pts: [[64, 56], [68, 44], [66, 32], [70, 22]], w0: 4, w1: 1 },
    // Stub.
    { pts: [[52, 114], [62, 112], [68, 108]], w0: 3, w1: 1 },
  ],
  claws: [
    { pts: [[10, 54], [6, 48], [5, 42]], w0: 2, w1: 1 },
    { pts: [[10, 54], [13, 46], [12, 40]], w0: 2, w1: 1 },
    { pts: [[10, 54], [4, 58], [2, 62]], w0: 2, w1: 1 },
    { pts: [[14, 36], [10, 30], [9, 24]], w0: 2, w1: 1 },
    { pts: [[14, 36], [17, 28], [16, 22]], w0: 2, w1: 1 },
    { pts: [[14, 36], [21, 32], [24, 26]], w0: 2, w1: 1 },
    { pts: [[32, 20], [28, 14], [27, 8]], w0: 2, w1: 1 },
    { pts: [[32, 20], [36, 14], [37, 8]], w0: 2, w1: 1 },
    { pts: [[32, 20], [40, 16], [44, 10]], w0: 2, w1: 1 },
    { pts: [[84, 62], [88, 56], [89, 50]], w0: 2, w1: 1 },
    { pts: [[84, 62], [81, 54], [82, 48]], w0: 2, w1: 1 },
    { pts: [[84, 62], [90, 58], [93, 52]], w0: 2, w1: 1 },
    { pts: [[80, 46], [84, 40], [85, 34]], w0: 2, w1: 1 },
    { pts: [[80, 46], [76, 38], [77, 32]], w0: 2, w1: 1 },
    { pts: [[80, 46], [88, 42], [91, 36]], w0: 2, w1: 1 },
    { pts: [[70, 22], [66, 16], [65, 10]], w0: 2, w1: 1 },
    { pts: [[70, 22], [74, 16], [75, 10]], w0: 2, w1: 1 },
    { pts: [[70, 22], [78, 18], [82, 12]], w0: 2, w1: 1 },
  ],
  burls: [
    { pts: [[54, 118], [54, 118]], w0: 7, w1: 7 },
    { pts: [[47, 110], [47, 110]], w0: 6, w1: 6 },
    { pts: [[56, 92], [56, 92]], w0: 5, w1: 5 },
  ],
  knot: { x: 50, y: 108, rx: 4, ry: 6 },
  moss: [
    { x: 44, y: 82, len: 14 },
    { x: 58, y: 84, len: 12 },
    { x: 34, y: 74, len: 16 },
    { x: 68, y: 75, len: 15 },
    { x: 24, y: 50, len: 10 },
    { x: 76, y: 52, len: 9 },
    { x: 46, y: 112, len: 11 },
    { x: 35, y: 36, len: 8 },
    { x: 67, y: 36, len: 7 },
  ],
  shadow: [22, 78],
}

/* Variant C: massive squat trunk, low wide crown. */
const TREE_C: TreeSpec = {
  trunk: {
    pts: [[44, 127], [41, 116], [46, 104], [42, 92], [45, 80], [43, 70]],
    w0: 26,
    w1: 12,
  },
  roots: [
    { pts: [[44, 127], [28, 127], [20, 124], [14, 125]], w0: 10, w1: 2 },
    { pts: [[44, 127], [60, 127], [68, 124], [74, 125]], w0: 10, w1: 2 },
    { pts: [[43, 127], [38, 127], [34, 126]], w0: 5, w1: 2 },
  ],
  branches: [
    { pts: [[43, 100], [28, 96], [14, 88], [4, 76]], w0: 9, w1: 2 },
    { pts: [[44, 82], [30, 74], [18, 64], [8, 52]], w0: 7, w1: 2 },
    { pts: [[45, 96], [60, 92], [74, 84], [88, 72]], w0: 9, w1: 2 },
    { pts: [[44, 78], [58, 70], [70, 58], [80, 46]], w0: 7, w1: 2 },
    { pts: [[43, 70], [46, 58], [42, 46], [46, 36]], w0: 6, w1: 1 },
    { pts: [[42, 112], [30, 110], [24, 106]], w0: 3, w1: 1 },
  ],
  claws: [
    { pts: [[4, 76], [1, 70], [1, 64]], w0: 2, w1: 1 },
    { pts: [[4, 76], [7, 68], [6, 62]], w0: 2, w1: 1 },
    { pts: [[4, 76], [2, 82], [1, 86]], w0: 2, w1: 1 },
    { pts: [[8, 52], [4, 46], [3, 40]], w0: 2, w1: 1 },
    { pts: [[8, 52], [11, 44], [10, 38]], w0: 2, w1: 1 },
    { pts: [[8, 52], [15, 48], [18, 42]], w0: 2, w1: 1 },
    { pts: [[88, 72], [92, 66], [93, 60]], w0: 2, w1: 1 },
    { pts: [[88, 72], [85, 64], [86, 58]], w0: 2, w1: 1 },
    { pts: [[88, 72], [94, 68], [95, 64]], w0: 2, w1: 1 },
    { pts: [[80, 46], [84, 40], [85, 34]], w0: 2, w1: 1 },
    { pts: [[80, 46], [76, 38], [77, 32]], w0: 2, w1: 1 },
    { pts: [[80, 46], [88, 42], [91, 36]], w0: 2, w1: 1 },
    { pts: [[46, 36], [42, 30], [41, 24]], w0: 2, w1: 1 },
    { pts: [[46, 36], [50, 30], [51, 24]], w0: 2, w1: 1 },
    { pts: [[46, 36], [54, 32], [57, 26]], w0: 2, w1: 1 },
  ],
  burls: [
    { pts: [[40, 120], [40, 120]], w0: 9, w1: 9 },
    { pts: [[47, 100], [47, 100]], w0: 7, w1: 7 },
    { pts: [[42, 86], [42, 86]], w0: 6, w1: 6 },
  ],
  knot: { x: 44, y: 92, rx: 5, ry: 7 },
  moss: [
    { x: 28, y: 96, len: 15 },
    { x: 60, y: 92, len: 14 },
    { x: 30, y: 74, len: 16 },
    { x: 58, y: 70, len: 13 },
    { x: 18, y: 64, len: 10 },
    { x: 70, y: 58, len: 9 },
    { x: 38, y: 108, len: 12 },
    { x: 46, y: 58, len: 8 },
    { x: 74, y: 84, len: 7 },
  ],
  shadow: [12, 78],
}

/* ------------------------------------------------------------------ */
/* Haunted bush                                                       */
/* ------------------------------------------------------------------ */

const BUSH_BODY: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '............kkkk..kkkk..........',
  '...........kkkkkkkkkkk..........',
  '..........kttttttttTTT..........',
  '.........ktttttttttTTTT.........',
  '........kttMttttttttTTTT........',
  '.......kttMMttttttttTTTTT.......',
  '......kttLMMttttttttTTTTT.......',
  '.....kttMMttttttttttTTTTT.......',
  '....kttMttttttttttttTTTTTT......',
  '...kttttttttttttttttTTTTTT......',
  '...ktttttttttttttttttTTTTT......',
  '..kttttttttttttttttttTTTTTT.....',
  '..ktttttttttttttttttttTTTTT.....',
  '..ktttttttttttttttttttTTTTTT....',
  '.kttttttttttttttttttttTTTTTT....',
  '.ktttttttttttttttttttttTTTTTT...',
  '.ktttttttttttttttttttttTTTTTT...',
  '..ktttttttttttttttttttTTTTTT....',
  '..ktttttttttttttttttttTTTTT.....',
  '...ktttttttttttttttttTTTTT......',
  '....ktttttttttttttttTTTTT.......',
  '.....ktttttttttttttTTTTT........',
  '......ktttttttttttTTTTT.........',
  '.......ktttttttttTTTTT..........',
  '........ktttttttTTTTT...........',
  '.........ktttttTTTTT............',
  '..........ktttTTTTT.............',
  '.......ssssssssssssssssss.......',
]

function composeHauntedBush(): PixelFrame {
  const grid = BUSH_BODY.map((row) => row.split(''))
  outlineSilhouette(grid)

  // Thorns sit on top of the outlined body so their lit cores survive.
  const thorns: readonly Limb[] = [
    { pts: [[12, 10], [9, 5]], w0: 3, w1: 1 },
    { pts: [[16, 9], [16, 4]], w0: 3, w1: 1 },
    { pts: [[21, 10], [24, 5]], w0: 3, w1: 1 },
    { pts: [[13, 8], [11, 4]], w0: 3, w1: 1 },
    { pts: [[5, 17], [2, 13]], w0: 3, w1: 1 },
    { pts: [[4, 24], [1, 21]], w0: 3, w1: 1 },
    { pts: [[28, 18], [31, 14]], w0: 3, w1: 1 },
    { pts: [[27, 24], [31, 21]], w0: 3, w1: 1 },
  ]
  for (const thorn of thorns) drawLimb(grid, thorn, NO_BEND, THORN)

  // Mossy growth breaking up the silhouette.
  const clumps: readonly Limb[] = [
    { pts: [[9, 12], [9, 12]], w0: 5, w1: 5 },
    { pts: [[23, 13], [23, 13]], w0: 4, w1: 4 },
    { pts: [[6, 20], [6, 20]], w0: 4, w1: 4 },
  ]
  for (const clump of clumps) drawLimb(grid, clump, NO_BEND, MOSS)

  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Hanging vines                                                      */
/* ------------------------------------------------------------------ */

function composeHangingVines(): PixelFrame {
  const W = 32
  const H = 64
  const grid = emptyBuildingGrid(W, H)
  const vines = [
    { x: 7, len: 64, phase: 0.4 },
    { x: 16, len: 52, phase: 2.1 },
    { x: 25, len: 42, phase: 4.0 },
  ]

  for (const vine of vines) {
    // Bark cap where the vine grips the branch above the frame.
    for (let x = vine.x - 2; x <= vine.x + 2; x++) {
      buildingSet(grid, x, 0, x === vine.x - 2 ? 'k' : 't')
      buildingSet(grid, x, 1, 'T')
    }

    for (let i = 2; i < vine.len; i++) {
      const y = i
      const sway = Math.sin(i * 0.14 + vine.phase) * 2.2
      const x = Math.round(vine.x + sway)
      const thin = i > vine.len - 4
      buildingSet(grid, x, y, i % 7 === 0 ? 'l' : 'V')
      if (!thin) buildingSet(grid, x + 1, y, 'v')

      // Small leaves alternating sides, with a lit upper edge.
      if (i > 4 && i % 6 === 2) {
        const side = Math.floor(i / 6) % 2 === 0 ? -1 : 1
        const lx = side < 0 ? x - 2 : x + 2
        buildingSet(grid, lx, y, 'l')
        buildingSet(grid, lx + side, y, 'V')
        buildingSet(grid, lx, y + 1, 'V')
        buildingSet(grid, lx + side, y + 1, 'v')
        buildingSet(grid, lx - side, y, 'v')
      }
    }
  }

  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Skull pile                                                         */
/* ------------------------------------------------------------------ */

interface SkullSpec {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
}

function drawSkull(grid: string[][], skull: SkullSpec): void {
  const { x: cx, y: cy, rx, ry } = skull
  const mask = new Map<number, { nx: number; ny: number }>()

  // Cranium.
  for (let y = cy - ry; y <= cy + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const nx = (x - cx) / rx
      const ny = (y - cy) / ry
      if (nx * nx + ny * ny <= 1) mask.set(y * 1024 + x, { nx, ny })
    }
  }

  // Jaw block under the cranium, corners rounded off.
  const jw = Math.max(2, Math.round(rx * 0.62))
  const jy0 = cy + Math.round(ry * 0.55)
  const jy1 = cy + ry + Math.max(1, Math.round(ry * 0.35))
  for (let y = jy0; y <= jy1; y++) {
    for (let x = cx - jw; x <= cx + jw; x++) {
      if (y === jy1 && (x === cx - jw || x === cx + jw)) continue
      mask.set(y * 1024 + x, { nx: (x - cx) / jw, ny: (y - cy) / (ry + 2) })
    }
  }

  // Bone with top-left light.
  for (const [key, v] of mask) {
    const x = key % 1024
    const y = Math.floor(key / 1024)
    const light = -(v.nx + v.ny) / 1.414
    buildingSet(grid, x, y, light > 0.4 ? 'B' : light < -0.35 ? 'd' : 'b')
  }

  // Eye sockets: two dark blocks, symmetric about the centre.
  const ex = Math.max(1, Math.round(rx * 0.42))
  const ey = cy - Math.round(ry * 0.12)
  for (const sx of [cx - ex, cx + ex]) {
    const x0 = sx < cx ? sx - 1 : sx
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) buildingSet(grid, x0 + dx, ey + dy, 'n')
    }
  }

  // Nasal cavity.
  const ny = cy + Math.round(ry * 0.42)
  buildingSet(grid, cx, ny, 'n')
  buildingSet(grid, cx - 1, ny + 1, 'n')
  buildingSet(grid, cx + 1, ny + 1, 'n')

  // Mouth line and teeth.
  buildingRun(grid, cx - jw + 1, cx + jw - 1, jy0 + 1, 'n')
  for (let x = cx - jw + 1; x <= cx + jw - 1; x += 2) {
    buildingSet(grid, x, jy0 + 2, 'd')
  }

  // Outline the skull silhouette.
  const solid = (x: number, y: number): boolean => mask.has(y * 1024 + x)
  for (const key of mask.keys()) {
    const x = key % 1024
    const y = Math.floor(key / 1024)
    if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) {
      buildingSet(grid, x, y, 'o')
    }
  }
}

function drawBone(grid: string[][], pts: readonly Pt[]): void {
  drawLimb(grid, { pts, w0: 2, w1: 2 }, NO_BEND, BONE)
  const first = pts[0]
  const last = pts[pts.length - 1]
  if (!first || !last) return
  for (const [x, y] of [first, last]) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1) continue
        buildingSet(grid, x + dx, y + dy, dx < 0 || dy < 0 ? 'B' : 'd')
      }
    }
  }
}

function composeSkullPile(): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  // Ground shadow on the base rows.
  for (let y = 30; y < 32; y++) {
    const half = y === 30 ? 12 : 14
    for (let x = 16 - half; x <= 16 + half; x++) buildingSet(grid, x, y, 's')
  }

  // Bones under the pile.
  drawBone(grid, [[3, 29], [9, 27], [16, 29], [23, 27], [29, 29]])
  drawBone(grid, [[7, 31], [13, 29]])
  drawBone(grid, [[19, 31], [26, 29]])

  // Skulls, biggest at the back.
  drawSkull(grid, { x: 17, y: 18, rx: 6, ry: 6 })
  drawSkull(grid, { x: 8, y: 24, rx: 4, ry: 4 })
  drawSkull(grid, { x: 24, y: 23, rx: 4, ry: 4 })

  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Mist                                                               */
/* ------------------------------------------------------------------ */

function hash01(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = hash01(ix, iy, seed)
  const b = hash01(ix + 1, iy, seed)
  const c = hash01(ix, iy + 1, seed)
  const d = hash01(ix + 1, iy + 1, seed)
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy
}

const BAYER: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

function composeMist(seed: number): PixelFrame {
  const W = 64
  const H = 64
  const grid = emptyBuildingGrid(W, H)
  const levels = ['', 'c', 'C', 'w']

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const nx = (x - 31.5) / 34
      const ny = (y - 36) / 32
      const radial = Math.max(0, 1 - Math.hypot(nx, ny))
      const fall = Math.min(1, radial * 1.7)
      const n =
        smoothNoise(x * 0.11, y * 0.11, seed) * 0.62 +
        smoothNoise(x * 0.23, y * 0.23, seed + 11) * 0.38
      const v = Math.max(0, Math.min(1, (n - 0.28) * 1.9)) * fall
      const q = v * 3.6
      const base = Math.floor(q)
      const frac = q - base
      const b = (BAYER[y % 4]?.[x % 4] ?? 0) / 16
      const idx = Math.min(3, base + (frac > b ? 1 : 0))
      if (idx > 0) buildingSet(grid, x, y, levels[idx] ?? 'c')
    }
  }

  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const hauntedJungleSprites: Record<string, PixelSprite> = {
  hauntedTreeA: {
    palette: JUNGLE_PALETTE,
    frames: [composeHauntedTree(TREE_A, 0), composeHauntedTree(TREE_A, 1), composeHauntedTree(TREE_A, -1)],
    frameMs: 820,
  },
  hauntedTreeB: {
    palette: JUNGLE_PALETTE,
    frames: [composeHauntedTree(TREE_B, 0), composeHauntedTree(TREE_B, 1), composeHauntedTree(TREE_B, -1)],
    frameMs: 760,
  },
  hauntedTreeC: {
    palette: JUNGLE_PALETTE,
    frames: [composeHauntedTree(TREE_C, 0), composeHauntedTree(TREE_C, 1), composeHauntedTree(TREE_C, -1)],
    frameMs: 880,
  },
  hauntedBush: { palette: JUNGLE_PALETTE, frames: [composeHauntedBush()], frameMs: 1000 },
  hangingVines: { palette: JUNGLE_PALETTE, frames: [composeHangingVines()], frameMs: 1000 },
  skullPile: { palette: JUNGLE_PALETTE, frames: [composeSkullPile()], frameMs: 1000 },
  mistPatch: { palette: JUNGLE_PALETTE, frames: [composeMist(3), composeMist(17)], frameMs: 1400 },
}
