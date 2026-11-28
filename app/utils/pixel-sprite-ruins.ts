/**
 * Sunken Ruins sprites for Willow Hollow.
 *
 * Five pieces for the drowned temple quarter:
 *
 * Grids: 128x128, 32x32, 32x32, 32x32, and 28x24. Palette: 15 colors,
 * pale marble, mossy stone, and gold flecks.
 *
 * - `brokenTemple` 128x128 (4x4 tiles), a crumbled marble temple. Three
 *   mossy step courses climb to a stylobate, two fluted columns still hold
 *   the left half of a pediment, and three broken stumps stand in the
 *   rubble on the right. The pediment's right slope has collapsed into a
 *   jagged break with exposed rafters and hanging vines, the doorway is a
 *   dark recess with a gold idol glinting on its altar, and fallen blocks,
 *   a column drum, and scattered chips choke the right-hand steps.
 * - `pillar` 32x32, a broken column stump. A fluted marble shaft rises from
 *   a jointed plinth to a wavy broken crown with a dark core, moss climbs
 *   the lower left, and a short vine hangs down the right flute.
 * - `mossyStatue` 32x32, a weathered guardian. A helmeted figure with a
 *   visor slit, a round shield on the left arm, and a short spear in the
 *   right hand stands on a jointed pedestal; moss covers both pauldrons,
 *   the helm crest, the shield rim, and the pedestal, and a gold amulet
 *   sits on the chest.
 * - `vineArch` 32x32, a stone arch swallowed by vines. Six voussoir blocks
 *   carry a keystone with a gold fleck, two jointed piers frame an open
 *   passage, and thick vines climb both piers while two strands hang into
 *   the opening.
 * - `owl` 28x24, six frames. A round little owl with ear tufts, gold eyes,
 *   a small gold beak, folded wings, and gold talons. Frame 1 blinks,
 *   frames 3-5 lift and fan the wings, and frame 5 settles them back down.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in the shared 15-color ruins palette;
 *   '.' is transparent.
 * - Light falls from the top left, shade piles into the bottom right, and
 *   the near-black outline is #2a2431.
 * - The temple is composed at native resolution with the shared building
 *   helpers, so its silhouette gets the same one-pixel outline as the rest
 *   of the bank. The four smaller sprites are literal grids with the
 *   outline already drawn, matching the creature and prop house style.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingSet, cellNoise, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

const RUINS_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  M: '#f2ead8', // pale marble light
  m: '#d9cfba', // pale marble base
  n: '#b3a894', // pale marble shade
  N: '#8a8070', // marble deep shade and cracks
  u: '#6c6456', // weathered stone shade
  d: '#3a3440', // dark interior
  g: '#6f8a4e', // moss base
  G: '#93b268', // moss light
  h: '#4c6638', // moss deep
  v: '#5f7f46', // vine base
  V: '#86a862', // vine light
  y: '#e8c060', // gold base
  Y: '#f8e4a4', // gold light
  z: '#a8802c', // gold shade
}

/* ------------------------------------------------------------------ */
/* Broken temple                                                      */
/* ------------------------------------------------------------------ */

const TEMPLE_W = 128
const TEMPLE_H = 128

/** A mossy tuft clipped to the grid; rx or ry may be zero for a flat patch. */
function templeMoss(grid: string[][], cx: number, cy: number, rx: number, ry: number): void {
  const spanX = Math.max(1, rx)
  const spanY = Math.max(1, ry)
  for (let y = cy - ry; y <= cy + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = (x - cx) / spanX
      const dy = (y - cy) / spanY
      if (dx * dx + dy * dy > 1) continue
      const n = cellNoise(x, y, 4)
      buildingSet(grid, x, y, n === 0 ? 'G' : n === 1 ? 'h' : 'g')
    }
  }
}

/** A hanging vine: a four-pixel band with a leaf pair every six rows. */
function templeVine(grid: string[][], x: number, y0: number, y1: number, seed: number): void {
  for (let y = y0; y <= y1; y++) {
    const sway = Math.round(Math.sin((y + seed) * 0.5) * 2)
    const cx = x + sway
    buildingSet(grid, cx - 1, y, 'v')
    buildingSet(grid, cx, y, 'V')
    buildingSet(grid, cx + 1, y, 'V')
    buildingSet(grid, cx + 2, y, 'v')
    if ((y + seed) % 6 === 0) {
      for (let dx = -1; dx <= 1; dx++) buildingSet(grid, cx - 3 + dx, y, 'g')
      buildingSet(grid, cx - 3, y, 'G')
      for (let dx = -1; dx <= 1; dx++) buildingSet(grid, cx + 4 + dx, y, 'g')
      buildingSet(grid, cx + 4, y, 'G')
    }
  }
}

/** A marble step block with a lit tread, block joints, and a shaded base. */
function templeStep(grid: string[][], x0: number, x1: number, y0: number, y1: number): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let ch = 'm'
      if (y === y0) ch = 'M'
      else if (y === y1) ch = 'N'
      else if (y === y1 - 1) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = x0 + 12; x < x1; x += 14) {
    for (let y = y0 + 1; y < y1; y++) buildingSet(grid, x, y, 'N')
  }
}

/** A fluted column with a base, capital, and an optional broken crown. */
function templeColumn(
  grid: string[][],
  x0: number,
  topY: number,
  bottomY: number,
  broken: boolean
): void {
  const x1 = x0 + 7
  const flutes = 'MmnMmnmN'
  const baseTop = bottomY - 4
  const shaftBottom = baseTop - 1

  if (!broken) {
    for (let y = topY; y <= topY + 5; y++) {
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        let ch = y === topY ? 'M' : y === topY + 5 ? 'N' : 'm'
        if (y === topY + 1) ch = 'M'
        buildingSet(grid, x, y, ch)
      }
    }
    buildingSet(grid, x0 - 1, topY + 2, 'N')
    buildingSet(grid, x1 + 1, topY + 2, 'N')
    for (let y = topY + 6; y <= shaftBottom; y++) {
      for (let i = 0; i < 8; i++) buildingSet(grid, x0 + i, y, flutes.charAt(i))
    }
  } else {
    for (let x = x0; x <= x1; x++) {
      const jag = cellNoise(x, topY, 3)
      const top = topY + jag
      buildingSet(grid, x, top, 'N')
      buildingSet(grid, x, top + 1, 'd')
      buildingSet(grid, x, top + 2, 'N')
      for (let y = top + 3; y <= shaftBottom; y++) {
        buildingSet(grid, x, y, flutes.charAt(x - x0))
      }
    }
    const chips: ReadonlyArray<readonly [number, number]> = [
      [x0 + 2, topY - 3],
      [x0 + 5, topY - 2],
    ]
    for (const [cx, cy] of chips) {
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 2; dx++) buildingSet(grid, cx + dx, cy + dy, dy === 0 ? 'm' : 'N')
      }
    }
  }

  for (let y = baseTop; y <= bottomY; y++) {
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      let ch = y === baseTop ? 'M' : y === bottomY ? 'N' : 'm'
      if (y === bottomY - 1) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
  }
}

/**
 * 128x128 crumbled temple, composed at native resolution so it never draws
 * upscaled. The left half still stands: three mossy step courses, a
 * stylobate, two fluted columns, a triglyph entablature, and a pediment
 * with a recessed tympanum and a stone medallion. The right half has
 * collapsed: three broken stumps, a jagged pediment break with exposed
 * rafters, hanging vines, and a field of fallen blocks and a column drum.
 * A gold idol glints on the altar inside the dark doorway.
 */
function composeBrokenTemple(): PixelFrame {
  const grid = emptyBuildingGrid(TEMPLE_W, TEMPLE_H)

  // ---- Steps: three courses and the stylobate, widest at the bottom.
  templeStep(grid, 2, 125, 121, 127)
  templeStep(grid, 8, 119, 115, 120)
  templeStep(grid, 14, 113, 109, 114)
  templeStep(grid, 18, 109, 101, 108)

  // ---- Columns: two intact on the left, three broken stumps on the right.
  templeColumn(grid, 20, 48, 101, false)
  templeColumn(grid, 36, 48, 101, false)
  templeColumn(grid, 68, 72, 101, true)
  templeColumn(grid, 84, 88, 101, true)
  templeColumn(grid, 100, 96, 101, true)

  // ---- Doorway: a dark recess framed by pilasters and a carved lintel.
  for (let y = 56; y <= 101; y++) {
    for (let x = 44; x <= 67; x++) buildingSet(grid, x, y, 'd')
  }
  for (let y = 56; y <= 60; y++) {
    for (let x = 44; x <= 67; x++) buildingSet(grid, x, y, 'o')
  }
  const pilasters: ReadonlyArray<readonly [number, number]> = [
    [42, 43],
    [68, 69],
  ]
  for (let y = 56; y <= 101; y++) {
    for (const [x0, x1] of pilasters) {
      for (let x = x0; x <= x1; x++) {
        let ch = x === x0 ? 'M' : x === x1 ? 'N' : 'm'
        if (y === 101) ch = 'N'
        buildingSet(grid, x, y, ch)
      }
    }
  }
  for (let y = 48; y <= 55; y++) {
    for (let x = 42; x <= 69; x++) {
      let ch = y === 48 ? 'M' : y === 55 ? 'N' : 'm'
      if (y === 51 || y === 52) ch = 'n'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = 50; y <= 53; y++) {
    for (let x = 54; x <= 57; x++) {
      const dx = x - 55.5
      const dy = y - 51.5
      if (dx * dx + dy * dy <= 2.5) buildingSet(grid, x, y, y === 50 ? 'M' : 'n')
    }
  }

  // ---- Altar and the gold idol inside the doorway.
  for (let y = 90; y <= 101; y++) {
    for (let x = 52; x <= 59; x++) {
      let ch = y === 90 ? 'M' : y === 101 ? 'N' : 'n'
      if (y === 91) ch = 'm'
      buildingSet(grid, x, y, ch)
    }
  }
  const orb = ['..oo..', '.oyyo.', 'oyYYyo', 'oyYYyo', '.oyyo.', '..oo..']
  orb.forEach((row, dy) => {
    row.split('').forEach((ch, dx) => {
      if (ch !== '.') buildingSet(grid, 53 + dx, 84 + dy, ch)
    })
  })
  const sparkle = ['.o.', 'oYo', '.o.']
  sparkle.forEach((row, dy) => {
    row.split('').forEach((ch, dx) => {
      if (ch !== '.') buildingSet(grid, 55 + dx, 80 + dy, ch)
    })
  })

  // ---- Entablature: cornice, triglyph frieze, architrave, broken right end.
  for (let y = 40; y <= 47; y++) {
    for (let x = 12; x <= 76; x++) {
      let ch = 'm'
      if (y === 40 || y === 41) ch = 'M'
      else if (y === 44 || y === 45) ch = 'n'
      else if (y === 46 || y === 47) ch = 'N'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 18; x <= 72; x += 8) {
    for (let y = 42; y <= 43; y++) buildingSet(grid, x, y, 'N')
  }
  for (let y = 40; y <= 47; y++) {
    const cut = y < 43 ? 2 : y < 46 ? 4 : 6
    for (let x = 76 - cut; x <= 76; x++) buildingSet(grid, x, y, '.')
  }
  for (let y = 40; y <= 47; y++) buildingSet(grid, 70 + (y % 2), y, 'N')

  // ---- Pediment: a marble triangle with a recessed tympanum.
  const apexX = 46
  const apexY = 6
  const baseY = 40
  const breakStartY = 22
  const breakStartX = 62
  const breakEndX = 74
  for (let y = apexY; y <= baseY; y++) {
    const half = y - apexY
    const left = apexX - half
    const right = apexX + half
    let rightEdge = right
    if (y > breakStartY) {
      const t = (y - breakStartY) / (baseY - breakStartY)
      rightEdge = Math.round(breakStartX + (breakEndX - breakStartX) * t)
    }
    for (let x = left; x <= rightEdge; x++) {
      const innerHalf = Math.max(0, y - apexY - 4)
      const innerLeft = apexX - innerHalf
      const innerRight = apexX + innerHalf
      const inBand = x < innerLeft || x > innerRight || y < apexY + 4
      let ch = inBand ? 'm' : 'n'
      if (y === apexY) ch = 'M'
      if (y === baseY) ch = 'N'
      if (inBand && x === left) ch = 'M'
      if (inBand && x === rightEdge) ch = 'N'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = apexY + 4; y <= baseY - 1; y++) {
    const innerHalf = y - apexY - 4
    buildingSet(grid, apexX - innerHalf, y, 'N')
    if (y <= breakStartY) buildingSet(grid, apexX + innerHalf, y, 'N')
  }
  for (let y = 22; y <= 30; y++) {
    for (let x = 42; x <= 50; x++) {
      const dx = x - 46
      const dy = y - 26
      const d2 = dx * dx + dy * dy
      if (d2 > 16) continue
      buildingSet(grid, x, y, d2 > 9 ? 'N' : d2 > 4 ? 'm' : 'M')
    }
  }
  for (let y = 12; y <= 21; y++) buildingSet(grid, 46 + (y % 2), y, 'N')
  // The collapsed right slope: a jagged break with a dark exposed interior
  // and two broken rafters reaching into the gap.
  for (let y = breakStartY; y <= baseY; y++) {
    const t = (y - breakStartY) / (baseY - breakStartY)
    const edge = Math.round(breakStartX + (breakEndX - breakStartX) * t)
    const right = apexX + (y - apexY)
    const darkEnd = Math.min(edge + 4, right)
    buildingSet(grid, edge, y, 'N')
    for (let x = edge + 1; x <= darkEnd; x++) buildingSet(grid, x, y, 'd')
    if (darkEnd > edge) buildingSet(grid, darkEnd, y, 'N')
  }
  for (const ry of [27, 33]) {
    const t = (ry - breakStartY) / (baseY - breakStartY)
    const edge = Math.round(breakStartX + (breakEndX - breakStartX) * t)
    const right = apexX + (ry - apexY)
    const darkEnd = Math.min(edge + 4, right)
    for (let x = edge; x <= darkEnd; x++) {
      buildingSet(grid, x, ry, 'N')
      buildingSet(grid, x, ry + 1, 'd')
      buildingSet(grid, x, ry + 2, 'N')
    }
  }
  // A chipped apex and a crack down the left slope.
  const apexChips: ReadonlyArray<readonly [number, number]> = [
    [46, 6],
    [45, 7],
    [46, 7],
    [47, 7],
  ]
  for (const [x, y] of apexChips) {
    buildingSet(grid, x, y, '.')
  }
  for (let i = 0; i < 8; i++) buildingSet(grid, 30 - i, 22 + i, 'N')

  // ---- Rubble: fallen blocks, a column drum, and scattered chips.
  for (let y = 104; y <= 112; y++) {
    for (let x = 78; x <= 90; x++) {
      let ch = y === 104 ? 'M' : y === 112 ? 'N' : 'm'
      if (x === 78) ch = y === 104 ? 'M' : 'n'
      if (x === 90) ch = 'N'
      buildingSet(grid, x, y, ch)
    }
  }
  const cornerChips: ReadonlyArray<readonly [number, number]> = [
    [78, 104],
    [79, 104],
    [78, 105],
  ]
  for (const [x, y] of cornerChips) {
    buildingSet(grid, x, y, '.')
  }
  for (let y = 105; y <= 111; y++) buildingSet(grid, 84 + (y % 2), y, 'N')

  for (let y = 108; y <= 116; y++) {
    const left = y === 108 ? 94 : 92
    for (let x = left; x <= 104; x++) {
      let ch = y === 108 ? 'M' : y === 116 ? 'N' : 'm'
      if (x === left) ch = y === 108 ? 'M' : 'n'
      if (x === 104) ch = 'N'
      buildingSet(grid, x, y, ch)
    }
  }

  for (let y = 112; y <= 120; y++) {
    for (let x = 106; x <= 118; x++) {
      let ch = y === 112 ? 'M' : y === 120 ? 'N' : 'm'
      if (x === 106) ch = 'n'
      if (x === 118) ch = 'N'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let x = 108; x <= 112; x++) buildingSet(grid, x, 114, 'N')
  for (let y = 114; y <= 116; y++) buildingSet(grid, 108, y, 'N')

  for (let y = 114; y <= 122; y++) {
    for (let x = 80; x <= 87; x++) {
      const dx = (x - 83.5) / 4
      const dy = (y - 118) / 4.5
      const d2 = dx * dx + dy * dy
      if (d2 > 1) continue
      buildingSet(grid, x, y, d2 > 0.6 ? 'N' : d2 > 0.3 ? 'm' : 'M')
    }
  }
  for (let y = 115; y <= 121; y++) {
    for (let x = 87; x <= 98; x++) {
      let ch = y === 115 ? 'M' : y === 121 ? 'N' : 'm'
      if (x === 98) ch = 'N'
      buildingSet(grid, x, y, ch)
    }
  }
  for (const fx of [90, 93, 96]) {
    for (let y = 116; y <= 120; y++) buildingSet(grid, fx, y, 'n')
  }

  const chips: ReadonlyArray<readonly [number, number, number, number]> = [
    [76, 100, 4, 3],
    [96, 100, 3, 2],
    [110, 104, 5, 3],
    [118, 108, 3, 2],
    [74, 118, 4, 2],
  ]
  for (const [cx, cy, cw, chh] of chips) {
    for (let y = cy; y < cy + chh; y++) {
      for (let x = cx; x < cx + cw; x++) {
        buildingSet(grid, x, y, y === cy ? 'M' : y === cy + chh - 1 ? 'N' : 'm')
      }
    }
  }

  // ---- Vines: hanging from the break, climbing the stumps and steps.
  templeVine(grid, 64, 24, 34, 3)
  templeVine(grid, 69, 30, 42, 7)
  templeVine(grid, 71, 80, 100, 5)
  templeVine(grid, 43, 80, 100, 9)
  templeVine(grid, 30, 109, 120, 2)
  templeVine(grid, 58, 109, 122, 9)
  templeVine(grid, 88, 109, 120, 15)
  templeVine(grid, 20, 34, 40, 13)

  // ---- Broken step edges: missing blocks, chips, and cracks.
  for (let y = 110; y <= 112; y++) {
    for (let x = 96; x <= 102; x++) buildingSet(grid, x, y, '.')
  }
  for (let x = 96; x <= 102; x++) buildingSet(grid, x, 113, 'N')
  for (let y = 110; y <= 112; y++) buildingSet(grid, 95, y, 'N')
  for (let y = 116; y <= 118; y++) {
    for (let x = 24; x <= 28; x++) buildingSet(grid, x, y, '.')
  }
  for (let x = 24; x <= 28; x++) buildingSet(grid, x, 119, 'N')
  for (let y = 122; y <= 126; y++) buildingSet(grid, 70 + (y % 2), y, 'N')
  const stepChips: ReadonlyArray<readonly [number, number]> = [
    [124, 121],
    [125, 121],
    [125, 122],
  ]
  for (const [x, y] of stepChips) {
    buildingSet(grid, x, y, '.')
  }

  // ---- Moss: treads, column bases, broken crowns, rubble, and the break.
  templeMoss(grid, 12, 121, 4, 1)
  templeMoss(grid, 40, 115, 5, 1)
  templeMoss(grid, 70, 109, 6, 1)
  templeMoss(grid, 100, 121, 5, 1)
  templeMoss(grid, 20, 100, 3, 1)
  templeMoss(grid, 36, 100, 3, 1)
  templeMoss(grid, 68, 100, 3, 1)
  templeMoss(grid, 84, 100, 2, 1)
  templeMoss(grid, 100, 100, 2, 1)
  templeMoss(grid, 70, 72, 2, 1)
  templeMoss(grid, 86, 88, 2, 1)
  templeMoss(grid, 102, 96, 2, 1)
  templeMoss(grid, 66, 26, 2, 1)
  templeMoss(grid, 82, 104, 3, 1)
  templeMoss(grid, 96, 108, 2, 1)
  templeMoss(grid, 110, 112, 3, 1)
  templeMoss(grid, 84, 114, 2, 1)
  templeMoss(grid, 100, 121, 2, 1)

  // ---- Gold flecks: a coin on the top step and a glint in the rubble.
  const coin = ['.o.', 'oYo', '.o.']
  coin.forEach((row, dy) => {
    row.split('').forEach((ch, dx) => {
      if (ch !== '.') buildingSet(grid, 30 + dx, 110 + dy, ch)
    })
  })
  const fleck = ['.o.', 'oYo', '.o.']
  fleck.forEach((row, dy) => {
    row.split('').forEach((ch, dx) => {
      if (ch !== '.') buildingSet(grid, 96 + dx, 112 + dy, ch)
    })
  })

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/** 128x128 native crumbled temple (see `composeBrokenTemple`). */
const BROKEN_TEMPLE: PixelFrame = composeBrokenTemple()

/* ------------------------------------------------------------------ */
/* Pillar                                                             */
/* ------------------------------------------------------------------ */

/** 32x32 broken column stump: fluted shaft, wavy crown, moss, and a vine. */
const PILLAR: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.........oo......oo.............',
  '.........odoo..ooddooo..........',
  '.........oNddooddNNgGhoo........',
  '.........omNNddNNMmNNGo.........',
  '.........omnmNNnmMmvVvo.........',
  '.........omnmMmnmMmnvVo.........',
  '.........omnmMmnmNmnvVvo........',
  '.........omnmMmnmMNnmvVo........',
  '.........omnmMmnmNmnmvVo........',
  '.........omnmMmnmMNnmvVo........',
  '.........omnmMmnmNmnmvVoo.......',
  '.........omnmMmnmMNnvVo.o.......',
  '.........omnmMmnmNmnvVo.o.......',
  '.........ognmMmnmMmnmMo.........',
  '.........oghmMmnmMmnmMo.........',
  '........oGgghMmnmMmnmMo.........',
  '.........oGgmMmnmMmnmMo.........',
  '.........ohnmMmnmMmnmMo.........',
  '....oooooMMMMMMMMMMMMMMooooo....',
  '....oGgghGgghmmmmmmmmmmmmmmo....',
  '....onnngnnnnnnnnnnnnnnnnnno....',
  '.....ommmmNmmmmmNmmmmmNmmmo.....',
  '.....onnnnNnnnnnNnnnnnNnnno.....',
  '.....onnnnNnnnnnNnnnnnNnnno.....',
  '.....oNNNNNNNNNNNNNNNNNNNNo.....',
  '.....oooooooooooooooooooooo.....',
]

/* ------------------------------------------------------------------ */
/* Mossy statue                                                       */
/* ------------------------------------------------------------------ */

/** 32x32 weathered guardian: helm, shield, spear, moss, and a gold amulet. */
const MOSSY_STATUE: PixelFrame = [
  '................................',
  '..............oooo......o.......',
  '.............oGhgo.....omo......',
  '............oMmGmmoo..omMmo.....',
  '............ommMMMno...omo......',
  '............oNNNNNNo....o.......',
  '............oddddddo...omoo.....',
  '............oNmMMMno...ommo.....',
  '............ommMMMno...ommo.....',
  '.........oooNNNNNNNNooonmmo.....',
  '.......oohGgghMMMMMhggGhmmo.....',
  '........omhmmMMMMMMMngnnmmo.....',
  '........oooNNNNNNNNNNmnnmmo.....',
  '......ooo..ommMMyMMnnmnnmmo.....',
  '.....omMno.ommMyYyMnnmnnmmo.....',
  '....ommMnnommmyYYYynnmnnmmo.....',
  '....oNnnnnNmmmMyYyMnnmnnmmo.....',
  '....omNMnnNmmmMMyMMnnmnnmmo.....',
  '....oNGnnnNmmnMMMMnMMMMnmmo.....',
  '....oggGnnNmmnMMMMnNmmmnmmo.....',
  '....ogghGNmmmnMMMMNmmmonmmo.....',
  '.....oggnommmnMMMMnNno.ommo.....',
  '......ooo.ommnMMMMNnno.ommo.....',
  '..........ommnMMMMnNno.ommo.....',
  '.........ommmnMMMMNnnnonmmo.....',
  '.........ommmnMMMMnNnnnnmmo.....',
  '.........oNNNNNNNNNNNNNnmmo.....',
  '.......oogMMMMMMMMMMMMMnmoo.....',
  '......ooGhggGmmmmmmmmmmmo.......',
  '........oGnnNnnnnnnNnnno........',
  '........onnnNnnnnnnNnnno........',
  '........oooooooooooooooo........',
]

/* ------------------------------------------------------------------ */
/* Vine arch                                                          */
/* ------------------------------------------------------------------ */

/** 32x32 stone arch: six voussoirs, a gold-flecked keystone, and vines. */
const VINE_ARCH: PixelFrame = [
  '................................',
  '................................',
  '.............oooooo.............',
  '..............ommmo.............',
  '...........oooNmYmNooo..........',
  '..........ounnNymyNmmMoo........',
  '........ooNNnnNmzmNmmmNuo.......',
  '.......oMmmNnnNmmmNmmNnnuo......',
  '......oMmmmmNnNmmmNmmNnnnuo.....',
  '......ommmmmNNNoooooNnnnnno.....',
  '.....oNmmmmNoVo.....oVvnnnNo....',
  '....ouNNmmNo.oVo.....oVvnNNMo...',
  '....onnnNNo..oVo.....oVvNmmmo...',
  '....onnnnNo..oVo.....oVvmmmmo...',
  '....onnnno..oVo.....oVoNmmmmo...',
  '....oGnngo.oVo.....oVo.ommmmo...',
  '...ogMMvgo..ooo....oVo.onnnnno..',
  '...oGmMvVo.........oVo.onuuuNo..',
  '...ogmvVvo..........oooNnuuuNo..',
  '...oGNvVvo.............oNNNNNo..',
  '...ogvVvMo.............onnnno...',
  '...omvVvno.............onuNo....',
  '...omvVvno.............onuNuoo..',
  '...oNvVvNo.............oNNNNNo..',
  '...oMvVvMo.............ovVvgno..',
  '...omgvVvo.............ovVvGNo..',
  '...ommvVvo.............ovVvuNo..',
  '...oNNNvVo.............oNvVvNo..',
  '...oMMgvVo.............onnvVvo..',
  '...ogGGvVo.............ohGvVvo..',
  '...ogggvVo.............oghvVvo..',
  '...ooooooo.............ooooooo..',
]

/* ------------------------------------------------------------------ */
/* Owl                                                                */
/* ------------------------------------------------------------------ */

/** 28x24 owl, frame 0: wings folded, eyes open. */
const OWL_0: PixelFrame = [
  '............................',
  '.......oo.........oo........',
  '.......omo........ono.......',
  '.......ooo.oooooo.ooo.......',
  '.........oomMMMMMoo.........',
  '.......oooooMMMMooooo.......',
  '......omoyYyoMMoyYyono......',
  '......omoYdYoMMoYdYono......',
  '......omoyYyoMMoyYyono......',
  '......ommoooMMMMooonno......',
  '.......ommmMMzzMMMnno.......',
  '......ouuNmMMyyMMMNuuo......',
  '.....ouuNmmMMzzMMMnNuuo.....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '.....ouuNmmMMMMMMMnNuuo.....',
  '.....ouuNmmnnMMnnMnNuuo.....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '......ouuNmMMMMMMMNuuo......',
  '.......ouuNMnnMMnNuuoo......',
  '........oNuNMMMMNuNo........',
  '.........ouunuuNuuo.........',
  '........ozzznuuNzzzoo.......',
  '........oooooooooooo........',
  '............................',
]

/** 28x24 owl, frame 1: wings folded, eyes closed in a blink. */
const OWL_1: PixelFrame = [
  '............................',
  '.......oo.........oo........',
  '.......omo........ono.......',
  '.......ooo.oooooo.ooo.......',
  '.........oomMMMMMoo.........',
  '.......oommmMMMMMnnoo.......',
  '......ommmmmMMMMMnnnno......',
  '......omNdddNMMNdddNno......',
  '......ommNNNMMMMNNNnno......',
  '......ommmmmMMMMMnnnno......',
  '.......ommmMMzzMMMnno.......',
  '......ouuNmMMyyMMMNuuo......',
  '.....ouuNmmMMzzMMMnNuuo.....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '.....ouuNmmMMMMMMMnNuuo.....',
  '.....ouuNmmnnMMnnMnNuuo.....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '......ouuNmMMMMMMMNuuo......',
  '.......ouuNMnnMMnNuuoo......',
  '........oNuNMMMMNuNo........',
  '.........ouunuuNuuo.........',
  '........ozzznuuNzzzoo.......',
  '........oooooooooooo........',
  '............................',
]

/** 28x24 owl, frame 2: wings folded, eyes open again. */
const OWL_2: PixelFrame = [
  '............................',
  '.......oo.........oo........',
  '.......omo........ono.......',
  '.......ooo.oooooo.ooo.......',
  '.........oomMMMMMoo.........',
  '.......oooooMMMMooooo.......',
  '......omoyYyoMMoyYyono......',
  '......omoYdYoMMoYdYono......',
  '......omoyYyoMMoyYyono......',
  '......ommoooMMMMooonno......',
  '.......ommmMMzzMMMnno.......',
  '......ouuNmMMyyMMMNuuo......',
  '.....ouuNmmMMzzMMMnNuuo.....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '.....ouuNmmMMMMMMMnNuuo.....',
  '.....ouuNmmnnMMnnMnNuuo.....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '......ouuNmMMMMMMMNuuo......',
  '.......ouuNMnnMMnNuuoo......',
  '........oNuNMMMMNuNo........',
  '.........ouunuuNuuo.........',
  '........ozzznuuNzzzoo.......',
  '........oooooooooooo........',
  '............................',
]

/** 28x24 owl, frame 3: wings lifting to a half spread. */
const OWL_3: PixelFrame = [
  '............................',
  '.......oo.........oo........',
  '.......omo........ono.......',
  '.......ooo.oooooo.ooo.......',
  '.........oomMMMMMoo.........',
  '.......oooooMMMMooooo.......',
  '......omoyYyoMMoyYyono......',
  '......omoYdYoMMoYdYono......',
  'o.....omoyYyoMMoyYyono.....o',
  'ooo...ommoooMMMMooonno...ooo',
  'ouuoo..ommmMMzzMMMnno..oouuo',
  'ouuuuoouuNmMMyyMMMNuuoouuuuo',
  'ouuuuuuuNmmMMzzMMMnNuuuuuuuo',
  'ouuuuuNuNmmMMMMMMMnNuNuuuuuo',
  'ooouuuuuNmmMMMMMMMnNuuuuuooo',
  '...ooNuuNmmnnMMnnMnNuuNoo...',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '......ouuNmMMMMMMMNuuo......',
  '.......ouuNMnnMMnNuuoo......',
  '........oNuNMMMMNuNo........',
  '.........ouunuuNuuo.........',
  '........ozzznuuNzzzoo.......',
  '........oooooooooooo........',
  '............................',
]

/** 28x24 owl, frame 4: wings fanned to the full spread. */
const OWL_4: PixelFrame = [
  '............................',
  '.......oo.........oo........',
  '.......omo........ono.......',
  '.......ooo.oooooo.ooo.......',
  '.........oomMMMMMoo.........',
  'o......oooooMMMMooooo......o',
  'oo....omoyYyoMMoyYyono....oo',
  'ouo...omoYdYoMMoYdYono...ouo',
  'ouo...omoyYyoMMoyYyono...ouo',
  'ouuo..ommoooMMMMooonno..ouuo',
  'ouuuo..ommmMMzzMMMnno..ouuuo',
  'ouuuuoouuNmMMyyMMMNuuoouuuuo',
  'ouuuuuuuNmmMMzzMMMnNuuuuuuuo',
  'oouuuuNuNmmMMMMMMMnNuNuuuuoo',
  '..oouuuuNmmMMMMMMMnNuuuuoo..',
  '....oNuuNmmnnMMnnMnNuuNo....',
  '.....oNuNmmMMMMMMMnNuNo.....',
  '......ouuNmMMMMMMMNuuo......',
  '.......ouuNMnnMMnNuuoo......',
  '........oNuNMMMMNuNo........',
  '.........ouunuuNuuo.........',
  '........ozzznuuNzzzoo.......',
  '........oooooooooooo........',
  '............................',
]

/** 28x24 owl, frame 5: wings settling back down. */
const OWL_5: PixelFrame = [
  '............................',
  '.......oo.........oo........',
  '.......omo........ono.......',
  '.......ooo.oooooo.ooo.......',
  '.........oomMMMMMoo.........',
  '.......oooooMMMMooooo.......',
  '......omoyYyoMMoyYyono......',
  '......omoYdYoMMoYdYono......',
  '......omoyYyoMMoyYyono......',
  '......ommoooMMMMooonno......',
  '.......ommmMMzzMMMnno.......',
  '......ouuNmMMyyMMMNuuo......',
  '....oouuNmmMMzzMMMnNuuoo....',
  '..oouuNuNmmMMMMMMMnNuNuuoo..',
  'oouuuuuuNmmMMMMMMMnNuuuuuuoo',
  'ouuuuuuuNmmnnMMnnMnNuuuuuuuo',
  'ouuuuoNuNmmMMMMMMMnNuNouuuuo',
  'ouuuo.ouuNmMMMMMMMNuuo.ouuuo',
  'ouoo...ouuNMnnMMnNuuoo..oouo',
  'oo......oNuNMMMMNuNo......oo',
  'o........ouunuuNuuo........o',
  '........ozzznuuNzzzoo.......',
  '........oooooooooooo........',
  '............................',
]

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const ruinsSprites: {
  brokenTemple: PixelSprite
  pillar: PixelSprite
  mossyStatue: PixelSprite
  vineArch: PixelSprite
  owl: PixelSprite
} = {
  brokenTemple: { palette: RUINS_PALETTE, frames: [BROKEN_TEMPLE], frameMs: 1000 },
  pillar: { palette: RUINS_PALETTE, frames: [PILLAR], frameMs: 1000 },
  mossyStatue: { palette: RUINS_PALETTE, frames: [MOSSY_STATUE], frameMs: 1000 },
  vineArch: { palette: RUINS_PALETTE, frames: [VINE_ARCH], frameMs: 1000 },
  owl: { palette: RUINS_PALETTE, frames: [OWL_0, OWL_1, OWL_2, OWL_3, OWL_4, OWL_5], frameMs: 240 },
}
