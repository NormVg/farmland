/**
 * The ancient teleport gate: a ruined, mossy stone archway whose opening is
 * filled with a swirling violet / magenta / cyan vortex. Eight frames, the
 * spiral turning 45 degrees per frame so the loop is seamless.
 *
 * Art is painted at 16 px per tile and exported at 2x. 48x64 art px, a 3x2
 * tile footprint with the platform on the bottom rows.
 */
import { Paint, bayer, mix, noise, rampDither, smooth, spriteFrom } from '~/utils/pixel-paint'
import type { Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

const W = 48
const H = 64
const FRAMES = 8
const CX = 24

const STONE: Hex[] = ['#2b2838', '#403c52', '#5a5570', '#7a7590', '#9d98ae', '#c0bccb']
const MOSS: Hex[] = ['#25512b', '#37702f', '#52913a', '#7fb64c']
const VOID: Hex = '#120a28'

/* ------------------------------ geometry ------------------------------ */

const inEll = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1

/** The opening of the arch (where the vortex lives). */
function inOpening(x: number, y: number): boolean {
  if (y > 53.5) return false
  if (inEll(x, y, CX, 29, 12, 17)) return true
  return y >= 29 && x >= 12 && x <= 36
}

/** Rough ragged cut used for the broken top-right of the arch. */
function brokenCut(x: number, y: number): boolean {
  const j = (noise(Math.floor(x), Math.floor(y), 11) - 0.5) * 1.6
  // upper right arch: a bite beside the keystone
  if (x > 36.5 + j && y < 17 + j && x + (17 - y) * 0.9 > 39.5 + j) return true
  // top of the right pillar, jagged
  if (x > 34 && y > 20 && y < 25 + j + ((x * 7) % 3) - (x - 34) * 0.2) return true
  // left outer shoulder nick
  if (x < 8 + j && y < 14 + j && (8 - x) + (14 - y) > 3.2) return true
  return false
}

function inStone(x: number, y: number): boolean {
  let s = false
  if (y <= 27 && inEll(x, y, CX, 27, 20.5, 22)) s = true
  else if (y > 27 && y <= 55 && ((x >= 3.5 && x <= 12.5) || (x >= 35.5 && x <= 44.5))) s = true
  // pillar plinths
  if (y > 50 && y <= 56 && ((x >= 2.5 && x <= 13.5) || (x >= 34.5 && x <= 45.5))) s = true
  // threshold slab in front of the portal
  if (y > 53 && y <= 57 && x >= 11 && x <= 37) s = true
  if (!s) return false
  if (inOpening(x, y)) return false
  if (brokenCut(x, y)) return false
  return true
}

/* ------------------------------ runes ------------------------------ */

const GLYPHS: string[][] = [
  ['.#.', '###', '.#.', '.#.', '###'],
  ['#.#', '#.#', '###', '.#.', '.#.'],
  ['###', '#..', '.##', '..#', '###'],
  ['.##', '#.#', '.#.', '#.#', '##.'],
  ['#..', '###', '#.#', '###', '..#'],
  ['.#.', '#.#', '###', '#.#', '.#.'],
]

/** Rune sites in activation order (up the left pillar, over the crystal, down the right). */
const RUNES: Array<[number, number]> = [[8, 45], [8, 38], [8, 31], [40, 31], [40, 38], [40, 45]]

const RUNE_LIT: Hex[] = ['#3a3450', '#6a52a8', '#9a6be0', '#5fd6ee', '#e6fcff']

function runeLevel(f: number, idx: number): number {
  const k = (((f - idx) % FRAMES) + FRAMES) % FRAMES
  return k <= 3 ? [4, 3, 2, 1][k]! : 0
}

/* ------------------------------ stone ------------------------------ */

function stoneColor(x: number, y: number, f: number): Hex {
  const eL = !inStone(x - 1.2, y)
  const eR = !inStone(x + 1.2, y)
  const eT = !inStone(x, y - 1.2)
  const eB = !inStone(x, y + 1.2)

  let t = 0.5 - ((x - CX) / 22) * 0.22 - ((y - 30) / 40) * 0.1
  if (eL) t += 0.2
  if (eT) t += 0.22
  if (eR) t -= 0.2
  if (eB) t -= 0.25

  const pillarish = y > 27 && (x < 14 || x > 34)
  if (pillarish && y < 53) {
    const course = Math.floor((y - 27) / 6.5)
    if ((y - 27) % 6.5 < 0.9) t -= 0.28
    const jx = (x < 24 ? 4 : 36) + 2.5 + ((course * 3) % 5)
    if (Math.abs(x - jx) < 0.55 && (y - 27) % 6.5 >= 0.9) t -= 0.25
  } else if (y <= 28) {
    const a = Math.atan2(y - 29, x - CX)
    const q = (a / 0.3 + 100) % 1
    if (q < 0.1) t -= 0.26
    const rr = Math.hypot((x - CX) / 20.5, (y - 29) / 23)
    if (rr > 0.58 && rr < 0.62) t -= 0.12
  } else if (y >= 50) {
    if ((y - 50) % 3.5 < 0.7) t -= 0.18
  }
  t += (noise(Math.floor(x), Math.floor(y), 5) - 0.5) * 0.2

  let c = rampDither(STONE, Math.max(0, Math.min(1, t)), x, y)

  // moss: crowns, bases and damp patches
  const m = smooth(x * 0.33, y * 0.33, 3)
  const mossy = (eT && m > 0.38) || (y > 44 && m > 0.52) || m > 0.7 || (eB && y < 27 && m > 0.66 && noise(Math.floor(x), 0, 2) > 0.5)
  if (mossy) c = rampDither(MOSS, Math.max(0, Math.min(1, t * 1.05 - 0.05)), x, y)

  // portal light spilling onto the inner stone
  let lit = 0
  for (let k = 0; k < 8; k++) {
    const ang = (k * Math.PI) / 4
    if (inOpening(x + Math.cos(ang) * 2.4, y + Math.sin(ang) * 2.4)) lit++
  }
  if (lit > 0) {
    const pulse = f % 4 < 2 ? 0 : 1
    c = mix(c, lit > 3 ? '#c24cff' : '#9a52e8', Math.round((lit / 8) * 0.55 * 4 + pulse * 0.3) / 4)
  }
  return c
}

/* ------------------------------ portal ------------------------------ */

const VORTEX: Hex[] = ['#1a0b3a', '#2c1266', '#46209a', '#6a2fc8', '#9440dc', '#c056e6', '#e483f0', '#b8e6ff', '#e8f8ff', '#ffffff']

/**
 * Glowing energy, not blades: a wide soft core of light, many thin arms in
 * a tight swirl that only shade the glow, ripples rolling outward, and a
 * bright magenta rim where the energy meets the stone.
 */
function vortexColor(x: number, y: number, f: number): Hex {
  const dx = (x - CX) / 12
  const dy = (y - 32) / 20
  const r = Math.hypot(dx, dy)
  const a = Math.atan2(dy, dx)
  const rot = (f * Math.PI) / 4
  const swirl = 0.5 + 0.5 * Math.cos(4 * (a - rot) - 9 * r)
  const streak = swirl ** 3
  const glow = Math.exp(-((r / 0.62) ** 2))
  const core = Math.exp(-((r / 0.26) ** 2)) * (0.9 + (f % 2) * 0.1)
  const ripple = 0.5 + 0.5 * Math.cos(r * 16 - (f * Math.PI) / 2)
  let t = 0.02 + 0.5 * glow + 0.42 * core
  // Glowing streaks of energy curling in toward the light.
  t += streak * 0.34 * (1 - core) * Math.min(1, r * 3)
  t += (ripple - 0.5) * 0.07 * (1 - glow)
  // A thin burning rim where the energy meets the stone.
  if (r > 0.9 && r < 1.04) t = Math.max(t, 0.5 + 0.15 * swirl)
  const tt = Math.max(0, Math.min(1, t)) * (VORTEX.length - 1) + (bayer(x, y) - 0.5) * 0.4
  return VORTEX[Math.max(0, Math.min(VORTEX.length - 1, Math.round(tt)))]!
}

/* ------------------------------ painting ------------------------------ */

function fillFine(p: Paint, test: (x: number, y: number) => boolean, color: (x: number, y: number) => Hex | null): void {
  for (let fy = 0; fy < p.fh; fy++) {
    for (let fx = 0; fx < p.fw; fx++) {
      const x = (fx + 0.5) / p.res
      const y = (fy + 0.5) / p.res
      if (!test(x, y)) continue
      const c = color(x, y)
      if (c) p.setFine(fx, fy, c)
    }
  }
}

/** The round carved platform at the base, with runes that chase round it. */
function platform(p: Paint, f: number): void {
  const side = ['#2b2838', '#403c52', '#56516c']
  // lower tier, side then top
  p.ellipse(CX, 58, 23.5, 6, (x, y, u, v) => rampDither(side, 0.55 - u * 0.25 + v * 0.1 + (noise(x, y, 8) - 0.5) * 0.2, x, y))
  p.ellipse(CX, 56.8, 23.5, 5.8, (x, y, u, v) => {
    let t = 0.58 - u * 0.2 - v * 0.12 + (noise(x, y, 9) - 0.5) * 0.22
    if (v < -0.8) t += 0.15
    const m = smooth(x * 0.3, y * 0.3, 4)
    if (m > 0.62 && (u < -0.5 || u > 0.55 || v > 0.3)) return rampDither(MOSS, t, x, y)
    return rampDither(STONE, t, x, y)
  })
  // upper tier
  p.ellipse(CX, 54.2, 19.6, 4.8, (x, y, u, v) => rampDither(STONE, 0.5 - u * 0.2 + (v > 0.5 ? -0.2 : 0.1) + (noise(x, y, 6) - 0.5) * 0.2, x, y))
  p.ellipse(CX, 53.4, 19.6, 4.3, (x, y, u, v) => rampDither(STONE, 0.62 - u * 0.15 - v * 0.1 + (noise(x, y, 7) - 0.5) * 0.2, x, y))
  // portal glow washing over the floor
  fillFine(p, (x, y) => inEll(x, y, CX, 55, 14, 4.5) && y > 53.4, (x, y) => {
    const d = Math.hypot((x - CX) / 14, (y - 55) / 4.5)
    const c = p.get(x, y)
    if (!c) return null
    return mix(c, '#b44cff', Math.round((1 - d) * 0.5 * 4) / 4)
  })
  // carved ring of rune dots
  for (let k = 0; k < 8; k++) {
    const ang = (k * Math.PI) / 4 + Math.PI / 8
    const px = CX + Math.cos(ang) * 16.5
    const py = 55.8 + Math.sin(ang) * 3.4
    const lv = runeLevel(f, k) // chase round in step with the swirl
    p.set(px, py, RUNE_LIT[lv]!)
    if (lv >= 3) p.setFine(px * 2 + 1, py * 2 + 3, '#8d5be0')
  }
}

function runes(p: Paint, f: number): void {
  RUNES.forEach(([cx, cy], idx) => {
    const g = GLYPHS[idx % GLYPHS.length]!
    const lv = runeLevel(f, idx)
    const col = RUNE_LIT[lv]!
    // a soft halo when lit
    if (lv >= 2) {
      for (let gy = -1; gy < 6; gy++) for (let gx = -1; gx < 4; gx++) {
        const inside = gx >= 0 && gx < 3 && gy >= 0 && gy < 5 && g[gy]![gx] === '#'
        if (inside) continue
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => {
          const nx = gx + ox!
          const ny = gy + oy!
          return nx >= 0 && nx < 3 && ny >= 0 && ny < 5 && g[ny]![nx] === '#'
        })
        if (near) p.set(cx - 1 + gx, cy + gy, lv >= 3 ? '#5a3aa0' : '#4a3a7c')
      }
    }
    for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (g[gy]![gx] === '#') p.set(cx - 1 + gx, cy + gy, col)
  })
}

/** The big crystal set in the keystone. */
function crystal(p: Paint, f: number): void {
  const cx = CX
  const cy = 9.5
  const pulse = [0, 1, 2, 3, 4, 3, 2, 1][f]!
  // halo
  fillFine(p, (x, y) => inEll(x, y, cx, cy, 6.5, 8.5) && !inEll(x, y, cx, cy, 3.4, 5.6), (x, y) => {
    const c = p.get(x, y)
    if (!c) return null
    const d = Math.hypot((x - cx) / 6.5, (y - cy) / 8.5)
    return mix(c, '#7fe8ff', Math.round((1 - d) * (0.25 + pulse * 0.07) * 4) / 4)
  })
  const pts: Array<[number, number]> = [[cx, cy - 6], [cx + 3.4, cy - 2.2], [cx + 3.2, cy + 3], [cx, cy + 6], [cx - 3.2, cy + 3], [cx - 3.4, cy - 2.2]]
  p.poly(pts, (x, y, u, v) => {
    const lit = u < 0.5 ? 0.78 : 0.45
    const t = lit + (1 - v) * 0.12 + pulse * 0.03
    return rampDither(['#2a74c4', '#3cb0e0', '#6fe0f4', '#c4faff', '#ffffff'], Math.min(1, t), x, y)
  })
  // facets
  p.line(cx, cy - 6, cx, cy + 6, '#2f8fd0', 1)
  p.line(cx - 3.2, cy - 2, cx, cy - 0.5, '#bff6ff', 1)
  p.line(cx + 3.2, cy - 2, cx, cy - 0.5, '#4cc0e8', 1)
  p.outline(0.9, undefined)
  // twinkle: a cross flare at the peak frames
  const tw = [0, 0, 0, 1, 2, 1, 0, 0][f]!
  p.set(cx - 1, cy - 3, '#ffffff')
  if (tw >= 1) {
    p.setFine(cx * 2 - 1, cy * 2 - 8, '#ffffff')
    p.setFine(cx * 2, cy * 2 - 8, '#e6fcff')
  }
  if (tw >= 2) {
    for (let k = 1; k <= 5; k++) {
      const c = k > 3 ? '#8fe8ff' : '#ffffff'
      p.setFine(cx * 2 - 1 - k * 2, cy * 2 - 4, c)
      p.setFine(cx * 2 + k * 2, cy * 2 - 4, c)
      p.setFine(cx * 2 - 1, cy * 2 - 4 - k * 2, c)
    }
    p.setFine(cx * 2, cy * 2 + 4, '#c4faff')
    p.setFine(cx * 2 - 1, cy * 2 + 6, '#c4faff')
  }
}

const STARS: Array<{ l: number; a: number; sp: number; big: boolean }> = [
  { l: 0.0, a: 0.4, sp: 1, big: true },
  { l: 0.15, a: 2.2, sp: -1, big: false },
  { l: 0.3, a: 4.0, sp: 1, big: false },
  { l: 0.45, a: 5.3, sp: 2, big: true },
  { l: 0.6, a: 1.2, sp: -1, big: false },
  { l: 0.75, a: 3.1, sp: 1, big: true },
  { l: 0.9, a: 5.9, sp: -2, big: false },
  { l: 0.52, a: 0.2, sp: 1, big: false },
]

function stars(p: Paint, f: number): void {
  STARS.forEach((s, i) => {
    const life = (s.l + f / FRAMES) % 1
    const r = 0.92 - life * 0.8
    const a = s.a + (s.sp * f * Math.PI) / 4 - life * 1.4
    const x = CX + Math.cos(a) * r * 11
    const y = 33 + Math.sin(a) * r * 19
    if (!inOpening(x, y) || y > 52) return
    const fade = life < 0.12 || life > 0.88
    const col = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#c9f7ff' : '#ffd6f6'
    if (s.big && !fade) {
      p.set(x, y, col)
      p.setFine(x * 2 - 1, y * 2 + 1, col)
      p.setFine(x * 2 + 2, y * 2 + 1, col)
      p.setFine(x * 2 + 1, y * 2 - 1, col)
      p.setFine(x * 2 + 1, y * 2 + 2, col)
    } else {
      p.setFine(x * 2, y * 2, col)
      if (!fade) p.setFine(x * 2 + 1, y * 2, col)
    }
  })
}

const MOTES: Array<{ x: number; y: number; ph: number; col: Hex; hi: Hex }> = [
  { x: 4, y: 52, ph: 0.0, col: '#3cc8ff', hi: '#c9f7ff' },
  { x: 44, y: 50, ph: 0.12, col: '#ff6fd8', hi: '#ffd6f6' },
  { x: 8, y: 40, ph: 0.3, col: '#a85cff', hi: '#e2c8ff' },
  { x: 40, y: 36, ph: 0.45, col: '#3cc8ff', hi: '#ffffff' },
  { x: 2, y: 28, ph: 0.62, col: '#ff6fd8', hi: '#ffffff' },
  { x: 46, y: 26, ph: 0.8, col: '#a85cff', hi: '#e2c8ff' },
  { x: 16, y: 18, ph: 0.2, col: '#3cc8ff', hi: '#c9f7ff' },
  { x: 33, y: 20, ph: 0.55, col: '#ff6fd8', hi: '#ffd6f6' },
  { x: 24, y: 12, ph: 0.9, col: '#a85cff', hi: '#ffffff' },
  { x: 12, y: 48, ph: 0.72, col: '#3cc8ff', hi: '#ffffff' },
]

function motes(p: Paint, f: number): void {
  for (const m of MOTES) {
    const life = (m.ph + f / FRAMES) % 1
    const x = m.x + Math.sin((life + m.ph) * Math.PI * 2) * 1.8
    const y = m.y - life * 26
    if (y < 0.5) continue
    if (life < 0.08 || life > 0.9) continue
    const mid = life > 0.25 && life < 0.7
    if (mid) {
      p.set(x, y, m.col)
      p.setFine(x * 2 + 1, y * 2 + 1, m.hi)
    } else p.setFine(x * 2, y * 2, m.hi)
  }
}

function rubble(p: Paint): void {
  const chunk = (cx: number, cy: number, rx: number, ry: number, seed: number): void => {
    const c = new Paint(W, H)
    c.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
      let t = 0.55 - u * 0.25 - v * 0.2 + (noise(x, y, seed) - 0.5) * 0.25
      if (v < -0.55) t += 0.2
      if (smooth(x * 0.4, y * 0.4, seed) > 0.55 && v < 0.2) return rampDither(MOSS, t, x, y)
      return rampDither(STONE, t, x, y)
    })
    c.outline(0.55)
    p.blit(c, 0, 0)
  }
  chunk(5, 60.5, 5, 3.2, 21)
  chunk(10.5, 62, 2.6, 1.8, 22)
  chunk(42, 61, 4.6, 3, 23)
  chunk(37.5, 62.3, 2.2, 1.5, 24)
  // a crack-flecked slab lying on the step
  p.poly([[16, 60], [22, 59], [23, 61.5], [17, 62.5]], (x, y, u) => rampDither(STONE, 0.65 - u * 0.2, x, y))
  p.line(17, 61, 21, 60.2, '#2b2838', 1)
}

function cracks(p: Paint): void {
  const dark: Hex = '#241f33'
  p.line(6, 33, 7, 36, dark, 1)
  p.line(7, 36, 6, 40, dark, 1)
  p.line(6, 40, 8, 43, dark, 1)
  p.line(38, 29, 40, 32, dark, 1)
  p.line(40, 32, 39, 36, dark, 1)
  p.line(39, 36, 42, 40, dark, 1)
  p.line(14, 12, 15, 15, dark, 1)
  p.line(15, 15, 14, 18, dark, 1)
  p.line(31, 12, 32, 15, dark, 1)
  p.line(8, 49, 10, 51, dark, 1)
}

function frame(f: number): Paint {
  const p = new Paint(W, H)
  platform(p, f)

  // portal first (stone overlaps its rim)
  fillFine(p, inOpening, (x, y) => {
    const dark = !inOpening(x - 1, y) || !inOpening(x + 1, y) || !inOpening(x, y - 1) || y > 52.4
    const c = vortexColor(x, y, f)
    return dark ? mix(c, VOID, 0.55) : c
  })

  // stone mass
  const stone = new Paint(W, H)
  fillFine(stone, inStone, (x, y) => stoneColor(x, y, f))
  stone.outline(0.5)
  p.blit(stone, 0, 0)

  cracks(p)
  stars(p, f)
  runes(p, f)
  crystal(p, f)
  rubble(p)
  motes(p, f)
  return p
}

export const portalGate: PixelSprite = spriteFrom(Array.from({ length: FRAMES }, (_, f) => frame(f)), 110)

export const portalSprites = { portalGate }
