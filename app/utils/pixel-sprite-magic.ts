/**
 * Native-resolution witchwood buildings and props for the world expansion.
 *
 * Shared 20-color witchwood palette: deep purples, bruised greens, glowing
 * violet and witch-green. Each sprite draws 8-16 of those colors.
 *
 * - witchHouse 96x96, 1 frame, 16-color draw
 * - witchWell 32x32, 2 glow frames, 15-color draw
 * - potionPot 32x32, 4 bubbling frames, 10-color draw
 * - hauntedHouse 96x96, 2 frames with a ghost flicker, 16-color draw
 * - castle 160x128, 1 frame, 16-color draw
 * - dragonDen 64x64, 1 frame, 12-color draw
 * - deadTree 32x32, 1 frame, 8-color draw
 * - gravestone 32x32, 1 frame, 9-color draw
 * - crystalCluster 32x32, 2 frames, 11-color draw
 * - magicMushroom 32x32, 2 frames, 11-color draw
 *
 * Buildings compose at native resolution with the shared grid, noise, and
 * outline helpers. Small props are literal grids. Every frame row is exactly
 * the sprite width; '.' is transparent; light falls from the top left.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingRun, buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

const MAGIC_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  n: '#171020', // cave and window dark
  p: '#2e1f3d', // deep purple shadow
  P: '#432a5c', // purple base
  q: '#5e3d7e', // purple light
  Q: '#8a63a8', // pale violet
  v: '#7a4fc0', // violet glow
  V: '#c39bff', // bright violet glow
  g: '#2c4636', // bruised green shadow
  G: '#3f6247', // bruised green base
  h: '#6aa85a', // witch green
  H: '#a6e07a', // witch green bright
  s: '#5f586e', // stone base
  S: '#857c96', // stone light
  d: '#443e52', // stone shade
  b: '#c9bda8', // bone
  B: '#e6dcc6', // bone light
  w: '#4e3828', // wood base
  W: '#6e5038', // wood light
  y: '#d6f0a0', // window glow
}

/* ------------------------------------------------------------------ */
/* Shared building helpers                                            */
/* ------------------------------------------------------------------ */

function fillRect(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  for (let y = y0; y <= y1; y++) buildingRun(grid, x0, x1, y, ch)
}
function drawGlowWindow(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const edge = x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1
      if (edge) {
        const lit = x <= x0 + 1 && y <= y0 + 1
        buildingSet(grid, x, y, lit ? 'Q' : 'p')
      } else {
        const bright = x < (x0 + x1) / 2 && y < (y0 + y1) / 2
        buildingSet(grid, x, y, bright ? 'H' : 'h')
      }
    }
  }
  buildingRun(grid, x0 - 1, x1 + 1, y1 + 1, 'W')
  buildingRun(grid, x0 - 1, x1 + 1, y1 + 2, 'w')
  const mx = Math.floor((x0 + x1) / 2)
  const my = Math.floor((y0 + y1) / 2)
  for (let y = y0 + 2; y <= y1 - 2; y++) buildingSet(grid, mx, y, 'p')
  buildingRun(grid, x0 + 2, x1 - 2, my, 'p')
}


/* ------------------------------------------------------------------ */
/* Witch house                                                        */
/* ------------------------------------------------------------------ */

function composeWitchHouse(): PixelFrame {
  const W = 96
  const H = 96
  const grid = emptyBuildingGrid(W, H)
  const mid = 46
  const roofTop = 6
  const eaveY = 51
  const ridgeHalf = 5
  const eaveLeft = 8
  const eaveRight = 88

  // Steep crooked gable roof with shingle courses and moss in the shade.
  for (let y = roofTop; y <= eaveY; y++) {
    const t = (y - roofTop) / (eaveY - roofTop)
    const left = Math.round(mid - ridgeHalf - (mid - ridgeHalf - eaveLeft) * t)
    const right = Math.round(mid + ridgeHalf + (eaveRight - (mid + ridgeHalf)) * t)
    const course = Math.floor((y - roofTop) / 4)
    const inCourse = (y - roofTop) % 4
    for (let x = left; x <= right; x++) {
      let ch = inCourse === 0 ? 'Q' : inCourse === 3 ? 'p' : x < mid ? 'q' : 'P'
      if (x < mid && cellNoise(x, y, 37) === 0) ch = 'Q'
      if (x >= mid && cellNoise(x, y, 41) === 0) ch = 'p'
      if (y > 28 && x > mid && cellNoise(x, y, 23) === 0) ch = 'g'
      buildingSet(grid, x, y, ch)
    }
    if (inCourse === 0) {
      for (let x = left + 3 + (course % 4); x <= right; x += 8) buildingSet(grid, x, y, 'p')
    }
  }
  buildingRun(grid, 39, 53, 4, 'Q')
  buildingRun(grid, 39, 53, 5, 'q')

  // Crooked stone chimney riding the left slope.
  for (let y = 0; y <= 35; y++) {
    const cx = 31 + Math.floor(y / 14)
    for (let x = cx - 5; x <= cx + 5; x++) {
      let ch = y % 5 === 2 ? 'S' : 's'
      if (x === cx - 5 || x === cx + 5) ch = 'd'
      else if (cellNoise(x, y, 13) === 0) ch = 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, 24, 38, 0, 'S')
  buildingRun(grid, 25, 37, 1, 's')

  // Round attic window in the gable.
  for (let y = 21; y <= 33; y++) {
    for (let x = 40; x <= 52; x++) {
      const dx = x - 46
      const dy = y - 27
      const d2 = dx * dx + dy * dy
      if (d2 <= 36) {
        if (d2 >= 20) buildingSet(grid, x, y, dx + dy < 0 ? 'Q' : 'q')
        else buildingSet(grid, x, y, dy < 0 ? 'H' : 'h')
      }
    }
  }
  for (let y = 22; y <= 32; y++) buildingSet(grid, 46, y, 'p')
  buildingRun(grid, 41, 51, 27, 'p')

  // Eave shadow.
  buildingRun(grid, 6, 90, 52, 'p')
  buildingRun(grid, 6, 90, 53, 'P')
  buildingRun(grid, 6, 90, 54, 'p')

  // Timber-framed wall with bruised green plaster.
  const wallTop = 55
  const wallBottom = 87
  const wallL = 12
  const wallR = 84
  for (let y = wallTop; y < wallTop + 3; y++) buildingRun(grid, wallL, wallR, y, y === wallTop ? 'P' : 'p')
  for (let y = wallTop + 3; y <= wallBottom; y++) {
    for (let x = wallL; x <= wallR; x++) {
      let ch = x < 48 ? 'G' : 'g'
      if (cellNoise(x, y, 31) === 0) ch = x < 48 ? 'g' : 'G'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = wallTop; y <= wallBottom; y++) {
    for (let x = wallL; x < wallL + 4; x++) buildingSet(grid, x, y, x === wallL ? 'Q' : x === wallL + 3 ? 'p' : 'P')
    for (let x = wallR - 3; x <= wallR; x++) buildingSet(grid, x, y, x === wallR - 3 ? 'P' : x === wallR ? 'p' : 'q')
  }
  // Vertical studs and a mid beam.
  for (let y = wallTop + 3; y <= wallBottom; y++) {
    for (const sx of [34, 60]) {
      buildingSet(grid, sx, y, 'P')
      buildingSet(grid, sx + 1, y, 'p')
    }
  }
  buildingRun(grid, wallL + 4, wallR - 4, 75, 'P')
  buildingRun(grid, wallL + 4, wallR - 4, 76, 'p')

  drawGlowWindow(grid, 20, 61, 32, 73)
  drawGlowWindow(grid, 64, 61, 76, 73)

  // Arched plank door with a lit edge, hinges and a knob.
  const doorL = 42
  const doorR = 54
  const doorTop = 65
  const doorBottom = 87
  for (let y = doorTop; y <= doorBottom; y++) {
    const arch = y < 71 ? Math.floor((71 - y) / 2) : 0
    for (let x = doorL + arch; x <= doorR - arch; x++) {
      let ch = y < 69 ? 'n' : x % 3 === 0 ? 'W' : 'w'
      if (y >= 69 && x === doorL + arch + 1) ch = 'W'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, doorL + arch - 1, y, 'p')
    buildingSet(grid, doorR - arch + 1, y, 'p')
  }
  buildingRun(grid, doorL - 1, doorR + 1, doorTop - 1, 'P')
  buildingRun(grid, doorL - 1, doorR + 1, doorTop - 2, 'p')
  buildingRun(grid, doorL + 2, doorL + 6, 75, 'd')
  buildingRun(grid, doorL + 2, doorL + 6, 83, 'd')
  buildingSet(grid, doorR - 3, 78, 'H')

  // Hanging violet lantern beside the door.
  fillRect(grid, 36, 69, 39, 75, 'p')
  fillRect(grid, 37, 70, 38, 74, 'V')
  buildingSet(grid, 37, 71, 'H')
  buildingSet(grid, 37, 69, 'Q')
  buildingSet(grid, 38, 69, 'Q')
  buildingSet(grid, 37, 76, 'p')
  buildingSet(grid, 38, 76, 'p')

  // Staggered stone foundation with moss.
  for (let y = 88; y <= 95; y++) {
    for (let x = 10; x <= 86; x++) {
      const inStone = (x + (y % 2) * 4) % 8
      let ch = inStone === 0 || inStone === 7 ? 'd' : inStone === 1 ? 'S' : 's'
      if (y === 88) ch = 'S'
      if (y >= 94) ch = 'd'
      if (cellNoise(x, y, 17) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

const WITCH_HOUSE: PixelFrame = composeWitchHouse()

/* ------------------------------------------------------------------ */
/* Haunted house                                                      */
/* ------------------------------------------------------------------ */

function composeHauntedHouse(ghost: boolean): PixelFrame {
  const W = 96
  const H = 96
  const grid = emptyBuildingGrid(W, H)
  const mid = 46
  const roofTop = 8
  const eaveY = 48
  const ridgeHalf = 4
  const eaveLeft = 12
  const eaveRight = 84

  // Sagging gable roof with missing shingles and moss in the damp corners.
  for (let y = roofTop; y <= eaveY; y++) {
    const t = (y - roofTop) / (eaveY - roofTop)
    const left = Math.round(mid - ridgeHalf - (mid - ridgeHalf - eaveLeft) * t)
    const right = Math.round(mid + ridgeHalf + (eaveRight - (mid + ridgeHalf)) * t)
    const course = Math.floor((y - roofTop) / 4)
    const inCourse = (y - roofTop) % 4
    for (let x = left; x <= right; x++) {
      const hole = (x >= 29 && x <= 32 && y >= 20 && y <= 24) || (x >= 61 && x <= 64 && y >= 30 && y <= 35)
      if (hole) continue
      let ch = inCourse === 0 ? 'q' : inCourse === 3 ? 'p' : x < mid ? 'P' : 'p'
      if (x < mid && cellNoise(x, y, 43) === 0) ch = 'q'
      if (x >= mid && cellNoise(x, y, 47) === 0) ch = 'P'
      if (y > 34 && cellNoise(x, y, 29) === 0) ch = 'g'
      buildingSet(grid, x, y, ch)
    }
    if (inCourse === 0) {
      for (let x = left + 4 + (course % 3); x <= right; x += 9) buildingSet(grid, x, y, 'p')
    }
  }
  // The right eave sags away from the ridge.
  for (let x = 48; x <= 84; x++) {
    const sag = Math.round(3 * Math.sin(((x - 48) / 36) * Math.PI))
    for (let y = eaveY + 1; y <= eaveY + 1 + sag; y++) buildingSet(grid, x, y, y === eaveY + 1 ? 'p' : 'P')
  }
  // Broken ridge cap.
  buildingRun(grid, 40, 52, 6, 'q')
  buildingRun(grid, 40, 44, 7, 'p')
  buildingRun(grid, 48, 52, 7, 'p')

  // Crooked stone chimney.
  for (let y = 0; y <= 32; y++) {
    const cx = 60 + Math.floor(y / 10)
    for (let x = cx - 4; x <= cx + 4; x++) {
      let ch = y % 5 === 2 ? 'S' : 's'
      if (x === cx - 4 || x === cx + 4) ch = 'd'
      else if (cellNoise(x, y, 11) === 0) ch = 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, 54, 68, 0, 'S')
  buildingRun(grid, 55, 67, 1, 's')

  // Wall: damp plaster, exposed timber, and a sagging top plate.
  const wallTop = 52
  const wallBottom = 86
  const wallL = 16
  const wallR = 80
  for (let y = wallTop; y < wallTop + 3; y++) buildingRun(grid, wallL, wallR, y, y === wallTop ? 'P' : 'p')
  for (let y = wallTop + 3; y <= wallBottom; y++) {
    for (let x = wallL; x <= wallR; x++) {
      let ch = x < 48 ? 'g' : 'G'
      if (cellNoise(x, y, 37) === 0) ch = x < 48 ? 'G' : 'g'
      if (cellNoise(x, y, 53) === 0) ch = 'p'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = wallTop; y <= wallBottom; y++) {
    for (let x = wallL; x < wallL + 3; x++) buildingSet(grid, x, y, x === wallL ? 'S' : 'p')
    for (let x = wallR - 2; x <= wallR; x++) buildingSet(grid, x, y, x === wallR ? 'p' : 'P')
  }
  // Exposed studs and a broken brace.
  for (let y = wallTop + 3; y <= wallBottom; y++) {
    for (const sx of [36, 58]) {
      buildingSet(grid, sx, y, 'P')
      buildingSet(grid, sx + 1, y, 'p')
    }
  }
  for (let i = 0; i < 14; i++) buildingSet(grid, 20 + i, 56 + i, 'p')
  buildingRun(grid, wallL + 3, wallR - 3, 74, 'p')

  // Left window: boarded shut.
  const lwL = 24
  const lwR = 34
  const lwTop = 60
  const lwBottom = 72
  for (let y = lwTop; y <= lwBottom; y++) {
    for (let x = lwL; x <= lwR; x++) {
      const edge = x <= lwL + 1 || x >= lwR - 1 || y <= lwTop + 1 || y >= lwBottom - 1
      buildingSet(grid, x, y, edge ? (x <= lwL + 1 && y <= lwTop + 1 ? 'S' : 'p') : 'n')
    }
  }
  for (let i = 0; i < 3; i++) {
    const by = lwTop + 3 + i * 4
    buildingRun(grid, lwL + 2, lwR - 2, by, 'W')
    buildingRun(grid, lwL + 2, lwR - 2, by + 1, 'w')
  }
  buildingRun(grid, lwL - 1, lwR + 1, lwBottom + 1, 'W')
  buildingRun(grid, lwL - 1, lwR + 1, lwBottom + 2, 'w')

  // Right window: dark glass, the ghost's window.
  const rwL = 62
  const rwR = 72
  const rwTop = 58
  const rwBottom = 70
  for (let y = rwTop; y <= rwBottom; y++) {
    for (let x = rwL; x <= rwR; x++) {
      const edge = x <= rwL + 1 || x >= rwR - 1 || y <= rwTop + 1 || y >= rwBottom - 1
      buildingSet(grid, x, y, edge ? (x <= rwL + 1 && y <= rwTop + 1 ? 'S' : 'p') : 'n')
    }
  }
  buildingRun(grid, rwL - 1, rwR + 1, rwBottom + 1, 'W')
  buildingRun(grid, rwL - 1, rwR + 1, rwBottom + 2, 'w')
  buildingSet(grid, 67, 64, 'H')

  // Door hanging askew on one hinge.
  const doorL = 42
  const doorR = 54
  const doorTop = 68
  const doorBottom = 86
  for (let y = doorTop; y <= doorBottom; y++) {
    const skew = y < 72 ? 2 : 0
    for (let x = doorL + skew; x <= doorR + skew; x++) {
      let ch = y < 71 ? 'n' : x % 3 === 0 ? 'W' : 'w'
      if (y >= 71 && x === doorL + skew + 1) ch = 'W'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, doorL + skew - 1, y, 'p')
    buildingSet(grid, doorR + skew + 1, y, 'p')
  }
  buildingRun(grid, doorL - 1, doorR + 3, doorTop - 1, 'p')
  buildingRun(grid, doorL + 2, doorL + 6, 78, 'd')
  buildingSet(grid, doorR - 2, 80, 'H')

  // Dead vines climbing the left wall.
  for (let i = 0; i < 18; i++) {
    const vx = 18 + Math.round(3 * Math.sin(i / 3))
    const vy = 58 + i
    buildingSet(grid, vx, vy, i % 3 === 0 ? 'h' : 'G')
    if (i % 4 === 0) buildingSet(grid, vx + 1, vy, 'h')
  }

  // Staggered stone foundation with moss.
  for (let y = 87; y <= 95; y++) {
    for (let x = 12; x <= 84; x++) {
      const inStone = (x + (y % 2) * 4) % 8
      let ch = inStone === 0 || inStone === 7 ? 'd' : inStone === 1 ? 'S' : 's'
      if (y === 87) ch = 'S'
      if (y >= 94) ch = 'd'
      if (cellNoise(x, y, 19) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }

  outlineSilhouette(grid)

  if (ghost) {
    // Pale face and trailing sheet inside the right window.
    for (let y = 60; y <= 64; y++) {
      for (let x = 65; x <= 69; x++) {
        const corner = (x === 65 || x === 69) && (y === 60 || y === 64)
        if (!corner) buildingSet(grid, x, y, 'B')
      }
    }
    buildingSet(grid, 66, 62, 'n')
    buildingSet(grid, 68, 62, 'n')
    buildingSet(grid, 67, 64, 'n')
    for (let y = 65; y <= 68; y++) {
      const inset = y === 68 ? 1 : 0
      for (let x = 64 + inset; x <= 70 - inset; x++) buildingSet(grid, x, y, y === 68 ? 'H' : 'B')
    }
    buildingSet(grid, 64, 66, 'H')
    buildingSet(grid, 70, 66, 'H')
    buildingSet(grid, 63, 61, 'V')
    buildingSet(grid, 71, 63, 'V')
    buildingSet(grid, 66, 59, 'V')
  }

  return grid.map((row) => row.join(''))
}

const HAUNTED_HOUSE_FRAME_0: PixelFrame = composeHauntedHouse(false)
const HAUNTED_HOUSE_FRAME_1: PixelFrame = composeHauntedHouse(true)

/* ------------------------------------------------------------------ */
/* Castle                                                             */
/* ------------------------------------------------------------------ */

function stoneFill(grid: string[][], x0: number, y0: number, x1: number, y1: number, seed: number): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const course = Math.floor((y - y0) / 6)
      const joint = (x + (course % 2) * 4) % 8
      let ch = joint === 0 || (y - y0) % 6 === 0 ? 'd' : 's'
      if (x <= x0 + 2) ch = 'S'
      if (x >= x1 - 2) ch = 'd'
      if (cellNoise(x, y, seed) === 0) ch = 'S'
      buildingSet(grid, x, y, ch)
    }
  }
}

function drawCastleWindow(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0; y <= y1; y++) {
    const arch = y < y0 + 4 ? y0 + 4 - y : 0
    for (let x = x0 + arch; x <= x1 - arch; x++) {
      const edge = x === x0 + arch || x === x1 - arch || y === y0 || y === y1
      buildingSet(grid, x, y, edge ? 'p' : y < y0 + 6 ? 'V' : 'y')
    }
  }
  const mx = Math.floor((x0 + x1) / 2)
  for (let y = y0 + 2; y <= y1 - 1; y++) buildingSet(grid, mx, y, 'p')
}

function drawRoseWindow(grid: string[][], cx: number, cy: number, r: number): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy)
      if (d2 > r * r) continue
      if (d2 >= (r - 2) * (r - 2)) buildingSet(grid, x, y, x + y < cx + cy ? 'Q' : 'q')
      else buildingSet(grid, x, y, y < cy ? 'V' : 'v')
    }
  }
  for (let y = cy - r + 2; y <= cy + r - 2; y++) buildingSet(grid, cx, y, 'p')
  buildingRun(grid, cx - r + 2, cx + r - 2, cy, 'p')
}

function drawGate(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0; y <= y1; y++) {
    const arch = y < y0 + 8 ? Math.floor((y0 + 8 - y) / 2) : 0
    for (let x = x0 + arch; x <= x1 - arch; x++) buildingSet(grid, x, y, 'n')
    buildingSet(grid, x0 + arch - 1, y, 'p')
    buildingSet(grid, x1 - arch + 1, y, 'p')
  }
  // Portcullis bars.
  for (let x = x0 + 4; x <= x1 - 4; x += 4) {
    for (let y = y0 + 10; y <= y1; y++) buildingSet(grid, x, y, 'd')
  }
  for (const y of [y0 + 14, y0 + 24]) buildingRun(grid, x0 + 3, x1 - 3, y, 'd')
  // Torches flanking the gate.
  for (const tx of [x0 - 5, x1 + 3]) {
    fillRect(grid, tx, y0 + 2, tx + 1, y0 + 6, 'p')
    buildingSet(grid, tx, y0 + 3, 'V')
    buildingSet(grid, tx + 1, y0 + 4, 'H')
  }
}

function drawBanner(grid: string[][], poleX: number, poleTop: number, flagRight: number, flagBottom: number): void {
  for (let y = poleTop; y <= 26; y++) {
    buildingSet(grid, poleX, y, 'W')
    buildingSet(grid, poleX + 1, y, 'w')
  }
  buildingSet(grid, poleX, poleTop - 1, 'V')
  buildingSet(grid, poleX + 1, poleTop - 1, 'V')
  for (let y = poleTop + 2; y <= flagBottom; y++) {
    const notch = y > flagBottom - 4 ? Math.floor((y - (flagBottom - 4)) / 2) : 0
    for (let x = poleX + 2; x <= flagRight - notch; x++) {
      let ch = y === poleTop + 2 ? 'V' : 'v'
      if (x === poleX + 2) ch = 'V'
      buildingSet(grid, x, y, ch)
    }
  }
  // Green sigil: a crescent and a spark.
  for (let y = poleTop + 6; y <= poleTop + 12; y++) {
    for (let x = poleX + 12; x <= poleX + 20; x++) {
      const d2 = (x - (poleX + 16)) * (x - (poleX + 16)) + (y - (poleTop + 9)) * (y - (poleTop + 9))
      if (d2 <= 12 && d2 >= 5) buildingSet(grid, x, y, 'H')
    }
  }
  buildingSet(grid, poleX + 16, poleTop + 9, 'H')
}


function composeCastle(): PixelFrame {
  const W = 160
  const H = 128
  const grid = emptyBuildingGrid(W, H)

  // Central keep.
  const keepL = 56
  const keepR = 104
  const keepTop = 26
  const keepBottom = 127
  stoneFill(grid, keepL, keepTop, keepR, keepBottom, 29)
  for (let x = keepL; x <= keepR; x++) {
    if ((x - keepL) % 8 < 4) {
      for (let y = keepTop - 7; y < keepTop; y++) buildingSet(grid, x, y, y === keepTop - 7 ? 'S' : 's')
    }
  }
  drawCastleWindow(grid, 64, 44, 70, 60)
  drawCastleWindow(grid, 90, 44, 96, 60)
  drawRoseWindow(grid, 80, 40, 6)
  drawGate(grid, 70, 90, 90, 120)

  // Left tower and its conical roof.
  stoneFill(grid, 10, 40, 46, 127, 31)
  for (let y = 6; y <= 40; y++) {
    const t = (y - 6) / 34
    const half = Math.round(2 + t * 20)
    for (let x = 28 - half; x <= 28 + half; x++) {
      let ch = y % 4 === 0 ? 'Q' : x < 28 ? 'q' : 'P'
      if (y % 4 === 3) ch = 'p'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingSet(grid, 28, 4, 'V')
  buildingSet(grid, 28, 5, 'V')
  for (const sy of [56, 80, 100]) {
    for (let y = sy; y <= sy + 8; y++) {
      buildingSet(grid, 26, y, 'n')
      buildingSet(grid, 27, y, 'n')
    }
    buildingSet(grid, 26, sy, 'V')
  }

  // Right tower and its conical roof.
  stoneFill(grid, 114, 40, 150, 127, 37)
  for (let y = 6; y <= 40; y++) {
    const t = (y - 6) / 34
    const half = Math.round(2 + t * 20)
    for (let x = 132 - half; x <= 132 + half; x++) {
      let ch = y % 4 === 0 ? 'Q' : x < 132 ? 'q' : 'P'
      if (y % 4 === 3) ch = 'p'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingSet(grid, 132, 4, 'V')
  buildingSet(grid, 132, 5, 'V')
  for (const sy of [56, 80, 100]) {
    for (let y = sy; y <= sy + 8; y++) {
      buildingSet(grid, 132, y, 'n')
      buildingSet(grid, 133, y, 'n')
    }
    buildingSet(grid, 132, sy, 'V')
  }

  // Curtain walls linking the towers to the keep.
  for (const [wl, wr] of [[46, 56], [104, 114]] as const) {
    stoneFill(grid, wl, 76, wr, 127, 41)
    for (let x = wl; x <= wr; x++) {
      if ((x - wl) % 6 < 3) {
        for (let y = 70; y < 76; y++) buildingSet(grid, x, y, y === 70 ? 'S' : 's')
      }
    }
  }

  // Banner on the keep.
  drawBanner(grid, 78, 2, 106, 20)

  // Foundation course.
  for (let y = 121; y <= 127; y++) {
    for (let x = 6; x <= 154; x++) {
      const inStone = (x + (y % 2) * 4) % 8
      let ch = inStone === 0 || inStone === 7 ? 'd' : inStone === 1 ? 'S' : 's'
      if (y === 121) ch = 'S'
      if (y >= 127) ch = 'd'
      if (cellNoise(x, y, 23) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

const CASTLE: PixelFrame = composeCastle()

/* ------------------------------------------------------------------ */
/* Dragon den                                                         */
/* ------------------------------------------------------------------ */

function composeDragonDen(): PixelFrame {
  const W = 64
  const H = 64
  const grid = emptyBuildingGrid(W, H)

  // Rocky mound, lit from the top left and mossy in the damp seams.
  for (let y = 10; y <= 63; y++) {
    const t = (y - 10) / 53
    const half = 14 + t * 18
    const left = Math.round(32 - half)
    const right = Math.round(32 + half)
    for (let x = left; x <= right; x++) {
      const course = Math.floor((y - 10) / 7)
      const joint = (x + (course % 2) * 5) % 10
      let ch = joint === 0 || (y - 10) % 7 === 0 ? 'd' : 's'
      if (x <= left + 3) ch = 'S'
      if (x >= right - 3) ch = 'd'
      if (cellNoise(x, y, 19) === 0) ch = 'S'
      if (cellNoise(x, y, 23) === 0) ch = 'g'
      buildingSet(grid, x, y, ch)
    }
  }

  // Cave mouth, widening toward the ground.
  for (let y = 24; y <= 60; y++) {
    const arch = y < 38 ? Math.floor((38 - y) / 2) : 0
    for (let x = 16 + arch; x <= 48 - arch; x++) buildingSet(grid, x, y, 'n')
  }
  // Jagged stalactites hanging into the mouth.
  for (let x = 18; x <= 46; x += 4) {
    const len = 3 + (x % 3)
    for (let y = 24; y < 24 + len; y++) buildingSet(grid, x, y, 'd')
  }
  // Two violet eyes deep in the dark.
  buildingSet(grid, 26, 40, 'V')
  buildingSet(grid, 27, 40, 'V')
  buildingSet(grid, 38, 40, 'V')
  buildingSet(grid, 39, 40, 'V')
  buildingSet(grid, 26, 41, 'H')
  buildingSet(grid, 39, 41, 'H')
  // A hoard glint under the eyes.
  buildingSet(grid, 31, 48, 'H')
  buildingSet(grid, 33, 49, 'V')
  buildingSet(grid, 35, 48, 'H')

  // Bones and a small skull at the threshold.
  for (let x = 10; x <= 14; x++) buildingSet(grid, x, 57, 'b')
  buildingSet(grid, 10, 56, 'B')
  buildingSet(grid, 14, 58, 'b')
  for (let x = 50; x <= 54; x++) buildingSet(grid, x, 58, 'b')
  buildingSet(grid, 54, 57, 'B')
  buildingSet(grid, 50, 59, 'b')
  // Skull.
  for (let y = 54; y <= 56; y++) {
    for (let x = 11; x <= 13; x++) buildingSet(grid, x, y, 'B')
  }
  buildingSet(grid, 11, 55, 'n')
  buildingSet(grid, 13, 55, 'n')

  // Moss tufts on the mound.
  for (const [mx, my] of [[8, 34], [9, 35], [54, 30], [55, 31], [20, 18], [44, 16], [6, 52], [58, 50]] as const) {
    buildingSet(grid, mx, my, 'h')
    buildingSet(grid, mx + 1, my, 'G')
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

const DRAGON_DEN: PixelFrame = composeDragonDen()

/* ------------------------------------------------------------------ */
/* Small props                                                        */
/* ------------------------------------------------------------------ */

const DEAD_TREE: PixelFrame = [
  '................................',
  '................................',
  '..........oo...............o....',
  '..........oo................o...',
  '.....o....oo...............owo..',
  '....oo....owo..............owo..',
  '....oo.....oo.............owo...',
  '....owo....owoo.........oowo....',
  '.....owo....owo........ohwo.....',
  '......oo....owwo.......owo......',
  '......owo...owwo......owwo......',
  '.......owoo..owwoooooowwwo.o....',
  '........owwo.owwwwwpwwwwo.oo....',
  '........owwwo.owwwwwwwwo...oo...',
  '.......o.owwwowwwwwwwwo...owo...',
  '......oo..owwwwwwwwwwo...owo....',
  '......oo...oowwwwwwwo...owo.....',
  '......owo....owwwwwwo..owo......',
  '.......owo...owwwwwo.oowwo......',
  '........owoo.oWGHwwpowwwwo......',
  '.........owwowWhGwwwwwwoo.......',
  '.........owwwwwwwwwwwwo.........',
  '..........oowwwwnwwwoo..........',
  '............owwwnwwo............',
  '............owwwwwppo...........',
  '............oWWHGwppo...........',
  '............oWpGhwppo...........',
  '............oWWwwwppo...........',
  '............oWWwwwpppoo.........',
  '..........ooWWWwwwpppwwoo.......',
  '........oowwwwoowwwoowwwwoo.....',
  '........oooooo..ooo..oooooo.....',
]

const GRAVESTONE: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..........oooooooooooo..........',
  '..........oSssssssssso..........',
  '...........osssssssdso..........',
  '..........oSssssssssddo.........',
  '.........oSSSSSSSSSSdddo........',
  '.........oSSssssssssSddo........',
  '........oSSSssssssssSdddo.......',
  '........oSSSssssVsssSddo........',
  '........oSSSssssVsssSddo........',
  '........oSSSsVVVVVVVSddo........',
  '........oSSSssssVsssSddo........',
  '........oSSSssssVsssSddo........',
  '........oSSSssvvvvvsSddo........',
  '........oSSSssssVsssSddo........',
  '........oSSSssssVsssSddo........',
  '........oSSSssssssssSddo........',
  '........oSSSssssssssSddo........',
  '........oShSSSSSSSSSSddo........',
  '........oSHhssssssssshdo........',
  '.......ossssssssssssssssoo......',
  '.....oodssssssssssssssssdgoo....',
  '......oddddddddddddddddddgo.....',
  '......ooooooooooooooooooooo.....',
]

const CRYSTAL_CLUSTER_FRAME_0: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................V...............',
  '..............ooVoo.............',
  '..............oqvPo.............',
  '..............oqqPo.............',
  '..............oqqPo.....V.......',
  '..............oqqPo..ooVoo......',
  '..............oqqPo..oqvPo......',
  '..............oqqPo..oqqPo......',
  '........V.....oqqPo..oqqPo......',
  '.......ooVoo..oqqPo..oqqPo......',
  '.......oqvPo..oqqPo..oqqPo......',
  '.......oqvPo..oqqPo..oqqPo......',
  '.......oqvPo..oqqPo..oqqPo......',
  '.......oqvPo..oqqPo..oqqPo......',
  '.......oqvPo..oqqPo..oqqPo......',
  '.......oqvPo.oqqqPVoVVVqPo......',
  '.......oqvPo.oqqqPqqvPPqPo......',
  '.......oqvPo.oqqqPqqvPPqPo......',
  '.......oqvPo.oqqqPqqvPPqPo......',
  '.......oqvPo.oqqqPqqvPPqPo......',
  '......oqqvPPoqqqqPqqvPPqPPo.....',
  '......oqqvPPPqqqqPqqvPPqPPo.....',
  '......ooqpPPPqqqpPqqvPPpPPo.....',
  '........ohssssssssqqpPPsho......',
  '.......ossssssdssssssdsso.......',
  '........ooooooooooooooooo.......',
]

const CRYSTAL_CLUSTER_FRAME_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................H...............',
  '................................',
  '..............ooVoo.............',
  '..............oQVqo.............',
  '..............oQQqo.....H.......',
  '..............oQQqo.............',
  '..............oQQqo..ooVoo......',
  '..............oQQqo..oQVqo......',
  '........H.....oQQqo..oQQqo......',
  '..............oQQqo..oQQqo......',
  '.......ooVoo..oQQqo..oQQqo......',
  '.......oQVqo..oQQqo..oQQqo......',
  '.......oQVqo..oQQqo..oQQqo......',
  '.......oQVqo..oQQqo..oQQqo......',
  '.......oQVqo..oQQqo.HoQQqo......',
  '.......oQVqo..oQQqo..oQQqo......',
  '.......oQVqo.oQQQqVoVVVQqo.H....',
  '.......oQVqo.oQQQqQQVqqQqo......',
  '......HoQVqo.oQQQqQQVqqQqo......',
  '.......oQVqo.oQQQqQQVqqQqo......',
  '.......oQVqo.oQQQqQQVqqQqo......',
  '......oQQVqqoQQQQqQQVqqQqqo.....',
  '......oQQVqqqQQQQqQQVqqQqqo.....',
  '......ooQpqqqQQQpqQQVqqpqqo.....',
  '........ohssssssssQQpqqsho......',
  '.......ossssssdssssssdsso.......',
  '........ooooooooooooooooo.......',
]

const MAGIC_MUSHROOM_FRAME_0: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '....................H...........',
  '................................',
  '......H.......o.................',
  '.........oooooVooooo........H...',
  '.......ooVVVVVVVVVhhoo..........',
  '......oVVhhVVVVVVVhVVVo.........',
  '.....ovvvhvvvvPPPPPPPPPo........',
  '.....ovvvvvvvvPPPPPPPPPo........',
  '....ovvvvvvvvvPPPPPPPhPPo.......',
  '.....ovhvvvvvvhhPPPPPPPo........',
  '.....ovvvvvvvvPPPPPPPPPo........',
  '......ovvvvvvvPPPPPPPPo.........',
  '.......ooqqqqqqqqqqqoo........H.',
  '.........oooqqqqqqoo............',
  '...H........oqqqqo........o.....',
  '...........oBBBBBBo....oooVooo..',
  '...........oBBBBBBo...ovvvPPPPo.',
  '............obbbbo.....oovPPPo..',
  '............obbbbo.......oqqo...',
  '........ooooBbbbbdooooooobbbo...',
  '......ooggggBbbbbdgggggggbbbo...',
  '.......oggggBbbbbdgggggggbbbo...',
  '.......oooooooooooooooooooooo...',
]

const MAGIC_MUSHROOM_FRAME_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '....................H...........',
  '................................',
  '......H.........................',
  '............................H...',
  '..............o.................',
  '.........oooooVooooo............',
  '.......ooVVVVVVVVVHHoo..........',
  '......oVVHHVVVVVVVHVVVo.........',
  '.....ovvvHvvvvPPPPPPPPPo........',
  '.....ovvvvvvvvPPPPPPPPPo........',
  '....ovvvvvvvvvPPPPPPPHPPo.......',
  '.....ovHvvvvvvHHPPPPPPPo........',
  '.....ovvvvvvvvPPPPPPPPPo......H.',
  '......ovvvvvvvPPPPPPPPo.........',
  '...H...ooqqqqqqqqqqqoo..........',
  '.........oooqqqqqqoo............',
  '............oqqqqo........o.....',
  '...........oBBBBBBo....oooVooo..',
  '...........oBBBBBBo...ovvvPPPPo.',
  '............obbbbo.....oovPPPo..',
  '............obbbbo.......oqqo...',
  '........ooooBbbbbdooooooobbbo...',
  '......ooggggBbbbbdgggggggbbbo...',
  '.......oggggBbbbbdgggggggbbbo...',
  '.......oooooooooooooooooooooo...',
]

const WITCH_WELL_FRAME_0: PixelFrame = [
  '................................',
  '.............oooooo.............',
  '.............oqqqqo.............',
  '...........ooQQQQQQoo...........',
  '.........ooqqqqqPPPPPoo.........',
  '.......ooqqqqqqqPPPPPPPoo.......',
  '.....ooqqqqqqqqqPPPPPPPPPoo.....',
  '...ooqqqqqqqqqqqPPPPPPPPPPPoo...',
  '.oooooopppoooooooooooopppoooooo.',
  '.......oWo............oWo.......',
  '.......oWWooooooooooooWWo.......',
  '.......oWwwwwwwwwwwwwwwWo.......',
  '.......oWppppppppppppppWo.......',
  '....oooSSSSSSSSSSSSSSSSSSooo....',
  '....osssssssssssssssssssssso....',
  '....oSssdnnnnnnnnnnnnnndssdo....',
  '....odssdnnnnnnnnnnnnnndssdo....',
  '....oSssdnvvvvvvvvvvvvndssdo....',
  '....oSssdnvHvvHvvHvvHvndssdo....',
  '....odssdnvvvvvvvvvvvvndssdo....',
  '....oSssdnvvvvvvvvvvvvndssdo....',
  '....oSssdnvvvvvvvvvvvvndssdo....',
  '....odssdnnnnnnnnnnnnnndssdo....',
  '....osssssssssssssssssssssso....',
  '...ohhSSSSSSSSSSSSSSSSSSSShho...',
  '...osssssssssssssssssssssssso...',
  '..oSSSSSSSSSSSSSSSSSSSSSSSSSSo..',
  '..oooooooooooooooooooooooooooo..',
  '..osssssssssssssssssssssssssso..',
  '..oSSSSSSSSSSSSSSSSSSSSSSSSSSo..',
  '..osssssssssssssssssssssssssso..',
  '..oooooooooooooooooooooooooooo..',
]

const WITCH_WELL_FRAME_1: PixelFrame = [
  '................................',
  '.............oooooo.............',
  '.............oqqqqo.............',
  '...........ooQQQQQQoo...........',
  '.........ooqqqqqPPPPPoo.........',
  '.......ooqqqqqqqPPPPPPPoo.......',
  '.....ooqqqqqqqqqPPPPPPPPPoo.....',
  '...ooqqqqqqqqqqqPPPPPPPPPPPoo...',
  '.oooooopppoooooooooooopppoooooo.',
  '.......oWo............oWo.......',
  '.......oWWooooooooooooWWo.......',
  '.......oWwwwwwwwwwwwwwwWo.......',
  '.......oWppppppppppppppWo.......',
  '....oooSSSSSSSSSSSSSSSSSSooo....',
  '....osssssssssssssssssssssso....',
  '....oSssdnnnnnnnnnnnnnndssdo....',
  '....odssdnnnnnnnnnnnnnndssdo....',
  '....oSssdnVHVVVVVVVHVVndssdo....',
  '....oSssdnVHVVHHVHVVHVndssdo....',
  '....odssdnVVVVVVVVVVVVndssdo....',
  '....oSssdnVVVHVVVVVVVHndssdo....',
  '....oSssdnVVVVVVVVVVVVndssdo....',
  '....odssdnnnnnnnnnnnnnndssdo....',
  '....osssssssssssssssssssssso....',
  '...ohhSSSSSSSSSSSSSSSSSSSShho...',
  '...osssssssssssssssssssssssso...',
  '..oSSSSSSSSSSSSSSSSSSSSSSSSSSo..',
  '..oooooooooooooooooooooooooooo..',
  '..osssssssssssssssssssssssssso..',
  '..oSSSSSSSSSSSSSSSSSSSSSSSSSSo..',
  '..osssssssssssssssssssssssssso..',
  '..oooooooooooooooooooooooooooo..',
]

const POTION_POT_FRAME_0: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '...............V................',
  '...............VV...............',
  '..............VVV...............',
  '.............VVV................',
  '..............VV................',
  '.....oooooooooooooooooooooo.....',
  '.....oVVVVVVVVVVVVVVVVVVVVo.....',
  '.....oovvvvvvvvvvvvvvvvvvoo.....',
  '.......ohhHhhhhHhhhhHhhho.......',
  '.......ohhhhhHhhhhHhhhhho.......',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqqQqqqqQqqqPPPPQPPPPQPo....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.......VqPPPPPPPPPPPPPPPoV......',
  '......vvooPPPPPPPPPPPPoo.vv.....',
  '......vvv.oqPPPPPPPPPo..vvv.....',
  '........ooWWwWWwWWwWWwoo........',
  '........owwwwwwwwwwwwwwo........',
  '........oooooooooooooooo........',
]

const POTION_POT_FRAME_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '...................V............',
  '...................VV...........',
  '..................VVV...........',
  '.................VVV............',
  '..................VV............',
  '.....oooooooooooooooooooooo.....',
  '.....oVVVVVVVVVVVVVVVVVVVVo.....',
  '.....oovvvvvvvvvvvvvvvvvvoo.....',
  '.......ohhhHhhhhhHhhhHhho.......',
  '.......ohhhhhhHhhhhHhhhho.......',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqqQqqqqQqqqPPPPQPPPPQPo....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.......VqPPPPPPPPPPPPPPPoV......',
  '......vvooPPPPPPPPPPPPoo.vv.....',
  '......vvv.oqPPPPPPPPPo..vvv.....',
  '........ooWWwWWwWWwWWwoo........',
  '........owwwwwwwwwwwwwwo........',
  '........oooooooooooooooo........',
]

const POTION_POT_FRAME_2: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.............V..................',
  '.............VV.................',
  '............VVV.................',
  '...........VVV..................',
  '............VV..................',
  '.....oooooooooooooooooooooo.....',
  '.....oVVVVVVVVVVVVVVVVVVVVo.....',
  '.....oovvvvvvvvvvvvvvvvvvoo.....',
  '.......ohHhhhhHhHhhhhHhho.......',
  '.......ohhhhHhhhhhhHhhhho.......',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqqQqqqqQqqqPPPPQPPPPQPo....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.......VqPPPPPPPPPPPPPPPoV......',
  '......vvooPPPPPPPPPPPPoo.vv.....',
  '......vvv.oqPPPPPPPPPo..vvv.....',
  '........ooWWwWWwWWwWWwoo........',
  '........owwwwwwwwwwwwwwo........',
  '........oooooooooooooooo........',
]

const POTION_POT_FRAME_3: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.....................V..........',
  '.....................VV.........',
  '....................VVV.........',
  '...................VVV..........',
  '....................VV..........',
  '.....oooooooooooooooooooooo.....',
  '.....oVVVVVVVVVVVVVVVVVVVVo.....',
  '.....oovvvvvvvvvvvHHHvvvvoo.....',
  '.......ohhHhhhhhhhHHhhHho.......',
  '.......ohhhhhHhhHhhhhhhho.......',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqPPPPPPPPPPPPPPPPPPPPPo....',
  '....oqqQqqqqQqqqPPPPQPPPPQPo....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....oqPPPPPPPPPPPPPPPPPPPo.....',
  '.....ooPPPPPPPPPPPPPPPPPPoo.....',
  '.......VqPPPPPPPPPPPPPPPoV......',
  '......vvooPPPPPPPPPPPPoo.vv.....',
  '......vvv.oqPPPPPPPPPo..vvv.....',
  '........ooWWwWWwWWwWWwoo........',
  '........owwwwwwwwwwwwwwo........',
  '........oooooooooooooooo........',
]

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const magicSprites: {
  witchHouse: PixelSprite
  witchWell: PixelSprite
  potionPot: PixelSprite
  hauntedHouse: PixelSprite
  castle: PixelSprite
  dragonDen: PixelSprite
  deadTree: PixelSprite
  gravestone: PixelSprite
  crystalCluster: PixelSprite
  magicMushroom: PixelSprite
} = {
  witchHouse: { palette: MAGIC_PALETTE, frames: [WITCH_HOUSE], frameMs: 1000 },
  witchWell: { palette: MAGIC_PALETTE, frames: [WITCH_WELL_FRAME_0, WITCH_WELL_FRAME_1], frameMs: 900 },
  potionPot: { palette: MAGIC_PALETTE, frames: [POTION_POT_FRAME_0, POTION_POT_FRAME_1, POTION_POT_FRAME_2, POTION_POT_FRAME_3], frameMs: 420 },
  hauntedHouse: { palette: MAGIC_PALETTE, frames: [HAUNTED_HOUSE_FRAME_0, HAUNTED_HOUSE_FRAME_1], frameMs: 700 },
  castle: { palette: MAGIC_PALETTE, frames: [CASTLE], frameMs: 1000 },
  dragonDen: { palette: MAGIC_PALETTE, frames: [DRAGON_DEN], frameMs: 1000 },
  deadTree: { palette: MAGIC_PALETTE, frames: [DEAD_TREE], frameMs: 1000 },
  gravestone: { palette: MAGIC_PALETTE, frames: [GRAVESTONE], frameMs: 1000 },
  crystalCluster: { palette: MAGIC_PALETTE, frames: [CRYSTAL_CLUSTER_FRAME_0, CRYSTAL_CLUSTER_FRAME_1], frameMs: 900 },
  magicMushroom: { palette: MAGIC_PALETTE, frames: [MAGIC_MUSHROOM_FRAME_0, MAGIC_MUSHROOM_FRAME_1], frameMs: 900 },
}
