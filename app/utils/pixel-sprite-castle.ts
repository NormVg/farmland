/**
 * Castle grounds for Willow Hollow.
 *
 * Grids and palette:
 * - Wall pieces: 64px of art tall, anchored on the footprint base line so
 *   the top 32px rise above the tile. `wallH` is 32x64 (1 tile wide) and
 *   `wallV` plus the vertical ends are 22x64 (the stoneWallVertical
 *   footprint). `wallPillar`, the four corners, the four T pieces,
 *   `wallCross`, and the horizontal ends are 32x64.
 * - Region-scale landmarks: `keep` 320x320 (10x10 tiles), `gatehouse`
 *   128x128 (4x4), `tower` 96x96 (3x3), `chapel` 128x128 (4x4), `stable`
 *   96x128 (4x3), `banner` 32x64 (1x2), `brazier` 32x32 (1x1, 2 frames),
 *   and `portcullis` 128x96 (4x3, 2 frames).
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
 * - The art's bottom row is the base line: every frame carries stone or
 *   moss on its last row so the renderer can anchor it on the footprint.
 *   Every piece is 64px tall, so a run rises 32px above its tiles and the
 *   south tile of a vertical run overlaps the north tile's lower half.
 * - Layout: the keep is the central donjon with four corner turrets, the
 *   gatehouse faces the approach, the tower breaks long curtain runs, and
 *   the chapel and stable dress the courtyard.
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

/** A battlement ring: merlons over a dark walkway, so the gaps read as slots. */
function drawBattlementRing(grid: string[][], x0: number, x1: number, yTop: number, yBottom: number): void {
  drawMerlons(grid, x0, x1, yTop, yBottom)
  for (let x = x0; x <= x1; x++) {
    if ((x - x0) % 8 < 5) continue
    for (let y = yTop; y <= yBottom; y++) buildingSet(grid, x, y, 'd')
  }
}

/** The lit capstone band and dark seam down one side of a vertical run. */
function drawVerticalCap(
  grid: string[][],
  x0: number,
  x1: number,
  side: 'W' | 'E',
  yBottom = 31
): void {
  const outer = side === 'W' ? x0 : x1
  const inner = side === 'W' ? x0 + 1 : x1 - 1
  const seam = side === 'W' ? x0 + 2 : x1 - 2
  for (let y = 0; y <= yBottom; y++) {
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

/** Every wall piece is two tiles of art tall, anchored on the base line. */
const WALL_HEIGHT = 64
const WALL_MERLON_BOTTOM = 7
const WALL_WALK_TOP = 8
const WALL_BODY_TOP = 12

/**
 * A mossy curtain-wall base: a dark contact line where the run ends and
 * tufts climbing the stone. Columns over a south join keep their stone so
 * the next tile's top half can overlap them without a seam.
 */
function drawWallBase(
  grid: string[][],
  x0: number,
  x1: number,
  yBase: number,
  joiningS: boolean,
  verticalX0: number,
  verticalX1: number
): void {
  for (let x = x0; x <= x1; x++) {
    const joinsSouth = joiningS && x >= verticalX0 && x <= verticalX1
    if (!joinsSouth) {
      buildingSet(grid, x, yBase, 'D')
      buildingSet(grid, x, yBase - 1, cellNoise(x, yBase - 1, 3) === 0 ? 'D' : 'd')
    }
    const tuft = cellNoise(x, yBase - 2, 9)
    if (tuft < 2) continue
    const height = 2 + (tuft % 5)
    for (let i = 1; i <= height; i++) {
      buildingSet(grid, x, yBase - i, i === height ? 'G' : 'g')
    }
  }
}

/** A four-row wall walk: lit surface, light, mid, and a dark inner seam. */
function drawWallWalk(grid: string[][], x0: number, x1: number, y: number): void {
  for (let x = x0; x <= x1; x++) {
    buildingSet(grid, x, y, cellNoise(x, y, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, x, y + 1, cellNoise(x, y + 1, 3) === 0 ? 'm' : 'l')
    buildingSet(grid, x, y + 2, cellNoise(x, y + 2, 3) === 0 ? 's' : 'm')
    buildingSet(grid, x, y + 3, 'd')
  }
}

/** A tall arrow slit with a lit lintel and a dark sill. */
function drawWallArrowSlit(grid: string[][], cx: number, y0: number, height = 8): void {
  for (let y = y0; y < y0 + height; y++) {
    buildingSet(grid, cx, y, 'D')
    buildingSet(grid, cx + 1, y, 'D')
  }
  buildingSet(grid, cx - 1, y0 - 1, 'l')
  buildingSet(grid, cx + 2, y0 - 1, 'l')
  for (let x = cx - 1; x <= cx + 2; x++) buildingSet(grid, x, y0 + height, 'd')
}

/** A lit string course over a dark seam, breaking up a tall wall face. */
function drawStringCourse(grid: string[][], x0: number, x1: number, y: number): void {
  for (let x = x0; x <= x1; x++) {
    buildingSet(grid, x, y, cellNoise(x, y, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, x, y + 1, 'm')
    buildingSet(grid, x, y + 2, 'd')
  }
}

/** A lone pier: a tall square wall stub with crenellations on all four sides. */
function composePillarFrame(): PixelFrame {
  const grid = emptyBuildingGrid(32, WALL_HEIGHT)
  fillStone(grid, [{ x0: 8, y0: WALL_BODY_TOP, x1: 23, y1: 63 }], 11)
  drawWallWalk(grid, 8, 23, WALL_WALK_TOP)
  drawMerlons(grid, 8, 23, 0, WALL_MERLON_BOTTOM)
  drawStringCourse(grid, 8, 23, 30)
  drawCapNotches(grid, 8, WALL_BODY_TOP, 63, 'W')
  drawCapNotches(grid, 23, WALL_BODY_TOP, 63, 'E')
  drawWallArrowSlit(grid, 15, 20)
  drawWallBase(grid, 8, 23, 63, false, -1, -1)
  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/**
 * A straight horizontal run is its own 32x64 frame: battlements, a walkway,
 * a tall stone body, and a mossy base. The left and right edges stay
 * edge-neutral when they join; an open end gets a lit end face and outline.
 */
function composeHorizontalWall(mask: number): PixelFrame {
  const grid = emptyBuildingGrid(32, WALL_HEIGHT)
  const hasE = (mask & WALL_BITS.E) !== 0
  const hasW = (mask & WALL_BITS.W) !== 0
  const x0 = hasW ? 0 : 5
  const x1 = hasE ? 31 : 26
  fillStone(grid, [{ x0, y0: WALL_BODY_TOP, x1, y1: 63 }], 11)
  drawWallWalk(grid, x0, x1, WALL_WALK_TOP)
  drawMerlons(grid, x0, x1, 0, WALL_MERLON_BOTTOM)
  drawStringCourse(grid, x0, x1, 30)

  // An open end is the wall's cut face: lit on the west, shaded on the east.
  if (!hasW) {
    for (let y = WALL_BODY_TOP; y <= 63; y++) {
      buildingSet(grid, 6, y, cellNoise(6, y, 3) === 0 ? 'l' : 'L')
      buildingSet(grid, 7, y, 'd')
    }
  }
  if (!hasE) {
    for (let y = WALL_BODY_TOP; y <= 63; y++) {
      buildingSet(grid, 25, y, cellNoise(25, y, 3) === 0 ? 's' : 'm')
      buildingSet(grid, 24, y, 'd')
    }
  }

  drawWallArrowSlit(grid, 15, 20)
  drawWallBase(grid, x0, x1, 63, false, -1, -1)

  const joining = new Set<WallSide>()
  if (hasE) joining.add('E')
  if (hasW) joining.add('W')
  outlineWall(grid, joining)
  return grid.map((row) => row.join(''))
}

/**
 * Compose one wall tile from its 4-bit neighbour mask. The vertical arm is
 * always the 22px stoneWallVertical column at x=5..26; the horizontal arm
 * is the 32px curtain-wall band at y=12..63. Corners and T pieces are the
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

  const grid = emptyBuildingGrid(32, WALL_HEIGHT)
  const rects: Rect[] = []
  if (vertical) rects.push({ x0: 5, y0: 0, x1: 26, y1: 63 })
  if (horizontal) {
    rects.push({ x0: hasW ? 0 : 5, y0: WALL_BODY_TOP, x1: hasE ? 31 : 26, y1: 63 })
  }
  fillStone(grid, rects, 11)

  if (horizontal) {
    const x0 = hasW ? 0 : 5
    const x1 = hasE ? 31 : 26
    drawWallWalk(grid, x0, x1, WALL_WALK_TOP)
    if (vertical) {
      if (!hasN) {
        drawMerlons(grid, x0, x1, 0, WALL_MERLON_BOTTOM, true)
      } else {
        if (x0 < 5) drawMerlons(grid, x0, 4, 0, WALL_MERLON_BOTTOM)
        if (x1 > 26) drawMerlons(grid, 27, x1, 0, WALL_MERLON_BOTTOM)
      }
    } else {
      drawMerlons(grid, x0, x1, 0, WALL_MERLON_BOTTOM)
    }
    drawStringCourse(grid, x0, x1, 30)
  }

  if (vertical) {
    drawVerticalCap(grid, 5, 26, 'W', 63)
    drawVerticalCap(grid, 5, 26, 'E', 63)
  }

  if (vertical && !hasN && !horizontal) {
    drawMerlons(grid, 5, 26, 0, WALL_MERLON_BOTTOM, true)
  }

  if (vertical) {
    const notchStart = hasN ? 0 : WALL_BODY_TOP
    const westExposed = !horizontal || !hasW
    const eastExposed = !horizontal || !hasE
    drawCapNotches(grid, 5, notchStart, westExposed ? 63 : WALL_BODY_TOP - 1, 'W')
    drawCapNotches(grid, 26, notchStart, eastExposed ? 63 : WALL_BODY_TOP - 1, 'E')
  }

  drawWallArrowSlit(grid, 15, 20)

  drawWallBase(
    grid,
    hasW ? 0 : 5,
    hasE ? 31 : 26,
    63,
    hasS,
    vertical ? 5 : -1,
    vertical ? 26 : -1
  )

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
/* Region-scale building helpers                                      */
/* ------------------------------------------------------------------ */

/** Half-width of a round arch at row `y`; full width below the spring line. */
function archHalf(y: number, radius: number, springY: number): number {
  if (y >= springY) return radius
  const dy = springY - y
  return Math.sqrt(Math.max(0, radius * radius - dy * dy))
}

/**
 * A round tower drum: a vertical cylinder with a lit left flank, a mid
 * face, and shade piling into the right flank.
 */
function drawRoundTower(grid: string[][], cx: number, yTop: number, yBottom: number, radius: number, seed: number): void {
  for (let y = yTop; y <= yBottom; y++) {
    for (let x = Math.round(cx - radius); x <= Math.round(cx + radius); x++) {
      const t = (x - (cx - radius)) / (radius * 2)
      let ch = stoneChar(x, y, seed)
      if (t < 0.12) ch = cellNoise(x, y, 5) === 0 ? 'L' : 'l'
      else if (t < 0.28) ch = cellNoise(x, y, 4) === 0 ? 'm' : 'l'
      else if (t > 0.86) ch = cellNoise(x, y, 3) === 0 ? 'd' : 's'
      else if (t > 0.7) ch = cellNoise(x, y, 4) === 0 ? 's' : 'm'
      buildingSet(grid, x, y, ch)
    }
  }
}

/**
 * A conical slate cap with a lit left slope, a shaded right slope, an
 * overhanging eave band, and a gold finial at the apex.
 */
function drawConicalCap(grid: string[][], cx: number, yTop: number, yBase: number, halfWidth: number): void {
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / Math.max(1, yBase - yTop)
    const half = Math.max(1, Math.round(1 + t * (halfWidth - 1)))
    const left = Math.round(cx - half)
    const right = Math.round(cx + half)
    for (let x = left; x <= right; x++) {
      const side = x < cx
      let ch = side ? 'R' : 'r'
      if (y % 4 === 0) ch = side ? 'r' : 'd'
      if ((x - left) % 7 === 0) ch = side ? 'r' : 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = Math.round(cx - halfWidth - 2); x <= Math.round(cx + halfWidth + 2); x++) {
    buildingSet(grid, x, yBase, 'd')
    buildingSet(grid, x, yBase + 1, 'd')
  }
  for (let y = yTop - 4; y < yTop; y++) {
    buildingSet(grid, Math.round(cx), y, 'y')
    buildingSet(grid, Math.round(cx) + 1, y, 'y')
  }
}

/**
 * A steep hip roof: a narrow ridge widening to a broad eave, slate courses
 * every four rows, a lit left slope and a shaded right slope.
 */
function drawHipRoof(
  grid: string[][],
  ridgeX: number,
  ridgeHalf: number,
  eaveHalf: number,
  yTop: number,
  yBase: number
): void {
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / Math.max(1, yBase - yTop)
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
  for (let x = Math.round(ridgeX - ridgeHalf); x <= Math.round(ridgeX + ridgeHalf); x++) {
    buildingSet(grid, x, yTop, 'd')
    buildingSet(grid, x, yTop + 1, 's')
  }
  for (let x = Math.round(ridgeX - eaveHalf - 2); x <= Math.round(ridgeX + eaveHalf + 2); x++) {
    buildingSet(grid, x, yBase, 'd')
    buildingSet(grid, x, yBase + 1, 'd')
  }
}

/**
 * A dark arched opening cut into a stone face: dressed surround, dark
 * passage, and a one-pixel outline ring. The crown sits at
 * `springY - halfWidth`; the opening runs from there to `yBottom`.
 */
function drawArchOpening(
  grid: string[][],
  cx: number,
  yBottom: number,
  halfWidth: number,
  springY: number,
  surround: number,
  seed: number
): void {
  const crown = springY - halfWidth
  for (let y = crown - surround; y <= yBottom; y++) {
    const innerHalf = archHalf(y, halfWidth, springY)
    const outerHalf = archHalf(y, halfWidth + surround, springY)
    const innerL = Math.round(cx - innerHalf)
    const innerR = Math.round(cx + innerHalf)
    const outerL = Math.round(cx - outerHalf)
    const outerR = Math.round(cx + outerHalf)
    for (let x = outerL; x <= outerR; x++) {
      if (x >= innerL && x <= innerR) continue
      buildingSet(grid, x, y, stoneChar(x, y, seed))
    }
  }
  for (let y = crown; y <= yBottom; y++) {
    const half = archHalf(y, halfWidth, springY)
    const left = Math.round(cx - half)
    const right = Math.round(cx + half)
    for (let x = left; x <= right; x++) {
      buildingSet(grid, x, y, y >= yBottom - 2 ? 'd' : 'D')
    }
  }
  for (let y = crown; y <= yBottom; y++) {
    const half = archHalf(y, halfWidth, springY)
    buildingSet(grid, Math.round(cx - half), y, 'o')
    buildingSet(grid, Math.round(cx + half), y, 'o')
  }
}

/**
 * An iron grid: vertical bars every eight pixels, horizontal bars every
 * ten, each with a shaded right/bottom edge and a pointed spike below.
 * When `arch` is given, every bar is clipped to that arched opening.
 */
function drawIronGrid(
  grid: string[][],
  x0: number,
  x1: number,
  yTop: number,
  yBottom: number,
  arch?: { cx: number; halfWidth: number; springY: number }
): void {
  const inside = (x: number, y: number): boolean => {
    if (x < x0 || x > x1 || y < yTop || y > yBottom) return false
    if (!arch) return true
    const half = archHalf(y, arch.halfWidth, arch.springY)
    return x >= Math.round(arch.cx - half) && x <= Math.round(arch.cx + half)
  }
  for (let x = x0; x <= x1; x += 8) {
    for (let y = yTop; y <= yBottom; y++) {
      if (!inside(x, y)) continue
      buildingSet(grid, x, y, 's')
      if (inside(x + 1, y)) buildingSet(grid, x + 1, y, 'd')
    }
    if (inside(x, yBottom + 1)) buildingSet(grid, x, yBottom + 1, 's')
    if (inside(x + 1, yBottom + 1)) buildingSet(grid, x + 1, yBottom + 1, 'd')
    if (inside(x, yBottom + 2)) buildingSet(grid, x, yBottom + 2, 'o')
  }
  for (let y = yTop; y <= yBottom; y += 10) {
    for (let x = x0; x <= x1; x++) {
      if (!inside(x, y)) continue
      buildingSet(grid, x, y, 's')
      if (inside(x, y + 1)) buildingSet(grid, x, y + 1, 'd')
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

/** A rose window: stone ring, dark glass, eight stone spokes, gold hub. */
function drawRoseWindow(grid: string[][], cx: number, cy: number, r: number): void {
  for (let y = cy - r - 2; y <= cy + r + 2; y++) {
    for (let x = cx - r - 2; x <= cx + r + 2; x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= r + 2 && d > r) buildingSet(grid, x, y, d < r + 1 ? 'l' : 'd')
    }
  }
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (Math.hypot(x - cx, y - cy) <= r) buildingSet(grid, x, y, 'D')
    }
  }
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2
    for (let t = 2; t <= r - 1; t += 0.5) {
      buildingSet(grid, Math.round(cx + Math.cos(ang) * t), Math.round(cy + Math.sin(ang) * t), 's')
    }
  }
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (Math.hypot(x - cx, y - cy) <= 2) buildingSet(grid, x, y, 'y')
    }
  }
  for (let a = 0; a < 8; a++) {
    const ang = Math.PI + (a / 8) * Math.PI
    buildingSet(grid, Math.round(cx + Math.cos(ang) * (r + 1)), Math.round(cy + Math.sin(ang) * (r + 1)), 'L')
  }
}

/** A stone bell gable with an arched bell opening, a gold bell, and a cross. */
function drawBellGable(grid: string[][], cx: number, yTop: number, yBase: number, halfWidth: number): void {
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / Math.max(1, yBase - yTop)
    const half = Math.round(t * halfWidth)
    for (let x = cx - half; x <= cx + half; x++) {
      let ch = stoneChar(x, y, 61)
      if (x < cx - half + 2) ch = cellNoise(x, y, 3) === 0 ? 'L' : 'l'
      else if (x > cx + half - 2) ch = cellNoise(x, y, 3) === 0 ? 'd' : 's'
      buildingSet(grid, x, y, ch)
    }
  }
  const openTop = yTop + 10
  const openBottom = yBase - 4
  const springY = openTop + 7
  for (let y = openTop; y <= openBottom; y++) {
    const half = archHalf(y, 7, springY)
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      buildingSet(grid, x, y, 'D')
    }
  }
  const bellTop = openTop + 6
  for (let y = bellTop; y <= bellTop + 8; y++) {
    const half = 2 + Math.round((y - bellTop) / 3)
    for (let x = cx - half; x <= cx + half; x++) {
      buildingSet(grid, x, y, x > cx + half - 2 ? 'B' : 'y')
    }
  }
  buildingSet(grid, cx, bellTop + 9, 'B')
  for (let y = yTop - 6; y < yTop; y++) buildingSet(grid, cx, y, 'y')
  for (let x = cx - 2; x <= cx + 2; x++) buildingSet(grid, x, yTop - 4, 'y')
}

/** A waving red flag on a dark pole, with a gold border and a swallowtail. */
function drawFlag(grid: string[][], x: number, yTop: number, yBase: number, clothW: number, clothH: number): void {
  for (let y = yTop; y <= yBase; y++) {
    buildingSet(grid, x, y, 'd')
    buildingSet(grid, x + 1, y, 's')
  }
  buildingSet(grid, x, yTop - 2, 'y')
  buildingSet(grid, x + 1, yTop - 2, 'y')
  buildingSet(grid, x, yTop - 1, 'y')
  buildingSet(grid, x + 1, yTop - 1, 'y')

  const x0 = x + 2
  const x1 = x0 + clothW - 1
  for (let y = yTop + 1; y <= yTop + clothH; y++) {
    for (let xx = x0; xx <= x1; xx++) {
      const border = y === yTop + 1 || y === yTop + clothH || xx === x1
      const fold = (xx - x0) % 12 === 0
      buildingSet(grid, xx, y, border ? 'y' : fold ? 'b' : xx < x0 + clothW / 2 ? 'B' : 'b')
    }
  }
  for (let i = 1; i <= 3; i++) {
    const y = yTop + clothH + i
    for (let xx = x0; xx <= x1 - i * 2; xx++) {
      buildingSet(grid, xx, y, xx === x1 - i * 2 ? 'y' : 'b')
    }
  }
}

/**
 * A hanging banner: gold border, red field lit on the left, a gold crown,
 * and a swallowtail hem. `w` and `h` describe the rectangular field.
 */
function drawBannerCloth(grid: string[][], x0: number, y0: number, w: number, h: number): void {
  const x1 = x0 + w - 1
  const y1 = y0 + h - 1
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const border = x === x0 || x === x1 || y === y0 || y === y1
      buildingSet(grid, x, y, border ? 'y' : x < x0 + Math.floor(w / 3) ? 'B' : 'b')
    }
  }
  const tail = 6
  for (let i = 1; i <= tail; i++) {
    const y = y1 + i
    const notch = Math.round((i / tail) * (w / 2 - 2))
    for (let x = x0; x <= x1; x++) {
      const fromEdge = Math.min(x - x0, x1 - x)
      if (fromEdge < notch) continue
      buildingSet(grid, x, y, x === x0 || x === x1 ? 'y' : 'b')
    }
  }
  const cx = Math.round((x0 + x1) / 2)
  const cy = y0 + Math.round(h / 2)
  for (let x = cx - 6; x <= cx + 6; x++) {
    buildingSet(grid, x, cy + 2, 'y')
    buildingSet(grid, x, cy + 3, 'y')
    buildingSet(grid, x, cy + 4, 'y')
  }
  for (const dx of [-6, -3, 0, 3, 6]) {
    for (let y = cy - 3; y <= cy + 1; y++) buildingSet(grid, cx + dx, y, 'y')
  }
}

/** A dark timber post with a lit left edge. */
function drawTimberPost(grid: string[][], x: number, y0: number, y1: number, w = 4): void {
  for (let y = y0; y <= y1; y++) {
    for (let dx = 0; dx < w; dx++) buildingSet(grid, x + dx, y, dx === 0 ? 's' : 'd')
  }
}

/** A dark timber beam with a lit top edge. */
function drawTimberBeam(grid: string[][], x0: number, x1: number, y: number, h = 4): void {
  for (let x = x0; x <= x1; x++) {
    for (let dy = 0; dy < h; dy++) buildingSet(grid, x, y + dy, dy === 0 ? 's' : 'd')
  }
}

/** A one-pixel diagonal timber brace. */
function drawBrace(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps)
    const y = Math.round(y0 + ((y1 - y0) * i) / steps)
    buildingSet(grid, x, y, 'd')
  }
}

/** A small flame: red rim, light core, gold heart; two flicker phases. */
function drawFlame(grid: string[][], cx: number, yTop: number, frame: number): void {
  const height = frame === 0 ? 14 : 16
  const lean = frame === 0 ? 0 : -1
  for (let i = 0; i < height; i++) {
    const y = yTop + i
    const t = i / height
    const half = Math.max(1, Math.round(1 + t * 4))
    const wobble = frame === 0 ? 0 : Math.round(Math.sin(t * Math.PI * 2) * 1.2)
    const center = cx + lean + wobble
    for (let x = center - half; x <= center + half; x++) {
      const d = Math.abs(x - center) / Math.max(1, half)
      buildingSet(grid, x, y, d < 0.35 ? 'y' : d < 0.75 ? 'B' : 'b')
    }
  }
  const emberY = yTop - 2 - (frame === 0 ? 0 : 1)
  buildingSet(grid, cx + (frame === 0 ? 2 : -3), emberY, 'y')
  buildingSet(grid, cx + (frame === 0 ? -3 : 3), emberY - 2, 'B')
}

/**
 * Clear the outline from one frame edge across a wall-joining band, so a
 * gatehouse merges into the curtain walls at its base while its towers
 * keep their silhouette.
 */
function clearEdgeOutline(grid: string[][], side: 'W' | 'E', y0: number, y1: number, seed: number): void {
  const x = side === 'W' ? 0 : (grid[0]?.length ?? 1) - 1
  for (let y = y0; y <= y1; y++) {
    if (grid[y]?.[x] === 'o') buildingSet(grid, x, y, stoneChar(x, y, seed))
  }
}

/* ------------------------------------------------------------------ */
/* Gatehouse                                                          */
/* ------------------------------------------------------------------ */

/** 128x128 gatehouse: a curtain run pierced by a dark arch, banner above. */
function composeGatehouse(): PixelFrame {
  const grid = emptyBuildingGrid(128, 128)

  // Curtain-wall band across the base, flush to both edges so runs merge.
  fillStone(grid, [{ x0: 0, y0: 106, x1: 127, y1: 127 }], 11, 2)

  // Flanking towers.
  fillStone(grid, [{ x0: 0, y0: 40, x1: 33, y1: 127 }, { x0: 94, y0: 40, x1: 127, y1: 127 }], 11)
  drawWalk(grid, 0, 33, 40)
  drawWalk(grid, 94, 127, 40)
  drawBattlementRing(grid, 0, 33, 32, 39)
  drawBattlementRing(grid, 94, 127, 32, 39)

  // Central curtain above the arch.
  fillStone(grid, [{ x0: 34, y0: 64, x1: 93, y1: 127 }], 11)
  drawWalk(grid, 34, 93, 64)
  drawBattlementRing(grid, 34, 93, 56, 63)

  drawArrowSlit(grid, 14, 62)
  drawArrowSlit(grid, 108, 62)

  drawBaseAt(grid, 0, 127, 127, false, 11)

  // The gate: a dark arch with a raised portcullis in its upper half.
  drawArchOpening(grid, 64, 127, 22, 104, 5, 31)
  drawIronGrid(grid, 42, 86, 86, 108, { cx: 64, halfWidth: 22, springY: 104 })
  for (let y = 76; y <= 80; y++) {
    for (let x = 62; x <= 66; x++) buildingSet(grid, x, y, y === 76 ? 'l' : 'y')
  }

  // Banner on a pole above the gate.
  for (let y = 12; y <= 64; y++) {
    buildingSet(grid, 63, y, 's')
    buildingSet(grid, 64, y, 'd')
  }
  buildingSet(grid, 63, 10, 'y')
  buildingSet(grid, 64, 10, 'y')
  buildingSet(grid, 63, 11, 'y')
  buildingSet(grid, 64, 11, 'y')
  drawBannerCloth(grid, 48, 16, 32, 28)

  outlineWall(grid, new Set())
  clearEdgeOutline(grid, 'W', 106, 126, 11)
  clearEdgeOutline(grid, 'E', 106, 126, 11)
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Tower                                                              */
/* ------------------------------------------------------------------ */

/** 96x96 round corner tower: crenellated drum under a conical slate cap. */
function composeTower(): PixelFrame {
  const grid = emptyBuildingGrid(96, 96)
  drawRoundTower(grid, 48, 34, 95, 34, 17)
  drawBattlementRing(grid, 14, 81, 34, 46)
  drawConicalCap(grid, 48, 4, 32, 36)
  drawArrowSlit(grid, 40, 56)
  drawArrowSlit(grid, 40, 74)
  drawBaseAt(grid, 14, 81, 95, false, 17)
  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Keep                                                               */
/* ------------------------------------------------------------------ */

/** 320x320 keep: central donjon, four corner turrets, steep roof, flag. */
function composeKeep(): PixelFrame {
  const grid = emptyBuildingGrid(320, 320)

  // Back corner turrets first, so the donjon and roof occlude them.
  drawRoundTower(grid, 38, 96, 170, 26, 41)
  drawBattlementRing(grid, 12, 64, 96, 108)
  drawConicalCap(grid, 38, 44, 94, 28)
  drawRoundTower(grid, 282, 96, 170, 26, 43)
  drawBattlementRing(grid, 256, 308, 96, 108)
  drawConicalCap(grid, 282, 44, 94, 28)

  // Central donjon.
  fillStone(grid, [{ x0: 76, y0: 120, x1: 243, y1: 319 }], 23)
  for (let y = 120; y <= 319; y++) {
    buildingSet(grid, 76, y, cellNoise(76, y, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, 77, y, cellNoise(77, y, 3) === 0 ? 'm' : 'l')
    buildingSet(grid, 243, y, cellNoise(243, y, 3) === 0 ? 'd' : 's')
    buildingSet(grid, 242, y, cellNoise(242, y, 3) === 0 ? 's' : 'm')
  }

  // Big steep hip roof over the donjon.
  drawHipRoof(grid, 160, 26, 108, 26, 124)

  // String course and plinth break up the tall facade.
  for (let x = 78; x <= 241; x++) {
    buildingSet(grid, x, 228, cellNoise(x, 228, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, x, 229, 'm')
    buildingSet(grid, x, 230, 'd')
    buildingSet(grid, x, 300, 's')
    buildingSet(grid, x, 301, 'd')
    buildingSet(grid, x, 302, 'D')
  }

  // Front corner turrets, drawn over the facade.
  drawRoundTower(grid, 56, 180, 319, 32, 47)
  drawBattlementRing(grid, 24, 88, 180, 192)
  drawConicalCap(grid, 56, 136, 178, 34)
  drawRoundTower(grid, 264, 180, 319, 32, 49)
  drawBattlementRing(grid, 232, 296, 180, 192)
  drawConicalCap(grid, 264, 136, 178, 34)

  drawBaseAt(grid, 24, 296, 319, false, 23)

  // Tall narrow windows on the facade.
  drawTallWindow(grid, 108, 150, 12, 56)
  drawTallWindow(grid, 154, 150, 12, 56)
  drawTallWindow(grid, 200, 150, 12, 56)
  drawTallWindow(grid, 100, 236, 10, 40)
  drawTallWindow(grid, 210, 236, 10, 40)

  // Arched door with a gold transom and plank seams.
  drawArchOpening(grid, 160, 319, 22, 300, 5, 23)
  for (let x = 139; x <= 181; x++) {
    buildingSet(grid, x, 300, 'y')
    buildingSet(grid, x, 301, 'y')
  }
  for (let x = 144; x <= 176; x += 6) {
    for (let y = 304; y <= 318; y++) buildingSet(grid, x, y, 'd')
  }

  // Gold crest above the door, between the lower windows.
  for (let y = 246; y <= 268; y++) {
    for (let x = 146; x <= 174; x++) {
      const border = x === 146 || x === 174 || y === 246 || y === 268
      buildingSet(grid, x, y, border ? 'y' : x < 158 ? 'B' : 'b')
    }
  }
  for (let x = 152; x <= 168; x++) buildingSet(grid, x, 260, 'y')
  for (const dx of [-6, -3, 0, 3, 6]) {
    for (let y = 253; y <= 259; y++) buildingSet(grid, 160 + dx, y, 'y')
  }

  // Flag at the roof peak.
  drawFlag(grid, 158, 2, 30, 40, 14)

  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Chapel                                                             */
/* ------------------------------------------------------------------ */

/** 128x128 stone chapel: steep gable roof, bell gable, rose window. */
function composeChapel(): PixelFrame {
  const grid = emptyBuildingGrid(128, 128)

  fillStone(grid, [{ x0: 22, y0: 62, x1: 105, y1: 127 }], 29)
  for (let y = 62; y <= 127; y++) {
    buildingSet(grid, 22, y, cellNoise(22, y, 3) === 0 ? 'l' : 'L')
    buildingSet(grid, 23, y, cellNoise(23, y, 3) === 0 ? 'm' : 'l')
    buildingSet(grid, 105, y, cellNoise(105, y, 3) === 0 ? 'd' : 's')
    buildingSet(grid, 104, y, cellNoise(104, y, 3) === 0 ? 's' : 'm')
  }

  drawHipRoof(grid, 64, 4, 50, 20, 66)
  drawBellGable(grid, 64, 6, 46, 16)
  drawRoseWindow(grid, 64, 86, 12)
  drawTallWindow(grid, 34, 78, 8, 22)
  drawTallWindow(grid, 86, 78, 8, 22)
  drawArchOpening(grid, 64, 127, 11, 118, 4, 29)
  drawBaseAt(grid, 22, 105, 127, false, 29)

  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Stable                                                             */
/* ------------------------------------------------------------------ */

/** 96x128 timber stable: gable roof, wide plank door, hay loft above. */
function composeStable(): PixelFrame {
  const grid = emptyBuildingGrid(96, 128)

  // Weathered plaster infill between the timber frame.
  for (let y = 48; y <= 127; y++) {
    for (let x = 8; x <= 87; x++) {
      const n = cellNoise(x, y, 7)
      buildingSet(grid, x, y, n === 0 ? 'l' : n === 1 ? 's' : 'm')
    }
  }

  drawHipRoof(grid, 48, 3, 46, 6, 48)

  // Timber frame: corner posts, head beam, mid-rail, and braces.
  drawTimberPost(grid, 8, 48, 127, 5)
  drawTimberPost(grid, 83, 48, 127, 5)
  drawTimberBeam(grid, 8, 87, 48, 5)
  drawTimberBeam(grid, 8, 87, 80, 4)
  drawTimberBeam(grid, 8, 87, 84, 4)
  drawBrace(grid, 13, 80, 24, 70)
  drawBrace(grid, 82, 80, 72, 70)
  drawBrace(grid, 13, 53, 24, 63)
  drawBrace(grid, 82, 53, 72, 63)

  // Hay loft: a dark opening with hay spilling over the sill.
  for (let y = 54; y <= 78; y++) {
    for (let x = 34; x <= 61; x++) buildingSet(grid, x, y, 'D')
  }
  for (let x = 35; x <= 60; x++) {
    const top = 70 + (cellNoise(x, 70, 3) % 3)
    for (let y = top; y <= 77; y++) buildingSet(grid, x, y, y === top ? 'B' : 'y')
  }
  drawTimberBeam(grid, 32, 63, 52, 3)
  drawTimberPost(grid, 32, 52, 80, 3)
  drawTimberPost(grid, 61, 52, 80, 3)

  // Small side window with a timber cross.
  for (let y = 58; y <= 72; y++) {
    for (let x = 69; x <= 79; x++) buildingSet(grid, x, y, 'D')
  }
  for (let x = 69; x <= 79; x++) buildingSet(grid, x, 65, 'd')
  for (let y = 58; y <= 72; y++) buildingSet(grid, 74, y, 'd')

  // Wide double door with plank seams, a cross brace, and gold hinges.
  for (let y = 88; y <= 127; y++) {
    for (let x = 24; x <= 71; x++) buildingSet(grid, x, y, 'D')
  }
  for (let x = 24; x <= 71; x += 6) {
    for (let y = 88; y <= 127; y++) buildingSet(grid, x, y, 'd')
  }
  drawBrace(grid, 26, 126, 69, 90)
  for (const y of [96, 116]) {
    for (let x = 24; x <= 30; x++) buildingSet(grid, x, y, 'y')
  }
  for (let x = 22; x <= 73; x++) {
    buildingSet(grid, x, 86, 's')
    buildingSet(grid, x, 87, 'd')
  }

  drawBaseAt(grid, 8, 87, 127, false, 37)
  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Banner                                                             */
/* ------------------------------------------------------------------ */

/** 32x64 hanging banner on a planted pole, with a gold crown. */
function composeBanner(): PixelFrame {
  const grid = emptyBuildingGrid(32, 64)

  for (let y = 2; y <= 63; y++) {
    buildingSet(grid, 6, y, 's')
    buildingSet(grid, 7, y, 'd')
  }
  buildingSet(grid, 6, 0, 'y')
  buildingSet(grid, 7, 0, 'y')
  buildingSet(grid, 6, 1, 'y')
  buildingSet(grid, 7, 1, 'y')

  for (let x = 6; x <= 29; x++) {
    buildingSet(grid, x, 6, 's')
    buildingSet(grid, x, 7, 'd')
  }
  buildingSet(grid, 29, 6, 'y')
  buildingSet(grid, 29, 7, 'y')

  drawBannerCloth(grid, 8, 8, 20, 40)

  for (let x = 4; x <= 9; x++) {
    buildingSet(grid, x, 61, 'm')
    buildingSet(grid, x, 62, 's')
    buildingSet(grid, x, 63, 'd')
  }

  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Brazier                                                            */
/* ------------------------------------------------------------------ */

/** 32x32 stone brazier with a small flame; two flicker phases. */
function composeBrazier(frame: number): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  fillStone(grid, [{ x0: 13, y0: 24, x1: 18, y1: 31 }], 53)
  fillStone(grid, [{ x0: 10, y0: 29, x1: 21, y1: 31 }], 53)

  for (let y = 14; y <= 26; y++) {
    const t = (y - 14) / 12
    const half = Math.round(10 - t * 4)
    for (let x = 16 - half; x <= 15 + half; x++) {
      let ch = stoneChar(x, y, 53)
      if (x < 16 - half + 2) ch = cellNoise(x, y, 3) === 0 ? 'L' : 'l'
      else if (x > 15 + half - 2) ch = cellNoise(x, y, 3) === 0 ? 'd' : 's'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 5; x <= 26; x++) {
    buildingSet(grid, x, 13, 'l')
    buildingSet(grid, x, 14, 'd')
  }
  for (let y = 15; y <= 20; y++) {
    for (let x = 8; x <= 23; x++) buildingSet(grid, x, y, 'D')
  }
  for (let x = 9; x <= 22; x++) {
    if (cellNoise(x, 20, 3) === 0) buildingSet(grid, x, 19, 'y')
    if (cellNoise(x, 21, 3) === 1) buildingSet(grid, x, 20, 'b')
  }

  drawFlame(grid, 16, 4, frame)

  outlineWall(grid, new Set())
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Portcullis                                                         */
/* ------------------------------------------------------------------ */

/** 128x96 iron portcullis in a stone frame; raised and lowered. */
function composePortcullis(frame: number): PixelFrame {
  const grid = emptyBuildingGrid(128, 96)

  fillStone(grid, [{ x0: 0, y0: 6, x1: 15, y1: 95 }, { x0: 112, y0: 6, x1: 127, y1: 95 }], 59)
  fillStone(grid, [{ x0: 0, y0: 0, x1: 127, y1: 15 }], 59)

  for (let y = 16; y <= 95; y++) {
    for (let x = 16; x <= 111; x++) buildingSet(grid, x, y, 'D')
  }

  for (let x = 4; x <= 123; x += 12) {
    for (let y = 16; y <= 20; y++) buildingSet(grid, x, y, 'd')
    buildingSet(grid, x + 1, 16, 's')
  }

  const barTop = frame === 0 ? 18 : 40
  const barBottom = frame === 0 ? 52 : 86
  drawIronGrid(grid, 18, 109, barTop, barBottom)

  drawBaseAt(grid, 0, 127, 95, false, 59)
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
const CHAPEL = composeChapel()
const STABLE = composeStable()
const BANNER = composeBanner()
const BRAZIER = [composeBrazier(0), composeBrazier(1)] as const
const PORTCULLIS = [composePortcullis(0), composePortcullis(1)] as const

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
  chapel: PixelSprite
  stable: PixelSprite
  banner: PixelSprite
  brazier: PixelSprite
  portcullis: PixelSprite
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
  chapel: wallSprite(CHAPEL),
  stable: wallSprite(STABLE),
  banner: wallSprite(BANNER),
  brazier: { palette: CASTLE_PALETTE, frames: BRAZIER, frameMs: 240 },
  portcullis: { palette: CASTLE_PALETTE, frames: PORTCULLIS, frameMs: 900 },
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
