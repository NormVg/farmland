/**
 * Wilds sprite set for the outer reaches of Willow Hollow.
 *
 * Sixteen sprites cover the frozen north, the desert fringe, the blossom
 * garden, and the drowned ruins. Each is authored at native 32px-per-tile
 * resolution and anchored on its bottom row.
 *
 * Grids and frames:
 * - `glacier`      256x192 (8x6 tiles), one frame. A blue-white glacier
 *   tongue with a jagged crest, five seracs, transverse crevasses, snow
 *   ledges, and a dark contact shadow at the snout.
 * - `iceCave`      128x96 (4x3 tiles), one frame. A snow bank with a dark
 *   arched ice mouth, a bright rim, icicle teeth, and drifted snow.
 * - `frozenFalls`  96x128 (3x4 tiles), two frames. A frozen cascade between
 *   two rock cliffs, with a top lip, hanging icicles, and a frozen pool.
 *   Only the glints move between frames.
 * - `palmA` / `palmB` 32x64 (1x2 tiles), one frame each. A desert palm with
 *   a ringed leaning trunk, a crown of drooping fronds, coconuts, and a
 *   sand mound. A leans left and is taller; B leans right and is broader.
 * - `tent`         64x64 (2x2 tiles), one frame. A cream canvas A-frame with
 *   a striped face, a dark door, a rolled flap, guy ropes, and a lantern.
 * - `cactusA` / `cactusB` 32x32 (1x1), one frame each. A is a tall saguaro
 *   with two arms and a pink bloom; B is a barrel cactus with one arm and a
 *   yellow bloom.
 * - `teaHouse`     128x128 (4x4 tiles), one frame. A timber-framed tea house
 *   with a curved tiled roof, upturned eaves, a shoji door under a noren, a
 *   round glowing window, a stone step, a hanging lantern, and a blossom
 *   branch.
 * - `cherryTreeA` / `cherryTreeB` 64x96 (2x3 tiles), one frame each. A
 *   blossom canopy over a forked trunk. A is wide and drifts petals right;
 *   B is taller and drifts petals left.
 * - `brokenTemple` 192x192 (6x6 tiles), one frame. A ruined marble temple:
 *   a stepped platform, two standing columns, two broken stumps, a broken
 *   pediment with exposed rafters, a dark doorway with a gold idol, rubble,
 *   moss, and hanging vines.
 * - `pillarA` / `pillarB` 32x64 (1x2 tiles), one frame each. A is a weathered
 *   fluted pillar with a capital and a chipped shaft; B is a broken stump
 *   with a jagged crown and a fallen drum.
 * - `waterfall`    64x96 (2x3 tiles), two frames. A rock-framed waterfall
 *   with a top lip, falling streaks, foam, and a rippling pool. The streaks
 *   and foam shift between frames.
 * - `ropeBridge`   64x32 (2x1 tiles), one frame. A braided-rope bridge
 *   segment with two rails, eight planks, rope ties, and hanging ends. The
 *   left and right edges are edge-neutral so segments tile.
 *
 * Conventions:
 * - Native 32px per footprint tile; every frame row is exactly the frame
 *   width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - Hard pixels, no anti-aliasing. Light falls from the top left, so lit
 *   edges face up and left and shade piles into the bottom right.
 * - The shared near-black outline is #2a2431. The frozen sprites use the
 *   winter outline #1f2a38 so they sit with the Frozen Crags bank.
 * - `frameMs` is how long one frame is held. Static props hold 1000ms; the
 *   frozen falls shimmer at 700ms and the running waterfall at 420ms.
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

function drawLine(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    buildingSet(grid, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), ch)
  }
}

function lerpSpan(points: ReadonlyArray<readonly [number, number, number]>, y: number): readonly [number, number] {
  if (y <= points[0][0]) return [points[0][1], points[0][2]]
  for (let i = 1; i < points.length; i++) {
    const [y1, l1, r1] = points[i]
    const [y0, l0, r0] = points[i - 1]
    if (y <= y1) {
      const t = (y - y0) / Math.max(1, y1 - y0)
      return [Math.round(l0 + (l1 - l0) * t), Math.round(r0 + (r1 - r0) * t)]
    }
  }
  const last = points[points.length - 1]
  return [last[1], last[2]]
}

function lerpTop(points: ReadonlyArray<readonly [number, number]>, x: number): number {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]
    const [x0, y0] = points[i - 1]
    if (x <= x1) {
      const t = (x - x0) / Math.max(1, x1 - x0)
      return Math.round(y0 + (y1 - y0) * t)
    }
  }
  return points[points.length - 1][1]
}

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

const GLACIER_PALETTE: PixelPalette = {
  o: '#1f2a38', // winter outline
  K: '#0a121c', // crevasse deepest
  k: '#101c2a', // crevasse dark
  n: '#1a2c3e', // crevasse inner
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

const ICE_CAVE_PALETTE: PixelPalette = {
  o: '#1f2a38', // winter outline
  K: '#0a121c', // cave deepest
  k: '#101c2a', // cave dark
  n: '#1a2c3e', // cave inner
  T: '#2a6a80', // ice deep
  t: '#3f8fa4', // ice shadow
  I: '#5fb8c8', // ice mid
  i: '#8fd8e0', // ice light
  s: '#b8ecf0', // pale ice
  W: '#d8f6fa', // pale highlight
  w: '#f2fdff', // white highlight
  b: '#e2eef8', // snow base
  c: '#c0d6e8', // snow shade
  e: '#f8fcff' // snow highlight
}

const FROZEN_FALLS_PALETTE: PixelPalette = {
  o: '#1f2a38', // winter outline
  K: '#0a121c', // deepest ice
  k: '#101c2a', // dark ice
  n: '#1a2c3e', // inner ice
  D: '#16303e', // contact shadow
  d: '#1e4a5e', // deep shade
  T: '#2a6a80', // ice deep
  t: '#3f8fa4', // ice shadow
  I: '#5fb8c8', // ice mid
  i: '#8fd8e0', // ice light
  s: '#b8ecf0', // pale ice
  W: '#d8f6fa', // pale highlight
  w: '#f2fdff', // white highlight
  r: '#2a3440', // rock dark
  R: '#3e4a58', // rock mid
  q: '#55616e' // rock light
}

const PALM_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  T: '#7a4a2a', // trunk dark
  t: '#9a6238', // trunk base
  U: '#c08a52', // trunk light
  G: '#3f6b30', // frond dark
  g: '#5f9440', // frond base
  L: '#8cc45a', // frond light
  c: '#4a3020', // coconut dark
  C: '#6a4a2e', // coconut light
  s: '#d9b878', // sand base
  S: '#b8934e' // sand shade
}

const TENT_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  C: '#f2e3c4', // canvas light
  c: '#d9c49a', // canvas base
  e: '#b89a6e', // canvas shade
  R: '#c0503f', // trim light
  r: '#9a3a30', // trim base
  d: '#6e2a24', // trim shade
  k: '#2a1e1a', // interior dark
  K: '#15100e', // interior deepest
  n: '#8a7a5e', // rope
  w: '#b07a44', // pole base
  y: '#f0c84a', // lantern pane
  Y: '#ffe9a8', // lantern glow
  S: '#3a3038' // ground shadow
}

const CACTUS_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  G: '#9ccf6e', // sunlit cactus
  g: '#74a94f', // cactus base
  d: '#4f7d38', // cactus shade
  D: '#3a5c2c', // rib groove
  s: '#f2e6b8', // pale spine
  f: '#e8798a', // flower petal
  F: '#f4a6b0', // flower light
  y: '#f2c94c', // flower center
  Y: '#ffe9a8', // flower highlight
  S: '#b8934e' // sand shade
}

const TEA_HOUSE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  W: '#d9a86e', // timber light
  w: '#b07a44', // timber base
  d: '#8a5a30', // timber shade
  k: '#5e3c20', // timber deep
  C: '#f2e3c4', // plaster light
  c: '#d9c49a', // plaster base
  e: '#b89a6e', // plaster shade
  R: '#5e5e68', // roof light
  r: '#464650', // roof base
  D: '#30303a', // roof dark
  S: '#8a8078', // stone base
  s: '#b0a89e', // stone light
  m: '#6a625c', // stone shade
  y: '#f0c84a', // lantern pane
  Y: '#ffe9a8', // lantern glow
  B: '#4a5a8c', // noren indigo
  b: '#6a7aa8', // noren light
  P: '#f7c9d8', // blossom light
  p: '#e8a0b8', // blossom base
  q: '#c97a96', // blossom shade
  G: '#5f9440', // leaf light
  g: '#4f7d38' // leaf dark
}

const CHERRY_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  P: '#f7c9d8', // blossom light
  p: '#e8a0b8', // blossom base
  q: '#c97a96', // blossom shade
  Q: '#a85a76', // blossom deep
  C: '#fbf3dd', // cream highlight
  G: '#6a9a4a', // leaf light
  g: '#4f7d38', // leaf dark
  T: '#7a4a2a', // trunk dark
  t: '#9a6238', // trunk base
  U: '#c08a52' // trunk light
}

const TEMPLE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  M: '#d8d2c4', // marble light
  m: '#b8b0a0', // marble base
  n: '#948c7c', // marble shade
  N: '#6e6658', // marble deep
  G: '#6a8a4a', // moss light
  g: '#4f6b38', // moss base
  d: '#3a4a2a', // moss dark
  K: '#1a1614', // doorway deepest
  k: '#2a2420', // doorway dark
  T: '#5a4a3a', // rafter wood
  y: '#d9b45a' // gold
}

const PILLAR_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  M: '#d8d2c4', // marble light
  m: '#b8b0a0', // marble base
  n: '#948c7c', // marble shade
  N: '#6e6658', // marble deep
  G: '#6a8a4a', // moss light
  g: '#4f6b38', // moss base
  d: '#3a4a2a', // moss dark
  K: '#1a1614', // broken core
  k: '#2a2420', // broken core light
  y: '#d9b45a' // gold fleck
}

const WATERFALL_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  K: '#0e1a24', // deep pool
  k: '#16303e', // pool dark
  T: '#2a6a80', // water deep
  t: '#3f8fa4', // water mid
  I: '#5fb8c8', // water light
  i: '#8fd8e0', // foam
  s: '#b8ecf0', // foam light
  W: '#d8f6fa', // white water
  w: '#f2fdff', // sparkle
  r: '#3a4a3a', // rock dark
  R: '#55684e', // rock mid
  G: '#6a8a4a', // moss light
  g: '#4f6b38' // moss dark
}

const BRIDGE_PALETTE: PixelPalette = {
  W: '#d9a86e', // rope light
  w: '#b07a44', // rope base
  d: '#8a5a30', // rope shade
  T: '#7a4a2a', // plank dark
  t: '#9a6238', // plank base
  U: '#c08a52', // plank light
  k: '#5e3c20' // plank grain
}

/* ------------------------------------------------------------------ */
/* Glacier                                                            */
/* ------------------------------------------------------------------ */

const GLACIER_SPAN: ReadonlyArray<readonly [number, number, number]> = [
  [6, 112, 144],
  [14, 100, 156],
  [26, 88, 168],
  [42, 76, 180],
  [62, 64, 192],
  [86, 54, 202],
  [112, 46, 210],
  [138, 40, 216],
  [156, 38, 218],
  [168, 42, 214],
  [178, 54, 202],
  [186, 74, 182],
  [190, 100, 156],
  [191, 118, 138]
]

function iceBand(t: number): string {
  if (t < 0.12) return 'i'
  if (t < 0.24) return 's'
  if (t < 0.38) return 'i'
  if (t < 0.52) return 'I'
  if (t < 0.66) return 't'
  if (t < 0.8) return 'T'
  return 'd'
}

function drawCrevasse(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    const x = Math.round(x0 + (x1 - x0) * t)
    const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 4) * 3 + (cellNoise(i, 7, 3) - 1))
    const thick = 1 + cellNoise(i, 3, 2)
    for (let d = 0; d < thick; d++) {
      buildingSet(grid, x, y + d, d === 0 ? 'K' : d === 1 ? 'k' : 'n')
    }
    buildingSet(grid, x, y - 1, 'W')
    buildingSet(grid, x - 1, y - 1, 's')
    buildingSet(grid, x + 1, y - 1, 'i')
    if (i % 11 === 5) {
      for (let b = 1; b <= 4; b++) {
        buildingSet(grid, x + b, y + b, b < 2 ? 'k' : 'n')
        buildingSet(grid, x + b, y + b - 1, 'i')
      }
    }
  }
}

function drawIceSpire(grid: string[][], cx: number, topY: number, baseY: number, halfW: number): void {
  for (let y = topY; y <= baseY; y++) {
    const t = (y - topY) / Math.max(1, baseY - topY)
    const half = Math.max(0, Math.round(halfW * Math.pow(t, 0.72)))
    for (let x = cx - half; x <= cx + half; x++) {
      let ch = 'I'
      if (x < cx - Math.max(1, Math.round(half * 0.3))) ch = 's'
      else if (x > cx + Math.max(1, Math.round(half * 0.3))) ch = 't'
      if (x > cx + Math.max(1, Math.round(half * 0.7))) ch = 'T'
      buildingSet(grid, x, y, ch)
    }
    if (half > 0) {
      buildingSet(grid, cx - half, y, 'i')
      buildingSet(grid, cx + half, y, 'T')
    }
  }
  buildingSet(grid, cx, topY, 'W')
  buildingSet(grid, cx, topY + 1, 's')
  buildingSet(grid, cx - 1, topY + 2, 'i')
  buildingSet(grid, cx + 1, topY + 2, 't')
  fillEllipse(grid, cx, baseY, halfW + 2, 2, 'T')
}

function composeGlacier(): PixelFrame {
  const W = 256
  const H = 192
  const grid = emptyBuildingGrid(W, H)

  for (let y = 6; y < H; y++) {
    const [l, r] = lerpSpan(GLACIER_SPAN, y)
    const wob = Math.round(Math.sin(y * 0.09) * 5 + Math.sin(y * 0.031 + 1.3) * 4)
    for (let x = l; x <= r; x++) {
      const t = (x - l + wob) / Math.max(1, r - l)
      let ch = iceBand(t)
      if (y < 26) ch = t < 0.45 ? 's' : 'i'
      if (y > 152) ch = t < 0.18 ? 'i' : t < 0.55 ? 't' : t < 0.8 ? 'T' : 'd'
      if (Math.abs(t - 0.5) < 0.045 && y > 30 && y < 160) ch = 's'
      else if (Math.abs(t - 0.5) < 0.085 && y > 30 && y < 160) ch = 't'
      if (cellNoise(x, y, 29) === 0 && ch !== 's' && ch !== 'W') ch = 'i'
      buildingSet(grid, x, y, ch)
    }
  }

  // Snow ledges on the upper surface.
  for (const [cx, cy, rx, ry] of [[86, 38, 14, 4], [150, 30, 16, 4], [184, 58, 10, 3], [100, 64, 12, 3]] as const) {
    fillEllipse(grid, cx, cy, rx, ry, 's')
    for (let i = 0; i < rx; i++) buildingSet(grid, cx - i, cy - 1, 'W')
  }

  // Transverse crevasses.
  drawCrevasse(grid, 82, 46, 160, 52)
  drawCrevasse(grid, 64, 78, 130, 86)
  drawCrevasse(grid, 96, 104, 196, 110)
  drawCrevasse(grid, 46, 128, 104, 136)
  drawCrevasse(grid, 120, 148, 206, 154)
  drawCrevasse(grid, 66, 166, 140, 170)
  drawCrevasse(grid, 150, 70, 190, 74)
  drawCrevasse(grid, 80, 118, 110, 122)

  // Seracs rising from the tongue.
  drawIceSpire(grid, 86, 12, 46, 9)
  drawIceSpire(grid, 128, 4, 42, 11)
  drawIceSpire(grid, 170, 16, 52, 8)
  drawIceSpire(grid, 190, 36, 72, 6)
  drawIceSpire(grid, 66, 30, 66, 7)

  // Snow caps the crest and every spire tip.
  for (let x = 0; x < W; x++) {
    let top = -1
    for (let y = 0; y < 80; y++) {
      if (grid[y][x] !== '.') {
        top = y
        break
      }
    }
    if (top < 0) continue
    const depth = 2 + cellNoise(x, 3, 4)
    for (let y = top; y <= top + depth; y++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y === top ? 'w' : y === top + 1 ? 'W' : 's')
    }
  }

  outlineSilhouette(grid)

  // Dark contact shadow under the snout.
  for (let y = 186; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y >= 190 ? 'D' : 'd')
    }
  }

  // Bright glints on the upper snow.
  for (const [wx, wy] of [[104, 22], [142, 18], [178, 42], [72, 52]] as const) {
    if (grid[wy][wx] !== '.') buildingSet(grid, wx, wy, 'w')
  }
  return grid.map((row) => row.join(''))
}

const GLACIER: PixelFrame = composeGlacier()

/* ------------------------------------------------------------------ */
/* Ice cave                                                           */
/* ------------------------------------------------------------------ */

const ICE_CAVE_TOP: ReadonlyArray<readonly [number, number]> = [
  [0, 74],
  [8, 58],
  [18, 44],
  [30, 34],
  [44, 27],
  [58, 23],
  [72, 22],
  [86, 24],
  [100, 30],
  [112, 40],
  [120, 54],
  [127, 70]
]

function composeIceCave(): PixelFrame {
  const W = 128
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  // Snow bank.
  for (let x = 0; x < W; x++) {
    const top = lerpTop(ICE_CAVE_TOP, x)
    for (let y = top; y < H; y++) {
      let ch = 'b'
      if (y < top + 3) ch = 'e'
      else if (y > 82) ch = 'c'
      if (cellNoise(x, y, 23) === 0) ch = 'e'
      buildingSet(grid, x, y, ch)
    }
  }

  // Right-side snow shade gives the bank volume.
  for (let x = 0; x < W; x++) {
    const top = lerpTop(ICE_CAVE_TOP, x)
    for (let y = top; y < H; y++) {
      if (x > 72 && grid[y][x] === 'b' && cellNoise(x, y, 5) < 2) buildingSet(grid, x, y, 'c')
    }
  }

  // Cave mouth.
  const mouthHalf = (y: number): number => {
    if (y < 38) return -1
    const t = (y - 38) / 54
    return Math.round(5 + 17 * Math.pow(t, 0.62))
  }
  for (let y = 38; y <= 92; y++) {
    const half = mouthHalf(y)
    if (half < 0) continue
    for (let x = 64 - half; x <= 64 + half; x++) {
      const edge = Math.min(x - (64 - half), 64 + half - x)
      let ch = 'K'
      if (edge < 2) ch = 'n'
      else if (edge < 5) ch = 'k'
      if (y < 44) ch = edge < 3 ? 'n' : 'k'
      buildingSet(grid, x, y, ch)
    }
  }

  // Soft shadow under the rim.
  for (let y = 38; y <= 92; y++) {
    const half = mouthHalf(y)
    if (half < 0) continue
    buildingSet(grid, 64 - half - 3, y, 'c')
    buildingSet(grid, 64 + half + 3, y, 'c')
  }

  // Icy pillars and a faint vein inside the mouth.
  for (const [px, len] of [[52, 22], [64, 26], [76, 18]] as const) {
    for (let i = 0; i < len; i++) {
      const y = 92 - i
      buildingSet(grid, px, y, i % 4 === 0 ? 'T' : 'k')
      buildingSet(grid, px + 1, y, 'K')
    }
  }
  for (let y = 50; y <= 70; y += 2) {
    buildingSet(grid, 64, y, 'T')
    buildingSet(grid, 65, y, 't')
  }

  // Bright ice rim.
  for (let y = 38; y <= 92; y++) {
    const half = mouthHalf(y)
    if (half < 0) continue
    const l = 64 - half
    const r = 64 + half
    buildingSet(grid, l - 1, y, y < 52 ? 'W' : 's')
    buildingSet(grid, l - 2, y, y < 52 ? 'w' : 'i')
    buildingSet(grid, r + 1, y, y < 52 ? 'i' : 'I')
    buildingSet(grid, r + 2, y, 't')
  }
  for (let x = 58; x <= 70; x++) {
    buildingSet(grid, x, 37, 'W')
    buildingSet(grid, x, 36, 's')
  }

  // Icicle teeth hanging from the arch.
  const teeth: ReadonlyArray<readonly [number, number, number]> = [
    [46, 40, 7],
    [52, 39, 11],
    [58, 38, 6],
    [64, 38, 10],
    [70, 38, 7],
    [76, 39, 12],
    [82, 40, 6]
  ]
  for (const [tx, ty, len] of teeth) {
    for (let i = 0; i < len; i++) {
      const w = i < 2 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = dx < 0 ? 'i' : dx > 0 ? 't' : 'I'
        if (i === 0) ch = 'W'
        if (i === len - 1) ch = 't'
        buildingSet(grid, tx + dx, ty + i, ch)
      }
    }
  }

  // Snow drifts and ice glints on the bank.
  for (const [dx, dy, rx, ry] of [[24, 52, 12, 4], [104, 54, 10, 4], [40, 30, 8, 3], [92, 34, 7, 3]] as const) {
    fillEllipse(grid, dx, dy, rx, ry, 'e')
    for (let i = 0; i < rx; i++) buildingSet(grid, dx - i, dy - 1, 'W')
  }
  for (const [x, y] of [[20, 60], [108, 66], [36, 42], [96, 46]] as const) {
    buildingSet(grid, x, y, 'i')
    buildingSet(grid, x + 1, y, 'W')
  }

  outlineSilhouette(grid)

  // Snow base contact.
  for (let y = 92; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y >= 94 ? 'c' : 'b')
    }
  }

  // Loose ice chunks along the base.
  for (const [x, y] of [[18, 90], [30, 91], [98, 90], [110, 91]] as const) {
    buildingSet(grid, x, y, 'i')
    buildingSet(grid, x + 1, y, 'W')
    buildingSet(grid, x, y + 1, 'c')
  }
  return grid.map((row) => row.join(''))
}

const ICE_CAVE: PixelFrame = composeIceCave()

/* ------------------------------------------------------------------ */
/* Frozen falls                                                       */
/* ------------------------------------------------------------------ */

function composeFrozenFalls(frame: number): PixelFrame {
  const W = 96
  const H = 128
  const grid = emptyBuildingGrid(W, H)

  const leftInner = (y: number): number => 26 + Math.round(Math.sin(y * 0.11) * 3 + (cellNoise(0, y, 3) - 1))
  const rightInner = (y: number): number => 68 + Math.round(Math.sin(y * 0.09 + 2) * 3 + (cellNoise(1, y, 3) - 1))

  // Rock cliffs.
  for (let y = 0; y < H; y++) {
    const li = leftInner(y)
    for (let x = 0; x <= li; x++) {
      let ch = 'R'
      if (x < 5) ch = 'q'
      else if (x > li - 4) ch = 'r'
      if (cellNoise(x, y, 17) === 0) ch = 'r'
      buildingSet(grid, x, y, ch)
    }
    const ri = rightInner(y)
    for (let x = ri; x < W; x++) {
      let ch = 'R'
      if (x > 90) ch = 'q'
      else if (x < ri + 4) ch = 'r'
      if (cellNoise(x, y, 19) === 0) ch = 'r'
      buildingSet(grid, x, y, ch)
    }
  }

  // Frozen cascade between the cliffs.
  for (let y = 0; y <= 114; y++) {
    const l = leftInner(y) + 1
    const r = rightInner(y) - 1
    for (let x = l; x <= r; x++) {
      const t = (x - l) / Math.max(1, r - l)
      let ch = 'I'
      if (t < 0.18) ch = 'i'
      else if (t < 0.32) ch = 's'
      else if (t > 0.82) ch = 't'
      else if (t > 0.68) ch = 'T'
      if (cellNoise(x, Math.floor((y + frame * 2) / 4), 9) === 0) ch = 's'
      if (cellNoise(x + 7, Math.floor((y + frame * 2) / 6), 13) === 0) ch = 'T'
      buildingSet(grid, x, y, ch)
    }
  }

  // Deep grooves in the frozen cascade.
  for (const [gx, gy, len] of [[34, 22, 34], [58, 30, 44], [44, 58, 30]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, gx, gy + i, i % 4 === 0 ? 'K' : 'k')
      buildingSet(grid, gx + 1, gy + i, 'n')
    }
  }

  // Top lip.
  for (let x = 18; x <= 78; x++) {
    for (let y = 6; y <= 16; y++) {
      let ch = y < 9 ? 'W' : y < 12 ? 's' : 'i'
      if (x < 24 || x > 72) ch = y < 10 ? 's' : 'I'
      buildingSet(grid, x, y, ch)
    }
  }

  // Icicles hanging from the lip.
  const lipTeeth: ReadonlyArray<readonly [number, number, number]> = [
    [22, 16, 8],
    [28, 16, 13],
    [34, 16, 7],
    [40, 16, 11],
    [46, 16, 6],
    [52, 16, 14],
    [58, 16, 8],
    [64, 16, 10],
    [70, 16, 7],
    [76, 16, 9]
  ]
  for (const [tx, ty, len] of lipTeeth) {
    for (let i = 0; i < len; i++) {
      const w = i < 2 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = dx < 0 ? 'i' : dx > 0 ? 't' : 'I'
        if (i === 0) ch = 'W'
        if (i === len - 1) ch = 't'
        buildingSet(grid, tx + dx, ty + i, ch)
      }
    }
  }

  // Ice formations along the fall.
  for (const [tx, ty, len] of [[30, 40, 6], [64, 52, 8], [28, 74, 5], [66, 84, 7]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, tx, ty + i, i === 0 ? 'W' : 'I')
      buildingSet(grid, tx + 1, ty + i, 't')
    }
  }

  // Frozen pool.
  fillEllipse(grid, 48, 118, 30, 10, 'I')
  for (let y = 108; y < H; y++) {
    for (let x = 18; x < 78; x++) {
      if (grid[y][x] !== 'I') continue
      const dx = (x - 48) / 30
      const dy = (y - 118) / 10
      const d = dx * dx + dy * dy
      if (d > 0.75) buildingSet(grid, x, y, 's')
      else if (dx + dy > 0.5) buildingSet(grid, x, y, 't')
      else if (dx + dy > 1.0) buildingSet(grid, x, y, 'T')
    }
  }
  for (const [x0, y0, x1, y1] of [[30, 114, 44, 120], [52, 112, 66, 118], [38, 122, 58, 124]] as const) {
    drawLine(grid, x0, y0, x1, y1, 'T')
  }
  for (let x = 30; x <= 66; x++) {
    if (cellNoise(x, 110, 3) === 0) buildingSet(grid, x, 110, 'W')
    if (cellNoise(x, 112, 4) === 0) buildingSet(grid, x, 112, 's')
  }

  // Moving glints: the only difference between the two frames.
  const glints = frame === 0
    ? [[38, 30], [56, 52], [34, 76], [62, 94], [46, 104]]
    : [[42, 36], [54, 58], [36, 82], [60, 100], [48, 110]]
  for (const [x, y] of glints) {
    buildingSet(grid, x, y, 'w')
    buildingSet(grid, x + 1, y, 'W')
    buildingSet(grid, x, y + 1, 's')
  }

  outlineSilhouette(grid)

  // Pool contact shadow.
  for (let y = 124; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y >= 126 ? 'D' : 'd')
    }
  }
  return grid.map((row) => row.join(''))
}

const FROZEN_FALLS_A: PixelFrame = composeFrozenFalls(0)
const FROZEN_FALLS_B: PixelFrame = composeFrozenFalls(1)

/* ------------------------------------------------------------------ */
/* Palm                                                               */
/* ------------------------------------------------------------------ */

function drawPalmFrond(grid: string[][], x0: number, y0: number, angle: number, len: number, droop: number): void {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const px = Math.round(-dy)
  const py = Math.round(dx)
  for (let i = 0; i <= len; i++) {
    const t = i / len
    const x = Math.round(x0 + dx * i)
    const y = Math.round(y0 + dy * i + droop * t * t * len)
    buildingSet(grid, x, y, 'g')
    if (t < 0.7) {
      buildingSet(grid, x, y - 1, 'L')
      buildingSet(grid, x, y + 1, 'G')
    }
    if (i > 1 && i % 3 === 0) {
      buildingSet(grid, x + px, y + py, 'L')
      buildingSet(grid, x - px, y - py, 'G')
      if (t < 0.75) {
        buildingSet(grid, x + 2 * px, y + 2 * py, 'g')
        buildingSet(grid, x - 2 * px, y - 2 * py, 'G')
      }
    }
  }
  buildingSet(grid, Math.round(x0 + dx * len), Math.round(y0 + dy * len + droop * len), 'L')
}

function composePalm(variant: 'A' | 'B'): PixelFrame {
  const W = 32
  const H = 64
  const grid = emptyBuildingGrid(W, H)
  const baseX = variant === 'A' ? 17 : 15
  const crownX = variant === 'A' ? 12 : 20
  const crownY = variant === 'A' ? 20 : 24
  const lean = variant === 'A' ? -1 : 1

  // Trunk with ring bands.
  const steps = 42
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = Math.round(baseX + (crownX - baseX) * t + lean * Math.sin(t * Math.PI) * 1.6)
    const y = Math.round(62 - (62 - crownY) * t)
    const half = Math.max(1, Math.round(3.2 - t * 1.2))
    for (let dx = -half; dx <= half; dx++) {
      let ch = dx < 0 ? 'U' : dx > 0 ? 'T' : 't'
      if (dx === half) ch = 'T'
      buildingSet(grid, x + dx, y, ch)
    }
    if (i % 4 === 0) {
      for (let dx = -half; dx <= half; dx++) buildingSet(grid, x + dx, y, 'T')
    }
  }

  // Fronds.
  const angles = variant === 'A'
    ? [-2.9, -2.45, -2.0, -1.55, -1.1, -0.65, -0.2, 0.4, 2.8]
    : [-3.0, -2.55, -2.1, -1.65, -1.2, -0.75, -0.3, 0.3, 0.9, 2.7]
  const lens = variant === 'A'
    ? [11, 13, 14, 15, 14, 13, 11, 10, 9]
    : [10, 12, 13, 14, 13, 12, 11, 10, 9, 8]
  const droops = variant === 'A'
    ? [0.55, 0.4, 0.3, 0.25, 0.35, 0.5, 0.6, 0.65, 0.55]
    : [0.6, 0.45, 0.35, 0.3, 0.4, 0.55, 0.65, 0.7, 0.6, 0.55]
  for (let i = 0; i < angles.length; i++) {
    drawPalmFrond(grid, crownX, crownY, angles[i], lens[i], droops[i])
  }

  // Coconuts under the crown.
  const coconuts = variant === 'A'
    ? [[crownX - 2, crownY + 3], [crownX + 2, crownY + 4], [crownX, crownY + 6]]
    : [[crownX - 3, crownY + 3], [crownX + 1, crownY + 4], [crownX + 4, crownY + 3], [crownX, crownY + 6]]
  for (const [cx, cy] of coconuts) {
    buildingSet(grid, cx, cy, 'c')
    buildingSet(grid, cx + 1, cy, 'C')
    buildingSet(grid, cx, cy + 1, 'c')
    buildingSet(grid, cx + 1, cy + 1, 'c')
  }

  outlineSilhouette(grid)

  // Sand mound at the base, drawn after outlining so it reads as ground.
  fillEllipse(grid, baseX, 62, 10, 2, 's')
  for (let x = baseX - 10; x <= baseX + 10; x++) buildingSet(grid, x, 63, 'S')
  for (let x = baseX - 6; x <= baseX + 6; x++) buildingSet(grid, x, 61, 's')
  return grid.map((row) => row.join(''))
}

const PALM_A: PixelFrame = composePalm('A')
const PALM_B: PixelFrame = composePalm('B')

/* ------------------------------------------------------------------ */
/* Tent                                                               */
/* ------------------------------------------------------------------ */

function drawTentLantern(grid: string[][], x: number, y: number): void {
  for (let i = 0; i < 4; i++) buildingSet(grid, x, y - 4 + i, 'k')
  for (let dx = -4; dx <= 4; dx++) buildingSet(grid, x + dx, y, 'k')
  for (let dy = 1; dy <= 9; dy++) {
    const half = dy < 2 || dy > 8 ? 3 : 4
    for (let dx = -half; dx <= half; dx++) {
      let ch = dx < 0 ? 'Y' : 'y'
      if (dx === half) ch = 'd'
      buildingSet(grid, x + dx, y + dy, ch)
    }
  }
  for (let dx = -3; dx <= 3; dx++) buildingSet(grid, x + dx, y + 10, 'k')
  for (const [gx, gy] of [[x - 6, y + 4], [x + 6, y + 5], [x - 5, y + 9], [x + 5, y + 9]] as const) {
    buildingSet(grid, gx, gy, 'Y')
  }
}

function composeTent(): PixelFrame {
  const W = 64
  const H = 64
  const grid = emptyBuildingGrid(W, H)

  // A-frame: lit front face on the left, shaded side panel on the right.
  for (let y = 10; y <= 52; y++) {
    const t = (y - 10) / 42
    const half = Math.round(4 + 18 * t)
    for (let x = 32 - half; x <= 32 + half; x++) {
      let ch: string
      if (x < 32) {
        ch = 'C'
        if ((x - 32 + 64) % 9 < 2) ch = 'c'
        if (x < 32 - half + 3) ch = 'c'
      } else {
        ch = 'e'
        if ((x - 32) % 7 < 1) ch = 'd'
        if (x > 32 + half - 3) ch = 'd'
      }
      buildingSet(grid, x, y, ch)
    }
  }

  // Ridge pole with finials.
  for (let x = 26; x <= 38; x++) buildingSet(grid, x, 9, 'k')
  buildingSet(grid, 25, 8, 'k')
  buildingSet(grid, 39, 8, 'k')

  // Door on the front face.
  for (let y = 30; y <= 52; y++) {
    const t = (y - 30) / 22
    const half = Math.round(3 + 5 * t)
    for (let x = 26 - half; x <= 26 + half; x++) {
      const edge = Math.min(x - (26 - half), 26 + half - x)
      let ch = 'k'
      if (edge < 1) ch = 'K'
      if (y < 34) ch = 'K'
      buildingSet(grid, x, y, ch)
    }
  }

  // Rolled flap above the door.
  for (let x = 18; x <= 34; x++) {
    buildingSet(grid, x, 27, 'R')
    buildingSet(grid, x, 28, 'r')
    buildingSet(grid, x, 29, 'd')
  }

  // Door poles.
  for (let y = 30; y <= 52; y++) {
    buildingSet(grid, 18, y, 'w')
    buildingSet(grid, 19, y, 'd')
    buildingSet(grid, 33, y, 'w')
    buildingSet(grid, 34, y, 'd')
  }

  outlineSilhouette(grid)

  // Ground shadow.
  fillEllipse(grid, 32, 60, 27, 3, 'S')

  // Guy ropes and pegs, drawn after outlining so they stay thin.
  drawLine(grid, 30, 12, 2, 58, 'n')
  drawLine(grid, 30, 13, 2, 59, 'd')
  drawLine(grid, 34, 12, 62, 58, 'n')
  drawLine(grid, 34, 13, 62, 59, 'd')
  buildingSet(grid, 2, 58, 'k')
  buildingSet(grid, 62, 58, 'k')

  // Lantern on a short pole beside the door.
  drawLine(grid, 38, 28, 44, 28, 'k')
  drawTentLantern(grid, 44, 30)
  return grid.map((row) => row.join(''))
}

const TENT: PixelFrame = composeTent()

/* ------------------------------------------------------------------ */
/* Cactus                                                             */
/* ------------------------------------------------------------------ */

function composeCactus(variant: 'A' | 'B'): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyBuildingGrid(W, H)

  const rib = (x: number, x0: number, x1: number): string => {
    const t = (x - x0) / Math.max(1, x1 - x0)
    if (t < 0.22) return 'G'
    if (t < 0.45) return 'g'
    if (t < 0.7) return 'd'
    return 'D'
  }
  const fillRibbed = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) buildingSet(grid, x, y, rib(x, x0, x1))
    }
  }

  if (variant === 'A') {
    // Tall trunk.
    fillRibbed(11, 8, 21, 30)
    fillEllipse(grid, 16, 8, 5, 3, 'g')
    // Left arm.
    fillRibbed(4, 13, 8, 21)
    fillEllipse(grid, 6, 13, 2, 2, 'g')
    fillRibbed(8, 18, 12, 21)
    // Right arm.
    fillRibbed(24, 15, 28, 23)
    fillEllipse(grid, 26, 15, 2, 2, 'g')
    fillRibbed(20, 20, 24, 23)
    // Spines.
    for (const y of [10, 14, 18, 22, 26, 29]) {
      buildingSet(grid, 10, y, 's')
      buildingSet(grid, 22, y, 's')
    }
    for (const y of [14, 17, 20]) {
      buildingSet(grid, 4, y, 's')
      buildingSet(grid, 8, y, 's')
      buildingSet(grid, 24, y, 's')
      buildingSet(grid, 28, y, 's')
    }
  } else {
    // Barrel body.
    for (let y = 13; y <= 30; y++) {
      for (let x = 8; x <= 24; x++) {
        const dx = (x - 16) / 8
        const dy = (y - 22) / 9
        if (dx * dx + dy * dy <= 1) buildingSet(grid, x, y, rib(x, 8, 24))
      }
    }
    // Left arm.
    fillRibbed(4, 18, 8, 25)
    fillEllipse(grid, 6, 18, 2, 2, 'g')
    fillRibbed(8, 22, 12, 25)
    // Spines.
    for (const y of [16, 20, 24, 28]) {
      buildingSet(grid, 7, y, 's')
      buildingSet(grid, 25, y, 's')
    }
    for (const x of [12, 16, 20]) {
      buildingSet(grid, x, 12, 's')
      buildingSet(grid, x, 30, 's')
    }
  }

  outlineSilhouette(grid)

  // Blooms sit above the silhouette, so draw them after outlining.
  if (variant === 'A') {
    buildingSet(grid, 15, 3, 'f')
    buildingSet(grid, 17, 3, 'f')
    buildingSet(grid, 14, 4, 'F')
    buildingSet(grid, 16, 4, 'y')
    buildingSet(grid, 18, 4, 'F')
    buildingSet(grid, 15, 5, 'f')
    buildingSet(grid, 17, 5, 'f')
  } else {
    buildingSet(grid, 15, 10, 'y')
    buildingSet(grid, 17, 10, 'y')
    buildingSet(grid, 14, 11, 'Y')
    buildingSet(grid, 16, 11, 'y')
    buildingSet(grid, 18, 11, 'Y')
    buildingSet(grid, 15, 12, 'y')
    buildingSet(grid, 17, 12, 'y')
  }

  // Sand shadow at the base.
  fillEllipse(grid, 16, 30, 10, 2, 's')
  for (let x = 6; x <= 26; x++) buildingSet(grid, x, 31, 'S')
  for (let x = 10; x <= 22; x++) buildingSet(grid, x, 29, 's')
  return grid.map((row) => row.join(''))
}

const CACTUS_A: PixelFrame = composeCactus('A')
const CACTUS_B: PixelFrame = composeCactus('B')

/* ------------------------------------------------------------------ */
/* Tea house                                                          */
/* ------------------------------------------------------------------ */

function drawTeaLantern(grid: string[][], x: number, y: number): void {
  for (let i = 0; i < 5; i++) buildingSet(grid, x, y - 5 + i, 'k')
  for (let dx = -4; dx <= 4; dx++) buildingSet(grid, x + dx, y, 'k')
  for (let dy = 1; dy <= 10; dy++) {
    const half = dy < 2 || dy > 9 ? 3 : 4
    for (let dx = -half; dx <= half; dx++) {
      let ch = dx < 0 ? 'Y' : 'y'
      if (dx === half) ch = 'd'
      buildingSet(grid, x + dx, y + dy, ch)
    }
  }
  for (let dx = -3; dx <= 3; dx++) buildingSet(grid, x + dx, y + 11, 'k')
  for (const [gx, gy] of [[x - 6, y + 4], [x + 6, y + 5], [x - 5, y + 9], [x + 5, y + 9], [x - 4, y + 12], [x + 4, y + 12]] as const) {
    buildingSet(grid, gx, gy, 'Y')
  }
}

function composeTeaHouse(): PixelFrame {
  const W = 128
  const H = 128
  const grid = emptyBuildingGrid(W, H)

  // Stone foundation.
  fillRect(grid, 14, 112, 114, 120, 'S')
  for (let x = 14; x <= 114; x += 12) {
    for (let y = 112; y <= 120; y++) buildingSet(grid, x, y, 'm')
  }
  for (let x = 14; x <= 114; x++) buildingSet(grid, x, 116, 'm')

  // Steps.
  fillRect(grid, 50, 112, 78, 116, 's')
  fillRect(grid, 46, 116, 82, 121, 'S')
  fillRect(grid, 42, 121, 86, 127, 's')
  for (let x = 42; x <= 86; x += 8) {
    for (let y = 121; y <= 127; y++) buildingSet(grid, x, y, 'm')
  }

  // Plaster wall.
  fillRect(grid, 24, 56, 104, 112, 'c')
  for (let y = 56; y <= 112; y++) {
    for (let x = 24; x <= 104; x++) {
      if (x > 86) buildingSet(grid, x, y, 'e')
      if (cellNoise(x, y, 31) === 0) buildingSet(grid, x, y, 'C')
    }
  }

  // Timber frame.
  for (const x of [24, 44, 84, 104] as const) {
    fillRect(grid, x, 56, x + 2, 112, 'w')
    for (let y = 56; y <= 112; y++) buildingSet(grid, x, y, 'W')
  }
  fillRect(grid, 24, 56, 104, 59, 'w')
  for (let x = 24; x <= 104; x++) buildingSet(grid, x, 56, 'W')
  fillRect(grid, 24, 72, 104, 75, 'w')
  for (let x = 24; x <= 104; x++) buildingSet(grid, x, 72, 'W')

  // Shoji door.
  fillRect(grid, 52, 76, 76, 112, 'k')
  for (let y = 78; y <= 110; y++) {
    for (let x = 54; x <= 74; x++) {
      const lattice = (x - 54) % 6 < 1 || (y - 78) % 6 < 1
      buildingSet(grid, x, y, lattice ? 'k' : 'C')
    }
  }

  // Noren curtain.
  fillRect(grid, 50, 68, 78, 76, 'B')
  for (let x = 50; x <= 78; x += 7) {
    for (let y = 68; y <= 76; y++) buildingSet(grid, x, y, 'b')
  }
  for (let x = 60; x <= 68; x++) {
    buildingSet(grid, x, 71, 'C')
    buildingSet(grid, x, 72, 'C')
  }

  // Round glowing window.
  fillEllipse(grid, 36, 86, 7, 7, 'y')
  for (let y = 79; y <= 93; y++) {
    for (let x = 29; x <= 43; x++) {
      const dx = (x - 36) / 7
      const dy = (y - 86) / 7
      if (dx * dx + dy * dy > 0.75) buildingSet(grid, x, y, 'Y')
    }
  }
  drawLine(grid, 36, 79, 36, 93, 'k')
  drawLine(grid, 29, 86, 43, 86, 'k')

  // Curved tiled roof.
  const roofTop = (x: number): number => 20 + 10 * Math.pow(Math.abs(x - 64) / 58, 2)
  const roofBottom = (x: number): number => 54 - 16 * Math.pow(Math.max(0, Math.abs(x - 64) - 38) / 20, 2)
  for (let x = 6; x <= 122; x++) {
    const top = Math.round(roofTop(x))
    const bot = Math.round(roofBottom(x))
    for (let y = top; y <= bot; y++) {
      let ch = 'r'
      if (x < 40) ch = 'R'
      else if (x > 88) ch = 'D'
      if ((y - top) % 7 === 0) ch = 'D'
      if ((x + Math.floor((y - top) / 7) * 4) % 9 === 0) ch = 'd'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, x, top, 'R')
    buildingSet(grid, x, top + 1, 'r')
    buildingSet(grid, x, bot, 'D')
    buildingSet(grid, x, bot - 1, 'R')
  }

  // Ridge finial.
  for (let y = 14; y <= 20; y++) {
    buildingSet(grid, 64, y, 'D')
    buildingSet(grid, 63, y, 'r')
    buildingSet(grid, 65, y, 'D')
  }
  buildingSet(grid, 64, 13, 'R')

  // Under-eave shadow.
  for (let x = 10; x <= 118; x++) {
    const bot = Math.round(roofBottom(x))
    for (let y = bot + 1; y <= 58; y++) {
      if (grid[y][x] === '.') buildingSet(grid, x, y, 'k')
    }
  }

  // Upturned eave tips.
  for (const [x0, dir] of [[6, -1], [122, 1]] as const) {
    for (let i = 0; i < 4; i++) {
      buildingSet(grid, x0 + dir * i, 38 - i, 'D')
      buildingSet(grid, x0 + dir * i, 39 - i, 'r')
    }
  }

  // Hanging lantern.
  drawTeaLantern(grid, 96, 58)

  // Blossom branch across the left wall.
  drawLine(grid, 16, 48, 28, 56, 'd')
  drawLine(grid, 28, 56, 38, 62, 'd')
  drawLine(grid, 28, 56, 34, 52, 'd')
  for (const [bx, by] of [[20, 52], [27, 55], [33, 60], [37, 63], [31, 50]] as const) {
    buildingSet(grid, bx, by, 'P')
    buildingSet(grid, bx + 1, by, 'P')
    buildingSet(grid, bx + 2, by, 'p')
    buildingSet(grid, bx, by + 1, 'P')
    buildingSet(grid, bx + 1, by + 1, 'C')
    buildingSet(grid, bx + 2, by + 1, 'p')
    buildingSet(grid, bx, by + 2, 'p')
    buildingSet(grid, bx + 1, by + 2, 'p')
    buildingSet(grid, bx + 2, by + 2, 'q')
  }
  for (const [lx, ly] of [[24, 54], [35, 58]] as const) {
    buildingSet(grid, lx, ly, 'G')
    buildingSet(grid, lx + 1, ly, 'g')
  }

  outlineSilhouette(grid)

  // Stone base contact.
  for (let y = 124; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y >= 126 ? 'm' : 's')
    }
  }
  return grid.map((row) => row.join(''))
}

const TEA_HOUSE: PixelFrame = composeTeaHouse()

/* ------------------------------------------------------------------ */
/* Cherry tree                                                        */
/* ------------------------------------------------------------------ */

function composeCherryTree(variant: 'A' | 'B'): PixelFrame {
  const W = 64
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  // Trunk.
  for (let y = 60; y <= 92; y++) {
    const t = (y - 60) / 32
    const x = Math.round(31 + (variant === 'A' ? -2 : 2) * t)
    const half = Math.max(1, Math.round(3 - t * 1.5))
    for (let dx = -half; dx <= half; dx++) {
      let ch = dx < 0 ? 'U' : dx > 0 ? 'T' : 't'
      if (dx === half) ch = 'T'
      buildingSet(grid, x + dx, y, ch)
    }
  }

  // Branches.
  const branches = variant === 'A'
    ? [[30, 62, 20, 44], [30, 62, 40, 42], [30, 58, 32, 36]]
    : [[34, 58, 24, 40], [34, 58, 44, 38], [34, 54, 34, 32]]

  // Blossom canopy: fill the cluster union, then shade the whole crown.
  const clusters = variant === 'A'
    ? [[16, 36, 12, 10], [30, 28, 14, 12], [46, 36, 12, 10], [12, 48, 10, 8], [30, 44, 15, 10], [50, 48, 10, 8], [22, 56, 9, 7], [40, 58, 9, 7]]
    : [[24, 26, 10, 10], [36, 18, 11, 11], [44, 28, 9, 9], [18, 38, 9, 8], [32, 34, 12, 10], [46, 42, 8, 8], [26, 48, 8, 7], [38, 50, 8, 7]]
  for (const [cx, cy, rx, ry] of clusters) {
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        const d = dx * dx + dy * dy
        if (d > 1) continue
        if (d > 0.78 && cellNoise(x, y, 11) === 0) continue
        buildingSet(grid, x, y, 'p')
      }
    }
  }

  // Global light-to-shade gradient across the whole crown.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== 'p') continue
      const s = x + y + cellNoise(x, y, 9) * 3
      let ch = 'p'
      if (s < 52) ch = 'C'
      else if (s < 66) ch = 'P'
      else if (s < 96) ch = 'p'
      else if (s < 112) ch = 'q'
      else ch = 'Q'
      buildingSet(grid, x, y, ch)
    }
  }

  // Dark gaps and cream highlights break up the mass.
  for (const [gx, gy] of variant === 'A'
    ? [[14, 44], [22, 50], [38, 52], [48, 46], [28, 58], [44, 60]]
    : [[20, 40], [30, 46], [40, 44], [46, 36], [28, 52], [38, 54]] as const) {
    buildingSet(grid, gx, gy, 'Q')
    buildingSet(grid, gx + 1, gy, 'Q')
    buildingSet(grid, gx, gy + 1, 'q')
  }
  for (const [hx, hy] of variant === 'A'
    ? [[18, 30], [28, 22], [40, 28], [12, 42]]
    : [[26, 20], [36, 12], [44, 24], [20, 34]] as const) {
    buildingSet(grid, hx, hy, 'C')
    buildingSet(grid, hx + 1, hy, 'C')
    buildingSet(grid, hx, hy + 1, 'P')
  }

  // Branches show through the blossom.
  for (const [x0, y0, x1, y1] of branches) {
    drawLine(grid, x0, y0, x1, y1, 'T')
    drawLine(grid, x0 + 1, y0, x1 + 1, y1, 't')
  }

  // Leaf clusters tucked into the canopy.
  const leaves = variant === 'A'
    ? [[16, 50], [24, 58], [44, 56], [52, 48], [36, 60]]
    : [[18, 46], [28, 54], [42, 50], [48, 42], [34, 56]]
  for (const [lx, ly] of leaves) {
    buildingSet(grid, lx, ly, 'G')
    buildingSet(grid, lx + 1, ly, 'g')
    buildingSet(grid, lx, ly + 1, 'g')
    buildingSet(grid, lx + 1, ly + 1, 'G')
  }

  outlineSilhouette(grid)

  // Drifting petals, drawn after outlining so they keep their color.
  const petals = variant === 'A'
    ? [[46, 62], [50, 68], [54, 74], [48, 80], [56, 86], [52, 90]]
    : [[18, 62], [14, 68], [10, 74], [16, 80], [8, 86], [12, 90]]
  for (const [px, py] of petals) {
    buildingSet(grid, px, py, 'P')
    buildingSet(grid, px + 1, py, 'p')
  }

  // Ground shadow.
  fillEllipse(grid, 32, 93, 14, 2, 'T')
  for (let x = 18; x <= 46; x++) buildingSet(grid, x, 95, 'T')
  return grid.map((row) => row.join(''))
}

const CHERRY_A: PixelFrame = composeCherryTree('A')
const CHERRY_B: PixelFrame = composeCherryTree('B')

/* ------------------------------------------------------------------ */
/* Broken temple                                                      */
/* ------------------------------------------------------------------ */

function drawTempleColumn(
  grid: string[][],
  cx: number,
  topY: number,
  bottomY: number,
  width: number,
  broken: boolean
): void {
  const half = Math.floor(width / 2)

  // Base.
  fillRect(grid, cx - half - 2, bottomY - 8, cx + half + 2, bottomY, 'm')
  for (let x = cx - half - 2; x <= cx + half + 2; x++) buildingSet(grid, x, bottomY - 8, 'M')
  for (let x = cx - half - 2; x <= cx + half + 2; x++) buildingSet(grid, x, bottomY, 'N')

  // Fluted shaft.
  const shaftTop = broken ? topY - 6 : topY
  for (let y = shaftTop; y <= bottomY - 8; y++) {
    for (let x = cx - half; x <= cx + half; x++) {
      const t = (x - (cx - half)) / Math.max(1, width - 1)
      let ch = 'm'
      if (t < 0.2) ch = 'M'
      else if (t > 0.8) ch = 'N'
      else if (t > 0.55) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, cx - half + 2, y, 'n')
    buildingSet(grid, cx + half - 2, y, 'n')
  }

  if (broken) {
    // Jagged crown with a dark core.
    for (let x = cx - half; x <= cx + half; x++) {
      const cut = topY + (cellNoise(x, topY, 5) - 2)
      for (let y = shaftTop; y < cut; y++) buildingSet(grid, x, y, '.')
      buildingSet(grid, x, cut, 'N')
      buildingSet(grid, x, cut + 1, 'n')
    }
  } else {
    // Capital.
    fillRect(grid, cx - half - 3, topY - 8, cx + half + 3, topY, 'M')
    for (let x = cx - half - 3; x <= cx + half + 3; x++) {
      buildingSet(grid, x, topY - 8, 'M')
      buildingSet(grid, x, topY - 1, 'N')
    }
    for (let y = topY - 8; y <= topY; y++) {
      buildingSet(grid, cx - half - 3, y, 'N')
      buildingSet(grid, cx + half + 3, y, 'N')
    }
  }
}

function composeBrokenTemple(): PixelFrame {
  const W = 192
  const H = 192
  const grid = emptyBuildingGrid(W, H)

  // Back wall, broken off before the right-hand ruins.
  fillRect(grid, 36, 64, 120, 156, 'N')
  for (let y = 64; y <= 156; y += 12) {
    for (let x = 36; x <= 120; x++) buildingSet(grid, x, y, 'n')
  }
  for (let x = 36; x <= 120; x += 20) {
    for (let y = 64; y <= 156; y++) buildingSet(grid, x, y, 'n')
  }
  // Jagged broken edge on the right.
  for (let y = 64; y <= 156; y++) {
    const edge = 120 - (cellNoise(0, y, 5) - 2)
    for (let x = edge; x <= 124; x++) buildingSet(grid, x, y, '.')
  }

  // Doorway between the second and third columns.
  fillRect(grid, 92, 96, 112, 156, 'K')
  for (let y = 96; y <= 156; y++) {
    for (let x = 92; x <= 112; x++) {
      const edge = Math.min(x - 92, 112 - x)
      if (edge < 2) buildingSet(grid, x, y, 'k')
    }
  }

  // Altar and gold idol.
  fillRect(grid, 96, 140, 112, 148, 'm')
  for (let x = 96; x <= 112; x++) buildingSet(grid, x, 140, 'M')
  for (const [ix, iy] of [[104, 128], [103, 129], [105, 129], [104, 130], [104, 131], [103, 132], [105, 132], [104, 133]] as const) {
    buildingSet(grid, ix, iy, 'y')
  }

  // Stepped platform.
  fillRect(grid, 32, 148, 160, 156, 'M')
  fillRect(grid, 24, 156, 168, 168, 'm')
  fillRect(grid, 16, 168, 176, 191, 'n')
  for (let x = 16; x <= 176; x += 16) {
    for (let y = 168; y <= 191; y++) buildingSet(grid, x, y, 'N')
  }
  for (let y = 172; y <= 188; y += 8) {
    for (let x = 16; x <= 176; x++) buildingSet(grid, x, y, 'N')
  }
  for (let x = 24; x <= 168; x += 18) {
    for (let y = 156; y <= 168; y++) buildingSet(grid, x, y, 'N')
  }
  for (let x = 32; x <= 160; x++) buildingSet(grid, x, 148, 'M')
  for (let x = 24; x <= 168; x++) buildingSet(grid, x, 156, 'M')
  for (let x = 16; x <= 176; x++) buildingSet(grid, x, 168, 'M')

  // Columns: two standing, two broken.
  drawTempleColumn(grid, 48, 64, 148, 14, false)
  drawTempleColumn(grid, 84, 64, 148, 14, false)
  drawTempleColumn(grid, 120, 104, 148, 14, true)
  drawTempleColumn(grid, 156, 124, 148, 14, true)

  // Architrave.
  fillRect(grid, 24, 48, 112, 64, 'm')
  for (let x = 24; x <= 112; x++) {
    buildingSet(grid, x, 48, 'M')
    buildingSet(grid, x, 64, 'N')
  }
  for (let x = 32; x <= 112; x += 16) {
    for (let y = 48; y <= 64; y++) buildingSet(grid, x, y, 'N')
  }

  // Frieze with triglyphs.
  fillRect(grid, 24, 40, 112, 48, 'M')
  for (let x = 28; x <= 108; x += 12) {
    for (let y = 40; y <= 48; y++) {
      buildingSet(grid, x, y, 'n')
      buildingSet(grid, x + 1, y, 'n')
    }
  }

  // Broken right end of the entablature.
  for (let y = 40; y <= 64; y++) {
    const cut = 112 - Math.round(Math.abs(Math.sin(y * 0.7)) * 6)
    for (let x = cut; x <= 118; x++) buildingSet(grid, x, y, '.')
  }

  // Pediment.
  for (let y = 16; y <= 40; y++) {
    const half = Math.round((y - 16) * (44 / 24))
    for (let x = 68 - half; x <= 68 + half; x++) {
      let ch = 'm'
      if (x < 68 - half + 4) ch = 'M'
      if (x > 68 + half - 4) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
  }

  // Tympanum recess.
  for (let y = 26; y <= 38; y++) {
    const half = Math.round((y - 16) * (44 / 24)) - 6
    for (let x = 68 - half; x <= 68 + half; x++) buildingSet(grid, x, y, 'N')
  }

  // Broken right slope.
  for (let y = 16; y <= 40; y++) {
    const breakX = 88 + Math.round(Math.sin(y * 0.5) * 3)
    for (let x = breakX; x <= 120; x++) buildingSet(grid, x, y, '.')
  }

  // Medallion in the tympanum.
  fillEllipse(grid, 68, 32, 4, 4, 'n')
  buildingSet(grid, 68, 32, 'y')

  // Rubble.
  const rubble: ReadonlyArray<readonly [number, number, number, number]> = [
    [124, 140, 140, 152],
    [144, 136, 158, 148],
    [132, 152, 150, 164],
    [152, 150, 168, 162],
    [120, 158, 134, 168],
    [160, 160, 174, 172]
  ]
  for (const [x0, y0, x1, y1] of rubble) {
    fillRect(grid, x0, y0, x1, y1, 'm')
    for (let x = x0; x <= x1; x++) buildingSet(grid, x, y0, 'M')
    for (let y = y0; y <= y1; y++) buildingSet(grid, x1, y, 'N')
  }

  // Fallen column drum.
  fillEllipse(grid, 140, 158, 10, 5, 'm')
  for (let x = 130; x <= 150; x++) buildingSet(grid, x, 154, 'M')
  for (let x = 132; x <= 148; x += 3) {
    for (let y = 155; y <= 161; y++) buildingSet(grid, x, y, 'n')
  }

  // Chips.
  for (const [cx, cy] of [[118, 166], [170, 168], [112, 174], [174, 176], [126, 180]] as const) {
    buildingSet(grid, cx, cy, 'm')
    buildingSet(grid, cx + 1, cy, 'M')
    buildingSet(grid, cx, cy + 1, 'n')
  }

  // Moss.
  const moss: ReadonlyArray<readonly [number, number, number, number]> = [
    [20, 166, 10, 3],
    [40, 166, 8, 2],
    [70, 166, 12, 3],
    [100, 166, 9, 2],
    [130, 166, 10, 3],
    [160, 166, 8, 2],
    [44, 146, 6, 2],
    [80, 146, 7, 2],
    [116, 144, 6, 2],
    [152, 142, 5, 2],
    [86, 30, 5, 2],
    [96, 50, 4, 2]
  ]
  for (const [mx, my, rx, ry] of moss) {
    fillEllipse(grid, mx, my, rx, ry, 'g')
    for (let i = 0; i < rx; i++) buildingSet(grid, mx - i, my - 1, 'G')
    for (let i = 0; i < rx; i += 2) buildingSet(grid, mx + i, my + 1, 'd')
  }

  outlineSilhouette(grid)

  // Exposed rafters and hanging vines, drawn after outlining so they stay thin.
  for (let i = 0; i < 5; i++) {
    const x0 = 86 + i * 2
    const y0 = 30 + i * 2
    drawLine(grid, x0, y0, x0 + 10, y0 + 10, 'T')
    drawLine(grid, x0, y0 + 1, x0 + 10, y0 + 11, 'N')
  }
  for (const [vx, vy, len] of [[90, 34, 18], [96, 38, 14], [102, 42, 10]] as const) {
    for (let i = 0; i < len; i++) {
      const x = vx + Math.round(Math.sin(i * 0.5) * 2)
      buildingSet(grid, x, vy + i, i % 3 === 0 ? 'G' : 'g')
    }
  }

  // Contact shadow at the base.
  for (let y = 186; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y >= 189 ? 'N' : 'n')
    }
  }
  return grid.map((row) => row.join(''))
}

const BROKEN_TEMPLE: PixelFrame = composeBrokenTemple()

/* ------------------------------------------------------------------ */
/* Pillar                                                             */
/* ------------------------------------------------------------------ */

function composePillar(variant: 'A' | 'B'): PixelFrame {
  const W = 32
  const H = 64
  const grid = emptyBuildingGrid(W, H)

  // Base.
  fillRect(grid, 5, 56, 27, 62, 'm')
  for (let x = 5; x <= 27; x++) buildingSet(grid, x, 56, 'M')
  for (let x = 5; x <= 27; x++) buildingSet(grid, x, 62, 'N')
  for (let y = 56; y <= 62; y++) {
    buildingSet(grid, 5, y, 'N')
    buildingSet(grid, 27, y, 'N')
  }

  // Fluted shaft.
  const shaftTop = variant === 'A' ? 12 : 24
  for (let y = shaftTop; y <= 56; y++) {
    for (let x = 10; x <= 22; x++) {
      const t = (x - 10) / 12
      let ch = 'm'
      if (t < 0.2) ch = 'M'
      else if (t > 0.8) ch = 'N'
      else if (t > 0.55) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, 12, y, 'n')
    buildingSet(grid, 20, y, 'n')
  }

  if (variant === 'A') {
    // Capital.
    fillRect(grid, 6, 6, 26, 9, 'M')
    fillRect(grid, 8, 9, 24, 12, 'm')
    for (let x = 6; x <= 26; x++) buildingSet(grid, x, 6, 'M')
    for (let x = 6; x <= 26; x++) buildingSet(grid, x, 9, 'N')
    for (let y = 6; y <= 12; y++) {
      buildingSet(grid, 6, y, 'N')
      buildingSet(grid, 26, y, 'N')
    }
    // Chip out of the shaft.
    for (let y = 28; y <= 31; y++) buildingSet(grid, 22, y, '.')
    buildingSet(grid, 21, 30, 'N')
    buildingSet(grid, 21, 31, 'K')
    buildingSet(grid, 20, 29, 'k')
    // Hairline crack.
    for (let i = 0; i < 9; i++) buildingSet(grid, 14 + (i % 2), 30 + i, 'N')
    // Gold fleck on the capital.
    buildingSet(grid, 16, 7, 'y')
  } else {
    // Jagged broken crown.
    for (let x = 10; x <= 22; x++) {
      const cut = 28 + (cellNoise(x, 3, 5) - 2)
      for (let y = shaftTop; y < cut; y++) buildingSet(grid, x, y, '.')
      buildingSet(grid, x, cut, 'N')
      buildingSet(grid, x, cut + 1, 'n')
      if (x % 3 === 0) buildingSet(grid, x, cut + 2, 'K')
      if (x % 4 === 0) buildingSet(grid, x, cut + 3, 'k')
    }
    // Gold fleck in the broken core.
    buildingSet(grid, 16, 31, 'y')
    // Fallen drum.
    fillEllipse(grid, 26, 52, 5, 4, 'm')
    for (let x = 21; x <= 31; x++) buildingSet(grid, x, 48, 'M')
    for (let x = 23; x <= 29; x += 2) {
      for (let y = 49; y <= 55; y++) buildingSet(grid, x, y, 'n')
    }
  }

  // Moss.
  for (const [mx, my, rx, ry] of [[8, 54, 5, 2], [24, 54, 4, 2], [14, 58, 3, 1]] as const) {
    fillEllipse(grid, mx, my, rx, ry, 'g')
    for (let i = 0; i < rx; i++) buildingSet(grid, mx - i, my - 1, 'G')
    buildingSet(grid, mx + 1, my + 1, 'd')
  }

  if (variant === 'B') {
    // Vine down the shaft.
    for (let i = 0; i < 14; i++) {
      const x = 18 + Math.round(Math.sin(i * 0.6) * 2)
      buildingSet(grid, x, 34 + i, i % 3 === 0 ? 'G' : 'g')
    }
  }

  outlineSilhouette(grid)

  // Base contact.
  for (let x = 5; x <= 27; x++) buildingSet(grid, x, 63, 'N')
  return grid.map((row) => row.join(''))
}

const PILLAR_A: PixelFrame = composePillar('A')
const PILLAR_B: PixelFrame = composePillar('B')

/* ------------------------------------------------------------------ */
/* Waterfall                                                          */
/* ------------------------------------------------------------------ */

function composeWaterfall(frame: number): PixelFrame {
  const W = 64
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  const leftInner = (y: number): number => 16 + Math.round(Math.sin(y * 0.13) * 2 + (cellNoise(0, y, 3) - 1))
  const rightInner = (y: number): number => 48 + Math.round(Math.sin(y * 0.11 + 1) * 2 + (cellNoise(1, y, 3) - 1))

  // Rock cliffs.
  for (let y = 0; y < H; y++) {
    const li = leftInner(y)
    for (let x = 0; x <= li; x++) {
      let ch = 'R'
      if (x < 4) ch = 'r'
      else if (x > li - 3) ch = 'r'
      if (cellNoise(x, y, 17) === 0) ch = 'r'
      buildingSet(grid, x, y, ch)
    }
    const ri = rightInner(y)
    for (let x = ri; x < W; x++) {
      let ch = 'R'
      if (x > 59) ch = 'r'
      else if (x < ri + 3) ch = 'r'
      if (cellNoise(x, y, 19) === 0) ch = 'r'
      buildingSet(grid, x, y, ch)
    }
  }

  // Moss on the cliff shoulders.
  for (const [mx, my] of [[6, 10], [58, 14], [4, 30], [60, 36], [8, 52], [56, 58]] as const) {
    buildingSet(grid, mx, my, 'G')
    buildingSet(grid, mx + 1, my, 'g')
    buildingSet(grid, mx, my + 1, 'g')
  }

  // Falling water.
  for (let y = 0; y <= 80; y++) {
    const l = leftInner(y) + 1
    const r = rightInner(y) - 1
    for (let x = l; x <= r; x++) {
      const t = (x - l) / Math.max(1, r - l)
      let ch = 'I'
      if (t < 0.2) ch = 'i'
      else if (t < 0.35) ch = 's'
      else if (t > 0.8) ch = 't'
      else if (t > 0.65) ch = 'T'
      if (cellNoise(x, Math.floor((y + frame * 3) / 5), 7) === 0) ch = 'W'
      if (cellNoise(x + 3, Math.floor((y + frame * 3) / 7), 11) === 0) ch = 's'
      if (cellNoise(x + 9, Math.floor((y + frame * 3) / 4), 13) === 0) ch = 'T'
      buildingSet(grid, x, y, ch)
    }
  }
  for (const [sx, sy] of [[24, 20], [40, 34], [30, 50], [44, 62]] as const) {
    buildingSet(grid, sx, sy, 'w')
  }

  // Top lip.
  for (let x = 10; x <= 54; x++) {
    for (let y = 2; y <= 8; y++) {
      const ch = y < 4 ? 'W' : y < 6 ? 's' : 'i'
      buildingSet(grid, x, y, ch)
    }
  }

  // Foam at the base of the fall.
  for (let y = 72; y <= 82; y++) {
    for (let x = 12; x <= 52; x++) {
      if (cellNoise(x, y + frame * 2, 5) === 0) buildingSet(grid, x, y, 'W')
      else if (cellNoise(x, y + frame * 2, 7) === 0) buildingSet(grid, x, y, 's')
    }
  }

  // Pool.
  fillEllipse(grid, 32, 86, 26, 10, 'T')
  for (let y = 76; y < H; y++) {
    for (let x = 6; x < 58; x++) {
      if (grid[y][x] !== 'T') continue
      const dx = (x - 32) / 26
      const dy = (y - 86) / 10
      const d = dx * dx + dy * dy
      if (d > 0.7) buildingSet(grid, x, y, 't')
      else if (dx + dy > 1.1) buildingSet(grid, x, y, 'K')
      else if (dx + dy > 0.5) buildingSet(grid, x, y, 'k')
    }
  }
  for (const [x0, y0, x1, y1] of [[16, 82, 28, 84], [36, 80, 48, 82], [22, 90, 42, 92]] as const) {
    drawLine(grid, x0, y0, x1, y1, 'i')
  }

  // Mist.
  for (const [mx, my] of [[14, 74], [50, 76], [20, 70], [44, 72]] as const) {
    buildingSet(grid, mx, my, 's')
    buildingSet(grid, mx + 1, my, 'i')
  }

  outlineSilhouette(grid)

  // Pool contact shadow.
  for (let y = 92; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] !== '.') buildingSet(grid, x, y, y >= 94 ? 'k' : 'T')
    }
  }
  return grid.map((row) => row.join(''))
}

const WATERFALL_A: PixelFrame = composeWaterfall(0)
const WATERFALL_B: PixelFrame = composeWaterfall(1)

/* ------------------------------------------------------------------ */
/* Rope bridge                                                        */
/* ------------------------------------------------------------------ */

function composeRopeBridge(): PixelFrame {
  const W = 64
  const H = 32
  const grid = emptyBuildingGrid(W, H)
  const sag = (x: number): number => Math.round(2 * Math.sin((Math.PI * x) / 63))

  // Top rope rail.
  for (let x = 0; x < W; x++) {
    const y = 6 + sag(x)
    buildingSet(grid, x, y, 'W')
    buildingSet(grid, x, y + 1, x % 4 < 2 ? 'W' : 'w')
    buildingSet(grid, x, y + 2, 'd')
  }

  // Bottom rope rail.
  for (let x = 0; x < W; x++) {
    const y = 24 + sag(x)
    buildingSet(grid, x, y, x % 4 < 2 ? 'W' : 'w')
    buildingSet(grid, x, y + 1, 'd')
    buildingSet(grid, x, y + 2, 'T')
  }

  // Deck planks, laid horizontally along the span.
  for (let px = 2; px <= 56; px += 9) {
    for (let x = px; x <= px + 7; x++) {
      const y0 = 14 + sag(x)
      for (let y = y0; y <= y0 + 5; y++) {
        let ch = 't'
        if (y === y0) ch = 'U'
        if (y === y0 + 5) ch = 'T'
        if (x === px) ch = 'U'
        if (x === px + 7) ch = 'T'
        buildingSet(grid, x, y, ch)
      }
      buildingSet(grid, x, y0 + 2, 'k')
    }
  }

  // Rope ties at the plank gaps.
  for (let px = 2; px <= 56; px += 9) {
    for (let y = 8; y <= 24; y++) {
      buildingSet(grid, px - 1, y + sag(px - 1), 'w')
      buildingSet(grid, px + 8, y + sag(px + 8), 'd')
    }
  }

  // Hanging rope ends keep the bottom row on the base line.
  for (const x of [1, 31, 61] as const) {
    for (let y = 27; y <= 31; y++) buildingSet(grid, x, y, y === 31 ? 'd' : 'w')
    buildingSet(grid, x + 1, 30, 'd')
  }
  return grid.map((row) => row.join(''))
}

const ROPE_BRIDGE: PixelFrame = composeRopeBridge()

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const wildsSprites: Record<string, PixelSprite> = {
  glacier: { palette: GLACIER_PALETTE, frames: [GLACIER], frameMs: 1000 },
  iceCave: { palette: ICE_CAVE_PALETTE, frames: [ICE_CAVE], frameMs: 1000 },
  frozenFalls: { palette: FROZEN_FALLS_PALETTE, frames: [FROZEN_FALLS_A, FROZEN_FALLS_B], frameMs: 700 },
  palmA: { palette: PALM_PALETTE, frames: [PALM_A], frameMs: 1000 },
  palmB: { palette: PALM_PALETTE, frames: [PALM_B], frameMs: 1000 },
  tent: { palette: TENT_PALETTE, frames: [TENT], frameMs: 1000 },
  cactusA: { palette: CACTUS_PALETTE, frames: [CACTUS_A], frameMs: 1000 },
  cactusB: { palette: CACTUS_PALETTE, frames: [CACTUS_B], frameMs: 1000 },
  teaHouse: { palette: TEA_HOUSE_PALETTE, frames: [TEA_HOUSE], frameMs: 1000 },
  cherryTreeA: { palette: CHERRY_PALETTE, frames: [CHERRY_A], frameMs: 1000 },
  cherryTreeB: { palette: CHERRY_PALETTE, frames: [CHERRY_B], frameMs: 1000 },
  brokenTemple: { palette: TEMPLE_PALETTE, frames: [BROKEN_TEMPLE], frameMs: 1000 },
  pillarA: { palette: PILLAR_PALETTE, frames: [PILLAR_A], frameMs: 1000 },
  pillarB: { palette: PILLAR_PALETTE, frames: [PILLAR_B], frameMs: 1000 },
  waterfall: { palette: WATERFALL_PALETTE, frames: [WATERFALL_A, WATERFALL_B], frameMs: 420 },
  ropeBridge: { palette: BRIDGE_PALETTE, frames: [ROPE_BRIDGE], frameMs: 1000 }
}
