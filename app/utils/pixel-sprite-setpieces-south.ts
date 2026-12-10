/**
 * Set pieces for the southern seas and the moors: the hearts of their lands.
 *
 *  - skullRock      Blackflag Fort's skull-shaped sea cliff, a vault in its jaw
 *  - raftHouse      a floating market raft of the Drifting Bazaar
 *  - menhir (B, C)  Ravenmoor's standing stones
 *  - ruinedKeep     Ravenmoor's crumbling keep, ravens on the battlements
 *  - sunkenPalace   the Drowned Capital's domed palace, sunk to its waist
 *  - ghostLantern   Ghost Harbour's spectral post lanterns
 *  - coralPalace    Pearlhaven's palace grown from coral, pearl domes
 *  - giantClam      a clam that opens on a pearl
 *  - stiltShack     a mossy bayou shack on stilts at Croaker's Landing
 *  - jadePyramid    the Temple of the Jade Serpent
 *  - prismCitadel   the Prism Citadel, a tower of living crystal
 *
 * Painted with the shared Paint helpers at 16 art px per tile, drawn at 2x,
 * light from the upper left like the rest of the world.
 */
import { Paint, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/* ------------------------------ palettes ------------------------------ */

const SEA_ROCK: Ramp = ['#1e1c1c', '#34302c', '#4c4640', '#686056', '#8a8172', '#ada490']
const MOOR_STONE: Ramp = ['#24262a', '#3a3e44', '#545a60', '#70787c', '#949c9c', '#bcc2bc']
const LICHEN: Ramp = ['#5a6a2a', '#7c8c38', '#a8b04c']
const MOSS: Ramp = ['#1e3418', '#2e4c22', '#44692e', '#62893c']
const HEATHER: Ramp = ['#3a2440', '#5c3a5e', '#84507a', '#b06e98']
const TIMBER: Ramp = ['#24160c', '#3e2816', '#5c3c22', '#7c5632', '#9c7246']
const LOG: Ramp = ['#2c1a0c', '#4a2e16', '#6c4824', '#8e6634', '#b08a4e']
const CLOTH_RED: Ramp = ['#5a1410', '#8c2418', '#c03c26', '#e0603a']
const CREAM: Ramp = ['#8a7a5c', '#bcae8a', '#e2d6b4', '#f8f0dc']
const IRON: Ramp = ['#141418', '#24262c', '#3a3e46', '#585e68']
const WATER: Ramp = ['#123048', '#1a4866', '#26648a', '#3a84aa', '#62a8c8']
const FOAM: Hex = '#e8f6f8'
const VERDIGRIS: Ramp = ['#123a36', '#1c5650', '#2a7a6c', '#44a08a', '#76c8ac', '#b0e8d0']
const MARBLE: Ramp = ['#4a5052', '#6c7472', '#94988e', '#bcbcae', '#dcd8c8', '#f4f0e4']
const SEAWEED: Ramp = ['#14301e', '#1e4a2a', '#2e6a36', '#468c44']
const GOLD: Ramp = ['#6a4410', '#a06c1a', '#d49c2c', '#f4cc58', '#fff0a0']
const GHOST: Ramp = ['#0e3a2a', '#1e7a52', '#4cc884', '#9cf4c0', '#e4fff0']
const CORAL_PINK: Ramp = ['#5a1c2c', '#8c2c44', '#c04c62', '#e47a86', '#f8aab0', '#ffd8d6']
const CORAL_ORANGE: Ramp = ['#6a240e', '#a43c16', '#dc6424', '#f49444', '#ffc07a']
const PEARL: Ramp = ['#625a84', '#8e86b0', '#b8b0d4', '#dcd4ee', '#f6f2ff']
const SEA_FAN: Ramp = ['#3a1a52', '#5e2c80', '#8a48ac', '#b070d0']
const SAND: Ramp = ['#8a7046', '#b89a64', '#dcc490', '#f4e4b8']
const CLAM: Ramp = ['#3a4e5a', '#5a7484', '#8aa2ac', '#b8ccd0', '#e2ecec']
const CLAM_FLESH: Ramp = ['#7a3046', '#b0566c', '#e08a98', '#f8bcc4']
const SHACK: Ramp = ['#2a2620', '#403a30', '#5a5242', '#766c56', '#948a6e']
const TIN: Ramp = ['#3a2418', '#6a3a20', '#94582c', '#b87c44', '#c8a070']
const SPANISH_MOSS: Ramp = ['#4a5a4a', '#6c7c66', '#93a08a']
const LAMP: Ramp = ['#a05c10', '#e09a28', '#f8d060', '#fff4b8']
const JADE: Ramp = ['#0a221c', '#123a30', '#1c5444', '#287058', '#3a8e6e', '#58ae88', '#8ed0aa']
const JADE_DARK: Ramp = ['#06140f', '#0c2a20', '#143c2e', '#1e5240']
const SERPENT: Ramp = ['#0e3420', '#185430', '#247a42', '#3aa058', '#6ac878']
const VINE: Ramp = ['#102a10', '#1a4418', '#2a6424', '#3e8430']
const CRYSTAL_VIOLET: Ramp = ['#2a1050', '#46208a', '#6a3cc0', '#9266e2', '#bc9af4', '#e8d8ff']
const CRYSTAL_CYAN: Ramp = ['#0e3450', '#18587e', '#2a86ac', '#4cb4d4', '#8ce0f0', '#d8fbff']
const CRYSTAL_PINK: Ramp = ['#4a1040', '#7a2068', '#aa3c90', '#d468b4', '#f0a0d8', '#ffe0f4']
const CITADEL_STONE: Ramp = ['#1c1a2a', '#2e2a42', '#443e5e', '#5e587a', '#7c7698', '#a29cb8']

/* ------------------------------ helpers ------------------------------ */

/** Light from the upper left on an ellipse or rect shader's (u, v). */
function lit(ramp: Ramp, base: number, su: number, sv: number) {
  return (x: number, y: number, u: number, v: number): Hex => rampDither(ramp, clamp01(base - u * su - v * sv), x, y)
}

/** Coursed stone blocks with mortar joints, lit from the upper left across [x0, x1]. */
function bricks(ramp: Ramp, x0: number, x1: number, opts: { course?: number; block?: number; base?: number; seed?: number } = {}) {
  const course = opts.course ?? 5
  const block = opts.block ?? 8
  const base = opts.base ?? 0.62
  const seed = opts.seed ?? 1
  return (x: number, y: number): Hex => {
    const row = Math.floor(y / course)
    const off = (row % 2) * Math.floor(block / 2)
    const col = Math.floor((x + off) / block)
    if (y % course === 0 || (x + off) % block === 0) return ramp[1]!
    const across = (x - x0) / Math.max(1, x1 - x0)
    const t = base - across * 0.32 + (noise(col, row, seed) - 0.5) * 0.22
    return rampDither(ramp, clamp01(t), x, y)
  }
}

/** Remove pixels where `test` holds: crumbled edges, broken tops. */
function cut(p: Paint, test: (x: number, y: number) => boolean): void {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y) && test(x, y)) p.set(x, y, null)
}

/** A short vertical strand (vine, seaweed, moss) hanging from (x, y). */
function strand(p: Paint, x: number, y: number, len: number, ramp: Ramp, seed: number): void {
  for (let i = 0; i < len; i++) {
    const sway = Math.round(Math.sin((i + seed) * 0.7) * 0.6)
    p.set(x + sway, y + i, ramp[Math.min(ramp.length - 1, 1 + ((i + seed) % (ramp.length - 1)))]!)
    if (i % 3 === 1 && noise(x, y + i, seed) > 0.45) p.set(x + sway + (seed % 2 === 0 ? 1 : -1), y + i, ramp[ramp.length - 1]!)
  }
}

/** A small black bird perched (wings folded) or flying (wings up). */
function raven(p: Paint, x: number, y: number, flying: boolean): void {
  const c = '#101014'
  if (flying) {
    p.set(x, y, c); p.set(x + 1, y, c); p.set(x - 1, y - 1, c); p.set(x - 2, y - 2, c); p.set(x + 2, y - 1, c); p.set(x + 3, y - 2, c)
  } else {
    p.rect(x, y, 3, 2, c); p.set(x + 3, y, c); p.set(x - 1, y + 1, c); p.set(x + 1, y + 2, '#2a2a30'); p.set(x + 3, y + 1, '#d0a030')
  }
}

/* ------------------------------ skull rock ------------------------------ */

function skullRock(): Paint {
  const p = new Paint(112, 100)
  // cranium and cheeks
  p.ellipse(56, 44, 45, 39, (x, y, u, v) => {
    const grain = smooth(x / 5, y / 4, 3) * 0.18
    return rampDither(SEA_ROCK, clamp01(0.78 - u * 0.28 - v * 0.24 + grain - 0.09), x, y)
  })
  // jaw
  p.poly([[26, 62], [86, 62], [82, 90], [30, 90]], (x, y, u, v) => rampDither(SEA_ROCK, clamp01(0.62 - u * 0.3 - v * 0.2 + smooth(x / 4, y / 4, 5) * 0.15), x, y))
  // brow ridge highlight and strata cracks
  for (let x = 22; x < 90; x++) {
    const y = 34 + Math.round(Math.abs(x - 56) * 0.08)
    if (Math.abs(x - 56) > 6) p.set(x, y, SEA_ROCK[5 - (x > 56 ? 1 : 0)]!)
  }
  p.line(70, 12, 78, 26, SEA_ROCK[1]!)
  p.line(78, 26, 76, 32, SEA_ROCK[1]!)
  p.line(30, 20, 26, 30, SEA_ROCK[1]!)
  // eye sockets: deep shadow with a wet glint
  for (const [cx, cy] of [[38, 47], [74, 47]] as const) {
    p.ellipse(cx, cy, 11, 9.5, (x, y, u, v) => rampDither(['#060606', '#0e0d0c', '#1e1c1a', SEA_ROCK[1]!], clamp01(0.15 + v * 0.35 + Math.abs(u) * 0.3), x, y))
    p.set(cx - 4, cy - 4, SEA_ROCK[3]!)
  }
  // nose cavity
  p.poly([[56, 55], [50, 67], [62, 67]], (x, y, u, v) => rampDither(['#060606', '#141210', SEA_ROCK[1]!], clamp01(0.1 + v * 0.5), x, y))
  // teeth: weathered blocks with dark gaps
  for (let x = 34; x < 78; x += 6) {
    p.rect(x, 69, 5, 8, (xx, yy, u, v) => rampDither(SEA_ROCK, clamp01(0.85 - u * 0.4 - v * 0.3), xx, yy))
    p.rect(x + 5, 69, 1, 8, '#0c0b0a')
  }
  // the vault mouth in the jaw: a sea cave with a glint of gold
  p.ellipse(56, 85, 18, 10, (x, y, u, v) => (v < -0.6 ? null : rampDither(['#040404', '#0a0a0c', '#14161c'], clamp01(0.3 + v * 0.3), x, y)))
  for (const [x, y] of [[50, 86], [53, 85], [60, 87], [63, 86], [56, 88]] as const) p.set(x, y, GOLD[3 + ((x + y) % 2)]!)
  p.set(55, 87, GOLD[4]!)
  // moss cap and guano streaks under the eyes
  for (let x = 30; x < 82; x++) {
    const top = 44 - Math.sqrt(Math.max(0, 1 - ((x - 56) / 45) ** 2)) * 39
    const depth = 2 + Math.floor(smooth(x / 3, 1, 9) * 3)
    for (let k = 0; k < depth; k++) if (p.get(x, Math.round(top) + k)) p.set(x, Math.round(top) + k, MOSS[2 + (k === 0 ? 1 : 0) - (x > 70 ? 1 : 0)]!)
  }
  for (const sx of [30, 33, 80, 83]) for (let y = 56; y < 56 + 4 + (sx % 5); y++) p.set(sx, y, '#d8d4c8')
  // wet waterline: dark band, then foam
  for (let x = 6; x < 106; x++) {
    for (let y = 90; y < 95; y++) if (p.get(x, y) || (x > 24 && x < 88)) p.set(x, y, y < 93 ? SEA_ROCK[0]! : WATER[2]!)
    if (noise(x, 1, 7) > 0.35) p.set(x, 95, FOAM)
    if (noise(x, 2, 7) > 0.6) p.set(x, 96, '#bfe4ea')
  }
  // a tattered black flag on the crown
  p.line(64, 2, 64, 12, TIMBER[1]!)
  p.rect(65, 2, 9, 6, '#18181c')
  p.set(68, 4, '#e8e4dc'); p.set(70, 4, '#e8e4dc'); p.set(69, 5, '#e8e4dc'); p.set(68, 6, '#e8e4dc'); p.set(70, 6, '#e8e4dc')
  p.set(74, 3, null); p.set(74, 6, '#18181c')
  p.outline(0.45)
  return p
}

/* ------------------------------ raft house ------------------------------ */

function raftHouse(frame: number): Paint {
  const p = new Paint(56, 44)
  const b = frame === 0 ? 0 : 1
  // ripple ring on the water
  for (let x = 2; x < 54; x++) if (noise(x, frame, 3) > 0.5) p.set(x, 42, '#cfeaf0')
  // the raft: lashed logs with rounded ends
  for (let i = 0; i < 5; i++) {
    const y = 30 + i * 2 + b
    p.rect(3, y, 50, 2, (x, yy, u, v) => rampDither(LOG, clamp01(0.78 - v * 0.5 - u * 0.25 + (x % 9 === 0 ? -0.2 : 0)), x, yy))
    p.set(3, y, LOG[1]!); p.set(52, y + 1, LOG[0]!)
  }
  for (const lx of [10, 28, 46]) for (let y = 30 + b; y < 40 + b; y++) p.set(lx, y, '#c8a86a')
  // posts and a striped awning
  for (const px of [7, 48]) p.rect(px, 14 + b, 2, 17, TIMBER[2]!)
  p.poly([[4, 10 + b], [52, 10 + b], [55, 18 + b], [1, 18 + b]], (x, y) => (Math.floor(x / 4) % 2 === 0 ? CLOTH_RED[2 + (y < 13 + b ? 1 : 0)]! : CREAM[2 + (y < 13 + b ? 1 : 0)]!))
  for (let x = 1; x < 55; x += 4) p.set(x + 1, 18 + b, CLOTH_RED[1]!)
  // goods: crates, a barrel, a basket of fish, a jar row
  p.rect(10, 24 + b, 7, 6, (x, y, u) => rampDither(TIMBER, clamp01(0.85 - u * 0.5), x, y))
  p.rect(10, 26 + b, 7, 1, TIMBER[1]!)
  p.ellipse(22, 27 + b, 3.5, 3.5, (x, y, u) => rampDither(['#4a2a14', '#7a4a22', '#a46a34'], clamp01(0.8 - u * 0.5), x, y))
  p.rect(19, 25 + b, 7, 1, IRON[2]!)
  p.ellipse(32, 28 + b, 5, 2.5, '#9a7238')
  for (let i = 0; i < 4; i++) p.ellipse(29 + i * 2, 26.5 + b, 1.4, 0.9, i % 2 === 0 ? '#c0d0d8' : '#e0e8ec')
  for (let i = 0; i < 3; i++) p.rect(39 + i * 3, 25 + b, 2, 5, ['#2a6a8a', '#8a3a6a', '#4a8a3a'][i]!)
  // a hanging lantern and a pennant on a short mast
  p.line(28, 18 + b, 28, 20 + b, IRON[1]!)
  p.rect(27, 20 + b, 3, 3, LAMP[2]!)
  p.set(28, 21 + b, LAMP[3]!)
  p.line(51, 2 + b, 51, 10 + b, TIMBER[1]!)
  p.poly([[52, 2 + b], [56, 3 + b], [52, 5 + b]], CLOTH_RED[3]!)
  p.outline(0.5)
  return p
}

/* ------------------------------ menhirs ------------------------------ */

function menhir(shape: 0 | 1 | 2): Paint {
  const p = new Paint(16, 40)
  const pts: ReadonlyArray<readonly [number, number]> =
    shape === 0 ? [[4, 37], [12, 37], [12, 10], [10, 3], [6, 2], [4, 8]]
    : shape === 1 ? [[3, 37], [13, 37], [14, 14], [11, 5], [7, 6], [3, 14]]
    : [[3, 37], [13, 37], [12, 18], [9, 13], [5, 14], [3, 20]]
  p.poly(pts, (x, y, u, v) => rampDither(MOOR_STONE, clamp01(0.82 - u * 0.55 - v * 0.15 + smooth(x / 2, y / 3, shape + 4) * 0.2 - 0.1), x, y))
  // lichen dabs
  for (let i = 0; i < 7; i++) {
    const x = 4 + Math.floor(noise(i, shape, 3) * 8)
    const y = 8 + Math.floor(noise(shape, i, 5) * 26)
    if (p.get(x, y)) { p.set(x, y, LICHEN[i % 3]!); if (p.get(x + 1, y)) p.set(x + 1, y, LICHEN[1]!) }
  }
  // a carved spiral on the short stone
  if (shape === 2) {
    const spiral: ReadonlyArray<readonly [number, number]> = [[8, 24], [9, 24], [9, 25], [8, 26], [7, 26], [6, 25], [6, 24], [7, 22], [9, 22], [10, 23], [10, 26], [9, 27]]
    for (const [x, y] of spiral) p.set(x, y, MOOR_STONE[1]!)
  }
  // moss foot and heather tufts
  for (let x = 2; x < 15; x++) {
    p.set(x, 37, MOSS[2]!); if (x % 2 === 0) p.set(x, 36, MOSS[3]!)
    p.set(x, 38, MOSS[1]!)
  }
  for (const x of [1, 3, 13, 14]) { p.set(x, 36, HEATHER[3]!); p.set(x, 37, HEATHER[2]!) }
  p.outline(0.45)
  return p
}

/* ------------------------------ ruined keep ------------------------------ */

function ruinedKeep(): Paint {
  const p = new Paint(128, 150)
  // the main keep
  p.rect(30, 34, 76, 104, bricks(MOOR_STONE, 30, 106, { base: 0.72, seed: 2 }))
  // the round corner turret, taller and still crenellated
  p.rect(12, 20, 26, 118, (x, y) => {
    const u = (x - 25) / 13
    if (y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 3) % 7 === 0) return MOOR_STONE[1]!
    return rampDither(MOOR_STONE, clamp01(0.78 - u * 0.5 + (noise(Math.floor(x / 7), Math.floor(y / 6), 4) - 0.5) * 0.2), x, y)
  })
  for (let x = 12; x < 38; x += 5) p.rect(x, 14, 3, 6, (xx, yy) => rampDither(MOOR_STONE, clamp01(0.8 - (xx - 12) / 26 * 0.4), xx, yy))
  p.rect(12, 19, 26, 2, MOOR_STONE[4]!)
  // crenellations on the keep, broken away to the right
  for (let x = 34; x < 106; x += 7) p.rect(x, 28, 4, 6, (xx, yy) => rampDither(MOOR_STONE, clamp01(0.74 - (xx - 30) / 76 * 0.3), xx, yy))
  // the collapse: a jagged bite out of the right-hand top
  cut(p, (x, y) => x > 70 && y < 34 + (x - 70) * 0.9 + smooth(x / 2, 1, 7) * 10 && y < 92)
  // rubble at its foot
  for (let i = 0; i < 26; i++) {
    const rx = 88 + noise(i, 1, 11) * 36
    const ry = 128 + noise(1, i, 11) * 12
    p.ellipse(rx, ry, 2 + noise(i, 2, 3) * 3, 1.6 + noise(i, 3, 3) * 2, (x, y, u, v) => rampDither(MOOR_STONE, clamp01(0.72 - u * 0.3 - v * 0.3), x, y))
  }
  // arrow slits, a great broken window, and the gate arch
  for (const [x, y] of [[22, 40], [22, 72], [22, 104], [48, 52], [62, 52], [48, 88]] as const) p.rect(x, y, 2, 9, '#0c0c10')
  p.rect(60, 70, 14, 22, '#0c0c12')
  p.ellipse(67, 70, 7, 6, (x, y, u, v) => (v < 0.1 ? '#0c0c12' : null))
  p.line(67, 64, 67, 92, MOOR_STONE[2]!)
  p.line(60, 80, 74, 80, MOOR_STONE[2]!)
  p.rect(54, 112, 20, 26, (x, y, u, v) => rampDither(['#08080a', '#121216', '#1c1c22'], clamp01(0.2 + v * 0.4), x, y))
  p.ellipse(64, 112, 10, 8, (x, y, u, v) => (v < 0.1 ? '#08080a' : null))
  // a broken door hanging in the arch
  p.poly([[56, 116], [62, 114], [62, 138], [56, 138]], (x, y) => (x % 3 === 0 ? TIMBER[1]! : TIMBER[2]!))
  p.rect(56, 122, 6, 1, IRON[2]!)
  // ivy climbing the turret and the keep's left face
  for (let i = 0; i < 70; i++) {
    const x = 12 + Math.floor(noise(i, 9, 2) * 38)
    const y = 30 + Math.floor((noise(9, i, 2) ** 0.6) * 106)
    if (p.get(x, y)) {
      p.set(x, y, VINE[1 + (i % 3)]!)
      if (p.get(x + 1, y)) p.set(x + 1, y, VINE[2]!)
      if (p.get(x, y + 1)) p.set(x, y + 1, VINE[1]!)
    }
  }
  // heather mound
  p.ellipse(64, 142, 62, 8, (x, y, u, v) => {
    if (v < -0.3) return null
    const t = smooth(x / 3, y / 2, 6)
    return t > 0.62 ? HEATHER[2 + (t > 0.75 ? 1 : 0)]! : rampDither(MOSS, clamp01(0.7 - v * 0.4 - u * 0.2), x, y)
  })
  p.outline(0.45)
  // ravens: two on the battlements, one wheeling overhead
  raven(p, 22, 11, false)
  raven(p, 47, 25, false)
  raven(p, 92, 10, true)
  raven(p, 104, 4, true)
  return p
}

/* ------------------------------ sunken palace ------------------------------ */

function sunkenPalace(): Paint {
  const p = new Paint(192, 150)
  const WL = 116 // the waterline
  // wings: colonnaded halls with pediments
  const wing = (x0: number, x1: number, broken: boolean): void => {
    p.rect(x0, 62, x1 - x0, WL - 62, bricks(MARBLE, x0, x1, { course: 6, block: 10, base: 0.7, seed: x0 }))
    // colonnade
    for (let cx = x0 + 4; cx < x1 - 3; cx += 8) {
      p.rect(cx, 70, 4, WL - 70, (x, y, u) => rampDither(MARBLE, clamp01(0.92 - u * 0.6), x, y))
      p.rect(cx - 1, 68, 6, 2, MARBLE[4]!)
      p.rect(cx + 4, 72, 4, WL - 72, (x, y) => rampDither(['#141a1e', '#20282c', '#2c363a'], clamp01(0.3 + (y - 72) / 60 * 0.4), x, y))
    }
    p.rect(x0 - 2, 58, x1 - x0 + 4, 5, (x, y, u) => rampDither(MARBLE, clamp01(0.95 - u * 0.4), x, y))
    const mid = (x0 + x1) / 2
    p.poly([[x0 - 2, 58], [x1 + 2, 58], [mid, 40]], (x, y, u, v) => rampDither(MARBLE, clamp01(0.9 - u * 0.4 - v * 0.1), x, y))
    p.poly([[x0 + 6, 56], [x1 - 6, 56], [mid, 45]], (x, y) => rampDither(MARBLE, 0.45, x, y))
    if (broken) cut(p, (x, y) => x > mid - 2 && x < x1 + 3 && y < 60 && y < 40 + (x - mid) * 0.4 + smooth(x / 2, 2, 3) * 12)
  }
  wing(12, 64, false)
  wing(128, 180, true)
  // the drum and great dome
  p.rect(62, 48, 68, WL - 48, bricks(MARBLE, 62, 130, { course: 6, block: 12, base: 0.76, seed: 7 }))
  for (let cx = 66; cx < 128; cx += 10) p.rect(cx, 56, 3, 30, (x, y, u) => rampDither(MARBLE, clamp01(0.95 - u * 0.5), x, y))
  p.rect(60, 44, 72, 5, (x, y, u) => rampDither(GOLD, clamp01(0.7 - u * 0.4), x, y))
  p.ellipse(96, 44, 38, 34, (x, y, u, v) => {
    if (v > 0) return null
    const rib = Math.abs(Math.sin(Math.atan2(v, u) * 6)) < 0.12
    const t = 0.86 - u * 0.42 - v * 0.12 + smooth(x / 4, y / 4, 2) * 0.12 - 0.06
    return rib ? VERDIGRIS[1]! : rampDither(VERDIGRIS, clamp01(t), x, y)
  })
  // a hole broken in the dome, dark inside
  p.ellipse(110, 24, 7, 5, (x, y, u, v) => rampDither(['#081614', '#0e2420'], clamp01(0.3 + v * 0.3), x, y))
  for (let x = 103; x < 118; x++) if (noise(x, 3, 3) > 0.5 && p.get(x, 19)) p.set(x, 19, VERDIGRIS[4]!)
  // gilded lantern and crescent finial
  p.rect(93, 6, 6, 5, (x, y, u) => rampDither(GOLD, clamp01(0.9 - u * 0.5), x, y))
  p.line(96, 0, 96, 6, GOLD[2]!)
  p.set(95, 0, GOLD[4]!); p.set(97, 1, GOLD[4]!)
  // the grand arch, half drowned
  p.rect(84, 78, 24, WL - 78, (x, y, u, v) => rampDither(['#071014', '#0c1a20', '#14262c'], clamp01(0.2 + v * 0.3), x, y))
  p.ellipse(96, 78, 12, 10, (x, y, u, v) => (v < 0.1 ? '#071014' : null))
  for (let a = 0; a < 26; a++) {
    const ang = Math.PI + (a / 25) * Math.PI
    p.set(Math.round(96 + Math.cos(ang) * 13), Math.round(78 + Math.sin(ang) * 11), GOLD[3]!)
  }
  // seaweed and barnacles hanging from ledges
  for (let i = 0; i < 32; i++) {
    const x = 14 + Math.floor(noise(i, 4, 9) * 164)
    const y = 60 + Math.floor(noise(4, i, 9) * 36)
    if (p.get(x, y)) strand(p, x, y, 3 + Math.floor(noise(i, 5, 9) * 7), SEAWEED, i)
  }
  for (let i = 0; i < 40; i++) {
    const x = 12 + Math.floor(noise(i, 6, 2) * 168)
    const y = WL - 1 - Math.floor(noise(6, i, 2) * 12)
    if (p.get(x, y)) p.set(x, y, '#c8ccc0')
  }
  // below the waterline the stone drowns into blue-green
  for (let y = WL; y < 150; y++) {
    for (let x = 0; x < 192; x++) {
      const c = p.get(x, y)
      const inPalace = x >= 10 && x < 182 && y < WL + 12
      if (c && inPalace) p.set(x, y, shade(rampDither(WATER, clamp01(0.55 - (y - WL) / 30), x, y), 1))
      else if (x > 4 && x < 188 && y < 146 && Math.abs(x - 96) / 92 + Math.abs(y - 131) / 16 < 1.15) p.set(x, y, rampDither(WATER, clamp01(0.5 - (y - WL) / 40 + smooth(x / 6, y / 2, 4) * 0.2), x, y))
    }
  }
  // foam along the waterline and around the walls
  for (let x = 6; x < 186; x++) if (noise(x, 8, 1) > 0.3) p.set(x, WL, FOAM)
  for (let x = 10; x < 182; x++) if (noise(x, 9, 1) > 0.65) p.set(x, WL + 1, '#bfe4ea')
  // broken column stubs standing in the water
  for (const [cx, top] of [[4, 92], [186, 98], [30, 104], [164, 100]] as const) {
    p.rect(cx - 2, top, 5, WL - top + 2, (x, y, u) => rampDither(MARBLE, clamp01(0.85 - u * 0.6), x, y))
    for (let x = cx - 2; x < cx + 3; x++) p.set(x, top + Math.floor(noise(x, top, 2) * 2), null)
    p.set(cx - 2, WL + 1, FOAM); p.set(cx + 2, WL + 1, FOAM)
  }
  p.outline(0.45)
  return p
}

/* ------------------------------ ghost lantern ------------------------------ */

function ghostLantern(frame: number): Paint {
  const p = new Paint(12, 32)
  // a soft glow around the cage
  const glow = frame === 0 ? 4.6 : 3.8
  p.ellipse(6, 7, glow, glow + 0.6, (x, y, u, v) => (u * u + v * v > 0.55 ? (noise(x, y, frame) > 0.55 ? GHOST[1]! : null) : null))
  // the post, with a little hook and crossbar
  p.rect(5, 12, 2, 19, (x, y, u) => rampDither(IRON, clamp01(0.75 - u * 0.6), x, y))
  p.rect(3, 29, 6, 2, IRON[1]!)
  p.rect(4, 12, 4, 1, IRON[2]!)
  // the cage and its flame
  p.rect(3, 3, 6, 8, IRON[0]!)
  p.rect(4, 4, 4, 6, (x, y, u, v) => rampDither(GHOST, clamp01((frame === 0 ? 0.95 : 0.78) - Math.abs(u - 0.5) * 0.6 - v * 0.2), x, y))
  p.set(5, 6, GHOST[4]!); p.set(6, 7, frame === 0 ? GHOST[4]! : GHOST[3]!)
  p.rect(3, 2, 6, 1, IRON[2]!)
  p.set(6, 1, IRON[2]!)
  // a wisp of green rising
  p.set(7, frame === 0 ? 0 : 1, GHOST[3]!)
  // moss at the foot
  p.set(3, 31, MOSS[2]!); p.set(8, 31, MOSS[2]!)
  return p
}

/* ------------------------------ coral palace ------------------------------ */

function coralTexture(ramp: Ramp, base: number, x0: number, x1: number) {
  return (x: number, y: number): Hex => {
    const bump = smooth(x / 4, y / 4, 11)
    const across = (x - x0) / Math.max(1, x1 - x0)
    // brain-coral grooves that meander with the bumps
    const groove = Math.abs(Math.sin((y + bump * 9) / 2.6 + x * 0.18))
    if (groove < 0.22) return ramp[1]!
    if (noise(x, y, 13) > 0.975) return ramp[ramp.length - 1]!
    const ridge = groove > 0.85 ? 0.12 : 0
    return rampDither(ramp, clamp01(base - across * 0.35 + (bump - 0.5) * 0.25 + ridge), x, y)
  }
}

function coralSpire(p: Paint, x: number, y: number, h: number, ramp: Ramp, seed: number): void {
  for (let i = 0; i < h; i++) {
    const yy = y - i
    const w = i < h * 0.4 ? 3 : 2
    for (let k = 0; k < w; k++) p.set(x + k, yy, ramp[k === 0 ? 4 : k === 1 ? 3 : 2]!)
    if (i > 3 && i % 5 === seed % 5) {
      const dir = (i + seed) % 2 === 0 ? 1 : -1
      for (let b = 1; b < 5; b++) {
        p.set(x + dir * b, yy - b, ramp[3]!)
        p.set(x + dir * b, yy - b + 1, ramp[2]!)
      }
      p.set(x + dir * 5, yy - 5, ramp[4]!)
    }
  }
  p.set(x, y - h, ramp[4]!)
}

function pearlDome(p: Paint, cx: number, cy: number, rx: number, ry: number): void {
  const shell = lit(PEARL, 0.5, 0.38, 0.32)
  p.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
    if (v > 0.05) return null
    const rim = u * u + v * v > 0.8 ? -0.18 : 0
    const sheen = (smooth(x / 3, y / 3, 17) - 0.5) * 0.12
    const spec = (u + 0.4) ** 2 + (v + 0.6) ** 2 < 0.05 ? 0.4 : 0
    return shell(x, y, u, v + (rim + sheen - spec) / 0.32)
  })
  // an iridescent band
  for (let x = Math.round(cx - rx * 0.7); x < cx + rx * 0.4; x++) {
    const y = Math.round(cy - ry * 0.55 + (x - cx) * 0.12)
    if (p.get(x, y)) p.set(x, y, x % 3 === 0 ? '#f8d8f0' : '#d8f0ff')
  }
  p.set(Math.round(cx), Math.round(cy - ry), GOLD[3]!)
  p.set(Math.round(cx), Math.round(cy - ry) - 1, GOLD[4]!)
}

function coralPalace(): Paint {
  const p = new Paint(160, 130)
  // a white stone platform with three steps
  p.rect(6, 118, 148, 10, (x, y, u, v) => rampDither(SAND, clamp01(0.85 - u * 0.4 - v * 0.3), x, y))
  p.rect(12, 114, 136, 4, (x, y, u) => rampDither(SAND, clamp01(0.95 - u * 0.4), x, y))
  p.rect(18, 110, 124, 4, (x, y, u) => rampDither(SAND, clamp01(1 - u * 0.35), x, y))
  // side towers of orange coral, the keep of pink
  p.rect(20, 40, 28, 70, coralTexture(CORAL_ORANGE, 0.78, 20, 48))
  p.rect(112, 40, 28, 70, coralTexture(CORAL_ORANGE, 0.7, 112, 140))
  p.rect(46, 52, 68, 58, coralTexture(CORAL_PINK, 0.78, 46, 114))
  // scalloped coral cornices
  for (const [x0, x1, y] of [[20, 48, 40], [112, 140, 40], [46, 114, 52]] as const) {
    for (let x = x0; x < x1; x++) {
      const k = Math.round(Math.abs(Math.sin((x - x0) * 0.5)) * 2)
      for (let d = 0; d <= k; d++) p.set(x, y - d, x0 === 46 ? CORAL_PINK[4]! : CORAL_ORANGE[4]!)
    }
  }
  // pearl domes
  pearlDome(p, 80, 52, 28, 26)
  pearlDome(p, 34, 40, 13, 12)
  pearlDome(p, 126, 40, 13, 12)
  // coral spires branching up from the towers
  coralSpire(p, 22, 38, 16, CORAL_ORANGE, 1)
  coralSpire(p, 45, 36, 12, CORAL_ORANGE, 3)
  coralSpire(p, 114, 36, 12, CORAL_ORANGE, 2)
  coralSpire(p, 138, 38, 16, CORAL_ORANGE, 4)
  coralSpire(p, 56, 40, 10, CORAL_PINK, 5)
  coralSpire(p, 104, 40, 10, CORAL_PINK, 6)
  // the gate: a teal arch rimmed in gold
  p.rect(70, 82, 20, 28, (x, y, u, v) => rampDither(['#08262a', '#0e3a3e', '#185054'], clamp01(0.25 + v * 0.3 + (1 - u) * 0.1), x, y))
  p.ellipse(80, 82, 10, 9, (x, y, u, v) => (v < 0.1 ? '#08262a' : null))
  for (let a = 0; a <= 24; a++) {
    const ang = Math.PI + (a / 24) * Math.PI
    p.set(Math.round(80 + Math.cos(ang) * 11), Math.round(82 + Math.sin(ang) * 10), GOLD[3]!)
  }
  for (let y = 82; y < 110; y++) { p.set(69, y, GOLD[2]!); p.set(90, y, GOLD[1]!) }
  // a pearl set over the gate
  p.ellipse(80, 70, 3, 3, (x, y, u, v) => rampDither(PEARL, clamp01(0.95 - u * 0.4 - v * 0.4), x, y))
  // round porthole windows, warm inside
  for (const [x, y] of [[34, 62], [34, 84], [126, 62], [126, 84], [56, 70], [104, 70], [56, 92], [104, 92]] as const) {
    p.ellipse(x, y, 3.2, 3.2, GOLD[2]!)
    p.ellipse(x, y, 2.2, 2.2, (xx, yy, u, v) => rampDither(['#3a5a6a', '#6ab4c4', '#c8f4f8'], clamp01(0.7 - v * 0.4 - u * 0.2), xx, yy))
  }
  // sea fans, anemones and starfish at the foot
  for (const [x, ramp] of [[10, SEA_FAN], [150, SEA_FAN], [60, CORAL_PINK], [100, CORAL_PINK]] as const) {
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI / 2 + (i - 4) * 0.28
      for (let r = 2; r < 10; r++) {
        const fx = Math.round(x + Math.cos(ang) * r)
        const fy = Math.round(116 + Math.sin(ang) * r)
        if (!p.get(fx, fy) || fy > 112) p.set(fx, fy, ramp[(r + i) % 2 === 0 ? 2 : 3]!)
      }
    }
  }
  for (const [sx, sy] of [[28, 122], [132, 124], [80, 125]] as const) {
    p.set(sx, sy, '#f4904a'); p.set(sx - 1, sy, '#e07030'); p.set(sx + 1, sy, '#e07030'); p.set(sx, sy - 1, '#e07030'); p.set(sx - 1, sy + 1, '#c85a24'); p.set(sx + 1, sy + 1, '#c85a24')
  }
  p.outline(0.45)
  return p
}

/* ------------------------------ giant clam ------------------------------ */

function giantClam(open: number): Paint {
  const p = new Paint(40, 24)
  // a ripple ring at the base
  for (let x = 4; x < 36; x++) if (noise(x, open, 5) > 0.45) p.set(x, 22, '#cfeaf0')
  // lower shell
  p.ellipse(20, 16, 16, 7, (x, y, u, v) => {
    if (v < -0.1) return null
    const ridge = Math.abs(Math.sin(Math.atan2(v + 0.4, u) * 7)) < 0.18
    return ridge ? CLAM[1]! : rampDither(CLAM, clamp01(0.82 - u * 0.4 - v * 0.3), x, y)
  })
  const lift = [0, 4, 7][open]!
  if (open > 0) {
    // flesh and, when wide open, the pearl
    p.ellipse(20, 15, 13, 3 + lift * 0.3, (x, y, u, v) => rampDither(CLAM_FLESH, clamp01(0.8 - v * 0.4 - u * 0.2), x, y))
    if (open === 2) {
      p.ellipse(20, 13.5, 3, 3, (x, y, u, v) => rampDither(PEARL, clamp01(1 - u * 0.4 - v * 0.5), x, y))
      p.set(19, 12, '#ffffff')
    }
  }
  // upper shell, raised by `lift`
  p.ellipse(20, 15 - lift, 16, 6, (x, y, u, v) => {
    if (v > 0.15) return null
    const ridge = Math.abs(Math.sin(Math.atan2(v - 0.4, u) * 7)) < 0.18
    return ridge ? CLAM[1]! : rampDither(CLAM, clamp01(0.88 - u * 0.4 - v * 0.2), x, y)
  })
  // the wavy lip
  for (let x = 5; x < 36; x++) p.set(x, 16 - lift + Math.round(Math.sin(x * 0.9)), CLAM[4]!)
  p.outline(0.5)
  return p
}

/* ------------------------------ stilt shack ------------------------------ */

function stiltShack(): Paint {
  const p = new Paint(64, 76)
  // stilts and cross braces, wet and dark at the bottom
  for (const sx of [12, 26, 40, 52]) {
    p.rect(sx, 46, 2, 29, (x, y) => rampDither(TIMBER, clamp01(0.7 - (y - 46) / 29 * 0.6 - (x - sx) * 0.3), x, y))
    for (let y = 68; y < 75; y++) p.set(sx + 1, y, MOSS[1]!)
  }
  p.line(13, 52, 27, 64, TIMBER[1]!)
  p.line(41, 52, 53, 64, TIMBER[1]!)
  // a ladder down to the bank
  for (let y = 48; y < 75; y++) { p.set(57, y, TIMBER[2]!); p.set(61, y, TIMBER[2]!) }
  for (let y = 50; y < 75; y += 4) p.line(57, y, 61, y, TIMBER[3]!)
  // the deck
  p.rect(6, 44, 54, 4, (x, y, u, v) => (x % 5 === 0 ? TIMBER[1]! : rampDither(TIMBER, clamp01(0.85 - u * 0.4 - v * 0.4), x, y)))
  // weathered plank walls
  p.rect(10, 22, 36, 22, (x, y) => {
    if (x % 4 === 0) return SHACK[0]!
    return rampDither(SHACK, clamp01(0.78 - (x - 10) / 36 * 0.35 + (noise(Math.floor(x / 4), y, 3) - 0.5) * 0.18), x, y)
  })
  // a lit window and the door
  p.rect(16, 28, 8, 7, '#20180e')
  p.rect(17, 29, 6, 5, (x, y, u, v) => rampDither(LAMP, clamp01(0.75 - v * 0.4), x, y))
  p.line(20, 29, 20, 33, '#5a4022')
  p.rect(32, 28, 9, 16, (x, y, u) => rampDither(TIMBER, clamp01(0.5 - u * 0.3), x, y))
  p.set(39, 36, GOLD[3]!)
  // the rusty tin roof, overhanging a porch to the right
  p.poly([[4, 24], [60, 24], [54, 10], [12, 8]], (x, y, u, v) => (x % 3 === 0 ? TIN[1]! : rampDither(TIN, clamp01(0.82 - u * 0.4 - v * 0.25 + smooth(x / 3, y / 2, 9) * 0.2 - 0.1), x, y)))
  for (let x = 4; x < 61; x++) p.set(x, 24, TIN[0]!)
  // porch posts, a rocking chair, a hanging lantern
  p.rect(56, 24, 2, 20, TIMBER[2]!)
  p.rect(48, 36, 5, 1, TIMBER[3]!)
  p.rect(48, 32, 1, 5, TIMBER[3]!)
  p.line(47, 42, 53, 42, TIMBER[1]!)
  p.line(50, 25, 50, 27, IRON[1]!)
  p.rect(49, 27, 3, 3, LAMP[2]!)
  p.set(50, 28, LAMP[3]!)
  // a stovepipe with a curl of smoke
  p.rect(18, 0, 3, 10, IRON[2]!)
  p.set(19, 0, IRON[3]!)
  // fishing net draped on the wall
  for (let y = 30; y < 42; y += 2) for (let x = 26; x < 31; x++) if ((x + y) % 2 === 0) p.set(x, y, '#b8a888')
  p.outline(0.45)
  // spanish moss hanging from the eaves
  for (let i = 0; i < 12; i++) {
    const x = 6 + Math.floor(noise(i, 2, 4) * 52)
    strand(p, x, 25, 3 + Math.floor(noise(i, 3, 4) * 6), SPANISH_MOSS, i)
  }
  return p
}

/* ------------------------------ jade pyramid ------------------------------ */

function serpentHead(p: Paint, x: number, y: number, dir: 1 | -1): void {
  // a carved serpent head at the foot of a balustrade, jaws open
  p.ellipse(x, y, 7, 5, (xx, yy, u, v) => rampDither(SERPENT, clamp01(0.8 - u * dir * 0.3 - v * 0.4), xx, yy))
  p.poly([[x + dir * 4, y - 2], [x + dir * 12, y - 4], [x + dir * 11, y - 1]], SERPENT[3]!)
  p.poly([[x + dir * 4, y + 1], [x + dir * 12, y + 4], [x + dir * 10, y + 1]], SERPENT[2]!)
  p.poly([[x + dir * 5, y - 1], [x + dir * 11, y - 2], [x + dir * 11, y + 2], [x + dir * 5, y + 1]], '#3a0c10')
  p.set(x + dir * 2, y - 2, GOLD[4]!)
  p.set(x + dir * 2, y - 3, '#c82820')
  for (const fx of [6, 9]) p.set(x + dir * fx, y - 1, '#f4f0e0')
}

function jadePyramid(): Paint {
  const p = new Paint(224, 200)
  const tiers = 7
  const tierH = 21
  for (let i = 0; i < tiers; i++) {
    const x0 = 6 + i * 14
    const x1 = 218 - i * 14
    const y1 = 196 - i * tierH
    const y0 = y1 - tierH + 2
    // the tier face: big jade blocks, carved glyph panels, light from the left
    p.rect(x0, y0, x1 - x0, y1 - y0, (x, y) => {
      const row = Math.floor((y - y0) / 6)
      const off = (row % 2) * 6
      const col = Math.floor((x - x0 + off) / 12)
      if ((y - y0) % 6 === 0 || (x - x0 + off) % 12 === 0) return JADE[1]!
      const across = (x - x0) / (x1 - x0)
      const t = 0.66 - across * 0.34 + (noise(col, row + i * 9, 21) - 0.5) * 0.18
      return rampDither(JADE, clamp01(t), x, y)
    })
    // a lit ledge on top of each tier
    p.rect(x0 - 1, y0 - 2, x1 - x0 + 2, 2, (x, y, u) => rampDither(JADE, clamp01(0.95 - u * 0.35), x, y))
    // glyph panels: carved squares with a little spiral
    for (let gx = x0 + 8; gx < x1 - 12; gx += 18) {
      if (gx > 92 && gx < 128) continue
      p.rect(gx, y0 + 5, 9, 9, JADE_DARK[2]!)
      p.rect(gx + 1, y0 + 6, 7, 7, JADE[3]!)
      p.rect(gx + 3, y0 + 8, 3, 3, JADE_DARK[2]!)
      p.set(gx + 4, y0 + 9, JADE[5]!)
    }
    // the right-hand end of each tier sits in shade
    p.rect(x1 - 3, y0, 3, y1 - y0, JADE_DARK[2]!)
  }
  // the grand stair: lit treads up the middle
  const sx0 = 96
  const sx1 = 128
  for (let y = 58; y < 196; y++) {
    for (let x = sx0; x < sx1; x++) {
      const tread = (196 - y) % 4 === 0
      p.set(x, y, tread ? JADE[2]! : rampDither(JADE, clamp01(0.9 - (x - sx0) / (sx1 - sx0) * 0.35 - (196 - y) / 400), x, y))
    }
  }
  // serpent balustrades flanking the stair, scaled and sinuous
  for (const [bx, dir] of [[sx0 - 5, 1], [sx1 + 1, -1]] as const) {
    for (let y = 54; y < 192; y++) {
      for (let k = 0; k < 4; k++) {
        const scale = (y + k * 2) % 6 < 3
        p.set(bx + k, y, scale ? SERPENT[3 - (k === 3 ? 1 : 0)]! : SERPENT[2 - (k === 3 ? 1 : 0)]!)
      }
      if (y % 6 === 0) p.set(bx + (dir === 1 ? 0 : 3), y, SERPENT[4]!)
    }
    serpentHead(p, bx + 2 - dir * 4, 192, dir === 1 ? -1 : 1)
  }
  // the shrine on top: walls, a glowing doorway, a carved roof comb
  p.rect(84, 26, 56, 32, bricks(JADE, 84, 140, { course: 5, block: 9, base: 0.74, seed: 31 }))
  p.rect(82, 22, 60, 4, (x, y, u) => rampDither(GOLD, clamp01(0.85 - u * 0.5), x, y))
  p.rect(84, 56, 56, 2, JADE[5]!)
  // a corbelled doorway: stepped jambs, dark within, green light pooling on the floor
  const GLOW: Ramp = ['#04140c', '#0a2e1c', '#1e7044', '#5ad88c', '#c8ffd8']
  for (let step = 0; step < 4; step++) p.rect(106 + step * 2, 30 + step * 2, 12 - step * 4, 2, GLOW[0]!)
  p.rect(104, 38, 16, 20, (x, y, u, v) => rampDither(GLOW, clamp01(0.04 + v * v * 0.9 * (1 - Math.abs(u - 0.5) * 1.2)), x, y))
  for (const jx of [100, 121]) p.rect(jx, 34, 3, 24, (x, y, u) => rampDither(JADE, clamp01(0.9 - u * 0.5), x, y))
  // roof comb: a lattice of jade with a serpent's face
  p.rect(94, 4, 36, 18, (x, y) => ((x + y) % 5 === 0 || (x - y) % 5 === 0 ? JADE_DARK[1]! : rampDither(JADE, clamp01(0.72 - (x - 94) / 36 * 0.3), x, y)))
  // a serpent mask: brow, gold eyes, a wide jaw with fangs
  p.rect(103, 6, 18, 13, (x, y, u, v) => rampDither(SERPENT, clamp01(0.8 - u * 0.4 - v * 0.3), x, y))
  p.rect(102, 6, 20, 2, (x, y, u) => rampDither(GOLD, clamp01(0.9 - u * 0.5), x, y))
  for (const ex of [106, 116]) {
    p.rect(ex, 9, 3, 3, GOLD[3]!)
    p.set(ex, 9, GOLD[4]!)
    p.set(ex + 1, 10, '#1a0c06')
  }
  p.rect(105, 14, 14, 3, '#3a0c10')
  for (const fx of [106, 109, 114, 117]) p.set(fx, 14, '#f4ecd0')
  p.set(106, 15, '#f4ecd0'); p.set(117, 15, '#f4ecd0')
  p.rect(110, 0, 4, 4, (x, y, u) => rampDither(GOLD, clamp01(0.95 - u * 0.5), x, y))
  // braziers burning at the stair foot
  for (const bx of [76, 148]) {
    p.rect(bx - 3, 186, 7, 6, (x, y, u) => rampDither(['#2a1e14', '#4a3624', '#6a5034'], clamp01(0.8 - u * 0.5), x, y))
    p.ellipse(bx + 0.5, 183, 3, 4, (x, y, u, v) => rampDither(['#a8320c', '#ee7a1c', '#ffd060', '#fff6c0'], clamp01(0.9 - v * 0.5 - Math.abs(u) * 0.4), x, y))
  }
  // vines spilling over the tier edges, moss in the joints
  for (let i = 0; i < 64; i++) {
    const tier = Math.floor(noise(i, 1, 41) * tiers)
    const x0 = 6 + tier * 14
    const x1 = 218 - tier * 14
    const x = x0 + Math.floor(noise(1, i, 41) * (x1 - x0))
    if (x > sx0 - 6 && x < sx1 + 6) continue
    const y = 196 - tier * tierH - tierH
    strand(p, x, y, 4 + Math.floor(noise(i, 2, 41) * 12), VINE, i)
  }
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(noise(i, 7, 43) * 224)
    const y = 40 + Math.floor(noise(7, i, 43) * 156)
    if (p.get(x, y) && (x < sx0 - 6 || x > sx1 + 6)) p.set(x, y, MOSS[2 + (i % 2)]!)
  }
  p.outline(0.45)
  return p
}

/* ------------------------------ prism citadel ------------------------------ */

/** One faceted crystal: lit left face, shaded right face, a bright ridge. */
function crystal(p: Paint, cx: number, baseY: number, topY: number, halfW: number, lean: number, ramp: Ramp, glow = 0): void {
  const tipY = topY
  const shoulderY = topY + halfW * 1.6
  const pts: ReadonlyArray<readonly [number, number]> = [
    [cx - halfW, baseY], [cx + halfW, baseY], [cx + halfW + lean, shoulderY], [cx + lean, tipY], [cx - halfW + lean, shoulderY]
  ]
  p.poly(pts, (x, y) => {
    const along = clamp01((baseY - y) / Math.max(1, baseY - tipY))
    const ridgeX = cx + lean * along
    const left = x < ridgeX
    const nearRidge = Math.abs(x - ridgeX) < 0.9
    if (nearRidge) return ramp[ramp.length - 1]!
    const t = (left ? 0.78 : 0.42) + along * 0.12 + glow * (1 - Math.abs(along - 0.45) * 1.6) * 0.35 + (smooth(x / 3, y / 6, 51) - 0.5) * 0.12
    return rampDither(ramp, clamp01(t), x, y)
  })
}

function prismCitadel(frame: number): Paint {
  const p = new Paint(160, 210)
  // back rank of crystals
  crystal(p, 40, 176, 70, 9, -6, CRYSTAL_CYAN)
  crystal(p, 120, 176, 64, 10, 7, CRYSTAL_PINK)
  crystal(p, 58, 176, 40, 10, -3, CRYSTAL_VIOLET)
  crystal(p, 104, 176, 46, 9, 4, CRYSTAL_CYAN)
  // the great central prism with its glowing heart
  crystal(p, 80, 178, 6, 15, 0, CRYSTAL_VIOLET, 1)
  p.ellipse(80, 98, 6, 12, (x, y, u, v) => rampDither(['#bc9af4', '#e8d8ff', '#ffffff'], clamp01(1 - (u * u + v * v) * 0.9), x, y))
  // front rank, short and leaning out
  crystal(p, 26, 180, 120, 8, -8, CRYSTAL_PINK)
  crystal(p, 134, 180, 116, 8, 9, CRYSTAL_VIOLET)
  crystal(p, 68, 180, 132, 6, -4, CRYSTAL_CYAN)
  crystal(p, 92, 180, 136, 6, 3, CRYSTAL_PINK)
  // the citadel wall: dressed violet stone, battlements, windows of crystal light
  p.rect(8, 164, 144, 44, bricks(CITADEL_STONE, 8, 152, { course: 6, block: 10, base: 0.72, seed: 71 }))
  for (let x = 8; x < 152; x += 8) p.rect(x, 158, 5, 6, (xx, yy) => rampDither(CITADEL_STONE, clamp01(0.82 - (xx - 8) / 144 * 0.3), xx, yy))
  p.rect(6, 163, 148, 2, CITADEL_STONE[5]!)
  for (const wx of [22, 42, 118, 138]) {
    p.rect(wx, 176, 6, 10, '#140c24')
    p.rect(wx + 1, 177, 4, 9, (x, y, u, v) => rampDither(CRYSTAL_VIOLET, clamp01(0.9 - v * 0.4), x, y))
    p.ellipse(wx + 3, 176, 3, 3, (x, y, u, v) => (v < 0 ? CRYSTAL_VIOLET[4]! : null))
  }
  // the gate, glowing from within
  p.rect(68, 180, 24, 28, (x, y, u, v) => rampDither(['#140c24', '#2a1a50', '#6a3cc0', '#bc9af4'], clamp01(0.2 + (1 - v) * 0.15 + (1 - Math.abs(u - 0.5) * 2) * 0.5), x, y))
  p.ellipse(80, 180, 12, 10, (x, y, u, v) => (v < 0.1 ? rampDither(['#2a1a50', '#6a3cc0'], 0.4, x, y) : null))
  for (let a = 0; a <= 26; a++) {
    const ang = Math.PI + (a / 26) * Math.PI
    p.set(Math.round(80 + Math.cos(ang) * 13), Math.round(180 + Math.sin(ang) * 11), CRYSTAL_CYAN[4]!)
  }
  // banners
  for (const bx of [56, 100]) {
    p.rect(bx, 168, 5, 14, (x, y) => rampDither(CRYSTAL_VIOLET, clamp01(0.55 - (y - 168) / 30), x, y))
    p.set(bx + 2, 172, CRYSTAL_CYAN[5]!)
    p.poly([[bx, 182], [bx + 5, 182], [bx + 2.5, 185]], CRYSTAL_VIOLET[2]!)
  }
  p.outline(0.42)
  // sparkles that twinkle between frames
  const sparks: ReadonlyArray<readonly [number, number]> = frame === 0
    ? [[80, 10], [44, 74], [118, 70], [64, 52], [98, 120], [30, 126], [128, 124]]
    : [[82, 30], [40, 90], [122, 86], [92, 64], [62, 112], [26, 140], [136, 130]]
  for (const [x, y] of sparks) {
    p.set(x, y, '#ffffff')
    p.set(x - 1, y, CRYSTAL_CYAN[5]!); p.set(x + 1, y, CRYSTAL_CYAN[5]!); p.set(x, y - 1, CRYSTAL_CYAN[5]!); p.set(x, y + 1, CRYSTAL_CYAN[5]!)
  }
  return p
}

/* ------------------------------ export ------------------------------ */

export const setpieceSouthSprites: Record<string, PixelSprite> = {
  skullRock: spriteFrom([skullRock()], 1000),
  raftHouse: spriteFrom([raftHouse(0), raftHouse(1)], 1300),
  menhir: spriteFrom([menhir(0)], 1000),
  menhirB: spriteFrom([menhir(1)], 1000),
  menhirC: spriteFrom([menhir(2)], 1000),
  ruinedKeep: spriteFrom([ruinedKeep()], 1000),
  sunkenPalace: spriteFrom([sunkenPalace()], 1000),
  ghostLantern: spriteFrom([ghostLantern(0), ghostLantern(1), ghostLantern(0), ghostLantern(0), ghostLantern(1)], 260),
  coralPalace: spriteFrom([coralPalace()], 1000),
  giantClam: spriteFrom([giantClam(0), giantClam(0), giantClam(0), giantClam(1), giantClam(2), giantClam(2), giantClam(2), giantClam(1)], 600),
  stiltShack: spriteFrom([stiltShack()], 1000),
  jadePyramid: spriteFrom([jadePyramid()], 1000),
  prismCitadel: spriteFrom([prismCitadel(0), prismCitadel(1)], 900)
}
