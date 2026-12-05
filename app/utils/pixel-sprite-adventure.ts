/**
 * Adventure sprites: enemies, chests, relics, rune barriers, pickups and the
 * inventory icons. Painted in code with the shared pixel painter; lit from the
 * top left, feet or base on the bottom row, selective outlines.
 */
import { Paint, noise, rampDither, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly Hex[]

const SLIME_G: Ramp = ['#1d5a2a', '#2f8f3c', '#52c04a', '#8ae070', '#d4ffb8']
const SLIME_F: Ramp = ['#5a1408', '#a82a0e', '#e2561a', '#ff8a22', '#ffd45a']
const BONE: Ramp = ['#5c5448', '#9a8f7c', '#cfc5ac', '#efe8d2', '#ffffff']
const RUSTY: Ramp = ['#3e2214', '#6e3a1c', '#a2602c', '#c98a4a']
const WOODS: Ramp = ['#2e1c10', '#52331b', '#7a5128', '#a37a43']
const GOLDS: Ramp = ['#6e4a12', '#a8771c', '#dca830', '#f8d85c', '#fff3a8']
const BATP: Ramp = ['#120a1c', '#2a1840', '#46286a', '#6c4294']
const SPECTRE: Ramp = ['#10243a', '#1e4668', '#3a7a9c', '#7cc0d8', '#d4f4ff']
const SAND: Ramp = ['#7a5418', '#b8842c', '#dcab48', '#f2cf7a', '#fff0b4']
const TEALS: Ramp = ['#0c3038', '#17606a', '#27a3a0', '#5ee0c8', '#c4fff0']
const STONE: Ramp = ['#1c1a24', '#2e2c3a', '#47455a', '#6a6880']
const RED: Ramp = ['#5c0e18', '#a01c26', '#d83c3a', '#ff7a66', '#ffc2b0']

/** Shaded blob lit from the top left. */
function blob(p: Paint, cx: number, cy: number, rx: number, ry: number, r: Ramp, bias = 0): void {
  p.ellipse(cx, cy, rx, ry, (x, y, u, v) => rampDither(r, 0.62 - u * 0.22 - v * 0.34 + bias, x, y))
}

/* ------------------------------ slimes ------------------------------ */

function slimeFrame(r: Ramp, k: number, ember: boolean): Paint {
  const p = new Paint(16, 16)
  // squash/stretch hop: rest, squash, stretch (lifted), land squash
  const shapes = [
    { rx: 6, ry: 4.6, lift: 0 },
    { rx: 7, ry: 3.6, lift: 0 },
    { rx: 5, ry: 6, lift: 1 },
    { rx: 6.6, ry: 4, lift: 0 },
  ][k]!
  const cy = 16 - shapes.ry - shapes.lift
  blob(p, 8, cy, shapes.rx, shapes.ry, r)
  // inner jelly light
  p.ellipse(8 + 1, cy + shapes.ry * 0.3, shapes.rx * 0.6, shapes.ry * 0.4, (x, y) => rampDither([r[1]!, r[2]!], 0.5, x, y))
  p.outline(0.5)
  // highlight
  p.ellipse(5.6, cy - shapes.ry * 0.45, 1.4, 0.9, r[4]!)
  p.set(4.6, cy - shapes.ry * 0.05, r[4]!)
  // eyes: two dot eyes, fine pixels
  const ey = Math.round((cy - 0.1) * 2)
  const dark: Hex = ember ? '#2a0a06' : '#10301a'
  for (const ex of [10, 19]) {
    for (let dy = -1; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) p.setFine(ex + dx, ey + dy, dark)
    p.setFine(ex, ey - 1, '#ffffff')
  }
  if (ember) {
    const fl: Hex[] = ['#ffe27a', '#ff9a2e', '#ffd45a']
    for (let i = 0; i < 4; i++) {
      const fx = 3 + ((i * 3 + k * 2) % 10)
      const fy = Math.round(cy - shapes.ry - 1 - ((i + k) % 3))
      p.set(fx, fy, fl[(i + k) % 3]!)
    }
    p.set(10, cy + 1.5, '#ffd45a')
    p.set(6, cy + 2, '#ff9a2e')
  } else {
    p.set(11, cy + 1.5, r[3]!)
  }
  return p
}

export const slimeSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map((k) => slimeFrame(SLIME_G, k, false)), 150)
export const fireSlimeSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map((k) => slimeFrame(SLIME_F, k, true)), 150)

/* ------------------------------ skeleton ------------------------------ */

function skeletonFrame(k: number): Paint {
  const p = new Paint(16, 32)
  const bob = k === 1 || k === 3 ? 1 : 0
  const outlineBone: Hex = '#3a342a'
  // legs
  const legs = (x: number, lift: number): void => {
    const y1 = 31 - lift
    p.rect(x, 23 + bob, 2, y1 - 23 - bob, (px, py) => rampDither(BONE, 0.7 - (px - x) * 0.3, px, py))
    p.rect(x - 1, y1 - 1, 4, 2, (px, py) => rampDither(BONE, 0.55, px, py))
    p.rect(x, 26 + bob, 2, 1, BONE[1]!)
  }
  legs(5, k === 1 ? 2 : 0)
  legs(9, k === 3 ? 2 : 0)
  // pelvis
  p.ellipse(8, 22.5 + bob, 3.6, 1.8, (x, y) => rampDither(BONE, 0.55, x, y))
  // spine and ribcage
  p.rect(7.4, 12 + bob, 1.6, 10, BONE[1]!)
  blob(p, 8, 16.5 + bob, 4.4, 4, BONE, 0.05)
  for (const ry of [14.5, 16.5, 18.5]) p.rect(5, ry + bob, 6, 1, BONE[0]!)
  p.rect(7.4, 13 + bob, 1.6, 7, BONE[3]!)
  // skull
  const hy = 7 + bob
  blob(p, 8, hy, 4.4, 4.3, BONE, 0.1)
  p.rect(5.5, hy + 3, 5, 2.5, (x, y) => rampDither(BONE, 0.55, x, y))
  for (const tx of [6, 7.5, 9]) p.rect(tx, hy + 4.4, 0.8, 1, BONE[0]!)
  p.outline(0.45, outlineBone)
  // eye sockets (glowing)
  for (const ex of [5.6, 9.4]) {
    p.rect(ex, hy - 0.8, 1.6, 2, '#1a1010')
    p.setFine(ex * 2 + 1, Math.round((hy - 0.2) * 2), '#ff5a2a')
    p.setFine(ex * 2 + 2, Math.round((hy - 0.2) * 2), '#ffb04a')
    p.setFine(ex * 2 + 1, Math.round((hy - 0.2) * 2) + 1, '#ff5a2a')
  }
  p.set(8, hy + 1.8, '#2a2020')
  // shield arm (viewer's left), round shield
  p.line(5, 14 + bob, 3, 19 + bob, BONE[2]!, 1.2)
  p.ellipse(3, 19.5 + bob, 3.3, 3.8, (x, y, u, v) => rampDither(WOODS, 0.55 - u * 0.2 - v * 0.3, x, y))
  p.ellipse(3, 19.5 + bob, 1.3, 1.5, (x, y) => rampDither(['#8a8e98', '#c9ced8'], 0.6, x, y))
  p.set(1, 18 + bob, '#6a6e78')
  p.rect(0, 16 + bob, 6, 0, null)
  // sword arm (right), rusty blade held upright-ish
  p.line(11, 14 + bob, 13, 19 + bob, BONE[2]!, 1.2)
  p.rect(12.6, 5 + bob, 2.4, 14, (x, y) => rampDither(RUSTY, 0.8 - (x - 12.6) * 0.3 - (y % 5) * 0.05, x, y))
  p.poly([[12.6, 5 + bob], [13.8, 3 + bob], [15, 5 + bob]], RUSTY[3]!)
    p.rect(11.4, 19 + bob, 4.6, 1.2, GOLDS[2]!)
  p.rect(13, 20.2 + bob, 1.6, 1.8, WOODS[1]!)
  p.rect(12.6, 6 + bob, 0.6, 11, RUSTY[3]!)
  return p
}
export const skeletonSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(skeletonFrame), 150)

/* ------------------------------ bat ------------------------------ */

function batFrame(k: number): Paint {
  const p = new Paint(16, 16)
  const tip = [-3, 0, 3][k]!
  const mid = [-1.5, 0, 1.5][k]!
  const wing = (s: number): void => {
    const o = (x: number): number => 8 + s * x
    p.poly([[o(2), 7.5], [o(5), 6 + mid], [o(7.8), 5.4 + tip], [o(7.2), 8 + tip * 0.5], [o(5.6), 8.6 + mid * 0.5], [o(4.2), 10.2], [o(3), 9.2], [o(2), 10]], (x, y) => rampDither(BATP, 0.75 - Math.abs(x - 8) * 0.07 - (y - 5) * 0.05, x, y))
    p.line(o(2), 7.5, o(7.6), 5.6 + tip, BATP[1]!, 1)
  }
  wing(-1)
  wing(1)
  p.ellipse(8, 8.5, 2.6, 3.2, (x, y, u, v) => rampDither(BATP, 0.75 - u * 0.2 - v * 0.3, x, y))
  p.poly([[5.8, 6.2], [6.2, 3.8], [7.4, 5.6]], BATP[1]!)
  p.poly([[10.2, 6.2], [9.8, 3.8], [8.6, 5.6]], BATP[1]!)
  p.outline(0.5, '#0a0610')
  // face
  for (const ex of [7, 9.2]) {
    p.setFine(ex * 2, 14, '#ff3030')
    p.setFine(ex * 2 + 1, 14, '#ff3030')
    p.setFine(ex * 2, 15, '#ff9a8a')
  }
  p.setFine(14, 17, '#f0e8f0')
  p.setFine(17, 17, '#f0e8f0')
  p.set(8, 12, '#2a1840')
  return p
}
export const batEnemySprite: PixelSprite = spriteFrom([0, 1, 2].map(batFrame), 150)

/* ------------------------------ wraith ------------------------------ */

function wraithFrame(k: number): Paint {
  const p = new Paint(16, 32)
  const bob = [0, -1, 0, 1][k]!
  const wob = [0, 1, 0, -1][k]!
  // robe: hooded body with wispy tattered bottom
  const top = 3 + bob
  const robe: Array<readonly [number, number]> = [[8, top], [11.4, top + 2.4], [12.2, top + 6], [13.4, top + 12], [14.2, top + 20], [13, 27 + bob * 0.5], [11.4, 29.5], [10, 27.5], [8.6, 30 + wob], [7, 27.8], [5.4, 30.6 - wob], [3.6, 27.5], [2.2, 26], [1.8, top + 20], [2.6, top + 12], [3.8, top + 6], [4.6, top + 2.4]]
  p.poly(robe, (x, y, u, v) => (u < 0.35 ? SPECTRE[2]! : u > 0.72 ? SPECTRE[0]! : v > 0.55 && u > 0.55 ? SPECTRE[0]! : SPECTRE[1]!))
  // tattered bottom wisps: erase with noise
  p.map((x, y, c) => (y > 24 + bob && noise(x, y + k, 7) < (y - 24) * 0.09 ? null : c))
  // inner hood
  p.ellipse(8, top + 6, 3.4, 4.2, '#050c18')
  p.ellipse(8, top + 6.4, 2.9, 3.4, (x, y, u, v) => rampDither(['#0a1a2c', '#2a6a8c', '#7cc0d8', '#d4f4ff'], 0.62 - (u * u + v * v) * 0.6, x, y))
  // folds
  for (const fx of [5, 8, 11]) p.line(fx, top + 13, fx + (fx - 8) * 0.3, 25 + bob, SPECTRE[0]!, 1)
  // arms wisps
  p.poly([[3, top + 10], [1, top + 14 + wob], [0.5, top + 17 + wob], [3, top + 14]], SPECTRE[2]!)
  p.poly([[13, top + 10], [15, top + 14 - wob], [15.5, top + 17 - wob], [13, top + 14]], SPECTRE[2]!)
  p.outline(0.5, '#0b1c2e')
  // glowing eyes
  const ey = (top + 6) * 2
  for (const ex of [13, 19]) {
    p.setFine(ex, ey, '#e8ffff')
    p.setFine(ex + 1, ey, '#8ae4ff')
    p.setFine(ex, ey + 1, '#8ae4ff')
    p.setFine(ex + 1, ey + 1, '#3aa0d0')
  }
  p.setFine(15, ey + 6, '#3aa0d0')
  p.setFine(16, ey + 6, '#3aa0d0')
  return p
}
export const wraithSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(wraithFrame), 150)

/* ------------------------------ scorpion ------------------------------ */

function scorpionFrame(k: number): Paint {
  const p = new Paint(24, 16)
  const step = k % 2
  // legs
  for (let i = 0; i < 4; i++) {
    const lx = 8 + i * 2.2
    const o = (i + step) % 2 ? 1 : 0
    p.line(lx, 11.5, lx - 2.4, 14 + o * 0.5, SAND[0]!, 1)
    p.line(lx - 2.4, 14 + o * 0.5, lx - 2.4, 15.5, SAND[0]!, 1)
    p.line(lx + 1, 11.5, lx + 3, 14 - o * 0.5, SAND[0]!, 1)
    p.line(lx + 3, 14 - o * 0.5, lx + 3, 15.5, SAND[0]!, 1)
  }
  // tail curving up over the back, behind (to the left)
  const tail: Array<readonly [number, number]> = [[7, 10], [4, 10.5], [2.4, 8], [2.6, 5], [4.4, 3], [6.8, 2.8]]
  for (let i = 0; i < tail.length; i++) {
    const [tx, ty] = tail[i]!
    blob(p, tx, ty, 2 - i * 0.12, 1.9 - i * 0.1, SAND)
  }
  // stinger
  p.poly([[6.6, 1.4], [9.8, 3], [7.6, 4.2], [6.4, 3.6]], (x, y) => rampDither(['#6a2410', '#c8502a', '#ff9a5a'], 0.6, x, y))
  // body segments
  blob(p, 12.5, 9.6, 5.6, 3.2, SAND)
  blob(p, 8.2, 9.6, 2.2, 2.2, SAND, -0.05)
  for (const sx of [10, 12.5, 15]) p.line(sx, 7, sx - 0.4, 11.8, SAND[1]!, 1)
  // head and claws (to the right)
  blob(p, 17.8, 9.8, 2.6, 2.4, SAND, 0.05)
  const open = k === 1 || k === 3 ? 1.2 : 0
  for (const s of [-1, 1]) {
    const y0 = 9.6 + s * 2.4
    p.line(17.5, 9.8 + s * 1.2, 20, y0 + s * 0.4, SAND[2]!, 1.6)
    blob(p, 21.2, y0 + s * (0.6 + open * 0.2), 2.1, 1.6, SAND, 0.05)
    p.poly([[22.6, y0 - 0.9 + s * open * 0.4], [24, y0 + s * 1.2 * (1 + open)], [22.4, y0 + 0.6]], SAND[3]!)
  }
  p.outline(0.45, '#3c2408')
  // eyes
  p.setFine(35, 17, '#1a0c06')
  p.setFine(35, 21, '#1a0c06')
  p.setFine(35, 17, '#ff3a2a')
  p.setFine(35, 21, '#ff3a2a')
  return p
}
export const scorpionSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(scorpionFrame), 150)

/* ------------------------------ chest ------------------------------ */

function chestFrame(open: boolean): Paint {
  const p = new Paint(16, 16)
  const wood = (x: number, y: number, u: number, v: number): Hex => rampDither(WOODS, 0.62 - u * 0.12 - v * 0.2 + (y % 3 === 0 ? -0.1 : 0), x, y)
  // base box
  p.rect(2, 8, 12, 7.5, wood)
  p.rect(2, 8, 12, 1, WOODS[1]!)
  if (!open) {
    // closed lid: domed
    p.ellipse(8, 8, 6, 5, (x, y, u, v) => rampDither(WOODS, 0.7 - u * 0.15 - v * 0.2, x, y))
    p.rect(2, 8, 12, 1.5, WOODS[1]!)
  } else {
    // dark interior and gold glow
    p.rect(3, 8, 10, 2, '#2a1a08')
    p.rect(3.5, 7.5, 9, 2, (x, y, u, v) => rampDither(['#a8771c', '#f8d85c', '#fff3a8'], 0.5 + (1 - v) * 0.4, x, y))
    for (const [gx, gy] of [[5, 7], [8, 6.5], [10.5, 7.2]] as const) p.set(gx, gy, '#fff8c8')
    p.rect(7.4, 4, 1.2, 3, '#fff3a8')
    p.set(5, 5, '#fff3a8')
    p.set(11, 5, '#fff3a8')
    // lid open behind, lifted
    p.poly([[2.5, 7.5], [3.5, 1.6], [12.5, 1.6], [13.5, 7.5], [12, 6.5], [4, 6.5]], (x, y, u, v) => rampDither(WOODS, 0.5 - u * 0.1 + (1 - v) * 0.12, x, y))
    p.rect(3.6, 1.6, 8.8, 1, WOODS[3]!)
    p.rect(4.2, 3, 7.6, 0.8, GOLDS[1]!)
  }
  // gold trim bands
  const band = (x: number): void => p.rect(x, open ? 8 : 4.4, 1.6, open ? 7.5 : 11, (px, py) => rampDither(GOLDS, 0.7 - (py % 2) * 0.05, px, py))
  band(3.6)
  band(10.8)
  p.rect(2, 12.6, 12, 1.1, GOLDS[1]!)
  p.rect(2, 8, 12, 0.8, GOLDS[2]!)
  // lock
  p.rect(6.6, 8.6, 2.8, 3.4, (x, y) => rampDither(GOLDS, 0.75, x, y))
  p.rect(7.4, 9.6, 1.2, 1.2, '#2a1a08')
  p.set(7.6, 10.8, '#2a1a08')
  p.outline(0.5, '#2a160a')
  return p
}
export const chestSprite: PixelSprite = spriteFrom([chestFrame(false)], 150)
export const chestOpenSprite: PixelSprite = spriteFrom([chestFrame(true)], 150)

/* ------------------------------ relic ------------------------------ */

function relicFrame(k: number): Paint {
  const p = new Paint(16, 16)
  const bob = [0, -1, -1.5, -1][k]!
  // glow on the ground
  p.ellipse(8, 14.4, 5.4, 1.6, (x, y, u, v) => rampDither(['#a8771c', '#f8d85c'], 0.6 - (u * u + v * v) * 0.7, x, y))
  p.ellipse(8, 14.4, 3, 0.9, '#fff3a8')
  const ox = 0
  const y0 = 3 + bob + 1
  const idol = new Paint(16, 16)
  // idol: round head, narrow shoulders, tapering body and base
  idol.ellipse(8 + ox, y0 + 2.6, 2.8, 2.8, (x, y, u, v) => rampDither(GOLDS, 0.68 - u * 0.2 - v * 0.3, x, y))
  idol.poly([[4, y0 + 5.5], [12, y0 + 5.5], [11, y0 + 9], [10, y0 + 10], [6, y0 + 10], [5, y0 + 9]], (x, y, u, v) => rampDither(GOLDS, 0.65 - u * 0.25 - v * 0.25, x, y))
  idol.poly([[5.4, y0 + 1], [6, y0 - 1], [7, y0 + 0.4], [8, y0 - 1.6], [9, y0 + 0.4], [10, y0 - 1], [10.6, y0 + 1]], GOLDS[3]!)
  idol.rect(5.6, y0 + 9.6, 4.8, 1.4, (x, y) => rampDither(GOLDS, 0.35, x, y))
  idol.outline(0.5, '#5a3a0a')
  // face and teal gem
  idol.setFine(14, (y0 + 2.2) * 2, '#3a2408')
  idol.setFine(17, (y0 + 2.2) * 2, '#3a2408')
  idol.setFine(15, (y0 + 3.6) * 2, '#3a2408')
  idol.setFine(16, (y0 + 3.6) * 2, '#3a2408')
  idol.rect(7.3, y0 + 6.4, 1.4, 1.6, '#3ae0c0')
  idol.set(7.5, y0 + 6.5, '#d4fff4')
  idol.rect(5.4, y0 + 8.3, 5.2, 0.6, GOLDS[0]!)
  p.blit(idol, 0, 0)
  // sparkle
  const sp = [[12, 3], [4, 6], [12, 8], [5, 3]][k]!
  p.set(sp[0]!, sp[1]!, '#ffffff')
  p.set(sp[0]! - 1, sp[1]!, '#fff3a8')
  p.set(sp[0]! + 1, sp[1]!, '#fff3a8')
  p.set(sp[0]!, sp[1]! - 1, '#fff3a8')
  p.set(sp[0]!, sp[1]! + 1, '#fff3a8')
  return p
}
export const relicSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(relicFrame), 150)

/* ------------------------------ rune barrier ------------------------------ */

function barrierFrame(k: number): Paint {
  const p = new Paint(16, 32)
  // energy sheet between the pillars
  p.rect(0, 3, 16, 27, (x, y, u, v) => {
    const w = Math.sin((y + k * 2.5) * 0.9 + x * 0.6) * 0.5 + 0.5
    const edge = Math.max(0, 1 - Math.abs(u - 0.5) * 2)
    const t = 0.3 + w * 0.3 + (noise(x, y + k * 3, 3) > 0.93 ? 0.3 : 0) + edge * 0.12 - v * 0.08
    return rampDither(TEALS, t, x, y)
  })
  // stone pillars at both sides (tile into a wall of posts and sheet)
  const pil = (x0: number, w: number): void => {
    p.rect(x0, 1, w, 31, (x, y, u) => rampDither(STONE, 0.55 - u * 0.4 + (y % 5 === 0 ? -0.15 : 0), x, y))
    p.rect(x0 - 0.5, 0, w + 1, 2.4, (x, y) => rampDither(STONE, 0.75, x, y))
    p.rect(x0 - 0.5, 29.8, w + 1, 2.2, (x, y) => rampDither(STONE, 0.4, x, y))
  }
  pil(0, 3.6)
  pil(12.4, 3.6)
  // glowing runes on the pillars
  for (const [px, py] of [[1.2, 6], [1.2, 12], [1.2, 18], [1.2, 24], [13.8, 8], [13.8, 14], [13.8, 20], [13.8, 26]] as const) {
    const lit = (Math.floor(py / 6) + k) % 4 === 0
    p.rect(px, py, 1, 2.4, lit ? TEALS[4]! : TEALS[3]!)
    p.set(px - 0.5, py + 0.8, TEALS[2]!)
  }
  // central rune glyph floating in the sheet
  const gy = 13
  p.rect(6.6, gy - 1, 2.8, 9, TEALS[0]!)
  p.rect(4.6, gy + 1, 6.8, 2.8, TEALS[0]!)
  p.rect(7, gy - 0.4, 2, 8, TEALS[4]!)
  p.rect(5, gy + 1.6, 6, 1.6, TEALS[4]!)
  p.rect(5.4, gy + 5, 1.4, 1.4, TEALS[3]!)
  p.rect(9.2, gy + 5, 1.4, 1.4, TEALS[3]!)
  // sparks rising
  p.set(4 + k * 2, 26 - k * 3, '#ffffff')
  p.set(11 - k, 10 + k * 3, '#c4fff0')
  p.outline(0.55, '#0a0a12')
  return p
}
export const runeBarrierSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(barrierFrame), 150)

/* ------------------------------ pickups ------------------------------ */

function coinFrame(k: number): Paint {
  const p = new Paint(8, 8)
  const rx = [3, 2.2, 0.9, 2.2][k]!
  p.ellipse(4, 4, rx, 3.2, (x, y, u, v) => rampDither(GOLDS, 0.7 - u * 0.25 - v * 0.2, x, y))
  if (rx > 1.5) {
    p.ellipse(4, 4, rx * 0.55, 1.8, (x, y) => rampDither(GOLDS, 0.35, x, y))
    p.rect(3.6 - rx * 0.1, 2.8, 0.8, 2.4, GOLDS[4]!)
  }
  p.outline(0.5, '#6a4208')
  p.setFine(4, 4, '#ffffff')
  return p
}
export const coinPickupSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(coinFrame), 120)

function heartShape(p: Paint, cx: number, cy: number, s: number, ramp: Ramp): void {
  p.ellipse(cx - s * 0.52, cy - s * 0.35, s * 0.58, s * 0.58, (x, y, u, v) => rampDither(ramp, 0.65 - u * 0.2 - v * 0.25, x, y))
  p.ellipse(cx + s * 0.52, cy - s * 0.35, s * 0.58, s * 0.58, (x, y, u, v) => rampDither(ramp, 0.62 - u * 0.2 - v * 0.25, x, y))
  p.poly([[cx - s * 1.08, cy - s * 0.2], [cx + s * 1.08, cy - s * 0.2], [cx, cy + s * 1.0]], (x, y, u, v) => rampDither(ramp, 0.62 - u * 0.2 - v * 0.2, x, y))
}

function heartPickupFrame(k: number): Paint {
  const p = new Paint(8, 8)
  heartShape(p, 4, 3.8, k === 0 ? 3 : 3.4, RED)
  p.outline(0.5, '#3a0810')
  p.setFine(4, 4, '#ffffff')
  p.setFine(5, 4, '#ffc2b0')
  return p
}
export const heartPickupSprite: PixelSprite = spriteFrom([heartPickupFrame(0), heartPickupFrame(1)], 400)

/* ------------------------------ glowcap ------------------------------ */

function glowcapFrame(k: number): Paint {
  const p = new Paint(16, 16)
  const g = k === 0 ? 0 : 1
  p.ellipse(8, 14.2, 4.2 + g * 0.6, 1.4, (x, y, u, v) => rampDither(['#0c3038', '#27a3a0'], 0.45 - (u * u + v * v) * 0.4 + g * 0.1, x, y))
  // stem
  p.rect(6.6, 9, 2.8, 5.6, (x, y) => rampDither(['#8aa89a', '#d4efe4', '#f4fff8'], 0.55 - (x - 6.6) * 0.2, x, y))
  // cap
  p.ellipse(8, 8, 5.4, 4.2, (x, y, u, v) => rampDither(TEALS, 0.55 - u * 0.15 - v * 0.2 + g * 0.1, x, y))
  p.rect(2, 8, 12, 2, (x, y, u) => rampDither(TEALS, 0.3 + (u < 0.5 ? 0.1 : 0), x, y))
  for (const [sx, sy] of [[5, 6], [8.5, 4.6], [10.5, 7]] as const) p.set(sx, sy, TEALS[4]!)
  p.outline(0.5, '#0a2a30')
  p.set(5.4, 5.6, '#ffffff')
  p.set(4.6, 7, g ? '#c4fff0' : TEALS[3]!)
  return p
}
export const glowcapSprite: PixelSprite = spriteFrom([glowcapFrame(0), glowcapFrame(1)], 400)

/* ------------------------------ icons ------------------------------ */

function icon(draw: (p: Paint) => void): PixelSprite {
  const p = new Paint(16, 16)
  draw(p)
  return spriteFrom([p], 150)
}

export const iconSwordSprite = icon((p) => {
  p.line(13, 2, 5, 10, (x, y, t) => rampDither(['#6a4a2a', '#a37a43', '#d9b070'], 0.7 - t * 0.2, x, y), 2.4)
  p.poly([[3, 7.5], [8.5, 13], [7, 14.4], [2, 9]], GOLDS[2]!)
  p.line(4.5, 11.5, 2, 14, WOODS[1]!, 2)
  p.set(1.5, 14.5, GOLDS[2]!)
  p.outline(0.45, '#2a160a')
  p.set(12, 3, '#fff0c8')
})

export const iconSilverSwordSprite = icon((p) => {
  p.line(13.6, 1.8, 6, 9.6, (x, y, t) => rampDither(['#7f8fa8', '#cfdceb', '#ffffff'], 0.55 + t * 0.2, x, y), 2.6)
  p.poly([[3.2, 7.4], [8.6, 13], [7.2, 14.4], [1.8, 9]], GOLDS[2]!)
  p.line(4.6, 11.4, 2, 14, '#2f59b4', 2)
  p.ellipse(5.6, 9.6, 1, 1, '#4d9cff')
  p.outline(0.45, '#1e2738')
  p.set(5, 9, '#d8ecff')
  p.set(12, 3, '#ffffff')
})

export const iconPotionSprite = icon((p) => {
  p.rect(6, 1.6, 4, 2.4, WOODS[2]!)
  p.rect(6.6, 4, 2.8, 2, '#cfe0e8')
  p.ellipse(8, 10.4, 5, 4.6, (x, y, u, v) => rampDither(RED, 0.65 - u * 0.2 - v * 0.2 + (v < -0.2 ? 0.1 : 0), x, y))
  p.ellipse(8, 8.6, 4.2, 1.6, '#e8f0f4')
  p.ellipse(8, 9.4, 4.2, 1.2, (x, y) => rampDither(RED, 0.8, x, y))
  p.outline(0.4, '#2a1020')
  p.set(5, 10, '#ffffff')
  p.set(5, 11, '#ffc2b0')
  p.set(10.4, 12.4, '#ff8a76')
})

export const iconCoinSprite = icon((p) => {
  p.ellipse(8, 8, 6, 6, (x, y, u, v) => rampDither(GOLDS, 0.7 - u * 0.25 - v * 0.25, x, y))
  p.ellipse(8, 8, 4, 4, (x, y) => rampDither(GOLDS, 0.4, x, y))
  p.rect(7, 5, 2, 6, GOLDS[3]!)
  p.rect(5.4, 5.4, 5.2, 1, GOLDS[3]!)
  p.rect(5.4, 9.6, 5.2, 1, GOLDS[3]!)
  p.outline(0.45, '#6a4208')
  p.set(4, 4, '#ffffff')
})

function bigHeart(p: Paint, ramp: Ramp): void {
  heartShape(p, 8, 6.6, 5.2, ramp)
}

export const iconHeartSprite = icon((p) => {
  bigHeart(p, RED)
  p.outline(0.45, '#3a0810')
  p.rect(4, 4, 2, 1, '#ffffff')
  p.set(4, 5, '#ffc2b0')
})

export const iconHeartEmptySprite = icon((p) => {
  bigHeart(p, ['#2a2430', '#2a2430', '#2a2430'])
  p.outline(1, '#8a7a96')
  p.set(4, 4, '#5a4e66')
})

export const iconHeartHalfSprite = icon((p) => {
  bigHeart(p, RED)
  p.map((x, _y, c) => (x >= 8 ? '#2a2430' : c))
  p.outline(0.45, '#3a0810')
  p.rect(4, 4, 2, 1, '#ffffff')
})

export const iconRuneKeySprite = icon((p) => {
  p.ellipse(5, 5, 3.6, 3.6, (x, y, u, v) => rampDither(TEALS, 0.65 - u * 0.2 - v * 0.2, x, y))
  p.line(7, 7, 13, 13, (x, y) => rampDither(TEALS, 0.55, x, y), 2.4)
  p.rect(11, 12, 2, 3, TEALS[3]!)
  p.rect(13.4, 10.6, 2, 2, TEALS[3]!)
  p.outline(0.4, '#06222a')
  p.ellipse(5, 5, 1.3, 1.3, '#06222a')
  p.set(4, 3, '#ffffff')
  p.set(12, 12, TEALS[4]!)
  p.set(13, 1, '#c4fff0')
  p.set(14, 2, '#5ee0c8')
  p.set(1, 12, '#5ee0c8')
})

export const iconGlowcapSprite = icon((p) => {
  p.rect(6.4, 9, 3.2, 5.6, (x, y) => rampDither(['#8aa89a', '#d4efe4', '#f4fff8'], 0.55 - (x - 6.4) * 0.2, x, y))
  p.ellipse(8, 7.6, 6.2, 5, (x, y, u, v) => rampDither(TEALS, 0.58 - u * 0.15 - v * 0.2, x, y))
  p.rect(1.8, 7.6, 12.4, 2.4, (x, y) => rampDither(TEALS, 0.3, x, y))
  for (const [sx, sy] of [[5, 5], [9, 3.4], [11, 6.4]] as const) p.set(sx, sy, TEALS[4]!)
  p.outline(0.45, '#0a2a30')
  p.set(4.6, 5.6, '#ffffff')
})

export const iconRelicSprite = icon((p) => {
  p.ellipse(8, 5, 3.4, 3.4, (x, y, u, v) => rampDither(GOLDS, 0.7 - u * 0.2 - v * 0.3, x, y))
  p.poly([[3.4, 8.4], [12.6, 8.4], [11.4, 12.6], [4.6, 12.6]], (x, y, u, v) => rampDither(GOLDS, 0.65 - u * 0.25 - v * 0.2, x, y))
  p.rect(4.4, 12.4, 7.2, 2.2, (x, y) => rampDither(GOLDS, 0.35, x, y))
  p.outline(0.45, '#5a3a0a')
  p.rect(7.2, 9.4, 1.6, 2, '#3ae0c0')
  p.set(6.6, 4.4, '#3a2408')
  p.set(9, 4.4, '#3a2408')
  p.set(5.6, 3, '#fff8c8')
})

export const iconDashSprite = icon((p) => {
  // boot
  p.poly([[4, 4], [8.6, 4], [8.6, 9.4], [13.4, 11], [13.4, 14], [4, 14]], (x, y, u, v) => rampDither(['#43291a', '#6a4327', '#91603a', '#b88050'], 0.6 - u * 0.2 - v * 0.2, x, y))
  p.rect(4, 3.4, 4.6, 1.8, '#d2c29e')
  p.rect(4, 12.4, 9.4, 1.6, '#26180f')
  p.outline(0.45, '#26180f')
  // wing
  p.poly([[1, 3.4], [4.4, 5.6], [4.4, 9], [2, 8], [0.4, 6]], '#f4f8ff')
  p.poly([[0, 1], [4.6, 3.4], [1.4, 4]], '#cfe4ff')
  p.outline(0.7, '#7f9acc')
  p.rect(5.4, 6.6, 2.4, 1, GOLDS[3]!)
})

export const iconSwimSprite = icon((p) => {
  p.ellipse(8, 8, 6, 6, (x, y, u, v) => rampDither(['#14346c', '#2a5ec4', '#4d9cff', '#a8d8ff'], 0.62 - u * 0.2 - v * 0.25, x, y))
  // fish-scale arcs
  for (const [sx, sy] of [[5, 6], [8, 6], [11, 6], [6.5, 9], [9.5, 9], [5, 12], [8, 12], [11, 12]] as const) {
    p.ellipse(sx, sy, 1.7, 1.5, (x, y, u, v) => (v > 0.1 ? '#a8d8ff' : null))
    p.set(sx - 0.5, sy + 1.2, '#14346c')
  }
  p.outline(0.4, '#0c2040')
  p.rect(7, 1, 2, 1, '#d8ecff')
  p.set(4, 4, '#ffffff')
})

export const iconHeartContainerSprite = icon((p) => {
  p.ellipse(5.2, 5, 4.2, 4, (x, y, u, v) => rampDither(GOLDS, 0.7 - u * 0.2 - v * 0.2, x, y))
  p.ellipse(10.8, 5, 4.2, 4, (x, y, u, v) => rampDither(GOLDS, 0.65 - u * 0.2 - v * 0.2, x, y))
  p.poly([[1, 6], [15, 6], [8, 15.4]], (x, y, u, v) => rampDither(GOLDS, 0.62 - u * 0.2 - v * 0.2, x, y))
  p.outline(0.45, '#5a3a0a')
  p.ellipse(5.2, 5, 2.2, 2, RED[2]!)
  p.ellipse(10.8, 5, 2.2, 2, RED[2]!)
  p.poly([[3.4, 6], [12.6, 6], [8, 12]], (x, y, u, v) => rampDither(RED, 0.62 - u * 0.2 - v * 0.2, x, y))
  p.set(4, 3.6, '#ffffff')
  p.set(4, 4.6, RED[4]!)
})


/* --------------------------- life & bounty --------------------------- */

const FISHB: Ramp = ['#1c3a5a', '#2f6a94', '#5aa0c8', '#a8dcf0', '#e8fbff']
const FISHG: Ramp = ['#6e4a12', '#c8861c', '#f2b830', '#ffe070', '#fff8c8']

function fishShape(p: Paint, r: Ramp, cx: number, len: number, h: number): void {
  p.poly([[cx - len, 8], [cx - len - 3, 4.5], [cx - len - 3, 11.5]], r[1]!)
  p.ellipse(cx, 8, len, h, (x, y, u, v) => rampDither(r, 0.7 - v * 0.35 - u * 0.1, x, y))
  p.poly([[cx - 1, 8 - h], [cx + 2, 8 - h - 2], [cx + 3, 8 - h + 0.6]], r[2]!)
}

export const iconFishSprite = icon((p) => {
  fishShape(p, FISHB, 9, 4.5, 2.6)
  p.outline(0.45, '#0e1a2a')
  p.set(12, 7, '#0e1a2a')
})

export const iconBigFishSprite = icon((p) => {
  fishShape(p, ['#2a3a1a', '#4a6a2a', '#7a9a3a', '#b8d070', '#eef8c0'], 9, 5.5, 3.6)
  p.outline(0.45, '#141a0a')
  p.set(13, 7, '#141a0a')
  for (const x of [7, 9, 11]) p.set(x, 9, '#4a6a2a')
})

export const iconGoldenFishSprite = icon((p) => {
  fishShape(p, FISHG, 9, 4.5, 2.8)
  p.outline(0.45, '#3a2208')
  p.set(12, 7, '#3a2208')
  p.set(3, 3, '#fff8c8')
  p.set(14, 12, '#fff8c8')
})

export const iconCookedFishSprite = icon((p) => {
  p.ellipse(8, 11.5, 6.5, 2.6, '#e8e2d6')
  p.ellipse(8, 11, 6, 2, '#ffffff')
  fishShape(p, ['#5a2a10', '#8a4a1c', '#c07a34', '#e8b060', '#fff0c0'], 8.5, 4, 2.2)
  for (const x of [6, 8, 10]) p.line(x, 6.5, x - 1, 9.5, '#5a2a10')
  p.outline(0.45, '#2a1408')
})

export const iconFeastSprite = icon((p) => {
  p.ellipse(8, 12, 7, 2.8, '#c8c0b0')
  p.ellipse(8, 11.4, 6.4, 2.2, '#f4f0e6')
  fishShape(p, ['#5a2a10', '#8a4a1c', '#c07a34', '#e8b060', '#fff0c0'], 8.5, 5, 3)
  p.ellipse(4, 11, 1.4, 1, '#e8792b')
  p.ellipse(12.6, 11.2, 1.2, 1, '#6ac04a')
  p.outline(0.45, '#2a1408')
})

export const iconSeedsSprite = icon((p) => {
  p.poly([[4, 5], [12, 5], [13, 14], [3, 14]], (x, y, u, v) => rampDither(['#8a6a3a', '#b8945a', '#dcc08a', '#f2e0b0'], 0.6 - u * 0.15 - v * 0.2, x, y))
  p.rect(4, 4, 8, 1.6, '#8a6a3a')
  p.ellipse(8, 10, 2.4, 2.4, '#6ac04a')
  p.set(8, 8, '#3a8a2a')
  p.outline(0.45, '#2a1c0c')
})

export const iconCarrotSprite = icon((p) => {
  p.poly([[5, 6], [10, 4], [12, 6.5], [4, 14.5]], (x, y, u, v) => rampDither(['#8a3a0c', '#c85a14', '#ee8a2a', '#ffc070'], 0.65 - u * 0.25, x, y))
  p.line(10.5, 4.5, 13, 1.5, '#3a8a2a', 1.4)
  p.line(11, 5, 14.5, 3.5, '#6ac04a', 1.2)
  p.line(10, 4.5, 10, 1, '#6ac04a', 1.2)
  p.outline(0.45, '#2a1408')
})

export const iconHorseshoeSprite = icon((p) => {
  p.ellipse(8, 7.5, 5.5, 5.5, (x, y, u, v) => rampDither(['#3e4250', '#6a7080', '#a8b0bc', '#e2e8ee'], 0.6 - u * 0.2 - v * 0.2, x, y))
  p.ellipse(8, 7.5, 2.8, 3, null)
  p.rect(5.2, 7.5, 5.6, 7, null)
  p.rect(2.5, 7.5, 2.7, 6.5, (x, y) => rampDither(['#3e4250', '#6a7080', '#a8b0bc'], 0.6, x, y))
  p.rect(10.8, 7.5, 2.7, 6.5, (x, y) => rampDither(['#3e4250', '#6a7080', '#a8b0bc'], 0.45, x, y))
  for (const [x, y] of [[3.5, 9], [3.5, 12], [12, 9], [12, 12], [5, 4], [11, 4]] as const) p.set(x, y, '#1e2028')
  p.outline(0.45, '#14161c')
})

export const iconArmorSprite = icon((p) => {
  p.poly([[3, 3], [6, 2], [10, 2], [13, 3], [13, 9], [8, 14.5], [3, 9]], (x, y, u, v) => rampDither(['#3e4250', '#6a7080', '#a8b0bc', '#e2e8ee'], 0.62 - u * 0.25 - v * 0.15, x, y))
  p.rect(7.4, 3, 1.2, 10, '#c89a3a')
  p.rect(4, 6.4, 8, 1.2, '#c89a3a')
  p.outline(0.45, '#14161c')
})

export const iconSteelSwordSprite = icon((p) => {
  p.line(13.6, 1.8, 6, 9.6, (x, y, t) => rampDither(['#5a6070', '#a8b0bc', '#eef2f6'], 0.55 + t * 0.2, x, y), 2.6)
  p.poly([[3.2, 7.4], [8.6, 13], [7.2, 14.4], [1.8, 9]], '#8a8f9a')
  p.line(4.6, 11.4, 2, 14, '#4a2c18', 2)
  p.outline(0.45, '#1a1c22')
  p.set(12, 3, '#ffffff')
})

function bountyBoardFrame(): Paint {
  const p = new Paint(32, 32)
  const wood = (x: number, y: number, u: number, v: number): Hex => rampDither(WOODS, 0.6 - u * 0.12 - v * 0.15 + (x % 5 === 0 ? -0.12 : 0), x, y)
  // posts
  p.rect(4, 8, 3, 23, (x, y) => rampDither(WOODS, 0.45, x, y))
  p.rect(25, 8, 3, 23, (x, y) => rampDither(WOODS, 0.35, x, y))
  // little roof
  p.poly([[1, 8], [16, 1.5], [31, 8], [31, 10], [1, 10]], (x, y, u, v) => rampDither(['#5c1e14', '#8a2e1c', '#b8462a', '#d8684a'], 0.62 - v * 0.3, x, y))
  // board
  p.rect(3, 10, 26, 15, wood)
  p.rect(3, 10, 26, 1, WOODS[0]!)
  // pinned notices
  const note = (x: number, y: number, w: number, h: number, c: string): void => {
    p.rect(x, y, w, h, c)
    p.rect(x + 1, y + 2, w - 2, 0.8, '#8a7a5a')
    p.rect(x + 1, y + 4, w - 3, 0.8, '#8a7a5a')
    p.set(x + w / 2, y + 0.5, '#d83c3a')
  }
  note(5, 12, 7, 8, '#f2e8cc')
  note(13.5, 11.5, 6, 7, '#e8dcb8')
  note(21, 12.5, 6, 9, '#f6eed8')
  p.rect(14, 19.5, 5, 4, '#f8d85c')
  p.set(16.5, 21.5, '#a8771c')
  p.outline(0.45, '#20140a')
  return p
}
export const bountyBoardSprite: PixelSprite = spriteFrom([bountyBoardFrame()], 150)


function bowl(p: Paint, soup: Ramp): void {
  p.ellipse(8, 9, 6.5, 2.4, (x, y, u, v) => rampDither(soup, 0.62 - u * 0.15 - v * 0.2, x, y))
  p.poly([[1.5, 9], [14.5, 9], [12.5, 13.5], [3.5, 13.5]], (x, y, u, v) => rampDither(['#5a2a14', '#8a4a24', '#b8703a', '#dc9a5a'], 0.6 - u * 0.2 - v * 0.15, x, y))
  p.rect(5, 13.5, 6, 1.2, '#5a2a14')
}

export const iconSoupSprite = icon((p) => {
  bowl(p, ['#8a3a0c', '#c85a14', '#ee8a2a', '#ffc070'])
  for (const [x, y] of [[6, 8.6], [9.6, 9.2]] as const) p.set(x, y, '#6ac04a')
  p.line(5, 6, 6, 2, '#e8e8f0', 1)
  p.line(10, 6, 11, 3, '#e8e8f0', 1)
  p.outline(0.45, '#2a1408')
})

export const iconStewSprite = icon((p) => {
  bowl(p, ['#4a2410', '#7a4220', '#a86a38', '#d8a060'])
  p.ellipse(6, 8.8, 1.4, 0.9, '#ee8a2a')
  p.ellipse(10, 9.2, 1.6, 1, '#e8dcc8')
  p.set(8, 8.4, '#5ee0c8')
  p.line(7, 6, 8, 2, '#e8e8f0', 1)
  p.outline(0.45, '#2a1408')
})

export const iconSushiSprite = icon((p) => {
  p.ellipse(8, 12.6, 6.5, 1.8, '#3a2a1a')
  for (const cx of [4.6, 11.4]) {
    p.ellipse(cx, 9.4, 3, 3, '#1e3a24')
    p.ellipse(cx, 9.2, 2.2, 2.2, '#f4f0e6')
    p.ellipse(cx, 9, 1.1, 1.1, (x, y) => rampDither(FISHG, 0.7, x, y))
  }
  p.set(8, 3.5, '#fff8c8')
  p.outline(0.45, '#14100a')
})

export const iconHungerSprite = icon((p) => {
  p.ellipse(9.5, 6.5, 4.5, 4, (x, y, u, v) => rampDither(['#6a2e10', '#a4501c', '#d47a32', '#f0a860'], 0.66 - u * 0.2 - v * 0.25, x, y))
  p.line(6.5, 9.5, 3.5, 12.5, '#efe8d2', 1.8)
  p.ellipse(3, 13, 1.3, 1.3, '#efe8d2')
  p.ellipse(4.3, 13.6, 1.1, 1.1, '#efe8d2')
  p.outline(0.45, '#2a1408')
})

export const iconEnergySprite = icon((p) => {
  p.ellipse(8, 8, 5.5, 5.5, (x, y, u, v) => rampDither(['#a87a1c', '#dca830', '#f8d85c', '#fff3a8'], 0.68 - u * 0.2 - v * 0.2, x, y))
  p.ellipse(10.5, 6.5, 4.5, 4.5, null)
  p.set(12, 11, '#fff3a8')
  p.set(13.5, 4, '#fff3a8')
  p.outline(0.45, '#3a2208')
})

export const adventureSprites = {
  slime: slimeSprite,
  fireSlime: fireSlimeSprite,
  skeleton: skeletonSprite,
  batEnemy: batEnemySprite,
  wraith: wraithSprite,
  scorpion: scorpionSprite,
  chest: chestSprite,
  bountyBoard: bountyBoardSprite,
  iconFish: iconFishSprite,
  iconBigFish: iconBigFishSprite,
  iconGoldenFish: iconGoldenFishSprite,
  iconCookedFish: iconCookedFishSprite,
  iconFeast: iconFeastSprite,
  iconSeeds: iconSeedsSprite,
  iconCarrot: iconCarrotSprite,
  iconHorseshoe: iconHorseshoeSprite,
  iconArmor: iconArmorSprite,
  iconSteelSword: iconSteelSwordSprite,
  iconSoup: iconSoupSprite,
  iconStew: iconStewSprite,
  iconSushi: iconSushiSprite,
  iconHunger: iconHungerSprite,
  iconEnergy: iconEnergySprite,
  chestOpen: chestOpenSprite,
  relic: relicSprite,
  runeBarrier: runeBarrierSprite,
  coinPickup: coinPickupSprite,
  heartPickup: heartPickupSprite,
  glowcap: glowcapSprite,
  iconSword: iconSwordSprite,
  iconSilverSword: iconSilverSwordSprite,
  iconPotion: iconPotionSprite,
  iconCoin: iconCoinSprite,
  iconHeart: iconHeartSprite,
  iconHeartEmpty: iconHeartEmptySprite,
  iconHeartHalf: iconHeartHalfSprite,
  iconRuneKey: iconRuneKeySprite,
  iconGlowcap: iconGlowcapSprite,
  iconRelic: iconRelicSprite,
  iconDash: iconDashSprite,
  iconSwim: iconSwimSprite,
  iconHeartContainer: iconHeartContainerSprite,
}
