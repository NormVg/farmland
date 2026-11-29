/**
 * Southern fantasy wave: seven creatures for the game's southern reaches.
 *
 * Every sprite is authored at native 32px-per-tile resolution and anchored
 * on its bottom row. Frames are pose stills; the renderer schedules the
 * frame picks, nothing here animates by itself.
 *
 * Grids and frames:
 * - `griffin`   64x64 (2x2 tiles), two frames. A tawny eagle-lion: an eagle
 *   head with a hooked gold beak and amber eye, a cream chest, a folded
 *   feathered wing over the lion haunch, eagle forelegs with talons, lion
 *   hind legs, and a tufted tail. Frame 0 is perched; frame 1 is mid-launch
 *   with both wings swept up and the legs trailing.
 * - `golem`     64x96 (2x3 tiles), two frames. A heavy basalt guardian with
 *   boulder shoulders, a blocky head, thick arms and legs, moss on the
 *   shoulders and crown, and rune cracks across the chest, arms, and legs.
 *   Frame 0 is dormant with dark eye sockets and dim cracks; frame 1 is
 *   lumbering with one arm thrust forward and amber eyes and runes.
 * - `phoenix`   64x64 (2x2 tiles), three frames. A firebird with a hooked
 *   beak, a flame crest, a hot white core, and long tail feathers. Frame 0
 *   is perched with a folded wing; frame 1 spreads both wings wide; frame 2
 *   is the full flare with raised wings, a fanned ember tail, and sparks.
 * - `seaSerpent` 128x32 (4x1 tiles), three frames. The classic three-hump
 *   silhouette rising from the water: a sea-green scaled back, pale belly,
 *   dorsal fin crest, a horned head at the left, a fluked tail at the right,
 *   and a translucent water shadow beneath. Frames are hump-low, hump-mid,
 *   and hump-high.
 * - `treant`    96x128 (3x4 tiles), two frames. An ancient walking tree with
 *   root legs, a bark trunk, a wise knothole face, branch arms, a deep-green
 *   crown, and hanging moss beards. Frame 0 is still; frame 1 sways the crown
 *   and branches while the roots stay planted.
 * - `willOWisp` 16x16 (sub-tile), four frames. A pale blue-green flame mote
 *   with a hot white core and a single translucent halo tone. The four
 *   frames flicker through slightly different heights, widths, and leans.
 * - `unicorn`   64x64 (2x2 tiles), two frames. A slim white horse with warm
 *   shading, a golden mane and tail, a spiral horn, and dark hooves. Frame 0
 *   grazes head-low; frame 1 is alert head-high with a horn glint.
 *
 * Conventions:
 * - Native 32px per footprint tile; every frame row is exactly the frame
 *   width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - Hard pixels, no anti-aliasing, no gradients. Light falls from the top
 *   left, so lit edges face up and left and shade piles into the bottom
 *   right.
 * - The shared near-black outline is #2a2431.
 * - The art's bottom row is the base line: every sprite reaches its last
 *   row so the renderer can anchor it on a tile edge.
 * - `frameMs` is how long one frame is held. Static poses hold 1000ms; the
 *   griffin shifts at 900ms, the phoenix flares at 320ms, the sea serpent
 *   rises at 520ms, the treant sways at 900ms, and the wisp flickers at
 *   180ms.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function fillRect(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) buildingSet(grid, x, y, ch)
  }
}

function fillEllipse(grid: string[][], cx: number, cy: number, rx: number, ry: number, ch: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      if (dx * dx + dy * dy <= 1) buildingSet(grid, x, y, ch)
    }
  }
}

/** Point-in-polygon fill; pixel centers are tested so edges stay crisp. */
function fillPolygon(grid: string[][], points: ReadonlyArray<readonly [number, number]>, ch: string): void {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.max(0, Math.floor(Math.min(...xs)))
  const maxX = Math.min(grid[0].length - 1, Math.ceil(Math.max(...xs)))
  const minY = Math.max(0, Math.floor(Math.min(...ys)))
  const maxY = Math.min(grid.length - 1, Math.ceil(Math.max(...ys)))
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (pointInPolygon(x + 0.5, y + 0.5, points)) buildingSet(grid, x, y, ch)
    }
  }
}

function pointInPolygon(px: number, py: number, points: ReadonlyArray<readonly [number, number]>): boolean {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function drawLine(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    buildingSet(grid, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), ch)
  }
}

interface EllipseTones {
  base: string
  light?: string
  shade?: string
  deep?: string
}

/** Fill an ellipse with discrete top-left light and bottom-right shade bands. */
function shadeEllipse(grid: string[][], cx: number, cy: number, rx: number, ry: number, tones: EllipseTones): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / Math.max(1, rx)
      const ny = (y - cy) / Math.max(1, ry)
      if (nx * nx + ny * ny > 1) continue
      const lit = -nx * 0.6 - ny * 0.8
      let ch = tones.base
      if (tones.light && lit > 0.3) ch = tones.light
      if (tones.shade && lit < -0.2) ch = tones.shade
      if (tones.deep && lit < -0.65) ch = tones.deep
      buildingSet(grid, x, y, ch)
    }
  }
}

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

const GRIFFIN_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  k: '#3a2a1e', // deepest brown
  D: '#5a3a22', // wing shadow brown
  d: '#7a4e2a', // brown
  t: '#a86a34', // tawny mid
  T: '#c98a44', // tawny light
  G: '#e8b45e', // tawny gold highlight
  c: '#e8d6b0', // cream chest
  C: '#f6e8c8', // cream light
  w: '#b89a72', // cream shade
  W: '#8a6e4e', // cream deep
  b: '#d9a03a', // beak gold
  B: '#f2c96a', // beak light
  e: '#f0a020', // amber eye
  E: '#3a2410', // eye dark
  n: '#2a1a12' // talon and claw
}

const GOLEM_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  k: '#1e1a24', // deepest basalt
  D: '#2e2834', // basalt deep
  d: '#3e3846', // basalt dark
  s: '#55505e', // basalt mid
  S: '#6e6878', // basalt light
  L: '#8a8494', // basalt highlight
  m: '#3f5a34', // moss deep
  M: '#5f7a42', // moss
  N: '#86a05a', // moss light
  r: '#7a2a1e', // rune deep ember
  R: '#c94a24', // rune ember
  y: '#f0a02e', // rune amber
  Y: '#ffe08a', // rune hot core
  e: '#2a1a14' // dormant eye socket
}

const PHOENIX_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  k: '#4a1420', // deep maroon
  r: '#8a2028', // red
  R: '#c02a2a', // bright red
  e: '#e85a24', // ember orange
  E: '#f08a2e', // orange light
  y: '#f6b53c', // gold
  Y: '#ffe08a', // pale gold
  w: '#fff6d8', // hot white core
  b: '#d9a03a', // beak and leg gold
  n: '#2a1a12' // claw
}

const SEA_SERPENT_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  k: '#123a3a', // deep sea green
  d: '#1e5a52', // dark scale
  s: '#2e7a66', // sea green
  S: '#4a9a7a', // light scale
  G: '#7ac09a', // highlight scale
  b: '#c8e0c8', // pale belly
  B: '#e8f2dc', // belly light
  f: '#3a8a7a', // fin deep
  F: '#6ab89a', // fin light
  e: '#f0d060', // eye gold
  E: '#1a2a28', // eye dark
  w: 'rgba(20,30,40,0.22)' // translucent water shadow
}

const TREANT_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  k: '#2e2018', // bark deepest
  D: '#4a3220', // bark deep
  d: '#6a4a2a', // bark dark
  s: '#8a6238', // bark mid
  S: '#a87c48', // bark light
  L: '#c49a62', // bark highlight
  g: '#1e4a2a', // crown deep
  G: '#2e6a38', // crown mid
  h: '#4a8a4a', // crown light
  H: '#6aa85a', // crown highlight
  m: '#5a7a3a', // moss
  M: '#86a85a', // moss light
  e: '#c8e8a0', // eye glint
  E: '#1a2a1a' // eye hollow
}

const WILL_O_WISP_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  d: '#2e7a72', // teal
  s: '#5ac0a8', // pale blue-green
  S: '#9ae8d0', // flame light
  w: '#f0fff4', // hot core
  h: 'rgba(150,240,220,0.18)' // single translucent halo tone
}

const UNICORN_PALETTE: PixelPalette = {
  o: '#2a2431', // shared ink outline
  w: '#f6f0e4', // white coat
  W: '#fffdf6', // coat light
  s: '#ddd0bc', // warm shade
  S: '#c0ae96', // warm deep shade
  g: '#e8b84a', // gold mane
  G: '#ffd98a', // gold light
  d: '#b07a24', // gold deep
  h: '#f2e2b8', // horn ivory
  H: '#fffbe8', // horn glint
  e: '#3a2a24', // eye
  k: '#6b5a4a' // hoof
}

/* ------------------------------------------------------------------ */
/* Griffin                                                             */
/* ------------------------------------------------------------------ */

function composeGriffin(pose: 'perched' | 'launch'): PixelFrame {
  const W = 64
  const H = 64
  const g = emptyBuildingGrid(W, H)
  const launch = pose === 'launch'

  // Tail: a thick lion tail with a connected tuft.
  const tailBaseY = launch ? 32 : 36
  drawLine(g, 50, tailBaseY, 57, tailBaseY - 3, 'd')
  drawLine(g, 50, tailBaseY + 1, 57, tailBaseY - 2, 't')
  drawLine(g, 51, tailBaseY + 2, 58, tailBaseY - 1, 'd')
  drawLine(g, 57, tailBaseY - 3, 60, tailBaseY - 8, 'd')
  drawLine(g, 58, tailBaseY - 2, 61, tailBaseY - 7, 't')
  fillEllipse(g, 60, tailBaseY - 9, 2, 3, 'T')
  fillEllipse(g, 59, tailBaseY - 10, 1, 2, 'G')
  drawLine(g, 59, tailBaseY - 6, 60, tailBaseY - 8, 'd')
  buildingSet(g, 62, tailBaseY - 11, 'd')
  buildingSet(g, 61, tailBaseY - 12, 't')

  // Hind legs: planted in the perch, trailing in the launch.
  if (!launch) {
    fillRect(g, 38, 42, 44, 58, 'd')
    fillRect(g, 39, 42, 43, 57, 't')
    fillRect(g, 46, 42, 52, 58, 'd')
    fillRect(g, 47, 42, 51, 57, 't')
    fillEllipse(g, 45, 44, 7, 6, 't')
    fillEllipse(g, 44, 42, 5, 4, 'T')
    fillRect(g, 36, 58, 45, 62, 'd')
    fillRect(g, 45, 58, 54, 62, 'd')
    fillRect(g, 37, 58, 44, 61, 't')
    fillRect(g, 46, 58, 53, 61, 't')
    for (const x of [37, 40, 43, 46, 49, 52] as const) buildingSet(g, x, 62, 'n')
  } else {
    drawLine(g, 40, 42, 34, 54, 'd')
    drawLine(g, 41, 42, 35, 54, 't')
    drawLine(g, 48, 42, 54, 54, 'd')
    drawLine(g, 49, 42, 55, 54, 't')
    fillEllipse(g, 33, 56, 3, 2, 'd')
    fillEllipse(g, 55, 56, 3, 2, 'd')
    for (const x of [31, 34, 53, 56] as const) buildingSet(g, x, 57, 'n')
  }

  // Lion body and haunch.
  shadeEllipse(g, 38, 36, 15, 12, { base: 't', light: 'T', shade: 'd', deep: 'D' })
  fillEllipse(g, 33, 43, 10, 5, 'c')
  fillEllipse(g, 31, 42, 7, 3, 'C')
  fillEllipse(g, 45, 32, 8, 7, 'T')
  fillEllipse(g, 44, 30, 5, 4, 'G')
  if (launch) {
    fillEllipse(g, 46, 40, 7, 6, 't')
    fillEllipse(g, 45, 38, 5, 4, 'T')
  }

  // Cream chest and neck.
  shadeEllipse(g, 25, 36, 8, 11, { base: 'c', light: 'C', shade: 'w', deep: 'W' })
  fillPolygon(g, [[21, 30], [29, 28], [27, 16], [19, 13], [15, 23]], 't')
  fillPolygon(g, [[22, 29], [27, 27], [25, 17], [20, 15], [17, 23]], 'T')

  // Eagle head: bigger skull, heavy brow, hooked beak.
  const headX = launch ? 18 : 16
  const headY = launch ? 14 : 16
  shadeEllipse(g, headX, headY, 9, 8, { base: 'T', light: 'G', shade: 't', deep: 'd' })
  fillRect(g, headX - 6, headY - 5, headX + 5, headY - 3, 'd')
  fillRect(g, headX - 5, headY - 4, headX + 4, headY - 3, 'T')
  // Hooked upper beak.
  fillPolygon(g, [[headX - 6, headY - 3], [headX - 15, headY], [headX - 13, headY + 4], [headX - 6, headY + 2]], 'b')
  fillPolygon(g, [[headX - 6, headY - 2], [headX - 13, headY], [headX - 12, headY + 2], [headX - 6, headY + 1]], 'B')
  // Lower beak.
  fillPolygon(g, [[headX - 6, headY + 2], [headX - 12, headY + 3], [headX - 6, headY + 5]], 'b')
  drawLine(g, headX - 6, headY + 5, headX - 12, headY + 3, 'k')
  buildingSet(g, headX - 14, headY + 3, 'k')
  buildingSet(g, headX - 13, headY + 4, 'k')
  // Amber eye under the brow.
  fillRect(g, headX - 3, headY - 2, headX - 1, headY, 'E')
  buildingSet(g, headX - 2, headY - 1, 'e')
  buildingSet(g, headX - 3, headY - 2, 'w')
  // Crest feathers sweeping back.
  drawLine(g, headX - 2, headY - 8, headX + 3, headY - 13, 'd')
  drawLine(g, headX + 1, headY - 8, headX + 6, headY - 12, 't')
  drawLine(g, headX + 4, headY - 7, headX + 9, headY - 10, 'd')
  drawLine(g, headX + 6, headY - 6, headX + 11, headY - 8, 't')
  buildingSet(g, headX + 3, headY - 13, 'G')
  buildingSet(g, headX + 6, headY - 12, 'G')

  // Wings: folded over the flank, or swept up for the launch.
  if (!launch) {
    // Folded wing: a distinct feathered mass above the flank.
    fillPolygon(g, [[29, 22], [38, 16], [48, 18], [53, 26], [54, 36], [48, 45], [38, 47], [30, 38]], 'd')
    fillPolygon(g, [[31, 22], [38, 18], [47, 20], [51, 27], [51, 35], [46, 42], [38, 44], [32, 37]], 't')
    // Gold leading edge, two pixels thick.
    drawLine(g, 30, 22, 38, 17, 'G')
    drawLine(g, 31, 23, 38, 18, 'G')
    drawLine(g, 38, 17, 47, 19, 'G')
    drawLine(g, 38, 18, 47, 20, 'G')
    drawLine(g, 47, 19, 52, 26, 'T')
    // Shoulder covert.
    fillEllipse(g, 35, 25, 4, 3, 'T')
    fillEllipse(g, 35, 24, 3, 2, 'G')
    drawLine(g, 32, 27, 38, 27, 'D')
    // Diagonal feather layers.
    for (let i = 0; i < 4; i++) {
      const y = 25 + i * 5
      drawLine(g, 32 + i, y, 50 - i, y + 2, 'D')
      drawLine(g, 32 + i, y + 1, 49 - i, y + 3, 'T')
      for (let x = 34 + i; x <= 48 - i; x += 4) {
        buildingSet(g, x, y + 3, 'G')
        buildingSet(g, x + 1, y + 3, 'T')
        buildingSet(g, x + 2, y + 4, 'd')
      }
    }
    // Pointed primary feather at the trailing edge.
    fillPolygon(g, [[47, 37], [54, 39], [52, 46], [46, 44]], 'd')
    fillPolygon(g, [[48, 38], [52, 40], [51, 44], [47, 43]], 't')
    buildingSet(g, 52, 40, 'G')
    buildingSet(g, 51, 44, 'G')
    for (const [x, y] of [[50, 30], [49, 35], [47, 40], [43, 44], [38, 46]] as const) {
      buildingSet(g, x, y, 'D')
      buildingSet(g, x + 1, y - 1, 'd')
    }
  } else {
    // Near wing sweeping up-left.
    fillPolygon(g, [[30, 30], [24, 18], [14, 6], [7, 2], [5, 8], [12, 20], [22, 32]], 'd')
    fillPolygon(g, [[30, 29], [25, 19], [16, 8], [10, 5], [9, 9], [15, 19], [23, 30]], 't')
    // Far wing sweeping up-right.
    fillPolygon(g, [[36, 30], [44, 16], [54, 6], [61, 4], [62, 10], [54, 22], [44, 34]], 'd')
    fillPolygon(g, [[37, 29], [44, 18], [53, 9], [59, 7], [59, 11], [52, 21], [44, 32]], 't')
    for (let i = 0; i < 4; i++) {
      drawLine(g, 27 - i * 3, 24 - i * 4, 12 - i, 10 + i * 2, 'D')
      drawLine(g, 40 + i * 3, 24 - i * 4, 56 + i, 10 + i * 2, 'D')
      for (let k = 0; k < 3; k++) {
        buildingSet(g, 10 + i * 2 + k * 2, 14 + i * 3, 'G')
        buildingSet(g, 54 - i * 2 - k * 2, 14 + i * 3, 'G')
      }
    }
    drawLine(g, 30, 30, 8, 3, 'G')
    drawLine(g, 36, 30, 61, 4, 'G')
    for (const [x, y] of [
      [6, 10],
      [8, 13],
      [10, 16],
      [13, 20],
      [16, 24],
      [20, 28],
      [60, 12],
      [58, 15],
      [56, 18],
      [53, 22],
      [50, 26],
      [46, 30]
    ] as const) {
      buildingSet(g, x, y, 'G')
      buildingSet(g, x + 1, y, 'T')
      buildingSet(g, x, y + 1, 'd')
    }
  }

  // Eagle forelegs: feathered thighs, gold shins, big talons.
  if (!launch) {
    fillEllipse(g, 23, 46, 4, 5, 't')
    fillEllipse(g, 29, 46, 4, 5, 't')
    fillEllipse(g, 23, 45, 3, 3, 'T')
    fillEllipse(g, 29, 45, 3, 3, 'T')
    fillRect(g, 21, 50, 25, 58, 'b')
    fillRect(g, 27, 50, 31, 58, 'b')
    fillRect(g, 22, 50, 24, 57, 'B')
    fillRect(g, 28, 50, 30, 57, 'B')
    for (const [x0, dir] of [[21, -1], [24, 0], [27, 1], [30, 2]] as const) {
      drawLine(g, x0, 58, x0 + dir, 62, 'n')
      buildingSet(g, x0 + dir, 63, 'n')
    }
  } else {
    fillEllipse(g, 24, 46, 4, 4, 't')
    fillEllipse(g, 30, 46, 4, 4, 't')
    drawLine(g, 24, 48, 18, 56, 'b')
    drawLine(g, 25, 48, 19, 56, 'B')
    drawLine(g, 30, 48, 24, 56, 'b')
    drawLine(g, 31, 48, 25, 56, 'B')
    for (const [x, y] of [[17, 57], [18, 59], [23, 57], [24, 59]] as const) {
      drawLine(g, x, y, x - 1, y + 4, 'n')
    }
  }

  outlineSilhouette(g)
  return g.map((row) => row.join(''))
}

const GRIFFIN_PERCHED: PixelFrame = composeGriffin('perched')
const GRIFFIN_LAUNCH: PixelFrame = composeGriffin('launch')

/* ------------------------------------------------------------------ */
/* Golem                                                               */
/* ------------------------------------------------------------------ */

function composeGolem(pose: 'dormant' | 'lumbering'): PixelFrame {
  const W = 64
  const H = 96
  const g = emptyBuildingGrid(W, H)
  const awake = pose === 'lumbering'

  // Legs and feet.
  if (!awake) {
    fillRect(g, 17, 66, 28, 90, 'd')
    fillRect(g, 18, 66, 27, 89, 's')
    fillRect(g, 36, 66, 47, 90, 'd')
    fillRect(g, 37, 66, 46, 89, 's')
    fillRect(g, 14, 88, 30, 94, 'D')
    fillRect(g, 34, 88, 50, 94, 'D')
    fillRect(g, 15, 88, 29, 93, 'd')
    fillRect(g, 35, 88, 49, 93, 'd')
    for (const x of [16, 21, 26, 36, 41, 46] as const) buildingSet(g, x, 94, 'k')
  } else {
    fillRect(g, 14, 66, 25, 90, 'd')
    fillRect(g, 15, 66, 24, 89, 's')
    fillRect(g, 38, 66, 49, 86, 'd')
    fillRect(g, 39, 66, 48, 85, 's')
    fillRect(g, 10, 88, 27, 94, 'D')
    fillRect(g, 11, 88, 26, 93, 'd')
    fillRect(g, 36, 84, 52, 90, 'D')
    fillRect(g, 37, 84, 51, 89, 'd')
    for (const x of [12, 17, 22, 38, 43, 48] as const) buildingSet(g, x, 94, 'k')
  }

  // Contact row on the base line.
  if (!awake) {
    fillRect(g, 14, 95, 30, 95, 'k')
    fillRect(g, 34, 95, 50, 95, 'k')
  } else {
    fillRect(g, 10, 95, 27, 95, 'k')
    fillRect(g, 36, 95, 52, 95, 'k')
  }

  // Torso: a broad basalt slab.
  const lean = awake ? -1 : 0
  shadeEllipse(g, 32 + lean, 50, 21, 24, { base: 's', light: 'S', shade: 'd', deep: 'D' })
  fillEllipse(g, 28 + lean, 42, 12, 10, 'S')
  fillEllipse(g, 26 + lean, 38, 8, 6, 'L')

  // Boulder shoulders.
  shadeEllipse(g, 14 + lean, 32, 10, 9, { base: 'd', light: 's', shade: 'D', deep: 'k' })
  shadeEllipse(g, 50 + lean, 32, 10, 9, { base: 'd', light: 's', shade: 'D', deep: 'k' })

  // Chipped facets and hairline cracks.
  for (const [x, y, len] of [[20, 36, 5], [44, 40, 4], [18, 56, 6], [46, 58, 5], [26, 62, 4], [38, 30, 4]] as const) {
    drawLine(g, x, y, x + len, y + 2, 'D')
    buildingSet(g, x + len, y + 2, 'd')
  }
  for (const [x, y] of [[24, 32], [40, 34], [16, 48], [48, 50], [30, 66], [34, 44]] as const) {
    buildingSet(g, x, y, 'L')
    buildingSet(g, x + 1, y, 'S')
  }

  // Blocky head.
  const headX = 32 + lean
  fillRect(g, headX - 8, 8, headX + 8, 26, 'd')
  fillRect(g, headX - 7, 9, headX + 7, 25, 's')
  fillRect(g, headX - 6, 10, headX + 6, 14, 'S')
  fillRect(g, headX - 7, 15, headX + 7, 17, 'D')
  if (!awake) {
    fillRect(g, headX - 5, 18, headX - 3, 20, 'e')
    fillRect(g, headX + 3, 18, headX + 5, 20, 'e')
  } else {
    fillRect(g, headX - 5, 18, headX - 3, 20, 'y')
    fillRect(g, headX + 3, 18, headX + 5, 20, 'y')
    buildingSet(g, headX - 4, 19, 'Y')
    buildingSet(g, headX + 4, 19, 'Y')
  }
  fillRect(g, headX - 6, 22, headX + 6, 25, 'd')
  fillRect(g, headX - 5, 23, headX + 5, 24, 'D')

  // Arms: hanging when dormant, one thrust forward when lumbering.
  if (!awake) {
    fillRect(g, 4, 34, 14, 68, 'd')
    fillRect(g, 5, 34, 13, 67, 's')
    fillRect(g, 50, 34, 60, 68, 'd')
    fillRect(g, 51, 34, 59, 67, 's')
    shadeEllipse(g, 9, 72, 7, 6, { base: 'd', light: 's', shade: 'D', deep: 'k' })
    shadeEllipse(g, 55, 72, 7, 6, { base: 'd', light: 's', shade: 'D', deep: 'k' })
  } else {
    // Left arm thrust forward and out, clearly separated from the torso.
    fillPolygon(g, [[12, 34], [20, 34], [18, 44], [10, 52], [2, 56], [0, 50], [4, 42]], 'd')
    fillPolygon(g, [[13, 35], [19, 35], [17, 43], [10, 50], [3, 54], [2, 50], [5, 43]], 's')
    fillPolygon(g, [[13, 35], [17, 35], [15, 42], [10, 48], [6, 50], [6, 44]], 'S')
    shadeEllipse(g, 3, 55, 7, 6, { base: 'd', light: 's', shade: 'D', deep: 'k' })
    // Right arm hanging.
    fillRect(g, 50, 34, 60, 68, 'd')
    fillRect(g, 51, 34, 59, 67, 's')
    shadeEllipse(g, 55, 72, 7, 6, { base: 'd', light: 's', shade: 'D', deep: 'k' })
  }

  // Rune cracks: dim embers at rest, kindled amber when awake.
  const rune = awake ? 'y' : 'r'
  const runeCore = awake ? 'Y' : 'R'
  const cracks: ReadonlyArray<readonly [number, number, number, number]> = [
    [headX, 34, headX - 4, 42],
    [headX - 4, 42, headX + 2, 48],
    [headX + 2, 48, headX - 3, 56],
    [headX - 3, 56, headX + 1, 64],
    [headX - 8, 36, headX - 12, 42],
    [headX + 8, 36, headX + 12, 42],
    [10, 40, 14, 48],
    [14, 48, 10, 56],
    [54, 40, 50, 48],
    [50, 48, 54, 56],
    [22, 70, 26, 78],
    [26, 78, 22, 86],
    [42, 70, 38, 78],
    [38, 78, 42, 86],
    [headX - 6, 60, headX - 2, 66],
    [headX + 6, 60, headX + 2, 66]
  ]
  for (const [x0, y0, x1, y1] of cracks) {
    drawLine(g, x0, y0, x1, y1, rune)
    if (awake) buildingSet(g, Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2), runeCore)
  }
  if (awake) {
    fillEllipse(g, headX, 50, 5, 5, 'r')
    fillEllipse(g, headX, 50, 4, 4, 'R')
    fillEllipse(g, headX, 50, 3, 3, 'y')
    fillEllipse(g, headX, 50, 1, 1, 'Y')
  }

  // Moss patches on the shoulders, crown, chest edges, and knees.
  const mossPatches: ReadonlyArray<readonly [number, number, number, number]> = [
    [6, 24, 16, 30],
    [44, 24, 56, 30],
    [headX - 7, 6, headX + 5, 10],
    [headX - 11, 33, headX - 5, 39],
    [headX + 5, 33, headX + 11, 39],
    [headX - 4, 64, headX + 4, 68]
  ]
  for (const [x0, y0, x1, y1] of mossPatches) {
    const cx = Math.round((x0 + x1) / 2)
    const cy = Math.round((y0 + y1) / 2)
    const rx = Math.max(1, Math.round((x1 - x0) / 2))
    const ry = Math.max(1, Math.round((y1 - y0) / 2))
    fillEllipse(g, cx, cy, rx, ry, 'M')
    buildingSet(g, cx - 1, cy - 1, 'N')
    buildingSet(g, cx, cy - 1, 'N')
  }
  for (const [x, y] of [
    [8, 30],
    [11, 31],
    [14, 30],
    [46, 30],
    [49, 31],
    [52, 30],
    [headX - 5, 10],
    [headX, 10],
    [headX + 3, 10],
    [headX - 8, 39],
    [headX + 8, 39]
  ] as const) {
    buildingSet(g, x, y, 'm')
    buildingSet(g, x, y + 1, 'M')
    if (cellNoise(x, y, 3) === 0) buildingSet(g, x, y + 2, 'm')
  }

  outlineSilhouette(g)
  return g.map((row) => row.join(''))
}

const GOLEM_DORMANT: PixelFrame = composeGolem('dormant')
const GOLEM_LUMBERING: PixelFrame = composeGolem('lumbering')

/* ------------------------------------------------------------------ */
/* Phoenix                                                             */
/* ------------------------------------------------------------------ */

function composePhoenix(pose: 'perched' | 'spread' | 'flare'): PixelFrame {
  const W = 64
  const H = 64
  const g = emptyBuildingGrid(W, H)

  // Tail feathers, behind the body.
  if (pose === 'perched') {
    drawLine(g, 40, 44, 46, 62, 'r')
    drawLine(g, 41, 44, 47, 62, 'R')
    drawLine(g, 42, 44, 52, 59, 'e')
    drawLine(g, 43, 44, 53, 59, 'y')
    drawLine(g, 44, 44, 56, 55, 'r')
    drawLine(g, 45, 44, 57, 55, 'e')
    buildingSet(g, 46, 63, 'Y')
    buildingSet(g, 47, 63, 'Y')
    buildingSet(g, 52, 60, 'Y')
    buildingSet(g, 53, 60, 'Y')
    buildingSet(g, 56, 56, 'Y')
    buildingSet(g, 57, 56, 'Y')
  } else if (pose === 'spread') {
    drawLine(g, 40, 44, 44, 61, 'r')
    drawLine(g, 41, 44, 45, 61, 'R')
    drawLine(g, 42, 44, 50, 59, 'e')
    drawLine(g, 43, 44, 51, 59, 'y')
    drawLine(g, 44, 44, 54, 55, 'r')
    drawLine(g, 45, 44, 55, 55, 'e')
    buildingSet(g, 44, 63, 'Y')
    buildingSet(g, 45, 63, 'Y')
    buildingSet(g, 50, 60, 'Y')
    buildingSet(g, 51, 60, 'Y')
    buildingSet(g, 54, 56, 'Y')
    buildingSet(g, 55, 56, 'Y')
  } else {
    const tailTips: ReadonlyArray<readonly [number, number]> = [
      [42, 63],
      [46, 63],
      [50, 61],
      [54, 57],
      [58, 51],
      [60, 45]
    ]
    for (let i = 0; i < tailTips.length; i++) {
      const [tx, ty] = tailTips[i]
      drawLine(g, 40, 44, tx, ty, i % 2 === 0 ? 'r' : 'R')
      drawLine(g, 41, 44, tx - 1, ty - 1, i % 2 === 0 ? 'e' : 'y')
      drawLine(g, 42, 44, tx - 2, ty - 2, i % 2 === 0 ? 'R' : 'e')
      buildingSet(g, tx, ty, 'Y')
      buildingSet(g, tx - 1, ty, 'Y')
    }
  }

  // Legs.
  if (pose === 'perched') {
    fillRect(g, 30, 48, 31, 61, 'b')
    fillRect(g, 36, 48, 37, 61, 'b')
    for (const x of [28, 30, 32, 34, 36, 38] as const) buildingSet(g, x, 62, 'b')
    for (const x of [28, 32, 36] as const) buildingSet(g, x, 63, 'n')
  } else {
    drawLine(g, 30, 48, 26, 57, 'b')
    drawLine(g, 36, 48, 40, 57, 'b')
    for (const [x, y] of [[25, 58], [27, 58], [39, 58], [41, 58]] as const) buildingSet(g, x, y, 'n')
  }

  // Body and chest.
  shadeEllipse(g, 36, 38, 10, 12, { base: 'R', light: 'e', shade: 'r', deep: 'k' })
  shadeEllipse(g, 30, 38, 6, 9, { base: 'e', light: 'y', shade: 'R', deep: 'r' })
  fillEllipse(g, 34, 38, 3, 5, 'y')
  fillEllipse(g, 34, 38, 2, 3, 'Y')
  if (pose === 'flare') fillEllipse(g, 34, 38, 1, 2, 'w')

  // Neck and head.
  const headX = pose === 'perched' ? 21 : 22
  const headY = pose === 'perched' ? 17 : 14
  fillPolygon(g, [[28, 30], [34, 28], [headX + 4, headY + 4], [headX - 2, headY + 2], [24, 24]], 'R')
  shadeEllipse(g, headX, headY, 6, 5, { base: 'e', light: 'y', shade: 'R', deep: 'r' })
  // Hooked beak.
  fillPolygon(g, [[headX - 5, headY - 1], [headX - 12, headY + 2], [headX - 5, headY + 4]], 'b')
  drawLine(g, headX - 5, headY + 4, headX - 11, headY + 2, 'k')
  // Eye.
  fillRect(g, headX - 2, headY - 2, headX, headY, 'E')
  buildingSet(g, headX - 1, headY - 1, 'w')
  // Flame crest.
  drawLine(g, headX - 1, headY - 5, headX + 3, headY - 10, 'r')
  drawLine(g, headX + 1, headY - 5, headX + 6, headY - 9, 'e')
  drawLine(g, headX + 3, headY - 4, headX + 9, headY - 7, 'y')
  buildingSet(g, headX + 3, headY - 10, 'Y')
  buildingSet(g, headX + 6, headY - 9, 'Y')

  // Wings.
  if (pose === 'perched') {
    fillPolygon(g, [[36, 26], [44, 22], [50, 30], [48, 42], [40, 46], [34, 38]], 'r')
    fillPolygon(g, [[37, 27], [44, 24], [48, 31], [46, 40], [40, 43], [35, 37]], 'R')
    drawLine(g, 36, 26, 44, 22, 'y')
    drawLine(g, 44, 22, 50, 30, 'e')
    for (let i = 0; i < 4; i++) {
      drawLine(g, 38 + i, 28 + i * 3, 47 - i, 30 + i * 3, 'k')
      drawLine(g, 38 + i, 29 + i * 3, 46 - i, 31 + i * 3, 'e')
    }
    for (const [x, y] of [[48, 34], [47, 37], [45, 40], [42, 43], [39, 45]] as const) {
      buildingSet(g, x, y, 'y')
      buildingSet(g, x + 1, y - 1, 'Y')
      buildingSet(g, x - 1, y + 1, 'k')
    }
  } else if (pose === 'spread') {
    fillPolygon(g, [[32, 32], [22, 26], [10, 22], [2, 24], [6, 32], [16, 38], [28, 40]], 'r')
    fillPolygon(g, [[40, 32], [50, 26], [60, 22], [62, 26], [56, 34], [46, 40], [40, 40]], 'r')
    // Bright feather bands across the dark membranes.
    for (let i = 0; i < 4; i++) {
      drawLine(g, 30 - i * 4, 32 + i * 2, 6 + i * 2, 26 + i * 3, 'R')
      drawLine(g, 42 + i * 4, 32 + i * 2, 60 - i * 2, 26 + i * 3, 'R')
      drawLine(g, 30 - i * 4, 33 + i * 2, 6 + i * 2, 27 + i * 3, 'k')
      drawLine(g, 42 + i * 4, 33 + i * 2, 60 - i * 2, 27 + i * 3, 'k')
    }
    // Gold leading edges.
    drawLine(g, 32, 32, 2, 24, 'y')
    drawLine(g, 40, 32, 62, 26, 'y')
    // Scalloped feather tips.
    for (const [x, y] of [[4, 28], [8, 31], [12, 34], [17, 37], [22, 39], [60, 28], [56, 31], [52, 34], [47, 37], [43, 39]] as const) {
      buildingSet(g, x, y, 'e')
      buildingSet(g, x + 1, y, 'y')
      buildingSet(g, x, y + 1, 'k')
    }
  } else {
    fillPolygon(g, [[32, 30], [24, 18], [12, 8], [2, 6], [4, 14], [14, 26], [28, 36]], 'r')
    fillPolygon(g, [[40, 30], [48, 18], [58, 8], [62, 6], [62, 14], [54, 26], [44, 36]], 'r')
    // Bright feather bands across the dark membranes.
    for (let i = 0; i < 4; i++) {
      drawLine(g, 30 - i * 3, 28 - i * 4, 8 + i * 2, 8 + i * 3, 'R')
      drawLine(g, 42 + i * 3, 28 - i * 4, 60 - i * 2, 8 + i * 3, 'R')
      drawLine(g, 30 - i * 3, 29 - i * 4, 8 + i * 2, 9 + i * 3, 'k')
      drawLine(g, 42 + i * 3, 29 - i * 4, 60 - i * 2, 9 + i * 3, 'k')
    }
    // Gold leading edges.
    drawLine(g, 32, 30, 3, 7, 'y')
    drawLine(g, 40, 30, 61, 7, 'y')
    // Scalloped feather tips.
    for (const [x, y] of [[6, 12], [10, 16], [14, 20], [19, 25], [24, 30], [58, 12], [54, 16], [50, 20], [45, 25], [40, 30]] as const) {
      buildingSet(g, x, y, 'e')
      buildingSet(g, x + 1, y, 'y')
      buildingSet(g, x, y + 1, 'k')
    }
    for (const [x, y] of [[2, 5], [4, 8], [62, 5], [60, 8]] as const) buildingSet(g, x, y, 'Y')
  }

  outlineSilhouette(g)

  // Sparks and the hot core sit above the ink so they stay bright.
  buildingSet(g, 34, 38, 'w')
  if (pose === 'flare') {
    for (const [x, y] of [[1, 2], [6, 1], [62, 2], [58, 1], [44, 61], [50, 62], [56, 58], [60, 51]] as const) {
      buildingSet(g, x, y, 'Y')
    }
  }
  return g.map((row) => row.join(''))
}

const PHOENIX_PERCHED: PixelFrame = composePhoenix('perched')
const PHOENIX_SPREAD: PixelFrame = composePhoenix('spread')
const PHOENIX_FLARE: PixelFrame = composePhoenix('flare')

/* ------------------------------------------------------------------ */
/* Sea serpent                                                         */
/* ------------------------------------------------------------------ */

function composeSeaSerpent(pose: 'low' | 'mid' | 'high'): PixelFrame {
  const W = 128
  const H = 32
  const g = emptyBuildingGrid(W, H)
  const rise = pose === 'low' ? 0 : pose === 'mid' ? 6 : 12
  const baseY = 24 - rise
  const humpY = 18 - rise
  const valleyY = 24 - rise

  // Spine control points: neck base, three humps, tail base.
  const points: ReadonlyArray<readonly [number, number]> = [
    [24, baseY],
    [36, humpY],
    [48, valleyY],
    [60, humpY],
    [72, valleyY],
    [84, humpY],
    [96, valleyY],
    [108, baseY - 2]
  ]

  const spine = (x: number): number => {
    if (x <= points[0][0]) return points[0][1]
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i]
      const [x0, y0] = points[i - 1]
      if (x <= x1) {
        const t = (x - x0) / Math.max(1, x1 - x0)
        const s = (1 - Math.cos(Math.PI * t)) / 2
        return Math.round(y0 + (y1 - y0) * s)
      }
    }
    return points[points.length - 1][1]
  }

  // Body: nine pixels thick, sea-green back and pale belly.
  for (let x = 22; x <= 110; x++) {
    const y = spine(x)
    const top = y - 4
    const bottom = y + 4
    for (let yy = top; yy <= bottom; yy++) {
      let ch = 's'
      if (yy >= y + 2) ch = 'b'
      if (yy === top) ch = 'S'
      if (yy === bottom - 1) ch = 'B'
      buildingSet(g, x, yy, ch)
    }
    // Scale rows on the back.
    if (x % 4 === 0) buildingSet(g, x, y - 2, 'd')
    if (x % 6 === 0) buildingSet(g, x, y - 1, 'S')
    if (x % 8 === 0) buildingSet(g, x, y + 1, 'G')
  }

  // Dorsal fin crest on each hump, plus smaller fins in the valleys.
  for (const [cx, cy] of [[36, humpY], [60, humpY], [84, humpY]] as const) {
    for (let i = -4; i <= 4; i++) {
      const h = 4 - Math.abs(i)
      for (let k = 1; k <= h; k++) buildingSet(g, cx + i, cy - 4 - k, k === h ? 'F' : 'f')
    }
  }
  for (const [cx, cy] of [[48, valleyY], [72, valleyY], [96, valleyY]] as const) {
    for (let i = -2; i <= 2; i++) {
      const h = 2 - Math.abs(i)
      for (let k = 1; k <= h; k++) buildingSet(g, cx + i, cy - 4 - k, k === h ? 'F' : 'f')
    }
  }

  // Head at the left.
  const headY = pose === 'low' ? 20 : pose === 'mid' ? 16 : 12
  shadeEllipse(g, 16, headY, 9, 7, { base: 's', light: 'S', shade: 'd', deep: 'k' })
  // Long snout.
  fillPolygon(g, [[10, headY - 3], [0, headY], [10, headY + 4]], 's')
  fillPolygon(g, [[10, headY - 2], [2, headY], [10, headY + 2]], 'S')
  fillPolygon(g, [[10, headY + 2], [1, headY + 1], [10, headY + 5]], 'b')
  // Eye.
  fillRect(g, 13, headY - 4, 15, headY - 2, 'E')
  buildingSet(g, 14, headY - 3, 'e')
  // Horns and frills.
  drawLine(g, 16, headY - 7, 20, headY - 12, 'f')
  drawLine(g, 18, headY - 7, 23, headY - 10, 'F')
  drawLine(g, 20, headY - 6, 25, headY - 8, 'f')
  drawLine(g, 22, headY - 5, 27, headY - 6, 'f')
  // Neck.
  fillPolygon(g, [[20, headY], [28, headY - 2], [28, headY + 5], [20, headY + 5]], 's')
  fillPolygon(g, [[21, headY + 1], [27, headY], [27, headY + 4], [21, headY + 4]], 'S')

  // Tail at the right.
  const tailY = spine(108)
  fillPolygon(g, [[106, tailY - 4], [118, tailY - 2], [124, tailY - 8], [122, tailY], [126, tailY + 6], [116, tailY + 4], [106, tailY + 4]], 's')
  fillPolygon(g, [[108, tailY - 3], [118, tailY - 1], [122, tailY - 6], [120, tailY], [123, tailY + 5], [116, tailY + 3], [108, tailY + 3]], 'S')
  // Fluke fins.
  fillPolygon(g, [[120, tailY - 6], [127, tailY - 12], [127, tailY - 4], [124, tailY - 1]], 'f')
  fillPolygon(g, [[120, tailY + 2], [127, tailY + 8], [127, tailY], [124, tailY - 1]], 'f')
  fillPolygon(g, [[122, tailY - 5], [126, tailY - 9], [126, tailY - 4]], 'F')
  fillPolygon(g, [[122, tailY + 3], [126, tailY + 7], [126, tailY + 2]], 'F')

  outlineSilhouette(g)

  // Translucent water shadow beneath, drawn after the ink so it stays soft.
  for (let x = 16; x <= 126; x++) {
    const y = spine(Math.min(108, Math.max(24, x)))
    const depth = Math.max(2, Math.min(5, Math.round((30 - y) / 2)))
    for (let k = 0; k < depth; k++) {
      if (g[27 + k][x] === '.') buildingSet(g, x, 27 + k, 'w')
    }
  }
  for (const [x, y] of [[18, 30], [30, 31], [46, 30], [62, 31], [78, 30], [94, 31], [110, 30], [122, 31]] as const) {
    if (g[y][x] === '.') buildingSet(g, x, y, 'w')
    if (g[y][x + 1] === '.') buildingSet(g, x + 1, y, 'w')
  }

  return g.map((row) => row.join(''))
}

const SEA_SERPENT_LOW: PixelFrame = composeSeaSerpent('low')
const SEA_SERPENT_MID: PixelFrame = composeSeaSerpent('mid')
const SEA_SERPENT_HIGH: PixelFrame = composeSeaSerpent('high')

/* ------------------------------------------------------------------ */
/* Treant                                                              */
/* ------------------------------------------------------------------ */

function composeTreant(pose: 'still' | 'sway'): PixelFrame {
  const W = 96
  const H = 128
  const g = emptyBuildingGrid(W, H)
  const sway = pose === 'sway' ? 3 : 0

  // Root legs, splayed and planted.
  const rootXs = [26, 34, 42, 50, 58, 66]
  for (let i = 0; i < rootXs.length; i++) {
    const x = rootXs[i]
    const bottomX = x + (i < 3 ? -6 + i * 3 : 4 - (i - 3) * 3)
    drawLine(g, x, 104, bottomX, 126, 'd')
    drawLine(g, x + 1, 104, bottomX + 1, 126, 's')
    drawLine(g, x + 2, 104, bottomX + 2, 126, 'd')
    buildingSet(g, bottomX, 127, 'D')
    buildingSet(g, bottomX + 1, 127, 'D')
    buildingSet(g, bottomX + 2, 127, 'D')
    buildingSet(g, bottomX - 1, 127, 'd')
    buildingSet(g, bottomX + 3, 127, 'd')
  }

  // Trunk.
  fillPolygon(g, [[38, 44], [58, 44], [62, 76], [58, 108], [38, 108], [34, 76]], 'd')
  fillPolygon(g, [[39, 45], [57, 45], [60, 76], [57, 106], [39, 106], [36, 76]], 's')
  fillPolygon(g, [[39, 45], [44, 45], [42, 76], [40, 106], [39, 106], [36, 76]], 'S')
  // Bark grooves.
  for (const x of [42, 46, 50, 54, 58] as const) {
    for (let y = 48; y < 106; y += 7) {
      const yy = y + cellNoise(x, y, 3)
      drawLine(g, x, yy, x + (cellNoise(x, yy, 3) - 1), yy + 4, 'D')
    }
  }
  // Sunlit bark ridges and deep seams.
  for (const [x, y] of [[40, 52], [40, 64], [40, 76], [40, 88], [41, 58], [41, 70], [41, 82], [41, 94]] as const) {
    buildingSet(g, x, y, 'L')
  }
  for (const [x, y] of [[44, 56], [48, 68], [52, 80], [56, 92]] as const) {
    buildingSet(g, x, y, 'k')
  }

  // Wise knothole face.
  const faceX = 48
  fillRect(g, faceX - 9, 56, faceX + 9, 58, 'D')
  fillEllipse(g, faceX - 6, 63, 3, 3, 'E')
  fillEllipse(g, faceX + 6, 63, 3, 3, 'E')
  buildingSet(g, faceX - 6, 62, 'e')
  buildingSet(g, faceX + 6, 62, 'e')
  fillEllipse(g, faceX, 69, 2, 2, 'D')
  fillEllipse(g, faceX, 76, 4, 2, 'E')
  fillRect(g, faceX - 3, 75, faceX + 3, 75, 'D')
  drawLine(g, faceX - 10, 70, faceX - 8, 74, 'D')
  drawLine(g, faceX + 10, 70, faceX + 8, 74, 'D')

  // Branch arms.
  const leftTip: readonly [number, number] = sway ? [10, 44] : [12, 48]
  const rightTip: readonly [number, number] = sway ? [86, 54] : [84, 50]
  drawLine(g, 38, 60, leftTip[0], leftTip[1], 'd')
  drawLine(g, 39, 61, leftTip[0] + 1, leftTip[1] + 1, 's')
  drawLine(g, 58, 58, rightTip[0], rightTip[1], 'd')
  drawLine(g, 59, 59, rightTip[0] - 1, rightTip[1] + 1, 's')
  for (const [x, y, dx, dy] of [
    [leftTip[0], leftTip[1], -4, -4],
    [leftTip[0] + 2, leftTip[1] + 1, -2, -6],
    [leftTip[0] + 4, leftTip[1] + 2, 0, -6],
    [rightTip[0], rightTip[1], 4, -4],
    [rightTip[0] - 2, rightTip[1] + 1, 2, -6],
    [rightTip[0] - 4, rightTip[1] + 2, 0, -6]
  ] as const) {
    drawLine(g, x, y, x + dx, y + dy, 'd')
    buildingSet(g, x + dx, y + dy, 's')
  }

  // Crown: clustered deep-green canopy.
  const clusters: ReadonlyArray<readonly [number, number, number, number]> = [
    [20, 26, 12, 10],
    [34, 16, 14, 12],
    [50, 12, 14, 12],
    [66, 18, 13, 11],
    [78, 30, 10, 9],
    [14, 38, 9, 8],
    [30, 34, 12, 9],
    [48, 30, 14, 10],
    [64, 36, 12, 9],
    [40, 42, 10, 7],
    [56, 44, 10, 7]
  ]
  for (const [cx, cy, rx, ry] of clusters) fillEllipse(g, cx + sway, cy, rx, ry, 'G')
  // Discrete crown shading: light upper-left, deep lower-right.
  for (let y = 0; y < 56; y++) {
    for (let x = 0; x < W; x++) {
      if (g[y][x] !== 'G') continue
      const lit = (x - 48 - sway) * 0.5 + (y - 24) * 0.8
      let ch = 'G'
      if (lit < -14) ch = 'H'
      else if (lit < -4) ch = 'h'
      else if (lit > 10) ch = 'g'
      buildingSet(g, x, y, ch)
    }
  }
  // Leaf clumps break up the crown mass.
  for (let i = 0; i < 40; i++) {
    const x = 10 + cellNoise(i, 3, 76)
    const y = 4 + cellNoise(i, 5, 44)
    if (g[y][x] === '.') continue
    const tone = i % 3 === 0 ? 'H' : i % 3 === 1 ? 'h' : 'g'
    buildingSet(g, x, y, tone)
    buildingSet(g, x + 1, y, tone)
    if (i % 2 === 0) buildingSet(g, x, y + 1, tone)
  }
  // Scalloped leaf bumps around the crown perimeter.
  for (let i = 0; i < 34; i++) {
    const x = 8 + i * 2 + cellNoise(i, 13, 2)
    const y = 2 + cellNoise(i, 17, 10)
    if (g[y][x] !== '.') continue
    const touches = g[y][x - 1] !== '.' || g[y][x + 1] !== '.' || g[y + 1]?.[x] !== '.'
    if (touches) buildingSet(g, x, y, i % 2 === 0 ? 'H' : 'h')
  }

  // Moss beards hanging from the branches and crown.
  for (const [x, y, len] of [
    [16, 44, 10],
    [22, 48, 8],
    [30, 52, 7],
    [66, 50, 8],
    [74, 46, 10],
    [82, 42, 8],
    [12, 34, 6]
  ] as const) {
    for (let k = 0; k < len; k++) {
      const ch = k % 3 === 0 ? 'M' : 'm'
      buildingSet(g, x + (k > 4 ? 1 : 0), y + k, ch)
      buildingSet(g, x + 1 + (k > 4 ? 1 : 0), y + k, ch)
    }
  }

  outlineSilhouette(g)
  return g.map((row) => row.join(''))
}

const TREANT_STILL: PixelFrame = composeTreant('still')
const TREANT_SWAY: PixelFrame = composeTreant('sway')

/* ------------------------------------------------------------------ */
/* Will-o'-wisp                                                        */
/* ------------------------------------------------------------------ */

function composeWillOWisp(phase: 0 | 1 | 2 | 3): PixelFrame {
  const g = emptyBuildingGrid(16, 16)
  const shapes: Record<number, ReadonlyArray<readonly [number, number]>> = {
    0: [[8, 2], [11, 6], [12, 10], [10, 13], [6, 13], [4, 10], [5, 6]],
    1: [[7, 1], [10, 5], [11, 9], [9, 13], [6, 13], [4, 9], [5, 5]],
    2: [[8, 4], [11, 7], [11, 10], [9, 12], [6, 12], [4, 9], [5, 6]],
    3: [[9, 2], [12, 6], [12, 10], [10, 13], [6, 13], [4, 10], [6, 6]]
  }
  const shape = shapes[phase]
  fillPolygon(g, shape, 's')
  // Inner flame, scaled toward the middle.
  const inner = shape.map(([x, y]) => [Math.round(8 + (x - 8) * 0.55), Math.round(8 + (y - 8) * 0.55)] as const)
  fillPolygon(g, inner, 'S')
  // Deep teal base band.
  for (let x = 4; x <= 12; x++) {
    if (g[11][x] !== '.') buildingSet(g, x, 11, 'd')
    if (g[12][x] !== '.') buildingSet(g, x, 12, 'd')
  }
  // Hot core.
  fillEllipse(g, 8, 9, 2, 2, 'w')

  outlineSilhouette(g)

  // Single-tone halo ring around the flame.
  const flamePixels: Array<readonly [number, number]> = []
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (g[y][x] !== '.' && g[y][x] !== 'h') flamePixels.push([x, y])
    }
  }
  for (const [x, y] of flamePixels) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue
        if (g[y + dy]?.[x + dx] === '.') buildingSet(g, x + dx, y + dy, 'h')
      }
    }
  }
  // A second halo ring in the cardinal directions, same single tone.
  const firstRing: Array<readonly [number, number]> = []
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) if (g[y][x] === 'h') firstRing.push([x, y])
  }
  for (const [x, y] of firstRing) {
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      if (g[y + dy]?.[x + dx] === '.') buildingSet(g, x + dx, y + dy, 'h')
    }
  }
  // Extend the halo down to the base line under the flame's lower half.
  for (let x = 3; x <= 13; x++) {
    let lowest = -1
    for (let y = 15; y >= 0; y--) {
      if (g[y][x] !== '.') {
        lowest = y
        break
      }
    }
    if (lowest >= 10) {
      for (let y = lowest + 1; y <= 15; y++) buildingSet(g, x, y, 'h')
    }
  }
  return g.map((row) => row.join(''))
}

const WILL_O_WISP_0: PixelFrame = composeWillOWisp(0)
const WILL_O_WISP_1: PixelFrame = composeWillOWisp(1)
const WILL_O_WISP_2: PixelFrame = composeWillOWisp(2)
const WILL_O_WISP_3: PixelFrame = composeWillOWisp(3)

/* ------------------------------------------------------------------ */
/* Unicorn                                                             */
/* ------------------------------------------------------------------ */

function composeUnicorn(pose: 'graze' | 'alert'): PixelFrame {
  const W = 64
  const H = 64
  const g = emptyBuildingGrid(W, H)
  const alert = pose === 'alert'

  // Golden tail: three thick strands.
  if (!alert) {
    drawLine(g, 52, 30, 60, 44, 'g')
    drawLine(g, 53, 30, 61, 43, 'G')
    drawLine(g, 54, 32, 62, 50, 'd')
    drawLine(g, 55, 33, 61, 49, 'g')
    drawLine(g, 56, 34, 60, 52, 'G')
    buildingSet(g, 60, 53, 'G')
    buildingSet(g, 61, 54, 'G')
    buildingSet(g, 62, 50, 'G')
  } else {
    drawLine(g, 52, 30, 62, 24, 'g')
    drawLine(g, 53, 31, 62, 25, 'G')
    drawLine(g, 54, 32, 62, 32, 'd')
    drawLine(g, 55, 33, 61, 38, 'g')
    drawLine(g, 56, 34, 60, 40, 'G')
    buildingSet(g, 62, 23, 'G')
    buildingSet(g, 62, 38, 'G')
  }

  // Slim legs with warm shade and dark hooves.
  for (const x of [28, 34, 44, 50] as const) {
    fillRect(g, x, 40, x + 3, 58, 's')
    fillRect(g, x + 1, 40, x + 2, 57, 'w')
    fillRect(g, x, 58, x + 3, 61, 'k')
    buildingSet(g, x, 62, 'k')
    buildingSet(g, x + 3, 62, 'k')
    buildingSet(g, x, 63, 'k')
    buildingSet(g, x + 3, 63, 'k')
    buildingSet(g, x + 1, 42, 'W')
  }
  if (!alert) {
    fillRect(g, 26, 40, 29, 58, 's')
    fillRect(g, 27, 40, 28, 57, 'w')
    fillRect(g, 26, 58, 29, 61, 'k')
    buildingSet(g, 26, 63, 'k')
    buildingSet(g, 29, 63, 'k')
    buildingSet(g, 27, 42, 'W')
  }

  // Body with warm shading.
  shadeEllipse(g, 40, 34, 14, 10, { base: 'w', light: 'W', shade: 's', deep: 'S' })
  fillEllipse(g, 40, 40, 11, 4, 's')
  fillEllipse(g, 40, 41, 9, 3, 'S')
  fillEllipse(g, 38, 30, 8, 4, 'W')

  if (!alert) {
    // Arched neck down to the grazing head.
    fillPolygon(g, [[30, 30], [38, 28], [26, 44], [18, 46], [16, 40], [24, 34]], 'w')
    fillPolygon(g, [[31, 31], [36, 30], [26, 43], [19, 45], [18, 41], [25, 35]], 'W')
    shadeEllipse(g, 15, 48, 7, 4, { base: 'w', light: 'W', shade: 's', deep: 'S' })
    fillEllipse(g, 8, 50, 3, 2, 's')
    fillEllipse(g, 8, 49, 2, 1, 'w')
    // Ear.
    fillPolygon(g, [[16, 43], [18, 39], [20, 44]], 'w')
    fillPolygon(g, [[17, 43], [18, 40], [19, 43]], 's')
    // Horn: thick ivory spiral with gold bands.
    drawLine(g, 14, 44, 8, 34, 'h')
    drawLine(g, 15, 44, 9, 34, 'H')
    drawLine(g, 13, 43, 7, 33, 'h')
    buildingSet(g, 8, 33, 'H')
    buildingSet(g, 7, 32, 'H')
    buildingSet(g, 13, 41, 'd')
    buildingSet(g, 11, 38, 'd')
    buildingSet(g, 9, 35, 'd')
    // Eye.
    fillRect(g, 13, 46, 14, 47, 'e')
    buildingSet(g, 13, 46, 'W')
    // Mane: two thick golden strands.
    for (let i = 0; i < 9; i++) {
      const x = 27 - i * 2
      const y = 28 + i * 2
      buildingSet(g, x, y, i % 2 === 0 ? 'g' : 'G')
      buildingSet(g, x + 1, y, i % 2 === 0 ? 'G' : 'g')
      buildingSet(g, x, y + 1, i % 2 === 0 ? 'G' : 'd')
      buildingSet(g, x + 1, y + 1, i % 2 === 0 ? 'd' : 'G')
    }
  } else {
    // Neck up to the alert head.
    fillPolygon(g, [[30, 30], [38, 28], [28, 20], [20, 18], [18, 24], [26, 30]], 'w')
    fillPolygon(g, [[31, 31], [36, 30], [28, 21], [21, 20], [20, 24], [27, 29]], 'W')
    shadeEllipse(g, 18, 20, 7, 4, { base: 'w', light: 'W', shade: 's', deep: 'S' })
    fillEllipse(g, 11, 22, 3, 2, 's')
    fillEllipse(g, 11, 21, 2, 1, 'w')
    // Ear.
    fillPolygon(g, [[19, 15], [21, 11], [23, 16]], 'w')
    fillPolygon(g, [[20, 15], [21, 12], [22, 15]], 's')
    // Horn: thick ivory spiral with gold bands.
    drawLine(g, 17, 16, 11, 6, 'h')
    drawLine(g, 18, 16, 12, 6, 'H')
    drawLine(g, 16, 15, 10, 5, 'h')
    buildingSet(g, 11, 5, 'H')
    buildingSet(g, 10, 4, 'H')
    buildingSet(g, 16, 13, 'd')
    buildingSet(g, 14, 10, 'd')
    buildingSet(g, 12, 7, 'd')
    // Eye.
    fillRect(g, 16, 18, 17, 19, 'e')
    buildingSet(g, 16, 18, 'W')
    // Mane: two thick golden strands.
    for (let i = 0; i < 9; i++) {
      const x = 29 - i * 2
      const y = 24 + i * 2
      buildingSet(g, x, y, i % 2 === 0 ? 'g' : 'G')
      buildingSet(g, x + 1, y, i % 2 === 0 ? 'G' : 'g')
      buildingSet(g, x, y + 1, i % 2 === 0 ? 'G' : 'd')
      buildingSet(g, x + 1, y + 1, i % 2 === 0 ? 'd' : 'G')
    }
  }

  outlineSilhouette(g)

  // Horn glint stays above the ink.
  if (alert) {
    buildingSet(g, 10, 4, 'H')
    buildingSet(g, 12, 3, 'H')
    buildingSet(g, 9, 3, 'W')
    buildingSet(g, 11, 2, 'W')
  }
  return g.map((row) => row.join(''))
}

const UNICORN_GRAZE: PixelFrame = composeUnicorn('graze')
const UNICORN_ALERT: PixelFrame = composeUnicorn('alert')

/* ------------------------------------------------------------------ */
/* Bank                                                                */
/* ------------------------------------------------------------------ */

export const fantasySprites: Record<string, PixelSprite> = {
  griffin: { palette: GRIFFIN_PALETTE, frames: [GRIFFIN_PERCHED, GRIFFIN_LAUNCH], frameMs: 900 },
  golem: { palette: GOLEM_PALETTE, frames: [GOLEM_DORMANT, GOLEM_LUMBERING], frameMs: 1000 },
  phoenix: { palette: PHOENIX_PALETTE, frames: [PHOENIX_PERCHED, PHOENIX_SPREAD, PHOENIX_FLARE], frameMs: 320 },
  seaSerpent: { palette: SEA_SERPENT_PALETTE, frames: [SEA_SERPENT_LOW, SEA_SERPENT_MID, SEA_SERPENT_HIGH], frameMs: 520 },
  treant: { palette: TREANT_PALETTE, frames: [TREANT_STILL, TREANT_SWAY], frameMs: 900 },
  willOWisp: { palette: WILL_O_WISP_PALETTE, frames: [WILL_O_WISP_0, WILL_O_WISP_1, WILL_O_WISP_2, WILL_O_WISP_3], frameMs: 180 },
  unicorn: { palette: UNICORN_PALETTE, frames: [UNICORN_GRAZE, UNICORN_ALERT], frameMs: 1000 }
}
