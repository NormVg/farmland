/**
 * Region-scale monuments for Willow Hollow.
 *
 * Grids and palettes:
 * - `dragonDenBig` 128x96 (4x3 footprint), 13-color rock, soot, and bone
 *   palette. A border lair: a broad rock mass frames a wide dark mouth,
 *   claw-scored grooves cross the lintel, old scorch fans from the
 *   entrance, and bones lie at the lip. The right edge is rock all the way
 *   to the boundary with no outline, so the den continues into the east
 *   border cliffs instead of ending in a cut.
 * - `volcanoBig` 192x160 (6x5 footprint), 15-color basalt and ember
 *   palette. A stratovolcano with a broken crater rim, a glowing lava pool,
 *   two separate smoke wisps, and three lava rivulets that run down the
 *   south and west flanks into pools among the base rubble. Ember colors
 *   appear only in the crater, the rivulets, and their pools.
 * - `lavaFlow` 32x32 (1x1 footprint), 2 frames, 9-color lava palette. A
 *   connectable rivulet piece that stacks downhill. It has no outline and
 *   its top and bottom rows are identical in both frames, so consecutive
 *   tiles merge regardless of animation phase.
 * - `glacier` 128x96 (4x3 footprint), 13-color teal ice palette. A tiered
 *   ice citadel with a deep cave mouth, icicle teeth, a frozen waterfall
 *   locked on the right side, and a contact shadow at the base.
 *
 * Conventions:
 * - Native 32px per footprint tile; every frame row is exactly the frame
 *   width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - Hard pixels, no anti-aliasing. Light falls from the top left, so lit
 *   edges face up and left and shade piles into the bottom right.
 * - The shared near-black outline is #2a2431. The glacier uses the winter
 *   outline #1f2a38 so it sits with the Frozen Crags bank.
 * - `frameMs` is how long one frame is held. Static monuments hold their
 *   single frame for 1000ms; the lava rivulet cycles at 420ms.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingRun, buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

const DRAGON_DEN_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  K: '#0b080e', // mouth deepest
  k: '#15101a', // mouth dark
  n: '#221a28', // mouth inner
  D: '#2b2530', // rock deep
  d: '#3a3340', // rock dark
  s: '#4e4652', // rock mid
  S: '#665d6a', // rock light
  A: '#857a88', // rock highlight
  c: '#1f1a20', // soot core
  C: '#2e262c', // soot edge
  b: '#c9bda8', // bone
  B: '#e6dcc6' // bone light
}

const VOLCANO_BIG_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  K: '#141018', // crater deepest
  D: '#2a2430', // basalt deep
  d: '#3c3444', // basalt dark
  s: '#544a5c', // basalt mid
  S: '#6e6278', // basalt light
  A: '#8c7e94', // basalt highlight
  m: '#9a8e96', // smoke light
  M: '#c4b8c0', // smoke pale
  r: '#7a241c', // deep lava
  R: '#a83424', // lava red
  e: '#d9542a', // orange
  E: '#f07a2e', // bright orange
  y: '#f6b53c', // hot yellow
  Y: '#ffe9a3' // core
}

const LAVA_FLOW_PALETTE: PixelPalette = {
  a: '#8a4a34', // crust highlight
  c: '#2a1a18', // crust dark
  C: '#3a2620', // crust mid
  r: '#7a241c', // deep lava
  R: '#a83424', // lava red
  e: '#d9542a', // orange
  E: '#f07a2e', // bright orange
  y: '#f6b53c', // hot yellow
  Y: '#ffe9a3' // core
}

const GLACIER_PALETTE: PixelPalette = {
  o: '#1f2a38', // winter outline
  K: '#0a121c', // cave deepest
  k: '#101c2a', // cave dark
  n: '#1a2c3e', // cave inner
  D: '#16303e', // contact shadow
  d: '#1e4a5e', // deep wall shade
  T: '#2a6a80', // ice deep
  t: '#3f8fa4', // ice shadow
  I: '#5fb8c8', // ice mid
  i: '#8fd8e0', // ice light
  s: '#b8ecf0', // pale ice
  W: '#d8f6fa', // pale highlight
  w: '#f2fdff' // white highlight
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function fillEllipse(grid: string[][], cx: number, cy: number, rx: number, ry: number, ch: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      if (dx * dx + dy * dy <= 1) buildingSet(grid, x, y, ch)
    }
  }
}

function ellipseHalf(rx: number, ry: number, cy: number, y: number): number {
  const dy = (y - cy) / Math.max(1, ry)
  const inside = 1 - dy * dy
  if (inside < 0) return -1
  return Math.round(rx * Math.sqrt(inside))
}

function drawLine(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    buildingSet(grid, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), ch)
  }
}

/** A layered lava ribbon: dark crust, deep red, orange, hot yellow, core. */
function drawRivulet(
  grid: string[][],
  points: ReadonlyArray<readonly [number, number]>,
  topWidth: number,
  bottomWidth: number
): void {
  const segments = points.length - 1
  for (let i = 0; i < segments; i++) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 0 : s / steps
      const x = Math.round(x0 + (x1 - x0) * t)
      const y = Math.round(y0 + (y1 - y0) * t)
      const globalT = (i + t) / segments
      const width = Math.max(1, Math.round(topWidth + (bottomWidth - topWidth) * globalT))
      const half = Math.floor(width / 2)
      for (let dx = -half - 2; dx <= half + 2; dx++) buildingSet(grid, x + dx, y, 'D')
      for (let dx = -half; dx <= half; dx++) {
        const edge = Math.abs(dx) / Math.max(1, half)
        let ch = 'r'
        if (edge < 0.9) ch = 'R'
        if (edge < 0.75) ch = 'e'
        if (edge < 0.55) ch = 'E'
        if (edge < 0.35) ch = 'y'
        if (edge < 0.15) ch = 'Y'
        if (ch === 'Y' && (x * 5 + y * 3) % 13 === 0) ch = 'y'
        buildingSet(grid, x + dx, y, ch)
      }
    }
  }
}

/** A small lava pool with a cooled crust ring, drawn only over solid ground. */
function drawLavaPool(grid: string[][], cx: number, cy: number, rx: number, ry: number): void {
  for (let y = cy - ry; y <= cy + ry; y++) {
    const half = ellipseHalf(rx, ry, cy, y)
    if (half < 0) continue
    for (let x = cx - half; x <= cx + half; x++) {
      const nx = (x - cx) / Math.max(1, half)
      const ny = (y - cy) / Math.max(1, ry)
      let ch = 'r'
      if (nx > -0.85 && nx < 0.85 && ny > -0.8) ch = 'R'
      if (nx > -0.7 && nx < 0.7 && ny > -0.6) ch = 'e'
      if (nx > -0.45 && nx < 0.45 && ny > -0.3) ch = 'E'
      if (nx > -0.25 && nx < 0.25 && ny > 0) ch = 'y'
      if (nx > -0.1 && nx < 0.1 && ny > 0.2) ch = 'Y'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = cy - ry - 1; y <= cy + ry + 1; y++) {
    const half = ellipseHalf(rx + 1, ry + 1, cy, y)
    if (half < 0) continue
    for (let x = cx - half; x <= cx + half; x++) {
      const current = grid[y]?.[x]
      if (current === undefined || current === '.') continue
      if (current === 'r' || current === 'R' || current === 'e' || current === 'E' || current === 'y' || current === 'Y') {
        continue
      }
      buildingSet(grid, x, y, 'D')
    }
  }
}

/* ------------------------------------------------------------------ */
/* Dragon den: 128x96, 4x3 footprint                                   */
/* ------------------------------------------------------------------ */

/** Bouldered rock face with a lit left side and shade into the right. */
function denRockAt(x: number, y: number, lit: boolean): string {
  const course = Math.floor(y / 12)
  const joint = (x + (course % 2) * 11) % 24
  let ch = lit ? 's' : 'd'
  if (joint === 0) ch = 'd'
  else if (joint === 1) ch = lit ? 'S' : 's'
  if (y % 12 === 0) ch = 'd'
  if (cellNoise(x, y, 17) === 0) ch = lit ? 'S' : 's'
  if (cellNoise(x, y, 23) === 0) ch = 'A'
  if (cellNoise(x, y, 31) === 0) ch = 'D'
  return ch
}

function composeDragonDenBig(): PixelFrame {
  const W = 128
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  // Right buttress: the east border cliff continues through the sprite.
  // It rises off the top edge and fills the right boundary with rock.
  for (let y = 0; y < H; y++) {
    const left = 98 + Math.round(Math.sin(y / 13) * 4)
    for (let x = left - 2; x < left; x++) buildingSet(grid, x, y, 'D')
    for (let x = left; x < W; x++) {
      const lit = x <= left + 2
      let ch = denRockAt(x, y, lit)
      if (x >= 120) ch = y % 9 < 4 ? 'd' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  for (const [cx, y0, y1] of [[106, 0, 34], [114, 18, 62], [102, 44, 95], [122, 30, 78]] as const) {
    for (let y = y0; y <= y1; y++) {
      const x = cx + Math.round(Math.sin(y / 6) * 1.5)
      buildingSet(grid, x, y, 'D')
      buildingSet(grid, x - 1, y, 'd')
    }
  }

  // Main mound: a broad rock mass with a rounded left slope and a ridge top.
  for (let x = 0; x < 100; x++) {
    let top: number
    if (x < 34) {
      const t = Math.max(0, (x - 2) / 32)
      top = Math.round(95 - 79 * Math.pow(t, 0.62))
    } else {
      top = 16 + (cellNoise(x, 3, 7) === 0 ? 1 : 0)
    }
    if (x < 2) top = 95
    for (let y = top; y < H; y++) {
      const lit = x < 58 || y < 26
      let ch = denRockAt(x, y, lit)
      if (x > 88) ch = y % 8 < 3 ? 'd' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }

  // Boulder bumps along the ridge break the skyline.
  for (const [bx, by, br] of [[30, 18, 5], [48, 14, 6], [68, 15, 5], [86, 18, 4]] as const) {
    for (let y = by - 3; y <= by + 3; y++) {
      for (let x = bx - br; x <= bx + br; x++) {
        const dx = (x - bx) / br
        const dy = (y - by) / 3
        if (dx * dx + dy * dy > 1) continue
        buildingSet(grid, x, y, denRockAt(x, y, dx < 0.2))
      }
    }
    for (let i = 0; i < br; i++) {
      buildingSet(grid, bx - i, by - 2 + Math.floor(i / 2), 'S')
    }
  }

  // Large boulders break the courses into natural rock masses.
  const denBoulders: ReadonlyArray<readonly [number, number, number, number]> = [
    [12, 78, 10, 7],
    [26, 52, 8, 6],
    [44, 30, 9, 6],
    [62, 22, 8, 5],
    [82, 30, 9, 6],
    [104, 50, 8, 7],
    [112, 78, 9, 6],
    [20, 40, 7, 5],
    [98, 64, 7, 6],
    [96, 84, 8, 5]
  ]
  for (const [bx, by, brx, bry] of denBoulders) {
    for (let y = by - bry; y <= by + bry; y++) {
      for (let x = bx - brx; x <= bx + brx; x++) {
        const dx = (x - bx) / brx
        const dy = (y - by) / bry
        if (dx * dx + dy * dy > 1) continue
        let ch = denRockAt(x, y, dx < 0.2)
        if (dx < -0.4 && dy < 0.2) ch = 'S'
        if (dx < -0.7 && dy < -0.2) ch = 'A'
        if (dx > 0.5) ch = 'D'
        buildingSet(grid, x, y, ch)
      }
    }
  }

  // Mouth: a wide arch cut into the mound.
  const mouthSpan = (y: number): readonly [number, number] | null => {
    if (y < 36) return null
    const t = (y - 36) / 59
    const half = 16 + 18 * Math.pow(t, 0.7)
    return [Math.round(60 - half), Math.round(60 + half)]
  }
  for (let y = 36; y < H; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    for (let x = span[0]; x <= span[1]; x++) {
      const edge = Math.min(x - span[0], span[1] - x)
      let ch = 'K'
      if (edge < 2) ch = 'n'
      else if (edge < 5) ch = 'k'
      if (y < 40) ch = edge < 3 ? 'n' : 'k'
      buildingSet(grid, x, y, ch)
    }
  }
  // Depth streaks cast from the arch.
  for (const [sx, len] of [[46, 18], [54, 24], [66, 20], [74, 16]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, sx, 38 + i, 'K')
      buildingSet(grid, sx + 1, 38 + i, 'k')
    }
  }
  // Dark pillars and a floor give the mouth depth without lighting it.
  for (const [px, len] of [[40, 22], [52, 30], [68, 26], [80, 20]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, px - 1, 44 + i, 'd')
      buildingSet(grid, px, 44 + i, 'k')
      buildingSet(grid, px + 1, 44 + i, 'K')
    }
  }
  for (let y = 90; y < H; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    for (let x = span[0]; x <= span[1]; x++) {
      let ch = 'k'
      if (y === 90) ch = 'd'
      if (y >= 94) ch = 'K'
      if (cellNoise(x, y, 13) === 0) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
  }
  for (const [px, py] of [[44, 92], [58, 93], [72, 92], [84, 94]] as const) {
    buildingSet(grid, px, py, 'd')
    buildingSet(grid, px + 1, py, 'D')
  }
  // Stalactites hanging into the mouth.
  const teeth: ReadonlyArray<readonly [number, number, number]> = [
    [38, 36, 9],
    [48, 36, 13],
    [58, 36, 8],
    [68, 36, 12],
    [78, 36, 9],
    [86, 36, 6]
  ]
  for (const [tx, ty, len] of teeth) {
    for (let i = 0; i < len; i++) {
      const w = i < 3 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = 'd'
        if (dx < 0) ch = 'S'
        else if (dx > 0) ch = 'D'
        if (i === len - 1) ch = 'D'
        buildingSet(grid, tx + dx, ty + i, ch)
      }
    }
  }
  // Two low teeth at the threshold.
  for (const [tx, len] of [[30, 5], [90, 4]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, tx, 95 - i, i === len - 1 ? 'D' : 'd')
      buildingSet(grid, tx - 1, 95 - i, 'S')
    }
  }

  // Mouth rim: light the top-left edge, darken the bottom-right.
  for (let y = 36; y < H; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    const [l, r] = span
    buildingSet(grid, l - 1, y, y < 60 ? 'S' : 's')
    buildingSet(grid, l - 2, y, y < 60 ? 's' : 'd')
    buildingSet(grid, r + 1, y, y < 60 ? 'd' : 'D')
    buildingSet(grid, r + 2, y, 'D')
  }
  for (let x = 44; x <= 76; x++) {
    buildingSet(grid, x, 35, x < 60 ? 'S' : 's')
    buildingSet(grid, x, 34, x < 60 ? 's' : 'd')
  }

  // Claw scores raked across the lintel.
  const gashes: ReadonlyArray<readonly [number, number, number]> = [
    [36, 22, 11],
    [48, 20, 13],
    [62, 23, 10],
    [74, 21, 12]
  ]
  for (const [gx, gy, len] of gashes) {
    for (let i = 0; i < len; i++) {
      const x = gx + i
      const y = gy + Math.round(i * 1.1)
      buildingSet(grid, x, y, 'D')
      buildingSet(grid, x - 1, y + 1, 'A')
      buildingSet(grid, x + 1, y - 1, 'd')
    }
  }

  // Old scorch fanning out from the entrance.
  const sootStreaks: ReadonlyArray<readonly [number, number, number, number]> = [
    [26, 88, 6, 72],
    [26, 90, 8, 76],
    [26, 92, 12, 82],
    [26, 94, 16, 88],
    [26, 95, 20, 93],
    [94, 88, 106, 74],
    [94, 90, 104, 78],
    [94, 92, 100, 84],
    [94, 94, 98, 90],
    [94, 95, 112, 94]
  ]
  for (const [x0, y0, x1, y1] of sootStreaks) {
    drawLine(grid, x0, y0, x1, y1, 'c')
    drawLine(grid, x0, y0 + 1, x1, y1 + 1, 'C')
  }
  for (const [sx, sy, sr] of [[24, 90, 5], [96, 90, 5]] as const) {
    for (let y = sy - sr; y <= sy + sr; y++) {
      for (let x = sx - sr; x <= sx + sr; x++) {
        const dx = (x - sx) / sr
        const dy = (y - sy) / sr
        if (dx * dx + dy * dy > 1) continue
        if (cellNoise(x, y, 7) < 3) buildingSet(grid, x, y, 'c')
        else if (cellNoise(x, y, 11) < 3) buildingSet(grid, x, y, 'C')
      }
    }
  }

  // Bones at the lip: a horned skull, long bones, and fragments.
  for (let y = 84; y <= 87; y++) {
    for (let x = 18; x <= 22; x++) buildingSet(grid, x, y, 'B')
  }
  buildingSet(grid, 17, 85, 'b')
  buildingSet(grid, 23, 85, 'b')
  buildingSet(grid, 19, 86, 'K')
  buildingSet(grid, 21, 86, 'K')
  buildingSet(grid, 20, 88, 'b')
  buildingSet(grid, 19, 89, 'b')
  buildingSet(grid, 21, 89, 'b')
  buildingSet(grid, 18, 84, 'B')
  buildingSet(grid, 22, 84, 'B')
  buildingSet(grid, 16, 83, 'B')
  buildingSet(grid, 17, 82, 'b')
  buildingSet(grid, 24, 83, 'B')
  buildingSet(grid, 23, 82, 'b')
  // Ribcage on the left base.
  for (let i = 0; i < 4; i++) {
    const rx = 8 + i * 2
    for (let y = 86; y <= 90; y++) {
      buildingSet(grid, rx, y, y === 86 ? 'B' : 'b')
    }
  }
  buildingRun(grid, 8, 14, 90, 'b')
  for (let y = 86; y <= 90; y++) buildingSet(grid, 7, y, y === 86 ? 'B' : 'b')
  drawLine(grid, 8, 91, 16, 93, 'b')
  drawLine(grid, 8, 90, 16, 92, 'B')
  buildingSet(grid, 7, 91, 'B')
  buildingSet(grid, 17, 93, 'B')
  drawLine(grid, 98, 88, 108, 91, 'b')
  drawLine(grid, 98, 87, 108, 90, 'B')
  buildingSet(grid, 97, 88, 'B')
  buildingSet(grid, 109, 91, 'B')
  drawLine(grid, 104, 93, 112, 94, 'b')
  buildingSet(grid, 103, 93, 'B')
  buildingSet(grid, 113, 94, 'B')
  buildingSet(grid, 14, 94, 'b')
  buildingSet(grid, 92, 94, 'b')
  buildingSet(grid, 93, 93, 'B')

  outlineSilhouette(grid)
  // The right edge continues the border cliff: repaint the boundary column
  // with rock so the silhouette outline never reads as a cut.
  for (let y = 0; y < H; y++) {
    const ch = y % 9 < 4 ? 's' : y % 9 < 7 ? 'd' : 'D'
    buildingSet(grid, W - 1, y, ch)
    if (y % 13 === 0) buildingSet(grid, W - 2, y, 'S')
  }
  return grid.map((row) => row.join(''))
}

const DRAGON_DEN_BIG: PixelFrame = composeDragonDenBig()

/* ------------------------------------------------------------------ */
/* Volcano: 192x160, 6x5 footprint                                     */
/* ------------------------------------------------------------------ */

/** Basalt with broad light and shade, sparse speckles, and no grid. */
function basaltAt(x: number, y: number, lit: boolean): string {
  let ch = lit ? 's' : 'd'
  if (x < 40) ch = lit ? 'S' : 's'
  if (x > 150) ch = 'D'
  if (cellNoise(x, y, 19) === 0) ch = lit ? 'A' : 's'
  if (cellNoise(x, y, 29) === 0) ch = 'D'
  return ch
}

function composeVolcanoBig(): PixelFrame {
  const W = 192
  const H = 160
  const grid = emptyBuildingGrid(W, H)
  const baseY = 150

  const coneTop = (x: number): number => {
    if (x < 64) {
      const t = (64 - x) / 64
      let top = 34 + 116 * Math.pow(t, 0.8)
      if (x >= 30 && x <= 48) top -= 16
      if (x >= 16 && x <= 26) top -= 5
      top += cellNoise(x, 11, 7) - 3
      return Math.round(top)
    }
    if (x > 128) {
      const t = (x - 128) / 64
      let top = 34 + 116 * Math.pow(t, 0.8)
      if (x >= 140 && x <= 156) top -= 10
      top += cellNoise(x, 11, 7) - 3
      return Math.round(top)
    }
    const dx = (x - 96) / 32
    return Math.round(34 - 15 * Math.sqrt(Math.max(0, 1 - dx * dx)))
  }

  // Mountain body.
  for (let x = 0; x < W; x++) {
    const top = Math.max(0, coneTop(x))
    if (top >= baseY) continue
    const lit = x < 96
    for (let y = top; y < baseY; y++) {
      let ch = basaltAt(x, y, lit)
      if (x > 158) ch = y % 12 < 5 ? 'd' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  // Large boulder masses give the flanks their form.
  const flankBoulders: ReadonlyArray<readonly [number, number, number, number]> = [
    [14, 136, 12, 8],
    [26, 112, 10, 7],
    [40, 88, 9, 6],
    [56, 66, 8, 5],
    [74, 52, 7, 4],
    [120, 54, 7, 4],
    [136, 72, 9, 5],
    [150, 96, 10, 6],
    [166, 120, 11, 7],
    [180, 142, 10, 6]
  ]
  for (const [bx, by, brx, bry] of flankBoulders) {
    for (let y = by - bry; y <= by + bry; y++) {
      for (let x = bx - brx; x <= bx + brx; x++) {
        const dx = (x - bx) / brx
        const dy = (y - by) / bry
        if (dx * dx + dy * dy > 1) continue
        let ch = basaltAt(x, y, x < 96)
        if (dx < -0.4 && dy < 0.2) ch = 'S'
        if (dx < -0.7 && dy < -0.2) ch = 'A'
        if (dx > 0.5) ch = 'D'
        if (dy > 0.6) ch = 'D'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  // Cracks.
  for (const [x0, y0, x1, y1] of [[26, 84, 42, 102], [148, 92, 164, 112], [78, 104, 92, 124], [108, 72, 120, 90], [52, 120, 64, 136]] as const) {
    drawLine(grid, x0, y0, x1, y1, 'D')
    drawLine(grid, x0 + 1, y0, x1 + 1, y1, 'd')
  }

  // Crater: outer rim ring, dark bowl, glowing pool.
  const craterCx = 96
  const craterCy = 34
  const craterRx = 32
  const craterRy = 15
  const bowlRx = 26
  const bowlRy = 11
  fillEllipse(grid, craterCx, craterCy, craterRx, craterRy, 's')
  for (let y = craterCy - craterRy; y <= craterCy + craterRy; y++) {
    const half = ellipseHalf(craterRx, craterRy, craterCy, y)
    if (half < 0) continue
    for (let x = craterCx - half; x <= craterCx + half; x++) {
      const nx = (x - craterCx) / Math.max(1, half)
      let ch = nx < -0.2 ? 'S' : nx < 0.4 ? 's' : 'd'
      if (nx > 0.75) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  fillEllipse(grid, craterCx, craterCy, bowlRx, bowlRy, 'K')
  for (let y = craterCy - bowlRy; y <= craterCy + bowlRy; y++) {
    const half = ellipseHalf(bowlRx, bowlRy, craterCy, y)
    if (half < 0) continue
    for (let x = craterCx - half; x <= craterCx + half; x++) {
      const ny = (y - craterCy) / bowlRy
      let ch = 'K'
      if (ny < -0.4) ch = 'D'
      else if (ny > 0.4) ch = 'd'
      if (Math.abs(x - craterCx) > half - 3) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  // Pool.
  const poolCx = 96
  const poolCy = 36
  const poolRx = 15
  const poolRy = 5
  const drawPool = (): void => {
    for (let y = poolCy - poolRy; y <= poolCy + poolRy; y++) {
      const half = ellipseHalf(poolRx, poolRy, poolCy, y)
      if (half < 0) continue
      for (let x = poolCx - half; x <= poolCx + half; x++) {
        const nx = (x - poolCx) / Math.max(1, half)
        const ny = (y - poolCy) / poolRy
        let ch = 'r'
        if (nx > -0.85 && nx < 0.85 && ny > -0.8) ch = 'R'
        if (nx > -0.7 && nx < 0.7 && ny > -0.6) ch = 'e'
        if (nx > -0.45 && nx < 0.45 && ny > -0.3) ch = 'E'
        if (nx > -0.35 && nx < 0.35 && ny > -0.1) ch = 'y'
        if (nx > -0.15 && nx < 0.15 && ny > 0.1) ch = 'Y'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  drawPool()
  for (const [px, py, pr] of [[88, 35, 2], [103, 37, 2], [96, 38, 1]] as const) {
    fillEllipse(grid, px, py, pr, 1, 'r')
  }
  // Rim teeth on the far lip.
  const rimTeeth: ReadonlyArray<readonly [number, number, number]> = [
    [70, 22, 6],
    [80, 20, 9],
    [90, 19, 7],
    [100, 19, 8],
    [110, 20, 9],
    [120, 22, 6]
  ]
  for (const [tx, ty, len] of rimTeeth) {
    for (let i = 0; i < len; i++) {
      const w = i < 3 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = 's'
        if (dx < 0) ch = 'S'
        else if (dx > 0) ch = 'd'
        if (i === 0) ch = 'A'
        if (i === len - 1) ch = 'D'
        buildingSet(grid, tx + dx, ty - i, ch)
      }
    }
  }
  // West spill channel from the pool to the broken notch.
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    const x = Math.round(82 - 5 * t)
    const y = Math.round(36 - 14 * t)
    buildingSet(grid, x, y, 'e')
    buildingSet(grid, x, y + 1, 'y')
    buildingSet(grid, x, y - 1, 'r')
  }
  // South spill channel from the pool through the near lip.
  for (let y = 41; y <= 49; y++) {
    for (let x = 98; x <= 104; x++) {
      buildingSet(grid, x, y, x < 101 ? 'y' : 'e')
    }
  }

  // Rivulets.
  drawRivulet(
    grid,
    [[78, 22], [74, 34], [70, 48], [64, 60], [58, 72], [54, 86], [48, 100], [44, 114], [40, 128], [36, 142], [34, 148]],
    5,
    3
  )
  drawRivulet(
    grid,
    [[100, 49], [102, 60], [99, 72], [104, 84], [101, 96], [106, 108], [103, 120], [108, 132], [105, 144], [106, 148]],
    5,
    3
  )
  for (let y = 74; y <= 82; y++) {
    const x = 54 + Math.round(Math.sin(y / 3))
    buildingSet(grid, x, y, 'e')
    buildingSet(grid, x + 1, y, 'y')
    buildingSet(grid, x - 1, y, 'r')
  }
  drawRivulet(
    grid,
    [[54, 80], [48, 92], [42, 104], [36, 116], [30, 128], [24, 140], [18, 148]],
    4,
    3
  )

  // Base rubble.
  for (let x = 0; x < W; x++) {
    const top = 144 + cellNoise(x, 5, 7)
    for (let y = top; y < H; y++) {
      let ch = y < top + 2 ? 's' : y < top + 5 ? 'd' : 'D'
      if (cellNoise(x, y, 17) === 0) ch = 'S'
      if (cellNoise(x, y, 23) === 0) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  const boulders: ReadonlyArray<readonly [number, number, number, number]> = [
    [14, 150, 15, 8],
    [42, 152, 12, 6],
    [68, 150, 13, 7],
    [92, 153, 11, 5],
    [118, 151, 12, 6],
    [144, 152, 13, 6],
    [170, 150, 12, 8],
    [187, 153, 7, 5]
  ]
  for (const [bx, by, brx, bry] of boulders) {
    for (let y = by - bry; y <= by + bry; y++) {
      for (let x = bx - brx; x <= bx + brx; x++) {
        const dx = (x - bx) / brx
        const dy = (y - by) / bry
        if (dx * dx + dy * dy > 1) continue
        let ch = 'd'
        if (dy < -0.3) ch = 's'
        if (dx < -0.4 && dy < 0.2) ch = 'S'
        if (dx < -0.7 && dy < -0.2) ch = 'A'
        if (dx > 0.5) ch = 'D'
        if (cellNoise(x, y, 13) === 0) ch = 's'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  drawLavaPool(grid, 34, 150, 8, 3)
  drawLavaPool(grid, 106, 150, 8, 3)
  drawLavaPool(grid, 18, 150, 7, 3)

  outlineSilhouette(grid)
  for (let x = 0; x < W; x++) {
    if (grid[H - 1][x] !== '.') buildingSet(grid, x, H - 1, 'D')
  }

  // Two smoke plumes: overlapping puffs that widen and drift apart.
  const wispA: ReadonlyArray<readonly [number, number, number, number]> = [
    [84, 20, 3, 2],
    [82, 16, 3, 2],
    [80, 12, 4, 2],
    [77, 8, 4, 2],
    [74, 4, 5, 2],
    [70, 0, 4, 1]
  ]
  const wispB: ReadonlyArray<readonly [number, number, number, number]> = [
    [110, 22, 3, 2],
    [112, 18, 3, 2],
    [115, 14, 4, 2]
  ]
  for (const wisp of [wispA, wispB]) {
    for (const [cx, cy, rx, ry] of wisp) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x - cx) / rx
          const dy = (y - cy) / ry
          if (dx * dx + dy * dy > 1) continue
          let ch = 'M'
          if (dx > 0.1 || dy > 0.2) ch = 'm'
          if (dy > 0.6) ch = 'S'
          buildingSet(grid, x, y, ch)
        }
      }
    }
  }
  // Detached puffs at the tops suggest the plumes breaking apart.
  for (const [cx, cy, rx, ry] of [[68, 0, 2, 1], [78, 2, 2, 1], [118, 10, 2, 1]] as const) {
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        if (dx * dx + dy * dy > 1) continue
        buildingSet(grid, x, y, 'M')
      }
    }
  }

  return grid.map((row) => row.join(''))
}
const VOLCANO_BIG: PixelFrame = composeVolcanoBig()

/* ------------------------------------------------------------------ */
/* Lava flow: 32x32, 1x1 footprint, two frames                         */
/* ------------------------------------------------------------------ */

/**
 * One connectable rivulet piece. The opaque band spans columns 9-22 and the
 * lava channel spans 11-20 at the top and bottom edges. The band meanders by
 * at most two pixels in the middle, and both frames share the same mask.
 * The top and bottom rows are forced to identical colors in both frames, so
 * a vertical run merges even when neighbouring tiles are on different
 * animation phases.
 */
function composeLavaFlow(frame: number): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyBuildingGrid(W, H)
  const offsetAt = (y: number): number => {
    if (y === 0 || y === H - 1) return 0
    return Math.round(2 * Math.sin((y / H) * Math.PI * 2))
  }
  for (let y = 0; y < H; y++) {
    const off = offsetAt(y)
    const bandLeft = 9 + off
    const bandRight = 22 + off
    const lavaLeft = 11 + off
    const lavaRight = 20 + off
    for (let x = bandLeft; x <= bandRight; x++) {
      let ch = 'C'
      if (x <= bandLeft) ch = 'a'
      if (x >= bandRight) ch = 'c'
      if ((y + x) % 9 === 0 && x > bandLeft + 1 && x < bandRight - 1) ch = 'c'
      buildingSet(grid, x, y, ch)
    }
    for (let x = lavaLeft; x <= lavaRight; x++) {
      const edge = Math.min(x - lavaLeft, lavaRight - x)
      let ch = 'r'
      if (edge >= 1) ch = 'R'
      if (edge >= 2) ch = 'e'
      if (edge >= 3) ch = 'E'
      if (edge >= 4) ch = 'y'
      buildingSet(grid, x, y, ch)
    }
    const coreCenter = frame === 0 ? 14 : 17
    for (let x = coreCenter + off - 1; x <= coreCenter + off + 1; x++) {
      if (x >= lavaLeft && x <= lavaRight) buildingSet(grid, x, y, 'Y')
    }
    const streakPhase = frame === 0 ? 4 : 8
    if ((y + streakPhase) % 12 < 3) {
      const sx = coreCenter + off + (frame === 0 ? 2 : -2)
      for (let i = 0; i < 3; i++) {
        if (y + i < H - 1) buildingSet(grid, sx, y + i, 'y')
      }
    }
    const bubbleY = frame === 0 ? 8 : 14
    const bubbleX = frame === 0 ? 15 : 18
    if (y === bubbleY || y === bubbleY + 1) {
      for (let x = bubbleX + off - 1; x <= bubbleX + off + 1; x++) {
        if (x >= lavaLeft && x <= lavaRight) buildingSet(grid, x, y, 'Y')
      }
    }
  }
  // Force identical edge rows for phase-independent stacking.
  for (const y of [0, H - 1]) {
    for (let x = 9; x <= 22; x++) {
      let ch = 'C'
      if (x <= 9) ch = 'a'
      if (x >= 22) ch = 'c'
      buildingSet(grid, x, y, ch)
    }
    for (let x = 11; x <= 20; x++) {
      const edge = Math.min(x - 11, 20 - x)
      let ch = 'r'
      if (edge >= 1) ch = 'R'
      if (edge >= 2) ch = 'e'
      if (edge >= 3) ch = 'E'
      if (edge >= 4) ch = 'y'
      buildingSet(grid, x, y, ch)
    }
    for (let x = 13; x <= 16; x++) buildingSet(grid, x, y, 'Y')
  }
  return grid.map((row) => row.join(''))
}

const LAVA_FLOW_A: PixelFrame = composeLavaFlow(0)
const LAVA_FLOW_B: PixelFrame = composeLavaFlow(1)

/* ------------------------------------------------------------------ */
/* Glacier: 128x96, 4x3 footprint                                      */
/* ------------------------------------------------------------------ */

/** One stepped ice tier: a pale crenellated top and a coursed front face. */
/** One stepped ice tier: a pale crenellated top and a coursed front face. */
function drawIceTier(grid: string[][], x0: number, y0: number, x1: number, y1: number, tier: number): void {
  for (let x = x0; x <= x1; x++) {
    const merlon = (x - x0) % 12 < 6 ? 0 : 2
    const top = y0 + merlon
    for (let y = top; y <= y0 + 3; y++) {
      let ch = y === top ? 'w' : y === top + 1 ? 'W' : 's'
      if (x > x1 - 8) ch = y === top ? 'W' : 's'
      buildingSet(grid, x, y, ch)
    }
    for (let y = y0 + 4; y <= y1; y++) {
      const rel = (x - x0) / Math.max(1, x1 - x0)
      let ch = rel < 0.25 ? 'i' : rel < 0.7 ? 'I' : rel < 0.88 ? 't' : 'T'
      const course = Math.floor((y - y0) / 13)
      const joint = (x + (course % 2) * 11) % 23
      if (joint === 0) ch = rel < 0.5 ? 't' : 'T'
      if (joint === 1) ch = rel < 0.5 ? 'i' : 'I'
      if ((y - y0) % 13 === 0) ch = rel < 0.5 ? 'i' : 't'
      if ((y - y0) % 13 === 1) ch = rel < 0.5 ? 'I' : 'T'
      if (cellNoise(x, y, 19) === 0) ch = rel < 0.5 ? 's' : 'I'
      if (cellNoise(x, y, 29) === 0) ch = 'd'
      if (y > y1 - 4) ch = rel < 0.5 ? 't' : 'T'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = x0; x <= x1; x++) buildingSet(grid, x, y1, 'T')
  for (let x = x0 + 8; x <= x1 - 8; x += 15) {
    if (tier === 0 && x > 30 && x < 78) continue
    const len = 3 + cellNoise(x, tier, 4)
    for (let i = 0; i < len; i++) {
      buildingSet(grid, x, y0 + 4 + i, i === len - 1 ? 'W' : 'i')
    }
  }
}

/** The frozen fall on the right shoulder, locked in vertical striations. */
function drawFrozenWaterfall(grid: string[][]): void {
  const segments: ReadonlyArray<readonly [number, number, number, number]> = [
    [92, 14, 104, 34],
    [104, 34, 110, 58],
    [110, 58, 116, 88]
  ]
  for (const [x0, y0, x1, y1] of segments) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps
      const cx = Math.round(x0 + (x1 - x0) * t)
      const y = Math.round(y0 + (y1 - y0) * t)
      const half = 2 + Math.round(1.5 * Math.sin(t * Math.PI))
      for (let dx = -half; dx <= half; dx++) {
        const edge = Math.abs(dx) / Math.max(1, half)
        let ch = 'i'
        if (edge < 0.7) ch = 'W'
        if (edge < 0.3) ch = 'w'
        if (dx < -half + 1) ch = 's'
        if (dx > half - 1) ch = 't'
        if ((y + dx) % 5 === 0) ch = edge < 0.5 ? 'W' : 'i'
        if ((y + dx) % 8 === 0) ch = 't'
        buildingSet(grid, cx + dx, y, ch)
      }
    }
  }
  for (let y = 86; y <= 92; y++) {
    const t = (y - 86) / 6
    const half = Math.round(3 + 8 * t)
    for (let x = 116 - half; x <= 116 + half; x++) {
      const edge = Math.abs(x - 116) / Math.max(1, half)
      let ch = edge < 0.35 ? 'W' : edge < 0.7 ? 's' : 'i'
      if (y > 90) ch = 't'
      if (cellNoise(x, y, 7) === 0) ch = 'w'
      if (cellNoise(x, y, 11) === 0) ch = 't'
      buildingSet(grid, x, y, ch)
    }
  }
  for (const [sx, len] of [[108, 3], [112, 4], [116, 5], [120, 3], [124, 2]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, sx, 92 - i, i === len - 1 ? 'W' : 'i')
    }
  }
  for (const [ix, iy, len] of [[98, 28, 4], [106, 46, 5], [112, 70, 4]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, ix, iy + i, i === len - 1 ? 'W' : 'i')
    }
  }
}

function composeGlacier(): PixelFrame {
  const W = 128
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  // Contact shadow at the base, wider than the ice foot.
  for (let y = 92; y < H; y++) {
    const t = (y - 92) / 3
    const half = Math.round(64 - 5 * t)
    for (let x = 64 - half; x <= 64 + half; x++) {
      let ch = 'D'
      if (Math.abs(x - 64) > half - 10) ch = 'd'
      if (y === 92) ch = 'd'
      buildingSet(grid, x, y, ch)
    }
  }

  // Base tier and its tall corner towers.
  drawIceTier(grid, 4, 58, 124, 92, 0)
  for (const [bx0, bx1] of [[4, 18], [110, 124]] as const) {
    for (let y = 48; y <= 92; y++) {
      for (let x = bx0; x <= bx1; x++) {
        let ch = x < bx0 + 4 ? 'i' : x > bx1 - 4 ? 't' : 'I'
        if (y % 9 === 0) ch = 't'
        if (cellNoise(x, y, 17) === 0) ch = 'W'
        if (cellNoise(x, y, 23) === 0) ch = 'd'
        buildingSet(grid, x, y, ch)
      }
    }
    for (let x = bx0; x <= bx1; x++) {
      const merlon = (x - bx0) % 6 < 3 ? 0 : 1
      buildingSet(grid, x, 48 - merlon, 'W')
      buildingSet(grid, x, 49 - merlon, 's')
    }
  }

  // Middle tier and its tall corner towers.
  drawIceTier(grid, 16, 34, 112, 58, 1)
  for (const [bx0, bx1] of [[16, 28], [100, 112]] as const) {
    for (let y = 26; y <= 58; y++) {
      for (let x = bx0; x <= bx1; x++) {
        let ch = x < bx0 + 3 ? 'i' : x > bx1 - 3 ? 't' : 'I'
        if (y % 9 === 0) ch = 't'
        if (cellNoise(x, y, 19) === 0) ch = 'W'
        if (cellNoise(x, y, 29) === 0) ch = 'd'
        buildingSet(grid, x, y, ch)
      }
    }
    for (let x = bx0; x <= bx1; x++) {
      const merlon = (x - bx0) % 6 < 3 ? 0 : 1
      buildingSet(grid, x, 26 - merlon, 'W')
      buildingSet(grid, x, 27 - merlon, 's')
    }
  }

  // Gate towers frame the cave mouth in front of the middle tier.
  for (const [tx0, tx1] of [[24, 36], [72, 84]] as const) {
    for (let y = 50; y <= 92; y++) {
      for (let x = tx0; x <= tx1; x++) {
        const rel = (x - tx0) / (tx1 - tx0)
        let ch = rel < 0.3 ? 'i' : rel < 0.7 ? 'I' : 't'
        if (y % 9 === 0) ch = 't'
        if (y % 9 === 1) ch = 'I'
        if (cellNoise(x, y, 31) === 0) ch = 'W'
        if (cellNoise(x, y, 37) === 0) ch = 'd'
        buildingSet(grid, x, y, ch)
      }
    }
    for (let x = tx0; x <= tx1; x++) {
      const merlon = (x - tx0) % 6 < 3 ? 0 : 1
      buildingSet(grid, x, 50 - merlon, 'W')
      buildingSet(grid, x, 51 - merlon, 's')
      buildingSet(grid, x, 52 - merlon, 'T')
    }
    for (let y = 50; y <= 92; y++) {
      buildingSet(grid, tx0, y, 'T')
      buildingSet(grid, tx1, y, 'T')
    }
  }

  // Top tier, central keep, and spires.
  drawIceTier(grid, 32, 12, 96, 34, 2)
  // Raised parapet in front of the top tier.
  for (let x = 44; x <= 84; x++) {
    const merlon = (x - 44) % 8 < 4 ? 0 : 2
    const top = 30 - merlon
    for (let y = top; y <= 34; y++) {
      let ch = y === top ? 'W' : y === top + 1 ? 's' : 'I'
      if (x > 76) ch = y === top ? 'W' : 't'
      buildingSet(grid, x, y, ch)
    }
  }
  // Keep.
  for (let y = 8; y <= 16; y++) {
    for (let x = 50; x <= 78; x++) {
      let ch = x < 54 ? 'i' : x > 74 ? 't' : 'I'
      if (y === 8) ch = 'W'
      if (y % 6 === 0) ch = 't'
      if (cellNoise(x, y, 13) === 0) ch = 'W'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 50; x <= 78; x++) {
    const merlon = (x - 50) % 6 < 3 ? 0 : 1
    buildingSet(grid, x, 8 - merlon, 'W')
    buildingSet(grid, x, 9 - merlon, 's')
  }
  // Central spire.
  for (let i = 0; i < 9; i++) {
    const w = i < 4 ? 2 : i < 7 ? 1 : 0
    for (let dx = -w; dx <= w; dx++) {
      let ch = dx < 0 ? 'i' : dx > 0 ? 't' : 'I'
      if (i === 0) ch = 'W'
      if (i === 8) ch = 'W'
      buildingSet(grid, 64 + dx, 8 - i, ch)
    }
  }
  // Keep turrets.
  for (const [tx, len] of [[52, 6], [76, 6]] as const) {
    for (let i = 0; i < len; i++) {
      const w = i < 2 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = dx < 0 ? 'i' : dx > 0 ? 't' : 'I'
        if (i === 0) ch = 'W'
        buildingSet(grid, tx + dx, 8 - i, ch)
      }
    }
  }
  // Side spires.
  for (const [sx, len] of [[40, 7], [88, 8]] as const) {
    for (let i = 0; i < len; i++) {
      const w = i < 3 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = dx < 0 ? 'i' : dx > 0 ? 't' : 'I'
        if (i === 0) ch = 'W'
        buildingSet(grid, sx + dx, 12 - i, ch)
      }
    }
  }

  // Deep cracks in the ice walls.
  for (const [x0, y0, x1, y1] of [[24, 70, 30, 88], [96, 44, 102, 56], [44, 20, 48, 32], [80, 20, 76, 32]] as const) {
    drawLine(grid, x0, y0, x1, y1, 'd')
    drawLine(grid, x0 + 1, y0, x1 + 1, y1, 'T')
  }

  // Cave mouth: a tall rounded arch.
  const mouthSpan = (y: number): readonly [number, number] | null => {
    if (y < 60) return null
    const t = (y - 60) / 32
    const half = 6 + 14 * Math.pow(t, 0.6)
    return [Math.round(54 - half), Math.round(54 + half)]
  }
  for (let y = 60; y <= 92; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    for (let x = span[0]; x <= span[1]; x++) {
      const edge = Math.min(x - span[0], span[1] - x)
      let ch = 'K'
      if (edge < 2) ch = 'n'
      else if (edge < 5) ch = 'k'
      if (y < 64) ch = edge < 3 ? 'n' : 'k'
      buildingSet(grid, x, y, ch)
    }
  }
  // Dark pillars and a floor inside the mouth.
  for (const [px, len] of [[44, 18], [64, 16]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, px, 72 + i, 'k')
      buildingSet(grid, px + 1, 72 + i, 'K')
    }
  }
  for (let y = 90; y <= 92; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    for (let x = span[0]; x <= span[1]; x++) {
      let ch = 'k'
      if (y === 90) ch = 'n'
      if (cellNoise(x, y, 13) === 0) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
  }
  // A single distant ice vein gives the mouth depth without lighting it.
  for (let y = 80; y <= 84; y++) {
    if (y % 2 === 0) buildingSet(grid, 54, y, 'I')
  }
  // Bright ice rim around the mouth.
  for (let y = 60; y <= 92; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    const [l, r] = span
    buildingSet(grid, l - 1, y, y < 72 ? 'W' : 's')
    buildingSet(grid, l - 2, y, y < 72 ? 'w' : 'i')
    buildingSet(grid, r + 1, y, y < 72 ? 'i' : 'I')
    buildingSet(grid, r + 2, y, 't')
  }
  for (let x = 48; x <= 60; x++) {
    buildingSet(grid, x, 59, x < 54 ? 'W' : 's')
    buildingSet(grid, x, 58, x < 54 ? 'w' : 'i')
  }
  // Icicle teeth hanging from the arch.
  const teeth: ReadonlyArray<readonly [number, number, number]> = [
    [36, 62, 8],
    [42, 61, 12],
    [48, 60, 7],
    [54, 60, 11],
    [60, 60, 8],
    [66, 61, 12],
    [72, 62, 7]
  ]
  for (const [tx, ty, len] of teeth) {
    for (let i = 0; i < len; i++) {
      const w = i < 3 ? 2 : i < 6 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = 'I'
        if (dx < 0) ch = 'i'
        else if (dx > 0) ch = 't'
        if (i === 0) ch = 'W'
        if (i === len - 1) ch = 't'
        buildingSet(grid, tx + dx, ty + i, ch)
      }
    }
  }
  // Floor teeth.
  for (const [tx, len] of [[40, 6], [68, 5]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, tx, 92 - i, i === len - 1 ? 'W' : 'I')
      buildingSet(grid, tx - 1, 92 - i, 'i')
      buildingSet(grid, tx + 1, 92 - i, 't')
    }
  }

  drawFrozenWaterfall(grid)

  // Snow drifts piled on the ledges.
  for (const [dx, dy, dr] of [[10, 59, 5], [118, 59, 4], [22, 35, 4], [106, 35, 4], [36, 13, 3], [92, 13, 3]] as const) {
    fillEllipse(grid, dx, dy, dr, 2, 's')
    for (let i = 0; i < dr; i++) buildingSet(grid, dx - i, dy - 1, 'W')
  }

  outlineSilhouette(grid)
  // Keep the contact shadow dark rather than outlined.
  for (let y = 92; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] === 'o') buildingSet(grid, x, y, y === 92 ? 'd' : 'D')
    }
  }
  return grid.map((row) => row.join(''))
}
const GLACIER: PixelFrame = composeGlacier()

/* ------------------------------------------------------------------ */
/* Bank                                                                */
/* ------------------------------------------------------------------ */

export const monumentsSprites: {
  dragonDenBig: PixelSprite
  volcanoBig: PixelSprite
  lavaFlow: PixelSprite
  glacier: PixelSprite
} = {
  dragonDenBig: { palette: DRAGON_DEN_PALETTE, frames: [DRAGON_DEN_BIG], frameMs: 1000 },
  volcanoBig: { palette: VOLCANO_BIG_PALETTE, frames: [VOLCANO_BIG], frameMs: 1000 },
  lavaFlow: { palette: LAVA_FLOW_PALETTE, frames: [LAVA_FLOW_A, LAVA_FLOW_B], frameMs: 420 },
  glacier: { palette: GLACIER_PALETTE, frames: [GLACIER], frameMs: 1000 }
}
