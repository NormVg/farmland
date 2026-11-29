/**
 * Whole-span bridge pieces for Pixelworld.
 *
 * The owner's law: a crossing is drawn as ONE complete span, never as
 * per-tile half arches. These sprites are the pieces a span-composition
 * pass lays out per crossing: whole arch segments, abutments that anchor
 * on the bank, solid fill for odd remainders, and timber decks.
 *
 * Every sprite is authored at native 32px-per-tile resolution with hard
 * pixels and no anti-aliasing. Light falls from the top left; lit edges
 * face up and left, shade piles into the bottom right. The shared
 * near-black outline is #2a2431.
 *
 * Deck placement law: the walkable deck top sits at y=10 inside the
 * tile, in the tile's upper third, so a character standing on the deck
 * reads as ON it and the downstream lift math can rely on that row.
 *
 * Sizes and semantics:
 * - `bridgeArchSegH` / `bridgeArchSegV` 64x64 (2x2 tiles), one frame.
 *   One whole stone arch under a two-tile deck. H repeats east-west; V
 *   carries a full-width deck north-south with one lower-half arch bay.
 *   The opening is transparent so the water tile shows through; the
 *   under-arch shadow is baked. Ends are open stone courses, so
 *   neighbouring segments join into whole arches separated by a full
 *   pier, never a cut arch.
 * - `bridgeArchSegHPale` / `bridgeArchSegVPale` 64x64, one frame.
 *   The same shapes in pale carved stone with a subtle ornamental band
 *   along the deck edge.
 * - `bridgeArchSegHBlackstone` / `bridgeArchSegVBlackstone` 64x64,
 *   one frame. The same shapes in dark basalt with ember-warm joints.
 * - `bridgeArchAbut` 32x96 (1x3), one frame. A granite abutment block:
 *   a bank-side overhang on the top row, the deck landing in the middle
 *   row (deck top at y=42, ten pixels into the run's end tile), and a
 *   broad water-side base on the bottom row. The deck band is open at
 *   its left and right edges so a deck end lands flush.
 * - `bridgeArchAbutPale` / `bridgeArchAbutBlackstone` 32x96, one frame.
 *   The same block in the pale and blackstone palettes.
 * - `bridgeAbutFill` 32x64 (1x2), one frame. Solid stone under a deck,
 *   no arch opening, used to pad a span to even length.
 * - `bridgeAbutFillPale` / `bridgeAbutFillBlackstone` 32x64, one frame.
 *   The same fill in the pale and blackstone palettes.
 * - `bridgePlankSegH` / `bridgePlankSegV` 64x64 (2x2), one frame.
 *   A two-tile timber deck: cross-planks with grain joints, rope posts
 *   along both edges, and the water shadow baked beneath. H repeats
 *   east-west; V carries a full-width plank deck north-south with one
 *   lower-half cross-beam bay.
 * - `bridgePlankAbut` 32x64 (1x2), one frame. A timber bridgehead on
 *   stone footings.
 * - `bridgePlankSlab` 32x64 (1x2), one frame. A single-tile deck for
 *   length-1 runs: a stone-capped timber slab with one rope post each
 *   side, on a stone pier.
 *
 * Nothing animates: every sprite holds its single frame for 1000ms.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Grid helpers                                                        */
/* ------------------------------------------------------------------ */

function emptyGrid(width: number, height: number): string[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => '.'))
}

function put(grid: string[][], x: number, y: number, ch: string): void {
  if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) grid[y][x] = ch
}

function frame(grid: string[][]): PixelFrame {
  return grid.map((row) => row.join(''))
}

function spriteOf(palette: PixelPalette, frames: PixelFrame[]): PixelSprite {
  return { palette, frames, frameMs: 1000 }
}

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

const GRANITE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared near-black outline
  s: '#c9b79a', // stone lit face
  S: '#a89478', // stone body
  t: '#7d6b55', // stone shade
  k: '#5a4a3a', // stone joint / mortar
  w: '#e0bc84', // worn path lit edge
  W: '#cfa06a', // worn path body
  d: '#8a6238', // worn path shade
  L: '#e0b47a', // post lit top
  r: '#a97a4e', // post body
  R: '#7c5233', // post shade
  e: '#efe3c4', // pale rope
  h: 'rgba(20, 30, 40, 0.22)', // near under-deck shadow
  H: 'rgba(20, 30, 40, 0.12)', // far under-deck shadow
  m: '#5f9e5a', // bank moss
  M: '#3f7a44' // bank moss shade
}

const PALE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared near-black outline
  s: '#f2e6c8', // cream stone lit face
  S: '#dcc9a4', // parchment stone body
  t: '#b8a17c', // parchment stone shade
  k: '#8a7458', // pale stone joint
  w: '#f6e2b0', // worn path lit edge
  W: '#e2c48c', // worn path body
  d: '#b08a58', // worn path shade
  L: '#e8c88e', // post lit top
  r: '#b08a5a', // post body
  R: '#84603c', // post shade
  e: '#f6ecd2', // pale rope
  q: '#f8ecc8', // carved ornament light
  Q: '#c9a86a', // carved ornament shade
  h: 'rgba(20, 30, 40, 0.22)', // near under-deck shadow
  H: 'rgba(20, 30, 40, 0.12)', // far under-deck shadow
  m: '#7aa86a', // bank moss
  M: '#4f7a44' // bank moss shade
}

const BLACKSTONE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared near-black outline
  s: '#6e6874', // basalt lit face
  S: '#4a4550', // basalt body
  t: '#2e2a34', // basalt shade
  k: '#1e1a22', // basalt joint
  j: '#c2542f', // ember-warm joint accent
  w: '#d8a878', // worn path lit edge
  W: '#b8845a', // worn path body
  d: '#7a5238', // worn path shade
  L: '#d88a4a', // post lit top, ember-warm
  r: '#8a5a3a', // post body
  R: '#5a3a28', // post shade
  e: '#e8d8b8', // pale rope
  h: 'rgba(20, 30, 40, 0.22)', // near under-deck shadow
  H: 'rgba(20, 30, 40, 0.12)', // far under-deck shadow
  m: '#5a4a3a', // ash moss
  M: '#3a2e28' // ash moss shade
}

const PLANK_PALETTE: PixelPalette = {
  o: '#2a2431', // shared near-black outline
  L: '#e0b47a', // post lit top
  l: '#d9a86a', // plank lit edge
  p: '#b8875a', // plank body
  d: '#8f6238', // plank shade / seam
  k: '#5a3a24', // dark gap between boards / knot
  r: '#a97a4e', // post body
  R: '#7c5233', // post shade
  e: '#efe3c4', // pale rope
  s: '#c9b79a', // stone footing lit face
  S: '#a89478', // stone footing body
  t: '#7d6b55', // stone footing shade
  j: '#5a4a3a', // stone footing joint
  w: '#e8c48f', // worn path lit edge
  W: '#cfa06a', // worn path body
  v: '#a97a4e', // worn path shade
  h: 'rgba(20, 30, 40, 0.22)', // near water shadow
  H: 'rgba(20, 30, 40, 0.12)', // far water shadow
  m: '#5f9e5a', // bank moss
  M: '#3f7a44' // bank moss shade
}

/* ------------------------------------------------------------------ */
/* Stone courses                                                       */
/* ------------------------------------------------------------------ */

interface StoneStyle {
  lit: string
  body: string
  shade: string
  joint: string
  accent?: string
  accentEvery?: number
}

const GRANITE_STONE: StoneStyle = {
  lit: 's',
  body: 'S',
  shade: 't',
  joint: 'k'
}

const PALE_STONE: StoneStyle = {
  lit: 's',
  body: 'S',
  shade: 't',
  joint: 'k'
}

const BLACKSTONE_STONE: StoneStyle = {
  lit: 's',
  body: 'S',
  shade: 't',
  joint: 'k',
  accent: 'j',
  accentEvery: 3
}

function stoneStyleFor(style: 'granite' | 'pale' | 'blackstone'): StoneStyle {
  if (style === 'pale') return PALE_STONE
  if (style === 'blackstone') return BLACKSTONE_STONE
  return GRANITE_STONE
}

/**
 * Fill a rectangle with staggered stone courses. The top row of each
 * block is lit, the left column is lit, the bottom row and right column
 * are shaded, and the mortar lines are joints. The pattern is keyed to
 * the rectangle's own origin, so a 32px fill and a 64px segment share
 * the same 16px block rhythm and join without a seam.
 */
function stoneCourses(
  grid: string[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stone: StoneStyle,
  courseH = 6,
  blockW = 16,
  seed = 0
): void {
  for (let y = y0; y <= y1; y++) {
    const course = Math.floor((y - y0) / courseH)
    const row = (y - y0) % courseH
    const offset = (course % 2) * (blockW / 2)
    for (let x = x0; x <= x1; x++) {
      const gx = x - x0 + offset
      const block = Math.floor(gx / blockW)
      const col = ((gx % blockW) + blockW) % blockW
      const jointRow = row === courseH - 1
      const jointCol = col === 0
      let ch: string
      if (jointRow || jointCol) {
        ch = stone.joint
        if (stone.accent && stone.accentEvery && (course + block + seed) % stone.accentEvery === 0) {
          ch = stone.accent
        }
      } else if (row === 0 || col === 1) {
        ch = stone.lit
      } else if (row === courseH - 2 || col === blockW - 1) {
        ch = stone.shade
      } else {
        ch = stone.body
      }
      put(grid, x, y, ch)
    }
  }
}

/**
 * The semicircular arch ring plus its vertical jamb legs. The ring is
 * split into voussoirs with joint lines; the left half catches the
 * light and the right half falls into shade. The inner and outer edges
 * are joints, so the opening reads as a carved stone arch.
 */
function drawArchRing(
  grid: string[][],
  cx: number,
  springY: number,
  innerR: number,
  outerR: number,
  stone: StoneStyle,
  voussoirs: number
): void {
  const x0 = Math.floor(cx - outerR) - 1
  const x1 = Math.ceil(cx + outerR) + 1
  const y0 = Math.floor(springY - outerR) - 1
  for (let y = y0; y <= springY; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx
      const dy = springY - y
      const r = Math.hypot(dx, dy)
      if (r < innerR || r > outerR) continue
      const angle = Math.atan2(dy, dx)
      const v = Math.floor((angle / Math.PI) * voussoirs)
      const radial = (angle / Math.PI) * voussoirs
      const inJoint = r < innerR + 1 || r > outerR - 1 || radial - Math.floor(radial) < 0.09
      let ch: string
      if (inJoint) {
        ch = stone.joint
        if (stone.accent && v % 3 === 0) ch = stone.accent
      } else if (Math.cos(angle) < -0.25) {
        ch = stone.lit
      } else if (Math.cos(angle) > 0.35) {
        ch = stone.shade
      } else {
        ch = stone.body
      }
      put(grid, x, y, ch)
    }
  }

  // Vertical jamb legs continue the ring down to the waterline.
  for (const side of [-1, 1] as const) {
    const innerX = Math.round(cx + side * innerR)
    const outerX = Math.round(cx + side * outerR)
    const lo = Math.min(innerX, outerX)
    const hi = Math.max(innerX, outerX)
    for (let y = springY; y <= 63; y++) {
      for (let x = lo; x <= hi; x++) {
        const edge = x === lo || x === hi
        const ch = edge ? stone.joint : side < 0 ? stone.lit : stone.shade
        put(grid, x, y, ch)
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Deck and railing language                                           */
/* ------------------------------------------------------------------ */

/** The eight-row stone deck band. The walkable top is row 10. */
function drawStoneDeck(grid: string[][], width: number): void {
  for (let x = 0; x < width; x++) {
    put(grid, x, 10, 's')
    put(grid, x, 11, 'S')
    put(grid, x, 12, 'W')
    put(grid, x, 13, 'W')
    put(grid, x, 14, 'S')
    put(grid, x, 15, 't')
    put(grid, x, 16, 'h')
    put(grid, x, 17, 'H')
  }
}

/** A subtle carved band above the pale deck edge. */
function drawPaleOrnament(grid: string[][], width: number): void {
  for (let x = 0; x < width; x++) {
    put(grid, x, 9, x % 6 === 0 ? 'Q' : 'q')
    if (x % 6 === 3) put(grid, x, 8, 'Q')
  }
}

/** A hint of ember in the blackstone deck's shaded course. */
function drawBlackstoneEmbers(grid: string[][], width: number): void {
  for (let x = 0; x < width; x++) {
    if (x % 9 === 0) put(grid, x, 15, 'j')
  }
}

/** A pale rope line sagging one pixel between posts, open at both ends. */
function drawRope(grid: string[][], y: number, postXs: number[], postW: number, width: number): void {
  // Virtual posts one rhythm beyond each end let the sag continue across
  // a segment seam instead of flattening at the open edge.
  const extended = [postXs[0] - 16, ...postXs, postXs[postXs.length - 1] + 16]
  for (let x = 0; x < width; x++) {
    let sag = 0
    for (let i = 0; i < extended.length - 1; i++) {
      const start = extended[i] + postW
      const end = extended[i + 1] - 1
      if (x >= start && x <= end) {
        const t = (x - start) / Math.max(1, end - start)
        sag = Math.round(Math.sin(Math.PI * t) * 1)
        break
      }
    }
    put(grid, x, y + sag, 'e')
  }
}

/** Posts on the north (above deck) or south (below deck) long edge. */
function drawPosts(grid: string[][], postXs: number[], postW: number, north: boolean): void {
  for (const x0 of postXs) {
    for (let dx = 0; dx < postW; dx++) {
      const x = x0 + dx
      if (north) {
        put(grid, x, 6, 'o')
        put(grid, x, 7, 'L')
        put(grid, x, 8, 'r')
        put(grid, x, 9, 'R')
      } else {
        put(grid, x, 17, 'L')
        put(grid, x, 18, 'r')
        put(grid, x, 19, 'R')
        put(grid, x, 20, 'o')
      }
    }
  }
}

/** A pale rope line sagging one pixel inward between posts, open at both ends. */
function drawRopeV(
  grid: string[][],
  x: number,
  postYs: number[],
  postH: number,
  height: number,
  inward: 1 | -1
): void {
  // Virtual posts one rhythm beyond each end keep the sag continuous
  // across a north-south seam.
  const extended = [postYs[0] - 16, ...postYs, postYs[postYs.length - 1] + 16]
  for (let y = 0; y < height; y++) {
    let sag = 0
    for (let i = 0; i < extended.length - 1; i++) {
      const start = extended[i] + postH
      const end = extended[i + 1] - 1
      if (y >= start && y <= end) {
        const t = (y - start) / Math.max(1, end - start)
        sag = Math.round(Math.sin(Math.PI * t) * 1)
        break
      }
    }
    put(grid, x + sag * inward, y, 'e')
  }
}

/** Posts on the west or east long edge of a north-south deck. */
function drawPostsV(grid: string[][], postYs: number[], postH: number, x0: number): void {
  for (const y0 of postYs) {
    for (let dy = 0; dy < postH; dy++) {
      const y = y0 + dy
      const ch = dy === 0 ? 'o' : dy === 1 ? 'L' : dy === postH - 1 ? 'R' : 'r'
      for (let dx = 0; dx < 3; dx++) put(grid, x0 + dx, y, ch)
    }
  }
}

/* ------------------------------------------------------------------ */
/* Arch segment: 64x64, one whole arch                                 */
/* ------------------------------------------------------------------ */

type ArchStyle = 'granite' | 'pale' | 'blackstone'

const ARCH_CX = 31.5
const ARCH_SPRING_Y = 46
const ARCH_INNER_R = 20
const ARCH_OUTER_R = 24

function composeArchSegment(style: ArchStyle): PixelFrame {
  const grid = emptyGrid(64, 64)
  const stone = stoneStyleFor(style)

  // Solid stone from below the deck to the waterline; the opening is
  // carved out of it so the spandrel and piers share one course rhythm.
  stoneCourses(grid, 0, 18, 63, 63, stone, 6, 16, style === 'blackstone' ? 1 : 0)

  // Carve the whole opening: a semicircle down to the springing, then
  // vertical jambs to the bottom row. The opening stays transparent so
  // the water tile underneath shows through.
  for (let x = 0; x < 64; x++) {
    const dx = x - ARCH_CX
    if (Math.abs(dx) > ARCH_INNER_R) continue
    const intrados = ARCH_SPRING_Y - Math.sqrt(ARCH_INNER_R * ARCH_INNER_R - dx * dx)
    const top = Math.ceil(intrados)
    for (let y = top; y < 64; y++) put(grid, x, y, '.')
  }

  // Baked under-arch shadow: a soft band following the intrados, plus
  // a deeper shadow on the right jamb where the top-left light cannot
  // reach. These are translucent, so they darken the water below.
  for (let x = 0; x < 64; x++) {
    const dx = x - ARCH_CX
    if (Math.abs(dx) > ARCH_INNER_R) continue
    const intrados = ARCH_SPRING_Y - Math.sqrt(ARCH_INNER_R * ARCH_INNER_R - dx * dx)
    const top = Math.ceil(intrados)
    put(grid, x, top + 1, 'h')
    put(grid, x, top + 2, 'H')
    if ((x + top) % 2 === 0) put(grid, x, top + 3, 'H')
  }
  for (let y = ARCH_SPRING_Y; y < 64; y++) {
    for (let x = 12; x <= 14; x++) put(grid, x, y, 'H')
    for (let x = 49; x <= 51; x++) put(grid, x, y, 'h')
  }

  // The carved arch ring and its jamb legs.
  drawArchRing(grid, ARCH_CX, ARCH_SPRING_Y, ARCH_INNER_R, ARCH_OUTER_R, stone, 9)

  // Deck band and its style-specific trim.
  drawStoneDeck(grid, 64)
  if (style === 'pale') drawPaleOrnament(grid, 64)
  if (style === 'blackstone') drawBlackstoneEmbers(grid, 64)

  // Railings along both long deck edges. The posts are placed on a
  // 16px rhythm and the rope runs open to both ends, so neighbouring
  // segments continue the same rhythm.
  const postXs = [6, 22, 38, 54]
  drawRope(grid, 7, postXs, 3, 64)
  drawRope(grid, 18, postXs, 3, 64)
  drawPosts(grid, postXs, 3, true)
  drawPosts(grid, postXs, 3, false)

  // Ink outline where the piers meet the water.
  for (let x = 0; x <= 11; x++) put(grid, x, 63, 'o')
  for (let x = 52; x <= 63; x++) put(grid, x, 63, 'o')

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Arch segment V: 64x64, full-width north-south deck, one arch bay    */
/* ------------------------------------------------------------------ */

function composeArchSegmentV(style: ArchStyle): PixelFrame {
  const grid = emptyGrid(64, 64)
  const stone = stoneStyleFor(style)

  // Full-width stone deck surface running north-south. The 8px course
  // height divides 64, so stacked segments continue the courses across
  // the seam instead of resetting mid-course.
  stoneCourses(grid, 0, 0, 63, 63, stone, 8, 16, style === 'blackstone' ? 1 : 0)

  // Worn path down the middle, starting at the walkable top row y=10.
  for (let y = 10; y < 64; y++) {
    for (let x = 24; x <= 39; x++) {
      const ch = x === 24 ? 'w' : x === 39 ? 'd' : 'W'
      put(grid, x, y, ch)
    }
  }
  for (let x = 24; x <= 39; x++) put(grid, x, 10, 'w')

  // One segmental arch bay in the lower half, spanning the full width.
  // The crown is y=32, the springing y=38, and the opening runs to y=55;
  // the stone above is the deck and the stone below is the far pier.
  const bayBottom = 55
  const archTop = (x: number): number => 38 - Math.round(6 * Math.sin((Math.PI * x) / 63))
  for (let x = 0; x < 64; x++) {
    const top = archTop(x)
    for (let y = top; y <= bayBottom; y++) put(grid, x, y, '.')
  }
  for (let x = 0; x < 64; x++) {
    const top = archTop(x)
    put(grid, x, top - 1, 't')
    put(grid, x, top + 1, 'h')
    put(grid, x, top + 2, 'H')
    if ((x + top) % 2 === 0) put(grid, x, top + 3, 'H')
  }

  // Pale carved band just inside the west and east railings, on stone
  // only so the arch bay's sides stay open.
  if (style === 'pale') {
    for (let y = 0; y < 64; y++) {
      if (grid[y][3] !== '.') put(grid, 3, y, y % 6 === 0 ? 'Q' : 'q')
      if (grid[y][60] !== '.') put(grid, 60, y, y % 6 === 0 ? 'Q' : 'q')
      if (y % 6 === 3) {
        if (grid[y][4] !== '.') put(grid, 4, y, 'Q')
        if (grid[y][59] !== '.') put(grid, 59, y, 'Q')
      }
    }
  }
  // Blackstone ember hints in the deck mortar, on stone only.
  if (style === 'blackstone') {
    for (let y = 0; y < 64; y++) {
      if (y % 9 === 0) {
        if (grid[y][8] !== '.') put(grid, 8, y, 'j')
        if (grid[y][56] !== '.') put(grid, 56, y, 'j')
      }
    }
  }

  // Rope-post railings along the west and east outer edges.
  const postYs = [6, 22, 38, 54]
  drawRopeV(grid, 1, postYs, 4, 64, 1)
  drawRopeV(grid, 62, postYs, 4, 64, -1)
  drawPostsV(grid, postYs, 4, 0)
  drawPostsV(grid, postYs, 4, 61)

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Arch abutment: 32x96, middle row on the run's end tile              */
/* ------------------------------------------------------------------ */

function composeArchAbut(style: ArchStyle): PixelFrame {
  const grid = emptyGrid(32, 96)
  const stone = stoneStyleFor(style)

  // Top row: the bank-side overhang. A capped stone wall rises from
  // the bank; the top fourteen pixels stay transparent so the bank
  // shows above the block instead of reading as a tower.
  stoneCourses(grid, 0, 17, 31, 31, stone, 6, 16, 2)
  for (let y = 14; y <= 31; y++) {
    put(grid, 0, y, 'o')
    put(grid, 31, y, 'o')
  }
  for (let x = 0; x <= 31; x++) put(grid, x, 14, 'o')
  for (let x = 1; x <= 30; x++) {
    put(grid, x, 15, 's')
    put(grid, x, 16, 'S')
  }
  for (let x = 1; x <= 30; x++) put(grid, x, 31, 'h')
  for (const [x, y] of [[1, 15], [2, 15], [29, 15], [30, 15], [1, 16], [30, 16]] as const) {
    put(grid, x, y, x < 16 ? 'm' : 'M')
  }

  // Middle row: ten pixels of stone above the deck, then the deck
  // landing at y=42..49 (deck top ten pixels into the end tile), then
  // the body below the deck.
  stoneCourses(grid, 0, 32, 31, 41, stone, 6, 16, 3)
  for (let y = 32; y <= 41; y++) {
    put(grid, 0, y, 'o')
    put(grid, 31, y, 'o')
  }
  for (let x = 1; x <= 30; x++) put(grid, x, 41, 'h')
  if (style === 'pale') {
    for (let x = 1; x <= 30; x++) {
      put(grid, x, 40, x % 6 === 0 ? 'Q' : 'q')
      if (x % 6 === 3) put(grid, x, 39, 'Q')
    }
  }
  for (let x = 0; x <= 31; x++) {
    put(grid, x, 42, 's')
    put(grid, x, 43, 'S')
    put(grid, x, 44, 'W')
    put(grid, x, 45, 'W')
    put(grid, x, 46, 'S')
    put(grid, x, 47, 't')
    put(grid, x, 48, 'h')
    put(grid, x, 49, 'H')
  }
  if (style === 'blackstone') {
    for (let x = 0; x <= 31; x++) {
      if (x % 9 === 0) put(grid, x, 47, 'j')
    }
  }

  // Body below the deck, recessed four pixels on each side so the deck
  // cap visibly overhangs it. Corbels carry the overhang.
  stoneCourses(grid, 4, 50, 27, 63, stone, 6, 16, 4)
  for (let y = 50; y <= 63; y++) {
    put(grid, 4, y, 'o')
    put(grid, 27, y, 'o')
  }
  for (let x = 0; x <= 31; x++) put(grid, x, 50, 'h')
  for (const x of [0, 1, 2, 3, 28, 29, 30, 31] as const) {
    put(grid, x, 50, 't')
    put(grid, x, 51, 'S')
    put(grid, x, 52, 't')
  }

  // Bottom row: the body continues, then the base widens into a broad
  // anchored footing. The bottom edge is the ink waterline.
  stoneCourses(grid, 4, 64, 27, 75, stone, 6, 16, 5)
  for (let y = 64; y <= 75; y++) {
    put(grid, 4, y, 'o')
    put(grid, 27, y, 'o')
  }
  stoneCourses(grid, 0, 76, 31, 95, stone, 6, 16, 6)
  for (let y = 76; y <= 95; y++) {
    put(grid, 0, y, 'o')
    put(grid, 31, y, 'o')
  }
  for (let x = 0; x <= 31; x++) put(grid, x, 95, 'o')
  for (let x = 1; x <= 30; x++) {
    put(grid, x, 76, 's')
    put(grid, x, 77, 'S')
    put(grid, x, 78, 't')
  }

  // Bridgehead posts terminate the railing at both ends of the landing.
  for (const x0 of [0, 29] as const) {
    for (let dx = 0; dx < 3; dx++) {
      const x = x0 + dx
      put(grid, x, 38, 'o')
      put(grid, x, 39, 'L')
      put(grid, x, 40, 'r')
      put(grid, x, 41, 'R')
      put(grid, x, 49, 'L')
      put(grid, x, 50, 'r')
      put(grid, x, 51, 'R')
      put(grid, x, 52, 'o')
    }
  }

  // The railing rope spans the landing between the bridgehead posts.
  for (let x = 3; x <= 28; x++) {
    const t = (x - 3) / 25
    const sag = Math.round(Math.sin(Math.PI * t) * 1)
    put(grid, x, 39 + sag, 'e')
    put(grid, x, 50 + sag, 'e')
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Abutment fill: 32x64, solid stone under a deck                      */
/* ------------------------------------------------------------------ */

function composeAbutFill(style: ArchStyle): PixelFrame {
  const grid = emptyGrid(32, 64)
  const stone = stoneStyleFor(style)

  stoneCourses(grid, 0, 18, 31, 63, stone, 6, 16, style === 'blackstone' ? 7 : 0)
  drawStoneDeck(grid, 32)
  if (style === 'pale') drawPaleOrnament(grid, 32)
  if (style === 'blackstone') drawBlackstoneEmbers(grid, 32)

  const postXs = [5, 21]
  drawRope(grid, 7, postXs, 3, 32)
  drawRope(grid, 18, postXs, 3, 32)
  drawPosts(grid, postXs, 3, true)
  drawPosts(grid, postXs, 3, false)

  for (let x = 0; x <= 31; x++) put(grid, x, 63, 'o')

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Plank segment: 64x64, two-tile timber deck                          */
/* ------------------------------------------------------------------ */

const PLANK_BOARD_W = 8

function composePlankSegment(): PixelFrame {
  const grid = emptyGrid(64, 64)

  // Cross-planks: vertical boards across the east-west span, each with
  // a lit west edge, a body, a shaded seam and a dark gap. The worn
  // band through the middle swaps in the lighter path tones.
  for (let y = 10; y <= 21; y++) {
    for (let x = 0; x < 64; x++) {
      const col = x % PLANK_BOARD_W
      let ch = 'p'
      if (col === 0) ch = 'l'
      else if (col === PLANK_BOARD_W - 2) ch = 'd'
      else if (col === PLANK_BOARD_W - 1) ch = 'k'
      if (y >= 14 && y <= 17) {
        if (ch === 'l') ch = 'w'
        else if (ch === 'p') ch = 'W'
        else if (ch === 'd') ch = 'v'
      }
      put(grid, x, y, ch)
    }
  }

  // Grain joints: short horizontal checks inside the boards, plus a
  // knot in every other board.
  for (let board = 0; board < 64 / PLANK_BOARD_W; board++) {
    const x0 = board * PLANK_BOARD_W
    const gy = 12 + (board % 3)
    for (let dx = 1; dx <= 4; dx++) put(grid, x0 + dx, gy, 'd')
    if (board % 2 === 0) put(grid, x0 + 2, 19, 'k')
  }

  // Railings along both long edges.
  const postXs = [6, 22, 38, 54]
  drawRope(grid, 6, postXs, 3, 64)
  drawRope(grid, 22, postXs, 3, 64)
  for (const x0 of postXs) {
    for (let dx = 0; dx < 3; dx++) {
      const x = x0 + dx
      put(grid, x, 5, 'o')
      put(grid, x, 6, 'L')
      put(grid, x, 7, 'r')
      put(grid, x, 8, 'R')
      put(grid, x, 9, 'o')
      put(grid, x, 21, 'L')
      put(grid, x, 22, 'r')
      put(grid, x, 23, 'R')
      put(grid, x, 24, 'o')
    }
  }

  // The deck casts a soft shadow onto the water below; light comes from
  // the top left, so the far row leans a pixel to the right.
  for (let x = 1; x <= 62; x++) put(grid, x, 26, 'h')
  for (let x = 2; x <= 62; x++) put(grid, x, 27, 'H')
  for (let x = 2; x <= 61; x++) {
    if ((x + 27) % 2 === 0) put(grid, x, 28, 'H')
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Plank segment V: 64x64, full-width north-south timber deck          */
/* ------------------------------------------------------------------ */

function composePlankSegmentV(): PixelFrame {
  const grid = emptyGrid(64, 64)

  // Continuous timber deck running north-south. The cross-planks are
  // laid east-west; the 8px board height divides 64, so stacked segments
  // continue the board rhythm across the seam.
  for (let y = 0; y < 64; y++) {
    const row = y % 8
    for (let x = 0; x < 64; x++) {
      let ch = 'p'
      if (row === 0) ch = 'l'
      else if (row === 6) ch = 'd'
      else if (row === 7) ch = 'k'
      if (x >= 24 && x <= 39) {
        if (ch === 'l') ch = 'w'
        else if (ch === 'p') ch = 'W'
        else if (ch === 'd') ch = 'v'
      }
      put(grid, x, y, ch)
    }
  }
  for (let x = 24; x <= 39; x++) put(grid, x, 10, 'w')

  // Grain joints: short vertical checks inside the boards, plus a knot
  // in every other board outside the worn path.
  for (let board = 0; board < 8; board++) {
    const y0 = board * 8
    for (const x of [8, 20, 44, 56] as const) {
      for (let dy = 2; dy <= 4; dy++) put(grid, x, y0 + dy, 'd')
    }
    if (board % 2 === 0) {
      put(grid, 12, y0 + 3, 'k')
      put(grid, 52, y0 + 3, 'k')
    }
  }

  // One cross-beam bay in the lower half: a timber beam across the top
  // of the bay, water below, framed by the deck above and below.
  for (let y = 34; y <= 55; y++) {
    for (let x = 0; x < 64; x++) put(grid, x, y, '.')
  }
  for (let x = 0; x < 64; x++) {
    put(grid, x, 34, 'L')
    put(grid, x, 35, 'r')
    put(grid, x, 36, 'R')
  }
  for (let x = 0; x < 64; x++) {
    put(grid, x, 37, 'h')
    put(grid, x, 38, 'H')
    if (x % 2 === 0) put(grid, x, 39, 'H')
  }

  // Rope-post railings along the west and east outer edges.
  const postYs = [6, 22, 38, 54]
  drawRopeV(grid, 1, postYs, 4, 64, 1)
  drawRopeV(grid, 62, postYs, 4, 64, -1)
  drawPostsV(grid, postYs, 4, 0)
  drawPostsV(grid, postYs, 4, 61)

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Plank abutment: 32x64, timber bridgehead on stone footings          */
/* ------------------------------------------------------------------ */

function composePlankAbut(): PixelFrame {
  const grid = emptyGrid(32, 64)

  // Stone footing: a narrow pier under the deck that widens into a
  // broad base at the waterline.
  stoneCourses(grid, 4, 18, 27, 55, GRANITE_STONE, 6, 16, 8)
  stoneCourses(grid, 0, 56, 31, 63, GRANITE_STONE, 6, 16, 9)
  for (let y = 18; y <= 55; y++) {
    put(grid, 4, y, 'o')
    put(grid, 27, y, 'o')
  }
  for (let y = 56; y <= 63; y++) {
    put(grid, 0, y, 'o')
    put(grid, 31, y, 'o')
  }
  for (let x = 0; x <= 31; x++) put(grid, x, 63, 'o')
  for (let x = 1; x <= 30; x++) {
    put(grid, x, 56, 's')
    put(grid, x, 57, 'S')
    put(grid, x, 58, 't')
  }

  // Timber deck: board ends across the bridgehead, with a worn band.
  for (let y = 10; y <= 17; y++) {
    for (let x = 0; x <= 31; x++) {
      const col = x % 4
      let ch = 'p'
      if (col === 0) ch = 'l'
      else if (col === 3) ch = 'd'
      if (y >= 13 && y <= 15) {
        if (ch === 'l') ch = 'w'
        else if (ch === 'p') ch = 'W'
        else if (ch === 'd') ch = 'v'
      }
      put(grid, x, y, ch)
    }
  }
  for (let x = 1; x <= 30; x += 4) put(grid, x, 12, 'd')

  // Timber bridgehead: two posts on each long edge, a top crossbeam,
  // and diagonal braces down to the deck.
  for (const x0 of [4, 24] as const) {
    for (let dx = 0; dx < 4; dx++) {
      const x = x0 + dx
      put(grid, x, 4, 'o')
      put(grid, x, 5, 'L')
      put(grid, x, 6, 'r')
      put(grid, x, 7, 'r')
      put(grid, x, 8, 'R')
      put(grid, x, 9, 'o')
      put(grid, x, 17, 'L')
      put(grid, x, 18, 'r')
      put(grid, x, 19, 'R')
      put(grid, x, 20, 'o')
    }
  }
  for (let x = 2; x <= 29; x++) {
    put(grid, x, 6, 'L')
    put(grid, x, 7, 'R')
    put(grid, x, 18, 'L')
    put(grid, x, 19, 'R')
  }
  for (let i = 0; i < 5; i++) {
    put(grid, 8 + i, 9 + i, 'r')
    put(grid, 9 + i, 9 + i, 'R')
    put(grid, 23 - i, 9 + i, 'r')
    put(grid, 22 - i, 9 + i, 'R')
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Plank slab: 32x64, single-tile deck with stone caps                 */
/* ------------------------------------------------------------------ */

function composePlankSlab(): PixelFrame {
  const grid = emptyGrid(32, 64)

  // Stone pier under the slab, widening into a base at the waterline.
  stoneCourses(grid, 4, 18, 27, 55, GRANITE_STONE, 6, 16, 10)
  stoneCourses(grid, 0, 56, 31, 63, GRANITE_STONE, 6, 16, 11)
  for (let y = 18; y <= 55; y++) {
    put(grid, 4, y, 'o')
    put(grid, 27, y, 'o')
  }
  for (let y = 56; y <= 63; y++) {
    put(grid, 0, y, 'o')
    put(grid, 31, y, 'o')
  }
  for (let x = 0; x <= 31; x++) put(grid, x, 63, 'o')
  for (let x = 1; x <= 30; x++) {
    put(grid, x, 56, 's')
    put(grid, x, 57, 'S')
    put(grid, x, 58, 't')
  }

  // Timber slab between the stone caps.
  for (let y = 10; y <= 17; y++) {
    for (let x = 4; x <= 27; x++) {
      const col = (x - 4) % 4
      let ch = 'p'
      if (col === 0) ch = 'l'
      else if (col === 3) ch = 'd'
      if (y >= 13 && y <= 15) {
        if (ch === 'l') ch = 'w'
        else if (ch === 'p') ch = 'W'
        else if (ch === 'd') ch = 'v'
      }
      put(grid, x, y, ch)
    }
  }
  for (let x = 5; x <= 26; x += 4) put(grid, x, 12, 'd')

  // Stone caps at both deck ends, seated on the pier.
  for (const x0 of [0, 28] as const) {
    for (let y = 8; y <= 19; y++) {
      for (let dx = 0; dx < 4; dx++) {
        const x = x0 + dx
        let ch = 'S'
        if (y === 8) ch = 's'
        else if (y === 9) ch = 's'
        else if (y >= 18) ch = 't'
        else if (dx === 0) ch = 's'
        else if (dx === 3) ch = 't'
        put(grid, x, y, ch)
      }
    }
    for (let y = 8; y <= 19; y++) {
      put(grid, x0 === 0 ? 0 : 31, y, 'o')
    }
    for (let dx = 0; dx < 4; dx++) put(grid, x0 + dx, 8, 'o')
  }

  // One rope post each side, with the rope running out to the caps.
  for (const x0 of [14] as const) {
    for (let dx = 0; dx < 4; dx++) {
      const x = x0 + dx
      put(grid, x, 5, 'o')
      put(grid, x, 6, 'L')
      put(grid, x, 7, 'r')
      put(grid, x, 8, 'R')
      put(grid, x, 9, 'o')
      put(grid, x, 17, 'L')
      put(grid, x, 18, 'r')
      put(grid, x, 19, 'R')
      put(grid, x, 20, 'o')
    }
  }
  for (let x = 4; x <= 13; x++) {
    const sag = Math.round(Math.sin(((x - 4) / 9) * Math.PI) * 1)
    put(grid, x, 6 + sag, 'e')
    put(grid, x, 18 + sag, 'e')
  }
  for (let x = 18; x <= 27; x++) {
    const sag = Math.round(Math.sin(((x - 18) / 9) * Math.PI) * 1)
    put(grid, x, 6 + sag, 'e')
    put(grid, x, 18 + sag, 'e')
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Composed frames                                                     */
/* ------------------------------------------------------------------ */

const ARCH_SEG_H = composeArchSegment('granite')
const ARCH_SEG_H_PALE = composeArchSegment('pale')
const ARCH_SEG_H_BLACKSTONE = composeArchSegment('blackstone')
const ARCH_SEG_V = composeArchSegmentV('granite')
const ARCH_SEG_V_PALE = composeArchSegmentV('pale')
const ARCH_SEG_V_BLACKSTONE = composeArchSegmentV('blackstone')
const ARCH_ABUT = composeArchAbut('granite')
const ARCH_ABUT_PALE = composeArchAbut('pale')
const ARCH_ABUT_BLACKSTONE = composeArchAbut('blackstone')
const ABUT_FILL = composeAbutFill('granite')
const ABUT_FILL_PALE = composeAbutFill('pale')
const ABUT_FILL_BLACKSTONE = composeAbutFill('blackstone')
const PLANK_SEG_H = composePlankSegment()
const PLANK_SEG_V = composePlankSegmentV()
const PLANK_ABUT = composePlankAbut()
const PLANK_SLAB = composePlankSlab()

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const bridgeSprites: Record<string, PixelSprite> = {
  bridgeArchSegH: spriteOf(GRANITE_PALETTE, [ARCH_SEG_H]),
  bridgeArchSegV: spriteOf(GRANITE_PALETTE, [ARCH_SEG_V]),
  bridgeArchSegHPale: spriteOf(PALE_PALETTE, [ARCH_SEG_H_PALE]),
  bridgeArchSegVPale: spriteOf(PALE_PALETTE, [ARCH_SEG_V_PALE]),
  bridgeArchSegHBlackstone: spriteOf(BLACKSTONE_PALETTE, [ARCH_SEG_H_BLACKSTONE]),
  bridgeArchSegVBlackstone: spriteOf(BLACKSTONE_PALETTE, [ARCH_SEG_V_BLACKSTONE]),
  bridgeArchAbut: spriteOf(GRANITE_PALETTE, [ARCH_ABUT]),
  bridgeArchAbutPale: spriteOf(PALE_PALETTE, [ARCH_ABUT_PALE]),
  bridgeArchAbutBlackstone: spriteOf(BLACKSTONE_PALETTE, [ARCH_ABUT_BLACKSTONE]),
  bridgeAbutFill: spriteOf(GRANITE_PALETTE, [ABUT_FILL]),
  bridgeAbutFillPale: spriteOf(PALE_PALETTE, [ABUT_FILL_PALE]),
  bridgeAbutFillBlackstone: spriteOf(BLACKSTONE_PALETTE, [ABUT_FILL_BLACKSTONE]),
  bridgePlankSegH: spriteOf(PLANK_PALETTE, [PLANK_SEG_H]),
  bridgePlankSegV: spriteOf(PLANK_PALETTE, [PLANK_SEG_V]),
  bridgePlankAbut: spriteOf(PLANK_PALETTE, [PLANK_ABUT]),
  bridgePlankSlab: spriteOf(PLANK_PALETTE, [PLANK_SLAB])
}
