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

/* ================================================================== */
/* Volcanic region bank                                                */
/* ================================================================== */

/**
 * The volcanic region set: one massif and the props that dress its
 * flanks, crater floor, and ash fields.
 *
 * Grids:
 * - `volcanoMassif` 384x320 (12x10 footprint), one frame. A stratovolcano
 *   with a stepped, jagged basalt cone, a summit crater holding a bright
 *   lava pool, five glowing cracks that run down the flanks into small
 *   lava feet, and sparse ash wisps above the rim. Snow-free.
 * - `basaltColumnA/B/C` 32x64 (1x2 footprint), one frame each. Hexagonal
 *   basalt columns: a single tall prism, a tall-and-short pair, and a
 *   snapped pair with a split down the main shaft.
 * - `lavaPool` 128x96 (4x3 footprint), 3 frames. A molten pool ringed by
 *   cooled crust, with floating crust plates and bright bubbles that
 *   surface in different places each frame.
 * - `emberVent` 32x32 (1x1), 3 frames. A low rock vent with a pulsing
 *   fissure and embers rising from it.
 * - `burntTree` 64x96 (2x3 footprint), 2 frames. A charred snag with
 *   ash-grey lit edges and a faint ember glow that brightens on frame 2.
 * - `ashMound` 32x32 (1x1), one frame. A grey ash mound with a shallow
 *   crown dimple and two ash streaks.
 * - `volcanicRock` 32x32 (1x1), one frame. An angular basalt boulder
 *   with a thin lava crack.
 * - `lavaFall` 32x64 (1x2 footprint), 2 frames. A lava fall between two
 *   cliff shoulders, with a rock lip, a flowing channel, and a splash.
 * - `steamVent` 32x32 (1x1), 2 frames. A rock vent with soft steam
 *   puffs that drift between frames.
 *
 * Conventions:
 * - Native 32px per footprint tile; every frame row is exactly the frame
 *   width and the lowest drawn row is the base line.
 * - Each character maps to a color in `VOLCANIC_PALETTE`; '.' is
 *   transparent. The shared near-black outline is #2a2431.
 * - Hard pixels, no anti-aliasing. Light falls from the top left, so lit
 *   edges face up and left and shade piles into the bottom right.
 * - Emissive lava and embers are exempt from the light direction: their
 *   cores stay bright and their rims darken outward.
 * - `frameMs` is how long one frame is held. Static props hold 1000ms;
 *   lava and embers cycle faster so the region feels alive.
 */

const VOLCANIC_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  K: '#0d0a10', // crater deepest
  k: '#171219', // deep shadow
  D: '#241f26', // basalt deep
  d: '#332c33', // basalt dark
  s: '#463e45', // basalt mid
  S: '#5f555d', // basalt light
  A: '#7d727a', // basalt highlight
  a: '#5c555a', // ash dark
  G: '#7d757a', // ash mid
  H: '#a39a9e', // ash light
  I: '#c4bcc0', // ash pale
  c: '#2a1a18', // crust dark
  C: '#3a2620', // crust mid
  u: '#6b3a2a', // crust warm
  r: '#7a241c', // deep lava
  R: '#a83424', // lava red
  e: '#d9542a', // orange
  E: '#f07a2e', // bright orange
  y: '#f6b53c', // hot yellow
  Y: '#ffe9a3', // core
  m: '#8a8288', // smoke mid
  M: '#b8b0b4', // smoke light
  n: '#d8d2d4', // steam pale
  N: '#efe9ea' // steam white
}

/* ------------------------------------------------------------------ */
/* Volcanic helpers                                                    */
/* ------------------------------------------------------------------ */

/** Scanline-fill a closed polygon. */
function volcanicPolygon(
  grid: string[][],
  pts: ReadonlyArray<readonly [number, number]>,
  ch: string
): void {
  let minY = Number.POSITIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const p of pts) {
    if (p[1] < minY) minY = p[1]
    if (p[1] > maxY) maxY = p[1]
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!
      const b = pts[(i + 1) % pts.length]!
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
      }
    }
    xs.sort((l, r) => l - r)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let x = Math.ceil(xs[i]!); x <= Math.floor(xs[i + 1]!); x++) buildingSet(grid, x, y, ch)
    }
  }
}

/** Fill a hard-edged ellipse. */
function volcanicEllipse(
  grid: string[][],
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ch: string
): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      if (dx * dx + dy * dy <= 1) buildingSet(grid, x, y, ch)
    }
  }
}

/** One-pixel Bresenham-ish line. */
function volcanicLine(
  grid: string[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ch: string
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    buildingSet(grid, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), ch)
  }
}

/** A deterministic jagged line, one pixel wide. */
function volcanicJaggedLine(
  grid: string[][],
  pts: ReadonlyArray<readonly [number, number]>,
  ch: string
): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!
    const b = pts[i + 1]!
    const steps = Math.max(1, Math.abs(b[1] - a[1]))
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const baseX = Math.round(a[0] + (b[0] - a[0]) * t)
      const y = Math.round(a[1] + (b[1] - a[1]) * t)
      buildingSet(grid, baseX + cellNoise(baseX, y, 3) - 1, y, ch)
    }
  }
}

/** A glowing flank crack: hot core, red shoulders, occasional yellow. */
function volcanicCrack(
  grid: string[][],
  pts: ReadonlyArray<readonly [number, number]>,
  hot: string
): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!
    const b = pts[i + 1]!
    const steps = Math.max(1, Math.abs(b[1] - a[1]))
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const baseX = Math.round(a[0] + (b[0] - a[0]) * t)
      const y = Math.round(a[1] + (b[1] - a[1]) * t)
      const x = baseX + cellNoise(baseX, y, 3) - 1
      buildingSet(grid, x, y, hot)
      buildingSet(grid, x - 1, y, 'R')
      buildingSet(grid, x + 1, y, 'r')
      if (cellNoise(x, y, 9) === 0) buildingSet(grid, x, y, 'y')
    }
  }
}

/** A small irregular boulder with a lit top-left face. */
function volcanicBoulder(
  grid: string[][],
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      const wobble = (cellNoise(x + seed, y, 7) - 3) * 0.06
      if (dx * dx + dy * dy > 1 + wobble) continue
      let ch: string
      if (dx < -0.25 && dy < 0.1) ch = 'S'
      else if (dx < 0.15 && dy < -0.25) ch = 's'
      else if (dx > 0.35 || dy > 0.4) ch = 'D'
      else ch = 'd'
      if (cellNoise(x, y, 11) === 0) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }
}

/** A cooled crust plate with a ragged edge and a thin glowing seam. */
function volcanicCrustPlate(
  grid: string[][],
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      const wobble = (cellNoise(x + seed, y, 5) - 2) * 0.12
      if (dx * dx + dy * dy > 1 + wobble) continue
      let ch = dy < -0.2 ? 'c' : 'C'
      if (dx > 0.4 && dy > 0.2) ch = 'u'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    for (let y = Math.floor(cy + ry) - 1; y <= Math.ceil(cy + ry); y++) {
      const here = grid[y]?.[x]
      if ((here === 'C' || here === 'u') && cellNoise(x, y, 3) !== 0) buildingSet(grid, x, y, 'E')
    }
  }
}

/* ------------------------------------------------------------------ */
/* volcanoMassif 384x320                                               */
/* ------------------------------------------------------------------ */

const MASSIF_W = 384
const MASSIF_H = 320
const MASSIF_CX = 192
const MASSIF_SUMMIT_Y = 54
const MASSIF_BASE_Y = 319

function massifHalfAt(y: number): number {
  if (y <= 72) return 50
  const t = (y - 72) / (MASSIF_BASE_Y - 72)
  return 50 + 134 * Math.pow(t, 1.5)
}

function composeVolcanoMassif(): PixelFrame {
  const grid = emptyBuildingGrid(MASSIF_W, MASSIF_H)

  // Cone body: a concave stratovolcano profile with radial gullies,
  // wavy strata, and an irregular stepped silhouette.
  const gullies = [-0.66, -0.34, -0.02, 0.3, 0.62]
  for (let y = MASSIF_SUMMIT_Y; y <= MASSIF_BASE_Y; y++) {
    const v = (y - MASSIF_SUMMIT_Y) / (MASSIF_BASE_Y - MASSIF_SUMMIT_Y)
    const hw = Math.round(massifHalfAt(y) / 4) * 4
    const cx = MASSIF_CX + Math.round(Math.sin((y - 54) / 38) * 5)
    const band = Math.floor(y / 7)
    const notchL = cellNoise(band, 3, 11) === 0 ? 4 : 0
    const notchR = cellNoise(band, 11, 11) === 0 ? 4 : 0
    const spurL = cellNoise(band, 19, 13) === 0 ? 4 : 0
    const spurR = cellNoise(band, 23, 13) === 0 ? 4 : 0
    const left = cx - hw + notchL - spurL
    const right = cx + hw - notchR + spurR
    for (let x = left; x <= right; x++) {
      const u = (x - cx) / hw
      let ch: string
      if (u < -0.88) ch = 'A'
      else if (u < -0.68) ch = 'S'
      else if (u < -0.32) ch = 's'
      else if (u < 0.18) ch = 's'
      else if (u < 0.52) ch = 'd'
      else if (u < 0.82) ch = 'D'
      else ch = 'd'
      // Radial gullies: dark channels with a lit left lip.
      for (const g of gullies) {
        const gu = g + Math.sin(v * 7 + g * 9) * 0.04
        const gw = 0.035 + v * 0.055
        const du = u - gu
        if (Math.abs(du) < gw) ch = u < -0.2 ? 'd' : 'D'
        else if (du >= -gw - 0.025 && du < -gw) ch = u < -0.2 ? 'S' : 's'
      }
      // Thin lava strata that curve down toward the flanks.
      const strata = Math.sin((y + Math.abs(u) * 14) / 6.5)
      if (strata > 0.93 && cellNoise(x, y, 5) !== 0) ch = u < -0.1 ? 's' : 'D'
      else if (strata < -0.95 && cellNoise(x, y, 7) !== 0) ch = u < -0.3 ? 'A' : 'd'
      // Vertical grain breaks the bands into rock.
      if (cellNoise(Math.floor(x / 2), Math.floor(y / 6), 9) === 0) ch = u < -0.2 ? 'S' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }

  // Summit crest: jagged rock teeth above the crater rim.
  const teeth: ReadonlyArray<readonly [number, number, number]> = [
    [150, 64, 10],
    [162, 58, 8],
    [176, 54, 7],
    [192, 52, 8],
    [208, 54, 7],
    [222, 58, 8],
    [234, 64, 10]
  ]
  for (const [tx, ty, th] of teeth) {
    volcanicPolygon(grid, [[tx - 5, ty], [tx, ty - th], [tx + 5, ty]], 's')
    volcanicLine(grid, tx - 5, ty, tx, ty - th, 'S')
    volcanicLine(grid, tx, ty - th, tx + 5, ty, 'd')
    volcanicLine(grid, tx - 2, ty - 2, tx, ty - th + 2, 'A')
  }

  // Crater rim ring with a broken outer edge.
  const rimCy = 86
  const rimRx = 46
  const rimRy = 26
  const innerRx = 36
  const innerRy = 18
  for (let y = rimCy - rimRy; y <= rimCy + rimRy; y++) {
    const outerBase = ellipseHalf(rimRx, rimRy, rimCy, y)
    if (outerBase < 0) continue
    const outer = outerBase + (cellNoise(y, 7, 3) - 1) * 2
    const inner = ellipseHalf(innerRx, innerRy, rimCy, y)
    for (let x = MASSIF_CX - outer; x <= MASSIF_CX + outer; x++) {
      if (inner >= 0 && Math.abs(x - MASSIF_CX) <= inner) continue
      const p = (x - (MASSIF_CX - outer)) / Math.max(1, outer * 2)
      let ch: string
      if (y < rimCy - 6) ch = p < 0.3 ? 'A' : p < 0.65 ? 'S' : 's'
      else if (y < rimCy + 4) ch = p < 0.3 ? 'S' : p < 0.65 ? 's' : 'd'
      else ch = p < 0.4 ? 'd' : 'D'
      if (cellNoise(x, y, 17) === 0) ch = y < rimCy ? 'S' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }

  // Crater interior: a lit far wall, dark side walls, and a deep floor.
  for (let y = rimCy - innerRy; y <= rimCy + innerRy; y++) {
    const inner = ellipseHalf(innerRx, innerRy, rimCy, y)
    if (inner < 0) continue
    for (let x = MASSIF_CX - inner; x <= MASSIF_CX + inner; x++) {
      const dx = (x - MASSIF_CX) / innerRx
      const dy = (y - rimCy) / innerRy
      let ch = 'K'
      if (dy < -0.3) ch = 'k'
      if (Math.abs(dx) > 0.82) ch = 'k'
      if (dy > 0.55) ch = 'K'
      buildingSet(grid, x, y, ch)
    }
  }

  // Lava pool in the crater.
  const poolCy = 92
  const poolRx = 27
  const poolRy = 8
  for (let y = poolCy - poolRy; y <= poolCy + poolRy; y++) {
    const span = ellipseHalf(poolRx, poolRy, poolCy, y)
    if (span < 0) continue
    for (let x = MASSIF_CX - span; x <= MASSIF_CX + span; x++) {
      const dx = (x - MASSIF_CX) / poolRx
      const dy = (y - poolCy) / poolRy
      const d = dx * dx + dy * dy
      if (d > 0.92 && cellNoise(x, y, 4) === 0) continue
      let ch: string
      if (d > 0.86) ch = cellNoise(x, y, 3) === 0 ? 'c' : 'u'
      else if (d > 0.7) ch = 'r'
      else if (d > 0.52) ch = 'R'
      else if (d > 0.34) ch = 'e'
      else if (d > 0.16) ch = 'y'
      else ch = 'Y'
      const n = cellNoise(x, y, 11)
      if (n === 0) ch = 'E'
      if (n === 1 && d < 0.6) ch = 'y'
      if (n === 2 && d > 0.5) ch = 'R'
      buildingSet(grid, x, y, ch)
    }
  }

  // Cooled crust plates floating on the pool.
  volcanicCrustPlate(grid, 178, 88, 6, 2, 11)
  volcanicCrustPlate(grid, 206, 94, 5, 2, 23)
  volcanicCrustPlate(grid, 191, 84, 4, 1, 37)

  // Heat bloom on the inner wall just above the pool.
  for (let y = poolCy - poolRy - 2; y <= poolCy + poolRy + 2; y++) {
    for (let x = MASSIF_CX - poolRx - 2; x <= MASSIF_CX + poolRx + 2; x++) {
      const here = grid[y]?.[x]
      if (here !== 'K' && here !== 'k') continue
      const dx = (x - MASSIF_CX) / (poolRx + 2)
      const dy = (y - poolCy) / (poolRy + 2)
      if (dx * dx + dy * dy <= 1 && cellNoise(x, y, 6) === 0) buildingSet(grid, x, y, 'E')
    }
  }

  // A broad lava flow spills from the crater notch and runs to the base.
  const flow: ReadonlyArray<readonly [number, number]> = [
    [192, 104],
    [184, 132],
    [198, 160],
    [186, 190],
    [202, 220],
    [188, 252],
    [200, 284],
    [192, 314]
  ]
  for (let i = 0; i + 1 < flow.length; i++) {
    const a = flow[i]!
    const b = flow[i + 1]!
    const steps = Math.max(1, Math.abs(b[1] - a[1]))
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const y = Math.round(a[1] + (b[1] - a[1]) * t)
      const baseX = Math.round(a[0] + (b[0] - a[0]) * t)
      const x = baseX + cellNoise(baseX, y, 3) - 1
      const v = (y - 104) / 210
      const half = 2 + Math.round(v * 4) + (cellNoise(0, y, 3) - 1)
      for (let dx = -half; dx <= half; dx++) {
        const p = dx / Math.max(1, half)
        let ch: string
        if (Math.abs(p) > 0.78) ch = 'r'
        else if (Math.abs(p) > 0.5) ch = 'R'
        else if (Math.abs(p) > 0.24) ch = 'e'
        else ch = 'y'
        if (cellNoise(x + dx, y, 5) === 0) ch = 'Y'
        if (cellNoise(x + dx, y, 13) === 0) ch = 'c'
        buildingSet(grid, x + dx, y, ch)
      }
      buildingSet(grid, x - half - 1, y, 'c')
      buildingSet(grid, x + half + 1, y, 'c')
    }
  }

  // Glowing cracks branch off the flow and run down the flanks.
  const cracks: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[172, 110], [164, 128], [156, 146], [162, 164], [154, 182], [146, 200], [152, 220], [144, 240], [150, 258], [138, 278], [140, 296]],
    [[212, 110], [220, 128], [228, 148], [222, 166], [230, 184], [238, 202], [232, 222], [240, 240], [234, 260], [246, 278], [246, 298]],
    [[160, 132], [150, 152], [142, 172], [148, 192], [132, 212], [126, 232], [120, 250], [128, 270], [126, 290]],
    [[224, 132], [234, 152], [244, 172], [238, 192], [254, 212], [260, 232], [266, 252], [258, 272], [258, 292]],
    [[190, 180], [182, 186], [176, 190], [170, 198], [166, 204]],
    [[196, 240], [204, 246], [210, 250], [216, 258], [220, 264]]
  ]
  for (const crack of cracks) volcanicCrack(grid, crack, 'e')

  // Lava feet where the cracks reach the base.
  const feet: ReadonlyArray<readonly [number, number, number]> = [
    [140, 300, 8],
    [246, 302, 8],
    [126, 294, 7],
    [258, 296, 7],
    [196, 316, 10]
  ]
  for (const [fx, fy, fr] of feet) {
    volcanicEllipse(grid, fx, fy, fr, 3, 'R')
    volcanicEllipse(grid, fx, fy, Math.max(2, fr - 3), 2, 'e')
    volcanicEllipse(grid, fx - 1, fy, Math.max(1, fr - 5), 1, 'y')
  }

  // Base rubble.
  const rubble: ReadonlyArray<readonly [number, number, number, number]> = [
    [18, 312, 10, 6],
    [38, 316, 9, 5],
    [60, 312, 7, 4],
    [84, 316, 8, 4],
    [108, 314, 6, 3],
    [128, 318, 5, 3],
    [264, 318, 6, 3],
    [286, 314, 7, 4],
    [310, 316, 8, 4],
    [334, 312, 9, 5],
    [356, 316, 8, 4],
    [372, 312, 8, 5]
  ]
  for (const [bx, by, brx, bry] of rubble) volcanicBoulder(grid, bx, by, brx, bry, bx)

  outlineSilhouette(grid)

  // Keep the base row as dark ground rather than an outline.
  for (let x = 0; x < MASSIF_W; x++) {
    if (grid[MASSIF_BASE_Y]?.[x] !== '.') {
      buildingSet(grid, x, MASSIF_BASE_Y, cellNoise(x, 0, 2) === 0 ? 'd' : 'D')
    }
  }

  // Ash plume hints, drawn after the outline so they stay soft.
  const plume: ReadonlyArray<readonly [number, number, number, number]> = [
    [194, 44, 10, 6],
    [204, 32, 12, 6],
    [218, 20, 14, 6],
    [236, 8, 12, 5]
  ]
  for (const [px, py, prx, pry] of plume) {
    for (let y = py - pry; y <= py + pry; y++) {
      for (let x = px - prx; x <= px + prx; x++) {
        const dx = (x - px) / prx
        const dy = (y - py) / pry
        if (dx * dx + dy * dy > 1) continue
        if (cellNoise(x, y, 5) < 2) continue
        buildingSet(grid, x, y, dx + dy < -0.3 ? 'M' : 'm')
      }
    }
  }
  for (let y = 32; y <= 58; y++) {
    const x = 190 + Math.round(Math.sin(y / 6) * 2)
    if (cellNoise(x, y, 3) !== 0) {
      buildingSet(grid, x, y, 'm')
      if (cellNoise(x, y, 4) === 0) buildingSet(grid, x + 1, y, 'M')
    }
  }

  return grid.map((row) => row.join(''))
}

const VOLCANO_MASSIF: PixelFrame = composeVolcanoMassif()

/* ------------------------------------------------------------------ */
/* basaltColumnA/B/C 32x64                                             */
/* ------------------------------------------------------------------ */

function drawBasaltColumn(
  grid: string[][],
  cx: number,
  topY: number,
  halfW: number,
  baseY: number,
  broken: boolean
): void {
  const left = cx - halfW
  const right = cx + halfW
  const bodyTop = topY + (broken ? 2 : 6)

  for (let y = bodyTop; y <= baseY; y++) {
    for (let x = left; x <= right; x++) {
      const p = (x - left) / Math.max(1, right - left)
      let ch: string
      if (p < 0.16) ch = 'S'
      else if (p < 0.34) ch = 's'
      else if (p < 0.68) ch = 's'
      else if (p < 0.88) ch = 'd'
      else ch = 'D'
      if (x === left + 2) ch = 'A'
      if (x === right - 2) ch = 'd'
      if ((y + cx * 3) % 19 === 0) ch = p < 0.4 ? 's' : 'D'
      if (cellNoise(x, y, 29) === 0) ch = p < 0.3 ? 'S' : 'd'
      buildingSet(grid, x, y, ch)
    }
  }

  if (!broken) {
    const hex: ReadonlyArray<readonly [number, number]> = [
      [cx, topY],
      [right, topY + 4],
      [right, topY + 9],
      [cx, topY + 13],
      [left, topY + 9],
      [left, topY + 4]
    ]
    volcanicPolygon(grid, hex, 's')
    volcanicPolygon(grid, [[cx, topY], [left, topY + 4], [left, topY + 9], [cx, topY + 13]], 'S')
    volcanicPolygon(grid, [[cx, topY], [right, topY + 4], [right, topY + 9], [cx, topY + 13]], 'd')
    volcanicLine(grid, left, topY + 4, cx, topY, 'A')
    volcanicLine(grid, cx, topY, right, topY + 4, 's')
    volcanicLine(grid, left, topY + 9, cx, topY + 13, 'D')
    volcanicLine(grid, cx, topY + 13, right, topY + 9, 'D')
    volcanicEllipse(grid, cx, topY + 7, Math.max(1, halfW - 4), 2, 'd')
  } else {
    for (let x = left; x <= right; x++) {
      const crown = topY + cellNoise(x, cx, 3)
      const p = (x - left) / Math.max(1, right - left)
      for (let y = crown; y <= bodyTop + 2; y++) {
        buildingSet(grid, x, y, p < 0.4 ? 'S' : p < 0.75 ? 's' : 'd')
      }
      buildingSet(grid, x, crown, 'A')
    }
  }
}

function composeBasaltColumn(variant: 'A' | 'B' | 'C'): PixelFrame {
  const grid = emptyBuildingGrid(32, 64)
  if (variant === 'A') {
    drawBasaltColumn(grid, 16, 4, 9, 63, false)
  } else if (variant === 'B') {
    drawBasaltColumn(grid, 8, 18, 5, 63, false)
    drawBasaltColumn(grid, 23, 6, 6, 63, false)
    for (let y = 58; y <= 63; y++) {
      for (let x = 2; x <= 30; x++) {
        if (grid[y]?.[x] === '.') buildingSet(grid, x, y, y < 61 ? 'd' : 'D')
      }
    }
  } else {
    drawBasaltColumn(grid, 17, 10, 8, 63, true)
    drawBasaltColumn(grid, 5, 38, 4, 63, true)
    volcanicJaggedLine(grid, [[17, 14], [15, 26], [18, 38], [16, 50], [17, 62]], 'k')
  }

  outlineSilhouette(grid)
  for (let x = 0; x < 32; x++) {
    if (grid[63]?.[x] !== '.') buildingSet(grid, x, 63, cellNoise(x, 0, 2) === 0 ? 'd' : 'D')
  }
  return grid.map((row) => row.join(''))
}

const BASALT_COLUMN_A: PixelFrame = composeBasaltColumn('A')
const BASALT_COLUMN_B: PixelFrame = composeBasaltColumn('B')
const BASALT_COLUMN_C: PixelFrame = composeBasaltColumn('C')

/* ------------------------------------------------------------------ */
/* lavaPool 128x96, 3 frames                                           */
/* ------------------------------------------------------------------ */

function composeLavaPool(frame: number): PixelFrame {
  const W = 128
  const H = 96
  const grid = emptyBuildingGrid(W, H)
  const cx = 64
  const cy = 52
  const rx = 58
  const ry = 42

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rx
      const dy = (y - cy) / ry
      const angle = Math.atan2(dy, dx)
      const wobble =
        (cellNoise(x, y, 9) - 4) * 0.045 +
        Math.sin(angle * 5 + 1.3) * 0.035 +
        Math.sin(angle * 3 - 0.7) * 0.025
      const d = dx * dx + dy * dy
      if (d > 1 + wobble) continue
      let ch: string
      if (d > 0.86) {
        ch = dx + dy < -0.2 ? 'u' : dx + dy > 0.4 ? 'c' : 'C'
        if (cellNoise(x, y, 7) === 0) ch = 'c'
      } else {
        if (d > 0.7) ch = 'r'
        else if (d > 0.5) ch = 'R'
        else ch = 'e'
        const vein1 = Math.sin(x * 0.18 + y * 0.1 + Math.sin(y * 0.08 + frame) * 2.4 + frame * 0.9)
        const vein2 = Math.sin(x * 0.1 - y * 0.22 + Math.cos(x * 0.07) * 2.0 - frame * 0.7)
        if (vein1 > 0.72) ch = 'y'
        if (vein1 > 0.94) ch = 'Y'
        if (vein2 > 0.82) ch = 'E'
        if (vein2 > 0.97) ch = 'y'
        if (vein1 < -0.7) ch = 'R'
        if (vein2 < -0.8) ch = 'r'
        if (cellNoise(x, y, 17) === 0) ch = 'E'
      }
      buildingSet(grid, x, y, ch)
    }
  }

  // Cooled crust plates, fixed across frames.
  volcanicCrustPlate(grid, 38, 34, 11, 4, 11)
  volcanicCrustPlate(grid, 88, 42, 9, 3, 23)
  volcanicCrustPlate(grid, 60, 70, 13, 4, 37)
  volcanicCrustPlate(grid, 102, 68, 7, 3, 41)
  volcanicCrustPlate(grid, 24, 58, 7, 3, 53)

  // Bubbles surface in different places each frame.
  const bubbleSets: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
    [[46, 50, 6], [78, 60, 5], [96, 46, 4], [32, 42, 3], [66, 38, 3]],
    [[54, 44, 5], [70, 66, 6], [90, 52, 5], [38, 58, 4], [104, 62, 3]],
    [[42, 58, 6], [82, 44, 5], [62, 62, 4], [100, 58, 4], [28, 48, 3]]
  ]
  for (const [bx, by, br] of bubbleSets[frame]!) {
    volcanicEllipse(grid, bx, by, br + 2, br + 1, 'r')
    volcanicEllipse(grid, bx, by, br + 1, br, 'R')
    volcanicEllipse(grid, bx, by, br, Math.max(1, br - 1), 'E')
    volcanicEllipse(grid, bx, by, Math.max(1, br - 1), Math.max(1, br - 2), 'y')
    buildingSet(grid, bx - 1, by - 1, 'Y')
    buildingSet(grid, bx + br - 1, by + br - 2, 'r')
  }

  outlineSilhouette(grid)

  // The pool's lowest row is its base line.
  for (let x = 0; x < W; x++) {
    const here = grid[95]?.[x]
    if (here === undefined || here === '.') continue
    buildingSet(grid, x, 95, cellNoise(x, 0, 3) === 0 ? 'c' : 'C')
  }
  return grid.map((row) => row.join(''))
}

const LAVA_POOL_FRAMES: readonly PixelFrame[] = [
  composeLavaPool(0),
  composeLavaPool(1),
  composeLavaPool(2)
]

/* ------------------------------------------------------------------ */
/* emberVent 32x32, 3 frames                                           */
/* ------------------------------------------------------------------ */

function composeEmberVent(frame: number): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  for (let y = 18; y <= 31; y++) {
    const t = (y - 18) / 13
    const half = Math.round(4 + 10 * Math.pow(t, 0.7))
    for (let x = 16 - half; x <= 16 + half; x++) {
      const p = (x - (16 - half)) / Math.max(1, half * 2)
      let ch: string
      if (p < 0.2) ch = 'S'
      else if (p < 0.45) ch = 's'
      else if (p < 0.75) ch = 'd'
      else ch = 'D'
      if (y < 21 && p < 0.5) ch = 'A'
      if (cellNoise(x, y, 13) === 0) ch = p < 0.4 ? 's' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }

  const glow = ['r', 'e', 'y'][frame] ?? 'e'
  for (let y = 21; y <= 30; y++) {
    const half = y < 24 ? 1 : 2
    for (let x = 16 - half; x <= 16 + half; x++) {
      buildingSet(grid, x, y, x === 16 ? glow : 'R')
    }
  }
  // A warm halo around the fissure.
  for (let y = 21; y <= 30; y++) {
    const half = y < 24 ? 1 : 2
    for (let x = 16 - half - 1; x <= 16 + half + 1; x++) {
      const here = grid[y]?.[x]
      if (here === 'd' || here === 'D') buildingSet(grid, x, y, 'r')
    }
  }

  outlineSilhouette(grid)
  for (let x = 0; x < 32; x++) {
    if (grid[31]?.[x] !== '.') buildingSet(grid, x, 31, 'D')
  }

  // Embers rise after the outline so they stay bright.
  const embers: ReadonlyArray<ReadonlyArray<readonly [number, number, string]>> = [
    [[14, 17, 'y'], [19, 14, 'e'], [16, 10, 'R']],
    [[13, 15, 'Y'], [18, 11, 'y'], [21, 7, 'e'], [15, 6, 'R']],
    [[17, 16, 'y'], [21, 12, 'e'], [24, 8, 'R'], [20, 4, 'y']]
  ]
  for (const [ex, ey, ec] of embers[frame]!) buildingSet(grid, ex, ey, ec)
  return grid.map((row) => row.join(''))
}

const EMBER_VENT_FRAMES: readonly PixelFrame[] = [
  composeEmberVent(0),
  composeEmberVent(1),
  composeEmberVent(2)
]

/* ------------------------------------------------------------------ */
/* burntTree 64x96, 2 frames                                           */
/* ------------------------------------------------------------------ */

function composeBurntTree(frame: number): PixelFrame {
  const W = 64
  const H = 96
  const grid = emptyBuildingGrid(W, H)

  // Root flare and char mound.
  volcanicEllipse(grid, 32, 92, 16, 5, 'D')
  volcanicEllipse(grid, 32, 91, 12, 4, 'd')

  // Tapered, slightly leaning trunk.
  for (let y = 24; y <= 94; y++) {
    const t = (y - 24) / 70
    const half = Math.round(2 + 4 * t)
    const cx = 32 + Math.round((1 - t) * 2)
    for (let x = cx - half; x <= cx + half; x++) {
      const p = (x - (cx - half)) / Math.max(1, half * 2)
      let ch: string
      if (p < 0.25) ch = 'd'
      else if (p < 0.6) ch = 'D'
      else ch = 'k'
      if (p < 0.12) ch = 'G'
      if (cellNoise(x, y, 17) === 0) ch = p < 0.4 ? 'D' : 'k'
      buildingSet(grid, x, y, ch)
    }
  }

  // Bare branches.
  const branches: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[32, 58], [24, 48], [14, 40], [8, 34]],
    [[34, 50], [42, 40], [50, 32], [56, 26]],
    [[32, 40], [24, 30], [18, 24]],
    [[33, 34], [38, 26], [42, 20]]
  ]
  for (const branch of branches) {
    for (let i = 0; i + 1 < branch.length; i++) {
      const a = branch[i]!
      const b = branch[i + 1]!
      const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const x = Math.round(a[0] + (b[0] - a[0]) * t)
        const y = Math.round(a[1] + (b[1] - a[1]) * t)
        const thick = t < 0.5 ? 2 : 1
        for (let dx = -thick; dx <= thick; dx++) {
          let ch = dx < 0 ? 'd' : dx === 0 ? 'D' : 'k'
          if (dx < 0 && cellNoise(x + dx, y, 5) === 0) ch = 'G'
          buildingSet(grid, x + dx, y, ch)
        }
      }
    }
  }

  // Faint ember cracks; frame 2 burns brighter.
  const glow = frame === 0 ? ['r', 'R'] : ['R', 'e']
  const cracks: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[30, 88], [33, 82], [31, 76], [34, 70]],
    [[36, 66], [33, 60], [35, 54]],
    [[28, 80], [26, 74], [28, 68]]
  ]
  for (const crack of cracks) {
    for (let i = 0; i + 1 < crack.length; i++) {
      const a = crack[i]!
      const b = crack[i + 1]!
      const steps = Math.max(1, Math.abs(b[1] - a[1]))
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const x = Math.round(a[0] + (b[0] - a[0]) * t)
        const y = Math.round(a[1] + (b[1] - a[1]) * t)
        buildingSet(grid, x, y, glow[1]!)
        if (cellNoise(x, y, 4) === 0) buildingSet(grid, x, y, glow[0]!)
        for (const [hx, hy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
          const here = grid[hy]?.[hx]
          if (here === 'D' || here === 'd' || here === 'k') buildingSet(grid, hx, hy, glow[0]!)
        }
        if (frame === 1 && cellNoise(x, y, 7) === 0) buildingSet(grid, x, y, 'y')
      }
    }
  }

  // Embers smoulder in the root flare.
  for (let x = 24; x <= 40; x++) {
    if (cellNoise(x, 90, 5) === 0) buildingSet(grid, x, 90, frame === 0 ? 'R' : 'e')
    if (cellNoise(x, 91, 7) === 0) buildingSet(grid, x, 91, frame === 0 ? 'r' : 'R')
  }

  outlineSilhouette(grid)
  for (let x = 0; x < W; x++) {
    if (grid[95]?.[x] !== '.') buildingSet(grid, x, 95, 'D')
  }

  const embers: ReadonlyArray<ReadonlyArray<readonly [number, number, string]>> = [
    [[40, 44, 'e'], [22, 36, 'R'], [46, 20, 'r']],
    [[42, 38, 'y'], [20, 30, 'e'], [48, 16, 'R'], [36, 12, 'r']]
  ]
  for (const [ex, ey, ec] of embers[frame]!) buildingSet(grid, ex, ey, ec)
  return grid.map((row) => row.join(''))
}

const BURNT_TREE_FRAMES: readonly PixelFrame[] = [composeBurntTree(0), composeBurntTree(1)]

/* ------------------------------------------------------------------ */
/* ashMound 32x32                                                      */
/* ------------------------------------------------------------------ */

function composeAshMound(): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  for (let y = 16; y <= 31; y++) {
    const t = (y - 16) / 15
    const half = Math.round(4 + 12 * Math.pow(t, 0.65))
    for (let x = 16 - half; x <= 16 + half; x++) {
      const p = (x - (16 - half)) / Math.max(1, half * 2)
      let ch: string
      if (p < 0.22) ch = 'I'
      else if (p < 0.45) ch = 'H'
      else if (p < 0.72) ch = 'G'
      else ch = 'a'
      if (y > 26 && p > 0.5) ch = 'a'
      if (cellNoise(x, y, 11) === 0) ch = p < 0.4 ? 'H' : 'a'
      buildingSet(grid, x, y, ch)
    }
  }

  volcanicEllipse(grid, 14, 18, 3, 1, 'G')
  buildingSet(grid, 13, 18, 'H')
  volcanicJaggedLine(grid, [[20, 20], [22, 25], [21, 30]], 'a')
  volcanicJaggedLine(grid, [[11, 22], [10, 27], [11, 31]], 'G')

  outlineSilhouette(grid)
  for (let x = 0; x < 32; x++) {
    if (grid[31]?.[x] !== '.') buildingSet(grid, x, 31, 'a')
  }
  return grid.map((row) => row.join(''))
}

const ASH_MOUND: PixelFrame = composeAshMound()

/* ------------------------------------------------------------------ */
/* volcanicRock 32x32                                                  */
/* ------------------------------------------------------------------ */

function composeVolcanicRock(): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  const rock: ReadonlyArray<readonly [number, number]> = [
    [4, 32],
    [6, 18],
    [11, 10],
    [18, 7],
    [25, 11],
    [29, 19],
    [28, 32]
  ]
  volcanicPolygon(grid, rock, 'd')
  volcanicPolygon(grid, [[6, 18], [11, 10], [18, 7], [16, 15], [9, 20]], 'S')
  volcanicPolygon(grid, [[11, 10], [18, 7], [20, 13], [16, 15]], 'A')
  volcanicPolygon(grid, [[16, 15], [20, 13], [25, 11], [29, 19], [28, 31], [18, 30]], 'D')

  volcanicJaggedLine(grid, [[20, 16], [22, 21], [21, 26]], 'r')
  volcanicJaggedLine(grid, [[20, 17], [21, 21], [21, 25]], 'R')
  buildingSet(grid, 21, 22, 'e')
  buildingSet(grid, 21, 23, 'y')
  buildingSet(grid, 22, 24, 'e')

  outlineSilhouette(grid)
  for (let x = 0; x < 32; x++) {
    if (grid[31]?.[x] !== '.') buildingSet(grid, x, 31, 'D')
  }
  return grid.map((row) => row.join(''))
}

const VOLCANIC_ROCK: PixelFrame = composeVolcanicRock()

/* ------------------------------------------------------------------ */
/* lavaFall 32x64, 2 frames                                            */
/* ------------------------------------------------------------------ */

function composeLavaFall(frame: number): PixelFrame {
  const W = 32
  const H = 64
  const grid = emptyBuildingGrid(W, H)

  // Cliff shoulders.
  for (let y = 0; y <= 63; y++) {
    for (let x = 0; x <= 5; x++) {
      let ch = x < 2 ? 'S' : x < 4 ? 's' : 'd'
      if (y < 8) ch = x < 2 ? 'A' : x < 4 ? 'S' : 's'
      if (cellNoise(x, y, 17) === 0) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
    for (let x = 26; x <= 31; x++) {
      let ch = x < 28 ? 'd' : x < 30 ? 'D' : 'k'
      if (y < 8) ch = x < 28 ? 's' : x < 30 ? 'd' : 'D'
      if (cellNoise(x, y, 19) === 0) ch = 'k'
      buildingSet(grid, x, y, ch)
    }
  }

  // Rock lip across the top, notched where the lava spills.
  for (let y = 0; y <= 7; y++) {
    for (let x = 0; x <= 31; x++) {
      if (x >= 10 && x <= 21 && y >= 4) continue
      let ch = y < 3 ? 'S' : y < 5 ? 's' : 'd'
      if (x > 24) ch = 'D'
      buildingSet(grid, x, y, ch)
    }
  }

  // Lava channel.
  for (let y = 4; y <= 63; y++) {
    const wobble = Math.round(Math.sin((y + frame * 3) / 5) * 1.2)
    const left = 10 + wobble
    const right = 21 + wobble
    for (let x = left; x <= right; x++) {
      const p = (x - left) / Math.max(1, right - left)
      let ch: string
      if (p < 0.18) ch = 'R'
      else if (p < 0.4) ch = 'e'
      else if (p < 0.62) ch = 'E'
      else if (p < 0.82) ch = 'y'
      else ch = 'Y'
      const streak = cellNoise(x, y + frame * 5, 7)
      if (streak === 0) ch = p < 0.5 ? 'y' : 'Y'
      if (streak === 1) ch = p < 0.5 ? 'e' : 'E'
      if (cellNoise(x, y + frame * 3, 11) === 0) ch = 'c'
      buildingSet(grid, x, y, ch)
    }
    buildingSet(grid, left - 1, y, 'r')
    buildingSet(grid, right + 1, y, 'r')
  }

  // Shadow under the rock lip where the lava emerges.
  for (let x = 10; x <= 21; x++) {
    if (x < 13 || x > 18) {
      buildingSet(grid, x, 4, 'c')
      buildingSet(grid, x, 5, 'C')
    }
  }

  // Splash at the base.
  for (let y = 56; y <= 63; y++) {
    const t = (y - 56) / 7
    const half = Math.round(6 + 8 * t)
    for (let x = 16 - half; x <= 16 + half; x++) {
      const p = (x - (16 - half)) / Math.max(1, half * 2)
      let ch = p < 0.3 ? 'E' : p < 0.6 ? 'y' : 'Y'
      if (cellNoise(x, y + frame * 3, 6) === 0) ch = 'R'
      buildingSet(grid, x, y, ch)
    }
  }

  const drops: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[7, 54], [25, 52], [4, 58]],
    [[6, 50], [26, 56], [3, 55]]
  ]
  for (const [dx, dy] of drops[frame]!) {
    buildingSet(grid, dx, dy, 'y')
    buildingSet(grid, dx, dy + 1, 'E')
  }

  outlineSilhouette(grid)
  for (let x = 0; x < W; x++) {
    if (grid[63]?.[x] === '.') continue
    buildingSet(grid, x, 63, x >= 2 && x <= 30 ? 'Y' : 'D')
  }
  return grid.map((row) => row.join(''))
}

const LAVA_FALL_FRAMES: readonly PixelFrame[] = [composeLavaFall(0), composeLavaFall(1)]

/* ------------------------------------------------------------------ */
/* steamVent 32x32, 2 frames                                           */
/* ------------------------------------------------------------------ */

function composeSteamVent(frame: number): PixelFrame {
  const grid = emptyBuildingGrid(32, 32)

  for (let y = 20; y <= 31; y++) {
    const t = (y - 20) / 11
    const half = Math.round(5 + 9 * Math.pow(t, 0.7))
    for (let x = 16 - half; x <= 16 + half; x++) {
      const p = (x - (16 - half)) / Math.max(1, half * 2)
      let ch: string
      if (p < 0.2) ch = 'S'
      else if (p < 0.45) ch = 's'
      else if (p < 0.75) ch = 'd'
      else ch = 'D'
      if (y < 23 && p < 0.5) ch = 'A'
      if (cellNoise(x, y, 13) === 0) ch = p < 0.4 ? 's' : 'D'
      buildingSet(grid, x, y, ch)
    }
  }

  volcanicEllipse(grid, 16, 22, 4, 2, 'K')
  volcanicEllipse(grid, 16, 21, 3, 1, 'k')

  outlineSilhouette(grid)
  for (let x = 0; x < 32; x++) {
    if (grid[31]?.[x] !== '.') buildingSet(grid, x, 31, 'D')
  }

  // Steam, drawn after the outline so it stays soft.
  const puffs: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number]>> = [
    [[15, 16, 5, 4], [13, 9, 6, 4], [17, 3, 5, 3]],
    [[17, 14, 5, 4], [19, 7, 6, 4], [15, 2, 5, 3]]
  ]
  for (const [px, py, prx, pry] of puffs[frame]!) {
    for (let y = py - pry; y <= py + pry; y++) {
      for (let x = px - prx; x <= px + prx; x++) {
        const dx = (x - px) / prx
        const dy = (y - py) / pry
        if (dx * dx + dy * dy > 1) continue
        if (cellNoise(x, y + frame * 5, 4) === 0) continue
        const ch = dx + dy < -0.2 ? 'N' : dx + dy < 0.3 ? 'n' : 'M'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  return grid.map((row) => row.join(''))
}

const STEAM_VENT_FRAMES: readonly PixelFrame[] = [composeSteamVent(0), composeSteamVent(1)]

/* ------------------------------------------------------------------ */
/* Volcanic bank                                                       */
/* ------------------------------------------------------------------ */

export const volcanicSprites: Record<string, PixelSprite> = {
  volcanoMassif: { palette: VOLCANIC_PALETTE, frames: [VOLCANO_MASSIF], frameMs: 1000 },
  basaltColumnA: { palette: VOLCANIC_PALETTE, frames: [BASALT_COLUMN_A], frameMs: 1000 },
  basaltColumnB: { palette: VOLCANIC_PALETTE, frames: [BASALT_COLUMN_B], frameMs: 1000 },
  basaltColumnC: { palette: VOLCANIC_PALETTE, frames: [BASALT_COLUMN_C], frameMs: 1000 },
  lavaPool: { palette: VOLCANIC_PALETTE, frames: LAVA_POOL_FRAMES, frameMs: 260 },
  emberVent: { palette: VOLCANIC_PALETTE, frames: EMBER_VENT_FRAMES, frameMs: 320 },
  burntTree: { palette: VOLCANIC_PALETTE, frames: BURNT_TREE_FRAMES, frameMs: 700 },
  ashMound: { palette: VOLCANIC_PALETTE, frames: [ASH_MOUND], frameMs: 1000 },
  volcanicRock: { palette: VOLCANIC_PALETTE, frames: [VOLCANIC_ROCK], frameMs: 1000 },
  lavaFall: { palette: VOLCANIC_PALETTE, frames: LAVA_FALL_FRAMES, frameMs: 240 },
  steamVent: { palette: VOLCANIC_PALETTE, frames: STEAM_VENT_FRAMES, frameMs: 520 }
}
