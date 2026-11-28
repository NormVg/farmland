/**
 * Cinder Badlands props for the eastern volcano region.
 *
 * Six sprites, all drawn at native resolution with hard-edged cells:
 *
 * - `volcanoCone` 96x96 (3x3 footprint), 12-color ash-and-ember palette.
 *   A concave cinder cone with a lit left flank, a shaded right flank,
 *   an elliptical crater holding a glowing lava pool, two thin lava
 *   rivulets down the front face, and an ash wisp drifting up-right.
 * - `fireVent` 32x32, 11-color ash-and-ember palette, three frames. A
 *   low ash mound split by a jagged fissure; the fissure pulses from
 *   deep red through yellow, and embers rise from it. The mound and the
 *   fissure's shape are identical in every frame; only the glow inside
 *   it and the embers move.
 * - `obsidian` 32x32, 9-color black-glass palette. A cluster of three
 *   angular shards on a dark contact shadow, with a violet glint on the
 *   sunward edge of the main shard.
 * - `charredTree` 32x32, 10-color charred-wood palette. A broken snag
 *   with one bare branch, ash-grey highlights on the lit edge, and
 *   ember cracks glowing in the root flare.
 * - `lavaA` and `lavaB` 32x32, 9-color lava palette. Static, fully
 *   opaque, edge-neutral ground tiles: dark crust plates floating on
 *   deep red and orange lava, with bright hot spots in the channels.
 *   Neither tile has a border or outline, so neighbouring copies meet
 *   without a seam.
 *
 * Conventions:
 * - Every frame row is exactly the frame width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - Light falls from the top left. The shared near-black outline is
 *   #2a2431; the volcano's own near-black is #1a1418 for the crater.
 * - The cone is composed from the shared grid and outline helpers in
 *   `pixel-sprite-compose`; the smaller props are literal grids so the
 *   frame data stays directly reviewable.
 * - `frameMs` is how long one frame is held before advancing. Static
 *   props hold their single frame for 1000ms; the fire vent cycles at
 *   420ms so the embers feel alive without strobing.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingRun, buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

const VOLCANO_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  A: '#8a7e84', // ash highlight
  a: '#6b5f66', // ash light
  s: '#4a4148', // ash mid
  d: '#332c33', // ash dark
  D: '#241f26', // ash deep
  k: '#1a1418', // crater interior
  r: '#8f2f24', // deep red rock
  R: '#c94a2a', // ember red
  e: '#e8702e', // ember orange
  y: '#f6b53c', // ember yellow
  Y: '#ffe9a3' // ember core
}

const FIRE_VENT_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  A: '#8a7e84', // ash highlight
  a: '#6b5f66', // ash light
  s: '#4a4148', // ash mid
  d: '#332c33', // ash dark
  k: '#1a1418', // fissure dark
  r: '#8f2f24', // deep red
  R: '#c94a2a', // ember red
  e: '#e8702e', // ember orange
  y: '#f6b53c', // ember yellow
  Y: '#ffe9a3' // ember core
}

const OBSIDIAN_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  k: '#0e0a12', // deepest glass
  g: '#1e1824', // black glass
  G: '#2e2438', // glass mid
  v: '#4a2e66', // violet shade
  V: '#7a4a9a', // violet light
  w: '#c9a0e8', // violet glint
  s: '#2c2430', // contact shadow
  a: '#6b5f66' // ash fleck
}

const CHARRED_TREE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  k: '#1a1418', // charred black
  b: '#2e2428', // charred brown
  B: '#4a3a3a', // charred light
  a: '#6b5f66', // ash grey
  A: '#8a7e84', // ash light
  r: '#8f2f24', // ember deep
  e: '#e8702e', // ember orange
  y: '#f6b53c', // ember yellow
  s: '#2c2430' // contact shadow
}

const LAVA_PALETTE: PixelPalette = {
  r: '#7a241c', // deep red lava
  R: '#a83424', // red lava
  e: '#d9542a', // orange-red lava
  E: '#f07a2e', // orange lava
  y: '#f6b53c', // hot yellow
  s: '#5a3028', // crust shade
  d: '#3a2420', // dark plate
  D: '#241816', // deepest plate
  a: '#8a4a34' // crust light
}

/* ------------------------------------------------------------------ */
/* fireVent: 32x32, three frames                                       */
/* ------------------------------------------------------------------ */

/** 32x32 fire vent, frame 1: deep red fissure, two embers rising. */
const FIRE_VENT_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '......................r.........',
  '................................',
  '..........r.....................',
  '................................',
  '................................',
  '...................e............',
  '................................',
  '.............e..................',
  '.............y..................',
  '................................',
  '..............oooo..............',
  '..........oooossssooo.oo.o......',
  '......ooooaAassssssssoko..oo....',
  '.....odAAaaaasssssssskrkookkoo..',
  '....oAAAdaaaasssssrkskkkekdko...',
  '....oAAAAadaasykskkkekdkkddo....',
  '...oaaaaaarkAkkkekskkddddddo....',
  '...oaarkakkkekkkkkkssdddddddoo..',
  '...oskkkekkkkskkdkkksdddddddo...',
  '..o.okskkkksskkssskksddddddo....',
  '....ooodkkdddkkdddkkkdddddoo....',
  '.o.....okooookoooooooooooo....o.',
  '........d....d..................'
]

/** 32x32 fire vent, frame 2: the fissure runs hot and yellow. */
const FIRE_VENT_2: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..................e.............',
  '................................',
  '............e...................',
  '................................',
  '.....................e..........',
  '.....................y..........',
  '................................',
  '.........r......................',
  '...............e................',
  '...............y................',
  '................................',
  '................................',
  '................................',
  '..............oooo..............',
  '..........oooossssooo.oo.o......',
  '......ooooaAassssssssoko..oo....',
  '.....odAAaaaasssssssskekookkoo..',
  '....oAAAdaaaasssssekskkkykdko...',
  '....oAAAAadaasykskkkykdkkddo....',
  '...oaaaaaaYkAkkkykskkddddddo....',
  '...oaaykakkkYkkkkkkssdddddddoo..',
  '...oskkkykkkkskkdkkksdddddddo...',
  '..o.okskkkksskkssskksddddddo....',
  '....ooodkkdddkkdddkkkdddddoo....',
  '.o.....okooookoooooooooooo....o.',
  '........d....d..................'
]

/** 32x32 fire vent, frame 3: the glow cools and the embers climb. */
const FIRE_VENT_3: PixelFrame = [
  '................................',
  '................................',
  '.................r..............',
  '................................',
  '................................',
  '...........e....................',
  '.......................r........',
  '....................e...........',
  '....................y...........',
  '................................',
  '................................',
  '..............r.................',
  '..............e.................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..............oooo..............',
  '..........oooossssooo.oo.o......',
  '......ooooaAassssssssoko..oo....',
  '.....odAAaaaasssssssskrkookkoo..',
  '....oAAAdaaaasssssrkskkkrkdko...',
  '....oAAAAadaasekskkkekdkkddo....',
  '...oaaaaaaekAkkkrkskkddddddo....',
  '...oaaekakkkykkkkkkssdddddddoo..',
  '...oskkkrkkkkskkdkkksdddddddo...',
  '..o.okskkkksskkssskksddddddo....',
  '....ooodkkdddkkdddkkkdddddoo....',
  '.o.....okooookoooooooooooo....o.',
  '........d....d..................'
]

const FIRE_VENT_FRAMES: readonly PixelFrame[] = [FIRE_VENT_1, FIRE_VENT_2, FIRE_VENT_3]

/* ------------------------------------------------------------------ */
/* Obsidian                                                            */
/* ------------------------------------------------------------------ */

/** 32x32 obsidian cluster: three black glass shards, one violet glint. */
const OBSIDIAN: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................oo..............',
  '...............owo..............',
  '..............owggo.............',
  '..............Vggggo............',
  '.............Vgggggo............',
  '............vgggggggo...........',
  '............ogggggggo...........',
  '.....oo....vgggggggggo..........',
  '.....Vo....ogggggggggo..........',
  '....vgo...vggggggggggo..........',
  '....oggo..ogggggggggggo.........',
  '...ogggo.vggggggggggggo.........',
  '...ogggo.oggggggggggggo....o....',
  '..ogggggoggggggggggggggo..ovo...',
  '..ogggggkggggggggggggggo..Vgo...',
  '..oggggggkggggggggggggggooggo...',
  '.ogggggggkggggggggggggggkgggo...',
  '.oggggggggkgggggggggggggggggo...',
  '.oggggggggkggggggggggggggggggo..',
  '.ogggggggggkgggggggggggggggggo..',
  '.ogggggggggkgggggggggggggggggo..',
  'ogggggggggggkggggggggggggggggo..',
  'ogggggggggggkgggggggggggggggggo.',
  'ooooooooooooooooooooooooooooooo.',
  '...sssssssssssssssssssssssssss..',
  '.sassssssssssssssssssssssssssss.',
  '...sssssssssassssssssssssssssa..',
  '.......sssssssssssssssssss......'
]

/* ------------------------------------------------------------------ */
/* Charred tree                                                        */
/* ------------------------------------------------------------------ */

/** 32x32 burnt snag: broken crown, one bare branch, embers in the roots. */
const CHARRED_TREE: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '...............o................',
  '..............obo...........o...',
  '.............obbo.........oo....',
  '.............obbbo......ooo.....',
  '.............obbbo.....obo......',
  '.............obbbo...oobo.......',
  '............oBbbbko.oboo........',
  '............oBbAbkbooo..........',
  '............oBbbbkbo............',
  '...........obBbbbkbo............',
  '...........obBbbbkbo............',
  '...........obBbAbkbo............',
  '...........obBbbbkbo............',
  '...........obBbbbkbbo...........',
  '...........obBbbbkbbo...........',
  '..........obbBbAbkbko...........',
  '..........obbBbbbkbbo...........',
  '..........obbBbbbkbbbo..........',
  '..........obbBbbbkbbbo..........',
  '..........obbBbAbkbkbo..........',
  '.........obbbBbbbkrbbbo.........',
  '.........obrbBbbbkbebbo.........',
  '........obbbeBbbbkbbbbbo........',
  '........obrbbybAbkbkbbbo........',
  '.......obbbbbBebbkbbbbbbo.......',
  '.......obbbbbbbbbbbbbbbbo.......',
  '.....saoooooooooooooooooooas....',
  '...ssasssssssssssssssssssssass..',
  '.....sssssssssssssssssssssss....'
]

/* ------------------------------------------------------------------ */
/* Lava ground tiles                                                   */
/* ------------------------------------------------------------------ */

/** 32x32 lava ground, cut A: large dark plates over deep red lava. */
const LAVA_A: PixelFrame = [
  'ssssssssssrrrrrrrrrrrrrssssssssr',
  'sDDDDDDDDDsrrrrrrrrrrrrsDDDDDDDr',
  'sDDDDDDDDDDsrrssrrrrrrrsDDDDDDDr',
  'sDDrDDDDDDDDssDDsrrrrrrrsDDDDDDr',
  'sDDDrDDDDDDDDDDDDsrrrrrrsrrsDDDr',
  'sDDDDrrDDDDDDDDDDrrrrrrrrrrsDDDr',
  'sDDDDDDrDDDDDDDDrrrrrrrrrrrrsDDr',
  'sDDDDDDDrDDDDDDrrrrrrrrrrrrrrsDr',
  'sDDDDDDDDDDDDDDRrrrrerrrrrrrrrrr',
  'sDDDDDDDDDDDDDDsreeeeeeerrrrrrrr',
  'sDDDDDDDDDDDDDDDseeeyEeeerrrrrrr',
  'sDDDDDDDDDDDDDDDeeeeEEeeerrrrrrr',
  'sDDDDDDDDDDDDDreeeeeeeeeeerrrrrr',
  'srrsDDDDDDDeDrrreeeeeeeeerrrrrrr',
  'rrrrsDDrseeDDrrreeeeeeeeeryErrrr',
  'rrrrrsreesDDDsrereeeeeeerrEErrrr',
  'rrrrreerrrsDrrerrrrrerrrrrrrrrrr',
  'rrrrerrrrrrrrerrrrrrsssrRrrssrrr',
  'rrrrrrrrrrrrerrrrsssDDDsRRsDDsrr',
  'rrrrrrrrrrrerrrssDDDDDDDssDDDDsr',
  'rrsssrrrrryErrsDDDDDDDDDDDDDDDDr',
  'ssDDDsrrrrEErsDDDDDDDDDDDDDDDDDR',
  'sDDDDDsrrrrrsDDDDDDDDDDDDDDDDDDR',
  'sDDDDDDsrrrrrsDDDDDDDDDDDDDDDDDR',
  'sDDDDDDDerrrrrsDDDDDDrDDDDDDDDDR',
  'sDDDDDDDserrrrrsDDDDDDrrDDDDDDDR',
  'sDDDDDDDDeerrrsDDDDDDDDDrDDDDDDr',
  'sDDDDDDDeerrrsDDDDDDDDDDDrrDDDDr',
  'sDDDDDDDerrrrsDDDDDDDDDDDDDrDDDr',
  'sDDDDDDDrrrrrrsDDDDDDDDDDDDDDDDr',
  'sDDDDDDrrrrrrrrsDDDDDDDDDDDDDDDr',
  'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr'
]

/** 32x32 lava ground, cut B: more broken plates over orange lava. */
const LAVA_B: PixelFrame = [
  'sssssseeeeeesssssssseeeeesssssse',
  'sDDDDDseeeesDDDDDDDeeeeeesDDDDDe',
  'sDDDDDDseeesDDDDDDDeeeeeesDDDDDe',
  'sDDDDDDeEeesDDDDDDDeeeeeeesDDDDe',
  'sDDDDDEEEEEEsDDDDDDseeeeeesDDDDe',
  'sDDDDEEEEEEEEsDDDDDDseeeeesDDDDe',
  'sDDDDEEEEEEEEEsDDDDDeeeeeeesDDDe',
  'sDDDDsEEEEEEEEEesDeeeeeeeeeesDDe',
  'sDDDDDsEEEEEEEEEeeeeReeeeeeeesDe',
  'sDDDDDEEEEEEEEEeeRRRRRRReeeeeeee',
  'esDDEEEEEEEEEEsssRRRRRRRReeeeeee',
  'eeeEEEEEEEEEssDDDsssRRRRReeeeeee',
  'eeeeEEEEEEsDEDDDDDDDsRRRRReeeeee',
  'eeeeeeeeEesDDEDDDDDDDsRRReeeeeee',
  'eeeeyEeeeesDrDEDDDDDDDRRReeeeeee',
  'eeeeEEeeesDDDrrEDDDDDDRReeeeeeee',
  'eeeeeeeeesDDDDDryEDDDDseeeeeeeee',
  'eeeeeeeeesDDDDDDEErDDDDeEeeeeeee',
  'eeeeeeeeeesDDDDDDDEDDDEEEEEyEeee',
  'eessseeeeeesDDrrDDDEDEEEEEEEEEee',
  'ssDDDseeeeeesDDDrrDDEEEEEEEEEEEe',
  'sDDDDDseeeeeesDDDErrEEEEEEssEEEE',
  'sDDDDDDseeeeeeeeeEEEEEEEssDDsEEE',
  'sDDDDDDeeeeeeeeeEEEEEEsEDDDDDsEE',
  'sDDDDDDRReeeeeeeeEEEEsDDEDDDDDsE',
  'sDDDDDRRRReeeeeeeEEEsDDDDEDDDDDE',
  'sDDDDDRRRRReeeeeeeEsDDDDDDEDDDDe',
  'sDDDDDsRRReeeeeeeeesDDDDDDDDDDDe',
  'sDDDDDDRReeeeeeeeeesDDDDDDDDDDDe',
  'sDDDDDDseeeeeeeeeeeesDDDDDDDDDDe',
  'sDDDDDeeeeeeeeeeeeeesDDDDDDDDDDe',
  'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
]

/* ------------------------------------------------------------------ */
/* Volcano cone: 96x96, 3x3 footprint                                  */
/* ------------------------------------------------------------------ */

const VOLCANO_W = 96
const VOLCANO_H = 96
const VOLCANO_CX = 48
const VOLCANO_BASE_Y = 95
const CRATER_CY = 22
const CRATER_RX = 14
const CRATER_RY = 8
const BOWL_RX = 10
const BOWL_RY = 6
const POOL_CY = 25
const POOL_RX = 5
const POOL_RY = 2

/**
 * Half-width of the cone at a given row. The exponent makes the upper
 * slopes steep and the base flare outward, the way a cinder cone piles
 * up; a small deterministic wobble keeps the silhouette from reading as
 * a perfect triangle.
 */
function volcanoHalfAt(y: number): number {
  const t = (y - CRATER_CY) / (VOLCANO_BASE_Y - CRATER_CY)
  let half = 14 + 31 * Math.pow(Math.max(0, t), 2)
  if (y > 86) half += Math.round((y - 86) / 4)
  const wobble = y > CRATER_CY + 8 ? ((y * 37) % 5 === 0 ? 1 : 0) - ((y * 53) % 7 === 0 ? 1 : 0) : 0
  return Math.min(47, Math.round(half) + wobble)
}

/** Half-width of an ellipse at a row, or -1 outside its vertical span. */
function ellipseHalf(rx: number, ry: number, cy: number, y: number): number {
  const dy = (y - cy) / ry
  if (Math.abs(dy) > 1) return -1
  return Math.round(rx * Math.sqrt(1 - dy * dy))
}

/** One rounded boulder at the foot of the cone, lit from the top left. */
function volcanoBoulder(grid: string[][], cx: number, cy: number, w: number, h: number): void {
  for (let dy = 0; dy < h; dy++) {
    const inset = dy === 0 ? 2 : dy === h - 1 ? 1 : 0
    for (let dx = inset; dx < w - inset; dx++) {
      const ch = dy === 0 ? 'A' : dy === h - 1 ? 'd' : dx < w / 2 ? 'a' : 's'
      buildingSet(grid, cx + dx, cy + dy, ch)
    }
  }
}

/** One lava rivulet: a hot core with a red edge, meandering down the face. */
function volcanoRivulet(
  grid: string[][],
  startY: number,
  endY: number,
  startOffset: number,
  endOffset: number,
  hot: boolean
): void {
  for (let y = startY; y <= endY; y++) {
    const t = (y - startY) / Math.max(1, endY - startY)
    const wobble = Math.round(Math.sin(y * 0.22) * 1.2)
    const offset = Math.round(startOffset + (endOffset - startOffset) * t) + wobble
    const half = volcanoHalfAt(y)
    if (Math.abs(offset) >= half - 1) continue
    const x = VOLCANO_CX + offset
    buildingSet(grid, x, y, hot && y % 7 === 0 ? 'y' : hot ? 'e' : 'r')
    buildingSet(grid, x + 1, y, hot ? 'R' : 'r')
  }
}

/**
 * 96x96 cinder cone. The body is filled row by row from the crater
 * shoulder to the base, then the elliptical crater is carved into the
 * top: a dark bowl, a lava pool at its bottom, and a lit near lip. Two
 * rivulets run down the front face, rubble gathers at the foot, and an
 * ash wisp drifts up-right from the crater.
 */
function composeVolcanoCone(): PixelFrame {
  const grid = emptyBuildingGrid(VOLCANO_W, VOLCANO_H)

  // ---- Cone body: concave cinder profile, lit left flank, shaded right.
  for (let y = CRATER_CY; y <= VOLCANO_BASE_Y; y++) {
    const half = volcanoHalfAt(y)
    for (let x = VOLCANO_CX - half; x <= VOLCANO_CX + half; x++) {
      const nx = (x - VOLCANO_CX) / Math.max(1, half)
      let ch = nx < -0.35 ? 'a' : nx < 0.1 ? 's' : nx < 0.6 ? 'd' : 'D'
      if (y < 42 && ch === 's') ch = 'a'
      if (y > 80 && ch === 'd') ch = 'D'
      // Sparse cinder speckle, stable per cell, never a regular grid.
      if (cellNoise(x, y, 37) === 0) ch = nx < 0 ? 'd' : 'D'
      if (cellNoise(x, y, 41) === 0 && nx < -0.25) ch = 'A'
      if (cellNoise(x, y, 101) === 0 && y < 52) ch = 'e'
      buildingSet(grid, x, y, ch)
    }
  }

  // ---- Erosion gullies: short meandering channels with a lit left lip.
  const gullies: ReadonlyArray<readonly [number, number]> = [
    [-20, 44],
    [8, 48],
    [24, 62]
  ]
  for (const [offset, startY] of gullies) {
    for (let y = startY; y <= VOLCANO_BASE_Y - 2; y++) {
      const meander = Math.round(Math.sin(y * 0.3 + offset) * 1.2)
      const o = offset + meander
      const half = volcanoHalfAt(y)
      if (Math.abs(o) >= half - 1) continue
      const x = VOLCANO_CX + o
      buildingSet(grid, x, y, 'D')
      buildingSet(grid, x - 1, y, 'd')
    }
  }

  // ---- Crater: an elliptical far rim, a dark bowl, a lava pool, a near lip.
  for (let y = CRATER_CY - CRATER_RY; y < CRATER_CY; y++) {
    const half = ellipseHalf(CRATER_RX, CRATER_RY, CRATER_CY, y)
    if (half < 0) continue
    for (let x = VOLCANO_CX - half; x <= VOLCANO_CX + half; x++) {
      const nx = (x - VOLCANO_CX) / Math.max(1, half)
      let ch = nx < -0.15 ? 'A' : nx < 0.45 ? 'a' : 'd'
      if (nx > 0.7) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = CRATER_CY - BOWL_RY; y <= CRATER_CY + BOWL_RY; y++) {
    const half = ellipseHalf(BOWL_RX, BOWL_RY, CRATER_CY, y)
    if (half < 0) continue
    for (let x = VOLCANO_CX - half; x <= VOLCANO_CX + half; x++) buildingSet(grid, x, y, 'k')
  }
  const drawPool = (): void => {
    for (let y = POOL_CY - POOL_RY; y <= POOL_CY + POOL_RY; y++) {
      const half = ellipseHalf(POOL_RX, POOL_RY, POOL_CY, y)
      if (half < 0) continue
      for (let x = VOLCANO_CX - half; x <= VOLCANO_CX + half; x++) {
        const nx = (x - VOLCANO_CX) / Math.max(1, half)
        const ny = (y - POOL_CY) / POOL_RY
        let ch = 'r'
        if (nx > -0.6 && nx < 0.6 && ny > -0.6) ch = 'e'
        if (nx > -0.35 && nx < 0.35 && ny > -0.3) ch = 'y'
        if (nx > -0.15 && nx < 0.15 && ny > 0) ch = 'Y'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  drawPool()
  // Near rim: the bottom half of the outer ellipse, lit on the left.
  for (let y = CRATER_CY; y <= CRATER_CY + CRATER_RY; y++) {
    const half = ellipseHalf(CRATER_RX, CRATER_RY, CRATER_CY, y)
    if (half < 0) continue
    for (let x = VOLCANO_CX - half; x <= VOLCANO_CX + half; x++) {
      const nx = (x - VOLCANO_CX) / Math.max(1, half)
      const ch = nx < -0.1 ? 'A' : nx < 0.4 ? 'a' : nx < 0.75 ? 's' : 'd'
      buildingSet(grid, x, y, ch)
    }
  }
  // Re-carve the bowl over the near rim so the lip reads as a ring.
  for (let y = CRATER_CY; y <= CRATER_CY + BOWL_RY; y++) {
    const half = ellipseHalf(BOWL_RX, BOWL_RY, CRATER_CY, y)
    if (half < 0) continue
    for (let x = VOLCANO_CX - half; x <= VOLCANO_CX + half; x++) buildingSet(grid, x, y, 'k')
  }
  drawPool()
  // Spill notch over the near lip.
  buildingSet(grid, VOLCANO_CX - 4, CRATER_CY + CRATER_RY - 1, 'e')
  buildingSet(grid, VOLCANO_CX - 3, CRATER_CY + CRATER_RY - 1, 'y')
  buildingSet(grid, VOLCANO_CX - 2, CRATER_CY + CRATER_RY - 1, 'e')

  // ---- Lava rivulets down the front face.
  volcanoRivulet(grid, CRATER_CY + CRATER_RY, 92, -3, -17, true)
  volcanoRivulet(grid, CRATER_CY + CRATER_RY + 2, 70, 6, 14, false)

  // ---- Base rubble.
  volcanoBoulder(grid, 1, 92, 7, 4)
  volcanoBoulder(grid, 87, 92, 7, 4)
  volcanoBoulder(grid, 12, 94, 5, 2)
  volcanoBoulder(grid, 78, 94, 5, 2)

  // ---- Smoke: overlapping puffs linked into one ash wisp.
  const puffs: ReadonlyArray<readonly [number, number, number, number]> = [
    [47, 11, 7, 3],
    [50, 7, 6, 3],
    [54, 3, 5, 2],
    [59, 1, 3, 1.5]
  ]
  for (const [cx, cy, rx, ry] of puffs) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        if (dx * dx + dy * dy > 1) continue
        let ch = 'A'
        if (dx > 0.3 && dy > -0.2) ch = 'a'
        if (dy > 0.55) ch = 's'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  // Thin ash trails stitch the puffs into one plume.
  for (const [x0, y0, x1, y1] of [
    [47, 14, 50, 9],
    [50, 9, 54, 4],
    [54, 4, 59, 2]
  ] as const) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps
      const x = Math.round(x0 + (x1 - x0) * t)
      const y = Math.round(y0 + (y1 - y0) * t)
      buildingSet(grid, x, y, 'a')
      buildingSet(grid, x, y + 1, 'a')
      buildingSet(grid, x + 1, y, 'a')
    }
  }

  outlineSilhouette(grid)
  // The contact row reads as deep ash, not a hard black line. Only the
  // cone's own base span is recolored, so the transparent margins stay clear.
  const baseHalf = volcanoHalfAt(VOLCANO_BASE_Y)
  buildingRun(grid, VOLCANO_CX - baseHalf, VOLCANO_CX + baseHalf, VOLCANO_BASE_Y, 'D')
  return grid.map((row) => row.join(''))
}

const VOLCANO_CONE: PixelFrame = composeVolcanoCone()

/* ------------------------------------------------------------------ */
/* Bank                                                                */
/* ------------------------------------------------------------------ */

export const volcanoSprites: {
  volcanoCone: PixelSprite
  fireVent: PixelSprite
  obsidian: PixelSprite
  charredTree: PixelSprite
  lavaA: PixelSprite
  lavaB: PixelSprite
} = {
  volcanoCone: { palette: VOLCANO_PALETTE, frames: [VOLCANO_CONE], frameMs: 1000 },
  fireVent: { palette: FIRE_VENT_PALETTE, frames: FIRE_VENT_FRAMES, frameMs: 420 },
  obsidian: { palette: OBSIDIAN_PALETTE, frames: [OBSIDIAN], frameMs: 1000 },
  charredTree: { palette: CHARRED_TREE_PALETTE, frames: [CHARRED_TREE], frameMs: 1000 },
  lavaA: { palette: LAVA_PALETTE, frames: [LAVA_A], frameMs: 1000 },
  lavaB: { palette: LAVA_PALETTE, frames: [LAVA_B], frameMs: 1000 }
}
