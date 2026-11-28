/**
 * Blossom Grove props and wildlife for the south continent.
 *
 * Five sprites, each authored at native pixel resolution:
 *
 * - `cherryTree`   32x32, two sway frames. A broad soft-pink canopy with
 *   cream highlights on the sun edge, fresh-green leaf clusters, a dark
 *   forked trunk, and loose petals drifting below the crown. The second
 *   frame shears the crown one pixel right and drops the petals.
 * - `teaHouse`     96x96 (3x3 footprint), one frame. A small wooden tea
 *   house composed at native resolution: a curved hip roof with upturned
 *   eaves and shingle courses, a timber-framed cream wall, a round glowing
 *   window with a cross lattice, a sliding shoji door under a noren, a
 *   stone step and foundation, and a blossom branch across the left wall.
 * - `stoneLantern` 32x32, two glow frames. A mossy stone lantern with a
 *   stepped plinth, a boxy light chamber, a curved cap, and a finial. The
 *   second frame brightens the window and adds a warm halo.
 * - `blossomArch`  32x32, one frame. A timber arch braided with pink
 *   blossom clusters, cream centers, and a few green leaves.
 * - `bunny`        32x32, four hop frames. A top-down cream bunny with
 *   pink inner ears, dark eyes, a white tail, and four paws. The cycle
 *   crouches with ears up, launches with ears swept back, stretches in
 *   the air, then lands with ears up and legs splayed.
 *
 * Palettes: 14 colors for the cherry tree, 16 for the tea house, 13 for
 * the stone lantern, 11 for the blossom arch, and 9 for the bunny. All
 * five stay inside the soft-pink, cream, and fresh-green family.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - The bank shares one near-black plum outline (#2a2431), light from the
 *   top left, and shade piling into the bottom right.
 * - `frameMs` is how long one frame is held before advancing.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingRun, buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Cherry tree                                                        */
/* ------------------------------------------------------------------ */

const CHERRY_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  P: '#ffd3e2', // blossom light
  p: '#f4a8c4', // blossom base
  d: '#d97ba3', // blossom shade
  D: '#b25a82', // blossom deep
  c: '#fff1e0', // cream highlight
  t: '#a06a4a', // trunk light
  T: '#7a4a34', // trunk base
  k: '#55352a', // trunk dark
  g: '#7fc98a', // leaf light
  G: '#5aa86a', // leaf base
  f: '#ffb8d0', // falling petal
  s: '#2c4a36', // ground shadow
  h: '#8a5a34', // branch bark
}

/** 32x32 cherry tree, calm frame: crown centred, petals just released. */
const CHERRY_CALM: PixelFrame = [
  '................................',
  '................................',
  '............oooooooo............',
  '..........ooccPPppppoo..........',
  '.........occPPPPppppppdo........',
  '........occPgPPpppppppddo.......',
  '.......occPPPPPPppppGpppddo.....',
  '......occgPPPPPpppppppppddo.....',
  '.....occPPPPPPPpppppppGpddo.....',
  '....occPgPPPPPPppppppppppddo....',
  '....occPPPPPPPPpppppppppGDDdo...',
  '....occPgPPPPPPpppppppppdDDdo...',
  '....occPPPPPPPPpppppppppdGDdo...',
  '.....occPgPPPPPpppppppppdDDdo...',
  '......occPPPPPPpppppppdDGdo.....',
  '.......occgPPPPppppppdDDdo......',
  '........occPPPPpppppdDDGo.......',
  '....f....ocgPPPppppdDDdo........',
  '.........occPPtTkkppdDo.....f...',
  '..........oopptTkkpdDo..........',
  '..............tTkkh.............',
  '..............tTkk.h....f.......',
  '.............tTTkkk.h...........',
  '..............tTkk..h...........',
  '..............tTkk.........f....',
  '..............tTkk..............',
  '..............tTkk...f..........',
  '..............tTkk..............',
  '.............tTTkkk.......f.....',
  '............tTTTkkkk............',
  '.....ssssssssssssssssssssss.....',
  '....ssssssssssssssssssssssss....',
]

/** 32x32 cherry tree, sway frame: crown one pixel right, petals lower. */
const CHERRY_SWAY: PixelFrame = [
  '................................',
  '................................',
  '............oooooooo............',
  '...........ooccPPppppoo.........',
  '..........occPPPPppppppdo.......',
  '.........occgPPPpppppppddo......',
  '........occPPPPPPpppGppppddo....',
  '.......ocgPPPPPPpppppppppddo....',
  '......occPPPPPPPppppppGppddo....',
  '.....occgPPPPPPPppppppppppddo...',
  '.....occPPPPPPPPppppppppGdDDdo..',
  '.....occgPPPPPPPpppppppppdDDdo..',
  '.....occPPPPPPPPpppppppppGDDdo..',
  '......occgPPPPPPpppppppppdDDdo..',
  '.......occPPPPPPpppppppdGDdo....',
  '........ocgPPPPPppppppdDDdo.....',
  '.........occPPPPpppppdDGdo......',
  '..........ogcPPPppppdDDdo.......',
  '....f.....occPPtTkkppdDo........',
  '..........oopptTkkpdDo......f...',
  '..............tTkkh.............',
  '..............tTkk.h............',
  '.............tTTkkk.h...........',
  '..............tTkk..h...f.......',
  '..............tTkk..............',
  '..............tTkk..............',
  '..............tTkk.........f....',
  '..............tTkk..............',
  '.............tTTkkk..f..........',
  '............tTTTkkkk.....f......',
  '.....ssssssssssssssssssssss.....',
  '....ssssssssssssssssssssssss....',
]

/* ------------------------------------------------------------------ */
/* Tea house                                                          */
/* ------------------------------------------------------------------ */

const TEA_HOUSE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  R: '#b07a4a', // roof light
  r: '#8a5a3a', // roof base
  q: '#5e3a22', // roof dark
  W: '#f7e8c8', // wall light
  w: '#e8d3ae', // wall base
  v: '#c9b28e', // wall shade
  T: '#a06a42', // timber light
  t: '#7a4a2e', // timber
  u: '#5a3420', // timber shade
  Y: '#ffe9b3', // window bright
  y: '#ffd98c', // window glow
  n: '#3a2a28', // dark opening
  p: '#f4a8c4', // blossom pink
  g: '#6fbf7f', // leaf green
  s: '#2c4a36', // ground shadow
}

/**
 * 96x96 tea house, composed at native resolution. The roof is a curved
 * hip: the ridge sits high at the centre, the eave line sweeps up toward
 * the corners, and the shingle courses follow the local roof height. The
 * wall below is timber-framed cream plaster with a round glowing window
 * on the left and a sliding shoji door on the right. A blossom branch
 * leans across the left wall and drops petals onto the stone footing.
 */
function composeTeaHouse(): PixelFrame {
  const W = 96
  const H = 96
  const grid = emptyBuildingGrid(W, H)
  const mid = 48

  // ---- Curved hip roof: ridge, flared slopes, upturned eave corners.
  const roofTop = 6
  const ridgeHalf = 14
  const eaveHalf = 46
  const eaveY = 38
  const cornerLift = 7
  const hipDrop = eaveY - roofTop

  for (let x = mid - eaveHalf; x <= mid + eaveHalf - 1; x++) {
    const dx = Math.abs(x - mid + 0.5)
    const t = Math.min(1, dx / eaveHalf)
    const bottom = eaveY - Math.round(cornerLift * Math.pow(t, 4))
    const top =
      dx <= ridgeHalf
        ? roofTop
        : roofTop + Math.round((dx - ridgeHalf) * (hipDrop / (eaveHalf - ridgeHalf)))
    if (top > bottom) continue
    for (let y = top; y <= bottom; y++) {
      const course = Math.floor((y - top) / 4)
      const inCourse = (y - top) % 4
      let ch = inCourse === 0 ? 'R' : inCourse === 3 ? 'q' : 'r'
      if (cellNoise(x, y, 37) === 0) ch = x < mid ? 'R' : 'q'
      buildingSet(grid, x, y, ch)
      if (inCourse === 0 && (x + course * 3) % 6 === 0) buildingSet(grid, x, y, 'q')
    }
    // Dark eave underside, two rows deep.
    buildingSet(grid, x, bottom, 'q')
    buildingSet(grid, x, bottom - 1, 'q')
  }
  // Ridge cap and its end caps.
  buildingRun(grid, mid - ridgeHalf - 1, mid + ridgeHalf, roofTop, 'R')
  buildingRun(grid, mid - ridgeHalf - 1, mid + ridgeHalf, roofTop + 1, 'r')
  for (const ex of [mid - ridgeHalf - 2, mid + ridgeHalf + 1]) {
    buildingSet(grid, ex, roofTop, 'T')
    buildingSet(grid, ex, roofTop + 1, 't')
  }
  // Small finial astride the ridge centre.
  buildingRun(grid, mid - 2, mid + 1, roofTop - 2, 'T')
  buildingRun(grid, mid - 2, mid + 1, roofTop - 1, 't')

  // ---- Eave shadow over the wall head.
  for (let y = 39; y <= 41; y++) {
    buildingRun(grid, 10, 85, y, y === 41 ? 'q' : 'u')
  }

  // ---- Wall: timber top plate, cream plaster courses, corner posts.
  const wallTop = 40
  const wallBottom = 86
  const wallL = 12
  const wallR = 83
  for (let y = wallTop; y < wallTop + 3; y++) {
    buildingRun(grid, wallL, wallR, y, y === wallTop ? 'T' : 't')
  }
  for (let y = wallTop + 3; y < wallBottom; y++) {
    const inCourse = (y - wallTop - 3) % 5
    for (let x = wallL; x <= wallR; x++) {
      let ch = inCourse === 0 ? 'W' : inCourse === 4 ? 'v' : 'w'
      if (cellNoise(x, y, 53) === 0) ch = 'v'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = wallTop; y < wallBottom; y++) {
    for (let x = wallL; x < wallL + 4; x++) {
      buildingSet(grid, x, y, x === wallL ? 'T' : x === wallL + 3 ? 'u' : 't')
    }
    for (let x = wallR - 3; x <= wallR; x++) {
      buildingSet(grid, x, y, x === wallR - 3 ? 'T' : x === wallR ? 'u' : 't')
    }
  }
  // Bottom sill.
  for (let y = wallBottom - 3; y < wallBottom; y++) {
    buildingRun(grid, wallL, wallR, y, y === wallBottom - 3 ? 'T' : 't')
  }

  // ---- Round window: timber ring, cross lattice, warm glass.
  const winCx = 34
  const winCy = 60
  const winR = 9
  for (let y = winCy - winR; y <= winCy + winR; y++) {
    for (let x = winCx - winR; x <= winCx + winR; x++) {
      const d = Math.hypot(x - winCx, y - winCy)
      if (d > winR) continue
      if (d > winR - 2) buildingSet(grid, x, y, x < winCx ? 'T' : 'u')
      else if (x === winCx || y === winCy) buildingSet(grid, x, y, 't')
      else buildingSet(grid, x, y, x < winCx && y < winCy ? 'Y' : 'y')
    }
  }
  buildingRun(grid, winCx - winR - 1, winCx + winR + 1, winCy + winR + 1, 'T')
  buildingRun(grid, winCx - winR - 1, winCx + winR + 1, winCy + winR + 2, 't')

  // ---- Sliding shoji door: dark left panel, cream right panel, noren.
  const doorL = 56
  const doorR = 72
  const doorTop = 64
  const doorBottom = 85
  buildingRun(grid, doorL - 2, doorR + 2, doorTop - 2, 'T')
  buildingRun(grid, doorL - 2, doorR + 2, doorTop - 1, 't')
  for (let y = doorTop; y <= doorBottom; y++) {
    buildingSet(grid, doorL, y, 'T')
    buildingSet(grid, doorR, y, 'u')
    for (let x = doorL + 1; x < doorR; x++) {
      const open = x < doorL + 8
      let ch = open ? 'n' : 'w'
      if ((x - doorL) % 5 === 0 || (y - doorTop) % 6 === 0) ch = 't'
      if (open && y > doorTop + 2 && y < doorTop + 6 && x > doorL + 2 && x < doorL + 6) ch = 'y'
      buildingSet(grid, x, y, ch)
    }
  }
  // Noren: three short cream tabs with a pink blossom mark.
  for (let x = doorL + 1; x < doorR; x++) {
    const tab = Math.floor((x - doorL) / 6)
    const ch = tab === 1 ? 'W' : 'w'
    for (let y = doorTop; y <= doorTop + 4; y++) buildingSet(grid, x, y, ch)
  }
  buildingSet(grid, doorL + 8, doorTop + 2, 'p')
  buildingSet(grid, doorL + 9, doorTop + 2, 'p')
  buildingSet(grid, doorL + 8, doorTop + 3, 'p')

  // ---- Foundation: staggered stone courses.
  const foundTop = 86
  for (let y = foundTop; y < 92; y++) {
    const row = y - foundTop
    for (let x = wallL; x <= wallR; x++) {
      const inStone = (x + (row % 2) * 4) % 8
      let ch: string
      if (inStone === 0 || inStone === 7) ch = 'u'
      else if (inStone === 1) ch = 'W'
      else ch = 'v'
      if (y === foundTop) ch = 'W'
      if (y >= 90) ch = 'u'
      buildingSet(grid, x, y, ch)
    }
  }
  // Stone step at the door.
  for (let y = 86; y <= 89; y++) {
    for (let x = doorL - 3; x <= doorR + 3; x++) {
      const ch = y === 86 ? 'W' : y === 89 ? 'u' : 'v'
      buildingSet(grid, x, y, ch)
    }
  }

  // ---- Ground shadow under the footprint.
  buildingRun(grid, 8, 87, 92, 's')
  buildingRun(grid, 6, 89, 93, 's')
  buildingRun(grid, 10, 85, 94, 's')
  buildingRun(grid, 14, 81, 95, 's')

  // ---- Blossom branch leaning across the left wall.
  const branch: ReadonlyArray<readonly [number, number]> = [
    [8, 88], [9, 86], [10, 84], [11, 82], [12, 80], [13, 78],
    [14, 76], [15, 74], [16, 72], [17, 70], [18, 68], [19, 66],
    [20, 64], [21, 62], [22, 60], [22, 58], [21, 56], [20, 54],
    [19, 52], [18, 50],
  ]
  for (const [x, y] of branch) {
    buildingSet(grid, x, y, 't')
    buildingSet(grid, x + 1, y, 'u')
  }
  // A short twig forks off the main branch toward the window.
  const twig: ReadonlyArray<readonly [number, number]> = [
    [13, 76], [12, 74], [11, 72], [10, 70], [9, 68],
  ]
  for (const [x, y] of twig) {
    buildingSet(grid, x, y, 't')
    buildingSet(grid, x + 1, y, 'u')
  }
  // Blossom clusters along both branches.
  const clusters: ReadonlyArray<readonly [number, number]> = [
    [10, 82], [12, 78], [14, 74], [16, 70], [18, 66],
    [20, 62], [21, 58], [19, 52], [9, 68],
  ]
  for (const [cx, cy] of clusters) {
    buildingSet(grid, cx - 1, cy, 'p')
    buildingSet(grid, cx, cy - 1, 'p')
    buildingSet(grid, cx, cy, 'P')
    buildingSet(grid, cx + 1, cy, 'p')
    buildingSet(grid, cx, cy + 1, 'p')
    buildingSet(grid, cx, cy, 'W')
    buildingSet(grid, cx + 2, cy + 1, 'g')
    buildingSet(grid, cx - 2, cy - 1, 'g')
  }
  // Loose petals drifting off the branch.
  for (const [px, py] of [[13, 86], [17, 78], [23, 70], [25, 62], [17, 58]] as const) {
    buildingSet(grid, px, py, 'p')
  }
  // Moss tufts at the footing.
  for (const [gx, gy] of [[13, 90], [15, 89], [79, 90], [81, 89], [22, 91]] as const) {
    buildingSet(grid, gx, gy, 'g')
  }

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/** 96x96 native tea house (see `composeTeaHouse`). */
const TEA_HOUSE: PixelFrame = composeTeaHouse()

/* ------------------------------------------------------------------ */
/* Stone lantern                                                      */
/* ------------------------------------------------------------------ */

const LANTERN_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#b8b2a8', // stone light
  m: '#8f8a80', // stone mid
  s: '#6b665e', // stone shade
  d: '#4e4a44', // stone deep
  g: '#6f9a5a', // moss base
  G: '#8fbf72', // moss light
  k: '#3a3028', // dark frame
  y: '#ffcf7a', // warm glow
  Y: '#ffe9b0', // warm bright
  W: '#fff6d8', // hot core
  w: '#f4b860', // warm halo
  h: '#2c4a36', // ground shadow
}

/** 32x32 mossy stone lantern, dim frame. */
const LANTERN_DIM: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '..............oooo..............',
  '.............oLLmmo.............',
  '.............oLmmso.............',
  '..............omso..............',
  '...........oooooooooo...........',
  '.........ooLLLLmmmmmmoo.........',
  '.......oogLLLLLmmmmmmmsoo.......',
  '.....oogLLLLLLLmmmmmmmmmsoo.....',
  '...ooLLLLLLLLLLmmmmmmmmmmmsoo...',
  '...oddddddddddddddddddddddddo...',
  '.........ogLmmmmmmmmLLo.........',
  '.........oLmkkkkkkkksso.........',
  '.........oLmmyYYYYymso..........',
  '.........oLmmyYYYYymso..........',
  '.........oLmmyYYYYymso..........',
  '.........oLmmkkkkkkmso..........',
  '.........ogLmmmmmmmmLLo.........',
  '..........oLmmmmmmmmLo..........',
  '..........oLmmmmmmmmso..........',
  '..........oLmmmmmmmmso..........',
  '..........oLmmmmmmmmso..........',
  '..........oLmmmmmmmmso..........',
  '.........ogLmmmmmmmmLLo.........',
  '........ogLmmmmmmmmmmLLo........',
  '.......ogLmmmmmmmmmmmmLLo.......',
  '.......oGssssssssssssssssso.....',
  '........ogdddddddddddddddo......',
  '.....hhhhhhhhhhhhhhhhhhhhhh.....',
]

/** 32x32 mossy stone lantern, bright frame: hot core and warm halo. */
const LANTERN_GLOW: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '..............oooo..............',
  '.............oLLmmo.............',
  '.............oLmmso.............',
  '..............omso..............',
  '...........oooooooooo...........',
  '.........ooLLLLmmmmmmoo.........',
  '.......oogLLLLLmmmmmmmsoo.......',
  '.....oogLLLLLLLmmmmmmmmmsoo.....',
  '...ooLLLLLLLLLLmmmmmmmmmmmsoo...',
  '...oddddddddddddddddddddddddo...',
  '.........ogLmmmmmmmmLLo.........',
  '.........oLmkkkkkkkksso.........',
  '........woLmmYYWWYYmsow.........',
  '........woLmmYYWWYYmsow.........',
  '........woLmmYYWWYYmsow.........',
  '.........oLmmkkkkkkmso..........',
  '.........ogLmmmmmmmmLLo.........',
  '..........oLmmmmmmmmLo..........',
  '..........oLmmmmmmmmso..........',
  '..........oLmmmmmmmmso..........',
  '..........oLmmmmmmmmso..........',
  '..........oLmmmmmmmmso..........',
  '.........ogLmmmmmmmmLLo.........',
  '........ogLmmmmmmmmmmLLo........',
  '.......ogLmmmmmmmmmmmmLLo.......',
  '.......oGssssssssssssssssso.....',
  '........ogdddddddddddddddo......',
  '.....hhhhhhhhhhhhhhhhhhhhhh.....',
]

/* ------------------------------------------------------------------ */
/* Blossom arch                                                       */
/* ------------------------------------------------------------------ */

const BLOSSOM_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  T: '#a06a4a', // wood light
  t: '#7a4a34', // wood base
  u: '#55352a', // wood dark
  P: '#ffd3e2', // blossom light
  p: '#f4a8c4', // blossom base
  d: '#d97ba3', // blossom shade
  c: '#fff1e0', // cream centre
  g: '#7fc98a', // leaf light
  G: '#5aa86a', // leaf base
  h: '#2c4a36', // ground shadow
}

/** 32x32 timber arch braided with blossoms. */
const BLOSSOM_ARCH: PixelFrame = [
  '................................',
  '................................',
  '.............oPPo...............',
  '...........ooopPcpooo...........',
  '.........ooTTpPPpTTTToo.........',
  '.......ooTTTTpPPdTTTTTToo.......',
  '.....ooTpPpgGpPPpTTTTpPpToo.....',
  '....oTTpPpTgGpPPpTTTTTpPpTTo....',
  '....oTpPpgGttttttttttttpPpTo....',
  '....oTtt......pPPp......tuTo....',
  '....oTtt......pPPp......tuTo....',
  '....oTtt.......pPo......tuTo....',
  '....oTtt........o.......tuTo....',
  '..ocpTtt................tuTo....',
  '..ocpTtt................tuTo....',
  '...opTtt................tuTo....',
  '....oTtt................tuTo....',
  '....oTtt................tuTo....',
  '....oTtt................tuTo....',
  '....oTtt................tuTcPo..',
  '....oTtt................tuTcPo..',
  '....oTtt................ttTpo...',
  '....oTtt................tuTo....',
  '....oTtt................tuTo....',
  '....oTtt................tuTo....',
  '..ocpTtt................tuTo....',
  '..ocpTtt................tuTo....',
  '...opTtt................tuTcPo..',
  '....oTtt................tuTcPo..',
  '....oTTT................TTTpo...',
  '...oTTTT................TTTTo...',
  '...hhhhhhhhhhhhhhhhhhhhhhhhhh...',
]

/* ------------------------------------------------------------------ */
/* Bunny                                                              */
/* ------------------------------------------------------------------ */

const BUNNY_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  C: '#fff6e8', // fur light
  c: '#f2e2c8', // fur base
  d: '#d9c4a4', // fur shade
  D: '#b8a080', // fur deep
  p: '#f4a8c4', // inner ear pink
  P: '#ffd3e2', // inner ear light
  n: '#3a2a28', // eye and nose
  w: '#ffffff', // tail
}

/** 32x32 top-down bunny, crouched with ears up. */
const BUNNY_CROUCH: PixelFrame = [
  '................................',
  '................................',
  '..........oPPo....oPPo..........',
  '.........oCcPo....oPcCo.........',
  '.........oCcPo....oPcCo.........',
  '.........oCcPo....oPcCo.........',
  '.........oCcPo....oPcCo.........',
  '.........oCcPo....oPcCo.........',
  '........ooCcPoo..ooPcCoo........',
  '.......ooCCcPPooooPPcdDoo.......',
  '......ooCCCcPPPPPPPPcdDoo.......',
  '.....ooCCCccccccccccccdDoo......',
  '.....ooCCccnnccccccnnccdDoo.....',
  '.....ooCCccnnccccccnnccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '...ooCCccccccccccccccccccdDoo...',
  '...ooCCccccccccccccccccccdDoo...',
  '...ooCCccccccccccccccccccdDoo...',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '.....ooCCccccccccccccccdDoo.....',
  '.......ooCCcccwwwwcdDoo.........',
  '....odDoooCCccwwwwccdDoooCCo....',
  '....oooo.oooooooooooooooo.oooo..',
  '................................',
  '................................',
  '................................',
  '................................',
]

/** 32x32 top-down bunny, launching with ears swept back. */
const BUNNY_LAUNCH: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '........oPPo........oPPo........',
  '.......oCcPo........oPcCo.......',
  '.......oCcPo........oPcCo.......',
  '......ooCcPoo......ooPcCoo......',
  '.....ooCCcPPoo....ooPPcdDoo.....',
  '.......ooCCCccccccccdDoo........',
  '......ooCCccnnccccnnccdDoo......',
  '......ooCCccnnccccnnccdDoo......',
  '......ooCCccccccccccccdDoo......',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '...oCo.ooCCccccccccccccdDoo.oCo.',
  '....odDoooCCccccccccdDoooCCo....',
  '....odDoooCCccwwwwccdDoooCCo....',
  '....oooo.oooooooooooooooo.oooo..',
  '................................',
  '................................',
  '................................',
  '................................',
]

/** 32x32 top-down bunny, airborne with ears flat and legs tucked. */
const BUNNY_AIR: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..........oPo......oPo..........',
  '.........oPpo......opPo.........',
  '.........oPpo......opPo.........',
  '.........oPpo......opPo.........',
  '.........oPpo......opPo.........',
  '........ooCCccccccccdDoo........',
  '.......ooCCccccccccccccdDoo.....',
  '......ooCCccnnccccnnccdDoo......',
  '......ooCCccnnccccnnccdDoo......',
  '......ooCCccccccccccccdDoo......',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '...oCo.ooCCccccccccccccdDoo.oCo.',
  '..oCCo.ooCCccccccccccccdDoo.oCCo',
  '....odDoooCCccccccccdDoooCCo....',
  '....oooo.ooCCccwwwwccdDoo.oooo..',
  '..........oooooooooooooooo......',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
]

/** 32x32 top-down bunny, landing with ears up and legs splayed. */
const BUNNY_LAND: PixelFrame = [
  '................................',
  '................................',
  '.........oPPo......oPPo.........',
  '........oCcPo......oPcCo........',
  '........oCcPo......oPcCo........',
  '........oCcPo......oPcCo........',
  '........oCcPo......oPcCo........',
  '........oCcPo......oPcCo........',
  '.......ooCcPoo....ooPcCoo.......',
  '.....ooCCcPPoo....ooPPcdDoo.....',
  '.......ooCCCccccccccdDoo........',
  '......ooCCccnnccccnnccdDoo......',
  '......ooCCccnnccccnnccdDoo......',
  '......ooCCccccccccccccdDoo......',
  '.....ooCCccccccccccccccdDoo.....',
  '.....ooCCccccccccccccccdDoo.....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  '....ooCCccccccccccccccccdDoo....',
  'oCo.ooCCccccccccccccccccdDoo.oCo',
  '.oCoooCCccccccccccccccccdDoooCo.',
  '..oCoooCCccccccccccccccdDoooCo..',
  '....oCoooCCcccwwwwcdDoooCo......',
  '....odDoooCCccccccccdDoooCCo....',
  '....oooo.ooCCccwwwwccdDoo.oooo..',
  '..........oooooooooooooooo......',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
]

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const blossomSprites: {
  cherryTree: PixelSprite
  teaHouse: PixelSprite
  stoneLantern: PixelSprite
  blossomArch: PixelSprite
  bunny: PixelSprite
} = {
  cherryTree: { palette: CHERRY_PALETTE, frames: [CHERRY_CALM, CHERRY_SWAY], frameMs: 900 },
  teaHouse: { palette: TEA_HOUSE_PALETTE, frames: [TEA_HOUSE], frameMs: 1000 },
  stoneLantern: { palette: LANTERN_PALETTE, frames: [LANTERN_DIM, LANTERN_GLOW], frameMs: 1100 },
  blossomArch: { palette: BLOSSOM_PALETTE, frames: [BLOSSOM_ARCH], frameMs: 1000 },
  bunny: { palette: BUNNY_PALETTE, frames: [BUNNY_CROUCH, BUNNY_LAUNCH, BUNNY_AIR, BUNNY_LAND], frameMs: 180 },
}
