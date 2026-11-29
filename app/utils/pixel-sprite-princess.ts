/**
 * The princess tower for Willow Hollow.
 *
 * Grids and palettes:
 * - `princessTower` 64x128 (2x4 footprint), one static frame, 14-color
 *   palette: pale stone in six values, gold in three, ivy green in two,
 *   warm window light in two, and the shared outline. The pennant reuses
 *   the window cream and the gold trim.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in the palette; '.' is transparent.
 * - Hard pixels only, no anti-aliasing. Light falls from the top left, so
 *   lit edges face up and left and shade piles into the bottom right. The
 *   shared outline is #2a2431.
 * - The tower is composed at native resolution and anchored at its base
 *   row, like every other building in the bank. It reads tall and lonely:
 *   a slender stone shaft, one warm window at the crown, a golden cone
 *   with a finial, ivy on two flanks, and a mossy weathered plinth.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingRun, buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

const PRINCESS_TOWER_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#d9d2bf', // sunlit stone
  l: '#bdb5a1', // stone light
  m: '#9a917d', // stone mid
  s: '#776f61', // stone shade
  d: '#554f45', // stone deep
  D: '#35312b', // mortar, dark openings
  y: '#d9b45a', // gold
  Y: '#f2d98e', // gold light
  z: '#a67c34', // gold shade
  g: '#4f7a43', // ivy green
  G: '#7aa45c', // ivy light
  w: '#ffc46a', // window glow
  W: '#fff2c8', // window bright
}

/** One pale stone pixel: staggered courses, lit top-left, shaded bottom-right. */
function towerStone(x: number, y: number, seed: number): string {
  const course = Math.floor(y / 4)
  const row = y % 4
  const joint = (x + (course % 2) * 4) % 8
  if (row === 0 || joint === 0) return 'd'
  if (joint === 1 || row === 1) return 'L'
  if (joint === 7 || row === 3) return 's'
  const noise = cellNoise(x, y, seed)
  if (noise === 0) return 'l'
  if (noise === 1) return 's'
  return 'm'
}

/** True when a grid cell holds an opaque pixel. */
function isSolid(grid: string[][], x: number, y: number): boolean {
  const row = grid[y]
  if (row === undefined) return false
  const ch = row[x]
  return ch !== undefined && ch !== '.'
}

/** Stone fill with a round drum: lit on the left, shaded on the right. */
function fillTowerStone(grid: string[][], x0: number, x1: number, y0: number, y1: number, seed: number): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / Math.max(1, x1 - x0)
      let ch = towerStone(x, y, seed)
      if (t < 0.1) ch = cellNoise(x, y, 5) === 0 ? 'L' : 'l'
      else if (t > 0.9) ch = cellNoise(x, y, 5) === 0 ? 'D' : 's'
      buildingSet(grid, x, y, ch)
    }
  }
}

/** A narrow arrow slit with a one-pixel stone surround. */
function drawArrowSlit(grid: string[][], cx: number, y0: number, y1: number): void {
  for (let y = y0 - 1; y <= y1 + 1; y++) {
    buildingSet(grid, cx - 2, y, 's')
    buildingSet(grid, cx + 1, y, 's')
  }
  buildingRun(grid, cx - 2, cx + 1, y0 - 1, 's')
  buildingRun(grid, cx - 2, cx + 1, y1 + 1, 's')
  for (let y = y0; y <= y1; y++) {
    buildingSet(grid, cx - 1, y, 'D')
    buildingSet(grid, cx, y, 'D')
  }
}

/** The crown window: an arched warm-lit opening with a mullion and sill. */
function drawWindow(grid: string[][]): void {
  for (let y = 43; y <= 55; y++) {
    for (let x = 23; x <= 40; x++) buildingSet(grid, x, y, 'D')
  }
  for (let y = 44; y <= 55; y++) {
    const inset = y === 44 ? 3 : y === 45 ? 1 : 0
    for (let x = 25 + inset; x <= 38 - inset; x++) {
      const bright = y <= 49 && x <= 31
      buildingSet(grid, x, y, bright ? 'W' : 'w')
    }
  }
  for (let y = 44; y <= 55; y++) {
    buildingSet(grid, 31, y, 'D')
    buildingSet(grid, 32, y, 'D')
  }
  for (let x = 25; x <= 38; x++) {
    buildingSet(grid, x, 49, 'D')
    buildingSet(grid, x, 50, 'D')
  }
  buildingRun(grid, 22, 41, 56, 'y')
  buildingRun(grid, 22, 41, 57, 'L')
  buildingRun(grid, 22, 41, 58, 's')
}

/** A cream pennant with gold trim, hung from the window ledge. */
function drawBanner(grid: string[][]): void {
  buildingRun(grid, 41, 48, 56, 'D')
  buildingSet(grid, 49, 56, 'y')
  buildingRun(grid, 43, 49, 57, 'Y')
  for (let y = 58; y <= 65; y++) {
    buildingSet(grid, 43, y, 'Y')
    for (let x = 44; x <= 48; x++) buildingSet(grid, x, y, 'W')
    buildingSet(grid, 49, y, 'z')
  }
  buildingRun(grid, 43, 48, 66, 'W')
  buildingRun(grid, 43, 47, 67, 'W')
  buildingRun(grid, 43, 46, 68, 'W')
  buildingSet(grid, 45, 61, 'y')
  buildingSet(grid, 46, 61, 'y')
  buildingSet(grid, 45, 62, 'y')
  buildingSet(grid, 46, 62, 'y')
  buildingRun(grid, 43, 46, 69, 's')
}

/** The weathered plinth: a stepped flare, foundation boulders, moss, cracks. */
function drawPlinth(grid: string[][]): void {
  for (let y = 119; y <= 127; y++) {
    const left = y === 119 ? 13 : y === 120 ? 12 : y === 121 ? 11 : 10
    const right = y === 119 ? 50 : y === 120 ? 51 : y === 121 ? 52 : 53
    for (let x = left; x <= right; x++) {
      const t = (x - 10) / 43
      let ch = towerStone(x, y, 23)
      if (t < 0.1) ch = cellNoise(x, y, 5) === 0 ? 'L' : 'l'
      else if (t > 0.9) ch = cellNoise(x, y, 5) === 0 ? 'D' : 's'
      if (cellNoise(x, y, 7) === 0) ch = 's'
      if (cellNoise(x, y, 11) === 0) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = 124; y <= 127; y++) {
    const left = y === 124 ? 8 : 7
    const right = y === 124 ? 10 : 11
    for (let x = left; x <= right; x++) {
      let ch = y === 124 ? 'L' : x <= 8 ? 'l' : x >= 10 ? 's' : 'm'
      if (cellNoise(x, y, 17) === 0) ch = 's'
      buildingSet(grid, x, y, ch)
    }
    const rLeft = y === 124 ? 53 : 52
    const rRight = y === 124 ? 55 : 56
    for (let x = rLeft; x <= rRight; x++) {
      let ch = y === 124 ? 'L' : x <= 53 ? 'l' : x >= 55 ? 's' : 'm'
      if (cellNoise(x, y, 19) === 0) ch = 's'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = 119; y <= 127; y++) {
    for (let x = 7; x <= 56; x++) {
      if (!isSolid(grid, x, y)) continue
      const n = cellNoise(x, y, 13)
      const edge = x < 15 || x > 48
      if (y >= 125 && n < 4) buildingSet(grid, x, y, n === 0 ? 'G' : 'g')
      else if (y >= 122 && (edge ? n < 3 : n === 0)) buildingSet(grid, x, y, n === 1 ? 'G' : 'g')
      else if (y >= 119 && edge && n === 0) buildingSet(grid, x, y, 'g')
    }
  }
  for (let y = 122; y <= 126; y++) buildingSet(grid, 20, y, 'D')
  buildingSet(grid, 21, 124, 'D')
  buildingSet(grid, 22, 124, 'D')
  for (let y = 120; y <= 125; y++) buildingSet(grid, 44, y, 'D')
  buildingSet(grid, 43, 122, 'D')
  buildingSet(grid, 42, 122, 'D')
}

/** Ivy on two flanks: a wavy stem with alternating leaf clusters. */
function drawIvy(grid: string[][]): void {
  for (let y = 127; y >= 62; y--) {
    const age = 127 - y
    const x = 18 + Math.round(Math.sin(age / 6) * 2)
    buildingSet(grid, x, y, 'g')
    if (age % 5 === 0) {
      const dir = (age / 5) % 2 === 0 ? -1 : 1
      buildingSet(grid, x + dir, y, 'G')
      buildingSet(grid, x + dir * 2, y - 1, 'G')
      buildingSet(grid, x + dir, y - 1, 'g')
    }
    if (age % 7 === 0) {
      buildingSet(grid, x + 1, y, 'G')
      buildingSet(grid, x + 2, y - 1, 'g')
    }
  }
  for (let y = 127; y >= 80; y--) {
    const age = 127 - y
    const x = 46 + Math.round(Math.sin(age / 5 + 2) * 2)
    buildingSet(grid, x, y, 'g')
    if (age % 5 === 0) {
      const dir = (age / 5) % 2 === 0 ? 1 : -1
      buildingSet(grid, x + dir, y, 'G')
      buildingSet(grid, x + dir * 2, y - 1, 'G')
      buildingSet(grid, x + dir, y - 1, 'g')
    }
    if (age % 7 === 0) {
      buildingSet(grid, x - 1, y, 'G')
      buildingSet(grid, x - 2, y - 1, 'g')
    }
  }
}

/**
 * 64x128 princess tower: a tall slender stone shaft under a golden cone
 * with a finial, a warm-lit arched window at the crown, a cream pennant
 * from the sill, ivy climbing two flanks, and a mossy weathered plinth.
 */
function composePrincessTower(): PixelFrame {
  const grid = emptyBuildingGrid(64, 128)

  // ---- Finial: a gold spike and ball above the cone.
  buildingRun(grid, 31, 32, 0, 'Y')
  buildingRun(grid, 31, 32, 1, 'y')
  buildingRun(grid, 30, 33, 2, 'Y')
  buildingRun(grid, 29, 34, 3, 'Y')
  buildingRun(grid, 29, 34, 4, 'y')
  buildingRun(grid, 30, 33, 5, 'z')

  // ---- Golden cone: tile courses, a lit left slope, a shaded right slope.
  const roofTop = 6
  const roofBase = 36
  for (let y = roofTop; y <= roofBase; y++) {
    const t = (y - roofTop) / (roofBase - roofTop)
    const half = Math.max(1, Math.round(1 + 22 * Math.pow(t, 0.9)))
    const left = 32 - half
    const right = 31 + half
    const inCourse = (y - roofTop) % 4
    for (let x = left; x <= right; x++) {
      const lit = x < 32
      let ch = lit ? 'Y' : 'y'
      if (inCourse === 0) ch = lit ? 'y' : 'z'
      else if (inCourse === 3) ch = lit ? 'Y' : 'z'
      if ((x - left) % 7 === 0) ch = lit ? 'y' : 'z'
      const edge = (x - left) / Math.max(1, right - left)
      if (edge < 0.1) ch = 'Y'
      else if (edge > 0.9) ch = 'z'
      buildingSet(grid, x, y, ch)
    }
  }

  // ---- Gold rim and eave shadow over the crown chamber.
  buildingRun(grid, 7, 56, 37, 'Y')
  buildingRun(grid, 7, 56, 38, 'y')
  buildingRun(grid, 6, 57, 39, 'Y')
  buildingRun(grid, 6, 57, 40, 'y')
  buildingRun(grid, 6, 57, 41, 'z')

  // ---- Crown chamber: a pale stone drum under the eave.
  fillTowerStone(grid, 12, 51, 42, 58, 31)

  // ---- The lit window at the very top.
  drawWindow(grid)

  // ---- Corbel table between the chamber and the shaft.
  buildingRun(grid, 14, 49, 59, 'L')
  buildingRun(grid, 14, 49, 60, 'l')
  buildingRun(grid, 14, 49, 61, 's')
  for (let x = 15; x <= 48; x++) {
    buildingSet(grid, x, 62, (x - 15) % 4 < 2 ? 'D' : 's')
  }

  // ---- Slender shaft with two arrow slits.
  fillTowerStone(grid, 16, 47, 63, 118, 19)
  drawArrowSlit(grid, 32, 82, 90)
  drawArrowSlit(grid, 32, 102, 110)

  // ---- Weathered plinth, moss, and foundation boulders.
  drawPlinth(grid)

  // ---- Ivy on two flanks.
  drawIvy(grid)

  // ---- The pennant hangs last, over the corbel and shaft.
  drawBanner(grid)

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/** 64x128 native princess tower (see `composePrincessTower`). */
const PRINCESS_TOWER: PixelFrame = composePrincessTower()

export const princessSprites: {
  princessTower: PixelSprite
} = {
  princessTower: { palette: PRINCESS_TOWER_PALETTE, frames: [PRINCESS_TOWER], frameMs: 1000 },
}
