/**
 * Southern wave sprite set for Pixelworld.
 *
 * The southern coast and its drowned hinterland: a crooked wizard tower, a
 * crystal field, a hovering island, a faerie ring, a storm lighthouse, and
 * the small shore relics that dress the waterline. Every sprite is authored
 * at native 32px-per-tile resolution with hard pixels and no anti-aliasing.
 * Light falls from the top left; lit edges face up and left, shade piles into
 * the bottom right. The shared near-black outline is #2a2431.
 *
 * Sizes and semantics:
 * - `wizardTower` 96x224 (3x7 tiles), one frame. A leaning slate-blue stone
 *   tower with staggered courses, a crooked star-topped cone, three round
 *   glowing windows, an arched door, and a moon dial on the plinth.
 * - `crystalSpire` 64x128 (2x4), one frame. A tall pale-blue crystal spike
 *   cluster with faceted faces, rubble at the base, and a small shard
 *   floating above the main point.
 * - `crystalSpireMinor` 32x64 (1x2), one frame. A smaller three-shard
 *   cluster with the same pale-blue facets and a tiny floating fleck.
 * - `floatingIsland` 128x96 (4x3), one frame. A grassy island cap with a
 *   tiny copse, a pond, and a waterfall spilling off the right edge, over a
 *   rocky inverted-cone underside. The art stops above the bottom rows so
 *   the renderer can lift it and draw a ground shadow beneath.
 * - `faeRing` 96x96 (3x3), one frame. A ring of pale toadstools with glowing
 *   spots, moonpetal flowers inside, and a faint translucent glow ring on
 *   the moss.
 * - `obelisk` 32x96 (1x3), one frame. A weathered black standing stone with
 *   three glowing runes and a chipped tip.
 * - `lighthouse` 96x192 (3x6), one frame. A red-and-white striped storm
 *   lighthouse: a stone keeper storey with a lit door, a tapered shaft, a
 *   railed gallery, and a warm lamp room under a metal cap.
 * - `bridgeTroll` 64x64 (2x2), one frame. A squat mossy toll troll hunched
 *   under a stone arch, one open palm holding a coin, small tusked grin.
 * - `mythrilVein` 32x32 (1x1), one frame. A rock face split by a pale
 *   blue-green ore vein with bright crystal glints.
 * - `spellBook` 32x32 (1x1), one frame. A 16x16 open tome on a stone
 *   pedestal with faint glyph sparks rising from the pages.
 * - `starShard` 32x64 (1x2), one frame. A warm white-gold star fragment
 *   half-buried at an angle in a dark crater, with a soft glow.
 * - `runeStone` 32x32 (1x1), one frame. A small carved standing stone with
 *   one glowing rune and moss at its foot.
 * - `emberGlass` 32x32 (1x1), one frame. A faceted obsidian chunk with a
 *   hot orange ember trapped inside.
 * - `glowCoral` 32x32 (1x1), one frame. A warm pink-orange coral branch
 *   cluster with pale glowing tips, drawn to sit in water.
 * - `moonPetal` 32x32 (1x1), one frame. A single pale glowing flower drawn
 *   inside a centered 16x16 sub-tile.
 * - `buoy` 16x32 (0.5x1), one frame. A small red-and-white striped mooring
 *   buoy with a tiny bell, bobbing in a band of water.
 * - `seaStack` 32x64 (1x2), one frame. A storm-carved rock pillar with a
 *   flat gull-friendly top, an undercut arch, and foam at the base.
 * - `wreckBow` 64x64 (2x2), one frame. The broken bow of a wrecked ship,
 *   beached at an angle with exposed ribs, a hanging bell, and sand.
 *
 * Nothing animates: every sprite holds its single frame for 1000ms. The
 * renderer schedules all motion.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { cellNoise, outlineSilhouette } from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Grid helpers                                                        */
/* ------------------------------------------------------------------ */

function emptyGrid(width: number, height: number): string[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => '.'))
}

function put(grid: string[][], x: number, y: number, ch: string): void {
  const row = grid[y]
  if (row !== undefined && x >= 0 && x < row.length) row[x] = ch
}

function get(grid: string[][], x: number, y: number): string {
  return grid[y]?.[x] ?? '.'
}

function run(grid: string[][], x0: number, x1: number, y: number, ch: string): void {
  for (let x = x0; x <= x1; x++) put(grid, x, y, ch)
}

function rect(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  for (let y = y0; y <= y1; y++) run(grid, x0, x1, y, ch)
}

function ellipse(grid: string[][], cx: number, cy: number, rx: number, ry: number, ch: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      if (dx * dx + dy * dy <= 1) put(grid, x, y, ch)
    }
  }
}

/** Overlay a ring without erasing the art beneath it. */
function ellipseRing(grid: string[][], cx: number, cy: number, rx: number, ry: number, width: number, ch: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d <= 1 && d >= 1 - width / Math.max(rx, ry)) put(grid, x, y, ch)
    }
  }
}

function line(grid: string[][], x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps
    put(grid, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), ch)
  }
}

/** Even-odd scanline polygon fill, used for crystals, hulls, and stone faces. */
function fillPolygon(grid: string[][], points: ReadonlyArray<readonly [number, number]>, ch: string): void {
  if (points.length < 3) return
  const minY = Math.floor(Math.min(...points.map((p) => p[1])))
  const maxY = Math.ceil(Math.max(...points.map((p) => p[1])))
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = []
    for (let i = 0; i < points.length; i++) {
      const a = points[i]
      const b = points[(i + 1) % points.length]
      if (a === undefined || b === undefined) continue
      const [x0, y0] = a
      const [x1, y1] = b
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        const t = (y - y0) / (y1 - y0)
        xs.push(x0 + (x1 - x0) * t)
      }
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const left = xs[i]
      const right = xs[i + 1]
      if (left === undefined || right === undefined) continue
      for (let x = Math.round(left); x <= Math.round(right); x++) put(grid, x, y, ch)
    }
  }
}

function fillStar(grid: string[][], cx: number, cy: number, outer: number, inner: number, ch: string): void {
  const points: Array<readonly [number, number]> = []
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const radius = i % 2 === 0 ? outer : inner
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius])
  }
  fillPolygon(grid, points, ch)
}

function frame(grid: string[][]): PixelFrame {
  return grid.map((row) => row.join(''))
}

function spriteOf(palette: PixelPalette, frames: PixelFrame[]): PixelSprite {
  return { palette, frames, frameMs: 1000 }
}

function hasNeighbor(grid: string[][], x: number, y: number, chars: string): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue
      if (chars.includes(get(grid, x + dx, y + dy))) return true
    }
  }
  return false
}

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

const WIZARD_TOWER_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#93a7c0', // slate lit edge
  l: '#7a8ea8', // slate light
  m: '#61748e', // slate mid
  s: '#4a5c74', // slate shade
  d: '#36465c', // slate deep
  D: '#263244', // mortar and dark openings
  R: '#4a5f8a', // roof lit
  r: '#35476b', // roof base
  q: '#263450', // roof shade
  Q: '#1a2438', // roof deep
  y: '#d9b45a', // gold
  Y: '#f2d98e', // gold light
  z: '#a67c34', // gold shade
  w: '#ffc46a', // window glow
  W: '#fff2c8', // window bright
  v: '#d98a3a', // window deep
  M: '#cfe0f0', // moon dial pale
  N: '#9fb6cc', // moon dial shade
  g: '#4f7a43', // moss
  G: '#7aa45c' // moss light
}

const CRYSTAL_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  W: '#f2fdff', // crystal white highlight
  w: '#d8f6fa', // crystal pale
  I: '#a8e4f0', // crystal light
  i: '#7cc8e0', // crystal mid
  T: '#4f9ab8', // crystal shade
  t: '#2f6f8c', // crystal deep
  D: '#1e4a5e', // crystal darkest facet
  R: '#6e7a86', // base rock lit
  r: '#55616e', // base rock base
  q: '#3e4a58', // base rock shade
  Q: '#2a3440', // base rock deep
  g: 'rgba(168, 228, 240, 0.22)' // floating-shard aura
}

const FLOATING_ISLAND_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  G: '#8cc45a', // grass lit
  g: '#6aa84a', // grass base
  d: '#4f7d38', // grass shade
  D: '#3a5c2c', // grass deep
  s: '#a3794e', // soil lit
  S: '#8a6238', // soil base
  t: '#6a4a2e', // soil shade
  R: '#7a8694', // rock lit
  r: '#5e6a78', // rock base
  q: '#46525f', // rock shade
  Q: '#303a46', // rock deep
  W: '#f2fdff', // water bright
  w: '#d8f6fa', // water light
  i: '#8fd8e0', // water mid
  I: '#5fb8c8', // water deep
  T: '#2a6a80', // water darkest
  L: '#a8d47a', // leaf lit
  l: '#7fbf6a', // leaf base
  k: '#5e3c20', // trunk dark
  K: '#8a6238', // trunk light
  p: '#f7c9d8', // flower petal
  P: '#fff2c8' // flower center
}

const FAE_RING_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  G: '#7fbf6a', // moss lit
  g: '#5f9e52', // moss base
  d: '#3f7a44', // moss shade
  D: '#2f5c36', // moss deep
  P: '#f2ecff', // toadstool cap lit
  p: '#d8cff0', // toadstool cap base
  q: '#b0a4cc', // toadstool cap shade
  Q: '#7a6e94', // toadstool cap deep
  S: '#e8e0d0', // stem lit
  s: '#c8bca8', // stem base
  w: '#d8f6fa', // glow spot pale
  W: '#f2fdff', // glow spot bright
  M: '#f2f0ff', // moonpetal lit
  m: '#d8d0f0', // moonpetal base
  n: '#b0a8d8', // moonpetal shade
  y: '#ffe9a8', // moonpetal center
  Y: '#fff8e0', // moonpetal center bright
  e: 'rgba(216, 246, 250, 0.22)' // faint ring of glow
}

const OBELISK_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#5a5a6a', // black stone lit
  l: '#44444f', // black stone light
  m: '#33333c', // black stone mid
  s: '#24242c', // black stone shade
  d: '#17171d', // black stone deep
  D: '#0e0e12', // black stone core
  w: '#8fd8e0', // rune glow
  W: '#d8f6fa', // rune bright
  i: '#4f9ab8', // rune deep
  g: '#4f7a43', // moss
  G: '#7aa45c' // moss light
}

const LIGHTHOUSE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  W: '#f2eee4', // white stripe lit
  w: '#d8d2c4', // white stripe base
  e: '#b8b0a0', // white stripe shade
  R: '#c0503f', // red stripe lit
  r: '#9a3a30', // red stripe base
  q: '#6e2a24', // red stripe shade
  S: '#b0a89e', // stone lit
  s: '#8a8078', // stone base
  m: '#6a625c', // stone shade
  M: '#4f4a44', // stone deep
  K: '#2a2a34', // metal dark
  k: '#44444f', // metal light
  y: '#ffd27a', // lamp glow
  Y: '#fff2c8', // lamp bright
  v: '#d98a3a', // lamp deep
  T: '#6a4a2e', // door wood
  t: '#8a6238', // door wood light
  g: 'rgba(255, 196, 106, 0.18)' // lamp halo
}

const TROLL_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  G: '#8aa86a', // troll skin lit
  g: '#6a8a4e', // troll skin base
  d: '#4f6b38', // troll skin shade
  D: '#364a26', // troll skin deep
  B: '#a8b88a', // belly lit
  b: '#8a9a6e', // belly base
  M: '#8cc45a', // moss lit
  m: '#6aa84a', // moss base
  W: '#f2eee4', // tusk lit
  w: '#d8d2c4', // tusk base
  K: '#1a1614', // eye and mouth dark
  y: '#ffe9a8', // eye glint
  Y: '#f2d98e', // coin light
  z: '#d9b45a', // coin base
  T: '#6a4a2e', // loincloth dark
  t: '#8a6238', // loincloth light
  S: '#b0a89e', // arch stone lit
  s: '#8a8078', // arch stone base
  q: '#6a625c' // arch stone shade
}

const MYTHRIL_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  R: '#7a8694', // rock lit
  r: '#5e6a78', // rock base
  q: '#46525f', // rock shade
  Q: '#303a46', // rock deep
  W: '#d8fff4', // ore bright
  w: '#a8f0e0', // ore light
  i: '#6ad9c0', // ore mid
  I: '#2a9a8a', // ore deep
  g: 'rgba(168, 240, 224, 0.22)' // ore glow
}

const SPELL_BOOK_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  S: '#b0a89e', // pedestal lit
  s: '#8a8078', // pedestal base
  m: '#6a625c', // pedestal shade
  M: '#4f4a44', // pedestal deep
  B: '#4a5a8c', // book cover lit
  b: '#35476b', // book cover base
  q: '#263450', // book cover shade
  P: '#f2e3c4', // page lit
  p: '#d9c49a', // page base
  e: '#b89a6e', // page shade
  y: '#ffe9a8', // glyph gold
  Y: '#fff2c8', // glyph bright
  i: '#8fd8e0', // glyph cyan
  g: 'rgba(143, 216, 224, 0.22)', // glyph halo
  r: '#c0503f' // bookmark ribbon
}

const STAR_SHARD_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  W: '#fff8e0', // shard bright
  w: '#ffe9a8', // shard light
  y: '#f2c94c', // shard mid
  Y: '#d9a83a', // shard deep
  r: '#b07a2a', // shard darkest
  S: '#8a6a44', // soil lit
  s: '#6e5236', // soil base
  d: '#4f3a28', // soil shade
  D: '#3a2a1c', // soil deep
  g: 'rgba(255, 233, 168, 0.28)', // shard halo
  G: 'rgba(255, 248, 224, 0.18)' // shard outer halo
}

const RUNE_STONE_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#8a8a96', // stone lit
  l: '#6e6e7a', // stone base
  m: '#55555f', // stone shade
  d: '#3a3a44', // stone deep
  W: '#d8f6fa', // rune bright
  w: '#8fd8e0', // rune light
  i: '#4f9ab8', // rune deep
  G: '#7aa45c', // moss lit
  g: '#4f7a43', // moss base
  e: 'rgba(143, 216, 224, 0.2)' // rune halo
}

const EMBER_GLASS_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  K: '#14141a', // obsidian core
  k: '#22222c', // obsidian dark
  n: '#33333f', // obsidian mid
  N: '#4a4a58', // obsidian light
  L: '#6a6a7a', // obsidian highlight
  e: '#7a2a12', // ember deep
  E: '#c25a1e', // ember mid
  y: '#f08a2e', // ember bright
  Y: '#ffd27a', // ember core
  g: 'rgba(240, 138, 46, 0.2)' // ember glow
}

const GLOW_CORAL_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  P: '#ffb09a', // coral lit
  p: '#f08a7a', // coral base
  q: '#c05a62', // coral shade
  Q: '#8a3448', // coral deep
  w: '#ffe0d0', // coral tip light
  W: '#fff2e8', // coral tip bright
  b: '#8fd8e0', // bubble
  B: 'rgba(143, 216, 224, 0.28)', // bubble halo
  g: 'rgba(255, 154, 138, 0.22)' // coral glow
}

const MOON_PETAL_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  W: '#f2f0ff', // petal bright
  w: '#d8d0f0', // petal light
  m: '#b0a8d8', // petal base
  n: '#8a80b8', // petal shade
  y: '#ffe9a8', // flower center
  Y: '#fff8e0', // flower center bright
  G: '#7aa45c', // leaf lit
  g: '#4f7a43', // leaf base
  e: 'rgba(216, 208, 240, 0.22)' // petal halo
}

const BUOY_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  R: '#d94a3a', // red stripe lit
  r: '#a83228', // red stripe base
  q: '#6e201a', // red stripe shade
  W: '#f2eee4', // white stripe lit
  w: '#d8d2c4', // white stripe base
  e: '#b8b0a0', // white stripe shade
  K: '#2a2a34', // metal dark
  k: '#44444f', // metal light
  y: '#d9b45a', // bell base
  Y: '#f2d98e', // bell light
  b: '#8fd8e0', // water light
  B: '#5fb8c8', // water deep
  f: '#d8f6fa' // foam
}

const SEA_STACK_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#8a96a2', // rock lit
  l: '#6e7a86', // rock base
  m: '#55616e', // rock shade
  d: '#3e4a58', // rock deep
  D: '#2a3440', // rock core
  G: '#6a9a4a', // moss lit
  g: '#4f7d38', // moss base
  W: '#f2eee4', // gull white
  w: '#d8d2c4', // gull shade
  y: '#f2c94c', // gull beak
  K: '#2a2a34', // gull eye
  b: '#8fd8e0', // water light
  B: '#5fb8c8', // water deep
  f: '#d8f6fa' // foam
}

const WRECK_BOW_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  T: '#7a5a38', // hull lit
  t: '#5e4428', // hull base
  d: '#44301c', // hull shade
  D: '#2a1e12', // hull deep
  B: '#a89a80', // bleached plank lit
  b: '#8a7a62', // bleached plank base
  R: '#8a6a44', // rib lit
  r: '#6a4a2e', // rib base
  S: '#d9c489', // sand lit
  s: '#b89a6a', // sand base
  n: '#9a7a4e', // sand shade
  y: '#d9b45a', // bell base
  Y: '#f2d98e', // bell light
  G: '#6a9a4a', // seaweed
  g: '#4f7d38' // seaweed shade
}

/* ------------------------------------------------------------------ */
/* Wizard tower                                                        */
/* ------------------------------------------------------------------ */

function composeWizardTower(): PixelFrame {
  const W = 96
  const H = 224
  const grid = emptyGrid(W, H)

  // The shaft leans left as it rises, with a small crook at mid-height.
  const centerAt = (y: number): number => {
    const t = (206 - y) / 142
    let c = 48 - t * 14
    if (y > 104 && y < 154) c += Math.round(Math.sin(((y - 104) / 50) * Math.PI) * 3)
    return Math.round(c)
  }
  const halfAt = (y: number): number => {
    const t = (206 - y) / 142
    return Math.round(18 - t * 3 + (y > 118 && y < 158 ? 1 : 0))
  }

  // Slate-blue shaft with staggered courses and weathered joints.
  for (let y = 64; y <= 206; y++) {
    const c = centerAt(y)
    const half = halfAt(y)
    const course = Math.floor((y - 64) / 9)
    const row = (y - 64) % 9
    for (let x = c - half; x <= c + half; x++) {
      let ch = 'm'
      if (x <= c - half + 2) ch = 'l'
      if (x <= c - half + 1) ch = 'L'
      if (x >= c + half - 1) ch = 's'
      if (x >= c + half) ch = 'd'
      if (row === 8) ch = 'D'
      const joint = (x + (course % 2) * 7 + 3) % 11
      if (joint === 0 && row > 0 && row < 8) ch = 'D'
      const n = cellNoise(x, y, 23)
      if (n === 0 && ch !== 'D') ch = ch === 'L' ? 'l' : ch === 'l' ? 'm' : ch === 'm' ? 's' : ch
      put(grid, x, y, ch)
    }
  }

  // Stepped plinth.
  for (let y = 206; y <= 223; y++) {
    const t = (y - 206) / 17
    const half = Math.round(18 + t * 16)
    for (let x = 48 - half; x <= 48 + half; x++) {
      let ch = 'm'
      if (x <= 48 - half + 3) ch = 'l'
      if (x <= 48 - half + 1) ch = 'L'
      if (x >= 48 + half - 2) ch = 's'
      if (x >= 48 + half) ch = 'd'
      if (y === 206 || y === 215 || y === 223) ch = 'D'
      put(grid, x, y, ch)
    }
  }
  run(grid, 28, 68, 205, 'L')
  run(grid, 28, 68, 206, 'D')

  // Moon dial on the plinth face: a pale disc with a dark crescent and ticks.
  const dialX = 48
  const dialY = 214
  ellipse(grid, dialX, dialY, 8, 8, 'D')
  ellipse(grid, dialX, dialY, 7, 7, 'M')
  ellipse(grid, dialX + 2, dialY - 1, 4, 4, 'D')
  ellipse(grid, dialX + 1, dialY - 2, 4, 4, 'M')
  for (const [dx, dy] of [[0, -6], [0, 6], [-6, 0], [6, 0], [-4, -4], [4, -4], [-4, 4], [4, 4]] as const) {
    put(grid, dialX + dx, dialY + dy, 'y')
  }
  put(grid, dialX, dialY, 'Y')

  // Arched door at the shaft foot, warm light spilling onto the step.
  const doorC = centerAt(196)
  for (let y = 184; y <= 205; y++) {
    const half = y < 191 ? Math.round(5 * Math.sqrt((y - 184) / 7)) : 5
    for (let x = doorC - half; x <= doorC + half; x++) {
      put(grid, x, y, y < 189 ? 'D' : 'v')
    }
    put(grid, doorC - half - 1, y, 'D')
    put(grid, doorC + half + 1, y, 'D')
  }
  run(grid, doorC - 4, doorC + 4, 205, 'w')
  run(grid, doorC - 3, doorC + 3, 204, 'v')

  // Three round windows following the lean.
  for (const wy of [92, 132, 172] as const) {
    const wx = centerAt(wy)
    ellipse(grid, wx, wy, 6, 6, 'D')
    ellipse(grid, wx, wy, 5, 5, 'v')
    ellipse(grid, wx, wy, 4, 4, 'w')
    put(grid, wx - 2, wy - 2, 'W')
    put(grid, wx - 1, wy - 2, 'W')
    put(grid, wx - 2, wy - 1, 'W')
    line(grid, wx, wy - 4, wx, wy + 4, 'D')
    line(grid, wx - 4, wy, wx + 4, wy, 'D')
  }

  // Crooked conical roof with shingle bands.
  const roofTipX = centerAt(64)
  for (let y = 10; y <= 64; y++) {
    const t = (y - 10) / 54
    const half = Math.round(3 + t * 21)
    const c = roofTipX + Math.round(Math.sin(t * Math.PI) * 2)
    for (let x = c - half; x <= c + half; x++) {
      let ch = 'r'
      if (x <= c - half + 2) ch = 'R'
      if (x >= c + half - 1) ch = 'q'
      if (y % 6 === 0) ch = 'q'
      if (cellNoise(x, y, 17) === 0) ch = 'Q'
      put(grid, x, y, ch)
    }
  }
  for (let y = 60; y <= 67; y++) {
    const half = 26 - Math.max(0, y - 60)
    for (let x = roofTipX - half; x <= roofTipX + half; x++) {
      put(grid, x, y, y < 63 ? 'R' : y < 66 ? 'r' : 'Q')
    }
  }
  run(grid, roofTipX - 24, roofTipX + 24, 67, 'Q')

  // Star finial.
  fillStar(grid, roofTipX, 6, 7, 3, 'y')
  put(grid, roofTipX - 1, 4, 'Y')
  put(grid, roofTipX, 4, 'Y')
  put(grid, roofTipX - 1, 5, 'Y')

  // Moss gathering at the plinth foot.
  for (let x = 20; x <= 76; x++) {
    if (cellNoise(x, 222, 5) === 0) put(grid, x, 222, 'g')
    if (cellNoise(x, 221, 7) === 0) put(grid, x, 221, 'G')
  }

  outlineSilhouette(grid)
  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Crystal spires                                                      */
/* ------------------------------------------------------------------ */

interface CrystalChars {
  bright: string
  light: string
  mid: string
  shade: string
  deep: string
  seam: string
}

const CRYSTAL_CHARS: CrystalChars = {
  bright: 'W',
  light: 'w',
  mid: 'I',
  shade: 'i',
  deep: 'T',
  seam: 't'
}

function drawCrystalSpike(
  grid: string[][],
  cx: number,
  baseY: number,
  tipY: number,
  halfW: number,
  chars: CrystalChars
): void {
  for (let y = tipY; y <= baseY; y++) {
    const t = (y - tipY) / Math.max(1, baseY - tipY)
    const half = Math.max(0, Math.round(halfW * Math.pow(t, 0.78)))
    for (let x = cx - half; x <= cx + half; x++) {
      const rel = half === 0 ? 0.5 : (x - (cx - half)) / (2 * half)
      let ch = chars.mid
      if (rel < 0.16) ch = chars.bright
      else if (rel < 0.34) ch = chars.light
      else if (rel < 0.62) ch = chars.mid
      else if (rel < 0.82) ch = chars.shade
      else ch = chars.deep
      if (x === cx + Math.round(half * 0.3)) ch = chars.seam
      put(grid, x, y, ch)
    }
  }
  put(grid, cx, tipY, chars.bright)
  put(grid, cx - 1, tipY + 1, chars.light)
  put(grid, cx + 1, tipY + 1, chars.shade)
}

function composeCrystalSpire(): PixelFrame {
  const grid = emptyGrid(64, 128)

  // Rubble shelf first, so the spikes rise out of it.
  ellipse(grid, 32, 124, 26, 5, 'q')
  ellipse(grid, 32, 123, 22, 4, 'r')
  ellipse(grid, 30, 122, 16, 3, 'R')
  for (let x = 6; x <= 58; x++) {
    if (cellNoise(x, 127, 3) === 0) put(grid, x, 127, 'Q')
  }

  drawCrystalSpike(grid, 18, 124, 54, 6, CRYSTAL_CHARS)
  drawCrystalSpike(grid, 46, 124, 44, 7, CRYSTAL_CHARS)
  drawCrystalSpike(grid, 10, 124, 88, 4, CRYSTAL_CHARS)
  drawCrystalSpike(grid, 32, 124, 14, 10, CRYSTAL_CHARS)

  // Fracture lines across the main face.
  for (const y of [44, 72, 100] as const) {
    const half = Math.round(10 * Math.pow((y - 14) / 110, 0.78))
    for (let x = 32 - half + 2; x <= 32 + half - 2; x++) {
      if (cellNoise(x, y, 5) === 0) put(grid, x, y, 't')
    }
  }

  // Small crystal chips around the rubble.
  for (const [cx, cy] of [[7, 118], [56, 116], [14, 121], [50, 121]] as const) {
    put(grid, cx, cy, 'w')
    put(grid, cx + 1, cy, 'i')
    put(grid, cx, cy + 1, 'T')
  }

  // Floating shard above the main point.
  fillPolygon(grid, [[32, 0], [37, 5], [32, 10], [27, 5]], 'w')
  fillPolygon(grid, [[32, 1], [35, 5], [32, 8], [29, 5]], 'I')
  put(grid, 31, 3, 'W')
  put(grid, 33, 6, 'i')

  outlineSilhouette(grid)

  // Aura and sparkles sit outside the ink outline.
  for (let y = 0; y <= 12; y++) {
    for (let x = 24; x <= 40; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'WwIiTt')) put(grid, x, y, 'g')
    }
  }
  put(grid, 23, 7, 'W')
  put(grid, 41, 3, 'W')
  put(grid, 44, 12, 'w')

  return frame(grid)
}

function composeCrystalSpireMinor(): PixelFrame {
  const grid = emptyGrid(32, 64)

  ellipse(grid, 16, 60, 13, 3, 'q')
  ellipse(grid, 16, 59, 10, 2, 'r')
  ellipse(grid, 15, 58, 7, 2, 'R')
  run(grid, 7, 25, 62, 'q')
  run(grid, 9, 23, 63, 'Q')
  for (let x = 7; x <= 25; x++) {
    if (cellNoise(x, 61, 3) === 0) put(grid, x, 61, 'R')
  }

  drawCrystalSpike(grid, 8, 60, 34, 4, CRYSTAL_CHARS)
  drawCrystalSpike(grid, 24, 60, 28, 5, CRYSTAL_CHARS)
  drawCrystalSpike(grid, 16, 60, 14, 7, CRYSTAL_CHARS)

  for (const y of [34, 46] as const) {
    const half = Math.round(7 * Math.pow((y - 14) / 46, 0.78))
    for (let x = 16 - half + 1; x <= 16 + half - 1; x++) {
      if (cellNoise(x, y, 5) === 0) put(grid, x, y, 't')
    }
  }

  // Tiny floating fleck.
  fillPolygon(grid, [[16, 2], [19, 5], [16, 8], [13, 5]], 'w')
  put(grid, 15, 4, 'W')
  put(grid, 17, 6, 'i')

  outlineSilhouette(grid)

  for (let y = 0; y <= 10; y++) {
    for (let x = 10; x <= 22; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'WwIiTt')) put(grid, x, y, 'g')
    }
  }
  put(grid, 10, 6, 'W')
  put(grid, 23, 2, 'w')

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Floating island                                                     */
/* ------------------------------------------------------------------ */

function composeFloatingIsland(): PixelFrame {
  const W = 128
  const H = 96
  const grid = emptyGrid(W, H)

  // Rocky inverted cone.
  const rock: ReadonlyArray<readonly [number, number]> = [
    [16, 38], [24, 42], [34, 44], [46, 45], [58, 45], [70, 44], [82, 42], [96, 40], [112, 38],
    [108, 46], [102, 52], [96, 58], [88, 64], [80, 70], [74, 76], [68, 82], [64, 90],
    [60, 82], [54, 76], [48, 70], [40, 64], [32, 58], [24, 52], [18, 46]
  ]
  fillPolygon(grid, rock, 'r')

  // Strata and cracks in the underside.
  for (let y = 40; y <= 88; y++) {
    for (let x = 16; x <= 112; x++) {
      if (get(grid, x, y) === '.') continue
      if (y % 7 === 0) put(grid, x, y, 'q')
      else if (y % 7 === 3 && x < 64) put(grid, x, y, 'R')
      else if (cellNoise(x, y, 19) === 0) put(grid, x, y, 'Q')
    }
  }
  line(grid, 34, 46, 44, 62, 'Q')
  line(grid, 44, 62, 40, 70, 'Q')
  line(grid, 84, 46, 76, 62, 'Q')
  line(grid, 76, 62, 80, 72, 'Q')
  line(grid, 58, 50, 62, 66, 'Q')
  line(grid, 62, 66, 60, 80, 'Q')

  // Hanging roots and stalactites.
  for (const [x, len] of [[30, 8], [38, 5], [52, 7], [70, 6], [86, 9], [94, 5]] as const) {
    for (let i = 0; i < len; i++) put(grid, x, 44 + i, i < 2 ? 'K' : 'k')
    put(grid, x + 1, 44 + len - 1, 'k')
  }
  for (const [x, len] of [[46, 6], [64, 9], [78, 5]] as const) {
    for (let i = 0; i < len; i++) {
      const half = Math.max(0, Math.floor((len - i) / 3))
      for (let dx = -half; dx <= half; dx++) put(grid, x + dx, 46 + i, i < 2 ? 'q' : 'Q')
    }
  }

  // Soil band under the grass.
  const soil: ReadonlyArray<readonly [number, number]> = [
    [14, 34], [24, 37], [36, 39], [50, 40], [64, 40], [78, 39], [92, 37], [106, 34], [112, 38],
    [96, 40], [82, 42], [70, 44], [58, 45], [46, 45], [34, 44], [24, 42], [16, 38]
  ]
  fillPolygon(grid, soil, 'S')
  for (let x = 14; x <= 112; x++) {
    for (let y = 34; y <= 44; y++) {
      if (get(grid, x, y) === 'S' && get(grid, x, y - 1) === '.') put(grid, x, y, 's')
      if (get(grid, x, y) === 'S' && get(grid, x, y + 1) === '.') put(grid, x, y, 't')
    }
  }

  // Grassy cap.
  const grass: ReadonlyArray<readonly [number, number]> = [
    [14, 30], [18, 24], [26, 22], [34, 20], [44, 18], [56, 17], [68, 18], [80, 20], [92, 22],
    [102, 24], [110, 28], [114, 32], [108, 36], [96, 38], [84, 40], [70, 41], [56, 40], [42, 38],
    [28, 36], [18, 34]
  ]
  fillPolygon(grid, grass, 'g')
  for (let x = 14; x <= 114; x++) {
    for (let y = 16; y <= 40; y++) {
      if (get(grid, x, y) !== 'g') continue
      if (get(grid, x, y - 1) === '.') put(grid, x, y, 'G')
      if (get(grid, x, y + 1) === '.') put(grid, x, y, 'd')
      if (cellNoise(x, y, 13) === 0) put(grid, x, y, 'G')
      if (cellNoise(x, y, 17) === 0) put(grid, x, y, 'd')
    }
  }

  // Grass tufts along the rim.
  for (const [x, h] of [[22, 3], [32, 2], [48, 3], [62, 2], [76, 3], [90, 2], [104, 3]] as const) {
    for (let i = 0; i < h; i++) put(grid, x, 20 - i, i === h - 1 ? 'G' : 'g')
  }

  // Tiny copse: three trunks and overlapping canopies.
  for (const [x, top] of [[30, 10], [44, 8], [58, 11]] as const) {
    for (let y = top; y <= 22; y++) {
      put(grid, x, y, 'k')
      put(grid, x + 1, y, 'K')
    }
  }
  for (const [cx, cy, rx, ry] of [[30, 7, 8, 6], [44, 5, 9, 7], [58, 8, 8, 6]] as const) {
    ellipse(grid, cx, cy, rx, ry, 'l')
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        if (get(grid, x, y) !== 'l') continue
        if (get(grid, x, y - 1) === '.' || get(grid, x - 1, y) === '.') put(grid, x, y, 'L')
        if (get(grid, x, y + 1) === '.' || get(grid, x + 1, y) === '.') put(grid, x, y, 'd')
        if (cellNoise(x, y, 11) === 0) put(grid, x, y, 'L')
      }
    }
  }

  // Pond and its spill stream.
  ellipse(grid, 88, 29, 10, 4, 'I')
  ellipse(grid, 88, 29, 8, 3, 'i')
  ellipse(grid, 86, 28, 5, 2, 'w')
  put(grid, 84, 27, 'W')
  run(grid, 96, 106, 30, 'i')
  run(grid, 96, 106, 31, 'I')

  // Waterfall spilling off the right edge and fading into mist.
  for (let y = 30; y <= 74; y++) {
    const t = (y - 30) / 44
    const left = 104 + Math.round(Math.sin(y * 0.35) * 1)
    const right = 112 + Math.round(Math.sin(y * 0.28 + 1) * 1)
    for (let x = left; x <= right; x++) {
      let ch = 'i'
      if (x <= left + 1) ch = 'w'
      if (x >= right - 1) ch = 'I'
      if (y < 36) ch = x % 2 === 0 ? 'W' : 'w'
      if (y > 62) ch = x % 2 === 0 ? 'i' : 'T'
      if (cellNoise(x, y, 7) === 0) ch = 'W'
      put(grid, x, y, ch)
    }
  }
  for (let y = 66; y <= 76; y++) {
    for (let x = 100; x <= 116; x++) {
      if (get(grid, x, y) === '.' && cellNoise(x, y, 5) === 0) put(grid, x, y, y > 72 ? 'T' : 'i')
    }
  }

  // Flowers scattered on the cap.
  for (const [x, y] of [[24, 26], [38, 24], [52, 22], [70, 24], [82, 26], [98, 28]] as const) {
    put(grid, x, y, 'p')
    put(grid, x, y - 1, 'P')
  }

  outlineSilhouette(grid)
  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Faerie ring                                                         */
/* ------------------------------------------------------------------ */

function drawToadstool(grid: string[][], x: number, baseY: number, height: number, capW: number): void {
  const capY = baseY - height + 3
  const stemTop = capY + 2

  // Stem.
  for (let y = stemTop; y <= baseY; y++) {
    put(grid, x - 1, y, 's')
    put(grid, x, y, 'S')
    put(grid, x + 1, y, 's')
  }
  put(grid, x, stemTop, 'S')

  // Cap dome.
  ellipse(grid, x, capY, Math.max(2, Math.floor(capW / 2)), 3, 'p')
  for (let dx = -capW; dx <= capW; dx++) {
    const px = x + dx
    for (let y = capY - 4; y <= capY + 3; y++) {
      if (get(grid, px, y) !== 'p') continue
      if (get(grid, px, y - 1) === '.') put(grid, px, y, 'P')
      if (get(grid, px, y + 1) === '.') put(grid, px, y, 'q')
      if (get(grid, px - 1, y) === '.') put(grid, px, y, 'P')
      if (get(grid, px + 1, y) === '.') put(grid, px, y, 'q')
    }
  }
  run(grid, x - Math.max(1, Math.floor(capW / 2)) + 1, x + Math.max(1, Math.floor(capW / 2)) - 1, capY + 3, 'Q')

  // Glowing spots.
  put(grid, x - 2, capY - 1, 'w')
  put(grid, x + 2, capY, 'w')
  put(grid, x, capY - 2, 'W')
  if (capW > 9) put(grid, x + 3, capY - 1, 'w')
}

function drawMoonpetal(grid: string[][], x: number, y: number): void {
  // Stem and one leaf.
  for (let i = 1; i <= 4; i++) put(grid, x, y + i, 'g')
  put(grid, x - 1, y + 3, 'G')
  put(grid, x - 2, y + 3, 'G')
  put(grid, x - 1, y + 4, 'g')

  // Six pale petals around a warm center.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2
    const px = Math.round(x + Math.cos(a) * 3)
    const py = Math.round(y + Math.sin(a) * 3)
    ellipse(grid, px, py, 1.6, 1.6, 'm')
    put(grid, px - 1, py - 1, 'M')
  }
  ellipse(grid, x, y, 1.6, 1.6, 'y')
  put(grid, x, y, 'Y')
}

function composeFaeRing(): PixelFrame {
  const W = 96
  const H = 96
  const grid = emptyGrid(W, H)

  // Irregular moss mound.
  const moss: Array<readonly [number, number]> = []
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2
    const wobble = 1 + (cellNoise(i, 3, 5) - 2) * 0.025
    moss.push([48 + Math.cos(a) * 42 * wobble, 68 + Math.sin(a) * 24 * wobble])
  }
  fillPolygon(grid, moss, 'g')

  // Lower moss skirt so the mound reaches the base line.
  fillPolygon(
    grid,
    [[18, 86], [24, 90], [32, 92], [44, 93], [58, 93], [70, 92], [78, 90], [84, 86], [80, 95], [18, 95]],
    'g'
  )
  run(grid, 18, 80, 95, 'g')

  // Moss texture, lit rim, and shaded underside.
  for (let y = 42; y <= 95; y++) {
    for (let x = 4; x <= 92; x++) {
      if (get(grid, x, y) !== 'g') continue
      if (get(grid, x, y - 1) === '.') put(grid, x, y, 'G')
      if (get(grid, x, y + 1) === '.') put(grid, x, y, 'd')
      if (cellNoise(x, y, 11) === 0) put(grid, x, y, 'G')
      if (cellNoise(x, y, 17) === 0) put(grid, x, y, 'd')
      if (cellNoise(x, y, 29) === 0) put(grid, x, y, 'D')
    }
  }

  // Grass tufts around the rim.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const x = Math.round(48 + Math.cos(a) * 40)
    const y = Math.round(68 + Math.sin(a) * 22)
    put(grid, x, y - 1, 'G')
    put(grid, x, y - 2, 'g')
  }

  // Ring of ten toadstools.
  const ring = [
    [0, 34, 18, 1.0], [36, 33, 17, 0.9], [72, 31, 16, 1.1], [108, 32, 17, 0.85],
    [144, 33, 18, 1.0], [180, 34, 18, 0.95], [216, 33, 17, 1.05], [252, 31, 16, 0.9],
    [288, 32, 17, 1.0], [324, 33, 18, 0.85]
  ] as const
  for (const [deg, rx, ry, scale] of ring) {
    const a = (deg * Math.PI) / 180
    const x = Math.round(48 + Math.cos(a) * rx)
    const y = Math.round(66 + Math.sin(a) * ry)
    drawToadstool(grid, x, y + 2, Math.round(12 * scale), Math.round(10 * scale))
  }

  // Moonpetal flowers inside the ring.
  drawMoonpetal(grid, 38, 60)
  drawMoonpetal(grid, 54, 56)
  drawMoonpetal(grid, 44, 72)
  drawMoonpetal(grid, 58, 68)

  outlineSilhouette(grid)

  // Faint single-tone glow ring on the moss, drawn only over moss pixels.
  for (let y = 48; y <= 84; y++) {
    for (let x = 16; x <= 80; x++) {
      const dx = (x - 48) / 30
      const dy = (y - 66) / 15
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d > 0.88 && d <= 1) {
        const ch = get(grid, x, y)
        if (ch === 'g' || ch === 'G' || ch === 'd' || ch === 'D') put(grid, x, y, 'e')
      }
    }
  }

  // A few firefly sparks above the ring.
  for (const [x, y] of [[20, 44], [76, 48], [30, 78], [68, 80]] as const) {
    put(grid, x, y, 'w')
    put(grid, x, y - 1, 'W')
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Obelisk                                                             */
/* ------------------------------------------------------------------ */

const RUNE_GLYPHS: ReadonlyArray<ReadonlyArray<string>> = [
  ['..w..', '.w.w.', 'w...w', '.w.w.', '..w..', '..w..', '..w..'],
  ['w...w', '.w.w.', '..w..', '.w.w.', 'w...w', '..w..', '..w..'],
  ['..w..', '.w...', 'w....', '.w...', '..w..', '...w.', '....w']
]

function drawRune(grid: string[][], cx: number, cy: number, glyph: number): void {
  const pattern = RUNE_GLYPHS[glyph] ?? RUNE_GLYPHS[0]
  if (pattern === undefined) return
  const left = cx - 2
  const top = cy - 3

  // Soft cyan halo around the carved strokes.
  for (let y = 0; y < pattern.length; y++) {
    const row = pattern[y]
    if (row === undefined) continue
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== 'w') continue
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (get(grid, left + x + dx, top + y + dy) === '.') put(grid, left + x + dx, top + y + dy, 'i')
        }
      }
    }
  }

  // Bright carved strokes.
  for (let y = 0; y < pattern.length; y++) {
    const row = pattern[y]
    if (row === undefined) continue
    for (let x = 0; x < row.length; x++) {
      if (row[x] === 'w') put(grid, left + x, top + y, 'w')
    }
  }
  put(grid, cx, cy, 'W')
}

function composeObelisk(): PixelFrame {
  const W = 32
  const H = 96
  const grid = emptyGrid(W, H)

  // Stepped plinth.
  for (let y = 84; y <= 95; y++) {
    const half = y < 88 ? 10 : 12
    for (let x = 16 - half; x <= 16 + half; x++) {
      let ch = 'm'
      if (x <= 16 - half + 2) ch = 'l'
      if (x <= 16 - half) ch = 'L'
      if (x >= 16 + half - 1) ch = 's'
      if (x >= 16 + half) ch = 'd'
      if (y === 84 || y === 88 || y === 95) ch = 'd'
      put(grid, x, y, ch)
    }
  }

  // Tapered shaft.
  for (let y = 14; y <= 86; y++) {
    const t = (y - 14) / 72
    const half = Math.round(5 + t * 4)
    for (let x = 16 - half; x <= 16 + half; x++) {
      let ch = 'm'
      if (x <= 16 - half + 1) ch = 'l'
      if (x <= 16 - half) ch = 'L'
      if (x >= 16 + half - 1) ch = 's'
      if (x >= 16 + half) ch = 'd'
      if (cellNoise(x, y, 19) === 0) ch = 's'
      if (cellNoise(x, y, 31) === 0) ch = 'l'
      put(grid, x, y, ch)
    }
  }

  // Chipped tip: a diagonal bite out of the upper right.
  for (let x = 17; x <= 21; x++) {
    const notch = 2 + (x - 17) * 2
    for (let y = 14; y < 14 + notch; y++) put(grid, x, y, '.')
  }
  line(grid, 17, 16, 15, 28, 'd')
  line(grid, 15, 28, 18, 34, 'd')

  // Weathering cracks and chips.
  line(grid, 12, 24, 14, 40, 'd')
  line(grid, 20, 52, 18, 70, 'd')
  line(grid, 13, 58, 12, 66, 'd')
  put(grid, 10, 46, 'l')
  put(grid, 22, 38, 's')
  put(grid, 11, 76, 'l')

  // Three glowing runes down the face.
  drawRune(grid, 16, 30, 0)
  drawRune(grid, 16, 48, 1)
  drawRune(grid, 16, 66, 2)

  // Moss at the plinth and lower shaft.
  for (let x = 6; x <= 26; x++) {
    if (cellNoise(x, 83, 4) === 0) put(grid, x, 83, 'g')
    if (cellNoise(x, 82, 6) === 0) put(grid, x, 82, 'G')
    if (cellNoise(x, 95, 5) === 0) put(grid, x, 95, 'g')
  }
  for (let y = 70; y <= 82; y++) {
    if (cellNoise(9, y, 5) === 0) put(grid, 9, y, 'g')
    if (cellNoise(23, y, 5) === 0) put(grid, 23, y, 'G')
  }

  outlineSilhouette(grid)

  // Rune halo outside the ink outline.
  for (let y = 20; y <= 76; y++) {
    for (let x = 8; x <= 24; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'wWi')) put(grid, x, y, 'i')
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Lighthouse                                                          */
/* ------------------------------------------------------------------ */

function drawLighthouseWindow(grid: string[][], cx: number, cy: number, rx: number, ry: number): void {
  ellipse(grid, cx, cy, rx + 1, ry + 1, 'M')
  ellipse(grid, cx, cy, rx, ry, 'v')
  ellipse(grid, cx, cy, rx - 1, ry - 1, 'y')
  put(grid, cx - 1, cy - 1, 'Y')
  line(grid, cx, cy - ry + 1, cx, cy + ry - 1, 'M')
}

function composeLighthouse(): PixelFrame {
  const W = 96
  const H = 192
  const grid = emptyGrid(W, H)

  // Keeper storey at the base.
  for (let y = 148; y <= 191; y++) {
    const t = (y - 148) / 43
    const half = Math.round(30 - t * 2)
    for (let x = 48 - half; x <= 48 + half; x++) {
      let ch = 'w'
      if (x <= 48 - half + 3) ch = 'W'
      if (x >= 48 + half - 2) ch = 'e'
      if (y === 148 || y === 170 || y === 191) ch = 'm'
      if (cellNoise(x, y, 17) === 0) ch = 'e'
      put(grid, x, y, ch)
    }
  }

  // Dark roof band over the storey.
  for (let y = 144; y <= 152; y++) {
    const half = y < 148 ? 34 : 32
    for (let x = 48 - half; x <= 48 + half; x++) {
      put(grid, x, y, y < 147 ? 'k' : y < 150 ? 'K' : 'm')
    }
  }

  // Arched door with warm light at the threshold.
  for (let y = 166; y <= 191; y++) {
    const half = y < 172 ? Math.round(6 * Math.sqrt((y - 166) / 6)) : 6
    for (let x = 48 - half; x <= 48 + half; x++) {
      put(grid, x, y, y < 170 ? 'K' : 'T')
    }
    put(grid, 48 - half - 1, y, 'M')
    put(grid, 48 + half + 1, y, 'M')
  }
  for (let y = 172; y <= 190; y += 4) run(grid, 43, 53, y, 't')
  run(grid, 44, 52, 190, 'y')
  run(grid, 44, 52, 191, 'Y')

  // Two keeper windows.
  drawLighthouseWindow(grid, 30, 162, 4, 6)
  drawLighthouseWindow(grid, 66, 162, 4, 6)

  // Tapered striped shaft.
  for (let y = 44; y <= 150; y++) {
    const t = (y - 44) / 106
    const half = Math.round(12 + t * 5)
    const stripe = Math.floor((y - 44) / 12) % 2
    for (let x = 48 - half; x <= 48 + half; x++) {
      let ch = stripe === 0 ? 'w' : 'r'
      if (x <= 48 - half + 2) ch = stripe === 0 ? 'W' : 'R'
      if (x >= 48 + half - 1) ch = stripe === 0 ? 'e' : 'q'
      if (cellNoise(x, y, 19) === 0) ch = stripe === 0 ? 'e' : 'q'
      put(grid, x, y, ch)
    }
  }

  // Gallery platform and railing.
  for (let y = 36; y <= 48; y++) {
    const half = y < 40 ? 20 : 18
    for (let x = 48 - half; x <= 48 + half; x++) {
      put(grid, x, y, y < 38 ? 'K' : y < 44 ? 'k' : 'K')
    }
  }
  for (const px of [30, 38, 46, 54, 62, 66] as const) {
    for (let y = 32; y <= 40; y++) put(grid, px, y, 'K')
  }
  run(grid, 30, 66, 32, 'K')
  run(grid, 30, 66, 33, 'k')

  // Lamp room frame.
  for (let y = 12; y <= 36; y++) {
    const half = y < 16 ? 12 : 14
    for (let x = 48 - half; x <= 48 + half; x++) {
      let ch = 'K'
      if (x > 48 - half + 2 && x < 48 + half - 2 && y > 14 && y < 34) ch = 'y'
      put(grid, x, y, ch)
    }
  }

  // Glass panes with mullions.
  for (let y = 16; y <= 32; y++) {
    for (let x = 36; x <= 60; x++) {
      if (x === 40 || x === 48 || x === 56) {
        put(grid, x, y, 'K')
        continue
      }
      if (y === 16 || y === 32) {
        put(grid, x, y, 'K')
        continue
      }
      put(grid, x, y, y < 22 ? 'Y' : 'y')
    }
  }

  // Warm lens.
  ellipse(grid, 48, 24, 7, 7, 'K')
  ellipse(grid, 48, 24, 6, 6, 'y')
  ellipse(grid, 48, 24, 5, 5, 'Y')
  ellipse(grid, 48, 24, 3, 3, 'W')
  put(grid, 46, 22, 'W')
  put(grid, 50, 26, 'Y')

  // Metal cap and finial.
  for (let y = 4; y <= 14; y++) {
    const t = (y - 4) / 10
    const half = Math.round(4 + t * 14)
    for (let x = 48 - half; x <= 48 + half; x++) {
      put(grid, x, y, y < 8 ? 'k' : y < 12 ? 'K' : 'k')
    }
  }
  for (let y = 0; y <= 5; y++) put(grid, 48, y, 'K')
  put(grid, 47, 2, 'k')
  put(grid, 49, 2, 'k')

  // Corbels under the gallery.
  for (const px of [34, 42, 50, 58, 64] as const) {
    for (let y = 44; y <= 50; y++) put(grid, px, y, 'K')
  }

  // Moss at the storey foot.
  for (let x = 20; x <= 76; x++) {
    if (cellNoise(x, 190, 6) === 0) put(grid, x, 190, 'g')
    if (cellNoise(x, 191, 5) === 0) put(grid, x, 191, 'g')
  }

  outlineSilhouette(grid)

  // Warm halo around the lamp room, outside the ink outline.
  for (let y = 8; y <= 40; y++) {
    for (let x = 28; x <= 68; x++) {
      if (get(grid, x, y) !== '.') continue
      const d = Math.abs(x - 48) / 20 + Math.abs(y - 24) / 16
      if (d < 1.15 && cellNoise(x, y, 5) !== 0) put(grid, x, y, 'g')
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Bridge troll                                                        */
/* ------------------------------------------------------------------ */

function composeBridgeTroll(): PixelFrame {
  const W = 64
  const H = 64
  const grid = emptyGrid(W, H)

  // Stone arch behind the troll: a ring of voussoirs with joint lines.
  for (let y = 0; y <= 38; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - 32
      const dy = y - 36
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < 24 || d > 31) continue
      let ch = 's'
      if (d < 26) ch = 'q'
      if (d > 29) ch = 'S'
      const a = Math.atan2(dy, dx)
      const joint = ((a + Math.PI) / (Math.PI / 8)) % 1
      if (joint < 0.09) ch = 'q'
      put(grid, x, y, ch)
    }
  }
  for (let y = 0; y <= 8; y++) {
    for (let x = 28; x <= 36; x++) put(grid, x, y, y < 4 ? 'S' : 's')
  }

  // Squat body.
  ellipse(grid, 32, 46, 17, 15, 'g')
  for (let y = 31; y <= 61; y++) {
    for (let x = 15; x <= 49; x++) {
      if (get(grid, x, y) !== 'g') continue
      if (get(grid, x, y - 1) === '.' || get(grid, x - 1, y) === '.') put(grid, x, y, 'G')
      if (get(grid, x, y + 1) === '.' || get(grid, x + 1, y) === '.') put(grid, x, y, 'd')
    }
  }
  ellipse(grid, 32, 48, 10, 9, 'b')
  ellipse(grid, 32, 47, 8, 7, 'B')

  // Head, ears, and hunched shoulders.
  ellipse(grid, 30, 26, 12, 11, 'g')
  for (let y = 15; y <= 37; y++) {
    for (let x = 18; x <= 42; x++) {
      if (get(grid, x, y) !== 'g') continue
      if (get(grid, x, y - 1) === '.' || get(grid, x - 1, y) === '.') put(grid, x, y, 'G')
      if (get(grid, x, y + 1) === '.' || get(grid, x + 1, y) === '.') put(grid, x, y, 'd')
    }
  }
  fillPolygon(grid, [[18, 22], [14, 14], [22, 18]], 'g')
  fillPolygon(grid, [[42, 22], [46, 14], [38, 18]], 'g')
  put(grid, 15, 16, 'G')
  put(grid, 45, 16, 'G')

  // Face: brow, eyes, broad nose, tusked grin.
  line(grid, 22, 20, 28, 19, 'd')
  line(grid, 32, 19, 38, 20, 'd')
  rect(grid, 24, 22, 26, 24, 'K')
  rect(grid, 34, 22, 36, 24, 'K')
  put(grid, 25, 22, 'y')
  put(grid, 35, 22, 'y')
  ellipse(grid, 30, 29, 4, 3, 'G')
  ellipse(grid, 30, 30, 3, 2, 'g')
  line(grid, 24, 33, 36, 33, 'K')
  line(grid, 25, 34, 35, 34, 'K')
  rect(grid, 26, 34, 26, 36, 'W')
  rect(grid, 34, 34, 34, 36, 'W')
  put(grid, 27, 35, 'w')
  put(grid, 33, 35, 'w')

  // Left arm hanging down.
  fillPolygon(grid, [[18, 34], [14, 44], [10, 52], [14, 54], [19, 46], [23, 38]], 'g')
  line(grid, 18, 34, 14, 44, 'G')
  line(grid, 14, 44, 10, 52, 'd')
  ellipse(grid, 12, 53, 3, 2, 'G')

  // Right arm extended, palm open for coins.
  fillPolygon(grid, [[42, 34], [48, 40], [54, 42], [56, 46], [52, 48], [46, 44], [40, 38]], 'g')
  line(grid, 42, 34, 48, 40, 'G')
  line(grid, 48, 40, 54, 42, 'd')
  ellipse(grid, 55, 44, 5, 4, 'G')
  ellipse(grid, 55, 43, 4, 3, 'g')
  for (const px of [52, 55, 58] as const) line(grid, px, 41, px, 47, 'd')
  line(grid, 51, 44, 59, 44, 'G')

  // Coin above the palm.
  ellipse(grid, 55, 36, 3, 3, 'z')
  ellipse(grid, 55, 36, 2, 2, 'Y')
  put(grid, 54, 35, 'W')
  put(grid, 56, 37, 'y')

  // Loincloth and short legs.
  fillPolygon(grid, [[22, 50], [42, 50], [40, 58], [24, 58]], 'T')
  run(grid, 23, 41, 50, 't')
  run(grid, 24, 40, 51, 't')
  rect(grid, 23, 58, 29, 62, 'g')
  rect(grid, 35, 58, 41, 62, 'g')
  run(grid, 22, 30, 63, 'G')
  run(grid, 34, 42, 63, 'G')
  put(grid, 22, 62, 'd')
  put(grid, 42, 62, 'd')

  // Moss patches on the shoulders and head.
  for (const [x, y] of [[20, 32], [22, 31], [40, 30], [42, 32], [26, 16], [34, 15], [16, 24]] as const) {
    put(grid, x, y, 'M')
    put(grid, x + 1, y, 'm')
  }

  outlineSilhouette(grid)
  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Mythril vein                                                        */
/* ------------------------------------------------------------------ */

function composeMythrilVein(): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyGrid(W, H)

  // Rock face with a broken top edge and a tapered foot.
  for (let y = 4; y <= 31; y++) {
    const topInset = y < 9 ? 9 - y : 0
    const bottomInset = y > 29 ? (y - 29) * 2 : 0
    const inset = topInset + bottomInset
    for (let x = 2 + inset; x <= 29 - inset; x++) {
      let ch = 'r'
      if (x <= 2 + inset + 2) ch = 'R'
      if (x >= 29 - inset - 2) ch = 'q'
      if (y >= 27) ch = 'q'
      if (y >= 30) ch = 'Q'
      if (cellNoise(x, y, 13) === 0) ch = 'q'
      if (cellNoise(x, y, 17) === 0) ch = 'R'
      put(grid, x, y, ch)
    }
  }

  // Cracks in the host rock.
  line(grid, 6, 10, 10, 18, 'Q')
  line(grid, 22, 8, 20, 16, 'Q')
  line(grid, 14, 24, 18, 29, 'Q')
  line(grid, 5, 22, 8, 26, 'Q')

  // Main ore vein, stepped diagonally up the face.
  const vein: ReadonlyArray<readonly [number, number]> = [
    [5, 26], [9, 22], [8, 17], [13, 13], [12, 9], [18, 6], [22, 4]
  ]
  for (let i = 0; i < vein.length - 1; i++) {
    const a = vein[i]
    const b = vein[i + 1]
    if (a === undefined || b === undefined) continue
    const [x0, y0] = a
    const [x1, y1] = b
    line(grid, x0, y0, x1, y1, 'I')
    line(grid, x0, y0 - 1, x1, y1 - 1, 'i')
    line(grid, x0, y0 + 1, x1, y1 + 1, 'i')
    line(grid, x0, y0 - 2, x1, y1 - 2, 'w')
  }

  // A short branch into the lower right.
  line(grid, 9, 22, 16, 24, 'I')
  line(grid, 9, 21, 16, 23, 'i')
  line(grid, 9, 20, 16, 22, 'w')

  // Crystal pockets along the vein.
  for (const [cx, cy] of [[8, 17], [13, 13], [18, 6], [16, 24], [22, 4]] as const) {
    put(grid, cx, cy, 'W')
    put(grid, cx + 1, cy, 'w')
    put(grid, cx, cy + 1, 'w')
    put(grid, cx - 1, cy, 'i')
  }

  // Pebbles at the foot.
  for (const [x, y] of [[6, 29], [10, 30], [22, 29], [26, 30]] as const) {
    put(grid, x, y, 'R')
    put(grid, x + 1, y, 'q')
  }

  outlineSilhouette(grid)

  // Ore glow bleeding into the host rock.
  for (let y = 2; y <= 30; y++) {
    for (let x = 2; x <= 30; x++) {
      const ch = get(grid, x, y)
      if ((ch === 'r' || ch === 'R' || ch === 'q' || ch === 'Q') && hasNeighbor(grid, x, y, 'WwiI')) {
        put(grid, x, y, 'g')
      }
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Spell book                                                          */
/* ------------------------------------------------------------------ */

function composeSpellBook(): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyGrid(W, H)

  // Stone pedestal, ten pixels tall under the tome.
  for (let y = 22; y <= 31; y++) {
    const half = y < 25 ? 10 : 12
    for (let x = 16 - half; x <= 16 + half; x++) {
      let ch = 's'
      if (x <= 16 - half + 2) ch = 'S'
      if (x >= 16 + half - 2) ch = 'm'
      if (y === 22 || y === 25 || y === 31) ch = 'M'
      put(grid, x, y, ch)
    }
  }
  run(grid, 6, 26, 21, 'S')
  run(grid, 6, 26, 22, 'M')
  line(grid, 10, 26, 12, 30, 'm')
  line(grid, 21, 26, 19, 30, 'm')

  // Open tome: exactly 16x16 at x=8..23, y=6..21.
  fillPolygon(grid, [[8, 18], [9, 9], [15, 6], [16, 7], [17, 6], [23, 9], [23, 18], [16, 21]], 'b')
  fillPolygon(grid, [[9, 17], [10, 10], [15, 9], [15, 19]], 'p')
  fillPolygon(grid, [[17, 9], [22, 10], [22, 17], [17, 19]], 'p')
  line(grid, 10, 10, 15, 9, 'P')
  line(grid, 17, 9, 22, 10, 'P')
  line(grid, 9, 10, 9, 17, 'P')
  line(grid, 22, 10, 22, 17, 'P')
  line(grid, 16, 7, 16, 20, 'q')
  line(grid, 15, 7, 15, 20, 'b')
  for (const y of [11, 13, 15] as const) {
    run(grid, 10, 14, y, 'e')
    run(grid, 18, 21, y, 'e')
  }
  run(grid, 21, 21, 17, 'r')
  run(grid, 21, 21, 18, 'r')
  put(grid, 21, 19, 'r')

  outlineSilhouette(grid)

  // Faint glyph sparks above the pages, drawn after the ink outline so the
  // isolated pixels keep their glow instead of becoming outline.
  for (const [x, y] of [[9, 4], [15, 1], [22, 3]] as const) {
    put(grid, x, y, 'i')
    put(grid, x + 1, y, 'y')
    put(grid, x, y + 1, 'i')
  }
  put(grid, 16, 3, 'Y')
  put(grid, 15, 3, 'y')
  put(grid, 17, 3, 'y')
  put(grid, 16, 2, 'i')

  // Glyph glow outside the ink outline.
  for (let y = 0; y <= 8; y++) {
    for (let x = 6; x <= 26; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'iyY')) put(grid, x, y, 'g')
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Star shard                                                          */
/* ------------------------------------------------------------------ */

function composeStarShard(): PixelFrame {
  const W = 32
  const H = 64
  const grid = emptyGrid(W, H)

  // Angled shard, drawn before the crater so the base reads as buried.
  fillPolygon(grid, [[8, 56], [11, 46], [14, 34], [18, 22], [21, 12], [25, 16], [27, 24], [23, 34], [21, 44], [18, 52], [15, 58]], 'y')
  // Lit left face.
  fillPolygon(grid, [[8, 56], [11, 46], [14, 34], [18, 22], [21, 12], [22, 18], [18, 30], [15, 42], [12, 52]], 'w')
  // Deep right face.
  fillPolygon(grid, [[21, 12], [25, 16], [27, 24], [23, 34], [21, 44], [18, 52], [20, 40], [22, 28], [23, 20]], 'Y')
  // Bright edge and facet seams.
  line(grid, 8, 56, 21, 12, 'W')
  line(grid, 21, 12, 25, 16, 'r')
  line(grid, 14, 34, 18, 36, 'Y')
  line(grid, 15, 44, 19, 46, 'Y')
  line(grid, 12, 50, 16, 52, 'r')
  line(grid, 18, 22, 22, 28, 'r')
  // A small secondary fragment at the foot.
  fillPolygon(grid, [[5, 52], [8, 48], [10, 52], [8, 56]], 'w')
  put(grid, 7, 50, 'W')
  put(grid, 9, 53, 'Y')

  // Crater and soil, covering the buried half.
  ellipse(grid, 16, 58, 14, 6, 's')
  ellipse(grid, 16, 58, 10, 4, 'd')
  ellipse(grid, 16, 57, 7, 3, 'S')
  for (let x = 3; x <= 29; x++) {
    if (cellNoise(x, 55, 3) === 0) put(grid, x, 55, 'S')
    if (cellNoise(x, 62, 4) === 0) put(grid, x, 62, 'D')
  }
  for (const [x, y] of [[5, 60], [9, 62], [23, 61], [27, 59]] as const) {
    put(grid, x, y, 'S')
    put(grid, x + 1, y, 'd')
  }

  outlineSilhouette(grid)

  // Warm halo around the exposed shard.
  for (let y = 8; y <= 58; y++) {
    for (let x = 3; x <= 29; x++) {
      if (get(grid, x, y) !== '.') continue
      if (hasNeighbor(grid, x, y, 'WwyY')) put(grid, x, y, cellNoise(x, y, 3) === 0 ? 'G' : 'g')
    }
  }
  put(grid, 5, 30, 'W')
  put(grid, 28, 38, 'W')
  put(grid, 12, 14, 'w')
  put(grid, 24, 50, 'w')
  put(grid, 8, 42, 'w')

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Rune stone                                                          */
/* ------------------------------------------------------------------ */

function composeRuneStone(): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyGrid(W, H)

  // Standing stone with a rounded, slightly irregular crown.
  fillPolygon(grid, [[9, 29], [8, 20], [9, 12], [11, 7], [16, 4], [21, 7], [23, 12], [24, 20], [23, 29]], 'l')
  line(grid, 9, 12, 11, 7, 'L')
  line(grid, 11, 7, 16, 4, 'L')
  line(grid, 9, 12, 8, 20, 'L')
  line(grid, 21, 7, 23, 12, 'm')
  line(grid, 23, 12, 24, 20, 'm')
  line(grid, 24, 20, 23, 29, 'm')
  line(grid, 12, 10, 14, 16, 'd')
  line(grid, 20, 18, 18, 24, 'd')
  put(grid, 10, 22, 'L')
  put(grid, 22, 14, 'm')

  // Carved ring and one glowing rune.
  ellipseRing(grid, 16, 17, 6, 7, 1, 'd')
  drawRune(grid, 16, 17, 0)

  // Moss and grass at the foot.
  for (let x = 7; x <= 25; x++) {
    if (cellNoise(x, 28, 4) === 0) put(grid, x, 28, 'g')
    if (cellNoise(x, 29, 3) === 0) put(grid, x, 29, 'G')
    if (cellNoise(x, 31, 4) === 0) put(grid, x, 31, 'g')
  }
  for (const [x, h] of [[6, 3], [10, 2], [22, 3], [26, 2]] as const) {
    for (let i = 0; i < h; i++) put(grid, x, 31 - i, i === h - 1 ? 'G' : 'g')
  }
  put(grid, 9, 24, 'g')
  put(grid, 10, 23, 'G')
  put(grid, 23, 22, 'g')

  outlineSilhouette(grid)

  // Rune halo outside the ink outline.
  for (let y = 8; y <= 26; y++) {
    for (let x = 8; x <= 24; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'wWi')) put(grid, x, y, 'e')
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Ember glass                                                         */
/* ------------------------------------------------------------------ */

function composeEmberGlass(): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyGrid(W, H)

  // Faceted obsidian chunk.
  fillPolygon(grid, [[5, 26], [7, 14], [12, 7], [20, 6], [26, 12], [27, 22], [23, 29], [12, 30]], 'k')
  fillPolygon(grid, [[5, 26], [7, 14], [12, 7], [14, 10], [10, 18], [8, 26]], 'n')
  fillPolygon(grid, [[20, 6], [26, 12], [27, 22], [23, 29], [21, 20], [22, 12]], 'K')
  line(grid, 12, 7, 14, 10, 'N')
  line(grid, 14, 10, 10, 18, 'N')
  line(grid, 10, 18, 8, 26, 'N')
  line(grid, 20, 6, 22, 12, 'N')
  line(grid, 22, 12, 21, 20, 'N')
  line(grid, 21, 20, 23, 29, 'N')
  line(grid, 12, 7, 20, 6, 'L')
  line(grid, 26, 12, 27, 22, 'N')

  // Trapped ember.
  ellipse(grid, 16, 20, 4, 4, 'e')
  ellipse(grid, 16, 20, 3, 3, 'E')
  ellipse(grid, 16, 20, 2, 2, 'y')
  put(grid, 15, 19, 'Y')
  line(grid, 16, 16, 12, 12, 'E')
  line(grid, 16, 24, 20, 27, 'E')
  line(grid, 12, 20, 8, 20, 'e')
  line(grid, 20, 18, 24, 16, 'e')

  // Glints on the glass.
  put(grid, 9, 12, 'L')
  put(grid, 24, 10, 'L')
  put(grid, 25, 24, 'N')
  put(grid, 7, 22, 'N')

  // Contact shadow.
  ellipse(grid, 16, 30, 12, 2, 'K')

  outlineSilhouette(grid)

  // Ember light bleeding through the dark glass.
  for (let y = 12; y <= 28; y++) {
    for (let x = 8; x <= 24; x++) {
      const ch = get(grid, x, y)
      if (ch !== 'k' && ch !== 'K' && ch !== 'n' && ch !== 'N') continue
      if (hasNeighbor(grid, x, y, 'eEyY')) put(grid, x, y, 'g')
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Glow coral                                                          */
/* ------------------------------------------------------------------ */

function drawCoralBranch(
  grid: string[][],
  points: ReadonlyArray<readonly [number, number]>,
  tip: boolean
): void {
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (a === undefined || b === undefined) continue
    const [x0, y0] = a
    const [x1, y1] = b
    line(grid, x0, y0, x1, y1, 'p')
    line(grid, x0 - 1, y0, x1 - 1, y1, 'P')
    line(grid, x0 + 1, y0, x1 + 1, y1, 'q')
  }
  const last = points[points.length - 1]
  if (last === undefined) return
  const [tx, ty] = last
  ellipse(grid, tx, ty, 2, 2, 'p')
  put(grid, tx - 1, ty - 1, 'P')
  put(grid, tx + 1, ty + 1, 'q')
  if (tip) {
    put(grid, tx, ty - 1, 'w')
    put(grid, tx, ty, 'W')
    put(grid, tx - 1, ty, 'w')
  }
}

function composeGlowCoral(): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyGrid(W, H)

  // Base rock and sand.
  ellipse(grid, 16, 29, 10, 3, 'q')
  ellipse(grid, 16, 28, 8, 2, 'Q')
  ellipse(grid, 15, 27, 5, 1, 'q')

  // Branching coral cluster.
  drawCoralBranch(grid, [[16, 28], [16, 20], [12, 14], [9, 8]], true)
  drawCoralBranch(grid, [[16, 23], [20, 17], [24, 11], [26, 6]], true)
  drawCoralBranch(grid, [[14, 20], [10, 16], [7, 14]], true)
  drawCoralBranch(grid, [[18, 24], [22, 22], [26, 20]], true)
  drawCoralBranch(grid, [[16, 18], [16, 12], [18, 8]], true)
  drawCoralBranch(grid, [[12, 14], [14, 10], [12, 6]], true)

  // Small polyps along the stems.
  for (const [x, y] of [[15, 22], [17, 19], [13, 16], [19, 20], [23, 14], [10, 12]] as const) {
    put(grid, x, y, 'P')
    put(grid, x + 1, y, 'q')
  }

  outlineSilhouette(grid)

  // Soft coral glow and bubbles.
  for (let y = 2; y <= 28; y++) {
    for (let x = 2; x <= 30; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'PpqwW')) put(grid, x, y, 'g')
    }
  }
  for (const [x, y] of [[4, 8], [28, 12], [6, 22], [26, 26]] as const) {
    put(grid, x, y, 'b')
    put(grid, x, y - 1, 'B')
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Moonpetal                                                           */
/* ------------------------------------------------------------------ */

function composeMoonPetal(): PixelFrame {
  const W = 32
  const H = 32
  const grid = emptyGrid(W, H)
  const ox = 8
  const oy = 8

  // Stem and two leaves inside the centered 16x16 sub-tile.
  for (let y = 10; y <= 15; y++) put(grid, ox + 8, oy + y, 'g')
  put(grid, ox + 7, oy + 12, 'G')
  put(grid, ox + 6, oy + 12, 'G')
  put(grid, ox + 7, oy + 13, 'g')
  put(grid, ox + 10, oy + 13, 'G')
  put(grid, ox + 11, oy + 13, 'G')
  put(grid, ox + 10, oy + 14, 'g')

  // Six pale petals around a warm center.
  const cx = ox + 8
  const cy = oy + 6
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2
    const px = Math.round(cx + Math.cos(a) * 4)
    const py = Math.round(cy + Math.sin(a) * 4)
    ellipse(grid, px, py, 2, 2, 'm')
    put(grid, px - 1, py - 1, 'w')
    put(grid, px + 1, py + 1, 'n')
  }
  ellipse(grid, cx, cy, 2, 2, 'y')
  put(grid, cx - 1, cy - 1, 'Y')
  put(grid, cx, cy, 'Y')

  outlineSilhouette(grid)

  // Petal halo inside the 16x16 sub-tile.
  for (let y = oy; y <= oy + 15; y++) {
    for (let x = ox; x <= ox + 15; x++) {
      if (get(grid, x, y) === '.' && hasNeighbor(grid, x, y, 'Wwmn')) put(grid, x, y, 'e')
    }
  }

  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Buoy                                                                */
/* ------------------------------------------------------------------ */

function composeBuoy(): PixelFrame {
  const W = 16
  const H = 32
  const grid = emptyGrid(W, H)

  // Rounded striped body.
  for (let y = 9; y <= 26; y++) {
    const t = (y - 9) / 17
    const half = Math.round(4 + Math.sin(t * Math.PI) * 1.5 - t)
    const stripe = Math.floor((y - 9) / 5) % 2
    for (let x = 8 - half; x <= 8 + half; x++) {
      let ch = stripe === 0 ? 'r' : 'w'
      if (x <= 8 - half + 1) ch = stripe === 0 ? 'R' : 'W'
      if (x >= 8 + half - 1) ch = stripe === 0 ? 'q' : 'e'
      put(grid, x, y, ch)
    }
  }

  // Metal cap and bell frame.
  run(grid, 5, 11, 8, 'K')
  run(grid, 6, 10, 7, 'k')
  for (let y = 2; y <= 7; y++) {
    put(grid, 6, y, 'K')
    put(grid, 10, y, 'K')
  }
  run(grid, 6, 10, 2, 'K')
  run(grid, 6, 10, 3, 'k')

  // Tiny bell.
  ellipse(grid, 8, 5, 2, 2, 'y')
  put(grid, 8, 4, 'Y')
  put(grid, 8, 6, 'y')
  put(grid, 8, 7, 'Y')

  // Water band, drawn over the lower body so the buoy sits in it.
  for (let y = 24; y <= 31; y++) {
    for (let x = 0; x < W; x++) {
      const wave = Math.sin((x + y * 2) * 0.9)
      if (wave > 0.35) put(grid, x, y, y > 27 ? 'B' : 'b')
      else if (wave < -0.55) put(grid, x, y, 'f')
    }
  }
  for (let x = 0; x < W; x++) {
    if (cellNoise(x, 25, 3) === 0) put(grid, x, 25, 'f')
    if (cellNoise(x, 30, 4) === 0) put(grid, x, 30, 'f')
  }

  outlineSilhouette(grid)
  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Sea stack                                                           */
/* ------------------------------------------------------------------ */

function composeSeaStack(): PixelFrame {
  const W = 32
  const H = 64
  const grid = emptyGrid(W, H)

  // Storm-carved pillar.
  fillPolygon(
    grid,
    [[6, 62], [4, 48], [6, 34], [5, 20], [8, 12], [11, 9], [21, 9], [24, 12], [27, 20], [26, 34], [28, 48], [26, 62]],
    'l'
  )
  line(grid, 6, 62, 4, 48, 'L')
  line(grid, 4, 48, 6, 34, 'L')
  line(grid, 6, 34, 5, 20, 'L')
  line(grid, 5, 20, 8, 12, 'L')
  line(grid, 26, 62, 28, 48, 'm')
  line(grid, 28, 48, 26, 34, 'm')
  line(grid, 26, 34, 27, 20, 'm')
  line(grid, 27, 20, 24, 12, 'm')

  // Flat gull-friendly top.
  run(grid, 9, 23, 9, 'L')
  run(grid, 9, 23, 10, 'l')

  // Strata and cracks.
  for (let y = 14; y <= 60; y += 6) {
    for (let x = 4; x <= 28; x++) {
      if (get(grid, x, y) === '.') continue
      put(grid, x, y, y % 12 === 0 ? 'm' : 'd')
    }
  }
  line(grid, 10, 14, 12, 30, 'd')
  line(grid, 20, 20, 18, 40, 'd')
  line(grid, 14, 44, 16, 58, 'd')
  line(grid, 22, 34, 24, 44, 'd')

  // Undercut arch at the waterline.
  fillPolygon(grid, [[12, 62], [12, 54], [14, 50], [18, 50], [20, 54], [20, 62]], '.')
  line(grid, 12, 54, 14, 50, 'm')
  line(grid, 14, 50, 18, 50, 'm')
  line(grid, 18, 50, 20, 54, 'm')

  // Moss on the top and ledges.
  for (let x = 9; x <= 23; x++) {
    if (cellNoise(x, 8, 3) === 0) put(grid, x, 8, 'G')
    if (cellNoise(x, 11, 4) === 0) put(grid, x, 11, 'g')
  }
  for (const [x, y] of [[7, 24], [8, 25], [24, 30], [25, 31], [6, 42]] as const) {
    put(grid, x, y, 'G')
    put(grid, x + 1, y, 'g')
  }

  // Gull standing on the flat top.
  ellipse(grid, 16, 6, 3, 2, 'W')
  ellipse(grid, 19, 4, 2, 2, 'W')
  put(grid, 18, 5, 'w')
  put(grid, 21, 4, 'y')
  put(grid, 19, 3, 'K')
  put(grid, 16, 8, 'y')
  put(grid, 17, 8, 'y')
  put(grid, 15, 8, 'w')

  // Waves and foam at the base.
  for (let y = 56; y <= 63; y++) {
    for (let x = 0; x < W; x++) {
      const wave = Math.sin((x + y * 2) * 0.8)
      if (wave > 0.3) put(grid, x, y, y > 60 ? 'B' : 'b')
      else if (wave < -0.5) put(grid, x, y, 'f')
    }
  }
  for (let x = 0; x < W; x++) {
    if (cellNoise(x, 57, 3) === 0) put(grid, x, 57, 'f')
    if (cellNoise(x, 63, 4) === 0) put(grid, x, 63, 'f')
  }

  outlineSilhouette(grid)
  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Wreck bow                                                           */
/* ------------------------------------------------------------------ */

function composeWreckBow(): PixelFrame {
  const W = 64
  const H = 64
  const grid = emptyGrid(W, H)

  // Beached bow, angled up to the right.
  fillPolygon(
    grid,
    [[6, 56], [10, 42], [18, 28], [30, 16], [42, 8], [52, 12], [48, 24], [40, 34], [34, 46], [30, 56]],
    't'
  )
  line(grid, 10, 42, 18, 28, 'T')
  line(grid, 18, 28, 30, 16, 'T')
  line(grid, 30, 16, 42, 8, 'T')
  line(grid, 42, 8, 52, 12, 'T')
  line(grid, 6, 56, 10, 42, 'd')
  line(grid, 52, 12, 48, 24, 'd')
  line(grid, 48, 24, 40, 34, 'd')
  line(grid, 40, 34, 34, 46, 'd')
  line(grid, 34, 46, 30, 56, 'd')

  // Plank seams following the hull.
  for (let i = 0; i < 5; i++) {
    line(grid, 8 + i * 2, 54 - i * 3, 44 + i, 10 + i * 2, 'd')
    line(grid, 9 + i * 2, 54 - i * 3, 45 + i, 10 + i * 2, 'D')
  }

  // Exposed ribs on the broken upper face.
  for (let i = 0; i < 4; i++) {
    const x = 22 + i * 6
    const y = 30 - i * 4
    line(grid, x, y, x + 7, y + 9, 'R')
    line(grid, x + 1, y, x + 8, y + 9, 'r')
    line(grid, x + 2, y, x + 9, y + 9, 'D')
    put(grid, x + 7, y + 9, 'B')
  }

  // Broken plank ends along the top edge.
  for (const [x, y] of [[42, 8], [46, 10], [50, 12], [38, 14], [34, 18]] as const) {
    put(grid, x, y, 'B')
    put(grid, x + 1, y + 1, 'b')
  }

  // Bell post at the bow tip.
  for (let y = 2; y <= 12; y++) put(grid, 50, y, 'T')
  run(grid, 50, 56, 2, 'T')
  run(grid, 50, 56, 3, 't')
  ellipse(grid, 55, 6, 2, 2, 'y')
  put(grid, 55, 5, 'Y')
  put(grid, 55, 7, 'y')
  put(grid, 55, 8, 'Y')

  // Sand mound, drawn over the hull base.
  ellipse(grid, 32, 58, 30, 6, 's')
  ellipse(grid, 32, 59, 26, 4, 'S')
  ellipse(grid, 30, 57, 18, 3, 'S')
  for (let x = 2; x <= 62; x++) {
    if (cellNoise(x, 63, 4) === 0) put(grid, x, 63, 'n')
    if (cellNoise(x, 56, 5) === 0) put(grid, x, 56, 'S')
  }

  // Seaweed and pebbles.
  for (const [x, y] of [[8, 58], [12, 60], [48, 59], [54, 61], [20, 61]] as const) {
    put(grid, x, y, 'G')
    put(grid, x + 1, y - 1, 'g')
    put(grid, x + 2, y, 'G')
  }
  for (const [x, y] of [[6, 61], [26, 62], [44, 62], [58, 60]] as const) {
    put(grid, x, y, 'b')
    put(grid, x + 1, y, 'n')
  }

  outlineSilhouette(grid)
  return frame(grid)
}

/* ------------------------------------------------------------------ */
/* Bank                                                                */
/* ------------------------------------------------------------------ */

const WIZARD_TOWER: PixelFrame = composeWizardTower()
const CRYSTAL_SPIRE: PixelFrame = composeCrystalSpire()
const CRYSTAL_SPIRE_MINOR: PixelFrame = composeCrystalSpireMinor()
const FLOATING_ISLAND: PixelFrame = composeFloatingIsland()
const FAE_RING: PixelFrame = composeFaeRing()
const OBELISK: PixelFrame = composeObelisk()
const LIGHTHOUSE: PixelFrame = composeLighthouse()
const BRIDGE_TROLL: PixelFrame = composeBridgeTroll()
const MYTHRIL_VEIN: PixelFrame = composeMythrilVein()
const SPELL_BOOK: PixelFrame = composeSpellBook()
const STAR_SHARD: PixelFrame = composeStarShard()
const RUNE_STONE: PixelFrame = composeRuneStone()
const EMBER_GLASS: PixelFrame = composeEmberGlass()
const GLOW_CORAL: PixelFrame = composeGlowCoral()
const MOON_PETAL: PixelFrame = composeMoonPetal()
const BUOY: PixelFrame = composeBuoy()
const SEA_STACK: PixelFrame = composeSeaStack()
const WRECK_BOW: PixelFrame = composeWreckBow()

export const southSprites: Record<string, PixelSprite> = {
  wizardTower: spriteOf(WIZARD_TOWER_PALETTE, [WIZARD_TOWER]),
  crystalSpire: spriteOf(CRYSTAL_PALETTE, [CRYSTAL_SPIRE]),
  crystalSpireMinor: spriteOf(CRYSTAL_PALETTE, [CRYSTAL_SPIRE_MINOR]),
  floatingIsland: spriteOf(FLOATING_ISLAND_PALETTE, [FLOATING_ISLAND]),
  faeRing: spriteOf(FAE_RING_PALETTE, [FAE_RING]),
  obelisk: spriteOf(OBELISK_PALETTE, [OBELISK]),
  lighthouse: spriteOf(LIGHTHOUSE_PALETTE, [LIGHTHOUSE]),
  bridgeTroll: spriteOf(TROLL_PALETTE, [BRIDGE_TROLL]),
  mythrilVein: spriteOf(MYTHRIL_PALETTE, [MYTHRIL_VEIN]),
  spellBook: spriteOf(SPELL_BOOK_PALETTE, [SPELL_BOOK]),
  starShard: spriteOf(STAR_SHARD_PALETTE, [STAR_SHARD]),
  runeStone: spriteOf(RUNE_STONE_PALETTE, [RUNE_STONE]),
  emberGlass: spriteOf(EMBER_GLASS_PALETTE, [EMBER_GLASS]),
  glowCoral: spriteOf(GLOW_CORAL_PALETTE, [GLOW_CORAL]),
  moonPetal: spriteOf(MOON_PETAL_PALETTE, [MOON_PETAL]),
  buoy: spriteOf(BUOY_PALETTE, [BUOY]),
  seaStack: spriteOf(SEA_STACK_PALETTE, [SEA_STACK]),
  wreckBow: spriteOf(WRECK_BOW_PALETTE, [WRECK_BOW])
}
