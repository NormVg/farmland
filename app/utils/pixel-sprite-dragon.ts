/**
 * The dragon's reach: the den, the tower it watches, and the spoils between.
 *
 * Grids and palettes:
 * - `dragonDenBig` 192x128 (6x4 footprint), one frame, 17-color red-rock,
 *   soot, ember, and bone palette. A massive den cut into a red-rock cliff:
 *   a jagged crest, a broad black arch, a horned trophy skull over the
 *   lintel, scattered bones and a ribcage at the lip, and a warm fire glow
 *   deep inside that spills onto the threshold.
 * - `princessTower` 96x192 (3x6 footprint), two frames, 15-color pale stone,
 *   gold, ivy, and window-light palette. A tall lonely tower: a slender
 *   stone shaft, a warm lit crown window, a golden cone with a finial, ivy
 *   on both flanks, a mossy plinth, and a cream pennant that flutters
 *   between the two frames. The window opening is exactly 32x64 at
 *   (32, 48), so the princess sprite drops in at its top-center anchor
 *   (48, 48).
 * - `princess` 32x64 (1x2 footprint), two wave frames, 14-color skin, auburn,
 *   rose, and gold palette. A small princess for the window: a gold crown,
 *   auburn hair, a rose dress, and one raised hand that tilts between the
 *   frames.
 * - `hoard` 64x32 (2x1 footprint), one frame, 15-color gold and gem palette.
 *   A mound of coins with a ruby, an emerald, a sapphire, and a few glints.
 * - `scorchMark` 32x32 (1x1 footprint), one frame, 7-color soot and ember
 *   palette. A ragged black burn on the ground with radiating cracks and a
 *   few live embers.
 * - `bonePile` 32x32 (1x1 footprint), one frame, 6-color bone palette. A
 *   small heap of long bones, ribs, and a skull.
 *
 * Conventions:
 * - Native 32px per footprint tile; every frame row is exactly the frame
 *   width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - Hard pixels, no anti-aliasing. Light falls from the top left, so lit
 *   edges face up and left and shade piles into the bottom right.
 * - The shared near-black outline is #2a2431.
 * - The art's bottom row is the base line: every sprite reaches its last
 *   row so the renderer can anchor it on a tile edge.
 * - `frameMs` is how long one frame is held. Static pieces hold 1000ms; the
 *   tower pennant flutters at 520ms and the princess waves at 380ms.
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
  D: '#3a1c18', // rock deep
  d: '#57281f', // rock dark
  s: '#7a3a28', // rock mid
  S: '#9c4e32', // rock light
  A: '#c06a42', // rock highlight
  c: '#1f1a20', // soot core
  C: '#2e262c', // soot edge
  g: '#5a2a10', // glow deep
  G: '#a8481a', // glow orange
  Y: '#f08a2e', // glow bright
  y: '#ffd27a', // glow core
  b: '#c9bda8', // bone
  B: '#e6dcc6' // bone light
}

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
  v: '#d98a3a' // window deep
}

const PRINCESS_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  h: '#6e3a22', // hair deep
  H: '#8f4c2a', // hair mid
  a: '#b8683a', // hair light
  k: '#f2c9a0', // skin
  K: '#ffe0bd', // skin light
  e: '#3a2430', // eye
  r: '#a83a52', // rose deep
  R: '#c94e68', // rose
  p: '#e87a92', // rose light
  y: '#d9b45a', // gold
  Y: '#f2d98e', // gold light
  z: '#a67c34', // gold shade
  w: '#fff2c8' // sparkle
}

const HOARD_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  y: '#d9b45a', // gold
  Y: '#f2d98e', // gold light
  z: '#a67c34', // gold shade
  Z: '#6e4a1c', // gold deep
  r: '#c02a3a', // ruby
  R: '#f06a7a', // ruby light
  q: '#6a1420', // ruby deep
  g: '#2a8a5a', // emerald
  G: '#6ad9a0', // emerald light
  Q: '#145a3a', // emerald deep
  b: '#2a5ac0', // sapphire
  B: '#6a9af0', // sapphire light
  c: '#143a7a', // sapphire deep
  w: '#fff2c8' // sparkle
}

const SCORCH_PALETTE: PixelPalette = {
  o: '#2a2431', // deepest crack
  K: '#0b080e', // burn core
  k: '#15101a', // burn dark
  n: '#221a28', // burn mid
  c: '#2e262c', // ash edge
  e: '#7a2a12', // ember
  E: '#c25a1e' // ember light
}

const BONE_PILE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  b: '#c9bda8', // bone
  B: '#e6dcc6', // bone light
  d: '#8a7f6c', // bone shade
  D: '#5a5145', // bone deep, contact shadow
  K: '#15101a' // socket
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

function drawLine(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    buildingSet(grid, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), ch)
  }
}

function isSolid(grid: string[][], x: number, y: number): boolean {
  const row = grid[y]
  if (row === undefined) return false
  const ch = row[x]
  return ch !== undefined && ch !== '.'
}

/* ------------------------------------------------------------------ */
/* Dragon den                                                          */
/* ------------------------------------------------------------------ */

/** Five-step red-rock ramp, lit on the left and shaded on the right. */
const DEN_ROCK_RAMP = ['A', 'S', 's', 'd', 'D'] as const

/** One rock pixel: deep irregular courses, a lit top edge, shaded joints. */
function denRockAt(x: number, y: number, edgeLit: boolean): string {
  const course = Math.floor(y / 10)
  const row = y % 10
  const joint = (x + (course % 2) * 9 + cellNoise(course, 1, 7)) % 17
  let idx = x < 40 ? 1 : x < 96 ? 2 : x < 150 ? 3 : 4
  if (row === 0) idx = Math.max(0, idx - 1)
  if (joint === 0) idx = Math.min(4, idx + 1)
  if (row === 9) idx = Math.min(4, idx + 1)
  const n = cellNoise(x, y, 13)
  if (n === 0) idx = Math.max(0, idx - 1)
  else if (n === 1) idx = Math.min(4, idx + 1)
  if (edgeLit) idx = Math.max(0, idx - 1)
  return DEN_ROCK_RAMP[idx] ?? 's'
}

/** Sharp rock spikes along the crest, joined by steep shoulders. */
const DEN_PEAKS: ReadonlyArray<readonly [number, number]> = [
  [40, 12],
  [52, 4],
  [64, 16],
  [76, 6],
  [88, 18],
  [100, 2],
  [112, 14],
  [124, 6],
  [136, 20],
  [148, 10],
  [160, 22]
]

function denCrest(x: number): number {
  let top = 26
  if (x < 34) top = Math.round(127 - (x / 34) * 101)
  else if (x > 158) top = Math.round(127 - ((191 - x) / 33) * 101)
  for (const [px, py] of DEN_PEAKS) {
    const v = py + Math.round(Math.abs(x - px) * 1.15)
    if (v < top) top = v
  }
  return top + (cellNoise(x, 5, 7) === 0 ? 2 : 0)
}

/** A large rock mass: irregular rim, lit upper-left, shaded lower-right. */
function drawDenMass(grid: string[][], bx: number, by: number, brx: number, bry: number, seed: number): void {
  for (let y = by - bry; y <= by + bry; y++) {
    for (let x = bx - brx; x <= bx + brx; x++) {
      const dx = (x - bx) / brx
      const dy = (y - by) / bry
      const wobble = 1 + (cellNoise(x, y, seed) - 2) * 0.06
      if (dx * dx + dy * dy > wobble) continue
      // Solid rock, not coursed masonry: the mass reads as one boulder.
      let ch = x < 96 ? 's' : 'd'
      if (dx < -0.5 && dy < 0.15) ch = 'S'
      if (dx < -0.72 && dy < -0.2) ch = 'A'
      if (dx > 0.4 || dy > 0.5) ch = 'D'
      if (dx > 0.65 && dy > 0.25) ch = 'd'
      // A lit cap across the top sells the boulder as a rounded 2.5D mass.
      if (dy < -0.55) ch = 'S'
      if (dy < -0.78) ch = 'A'
      const n = cellNoise(x, y, seed)
      if (n === 0) ch = 'd'
      else if (n === 1) ch = 'S'
      buildingSet(grid, x, y, ch)
    }
  }
}

/** The arched mouth: narrow at the lintel, wide at the threshold. */
function denMouthSpan(y: number): readonly [number, number] | null {
  if (y < 54) return null
  const t = (y - 54) / 73
  const half = 10 + 26 * Math.pow(t, 0.55)
  return [Math.round(96 - half), Math.round(96 + half)]
}

/** A boulder bump with a lit upper-left and a shaded lower-right. */
function drawDenBoulder(grid: string[][], bx: number, by: number, brx: number, bry: number): void {
  for (let y = by - bry; y <= by + bry; y++) {
    for (let x = bx - brx; x <= bx + brx; x++) {
      const dx = (x - bx) / brx
      const dy = (y - by) / bry
      if (dx * dx + dy * dy > 1) continue
      let ch = denRockAt(x, y, false)
      if (dx < -0.35 && dy < 0.25) ch = 'S'
      if (dx < -0.65 && dy < -0.15) ch = 'A'
      if (dx > 0.45) ch = 'D'
      // Lit top, shaded underside: the bump reads as a rounded stone.
      if (dy < -0.5) ch = 'S'
      if (dy < -0.75) ch = 'A'
      buildingSet(grid, x, y, ch)
    }
  }
}

/** A tapered horn: wide at the skull, narrow at the tip. */
function drawDenHorn(
  grid: string[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ch: string,
  bonus: number
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    const x = Math.round(x0 + (x1 - x0) * t)
    const y = Math.round(y0 + (y1 - y0) * t)
    const w = Math.round(3 * (1 - t) + 1) + bonus
    for (let k = -w; k <= w; k++) buildingSet(grid, x, y + k, ch)
  }
}

/** The horned trophy skull mounted over the lintel. */
function drawDenSkull(grid: string[][]): void {
  // Dark backing so the bone reads against the red rock.
  drawDenHorn(grid, 84, 32, 76, 22, 'o', 1)
  drawDenHorn(grid, 76, 22, 70, 14, 'o', 1)
  drawDenHorn(grid, 108, 32, 116, 22, 'o', 1)
  drawDenHorn(grid, 116, 22, 122, 14, 'o', 1)
  fillEllipse(grid, 96, 36, 14, 11, 'o')
  for (let y = 44; y <= 50; y++) {
    for (let x = 87; x <= 105; x++) buildingSet(grid, x, y, 'o')
  }

  // Horns.
  drawDenHorn(grid, 84, 32, 76, 22, 'b', 0)
  drawDenHorn(grid, 76, 22, 70, 14, 'b', 0)
  drawDenHorn(grid, 108, 32, 116, 22, 'b', 0)
  drawDenHorn(grid, 116, 22, 122, 14, 'b', 0)
  for (let i = 0; i < 5; i++) {
    buildingSet(grid, 82 - i, 30 - i, 'B')
    buildingSet(grid, 110 + i, 30 - i, 'B')
  }

  // Cranium.
  fillEllipse(grid, 96, 36, 13, 10, 'b')
  fillEllipse(grid, 95, 35, 11, 8, 'B')
  for (let x = 85; x <= 107; x++) buildingSet(grid, x, 41, 'b')

  // Eye sockets and nasal cavity.
  fillEllipse(grid, 90, 37, 3, 3, 'K')
  fillEllipse(grid, 102, 37, 3, 3, 'K')
  buildingSet(grid, 89, 39, 'n')
  buildingSet(grid, 101, 39, 'n')
  buildingSet(grid, 96, 42, 'K')
  buildingSet(grid, 95, 43, 'K')
  buildingSet(grid, 96, 43, 'K')
  buildingSet(grid, 97, 43, 'K')
  buildingSet(grid, 96, 44, 'K')

  // Cheekbones.
  buildingSet(grid, 83, 41, 'B')
  buildingSet(grid, 84, 42, 'b')
  buildingSet(grid, 108, 41, 'B')
  buildingSet(grid, 107, 42, 'b')

  // Jaw and teeth.
  for (let y = 45; y <= 49; y++) {
    for (let x = 88; x <= 104; x++) {
      let ch = y === 45 ? 'B' : 'b'
      if (x >= 102) ch = 'b'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 90; x <= 102; x += 3) {
    buildingSet(grid, x, 46, 'K')
    buildingSet(grid, x, 47, 'K')
    buildingSet(grid, x, 48, 'K')
  }
  for (let x = 86; x <= 106; x++) buildingSet(grid, x, 50, 'c')
}

/** A long bone with knuckled ends and a shadow beneath it. */
function drawDenBone(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  drawLine(grid, x0, y0 + 3, x1, y1 + 3, 'o')
  drawLine(grid, x0, y0, x1, y1, 'b')
  drawLine(grid, x0, y0 + 1, x1, y1 + 1, 'B')
  drawLine(grid, x0, y0 + 2, x1, y1 + 2, 'b')
  for (const [kx, ky] of [[x0, y0], [x1, y1]] as const) {
    buildingSet(grid, kx - 1, ky, 'B')
    buildingSet(grid, kx + 1, ky, 'b')
    buildingSet(grid, kx, ky - 1, 'B')
    buildingSet(grid, kx, ky + 1, 'b')
    buildingSet(grid, kx - 1, ky - 1, 'B')
    buildingSet(grid, kx + 1, ky + 1, 'b')
  }
}

/** 192x128 red-rock den with a black arch, trophy skull, bones, and fire. */
function composeDragonDen(): PixelFrame {
  const W = 192
  const H = 128
  const grid = emptyBuildingGrid(W, H)

  // ---- Cliff mass with a jagged crest.
  for (let x = 0; x < W; x++) {
    const top = denCrest(x)
    for (let y = top; y < H; y++) {
      buildingSet(grid, x, y, denRockAt(x, y, y < top + 2))
    }
  }

  // ---- Large rock masses break the courses into natural cliff faces.
  const masses: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [6, 60, 12, 16, 37],
    [6, 104, 12, 18, 39],
    [14, 74, 16, 14, 3],
    [30, 100, 22, 16, 5],
    [58, 76, 22, 16, 7],
    [88, 60, 24, 16, 9],
    [120, 44, 20, 13, 11],
    [146, 66, 22, 15, 13],
    [172, 94, 20, 15, 15],
    [186, 60, 12, 16, 41],
    [186, 108, 12, 18, 43],
    [40, 46, 16, 11, 17],
    [76, 36, 18, 12, 19],
    [112, 28, 16, 10, 21],
    [150, 40, 15, 10, 23],
    [20, 122, 18, 10, 25],
    [48, 118, 16, 9, 27],
    [80, 112, 18, 10, 29],
    [112, 116, 16, 9, 31],
    [146, 118, 16, 9, 33],
    [176, 124, 14, 8, 35]
  ]
  for (const [bx, by, brx, bry, seed] of masses) drawDenMass(grid, bx, by, brx, bry, seed)

  // ---- Smaller boulders and ledges.
  const boulders: ReadonlyArray<readonly [number, number, number, number]> = [
    [34, 70, 10, 7],
    [52, 44, 11, 7],
    [72, 34, 9, 6],
    [96, 22, 8, 5],
    [120, 34, 10, 6],
    [140, 48, 11, 8],
    [158, 72, 10, 7],
    [30, 112, 9, 6],
    [162, 114, 9, 6]
  ]
  for (const [bx, by, brx, bry] of boulders) drawDenBoulder(grid, bx, by, brx, bry)

  // ---- 2.5D plateau: fill the valleys between the peaks with a lit top
  // surface, so the crest reads as a rocky shelf instead of a flat cutout.
  const plateauTop = 24
  const plateauLip = 34
  for (let x = 0; x < W; x++) {
    const crest = denCrest(x)
    const top = Math.min(crest, plateauTop)
    for (let y = top; y < plateauLip; y++) {
      const t = (y - plateauTop) / Math.max(1, plateauLip - plateauTop)
      let ch = t < 0.3 ? 'A' : t < 0.62 ? 'S' : t < 0.86 ? 's' : 'd'
      if (cellNoise(x, y, 51) === 0) ch = t < 0.5 ? 'S' : 'd'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, x, plateauLip, 'D')
  }

  // ---- 2.5D side faces: the west flank catches light, the east flank falls away.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < 20; x++) {
      if (!isSolid(grid, x, y)) continue
      const t = x / 20
      buildingSet(grid, x, y, t < 0.45 ? 'S' : t < 0.8 ? 's' : 'd')
    }
    for (let x = W - 24; x < W; x++) {
      if (!isSolid(grid, x, y)) continue
      const t = (x - (W - 24)) / 24
      buildingSet(grid, x, y, t > 0.6 ? 'D' : t > 0.3 ? 'd' : 's')
    }
  }

  // ---- 2.5D base: a dark contact band so the mass sits on the ground.
  for (let x = 0; x < W; x++) {
    const baseTop = H - 5 - Math.round(2 * Math.sin(x / 13))
    for (let y = baseTop; y < H; y++) {
      if (!isSolid(grid, x, y)) continue
      buildingSet(grid, x, y, y === baseTop ? 'd' : 'D')
    }
  }

  // ---- Ledges and fissures cut across the masses.
  for (const [lx, ly, len] of [[8, 84, 22], [46, 60, 26], [84, 46, 30], [126, 62, 24], [158, 88, 22], [22, 108, 18], [150, 108, 20]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, lx + i, ly + Math.round(Math.sin(i / 5) * 1.5), 'S')
      buildingSet(grid, lx + i, ly + 1 + Math.round(Math.sin(i / 5) * 1.5), 'd')
    }
  }
  for (const [fx, fy, len] of [[16, 62, 26], [56, 30, 20], [104, 30, 24], [146, 40, 18], [176, 70, 24], [64, 100, 18], [128, 104, 16]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, fx + Math.round(Math.sin(i / 6) * 1.5), fy + i, 'D')
      buildingSet(grid, fx + 1 + Math.round(Math.sin(i / 6) * 1.5), fy + i, 'd')
    }
  }

  // ---- Cracks.
  const cracks: ReadonlyArray<readonly [number, number, number, number]> = [
    [12, 60, 20, 96],
    [46, 26, 52, 52],
    [138, 24, 132, 50],
    [176, 58, 168, 92],
    [60, 96, 66, 118],
    [126, 100, 120, 124]
  ]
  for (const [x0, y0, x1, y1] of cracks) {
    drawLine(grid, x0, y0, x1, y1, 'D')
    drawLine(grid, x0 + 1, y0, x1 + 1, y1, 'd')
  }

  // ---- Mouth: a broad black arch cut into the cliff.
  for (let y = 54; y < H; y++) {
    const span = denMouthSpan(y)
    if (!span) continue
    const [l, r] = span
    for (let x = l; x <= r; x++) {
      const edge = Math.min(x - l, r - x)
      let ch = 'K'
      if (edge < 2) ch = 'n'
      else if (edge < 5) ch = 'k'
      if (y < 58) ch = edge < 3 ? 'n' : 'k'
      buildingSet(grid, x, y, ch)
    }
  }

  // ---- Depth streaks and pillars inside the mouth.
  for (const [sx, len] of [[78, 26], [88, 34], [104, 30], [114, 22]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, sx, 56 + i, 'K')
      buildingSet(grid, sx + 1, 56 + i, 'k')
    }
  }
  for (const [px, len] of [[70, 30], [122, 26]] as const) {
    for (let i = 0; i < len; i++) {
      buildingSet(grid, px, 70 + i, 'k')
      buildingSet(grid, px + 1, 70 + i, 'K')
    }
  }

  // ---- Fire deep inside: a radial glow with rising tongues.
  const glowCx = 96
  const glowCy = 122
  for (let y = 64; y < H; y++) {
    const span = denMouthSpan(y)
    if (!span) continue
    const [l, r] = span
    for (let x = l + 3; x <= r - 3; x++) {
      const dx = (x - glowCx) / 42
      const dy = (y - glowCy) / 26
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d > 1.1) continue
      let ch: string | null = null
      if (d < 0.28) ch = 'y'
      else if (d < 0.48) ch = 'Y'
      else if (d < 0.76) ch = 'G'
      else ch = 'g'
      if (ch === null) continue
      buildingSet(grid, x, y, ch)
    }
  }
  for (const [fx, fh] of [[80, 18], [88, 26], [96, 32], [104, 24], [112, 14]] as const) {
    for (let i = 0; i < fh; i++) {
      const y = 120 - i
      const w = i < 5 ? 2 : i < 14 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        let ch = dx < 0 ? 'Y' : dx > 0 ? 'G' : 'y'
        if (i > fh - 5) ch = 'G'
        buildingSet(grid, fx + dx, y, ch)
      }
    }
  }
  // A hot pool at the threshold.
  for (let x = 78; x <= 114; x++) {
    for (let y = 124; y < H; y++) {
      const span = denMouthSpan(y)
      if (!span) continue
      if (x < span[0] + 3 || x > span[1] - 3) continue
      buildingSet(grid, x, y, cellNoise(x, y, 3) === 0 ? 'Y' : 'y')
    }
  }

  // ---- Glow spills onto the threshold rock.
  for (let y = 116; y < H; y++) {
    for (let x = 40; x <= 152; x++) {
      const ch = grid[y]?.[x]
      if (
        ch === undefined ||
        ch === '.' ||
        ch === 'K' ||
        ch === 'k' ||
        ch === 'n' ||
        ch === 'y' ||
        ch === 'Y' ||
        ch === 'G' ||
        ch === 'g'
      ) {
        continue
      }
      const dx = (x - glowCx) / 40
      const dy = (y - glowCy) / 14
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < 0.9) buildingSet(grid, x, y, cellNoise(x, y, 5) === 0 ? 'G' : 'g')
      else if (d < 1.15) buildingSet(grid, x, y, 'g')
    }
  }

  // ---- Mouth rim: lit on the upper left, shaded on the lower right.
  for (let y = 54; y < H; y++) {
    const span = denMouthSpan(y)
    if (!span) continue
    const [l, r] = span
    buildingSet(grid, l - 1, y, y < 76 ? 'S' : 's')
    buildingSet(grid, l - 2, y, y < 76 ? 's' : 'd')
    buildingSet(grid, r + 1, y, y < 76 ? 'd' : 'D')
    buildingSet(grid, r + 2, y, 'D')
  }
  for (let x = 82; x <= 110; x++) {
    buildingSet(grid, x, 53, x < 96 ? 'S' : 's')
    buildingSet(grid, x, 52, x < 96 ? 's' : 'd')
  }

  // ---- Soot streaks climbing the lintel beside the skull.
  for (const [sx, sy, len, dir] of [[74, 52, 18, -1], [80, 50, 14, -1], [112, 50, 14, 1], [118, 52, 18, 1]] as const) {
    for (let i = 0; i < len; i++) {
      const x = sx + Math.round(i * 0.35 * dir)
      const y = sy - i
      buildingSet(grid, x, y, 'c')
      buildingSet(grid, x + 1, y, 'C')
    }
  }

  // ---- Trophy skull over the arch.
  drawDenSkull(grid)

  // ---- Bones at the lip: long bones, ribcages, and fragments.
  drawDenBone(grid, 16, 124, 46, 117)
  drawDenBone(grid, 22, 118, 42, 126)
  drawDenBone(grid, 146, 119, 176, 125)
  drawDenBone(grid, 150, 126, 168, 118)
  drawDenBone(grid, 54, 126, 68, 121)
  drawDenBone(grid, 130, 121, 142, 126)
  for (let i = 0; i < 5; i++) {
    const cx = 28 + i * 4
    for (let y = 116; y <= 124; y++) {
      const dx = Math.round(Math.sin(((y - 116) / 8) * Math.PI) * 3)
      buildingSet(grid, cx - dx, y, y === 116 ? 'B' : 'b')
      buildingSet(grid, cx + dx, y, 'b')
    }
  }
  for (let i = 0; i < 4; i++) {
    const cx = 148 + i * 4
    for (let y = 118; y <= 125; y++) {
      const dx = Math.round(Math.sin(((y - 118) / 7) * Math.PI) * 2)
      buildingSet(grid, cx - dx, y, y === 118 ? 'B' : 'b')
      buildingSet(grid, cx + dx, y, 'b')
    }
  }
  // A small skull fragment on the right.
  fillEllipse(grid, 160, 114, 5, 4, 'b')
  fillEllipse(grid, 159, 113, 4, 3, 'B')
  buildingSet(grid, 158, 114, 'K')
  buildingSet(grid, 162, 114, 'K')
  buildingSet(grid, 160, 116, 'K')

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Princess tower                                                      */
/* ------------------------------------------------------------------ */

/** One pale stone pixel: staggered courses, lit top-left, shaded bottom-right. */
function towerStone(x: number, y: number, seed: number): string {
  const course = Math.floor(y / 5)
  const row = y % 5
  const joint = (x + (course % 2) * 5) % 10
  if (row === 0 || joint === 0) return 'd'
  if (joint === 1 || row === 1) return 'L'
  if (joint === 9 || row === 4) return 's'
  const n = cellNoise(x, y, seed)
  if (n === 0) return 'l'
  if (n === 1) return 's'
  return 'm'
}

/** Stone fill with a lit left flank and a shaded right flank. */
function fillTowerStone(grid: string[][], x0: number, x1: number, y0: number, y1: number, seed: number): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / Math.max(1, x1 - x0)
      let ch = towerStone(x, y, seed)
      if (t < 0.12) ch = cellNoise(x, y, 5) === 0 ? 'L' : 'l'
      else if (t > 0.88) ch = cellNoise(x, y, 5) === 0 ? 'D' : 's'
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

/**
 * The crown window: a 32x64 warm opening at (32, 48) with a mullion,
 * a crossbar, and a gold sill. The princess drops in at (48, 48).
 */
function drawTowerWindow(grid: string[][]): void {
  for (let y = 46; y <= 113; y++) {
    for (let x = 30; x <= 65; x++) buildingSet(grid, x, y, 'D')
  }
  for (let y = 48; y <= 111; y++) {
    for (let x = 32; x <= 63; x++) {
      const bright = y < 78 && x < 48
      const deep = y > 96 || x > 58
      buildingSet(grid, x, y, bright ? 'W' : deep ? 'v' : 'w')
    }
  }
  for (let y = 48; y <= 111; y++) {
    buildingSet(grid, 47, y, 'D')
    buildingSet(grid, 48, y, 'D')
  }
  for (let x = 32; x <= 63; x++) {
    buildingSet(grid, x, 79, 'D')
    buildingSet(grid, x, 80, 'D')
  }
  buildingRun(grid, 28, 67, 114, 'Y')
  buildingRun(grid, 28, 67, 115, 'y')
  buildingRun(grid, 28, 67, 116, 'z')
}

/** The weathered plinth: a stepped flare, moss, and cracks. */
function drawTowerPlinth(grid: string[][]): void {
  for (let y = 176; y <= 191; y++) {
    const t = (y - 176) / 15
    const left = Math.round(26 - 8 * t)
    const right = Math.round(69 + 8 * t)
    for (let x = left; x <= right; x++) {
      let ch = towerStone(x, y, 41)
      if (y === 176) ch = 'L'
      if (y === 191) ch = 's'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = 184; y <= 191; y++) {
    for (let x = 16; x <= 79; x++) {
      if (!isSolid(grid, x, y)) continue
      const n = cellNoise(x, y, 13)
      if (y >= 188 && n < 4) buildingSet(grid, x, y, n === 0 ? 'G' : 'g')
      else if (n === 0) buildingSet(grid, x, y, 'g')
    }
  }
  for (let y = 180; y <= 188; y++) buildingSet(grid, 34, y, 'D')
  buildingSet(grid, 35, 184, 'D')
  buildingSet(grid, 36, 184, 'D')
  for (let y = 178; y <= 186; y++) buildingSet(grid, 62, y, 'D')
  buildingSet(grid, 61, 182, 'D')
  buildingSet(grid, 60, 182, 'D')
}

/** Ivy on both flanks: a wavy stem with alternating leaf clusters. */
function drawTowerIvy(grid: string[][]): void {
  for (let y = 190; y >= 100; y--) {
    const age = 190 - y
    const baseX = y >= 176 ? 26 + Math.round((190 - y) * 0.35) : 32
    const x = baseX + Math.round(Math.sin(age / 7) * 2)
    buildingSet(grid, x, y, 'g')
    if (age % 6 === 0) {
      const dir = (age / 6) % 2 === 0 ? -1 : 1
      buildingSet(grid, x + dir, y, 'G')
      buildingSet(grid, x + dir * 2, y - 1, 'G')
      buildingSet(grid, x + dir, y - 1, 'g')
    }
    if (age % 9 === 0) {
      buildingSet(grid, x + 1, y, 'G')
      buildingSet(grid, x + 2, y - 1, 'g')
    }
  }
  for (let y = 190; y >= 132; y--) {
    const age = 190 - y
    const baseX = y >= 176 ? 69 - Math.round((190 - y) * 0.35) : 63
    const x = baseX + Math.round(Math.sin(age / 5 + 2) * 2)
    buildingSet(grid, x, y, 'g')
    if (age % 6 === 0) {
      const dir = (age / 6) % 2 === 0 ? 1 : -1
      buildingSet(grid, x + dir, y, 'G')
      buildingSet(grid, x + dir * 2, y - 1, 'G')
      buildingSet(grid, x + dir, y - 1, 'g')
    }
  }
}

/** A cream pennant with gold trim, streaming from the finial. */
function drawTowerPennant(grid: string[][], wave: 0 | 1): void {
  const len = 20
  for (let i = 0; i < len; i++) {
    const x = 49 + i
    const t = i / (len - 1)
    const offset =
      wave === 0
        ? Math.round(Math.sin(t * Math.PI) * 1.5) + Math.round(t * 2)
        : Math.round(Math.sin(t * Math.PI * 2) * 3) + Math.round(t * 1)
    const thickness = i < 3 ? 6 : i < 12 ? 5 : i < 17 ? 4 : 3
    for (let k = 0; k < thickness; k++) {
      const y = 3 + offset + k
      let ch = k === 0 ? 'Y' : k === thickness - 1 ? 'z' : 'W'
      if (i > len - 4) ch = k === 0 ? 'y' : 'z'
      buildingSet(grid, x, y, ch)
    }
  }
}

/** 96x192 lonely tower; the two frames differ only in the pennant. */
function composePrincessTower(wave: 0 | 1): PixelFrame {
  const W = 96
  const H = 192
  const grid = emptyBuildingGrid(W, H)

  // ---- Finial pole and ball.
  for (let y = 0; y <= 10; y++) {
    buildingSet(grid, 46, y, 'Y')
    buildingSet(grid, 47, y, 'y')
    buildingSet(grid, 48, y, 'z')
  }
  buildingSet(grid, 45, 2, 'Y')
  buildingSet(grid, 49, 2, 'y')
  buildingSet(grid, 45, 3, 'Y')
  buildingSet(grid, 49, 3, 'y')

  // ---- Golden cone: tile courses, a lit left slope, a shaded right slope.
  const roofTop = 8
  const roofBase = 42
  for (let y = roofTop; y <= roofBase; y++) {
    const t = (y - roofTop) / (roofBase - roofTop)
    const half = Math.max(1, Math.round(2 + 28 * Math.pow(t, 0.85)))
    const left = 48 - half
    const right = 47 + half
    const inCourse = (y - roofTop) % 4
    for (let x = left; x <= right; x++) {
      const lit = x < 48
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

  // ---- Gold rim and eave shadow.
  buildingRun(grid, 18, 77, 42, 'Y')
  buildingRun(grid, 18, 77, 43, 'y')
  buildingRun(grid, 17, 78, 44, 'Y')
  buildingRun(grid, 17, 78, 45, 'y')
  buildingRun(grid, 17, 78, 46, 'z')

  // ---- Crown chamber and the lit window.
  fillTowerStone(grid, 20, 75, 46, 116, 31)
  drawTowerWindow(grid)

  // ---- Corbel table between the chamber and the shaft.
  buildingRun(grid, 22, 73, 117, 'L')
  buildingRun(grid, 22, 73, 118, 'l')
  buildingRun(grid, 22, 73, 119, 's')
  for (let x = 23; x <= 72; x++) buildingSet(grid, x, 120, (x - 23) % 4 < 2 ? 'D' : 's')

  // ---- Slender shaft with two arrow slits.
  fillTowerStone(grid, 30, 65, 121, 176, 19)
  drawArrowSlit(grid, 48, 134, 142)
  drawArrowSlit(grid, 48, 154, 162)

  // ---- Weathered plinth, moss, and foundation cracks.
  drawTowerPlinth(grid)

  // ---- Ivy on both flanks.
  drawTowerIvy(grid)

  // ---- The pennant streams last, over the roof.
  drawTowerPennant(grid, wave)

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Princess                                                            */
/* ------------------------------------------------------------------ */

/** 32x64 princess; the raised hand tilts between the two wave frames. */
function composePrincess(wave: 0 | 1): PixelFrame {
  const grid = emptyBuildingGrid(32, 64)

  // ---- Hair mass behind the head and long strands down both sides.
  fillEllipse(grid, 16, 15, 7, 8, 'h')
  fillEllipse(grid, 15, 14, 6, 7, 'H')
  buildingSet(grid, 11, 10, 'a')
  buildingSet(grid, 12, 9, 'a')
  buildingSet(grid, 10, 12, 'a')
  buildingSet(grid, 21, 11, 'a')
  for (let y = 16; y <= 35; y++) {
    buildingSet(grid, 9, y, 'h')
    buildingSet(grid, 10, y, 'H')
    buildingSet(grid, 11, y, 'H')
    buildingSet(grid, 20, y, 'H')
    buildingSet(grid, 21, y, 'H')
    buildingSet(grid, 22, y, 'h')
  }

  // ---- Face with a lit upper-left cheek.
  fillEllipse(grid, 16, 15, 5, 6, 'k')
  buildingSet(grid, 13, 12, 'K')
  buildingSet(grid, 13, 13, 'K')
  buildingSet(grid, 14, 11, 'K')
  buildingSet(grid, 15, 11, 'K')
  buildingSet(grid, 14, 15, 'e')
  buildingSet(grid, 18, 15, 'e')
  buildingSet(grid, 16, 18, 'r')
  buildingSet(grid, 13, 17, 'p')
  buildingSet(grid, 19, 17, 'p')

  // ---- Gold crown with three points.
  buildingRun(grid, 12, 20, 8, 'y')
  buildingRun(grid, 12, 20, 7, 'Y')
  buildingRun(grid, 12, 20, 9, 'z')
  for (const px of [12, 16, 20] as const) {
    buildingSet(grid, px, 6, 'Y')
    buildingSet(grid, px, 5, 'Y')
    buildingSet(grid, px, 4, 'Y')
  }
  buildingSet(grid, 14, 6, 'y')
  buildingSet(grid, 18, 6, 'y')
  buildingSet(grid, 13, 8, 'w')

  // ---- Neck.
  buildingRun(grid, 15, 17, 20, 'k')
  buildingRun(grid, 15, 17, 21, 'k')

  // ---- Bodice and waist sash.
  for (let y = 22; y <= 31; y++) {
    for (let x = 12; x <= 19; x++) {
      let ch = 'R'
      if (x <= 13) ch = 'p'
      else if (x >= 18) ch = 'r'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, 12, 19, 31, 'y')
  buildingRun(grid, 12, 19, 32, 'z')

  // ---- Flared skirt with fold lines.
  for (let y = 33; y <= 60; y++) {
    const t = (y - 33) / 27
    const half = Math.round(4 + 8 * t)
    const left = 16 - half
    const right = 15 + half
    for (let x = left; x <= right; x++) {
      let ch = 'R'
      if (x <= left + 2) ch = 'p'
      else if (x >= right - 2) ch = 'r'
      if ((x - left) % 5 === 0) ch = 'r'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 4; x <= 27; x++) buildingSet(grid, x, 61, 'r')

  // ---- Shoes on the base line.
  buildingRun(grid, 11, 14, 62, 'h')
  buildingRun(grid, 17, 20, 62, 'h')
  buildingRun(grid, 11, 14, 63, 'h')
  buildingRun(grid, 17, 20, 63, 'h')

  // ---- Down arm on the viewer's left.
  for (let y = 24; y <= 33; y++) {
    buildingSet(grid, 10, y, 'R')
    buildingSet(grid, 11, y, 'p')
  }
  buildingSet(grid, 10, 34, 'k')
  buildingSet(grid, 11, 34, 'k')
  buildingSet(grid, 10, 35, 'k')

  // ---- Raised waving arm on the viewer's right.
  for (let i = 0; i <= 9; i++) {
    const x = 20 + Math.round(i * 0.65)
    const y = 24 - i
    buildingSet(grid, x, y, 'R')
    buildingSet(grid, x + 1, y, 'p')
  }
  buildingRun(grid, 23, 26, 18, 'y')
  buildingRun(grid, 23, 26, 17, 'z')

  const hx = wave === 0 ? 24 : 25
  const hy = wave === 0 ? 11 : 10
  for (let y = hy; y <= hy + 5; y++) {
    for (let x = hx; x <= hx + 4; x++) {
      const notch = wave === 0 ? y === hy && (x === hx || x === hx + 4) : y === hy && x === hx
      if (!notch) buildingSet(grid, x, y, 'k')
    }
  }
  if (wave === 0) {
    buildingSet(grid, hx + 1, hy - 1, 'k')
    buildingSet(grid, hx + 2, hy - 1, 'k')
    buildingSet(grid, hx + 3, hy - 1, 'k')
  } else {
    buildingSet(grid, hx + 2, hy - 1, 'k')
    buildingSet(grid, hx + 3, hy - 1, 'k')
    buildingSet(grid, hx + 4, hy - 1, 'k')
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Hoard                                                               */
/* ------------------------------------------------------------------ */

/** A five-pixel gem: lit top-left, mid body, deep bottom-right. */
function drawGem(grid: string[][], cx: number, cy: number, light: string, mid: string, dark: string): void {
  buildingSet(grid, cx, cy - 2, light)
  buildingSet(grid, cx - 1, cy - 1, light)
  buildingSet(grid, cx + 1, cy - 1, mid)
  buildingSet(grid, cx - 2, cy, mid)
  buildingSet(grid, cx - 1, cy, light)
  buildingSet(grid, cx, cy, mid)
  buildingSet(grid, cx + 1, cy, dark)
  buildingSet(grid, cx + 2, cy, dark)
  buildingSet(grid, cx - 1, cy + 1, mid)
  buildingSet(grid, cx + 1, cy + 1, dark)
  buildingSet(grid, cx, cy + 2, dark)
}

/** 64x32 mound of coins with a few gems and glints. */
function composeHoard(): PixelFrame {
  const grid = emptyBuildingGrid(64, 32)

  // ---- Mound silhouette.
  fillEllipse(grid, 32, 27, 29, 6, 'z')
  fillEllipse(grid, 32, 24, 25, 8, 'y')
  fillEllipse(grid, 32, 19, 18, 8, 'y')
  fillEllipse(grid, 32, 14, 11, 6, 'y')

  // ---- Coin grain.
  for (let y = 8; y < 32; y++) {
    for (let x = 2; x < 62; x++) {
      if (grid[y]?.[x] === '.') continue
      const n = cellNoise(x, y, 7)
      let ch = 'y'
      if (n === 0) ch = 'Y'
      else if (n === 1) ch = 'z'
      else if (n === 2) ch = 'Z'
      buildingSet(grid, x, y, ch)
    }
  }

  // ---- Individual coins: a lit rim, a face, and a shadow.
  const coins: ReadonlyArray<readonly [number, number]> = [
    [8, 28], [14, 30], [20, 27], [27, 29], [34, 28], [41, 30], [48, 27], [55, 29],
    [11, 24], [18, 23], [25, 25], [33, 23], [40, 24], [47, 22], [53, 25],
    [15, 19], [22, 18], [30, 19], [38, 18], [45, 19], [50, 17],
    [20, 14], [27, 13], [35, 14], [42, 13], [46, 15],
    [26, 10], [33, 9], [39, 11]
  ]
  for (const [cx, cy] of coins) {
    fillEllipse(grid, cx, cy, 2, 1, 'z')
    buildingSet(grid, cx - 1, cy - 1, 'Y')
    buildingSet(grid, cx, cy - 1, 'Y')
    buildingSet(grid, cx + 1, cy, 'Z')
  }

  // ---- Gems.
  drawGem(grid, 22, 21, 'R', 'r', 'q')
  drawGem(grid, 42, 19, 'G', 'g', 'Q')
  drawGem(grid, 32, 12, 'B', 'b', 'c')
  drawGem(grid, 50, 26, 'R', 'r', 'q')

  // ---- Glints.
  for (const [sx, sy] of [[12, 26], [29, 22], [37, 16], [46, 24], [24, 12]] as const) {
    buildingSet(grid, sx, sy, 'w')
  }

  // ---- Deep shadow where the pile meets the ground.
  for (const [sx, sy] of [[6, 30], [13, 31], [21, 30], [30, 31], [39, 30], [47, 31], [56, 30]] as const) {
    buildingSet(grid, sx, sy, 'o')
  }

  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Scorch mark                                                         */
/* ------------------------------------------------------------------ */

/** 32x32 ragged burn on the ground with cracks and live embers. */
function composeScorchMark(): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  for (let y = 16; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - 16) / 14
      const dy = (y - 26) / 7
      const d = dx * dx + dy * dy
      const ragged = 1 + (cellNoise(x, y, 5) - 2) * 0.09
      if (d > ragged) continue
      let ch = 'k'
      if (d < 0.3) ch = 'K'
      else if (d < 0.65) ch = 'k'
      else ch = 'n'
      if (cellNoise(x, y, 9) === 0) ch = 'c'
      buildingSet(grid, x, y, ch)
    }
  }

  for (const [x0, y0, x1, y1] of [[16, 26, 4, 21], [16, 26, 27, 20], [16, 26, 9, 31], [16, 26, 24, 31], [16, 26, 16, 17]] as const) {
    drawLine(grid, x0, y0, x1, y1, 'o')
  }

  buildingSet(grid, 14, 27, 'e')
  buildingSet(grid, 19, 25, 'E')
  buildingSet(grid, 12, 24, 'e')
  buildingSet(grid, 21, 28, 'e')

  for (const [sx, sy] of [[5, 18], [27, 17], [8, 30], [24, 30], [16, 15]] as const) {
    buildingSet(grid, sx, sy, 'c')
  }

  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Bone pile                                                           */
/* ------------------------------------------------------------------ */

/** A long bone with knuckled ends and a shadow beneath it. */
function drawBone(grid: string[][], x0: number, y0: number, x1: number, y1: number): void {
  drawLine(grid, x0, y0 + 2, x1, y1 + 2, 'D')
  drawLine(grid, x0, y0, x1, y1, 'b')
  drawLine(grid, x0, y0 + 1, x1, y1 + 1, 'B')
  for (const [kx, ky] of [[x0, y0], [x1, y1]] as const) {
    buildingSet(grid, kx - 1, ky, 'B')
    buildingSet(grid, kx + 1, ky, 'b')
    buildingSet(grid, kx, ky - 1, 'B')
    buildingSet(grid, kx, ky + 1, 'b')
  }
}

/** 32x32 heap of long bones, ribs, and a skull. */
function composeBonePile(): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  // ---- Contact shadow and bone mound.
  fillEllipse(grid, 16, 29, 13, 3, 'D')
  fillEllipse(grid, 16, 26, 12, 4, 'b')
  fillEllipse(grid, 16, 23, 9, 4, 'b')

  // ---- Long bones.
  drawBone(grid, 5, 27, 15, 22)
  drawBone(grid, 17, 21, 27, 26)
  drawBone(grid, 8, 20, 20, 27)
  drawBone(grid, 12, 29, 24, 24)

  // ---- Skull.
  fillEllipse(grid, 16, 16, 5, 5, 'B')
  fillEllipse(grid, 15, 15, 4, 4, 'B')
  buildingSet(grid, 14, 16, 'K')
  buildingSet(grid, 18, 16, 'K')
  buildingSet(grid, 14, 17, 'K')
  buildingSet(grid, 18, 17, 'K')
  buildingSet(grid, 16, 18, 'K')
  buildingRun(grid, 13, 19, 20, 'b')
  buildingRun(grid, 14, 18, 21, 'b')
  buildingSet(grid, 15, 21, 'K')
  buildingSet(grid, 17, 21, 'K')

  // ---- Rib arcs.
  for (let i = 0; i < 3; i++) {
    const cx = 8 + i * 3
    for (let y = 23; y <= 28; y++) {
      const dx = Math.round(Math.sin(((y - 23) / 5) * Math.PI) * 2)
      buildingSet(grid, cx - dx, y, y === 23 ? 'B' : 'b')
      buildingSet(grid, cx + dx, y, 'b')
    }
  }

  // ---- Shade the lower-right of the heap.
  for (let y = 22; y <= 30; y++) {
    for (let x = 18; x <= 28; x++) {
      if (!isSolid(grid, x, y)) continue
      if (cellNoise(x, y, 7) === 0) buildingSet(grid, x, y, 'd')
    }
  }

  // ---- Base line.
  for (let x = 6; x <= 26; x++) {
    if (cellNoise(x, 31, 3) !== 0) buildingSet(grid, x, 31, 'b')
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/* ------------------------------------------------------------------ */
/* Bank                                                                */
/* ------------------------------------------------------------------ */

const DRAGON_DEN: PixelFrame = composeDragonDen()
const PRINCESS_TOWER_0: PixelFrame = composePrincessTower(0)
const PRINCESS_TOWER_1: PixelFrame = composePrincessTower(1)
const PRINCESS_0: PixelFrame = composePrincess(0)
const PRINCESS_1: PixelFrame = composePrincess(1)
const HOARD: PixelFrame = composeHoard()
const SCORCH_MARK: PixelFrame = composeScorchMark()
const BONE_PILE: PixelFrame = composeBonePile()

export const dragonSprites: Record<string, PixelSprite> = {
  dragonDenBig: { palette: DRAGON_DEN_PALETTE, frames: [DRAGON_DEN], frameMs: 1000 },
  princessTower: { palette: PRINCESS_TOWER_PALETTE, frames: [PRINCESS_TOWER_0, PRINCESS_TOWER_1], frameMs: 520 },
  princess: { palette: PRINCESS_PALETTE, frames: [PRINCESS_0, PRINCESS_1], frameMs: 380 },
  hoard: { palette: HOARD_PALETTE, frames: [HOARD], frameMs: 1000 },
  scorchMark: { palette: SCORCH_PALETTE, frames: [SCORCH_MARK], frameMs: 1000 },
  bonePile: { palette: BONE_PILE_PALETTE, frames: [BONE_PILE], frameMs: 1000 }
}
