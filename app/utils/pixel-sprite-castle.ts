/**
 * Castle grounds for Willow Hollow.
 *
 * Grids and palette:
 * - Wall pieces: 32x32 cells. `wallH` is 32x22 (the stoneWall height) and
 *   `wallV` plus the vertical ends are 22x32 (the stoneWallVertical
 *   footprint). `wallPillar`, the four corners, the four T pieces,
 *   `wallCross`, and the horizontal ends are 32x32.
 * - `gatehouse` 64x96 (2x3 tiles), `tower` 32x64 (1x2 tiles), `keep`
 *   96x128 (3x4 tiles).
 * - One shared 14-color palette: weathered stone in six values, two moss
 *   greens, banner red and light, gold, and slate roof and light.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in the shared palette; '.' is
 *   transparent. Hard pixels only, no anti-aliasing.
 * - Light falls from the top left; shade piles into the bottom right. The
 *   shared outline is #2a2431.
 * - Wall joins use a 4-bit orthogonal mask: N=1, E=2, S=4, W=8. A tile
 *   reads its four neighbours and keys `castleWallByMask[mask]`.
 * - Joining edges are edge-neutral: no outline, and the stone courses run
 *   to the edge so adjacent tiles merge. Open edges carry battlements and
 *   an outline. Moss gathers at every base.
 * - Layout: towers break long straight runs, the gatehouse faces the
 *   approach, and the keep sits off-centre so the courtyard reads as
 *   negative space between the pieces.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingSet, cellNoise, emptyBuildingGrid } from '~/utils/pixel-sprite-compose'

const OUTLINE = '#2a2431'

const CASTLE_PALETTE: PixelPalette = {
  o: OUTLINE, // shared outline
  L: '#d6cfbc', // sunlit stone
  l: '#b8b09c', // stone light
  m: '#948c7a', // stone mid
  s: '#726b5d', // stone shade
  d: '#544e44', // stone deep
  D: '#38342e', // mortar and dark openings
  g: '#5c7a43', // moss base
  G: '#86a45c', // moss light
  b: '#9a3f36', // banner red
  B: '#c25a48', // banner light
  y: '#d9b45a', // gold
  r: '#4a5568', // roof slate
  R: '#6b7890', // roof light
}

type WallSide = 'N' | 'E' | 'S' | 'W'

const WALL_BITS: Readonly<Record<WallSide, number>> = { N: 1, E: 2, S: 4, W: 8 }

interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** One stone pixel: staggered courses, lit top-left, shaded bottom-right. */
function stoneChar(x: number, y: number, seed: number): string {
  const course = Math.floor(y / 4)
  const row = y % 4
  const joint = (x + (course % 2) * 4) % 8
  if (row === 0 || joint === 0) return 'd'
  if (joint === 1 || row === 1) return 'l'
  if (joint === 7 || row === 3) return 's'
  const noise = cellNoise(x, y, seed)
  if (noise === 0) return 'l'
  if (noise === 1) return 's'
  return 'm'
}

function fillStone(grid: string[][], rects: readonly Rect[], seed: number, yOffset = 0): void {
  for (const rect of rects) {
    for (let y = rect.y0; y <= rect.y1; y++) {
      for (let x = rect.x0; x <= rect.x1; x++) {
        buildingSet(grid, x, y, stoneChar(x, y + yOffset, seed))
      }
    }
  }
}

/** A lit wall walk: two light rows over a dark seam. */
function drawWalk(grid: string[][], x0: number, x1: number, y: number): void {
  for (let x = x0; x <= x1; x++) {
    buildingSet(grid, x, y, cellNoise(x, y, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, x, y + 1, cellNoise(x, y + 1, 3) === 0 ? 'm' : 'l')
    buildingSet(grid, x, y + 2, 'd')
  }
}

/**
 * Crenellations along a horizontal top edge. Merlons are five pixels wide
 * with three-pixel gaps; `clearGaps` cuts the gaps out of an existing mass
 * for an end cap, while the default leaves already-empty sky alone.
 */
function drawMerlons(
  grid: string[][],
  x0: number,
  x1: number,
  yTop: number,
  yBottom: number,
  clearGaps = false
): void {
  for (let x = x0; x <= x1; x++) {
    const local = x - x0
    const merlon = local % 8 < 5
    if (!merlon) {
      if (clearGaps) {
        for (let y = yTop; y <= yBottom; y++) buildingSet(grid, x, y, '.')
      }
      continue
    }
    for (let y = yTop; y <= yBottom; y++) {
      buildingSet(grid, x, y, stoneChar(x, y, 5))
    }
    buildingSet(grid, x, yTop, cellNoise(x, yTop, 2) === 0 ? 'L' : 'l')
    buildingSet(grid, x, yBottom, 's')
  }
}

/** The lit capstone band and dark seam down one side of a vertical run. */
function drawVerticalCap(grid: string[][], x0: number, x1: number, side: 'W' | 'E'): void {
  const outer = side === 'W' ? x0 : x1
  const inner = side === 'W' ? x0 + 1 : x1 - 1
  const seam = side === 'W' ? x0 + 2 : x1 - 2
  for (let y = 0; y <= 31; y++) {
    buildingSet(grid, outer, y, cellNoise(outer, y, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, inner, y, cellNoise(inner, y, 3) === 0 ? 'm' : 'l')
    buildingSet(grid, seam, y, 'd')
  }
}

/** Notches in a vertical capstone band, reading as merlon gaps. */
function drawCapNotches(grid: string[][], x: number, y0: number, y1: number, side: 'W' | 'E'): void {
  const inner = side === 'W' ? x + 1 : x - 1
  for (let y = y0; y <= y1; y++) {
    const local = y - y0
    if (local % 8 < 5) continue
    buildingSet(grid, x, y, '.')
    buildingSet(grid, inner, y, 'd')
  }
}

/** Dark contact line and moss tufts along a base row. */
function drawBaseAt(
  grid: string[][],
  x0: number,
  x1: number,
  yBase: number,
  joiningS: boolean,
  seed: number
): void {
  for (let x = x0; x <= x1; x++) {
    if (!joiningS) {
      buildingSet(grid, x, yBase, 'D')
      buildingSet(grid, x, yBase - 1, cellNoise(x, yBase - 1, 3) === 0 ? 'D' : 'd')
    }
    const tuft = cellNoise(x, yBase - 2, 7)
    if (tuft === 0) {
      buildingSet(grid, x, yBase - 1, 'g')
      buildingSet(grid, x, yBase - 2, 'G')
    } else if (tuft === 1) {
      buildingSet(grid, x, yBase - 2, 'g')
    }
  }
}

/** A narrow dark arrow slit with a stone lintel and sill. */
function drawArrowSlit(grid: string[][], cx: number, y0: number): void {
  for (let y = y0; y <= y0 + 5; y++) {
    buildingSet(grid, cx, y, 'D')
    buildingSet(grid, cx + 1, y, 'D')
  }
  buildingSet(grid, cx - 1, y0 - 1, 'd')
  buildingSet(grid, cx + 2, y0 - 1, 'd')
  buildingSet(grid, cx - 1, y0 + 6, 'd')
  buildingSet(grid, cx + 2, y0 + 6, 'd')
}

/**
 * One-pixel outline around every open silhouette edge. Joining sides are
 * treated as solid out of bounds, so a run never grows a seam.
 */
function outlineWall(grid: string[][], joining: ReadonlySet<WallSide>): void {
  const height = grid.length
  const width = grid[0]?.length ?? 0
  const source = grid.map((row) => row.slice())
  const solid = (x: number, y: number): boolean => {
    if (x < 0) return joining.has('W')
    if (x >= width) return joining.has('E')
    if (y < 0) return joining.has('N')
    if (y >= height) return joining.has('S')
    return (source[y]?.[x] ?? '.') !== '.'
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((source[y]?.[x] ?? '.') === '.') continue
      if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) {
        buildingSet(grid, x, y, 'o')
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Wall system                                                        */
/* ------------------------------------------------------------------ */

/** A lone pier: a square wall stub with crenellations on all four sides. */
function composePillarFrame(): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)
  const rect: Rect = { x0: 8, y0: 10, x1: 23, y1: 31 }
  fillStone(grid, [rect], 11)
  drawWalk(grid, 8, 23, 10)
  drawMerlons(grid, 8, 23, 4, 9)
  drawCapNotches(grid, 8, 10, 29, 'W')
  drawCapNotches(grid, 23, 10, 29, 'E')
  drawArrowSlit(grid, 15, 16)
  drawBaseAt(grid, 8, 23, 31, false, 11)
  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/**
 * A straight horizontal run is its own 32x22 frame, exactly the stoneWall
 * height: six rows of merlons, a three-row walk, the stone body, and a
 * two-row mossy base. The left and right edges stay edge-neutral.
 */
function composeHorizontalWall(mask: number): PixelFrame {
  const grid = emptyBuildingGrid(32, 22)
  const hasE = (mask & WALL_BITS.E) !== 0
  const hasW = (mask & WALL_BITS.W) !== 0
  const x0 = hasW ? 0 : 5
  const x1 = hasE ? 31 : 26
  fillStone(grid, [{ x0, y0: 6, x1, y1: 21 }], 11)
  drawWalk(grid, x0, x1, 6)
  drawMerlons(grid, x0, x1, 0, 5)
  drawBaseAt(grid, x0, x1, 21, false, 11)

  const joining = new Set<WallSide>()
  if (hasE) joining.add('E')
  if (hasW) joining.add('W')
  outlineWall(grid, joining)
  return grid.map((row) => row.join(''))
}

/**
 * Compose one wall tile from its 4-bit neighbour mask. The vertical arm is
 * always the 22px stoneWallVertical column at x=5..26; the horizontal arm
 * is the 22px stoneWall band at y=10..31. Corners and T pieces are the
 * union of the two, so every piece lines up with its neighbours.
 */
function composeWall(mask: number): PixelFrame {
  if (mask === 0) return composePillarFrame()

  const hasN = (mask & WALL_BITS.N) !== 0
  const hasE = (mask & WALL_BITS.E) !== 0
  const hasS = (mask & WALL_BITS.S) !== 0
  const hasW = (mask & WALL_BITS.W) !== 0
  const vertical = hasN || hasS
  const horizontal = hasE || hasW

  if (horizontal && !vertical) return composeHorizontalWall(mask)

  const grid = emptyBuildingGrid(32, 32)
  const rects: Rect[] = []
  if (vertical) rects.push({ x0: 5, y0: 0, x1: 26, y1: 31 })
  if (horizontal) {
    rects.push({ x0: hasW ? 0 : 5, y0: 10, x1: hasE ? 31 : 26, y1: 31 })
  }
  fillStone(grid, rects, 11)

  if (horizontal) {
    drawWalk(grid, hasW ? 0 : 5, hasE ? 31 : 26, 10)
  }
  if (vertical) {
    drawVerticalCap(grid, 5, 26, 'W')
    drawVerticalCap(grid, 5, 26, 'E')
  }

  if (horizontal) {
    const x0 = hasW ? 0 : 5
    const x1 = hasE ? 31 : 26
    if (vertical) {
      if (x0 < 5) drawMerlons(grid, x0, 4, 4, 9)
      if (x1 > 26) drawMerlons(grid, 27, x1, 4, 9)
    } else {
      drawMerlons(grid, x0, x1, 4, 9)
    }
  }

  if (vertical && !hasN) {
    drawMerlons(grid, 6, 25, 0, 5, true)
  }

  if (vertical) {
    const notchStart = hasN ? 0 : 6
    const westExposed = !horizontal || !hasW
    const eastExposed = !horizontal || !hasE
    drawCapNotches(grid, 5, notchStart, westExposed ? 31 : 9, 'W')
    drawCapNotches(grid, 26, notchStart, eastExposed ? 31 : 9, 'E')
  }

  if (vertical && !horizontal) {
    drawArrowSlit(grid, 15, 14)
  }

  drawBaseAt(grid, hasW ? 0 : 5, hasE ? 31 : 26, 31, hasS, 11)

  const joining = new Set<WallSide>()
  if (hasN) joining.add('N')
  if (hasE) joining.add('E')
  if (hasS) joining.add('S')
  if (hasW) joining.add('W')
  outlineWall(grid, joining)

  const rows = grid.map((row) => row.join(''))
  if (vertical && !horizontal) return rows.map((row) => row.slice(5, 27))
  return rows
}

/* ------------------------------------------------------------------ */
/* Gatehouse                                                          */
/* ------------------------------------------------------------------ */

/** Half-width of a round arch at row `y`. */
function archHalf(y: number, radius: number, springY: number): number {
  if (y >= springY) return radius
  const dy = springY - y
  return Math.sqrt(Math.max(0, radius * radius - dy * dy))
}

/** A dark gate arch with a raised portcullis, cut into the gatehouse. */
function drawGateArch(grid: string[][]): void {
  const cx = 31.5
  const springY = 60
  const innerR = 12
  const outerR = 15

  // Dressed stone surround.
  for (let y = 45; y <= 95; y++) {
    const innerHalf = archHalf(y, innerR, springY)
    const outerHalf = archHalf(y, outerR, springY)
    const innerL = Math.round(cx - innerHalf)
    const innerRr = Math.round(cx + innerHalf)
    const outerL = Math.round(cx - outerHalf)
    const outerRr = Math.round(cx + outerHalf)
    for (let x = outerL; x <= outerRr; x++) {
      if (x >= innerL && x <= innerRr) continue
      buildingSet(grid, x, y, stoneChar(x, y, 31))
    }
  }

  // Dark passage.
  for (let y = 48; y <= 95; y++) {
    const half = archHalf(y, innerR, springY)
    const left = Math.round(cx - half)
    const right = Math.round(cx + half)
    for (let x = left; x <= right; x++) {
      buildingSet(grid, x, y, y >= 94 ? 'd' : 'D')
    }
  }

  // Inner outline ring.
  for (let y = 48; y <= 95; y++) {
    const half = archHalf(y, innerR, springY)
    const left = Math.round(cx - half)
    const right = Math.round(cx + half)
    buildingSet(grid, left, y, 'o')
    buildingSet(grid, right, y, 'o')
  }

  // Raised portcullis: iron bars in the upper half of the opening.
  for (const x of [23, 27, 31, 35, 39]) {
    for (let y = 52; y <= 65; y++) {
      const half = archHalf(y, innerR, springY)
      const left = Math.round(cx - half)
      const right = Math.round(cx + half)
      if (x < left || x > right) continue
      buildingSet(grid, x, y, y % 6 === 0 ? 's' : 'd')
      if (x - 1 >= left) buildingSet(grid, x - 1, y, 'o')
      if (x + 1 <= right) buildingSet(grid, x + 1, y, 'o')
    }
  }
  for (const y of [52, 58, 64, 66]) {
    const half = archHalf(y, innerR, springY)
    const left = Math.round(cx - half)
    const right = Math.round(cx + half)
    for (let x = left; x <= right; x++) {
      buildingSet(grid, x, y, y === 66 ? 'o' : 'd')
    }
  }
}

/** A red banner with a gold crown, hanging above the gate. */
function drawBanner(grid: string[][]): void {
  for (let y = 12; y <= 48; y++) {
    buildingSet(grid, 31, y, 'd')
    buildingSet(grid, 32, y, 's')
  }
  buildingSet(grid, 31, 11, 'y')
  buildingSet(grid, 32, 11, 'y')

  for (let x = 21; x <= 42; x++) {
    buildingSet(grid, x, 15, x === 21 || x === 42 ? 'y' : 'd')
  }

  for (let y = 16; y <= 43; y++) {
    for (let x = 22; x <= 41; x++) {
      const border = x === 22 || x === 41 || y === 16 || y === 43
      buildingSet(grid, x, y, border ? 'y' : x < 30 ? 'B' : 'b')
    }
  }

  for (let y = 44; y <= 47; y++) {
    const half = 4 - (y - 44)
    for (let x = 32 - half; x <= 31 + half; x++) {
      const border = x === 32 - half || x === 31 + half || y === 47
      buildingSet(grid, x, y, border ? 'y' : 'b')
    }
  }

  for (let x = 27; x <= 36; x++) {
    buildingSet(grid, x, 33, 'y')
    buildingSet(grid, x, 34, 'y')
  }
  for (const x of [27, 31, 36]) {
    for (let y = 28; y <= 32; y++) buildingSet(grid, x, y, 'y')
  }
  for (let x = 28; x <= 35; x++) buildingSet(grid, x, 30, 'y')

  buildingSet(grid, 25, 20, 'y')
  buildingSet(grid, 38, 20, 'y')
}

/** 64x96 gatehouse: two flanking towers, a crenellated centre, a gate. */
function composeGatehouse(): PixelFrame {
  const grid = emptyBuildingGrid(64, 96)
  const masses: Rect[] = [
    { x0: 1, y0: 0, x1: 15, y1: 95 },
    { x0: 48, y0: 0, x1: 62, y1: 95 },
    { x0: 16, y0: 10, x1: 47, y1: 95 },
  ]
  fillStone(grid, masses, 11, 2)

  // The wall line runs flush to both edges so curtain walls merge into it.
  // The +2 stone phase matches the 22px wallH courses at the join.
  for (let y = 74; y <= 95; y++) {
    buildingSet(grid, 0, y, stoneChar(0, y + 2, 11))
    buildingSet(grid, 63, y, stoneChar(63, y + 2, 11))
  }

  drawWalk(grid, 16, 47, 10)
  drawWalk(grid, 1, 15, 6)
  drawWalk(grid, 48, 62, 6)

  drawMerlons(grid, 16, 47, 4, 9)
  drawMerlons(grid, 1, 15, 0, 5)
  drawMerlons(grid, 48, 62, 0, 5)

  drawArrowSlit(grid, 6, 20)
  drawArrowSlit(grid, 56, 20)

  drawGateArch(grid)
  drawBanner(grid)

  drawBaseAt(grid, 0, 19, 95, false, 11)
  drawBaseAt(grid, 44, 63, 95, false, 11)

  outlineWall(grid, new Set<WallSide>(['E', 'W']))
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Tower                                                              */
/* ------------------------------------------------------------------ */

/** 32x64 round corner tower: crenellated drum under a conical slate cap. */
function composeTower(): PixelFrame {
  const grid = emptyBuildingGrid(32, 64)
  const body: Rect = { x0: 4, y0: 20, x1: 27, y1: 63 }
  fillStone(grid, [body], 17)

  // Round the drum: lit on the left, shaded on the right.
  for (let y = 20; y <= 63; y++) {
    for (let x = 4; x <= 27; x++) {
      const t = (x - 4) / 23
      if (t < 0.18) buildingSet(grid, x, y, cellNoise(x, y, 3) === 0 ? 'L' : 'l')
      else if (t > 0.82) buildingSet(grid, x, y, cellNoise(x, y, 3) === 0 ? 'd' : 's')
    }
  }

  drawMerlons(grid, 4, 27, 20, 27)
  for (let x = 4; x <= 27; x++) {
    const local = x - 4
    if (local % 8 >= 5) {
      for (let y = 20; y <= 27; y++) buildingSet(grid, x, y, 'd')
    }
  }

  // Conical cap, apex at the centre, base overhanging the drum.
  for (let y = 0; y <= 20; y++) {
    const half = Math.max(1, Math.round((y / 20) * 14))
    const left = 16 - half
    const right = 15 + half
    for (let x = left; x <= right; x++) {
      const t = (x - left) / Math.max(1, right - left)
      let ch = t < 0.45 ? 'R' : 'r'
      if (y % 4 === 0) ch = t < 0.45 ? 'r' : 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 1; x <= 30; x++) {
    buildingSet(grid, x, 20, 'd')
    buildingSet(grid, x, 21, 'd')
  }
  for (let y = 0; y <= 3; y++) {
    buildingSet(grid, 15, y, 'y')
    buildingSet(grid, 16, y, 'y')
  }

  drawArrowSlit(grid, 14, 36)
  drawArrowSlit(grid, 14, 48)
  drawBaseAt(grid, 4, 27, 63, false, 17)

  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Keep                                                               */
/* ------------------------------------------------------------------ */

/** A small conical slate cap for the keep's stair turret. */
function drawTurretCap(grid: string[][], x0: number, x1: number, yTop: number, yBase: number): void {
  const cx = (x0 + x1) / 2
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / (yBase - yTop)
    const half = Math.max(1, Math.round(1 + t * ((x1 - x0) / 2)))
    const left = Math.round(cx - half)
    const right = Math.round(cx + half)
    for (let x = left; x <= right; x++) {
      const side = x < cx
      let ch = side ? 'R' : 'r'
      if (y % 4 === 0) ch = side ? 'r' : 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = x0 - 2; x <= x1 + 2; x++) {
    buildingSet(grid, x, yBase, 'd')
    buildingSet(grid, x, yBase + 1, 'd')
  }
  for (let y = yTop - 2; y < yTop; y++) {
    buildingSet(grid, Math.round(cx), y, 'y')
    buildingSet(grid, Math.round(cx) + 1, y, 'y')
  }
}

/** The keep's big hip roof, with a lit left slope and shaded right slope. */
function drawKeepRoof(
  grid: string[][],
  x0: number,
  x1: number,
  yTop: number,
  yBase: number,
  ridgeX: number
): void {
  const ridgeHalf = 8
  const eaveHalf = (x1 - x0) / 2
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / (yBase - yTop)
    const half = ridgeHalf + t * (eaveHalf - ridgeHalf)
    const left = Math.round(ridgeX - half)
    const right = Math.round(ridgeX + half)
    for (let x = left; x <= right; x++) {
      const side = x < ridgeX
      let ch = side ? 'R' : 'r'
      if (y % 4 === 0) ch = side ? 'r' : 'd'
      if ((x - left) % 8 === 0) ch = side ? 'r' : 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = ridgeX - ridgeHalf; x <= ridgeX + ridgeHalf; x++) {
    buildingSet(grid, x, yTop, 'd')
    buildingSet(grid, x, yTop + 1, 's')
  }
  for (let x = x0 - 2; x <= x1 + 2; x++) {
    buildingSet(grid, x, yBase, 'd')
    buildingSet(grid, x, yBase + 1, 'd')
  }
}

/** A waving red flag on a dark pole, at the keep's peak. */
function drawFlag(grid: string[][], x: number, yTop: number, yBase: number): void {
  for (let y = yTop; y <= yBase; y++) {
    buildingSet(grid, x, y, 'd')
    buildingSet(grid, x + 1, y, 's')
  }
  buildingSet(grid, x, yTop - 1, 'y')
  buildingSet(grid, x + 1, yTop - 1, 'y')

  for (let y = yTop + 1; y <= yTop + 5; y++) {
    for (let dx = 2; dx <= 15; dx++) {
      const border = y === yTop + 1 || y === yTop + 5 || dx === 15
      buildingSet(grid, x + dx, y, border ? 'y' : dx < 8 ? 'B' : 'b')
    }
  }
  for (let y = yTop + 6; y <= yTop + 7; y++) {
    const half = 2 - (y - (yTop + 6))
    for (let dx = 2; dx <= 2 + half * 2; dx++) {
      buildingSet(grid, x + dx, y, 'b')
    }
  }
}

/** A tall narrow window: stone surround, dark glass, mullion, gold sill. */
function drawTallWindow(grid: string[][], x: number, y: number, w: number, h: number): void {
  for (let dy = -1; dy <= h; dy++) {
    for (let dx = -1; dx <= w; dx++) {
      if (dx === -1 || dx === w || dy === -1 || dy === h) {
        buildingSet(grid, x + dx, y + dy, 'd')
      }
    }
  }
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      buildingSet(grid, x + dx, y + dy, 'D')
    }
  }
  for (let dx = -1; dx <= w; dx++) {
    buildingSet(grid, x + dx, y + h, 'y')
  }
  const mid = Math.floor(w / 2)
  for (let dy = 0; dy < h; dy++) {
    buildingSet(grid, x + mid, y + dy, 'd')
  }
}

/** A dark arched door with a stone surround and a gold lintel. */
function drawKeepDoor(grid: string[][], x: number, y: number, w: number, h: number): void {
  for (let dy = 0; dy < h; dy++) {
    const arch = dy < 5 ? 5 - dy : 0
    for (let dx = arch; dx < w - arch; dx++) {
      buildingSet(grid, x + dx, y + dy, 'D')
    }
  }
  for (let dy = -1; dy <= h; dy++) {
    const arch = dy < 4 ? 4 - dy : 0
    buildingSet(grid, x + arch - 1, y + dy, 'd')
    buildingSet(grid, x + w - arch, y + dy, 'd')
  }
  for (let dx = 2; dx < w - 2; dx++) {
    buildingSet(grid, x + dx, y - 1, 'y')
  }
}

/** 96x128 keep: off-centre tower and wing, big roof, flag, tall windows. */
function composeKeep(): PixelFrame {
  const grid = emptyBuildingGrid(96, 128)
  const masses: Rect[] = [
    { x0: 2, y0: 56, x1: 15, y1: 127 },
    { x0: 12, y0: 40, x1: 60, y1: 127 },
    { x0: 56, y0: 48, x1: 90, y1: 127 },
  ]
  fillStone(grid, masses, 23)

  drawMerlons(grid, 56, 90, 48, 53)
  drawWalk(grid, 56, 90, 54)

  drawTurretCap(grid, 2, 15, 48, 64)
  drawKeepRoof(grid, 6, 66, 8, 40, 36)
  drawFlag(grid, 35, 1, 8)

  drawTallWindow(grid, 20, 56, 5, 24)
  drawTallWindow(grid, 40, 56, 5, 24)
  drawTallWindow(grid, 64, 64, 5, 20)
  drawTallWindow(grid, 76, 64, 5, 20)
  drawTallWindow(grid, 6, 72, 5, 12)

  drawKeepDoor(grid, 28, 108, 16, 19)
  drawBaseAt(grid, 2, 90, 127, false, 23)

  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

const WALL_PILLAR = composeWall(0)
const WALL_H = composeWall(10)
const WALL_V = composeWall(5)
const WALL_CORNER_NE = composeWall(3)
const WALL_CORNER_ES = composeWall(6)
const WALL_CORNER_SW = composeWall(12)
const WALL_CORNER_WN = composeWall(9)
const WALL_T_NES = composeWall(7)
const WALL_T_ESW = composeWall(14)
const WALL_T_SWN = composeWall(13)
const WALL_T_WNE = composeWall(11)
const WALL_CROSS = composeWall(15)
const WALL_END_N = composeWall(1)
const WALL_END_E = composeWall(2)
const WALL_END_S = composeWall(4)
const WALL_END_W = composeWall(8)
const GATEHOUSE = composeGatehouse()
const TOWER = composeTower()
const KEEP = composeKeep()

function wallSprite(frame: PixelFrame): PixelSprite {
  return { palette: CASTLE_PALETTE, frames: [frame], frameMs: 1000 }
}

export interface CastleSpriteBank {
  wallPillar: PixelSprite
  wallH: PixelSprite
  wallV: PixelSprite
  wallCornerNE: PixelSprite
  wallCornerES: PixelSprite
  wallCornerSW: PixelSprite
  wallCornerWN: PixelSprite
  wallT_NES: PixelSprite
  wallT_ESW: PixelSprite
  wallT_SWN: PixelSprite
  wallT_WNE: PixelSprite
  wallCross: PixelSprite
  wallEndN: PixelSprite
  wallEndE: PixelSprite
  wallEndS: PixelSprite
  wallEndW: PixelSprite
  /** The south-connected end, kept as the named default; the four directional ends cover every mask. */
  wallEnd: PixelSprite
  gatehouse: PixelSprite
  tower: PixelSprite
  keep: PixelSprite
}

export const castleSprites: CastleSpriteBank = {
  wallPillar: wallSprite(WALL_PILLAR),
  wallH: wallSprite(WALL_H),
  wallV: wallSprite(WALL_V),
  wallCornerNE: wallSprite(WALL_CORNER_NE),
  wallCornerES: wallSprite(WALL_CORNER_ES),
  wallCornerSW: wallSprite(WALL_CORNER_SW),
  wallCornerWN: wallSprite(WALL_CORNER_WN),
  wallT_NES: wallSprite(WALL_T_NES),
  wallT_ESW: wallSprite(WALL_T_ESW),
  wallT_SWN: wallSprite(WALL_T_SWN),
  wallT_WNE: wallSprite(WALL_T_WNE),
  wallCross: wallSprite(WALL_CROSS),
  wallEndN: wallSprite(WALL_END_N),
  wallEndE: wallSprite(WALL_END_E),
  wallEndS: wallSprite(WALL_END_S),
  wallEndW: wallSprite(WALL_END_W),
  wallEnd: wallSprite(WALL_END_S),
  gatehouse: wallSprite(GATEHOUSE),
  tower: wallSprite(TOWER),
  keep: wallSprite(KEEP),
}

export interface WallNeighbors {
  n?: boolean
  e?: boolean
  s?: boolean
  w?: boolean
}

/** Build the 4-bit join mask the renderer keys: N=1, E=2, S=4, W=8. */
export function castleWallMask(neighbors: WallNeighbors): number {
  return (
    (neighbors.n ? WALL_BITS.N : 0) |
    (neighbors.e ? WALL_BITS.E : 0) |
    (neighbors.s ? WALL_BITS.S : 0) |
    (neighbors.w ? WALL_BITS.W : 0)
  )
}

/** All sixteen join masks, ready for a renderer lookup. */
export const castleWallByMask: Readonly<Record<number, PixelSprite>> = {
  0: castleSprites.wallPillar,
  1: castleSprites.wallEndN,
  2: castleSprites.wallEndE,
  3: castleSprites.wallCornerNE,
  4: castleSprites.wallEndS,
  5: castleSprites.wallV,
  6: castleSprites.wallCornerES,
  7: castleSprites.wallT_NES,
  8: castleSprites.wallEndW,
  9: castleSprites.wallCornerWN,
  10: castleSprites.wallH,
  11: castleSprites.wallT_WNE,
  12: castleSprites.wallCornerSW,
  13: castleSprites.wallT_SWN,
  14: castleSprites.wallT_ESW,
  15: castleSprites.wallCross,
}
