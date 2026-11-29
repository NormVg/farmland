/**
 * Region-scale witchwood buildings and props for the world expansion.
 *
 * Shared 20-color witchwood palette: deep purples, bruised greens, glowing
 * violet and witch-green. Each sprite draws 8-16 of those colors.
 *
 * - hauntedHouse 160x160 (5x5 tiles), 2 frames with a ghost flicker
 * - witchHouse 128x128 (4x4 tiles), 2 frames with smoke and lantern drift
 * - castle 160x128, 1 frame
 * - dragonDen 64x64, 1 frame
 * - deadTree 64x96 (2x3 tiles), 1 frame
 * - witchWell 32x32 (1x1), 1 frame
 * - potionPot 32x32 (1x1), 2 bubbling frames
 * - gravestoneA/B 32x32 (1x1), 1 frame each
 * - crystalCluster 32x32 (1x1), 1 frame
 * - magicMushroom 32x32 (1x1), 1 frame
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
/** Steep gable roof with shingle courses, lit from the top left. */
function gableRoof(
  grid: string[][],
  apexX: number,
  apexY: number,
  eaveY: number,
  half: number,
  seed: number,
  mossFrom: number,
): void {
  for (let y = apexY; y <= eaveY; y++) {
    const t = (y - apexY) / (eaveY - apexY)
    const hw = Math.round(half * Math.pow(t, 0.88))
    const left = apexX - hw
    const right = apexX + hw
    const course = Math.floor((y - apexY) / 4)
    const inCourse = (y - apexY) % 4
    for (let x = left; x <= right; x++) {
      let ch = inCourse === 0 ? 'Q' : inCourse === 3 ? 'p' : x < apexX ? 'q' : 'P'
      if (x < apexX && cellNoise(x, y, seed) === 0) ch = 'Q'
      if (x >= apexX && cellNoise(x, y, seed + 3) === 0) ch = 'p'
      if (y > mossFrom && cellNoise(x, y, seed + 7) === 0) ch = 'g'
      buildingSet(grid, x, y, ch)
    }
    if (inCourse === 0) {
      for (let x = left + 2 + (course % 3); x <= right - 1; x += 7) buildingSet(grid, x, y, 'p')
    }
  }
}

/** Damp plaster wall with exposed timber studs and a lit left edge. */
function plasterWall(grid: string[][], x0: number, y0: number, x1: number, y1: number, seed: number): void {
  const mid = (x0 + x1) / 2
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let ch = x < mid ? 'G' : 'g'
      if (cellNoise(x, y, seed) === 0) ch = x < mid ? 'g' : 'G'
      if (cellNoise(x, y, seed + 5) === 0) ch = 'p'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = y0; y <= y1; y++) {
    buildingSet(grid, x0, y, 'Q')
    buildingSet(grid, x0 + 1, y, 'G')
    buildingSet(grid, x1 - 1, y, 'p')
    buildingSet(grid, x1, y, 'p')
  }
  for (const sx of [x0 + 8, Math.round(mid) - 2, x1 - 10]) {
    for (let y = y0 + 2; y <= y1; y++) {
      buildingSet(grid, sx, y, 'P')
      buildingSet(grid, sx + 1, y, 'p')
    }
  }
  for (let x = x0; x <= x1; x++) {
    const sag = Math.round(1.5 * Math.sin(((x - x0) / Math.max(1, x1 - x0)) * Math.PI))
    buildingSet(grid, x, y0 + sag, 'P')
    buildingSet(grid, x, y0 + sag + 1, 'p')
  }
  const beamY = y0 + Math.round((y1 - y0) * 0.55)
  buildingRun(grid, x0 + 2, x1 - 2, beamY, 'P')
  buildingRun(grid, x0 + 2, x1 - 2, beamY + 1, 'p')
}

/** Pointed lancet window; the ghost mode flickers between the two frames. */
function lancetWindow(
  grid: string[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  mode: 'boarded' | 'broken' | 'ghost' | 'dark',
  ghost: boolean,
): void {
  const halfW = Math.floor((x1 - x0) / 2)
  const archH = Math.min(12, Math.floor((y1 - y0) * 0.5))
  for (let y = y0; y <= y1; y++) {
    const inset = y < y0 + archH ? Math.round(halfW * Math.pow((y0 + archH - y) / archH, 1.5)) : 0
    const l = x0 + inset
    const r = x1 - inset
    for (let x = l; x <= r; x++) {
      const edge = x === l || x === r || y === y0 || y === y1
      if (edge) {
        buildingSet(grid, x, y, x === l && y < y0 + archH ? 'Q' : 'p')
        continue
      }
      let ch = 'n'
      if (mode === 'broken') {
        if (cellNoise(x, y, 71) === 0) ch = 'Q'
        else if (cellNoise(x, y, 73) === 0) ch = 'S'
      } else if (mode === 'ghost') {
        const cx = (x0 + x1) / 2
        const cy = (y0 + y1) / 2
        const d = Math.abs(x - cx) + Math.abs(y - cy)
        if (ghost) ch = d < 5 ? 'H' : d < 9 ? 'V' : 'v'
        else ch = d < 3 ? 'V' : d < 8 ? 'v' : 'n'
      } else if (mode === 'dark') {
        if (cellNoise(x, y, 79) === 0) ch = 'v'
      }
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, x0 - 1, x1 + 1, y1 + 1, 'S')
  buildingRun(grid, x0 - 1, x1 + 1, y1 + 2, 'd')
  const mx = Math.floor((x0 + x1) / 2)
  for (let y = y0 + archH; y <= y1 - 1; y++) buildingSet(grid, mx, y, 'p')
  buildingRun(grid, x0 + 1, x1 - 1, y0 + archH + 2, 'p')
  if (mode === 'boarded') {
    for (let i = 0; i < 3; i++) {
      const by = y0 + 3 + i * 5
      buildingRun(grid, x0 - 1, x1 + 1, by, 'W')
      buildingRun(grid, x0 - 1, x1 + 1, by + 1, 'w')
    }
  }
}

/* ------------------------------------------------------------------ */
/* Witch house                                                        */
/* ------------------------------------------------------------------ */

function composeWitchHouse(smoke: boolean): PixelFrame {
  const W = 128
  const H = 128
  const grid = emptyBuildingGrid(W, H)

  // Leaning timber-framed walls, drawn first so the roof sits over them.
  const wallTop = 64
  const wallBottom = 124
  for (let y = wallTop; y <= wallBottom; y++) {
    const t = (y - wallTop) / (wallBottom - wallTop)
    const left = Math.round(26 - 8 * t)
    const right = Math.round(104 + 6 * t)
    for (let x = left; x <= right; x++) {
      let ch = x < 64 ? 'G' : 'g'
      if (cellNoise(x, y, 29) === 0) ch = x < 64 ? 'g' : 'G'
      if (cellNoise(x, y, 31) === 0) ch = 'p'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, left, y, 'Q')
    buildingSet(grid, left + 1, y, 'G')
    buildingSet(grid, right - 1, y, 'p')
    buildingSet(grid, right, y, 'p')
  }
  for (let x = 24; x <= 106; x++) {
    const sag = Math.round(2 * Math.sin(((x - 24) / 82) * Math.PI))
    buildingSet(grid, x, wallTop + sag, 'P')
    buildingSet(grid, x, wallTop + sag + 1, 'p')
  }
  for (let x = 22; x <= 108; x++) {
    const y = Math.round(96 + 2 * Math.sin(((x - 22) / 86) * Math.PI))
    buildingSet(grid, x, y, 'P')
    buildingSet(grid, x, y + 1, 'p')
  }
  for (const sx of [38, 64, 90]) {
    for (let y = wallTop + 3; y <= wallBottom; y++) {
      const t = (y - wallTop) / (wallBottom - wallTop)
      const x = Math.round(sx - 4 * t)
      buildingSet(grid, x, y, 'P')
      buildingSet(grid, x + 1, y, 'p')
    }
  }

  // Purple shingle roof with a crooked ridge.
  gableRoof(grid, 66, 8, 64, 52, 37, 40)
  buildingRun(grid, 62, 70, 7, 'Q')
  buildingSet(grid, 66, 5, 'S')
  buildingSet(grid, 66, 6, 'S')

  // Crooked chimney on the right slope.
  for (let y = 14; y <= 46; y++) {
    const cx = 98 + Math.floor((y - 14) / 16)
    for (let x = cx - 5; x <= cx + 5; x++) {
      let ch = y % 5 === 2 ? 'S' : 's'
      if (x === cx - 5 || x === cx + 5) ch = 'd'
      else if (cellNoise(x, y, 17) === 0) ch = 'd'
      else if (x === cx - 4) ch = 'S'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, 90, 104, 14, 'd')
  buildingRun(grid, 91, 103, 15, 'S')

  // Green smoke drifting from the chimney.
  const puffs = smoke
    ? [[100, 11], [97, 7], [101, 3], [98, 0]]
    : [[98, 10], [100, 6], [97, 2], [100, 0]]
  for (const [px, py] of puffs) {
    for (let y = py; y <= py + 2; y++) {
      for (let x = px; x <= px + 2; x++) {
        const edge = x === px || x === px + 2 || y === py || y === py + 2
        buildingSet(grid, x, y, edge ? 'G' : 'h')
      }
    }
    buildingSet(grid, px + 1, py + 1, 'H')
  }

  // Windows with bottles on the sill and herbs over the lintel.
  const window = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || y === y0 || y === y1
        buildingSet(grid, x, y, edge ? (x === x0 && y === y0 ? 'Q' : 'p') : y < y0 + 4 ? 'v' : 'n')
      }
    }
    buildingRun(grid, x0 - 1, x1 + 1, y1 + 1, 'W')
    buildingRun(grid, x0 - 1, x1 + 1, y1 + 2, 'w')
    for (const bx of [x0 + 2, x0 + 5, x0 + 8]) {
      buildingSet(grid, bx, y1 - 1, 'V')
      buildingSet(grid, bx, y1 - 2, 'v')
      buildingSet(grid, bx, y1 - 3, 'H')
    }
    for (let i = 0; i < 5; i++) {
      const hx = x0 + 1 + i * 2
      buildingSet(grid, hx, y0 - 1, 'h')
      buildingSet(grid, hx, y0 - 2, 'G')
      buildingSet(grid, hx + 1, y0 - 2, 'h')
    }
  }
  window(28, 76, 42, 90)
  window(84, 76, 98, 90)

  // Round plank door.
  const dcx = 64
  const dcy = 110
  const dr = 13
  for (let y = dcy - dr; y <= dcy + dr; y++) {
    for (let x = dcx - dr; x <= dcx + dr; x++) {
      const dx = x - dcx
      const dy = y - dcy
      const d2 = dx * dx + dy * dy
      if (d2 > dr * dr) continue
      if (d2 >= (dr - 2) * (dr - 2)) buildingSet(grid, x, y, dx + dy < 0 ? 'W' : 'p')
      else buildingSet(grid, x, y, x % 3 === 0 ? 'w' : 'W')
    }
  }
  for (let y = dcy - dr + 3; y <= dcy + dr - 2; y++) {
    buildingSet(grid, dcx - 4, y, 'w')
    buildingSet(grid, dcx + 4, y, 'w')
  }
  buildingRun(grid, dcx - 8, dcx - 2, dcy - 4, 'd')
  buildingRun(grid, dcx - 8, dcx - 2, dcy + 6, 'd')
  buildingSet(grid, dcx + 6, dcy + 2, 'H')

  // Hanging lantern on an iron bracket beside the door.
  for (let x = 47; x <= 58; x++) buildingSet(grid, x, 85, 'd')
  for (let y = 86; y <= 87; y++) buildingSet(grid, 47, y, 'd')
  buildingRun(grid, 42, 48, 88, 'd')
  for (let y = 89; y <= 97; y++) {
    buildingSet(grid, 43, y, 'p')
    buildingSet(grid, 44, y, smoke ? 'V' : 'Q')
    buildingSet(grid, 45, y, smoke ? 'H' : 'V')
    buildingSet(grid, 46, y, smoke ? 'V' : 'Q')
    buildingSet(grid, 47, y, 'p')
  }
  buildingRun(grid, 42, 48, 98, 'd')
  buildingSet(grid, 45, 89, 'H')

  // Stone step and foundation.
  for (let y = 122; y <= 127; y++) {
    for (let x = 50; x <= 78; x++) {
      const joint = (x + (y % 2) * 3) % 6
      buildingSet(grid, x, y, joint === 0 ? 'd' : y === 122 ? 'S' : 's')
    }
  }
  for (let y = 124; y <= 127; y++) {
    for (let x = 14; x <= 114; x++) {
      const joint = (x + (y % 2) * 4) % 8
      let ch = joint === 0 || joint === 7 ? 'd' : joint === 1 ? 'S' : 's'
      if (y === 124) ch = 'S'
      if (y >= 127) ch = 'd'
      if (cellNoise(x, y, 23) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

const WITCH_HOUSE_FRAME_0: PixelFrame = composeWitchHouse(false)
const WITCH_HOUSE_FRAME_1: PixelFrame = composeWitchHouse(true)

/* ------------------------------------------------------------------ */
/* Haunted house                                                      */
/* ------------------------------------------------------------------ */

function composeHauntedHouse(ghost: boolean): PixelFrame {
  const W = 160
  const H = 160
  const grid = emptyBuildingGrid(W, H)

  // Wing gables sit behind the tall central gable.
  gableRoof(grid, 34, 30, 84, 26, 61, 66)
  gableRoof(grid, 126, 30, 84, 26, 67, 66)

  // Tall crooked chimney on the left slope.
  for (let y = 0; y <= 62; y++) {
    const cx = 54 - Math.floor(y / 18) - (y > 40 ? 1 : 0)
    for (let x = cx - 5; x <= cx + 5; x++) {
      let ch = y % 6 === 2 ? 'S' : 's'
      if (x === cx - 5 || x === cx + 5) ch = 'd'
      else if (cellNoise(x, y, 13) === 0) ch = 'd'
      else if (x === cx - 4) ch = 'S'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, 45, 59, 0, 'd')
  buildingRun(grid, 46, 58, 1, 'S')
  buildingRun(grid, 47, 57, 2, 's')

  // Central gable over the wings and the chimney base.
  gableRoof(grid, 80, 6, 66, 34, 43, 48)

  // Ridge caps and finials.
  buildingRun(grid, 78, 82, 5, 'Q')
  buildingRun(grid, 32, 36, 29, 'Q')
  buildingRun(grid, 124, 128, 29, 'Q')
  buildingSet(grid, 80, 4, 'S')
  buildingSet(grid, 34, 28, 'S')
  buildingSet(grid, 126, 28, 'S')

  // Weathervane on the central ridge.
  for (let y = 0; y <= 5; y++) buildingSet(grid, 80, y, 'S')
  buildingRun(grid, 71, 89, 2, 'd')
  buildingSet(grid, 90, 1, 'd')
  buildingSet(grid, 91, 2, 'd')
  buildingSet(grid, 90, 3, 'd')
  buildingSet(grid, 70, 1, 'd')
  buildingSet(grid, 69, 2, 'd')
  buildingSet(grid, 70, 3, 'd')
  buildingSet(grid, 80, 0, 'V')

  // Attic rose window in the central gable.
  for (let y = 32; y <= 48; y++) {
    for (let x = 72; x <= 88; x++) {
      const dx = x - 80
      const dy = y - 40
      const d2 = dx * dx + dy * dy
      if (d2 > 64) continue
      if (d2 >= 42) buildingSet(grid, x, y, dx + dy < 0 ? 'Q' : 'p')
      else buildingSet(grid, x, y, dy < 0 ? 'V' : 'n')
    }
  }
  for (let y = 34; y <= 46; y++) buildingSet(grid, 80, y, 'p')
  buildingRun(grid, 74, 86, 40, 'p')

  // Walls: wings first, then the central mass.
  plasterWall(grid, 12, 84, 58, 146, 31)
  plasterWall(grid, 102, 84, 148, 146, 37)
  plasterWall(grid, 48, 66, 112, 146, 41)

  // Broken, boarded, ghost-lit, and dark windows.
  lancetWindow(grid, 22, 90, 34, 104, 'broken', ghost)
  lancetWindow(grid, 56, 76, 68, 100, 'boarded', ghost)
  lancetWindow(grid, 92, 76, 104, 100, 'ghost', ghost)
  lancetWindow(grid, 126, 90, 138, 104, 'dark', ghost)

  // Dark doorway under a pointed arch.
  const doorL = 72
  const doorR = 88
  const doorTop = 116
  const doorBottom = 146
  for (let y = doorTop; y <= doorBottom; y++) {
    const inset = y < doorTop + 10 ? Math.round(8 * Math.pow((doorTop + 10 - y) / 10, 1.5)) : 0
    for (let x = doorL + inset; x <= doorR - inset; x++) {
      let ch = 'n'
      if (x === doorL + inset || x === doorR - inset) ch = 'p'
      if (y > doorTop + 12 && x % 3 === 0) ch = 'w'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, doorL - 1, doorR + 1, doorTop + 10, 'P')
  buildingRun(grid, doorL - 1, doorR + 1, doorTop + 11, 'p')
  buildingRun(grid, doorL + 2, doorL + 7, doorTop + 18, 'd')
  buildingRun(grid, doorL + 2, doorL + 7, doorTop + 26, 'd')
  buildingSet(grid, doorR - 3, doorTop + 20, 'V')

  // Hanging lantern beside the door, under the porch roof.
  buildingSet(grid, 68, 116, 'd')
  buildingRun(grid, 65, 71, 117, 'd')
  for (let y = 118; y <= 125; y++) {
    buildingSet(grid, 65, y, 'p')
    buildingSet(grid, 66, y, 'V')
    buildingSet(grid, 67, y, 'H')
    buildingSet(grid, 68, y, 'V')
    buildingSet(grid, 69, y, 'p')
  }
  buildingRun(grid, 65, 71, 126, 'd')

  // Wraparound porch roof, sagging at the middle.
  for (let x = 4; x <= 156; x++) {
    const sag = Math.round(2.5 * Math.sin(((x - 4) / 152) * Math.PI))
    const top = 108 + sag
    for (let y = top; y <= top + 5; y++) {
      const ch = y === top ? 'Q' : y === top + 1 ? 'q' : y === top + 4 ? 'p' : y === top + 5 ? 'o' : 'P'
      buildingSet(grid, x, y, ch)
    }
  }

  // Porch posts, sagging with the beam.
  for (const px of [8, 40, 120, 152]) {
    const sag = Math.round(2.5 * Math.sin(((px - 4) / 152) * Math.PI))
    for (let y = 114 + sag; y <= 150; y++) {
      buildingSet(grid, px, y, 'W')
      buildingSet(grid, px + 1, y, 'w')
      buildingSet(grid, px + 2, y, 'p')
    }
    buildingSet(grid, px, 114 + sag, 'Q')
    buildingSet(grid, px + 1, 114 + sag, 'q')
  }

  // Porch deck.
  for (let y = 146; y <= 150; y++) {
    for (let x = 6; x <= 154; x++) {
      const ch = y === 146 ? 'W' : y === 150 ? 'p' : x % 6 === 0 ? 'w' : 'W'
      buildingSet(grid, x, y, ch)
    }
  }

  // Railing on the outer porch sections.
  for (const [rx0, rx1] of [[12, 36], [124, 148]] as const) {
    buildingRun(grid, rx0, rx1, 139, 'W')
    buildingRun(grid, rx0, rx1, 140, 'w')
    for (let x = rx0 + 2; x <= rx1 - 2; x += 4) {
      for (let y = 141; y <= 145; y++) buildingSet(grid, x, y, 'w')
    }
  }

  // Dead vines climbing the left wing.
  for (let i = 0; i < 52; i++) {
    const vx = 16 + Math.round(4 * Math.sin(i / 4))
    const vy = 88 + i
    buildingSet(grid, vx, vy, i % 3 === 0 ? 'h' : 'G')
    if (i % 5 === 0) buildingSet(grid, vx + 1, vy, 'h')
    if (i % 7 === 0) buildingSet(grid, vx - 1, vy, 'g')
  }

  // Stone foundation.
  for (let y = 150; y <= 156; y++) {
    for (let x = 6; x <= 154; x++) {
      const joint = (x + (y % 2) * 4) % 8
      let ch = joint === 0 || joint === 7 ? 'd' : joint === 1 ? 'S' : 's'
      if (y === 150) ch = 'S'
      if (y >= 155) ch = 'd'
      if (cellNoise(x, y, 19) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }

  // Iron fence at the left of the yard.
  for (let x = 0; x <= 30; x++) {
    buildingSet(grid, x, 152, 'd')
    buildingSet(grid, x, 157, 'd')
  }
  for (let x = 1; x <= 29; x += 4) {
    for (let y = 149; y <= 159; y++) buildingSet(grid, x, y, y === 149 ? 'S' : 'd')
    buildingSet(grid, x - 1, 150, 'd')
    buildingSet(grid, x + 1, 150, 'd')
  }

  // Two leaning gravestones at the right of the yard.
  for (let y = 146; y <= 159; y++) {
    const lean = Math.floor((159 - y) / 7)
    for (let x = 134 + lean; x <= 144 + lean; x++) {
      if (y === 146 && (x < 137 + lean || x > 141 + lean)) continue
      let ch = x <= 136 + lean ? 'S' : x >= 142 + lean ? 'd' : 's'
      if (y >= 156) ch = 'd'
      if (cellNoise(x, y, 23) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = 150; y <= 159; y++) {
    const lean = -Math.floor((159 - y) / 9)
    for (let x = 148 + lean; x <= 156 + lean; x++) {
      if (y === 150 && (x < 150 + lean || x > 154 + lean)) continue
      let ch = x <= 150 + lean ? 'S' : x >= 154 + lean ? 'd' : 's'
      if (y >= 157) ch = 'd'
      if (cellNoise(x, y, 29) === 0) ch = 'h'
      buildingSet(grid, x, y, ch)
    }
  }

  // The ghost's light spills onto the wall in the bright frame.
  if (ghost) {
    for (const [sx, sy] of [[90, 78], [106, 84], [90, 96], [106, 98], [96, 74], [100, 102]] as const) {
      if (grid[sy]?.[sx] === 'G' || grid[sy]?.[sx] === 'g') buildingSet(grid, sx, sy, 'Q')
    }
    for (const [wx, wy] of [[98, 73], [99, 71], [97, 69], [98, 67]] as const) buildingSet(grid, wx, wy, 'V')
  }

  outlineSilhouette(grid)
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

/** Bare twisted dead tree: recursive curved limbs, lit from the top left. */
function composeDeadTree(): PixelFrame {
  const W = 64
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  const stroke = (x0: number, y0: number, x1: number, y1: number, width: number): void => {
    const steps = Math.max(2, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t
      const r = width / 2
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
        for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
          if (dx * dx + dy * dy <= r * r + 0.5) buildingSet(grid, Math.round(x) + dx, Math.round(y) + dy, 'w')
        }
      }
    }
  }
  const curve = (x0: number, y0: number, x1: number, y1: number, bend: number, width: number): void => {
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.max(1, Math.hypot(dx, dy))
    const cx = mx - (dy / len) * bend
    const cy = my + (dx / len) * bend
    const steps = Math.max(4, Math.round(len * 2))
    let px = x0
    let py = y0
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const u = 1 - t
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1
      stroke(px, py, x, y, width)
      px = x
      py = y
    }
  }
  const branch = (x: number, y: number, angle: number, len: number, width: number, depth: number): void => {
    const bend = (cellNoise(Math.round(x), Math.round(y), 13) / 13 - 0.5) * len * 0.5
    const x2 = x + Math.cos(angle) * len
    const y2 = y + Math.sin(angle) * len
    curve(x, y, x2, y2, bend, width)
    if (depth <= 0) return
    const spread = 0.4 + (cellNoise(Math.round(x), Math.round(y), 7) / 7) * 0.45
    const lean = (cellNoise(Math.round(x), Math.round(y), 11) / 11 - 0.5) * 0.7
    branch(x2, y2, angle - spread + lean, len * 0.72, Math.max(1.4, width * 0.64), depth - 1)
    branch(x2, y2, angle + spread + lean, len * 0.68, Math.max(1.4, width * 0.6), depth - 1)
  }

  // Roots.
  stroke(32, 92, 20, 95, 4)
  stroke(32, 92, 44, 95, 4)
  stroke(32, 90, 13, 94, 3)
  stroke(32, 90, 51, 94, 3)
  stroke(32, 94, 27, 95, 3)
  stroke(32, 94, 37, 95, 3)

  // Trunk and crown.
  branch(32, 95, -Math.PI / 2 + 0.06, 40, 11, 5)
  // Low side limbs and gnarled spurs.
  branch(30, 74, -Math.PI / 2 - 0.95, 22, 5, 3)
  branch(34, 66, -Math.PI / 2 + 0.9, 24, 5, 3)
  branch(31, 54, -Math.PI / 2 - 0.6, 20, 4, 3)
  branch(33, 44, -Math.PI / 2 + 0.55, 16, 3, 2)
  branch(30, 84, -Math.PI / 2 - 1.25, 12, 3, 1)

  // Shade from the top left, then outline.
  const wood = grid.map((row) => [...row])
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (wood[y][x] !== 'w') continue
      const up = y > 0 ? wood[y - 1][x] : '.'
      const left = x > 0 ? wood[y][x - 1] : '.'
      const down = y < H - 1 ? wood[y + 1][x] : '.'
      const right = x < W - 1 ? wood[y][x + 1] : '.'
      if (up === '.' || left === '.') grid[y][x] = 'W'
      else if (down === '.' || right === '.') grid[y][x] = 'p'
      else grid[y][x] = 'w'
    }
  }
  // Moss at the roots.
  for (const [mx, my] of [[18, 94], [20, 93], [46, 94], [44, 92], [26, 95], [38, 95], [14, 93], [50, 93]] as const) {
    buildingSet(grid, mx, my, 'h')
    buildingSet(grid, mx + 1, my, 'G')
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

const DEAD_TREE: PixelFrame = composeDeadTree()

const WITCH_WELL: PixelFrame = [
  '...............oo...............',
  '...............oo...............',
  '..............oQQo..............',
  '..............oQQQo.............',
  '.............oqqPPPo............',
  '............oqqqPPPPo...........',
  '............oqqqPPPPo...........',
  '...........oqqqqPPPPPo..........',
  '..........opppppppppppo.........',
  '.........oQQQQQQQQQQQQQo........',
  '.......ooqqqqqqqPPPPPPPPoo......',
  '......oqqqqqqqqqPPPPPPPPPPo.....',
  '..ooooqqqqqqqqqqPPPPPPPPPPPooo..',
  '.oQQQQppppppppppppppppppppQQQQo.',
  '.oQQQQQQQQQQQQQQQQQQQQQQQQQQQQoo',
  '..ooooppppppppppppppppppppoooo..',
  '......oSSSSSSSSSSSSSSSSSSo......',
  '......ososssnnnnnnnnsssoso......',
  '....ooSo.onnnnnnnnnnnno.oSoo....',
  '....osssonnnnnnnnnnnnnnodhho....',
  '....ossdonnnnnvvVvnnnnnohsso....',
  '....osso.ooonnnnnnnnooo.oSso....',
  '....osho....onnnnnno....osso....',
  '....osssoooosssssdSsoooodSso....',
  '....ohshSsssssdShssssdhsssho....',
  '....ohssssdSssssshShhshshSso....',
  '....osshSssssshSsssssdSshsso....',
  '....ossssshSsssssdSsssssdSso....',
  '....osshSsssssdSssshshShshso....',
  '....ohdddddhddddddhddddddddo....',
  '....ohddddddddhdddddddhhhddo....',
  '...oooooooooooooooooooooooooo...',
]

const POTION_POT_FRAME_0: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..................o.............',
  '.................oHo............',
  '..................o.............',
  '....ooooooooooooooSooooooooo....',
  '....ossshsssssssssssssshsssso...',
  '....osHHHHVHHHHHHHHHVHHHHHddo...',
  '....oshhhhhhhhhhhhhhhhhhhhddo...',
  '....osggggggggggggggggggggddo...',
  '....osssssssssssddddddddddddo...',
  '.....ossssssssssdddddddddddo....',
  '.....ossssssssssdddddddddddo....',
  '.....ossssssssssdddddddddddo....',
  '......osssssssssddddddddddo.....',
  '......osssssssssddddddddddo.....',
  '......osssssssssddddddddddo.....',
  '.......ossssssssdddddddddo......',
  '.......ossssssssdddddddddo......',
  '........odoooooddoooooddo.......',
  '........oo.....oo.....oo........',
  '........oo.....oo.....oo........',
  '........oo.....oo.....oo........',
  '........oo.....oo.....oo........',
]

const POTION_POT_FRAME_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.....................o..........',
  '....................o...........',
  '................................',
  '...................o............',
  '..................oHo...........',
  '.................oHhho..........',
  '..................oho...........',
  '...................o............',
  '....oooooooooooooooSoooooooo....',
  '....ossshsssssssssssssshsssso...',
  '....osHHHHVHHHHHHHHHVHHHHHddo...',
  '....oshhhhhhhhhhhhhhhhhhhhddo...',
  '....osggggggggggggggggggggddo...',
  '....osssssssssssddddddddddddo...',
  '.....ossssssssssdddddddddddo....',
  '.....ossssssssssdddddddddddo....',
  '.....ossssssssssdddddddddddo....',
  '......osssssssssddddddddddo.....',
  '......osssssssssddddddddddo.....',
  '......osssssssssddddddddddo.....',
  '.......ossssssssdddddddddo......',
  '.......ossssssssdddddddddo......',
  '........odoooooddoooooddo.......',
  '........oo.....oo.....oo........',
  '........oo.....oo.....oo........',
  '........oo.....oo.....oo........',
  '........oo.....oo.....oo........',
]

const GRAVESTONE_A: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '...............oooo.............',
  '.............oosso..............',
  '.............osssso.............',
  '.............osssso.............',
  '.............osssso.............',
  '.............osssso.............',
  '........oooooSSSSSSoooooo.......',
  '.......oSssssssssssssdsdo.......',
  '.......oSsssssdssssssssdo.......',
  '.......odssssssssdsssssdo.......',
  '.......oSssssssdsssdsssdo.......',
  '.......ooooooddddddooooo........',
  '.............osssso.............',
  '.............ossdso.............',
  '.............ossdso.............',
  '.............osdsso.............',
  '.............osdsso.............',
  '.............osssso.............',
  '.............osssso.............',
  '.............osssso.............',
  '.............osssso.............',
  '.......oo....ossdso....oo.......',
  '.....ooSSooooSssssdoooohSoo.....',
  '.....odSssssdSssssdSssshdSo.....',
  '.....osssdSssssdSssssdSssso.....',
  '.....odddddddddddhddddddddo.....',
  '.....oooooooooooooooooooooo.....',
]

const GRAVESTONE_B: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '............oooooooo............',
  '...........oSssssssdo...........',
  '..........odssssssssdo..........',
  '.........oSsssdssssdsdo.........',
  '.........oSsssddddsssdo.........',
  '........oSsssddddsssssdo........',
  '........oSssddddssssssdo........',
  '........oSsdddddssssdsdo........',
  '........oSssddddssssssdo........',
  '........oSssddddssssssdo........',
  '........oSsssddddsdsssdo........',
  '........oSssssddddsdssdo........',
  '........oSssssssssssssdo........',
  '........oSssssdsssssssdo........',
  '........oSssssssssssssdo........',
  '........oSdsssssssssssdo........',
  '........oSssssssssssssdo........',
  '.......oGSssssssssssssddo.......',
  '.....ooSSSssssssdsssssddSoo.....',
  '.....odSssssdSssssdSssssdSo.....',
  '.....osssdSssssdSssssdSssso.....',
  '.....odddddddhdhdhdddhddddo.....',
  '.....oooooooooooooooooooooo.....',
]

const CRYSTAL_CLUSTER: PixelFrame = [
  '................................',
  '...............o................',
  '................................',
  '.............ooooo..............',
  '.............oQQQo..............',
  '............oQQvPo....o.........',
  '.............oQvPo..............',
  '.............oQvPo...ooo........',
  '........o....oQvPo...oQo........',
  '.............oQvPo.o.oQo........',
  '.......ooo...oQvPo...oQo........',
  '.......oQo...oQvPo..oQvPo.......',
  '.......oQo..oQqvPPo.oQvPo.......',
  '......oQvPo.oQqvPPo.oQvPo..o....',
  '......oQvPo.oQqvPPo.oQvPo.......',
  '....o.oQvPo.oQqvPPo.oQvPo.ooo...',
  '......oQvPo.oQqvPPo.oQvPo.oQo...',
  '...oooQQvPo.oQqvPPo.oQvPo.oQo...',
  '...oQQQQvPo.oQqvPPo.oQvPo.oQo...',
  '...oQpQQvPo.oQqvPPo.oQvPo.oQo...',
  '...oQpQQvPo.oQqvPPo.oQvPo.oQo...',
  '...oQpQQvPo.oQqvPPpoQqvPPoQQo...',
  '...oQpQqvPPoQqqvPPPQQqvPPQQvPo..',
  '..oQvPpqvPPpQqqvPPPQQqvPPQQvPo..',
  '..oQvPpqvPPpQqqvPPPQQqvPPQQvPo..',
  '..oQvPpqvPPpQqqvPPPQQqvPPQQvPo..',
  '..oQvPpqvPPpQqqvPPPQQqvPPQQvPo..',
  '...oSssssdSssssdSssssdSssssho...',
  '...ossdSssssdSssssdSsssshShso...',
  '...oSssssdSssssdSssssdSssssho...',
  '...oddhdddddddddddddddddddddo...',
  '...oooooooooooooooooooooooooo...',
]

const MAGIC_MUSHROOM: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................o...............',
  '................................',
  '................................',
  '................................',
  '.........o.oooooooooo...o.......',
  '..........oVVVVHHVVVVo..........',
  '........ooVVVVVhVVVVVVoo........',
  '........oVvvvvvvPPPPHHPo........',
  '.......oVHvHHvvvPPPPhPPPo.......',
  '......oVvvvhvvvvPPPPPPPPPo......',
  '......oVvvvvvvvvPPPPPPPHHo......',
  '.....oVvHHvvvvvvPPPPPPPhPPo.....',
  '.....oVvhvvvvvvvPPPPPPPPPPo.....',
  '.....oVQQQQQQQQQQQQQQQQQQPo.....',
  '.....oooooooopppppppooooooo.....',
  '.............oBBBbbo.......o....',
  '....o........oBBBBbo............',
  '.............oBBBBbo............',
  '.............oBBBBbo............',
  '.............oBBBBbo............',
  '.............oBBBBbo............',
  '.............oBBBBbo............',
  '.............oBBBBbo............',
  '...ooooooooooBBBBBbbooooooooo...',
  '...oGGGGGGGGGBBBBBbbggggggggo...',
  '...oGGGGGGGGGGGGggggggggggggo...',
  '...oGGGGGGGGGGGGggggggggggggo...',
  '...oooooooooooooooooooooooooo...',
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
  gravestoneA: PixelSprite
  gravestoneB: PixelSprite
  crystalCluster: PixelSprite
  magicMushroom: PixelSprite
} = {
  witchHouse: { palette: MAGIC_PALETTE, frames: [WITCH_HOUSE_FRAME_0, WITCH_HOUSE_FRAME_1], frameMs: 1000 },
  witchWell: { palette: MAGIC_PALETTE, frames: [WITCH_WELL], frameMs: 900 },
  potionPot: { palette: MAGIC_PALETTE, frames: [POTION_POT_FRAME_0, POTION_POT_FRAME_1], frameMs: 420 },
  hauntedHouse: { palette: MAGIC_PALETTE, frames: [HAUNTED_HOUSE_FRAME_0, HAUNTED_HOUSE_FRAME_1], frameMs: 700 },
  castle: { palette: MAGIC_PALETTE, frames: [CASTLE], frameMs: 1000 },
  dragonDen: { palette: MAGIC_PALETTE, frames: [DRAGON_DEN], frameMs: 1000 },
  deadTree: { palette: MAGIC_PALETTE, frames: [DEAD_TREE], frameMs: 1000 },
  gravestone: { palette: MAGIC_PALETTE, frames: [GRAVESTONE_A], frameMs: 1000 },
  gravestoneA: { palette: MAGIC_PALETTE, frames: [GRAVESTONE_A], frameMs: 1000 },
  gravestoneB: { palette: MAGIC_PALETTE, frames: [GRAVESTONE_B], frameMs: 1000 },
  crystalCluster: { palette: MAGIC_PALETTE, frames: [CRYSTAL_CLUSTER], frameMs: 900 },
  magicMushroom: { palette: MAGIC_PALETTE, frames: [MAGIC_MUSHROOM], frameMs: 900 },
}
