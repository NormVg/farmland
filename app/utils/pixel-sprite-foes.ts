/**
 * Foes of the vast lands: the roaming enemies and the bosses of the fourteen
 * new regions. Painted like the adventure sprites (lit from the top left, feet
 * on the bottom row, four walk frames facing right; the renderer mirrors them
 * for the left). A few are palette swaps of older foes where the shape fits.
 */
import { Paint, noise, rampDither, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'
import { skeletonSprite, slimeSprite, wraithSprite } from '~/utils/pixel-sprite-adventure'
import { magicCreatureSprites } from '~/utils/pixel-sprite-magic-creatures'

type Ramp = readonly Hex[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const FUR_GREY: Ramp = ['#2a3038', '#4a5662', '#7a8a98', '#b4c4d0', '#eef6fc']
const FUR_HYENA: Ramp = ['#3a2a18', '#6a4e2c', '#9a7a48', '#c8a86c', '#eedcae']
const FUR_LION: Ramp = ['#5a3410', '#946022', '#c8902e', '#eac05a', '#fff0b0']
const MANE: Ramp = ['#3a1a08', '#6a3212', '#9a4e1c', '#c87230']
const TROLL: Ramp = ['#1e3a44', '#2e5a68', '#4a8494', '#7cb4c0', '#c4eef4']
const ICE: Ramp = ['#2a5a8a', '#4a8ac0', '#7cbce8', '#bce4ff', '#ffffff']
const WYRM: Ramp = ['#14284a', '#22437a', '#3a6aac', '#6a9ad8', '#b4d8ff']
const SKIN: Ramp = ['#5a3420', '#8a5434', '#b87a50', '#dca478']
const LEATHER: Ramp = ['#26180f', '#43291a', '#6a4327', '#91603a']
const DENIM: Ramp = ['#1a2440', '#2a3a64', '#3e5690', '#6280b8']
const RED: Ramp = ['#4c0e16', '#82161f', '#bd2c2c', '#e2573f']
const NAVY: Ramp = ['#0e1426', '#1c2844', '#2e4068', '#4a6090']
const GOLD: Ramp = ['#6e4a12', '#a8771c', '#dca830', '#f8d85c', '#fff3a8']
const BONE: Ramp = ['#5c5448', '#9a8f7c', '#cfc5ac', '#efe8d2', '#ffffff']
const RAVEN: Ramp = ['#0a0a12', '#181826', '#2a2a40', '#46466a']
const STEEL: Ramp = ['#1e2430', '#363e50', '#5a6478', '#8a96ac', '#c8d2e2']
const CRAB: Ramp = ['#5a1408', '#9a2810', '#d4501e', '#f2803a', '#ffc08a']
const VIPER: Ramp = ['#14300e', '#24561a', '#3e8a28', '#6cbc3c', '#b8ec70']
const JADE: Ramp = ['#0c2a20', '#164a38', '#227454', '#3aa47a', '#8ae0b4']
const CRYSTAL: Ramp = ['#2a1a5a', '#4a2e9a', '#7a54d4', '#b08cf4', '#ecdcff']
const CRYSTAL_B: Ramp = ['#0e3a5a', '#1a6494', '#2aa0d0', '#6ad8f4', '#d4faff']

function blob(p: Paint, cx: number, cy: number, rx: number, ry: number, r: Ramp, bias = 0): void {
  p.ellipse(cx, cy, rx, ry, (x, y, u, v) => rampDither(r, 0.62 - u * 0.22 - v * 0.34 + bias, x, y))
}

/** A copy of a sprite with every palette colour passed through `fn`. */
function recolor(sprite: PixelSprite, fn: (hex: Hex) => Hex): PixelSprite {
  const palette: Record<string, string> = {}
  for (const [k, v] of Object.entries(sprite.palette)) palette[k] = v.startsWith('#') && v.length === 7 ? fn(v) : v
  return { ...sprite, palette }
}

function rgb(hex: Hex): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}
function toHex(r: number, g: number, b: number): Hex {
  const c = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}
/** Keep a colour's brightness, move its hue toward a tint. */
function tintTo(tint: Hex, amount: number) {
  const [tr, tg, tb] = rgb(tint)
  return (hex: Hex): Hex => {
    const [r, g, b] = rgb(hex)
    const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255
    return toHex(r + (tr * lum * 1.6 - r) * amount, g + (tg * lum * 1.6 - g) * amount, b + (tb * lum * 1.6 - b) * amount)
  }
}

/* ------------------------------ four-legged beasts ------------------------------ */

interface BeastSpec {
  w: number
  h: number
  fur: Ramp
  /** body centre, radii */
  body: [number, number, number, number]
  head: [number, number, number, number]
  legX: readonly number[]
  legTop: number
  extra?: (p: Paint, k: number) => void
  eye: [number, number]
  eyeColor?: Hex
}

function beastFrame(s: BeastSpec, k: number): Paint {
  const p = new Paint(s.w, s.h)
  const bob = k === 1 || k === 3 ? -0.5 : 0
  s.legX.forEach((lx, i) => {
    const swing = (i + k) % 2 === 0 ? 1 : -1
    const foot = s.h - 1
    p.line(lx, s.legTop + bob, lx + swing * 0.8, foot, s.fur[1]!, 1.6)
    p.set(lx + swing * 0.8, foot, s.fur[0]!)
  })
  blob(p, s.body[0], s.body[1] + bob, s.body[2], s.body[3], s.fur)
  blob(p, s.head[0], s.head[1] + bob, s.head[2], s.head[3], s.fur, 0.06)
  s.extra?.(p, k)
  p.outline(0.45)
  p.setFine(s.eye[0] * 2, Math.round((s.eye[1] + bob) * 2), s.eyeColor ?? '#ffd84a')
  p.setFine(s.eye[0] * 2 + 1, Math.round((s.eye[1] + bob) * 2), '#1a0a04')
  return p
}

const iceWolfSpec: BeastSpec = {
  w: 24, h: 16, fur: FUR_GREY, body: [11, 9, 7, 3.4], head: [19, 7, 3.4, 2.8], legX: [6, 9, 14, 17], legTop: 10, eye: [20, 6.4], eyeColor: '#7ce8ff',
  extra: (p, k) => {
    // ears, a bushy tail and frosted ruff
    p.poly([[18, 4.2], [19, 2], [20, 4.4]], FUR_GREY[2]!)
    p.poly([[20, 4.4], [21.4, 2.4], [21.8, 5]], FUR_GREY[1]!)
    p.poly([[22, 7.4], [23.6, 8], [22, 8.8]], FUR_GREY[3]!)
    const t = k % 2 === 0 ? 0 : 1
    p.poly([[4.5, 7.5], [0.6, 5 + t], [1.2, 8 + t], [4.4, 10]], (x, y) => rampDither(FUR_GREY, 0.7, x, y))
    for (let i = 0; i < 5; i++) p.set(14 + i, 6 + (i % 2), FUR_GREY[4]!)
  },
}

const hyenaSpec: BeastSpec = {
  w: 24, h: 16, fur: FUR_HYENA, body: [11, 9, 6.6, 3.2], head: [18.8, 8, 3.2, 2.6], legX: [6, 9, 14, 17], legTop: 10, eye: [19.6, 7.2],
  extra: (p) => {
    // spots, a bristly dark mane down the back, round ears
    for (const [x, y] of [[8, 9], [11, 10], [13, 8], [6, 8], [10, 8], [15, 10]] as const) p.set(x, y, FUR_HYENA[0]!)
    for (let x = 7; x < 17; x++) p.set(x, 5.8 + (x > 13 ? (x - 13) * 0.4 : 0), '#2a1c0c')
    p.ellipse(18, 5, 1.2, 1.2, FUR_HYENA[1]!)
    p.ellipse(20, 5.2, 1.1, 1.1, FUR_HYENA[1]!)
    p.rect(21, 8.6, 2, 1, '#2a1c0c')
    p.line(4.6, 8, 2.4, 11, FUR_HYENA[1]!)
  },
}

/** The Dune Lion: a great maned cat of the savanna. */
const duneLionSpec: BeastSpec = {
  w: 32, h: 22, fur: FUR_LION, body: [14, 12.5, 9, 4.6], head: [25, 10, 4.4, 4], legX: [8, 11.5, 18, 21.5], legTop: 14, eye: [26.6, 9],
  extra: (p, k) => {
    // a heavy mane round the head
    p.ellipse(23.4, 10.4, 6.4, 6.6, (x, y, u, v) => (u > 0.45 && Math.abs(v) < 0.4 ? null : rampDither(MANE, 0.68 - v * 0.3 - u * 0.15 + noise(x, y, 3) * 0.1, x, y)))
    blob(p, 25.6, 10.4, 3.6, 3.4, FUR_LION, 0.1)
    p.rect(28, 11.4, 2, 1, '#3a1a08')
    // tail with a dark tuft
    const t = k % 2
    p.line(5.2, 11, 1.6, 7 + t, FUR_LION[2]!, 1.2)
    p.ellipse(1.6, 6.6 + t, 1.4, 1.4, MANE[1]!)
  },
}

/* ------------------------------ humanoids ------------------------------ */

interface FolkSpec {
  w: number
  skin: Ramp
  coat: Ramp
  legs: Ramp
  boots: Ramp
  belt?: Hex
  head: (p: Paint, hx: number, hy: number) => void
  weapon: (p: Paint, x: number, y: number, k: number) => void
  coatTail?: boolean
  broad?: number
}

function folkFrame(s: FolkSpec, k: number): Paint {
  const p = new Paint(s.w, 32)
  const cx = s.w / 2
  const bob = k === 1 || k === 3 ? 1 : 0
  const broad = s.broad ?? 0
  // legs and boots
  for (const [lx, lift] of [[cx - 2.6, k === 1 ? 1.5 : 0], [cx + 0.6, k === 3 ? 1.5 : 0]] as const) {
    p.rect(lx, 21 + bob, 2.2, 8 - lift, (x, y) => rampDither(s.legs, 0.6 - (x - lx) * 0.2, x, y))
    p.rect(lx - 0.4, 29 - lift, 3, 2.4, (x, y) => rampDither(s.boots, 0.55, x, y))
  }
  // body
  p.rect(cx - 4 - broad, 12 + bob, 8 + broad * 2, 10, (x, y, u, v) => rampDither(s.coat, 0.72 - u * 0.45 - v * 0.2, x, y))
  if (s.coatTail) p.poly([[cx - 4 - broad, 21 + bob], [cx + 4 + broad, 21 + bob], [cx + 4.6 + broad, 25 + bob], [cx - 4.6 - broad, 25 + bob]], (x, y, u) => rampDither(s.coat, 0.6 - u * 0.4, x, y))
  if (s.belt) p.rect(cx - 4 - broad, 20 + bob, 8 + broad * 2, 1.2, s.belt)
  // arms
  p.rect(cx - 5.6 - broad, 13 + bob, 1.8, 7, s.coat[1]!)
  p.rect(cx + 3.8 + broad, 13 + bob, 1.8, 7, s.coat[2]!)
  p.rect(cx - 5.6 - broad, 20 + bob, 1.8, 1.6, s.skin[2]!)
  // head
  blob(p, cx, 8.4 + bob, 3.6, 3.8, s.skin, 0.08)
  s.head(p, cx, 8.4 + bob)
  p.outline(0.45)
  s.weapon(p, cx + 4.6 + broad, 20 + bob, k)
  return p
}

function eyes(p: Paint, hx: number, hy: number, color: Hex = '#1a0e08'): void {
  p.setFine(Math.round((hx + 0.6) * 2), Math.round(hy * 2), color)
  p.setFine(Math.round((hx + 2.2) * 2), Math.round(hy * 2), color)
}

const banditSpec: FolkSpec = {
  w: 16, skin: SKIN, coat: LEATHER, legs: DENIM, boots: LEATHER, belt: '#c8a046',
  head: (p, hx, hy) => {
    // a wide-brimmed hat and a red bandana over the face
    p.rect(hx - 5, hy - 3.2, 10, 1.4, LEATHER[1]!)
    p.rect(hx - 3, hy - 6, 6, 3, LEATHER[2]!)
    p.rect(hx - 3.4, hy + 0.6, 6.8, 2.6, RED[2]!)
    eyes(p, hx, hy - 0.6)
  },
  weapon: (p, x, y, k) => {
    // a knife held point-up, flashing
    p.rect(x, y - 2, 1, 2.4, LEATHER[1]!)
    p.rect(x, y - 6, 1, 4, STEEL[3]!)
    if (k === 0) p.set(x, y - 6, '#ffffff')
  },
}

const pirateSpec: FolkSpec = {
  w: 16, skin: SKIN, coat: ['#5a1a10', '#8a2e1a', '#e8e0cc', '#f6f2e6'], legs: NAVY, boots: LEATHER, belt: LEATHER[1]!,
  head: (p, hx, hy) => {
    // a striped bandana knotted at the back, gold earring
    p.rect(hx - 3.8, hy - 4, 7.6, 2.6, (x) => (Math.floor(x) % 2 === 0 ? RED[2]! : '#f2ecdc'))
    p.set(hx - 4.6, hy - 2.6, RED[1]!)
    p.set(hx + 3.2, hy + 1, GOLD[3]!)
    eyes(p, hx, hy)
    p.rect(hx - 1.6, hy + 2, 3.2, 0.8, '#3a2214')
  },
  weapon: (p, x, y) => {
    // a curved cutlass
    p.rect(x - 0.4, y - 1, 2, 1, GOLD[2]!)
    p.poly([[x, y - 1], [x + 1, y - 9], [x + 2.4, y - 8], [x + 1.2, y - 1]], STEEL[3]!)
  },
  coatTail: false,
}

const banditKingSpec: FolkSpec = {
  w: 22, skin: SKIN, coat: ['#1a1410', '#2e241a', '#4a3a28', '#6a5438'], legs: LEATHER, boots: ['#120c08', '#24180e', '#3a2818', '#52381e'], belt: GOLD[2]!, broad: 2, coatTail: true,
  head: (p, hx, hy) => {
    // a tall black hat with a silver band, a scar and a thick moustache
    p.rect(hx - 6, hy - 3, 12, 1.6, '#16120e')
    p.rect(hx - 3.6, hy - 8, 7.2, 5, '#221a14')
    p.rect(hx - 3.6, hy - 4.4, 7.2, 1, STEEL[3]!)
    p.rect(hx - 2.4, hy + 1.6, 4.8, 1.2, '#2a1a10')
    p.line(hx + 1.6, hy - 1.6, hx + 2.6, hy + 0.6, '#8a3a2a')
    eyes(p, hx, hy - 0.4, '#ff3a2a')
  },
  weapon: (p, x, y, k) => {
    // a fan of throwing knives
    for (let i = 0; i < 3; i++) {
      p.line(x + i * 1.2, y - 1, x + i * 1.6 + 0.6, y - 6 - (i === 1 ? 1 : 0), STEEL[3 + (k === i ? 1 : 0)]!)
    }
  },
}

const captainBonesSpec: FolkSpec = {
  w: 22, skin: BONE, coat: ['#3a0a10', '#6a1018', '#9a1c22', '#c83a32'], legs: ['#0e0e14', '#1c1c28', '#2c2c40', '#40405a'], boots: ['#0a0806', '#1a1410', '#2a2018', '#3a2c20'], belt: GOLD[2]!, broad: 2, coatTail: true,
  head: (p, hx, hy) => {
    // a skull under a great plumed tricorn
    p.rect(hx - 2.6, hy + 1, 5.2, 2, BONE[2]!)
    for (const tx of [-1.6, 0, 1.6]) p.rect(hx + tx, hy + 2.6, 0.7, 0.8, BONE[0]!)
    p.poly([[hx - 7, hy - 2], [hx, hy - 7], [hx + 7, hy - 2], [hx, hy - 3.4]], '#161014')
    p.rect(hx - 5, hy - 3.6, 10, 1, GOLD[2]!)
    p.line(hx + 1, hy - 6, hx + 5, hy - 10, '#e8e0f0', 1.4)
    for (const ex of [-1.6, 1.0]) p.rect(hx + ex, hy - 0.8, 1.4, 1.6, '#0a0606')
    p.setFine(Math.round((hx - 1.2) * 2), Math.round(hy * 2), '#5aff9a')
    p.setFine(Math.round((hx + 1.4) * 2), Math.round(hy * 2), '#5aff9a')
  },
  weapon: (p, x, y) => {
    // a flintlock pistol held out
    p.rect(x, y - 2, 4, 1.4, STEEL[2]!)
    p.rect(x, y - 1, 1.4, 2.4, LEATHER[2]!)
    p.set(x + 4, y - 2, STEEL[4]!)
  },
}

const ravenKnightSpec: FolkSpec = {
  w: 22, skin: STEEL, coat: ['#0c0c14', '#1a1a28', '#2c2c44', '#4a4a6a'], legs: STEEL, boots: STEEL, belt: '#6a1a2a', broad: 2, coatTail: true,
  head: (p, hx, hy) => {
    // a beaked raven helm with a black feather crest
    p.ellipse(hx, hy, 4, 4.2, (x, y, u, v) => rampDither(STEEL, 0.7 - u * 0.3 - v * 0.3, x, y))
    p.poly([[hx + 2, hy - 0.4], [hx + 7, hy + 1.6], [hx + 2, hy + 2.6]], STEEL[1]!)
    for (let i = 0; i < 5; i++) p.line(hx - 2 + i, hy - 4, hx - 4 + i * 1.6, hy - 9 + Math.abs(i - 2), RAVEN[1 + (i % 3)]!, 1.2)
    p.rect(hx - 1, hy - 0.6, 3.6, 0.9, '#0a0a10')
    p.setFine(Math.round((hx + 1.4) * 2), Math.round((hy - 0.4) * 2), '#ff2a4a')
  },
  weapon: (p, x, y, k) => {
    // a long black-feathered glaive
    p.rect(x + 0.4, y - 12, 1, 16, '#2a1a1a')
    p.poly([[x - 0.6, y - 12], [x + 1, y - 17 - (k % 2)], [x + 2.6, y - 12]], STEEL[3]!)
  },
}

/* ------------------------------ small things ------------------------------ */

function crabFrame(k: number): Paint {
  const p = new Paint(18, 12)
  const step = k % 2
  for (let i = 0; i < 3; i++) {
    const o = (i + step) % 2 ? 0.6 : 0
    p.line(5 + i * 2, 8, 2.4 + i * 1.4, 11 - o, CRAB[1]!, 1)
    p.line(13 - i * 2, 8, 15.6 - i * 1.4, 11 - o, CRAB[1]!, 1)
  }
  blob(p, 9, 7.4, 5.6, 3.2, CRAB)
  const open = k === 1 || k === 3 ? 0.8 : 0
  for (const s of [-1, 1]) {
    p.line(9 + s * 4, 6, 9 + s * 6.4, 3.6, CRAB[2]!, 1.2)
    blob(p, 9 + s * 7, 2.6, 1.8, 1.5 + open * 0.3, CRAB, 0.08)
    p.set(9 + s * 7.6, 1.4 - open, CRAB[3]!)
  }
  p.outline(0.45)
  for (const ex of [7.6, 10.4]) { p.set(ex, 4.4, '#ffffff'); p.set(ex, 5, '#120604') }
  return p
}

function ravenFrame(k: number): Paint {
  const p = new Paint(18, 12)
  const up = k === 0 || k === 2 ? -1 : 1
  blob(p, 9, 7, 3.4, 2.4, RAVEN, 0.1)
  blob(p, 12.4, 5.6, 1.8, 1.6, RAVEN, 0.12)
  p.poly([[13.8, 5.4], [16.4, 6], [13.8, 6.6]], '#3a3a2a')
  for (const s of [-1, 1]) {
    p.poly([[9, 6], [9 + s * 3, 6 + up * 4], [9 + s * 7.6, 5 + up * 3.2], [9 + s * 4, 7]], (x, y) => rampDither(RAVEN, 0.5, x, y))
  }
  p.poly([[5.8, 7], [2, 6.4], [2.4, 8.6]], RAVEN[1]!)
  p.outline(0.45, '#000000')
  p.setFine(25, 10, '#ff3a3a')
  return p
}

function viperFrame(k: number): Paint {
  const p = new Paint(22, 12)
  const phase = k * (Math.PI / 2)
  for (let i = 0; i < 16; i++) {
    const x = 2 + i
    const y = 8 + Math.sin(i * 0.7 + phase) * 1.6
    const r = 1.6 - i * 0.03
    p.ellipse(x, y, r, r, (xx, yy, u, v) => rampDither(VIPER, 0.65 - v * 0.4 + ((i + Math.floor(xx)) % 4 === 0 ? -0.25 : 0), xx, yy))
  }
  // head raised and hooded
  blob(p, 19, 5 + Math.sin(phase) * 0.5, 2.4, 2, VIPER, 0.1)
  p.outline(0.45)
  p.set(20, 4.4 + Math.sin(phase) * 0.5, '#ffd84a')
  if (k === 1) { p.set(22, 6, '#ff3a4a'); p.set(21.4, 5.6, '#ff3a4a') }
  return p
}

function shardlingFrame(k: number): Paint {
  const p = new Paint(16, 22)
  const bob = k === 1 || k === 3 ? -1 : 0
  // stubby crystal legs
  for (const [lx, lift] of [[5, k === 1 ? 1 : 0], [9.4, k === 3 ? 1 : 0]] as const) p.rect(lx, 17 + bob, 2, 4.6 - lift, CRYSTAL[1]!)
  // a body of jagged prisms
  p.poly([[3, 18 + bob], [4.4, 8 + bob], [8, 3 + bob], [12, 7 + bob], [13.4, 18 + bob]], (x, y, u, v) => rampDither(CRYSTAL, clamp01(0.8 - u * 0.5 - v * 0.2 + ((Math.floor(x) + Math.floor(y)) % 5 === 0 ? 0.2 : 0)), x, y))
  p.poly([[8, 3 + bob], [9.4, -0.4 + bob], [10.6, 5 + bob]], CRYSTAL_B[3]!)
  p.poly([[4.4, 9 + bob], [2, 5 + bob], [5.4, 7 + bob]], CRYSTAL_B[2]!)
  p.outline(0.45, '#1a0e3a')
  p.rect(6, 10 + bob, 1.4, 1.4, '#fff6ff')
  p.rect(9.4, 10 + bob, 1.4, 1.4, '#fff6ff')
  return p
}

/* ------------------------------ big bosses ------------------------------ */

function frostTrollFrame(k: number): Paint {
  const p = new Paint(28, 32)
  const bob = k === 1 || k === 3 ? 1 : 0
  // short thick legs
  for (const [lx, lift] of [[8, k === 1 ? 1.5 : 0], [16, k === 3 ? 1.5 : 0]] as const) {
    p.rect(lx, 23 + bob, 4, 8 - lift, (x, y) => rampDither(TROLL, 0.55 - (x - lx) * 0.1, x, y))
    p.ellipse(lx + 2, 30.4 - lift, 3, 1.4, TROLL[1]!)
  }
  // huge hunched body, frosted back
  blob(p, 14, 17 + bob, 10, 8, TROLL)
  for (let i = 0; i < 9; i++) p.poly([[6 + i * 2, 11 + bob], [7 + i * 2, 7 + bob - (i % 3)], [8 + i * 2, 11 + bob]], ICE[3 - (i % 2)]!)
  // fur loincloth
  p.rect(8, 22 + bob, 12, 3, (x, y) => rampDither(['#3a2a1a', '#5a4430', '#7a6448'], 0.6, x, y))
  // long arms, a club of ice in the right
  p.ellipse(4, 21 + bob, 2.6, 6, (x, y, u, v) => rampDither(TROLL, 0.6 - u * 0.3, x, y))
  p.ellipse(24, 20 + bob, 2.6, 6, (x, y, u, v) => rampDither(TROLL, 0.5 - u * 0.3, x, y))
  p.poly([[23, 25 + bob], [27.6, 8 + bob - (k % 2)], [26, 7 + bob], [21.4, 24 + bob]], (x, y, u, v) => rampDither(ICE, 0.8 - v * 0.4, x, y))
  // head low between the shoulders, tusks
  blob(p, 15, 11 + bob, 4.4, 3.8, TROLL, 0.12)
  p.outline(0.5, '#0a1a20')
  p.rect(12.6, 10 + bob, 1.6, 1.2, '#7cf4ff')
  p.rect(16.2, 10 + bob, 1.6, 1.2, '#7cf4ff')
  p.poly([[12.6, 13 + bob], [12.2, 15.6 + bob], [13.4, 13.4 + bob]], '#f4f0e0')
  p.poly([[17.4, 13 + bob], [17.8, 15.6 + bob], [16.6, 13.4 + bob]], '#f4f0e0')
  return p
}

function iceWyrmFrame(k: number): Paint {
  const p = new Paint(40, 28)
  const phase = k * (Math.PI / 2)
  // a coiling serpent body, back to front
  for (let i = 0; i < 26; i++) {
    const x = 3 + i * 1.1
    const y = 20 + Math.sin(i * 0.42 + phase) * 2.6 - i * 0.18
    const r = 2.2 + Math.sin((i / 26) * Math.PI) * 2.2
    p.ellipse(x, y, r, r * 0.9, (xx, yy, u, v) => rampDither(WYRM, clamp01(0.7 - v * 0.45 - u * 0.1), xx, yy))
    if (i % 3 === 0) p.poly([[x - 0.8, y - r], [x, y - r - 2.4], [x + 0.8, y - r]], ICE[3]!)
  }
  // folded crystalline wings
  const flap = k % 2 === 0 ? 0 : -2
  p.poly([[16, 12], [10, 2 + flap], [20, 6 + flap], [24, 1 + flap], [26, 11]], (x, y, u, v) => rampDither(ICE, clamp01(0.8 - v * 0.3 - u * 0.2), x, y))
  for (const wx of [13, 18, 23]) p.line(wx, 4 + flap, 20, 11, WYRM[1]!)
  // horned head
  blob(p, 33, 12 + Math.sin(phase) * 0.6, 4.4, 3.2, WYRM, 0.08)
  p.poly([[36, 13], [40, 14], [36, 15.4]], WYRM[2]!)
  p.line(31, 9.6, 28, 5, ICE[4]!, 1.2)
  p.line(33, 9.4, 31.6, 4.4, ICE[4]!, 1.2)
  p.outline(0.5, '#08142a')
  p.rect(34, 11 + Math.sin(phase) * 0.6, 1.6, 1.2, '#bff8ff')
  if (k === 2) for (let i = 0; i < 4; i++) p.set(38 + (i % 2), 13 + i * 0.6, '#e8fbff')
  return p
}

function jadeGuardianFrame(k: number): Paint {
  const p = new Paint(28, 32)
  const bob = k === 1 || k === 3 ? 1 : 0
  for (const [lx, lift] of [[8, k === 1 ? 1.5 : 0], [16, k === 3 ? 1.5 : 0]] as const) {
    p.rect(lx, 22 + bob, 4.4, 9 - lift, (x, y) => rampDither(JADE, 0.6 - (x - lx) * 0.1, x, y))
    p.rect(lx - 0.6, 29.6 - lift, 5.6, 1.8, JADE[1]!)
  }
  // blocky carved torso with gold inlay
  p.rect(5, 11 + bob, 18, 12, (x, y, u, v) => rampDither(JADE, 0.78 - u * 0.4 - v * 0.2, x, y))
  for (let x = 6; x < 22; x += 3) p.rect(x, 14 + bob, 1.4, 1.4, GOLD[3]!)
  p.rect(5, 18 + bob, 18, 1.2, GOLD[2]!)
  // a sun disc on the chest
  p.ellipse(14, 15.6 + bob, 2.6, 2.6, (x, y, u, v) => rampDither(GOLD, 0.8 - v * 0.4, x, y))
  // arms like pillars
  p.rect(1, 12 + bob, 4, 10, (x, y) => rampDither(JADE, 0.66, x, y))
  p.rect(23, 12 + bob, 4, 10, (x, y) => rampDither(JADE, 0.5, x, y))
  p.rect(0.6, 21 + bob, 4.8, 3, JADE[1]!)
  p.rect(22.6, 21 + bob, 4.8, 3, JADE[1]!)
  // the serpent-mask head with a feathered crest
  p.rect(9, 3 + bob, 10, 8, (x, y, u, v) => rampDither(JADE, 0.86 - v * 0.4, x, y))
  for (let i = 0; i < 5; i++) p.poly([[9 + i * 2.2, 3 + bob], [10 + i * 2.2, -0.6 + bob - (i % 2)], [11 + i * 2.2, 3 + bob]], i % 2 === 0 ? RED[2]! : GOLD[3]!)
  p.outline(0.5, '#04140e')
  const glow = k % 2 === 0 ? '#9affd0' : '#e8fff0'
  p.rect(11, 6 + bob, 2, 1.4, glow)
  p.rect(15, 6 + bob, 2, 1.4, glow)
  p.rect(11.4, 8.6 + bob, 5.2, 0.8, '#04140e')
  return p
}

function crystalColossusFrame(k: number): Paint {
  const p = new Paint(32, 32)
  const bob = k === 1 || k === 3 ? 1 : 0
  for (const [lx, lift] of [[9, k === 1 ? 1.5 : 0], [18, k === 3 ? 1.5 : 0]] as const) {
    p.poly([[lx, 22 + bob], [lx + 5, 22 + bob], [lx + 4, 31 - lift], [lx + 1, 31 - lift]], (x, y) => rampDither(CRYSTAL, 0.6, x, y))
  }
  // a torso of interlocking prisms with a glowing core
  p.poly([[5, 22 + bob], [7, 10 + bob], [16, 5 + bob], [25, 10 + bob], [27, 22 + bob]], (x, y, u, v) => rampDither(CRYSTAL, clamp01(0.84 - u * 0.5 - v * 0.2 + ((Math.floor(x * 0.5) + Math.floor(y * 0.5)) % 3 === 0 ? 0.15 : 0)), x, y))
  const pulse = k % 2 === 0 ? 3 : 2.4
  p.ellipse(16, 15 + bob, pulse, pulse, (x, y, u, v) => rampDither(CRYSTAL_B, 1 - (u * u + v * v) * 0.6, x, y))
  // spiked shoulders and great crystal fists
  p.poly([[5, 12 + bob], [0.6, 4 + bob], [7.6, 10 + bob]], CRYSTAL_B[3]!)
  p.poly([[27, 12 + bob], [31.4, 4 + bob], [24.4, 10 + bob]], CRYSTAL_B[3]!)
  p.poly([[1, 14 + bob], [5, 13 + bob], [6, 24 + bob], [0.4, 24 + bob]], (x, y) => rampDither(CRYSTAL, 0.5, x, y))
  p.poly([[27, 13 + bob], [31, 14 + bob], [31.6, 24 + bob], [26, 24 + bob]], (x, y) => rampDither(CRYSTAL, 0.4, x, y))
  // a small faceted head
  p.poly([[13, 6 + bob], [16, 0.6 + bob], [19, 6 + bob], [16, 8.6 + bob]], (x, y, u, v) => rampDither(CRYSTAL, 0.9 - v * 0.4, x, y))
  p.outline(0.5, '#140a30')
  p.rect(14.6, 4.6 + bob, 1, 1, '#ffffff')
  p.rect(16.6, 4.6 + bob, 1, 1, '#ffffff')
  return p
}

/* ------------------------------ palette swaps ------------------------------ */

const croc = magicCreatureSprites.crocodile as PixelSprite

export const foeSprites: Record<string, PixelSprite> = {
  iceWolf: spriteFrom([0, 1, 2, 3].map((k) => beastFrame(iceWolfSpec, k)), 140),
  hyena: spriteFrom([0, 1, 2, 3].map((k) => beastFrame(hyenaSpec, k)), 140),
  bandit: spriteFrom([0, 1, 2, 3].map((k) => folkFrame(banditSpec, k)), 150),
  pirate: spriteFrom([0, 1, 2, 3].map((k) => folkFrame(pirateSpec, k)), 150),
  crab: spriteFrom([0, 1, 2, 3].map(crabFrame), 140),
  raven: spriteFrom([0, 1, 2, 3].map(ravenFrame), 120),
  viper: spriteFrom([0, 1, 2, 3].map(viperFrame), 150),
  shardling: spriteFrom([0, 1, 2, 3].map(shardlingFrame), 160),
  drownedKnight: recolor(skeletonSprite, tintTo('#3ac0a0', 0.55)),
  bogSlime: recolor(slimeSprite, tintTo('#7a8a3a', 0.7)),
  frostTroll: spriteFrom([0, 1, 2, 3].map(frostTrollFrame), 170),
  iceWyrm: spriteFrom([0, 1, 2, 3].map(iceWyrmFrame), 160),
  duneLion: spriteFrom([0, 1, 2, 3].map((k) => beastFrame(duneLionSpec, k)), 130),
  banditKing: spriteFrom([0, 1, 2, 3].map((k) => folkFrame(banditKingSpec, k)), 150),
  snapjaw: recolor(croc, tintTo('#5a6a2a', 0.45)),
  captainBones: spriteFrom([0, 1, 2, 3].map((k) => folkFrame(captainBonesSpec, k)), 150),
  ravenKnight: spriteFrom([0, 1, 2, 3].map((k) => folkFrame(ravenKnightSpec, k)), 150),
  drownedKing: recolor(skeletonSprite, tintTo('#2aa8c0', 0.7)),
  phantomCaptain: recolor(wraithSprite, tintTo('#5aff9a', 0.6)),
  jadeGuardian: spriteFrom([0, 1, 2, 3].map(jadeGuardianFrame), 170),
  crystalColossus: spriteFrom([0, 1, 2, 3].map(crystalColossusFrame), 170)
}
