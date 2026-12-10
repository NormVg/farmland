/**
 * Ferries: the crossings that replace the endless sea bridges. A bell on a
 * timber frame stands at each pier end; ring it and the ferry carries you
 * over the water. The ferry is a broad, sturdy boat with a striped canopy
 * over its stern bench and a lantern hung on a pole at its bow.
 */
import { Paint, rampDither, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const HULL: Ramp = ['#2a160c', '#4a2a16', '#6e4224', '#94603a', '#b8844e']
const DECK: Ramp = ['#5a3a1e', '#7c5430', '#a07244', '#c4955e']
const TIMBER: Ramp = ['#2a1a0e', '#4a2e18', '#6c4626', '#8e6236']
const BRONZE: Ramp = ['#4a2c0e', '#7a4c18', '#b07a2a', '#dcaa48', '#f6d888']
const CANVAS: Ramp = ['#a89a7a', '#cfc2a0', '#ece2c4', '#fbf6e6']
const STRIPE = '#2f6a8e'
const ROPE = '#c8a46a'
const IRON = '#30343c'

/** A bronze bell hung in a little roofed timber frame, its rope looped down. */
function ferryBell(frame: number): Paint {
  const p = new Paint(16, 36)
  // stone footing
  p.ellipse(8, 33.5, 7, 2.2, '#2c2a26')
  p.rect(2, 31, 12, 3, (x, y, u) => rampDither(['#4a4640', '#6a655c', '#8a847a'], clamp01(0.8 - u * 0.6), x, y))
  // two posts and a crossbeam
  p.rect(2, 8, 2, 23, (x, y, u) => rampDither(TIMBER, clamp01(0.85 - u * 0.5), x, y))
  p.rect(12, 8, 2, 23, (x, y, u) => rampDither(TIMBER, clamp01(0.55 - u * 0.4), x, y))
  p.rect(1, 8, 14, 2, (x, y, u, v) => rampDither(TIMBER, clamp01(0.9 - v * 0.5), x, y))
  // a little pitched roof of shingles
  p.poly([[0, 8], [8, 1], [16, 8]], (x, y, u, v) => rampDither(['#3a2418', '#5a3424', '#7c4a30', '#9c6440'], clamp01(0.95 - u * 0.7 + (y % 2) * 0.08), x, y))
  for (let x = 1; x < 15; x++) p.set(x, 7, '#2a1810')
  // the bell, swinging a pixel each way
  const sw = frame === 0 ? 0 : frame === 1 ? 1 : -1
  p.line(8, 10, 8 + sw, 12, IRON)
  p.poly([[6 + sw, 12], [10 + sw, 12], [12 + sw, 20], [4 + sw, 20]], (x, y, u, v) => rampDither(BRONZE, clamp01(0.92 - u * 0.75 + v * 0.05), x, y))
  p.rect(3 + sw, 20, 10, 1, BRONZE[1]!)
  p.set(8 + sw, 21, BRONZE[0]!)
  p.set(6 + sw, 14, BRONZE[4]!)
  // the bell rope, down to a knot within reach
  p.line(8 + sw, 21, 8 + sw, 27, ROPE)
  p.set(8 + sw, 28, '#a07c44')
  p.set(7 + sw, 28, '#a07c44')
  p.outline(0.5)
  return p
}

/**
 * The ferry, facing right: a wide clinker hull, a plank deck, a striped
 * canopy over the stern bench, a lantern on a pole at the bow and a
 * steering oar trailing astern. Frame 1 rocks it down a pixel.
 */
function ferryBoat(frame: number): Paint {
  const p = new Paint(56, 36)
  const b = frame === 0 ? 0 : 1
  // hull: a broad belly with an upswept bow (right) and a squared stern
  p.poly([[2, 22 + b], [54, 20 + b], [50, 31 + b], [8, 32 + b]], (x, y, u, v) => rampDither(HULL, clamp01(0.9 - v * 0.7 - u * 0.08), x, y))
  p.poly([[46, 20 + b], [55, 15 + b], [54, 21 + b]], (x, y, u, v) => rampDither(HULL, clamp01(0.8 - v * 0.4), x, y))
  // clinker strakes and a painted band
  for (let x = 6; x < 52; x++) {
    p.set(x, 26 + b, HULL[1]!)
    p.set(x, 24 + b, '#c8b07a')
  }
  for (let x = 9; x < 50; x++) if (x % 3 === 0) p.set(x, 29 + b, HULL[1]!)
  // the plank deck, seen just over the gunwale
  p.rect(4, 20 + b, 46, 3, (x, y, u, v) => rampDither(DECK, clamp01(0.85 - v * 0.5 - ((x % 6) === 0 ? 0.25 : 0)), x, y))
  for (let x = 3; x < 52; x++) p.set(x, 22 + b, HULL[3]!)
  // the canopy over the stern bench: four posts and a striped awning
  for (const px of [5, 19]) p.line(px, 10 + b, px, 21 + b, TIMBER[1]!)
  p.poly([[2, 10 + b], [22, 9 + b], [23, 13 + b], [1, 14 + b]], (x, y, u, v) => {
    const stripe = Math.floor(x / 3) % 2 === 0
    return stripe ? STRIPE : rampDither(CANVAS, clamp01(0.85 - v * 0.5), x, y)
  })
  // scalloped valance under the awning
  for (let x = 2; x < 23; x += 2) p.set(x, 14 + b, x % 4 === 0 ? STRIPE : CANVAS[1]!)
  p.line(1, 9 + b, 23, 8 + b, '#24485e')
  // a pair of bundles on the stern bench
  p.rect(7, 17 + b, 4, 3, '#8a6a3a')
  p.rect(12, 18 + b, 5, 2, '#6a7a4a')
  // the lantern pole at the bow, its lamp glowing
  p.line(50, 6 + b, 50, 21 + b, TIMBER[1]!)
  p.line(50, 6 + b, 53, 6 + b, TIMBER[1]!)
  p.rect(52, 7 + b, 3, 4, '#2c2416')
  p.rect(53, 8 + b, 1, 2, frame === 0 ? '#ffe08a' : '#ffc44a')
  // a coil of rope by the bow
  p.ellipse(44, 19.5 + b, 2, 1, ROPE)
  // the steering oar trailing astern
  p.line(3, 17 + b, 0, 28 + b, TIMBER[2]!)
  p.rect(0, 27 + b, 2, 4, TIMBER[3]!)
  p.outline(0.5)
  // warm light spill on the bow
  if (frame === 0) p.set(51, 12 + b, '#ffd27a')
  return p
}

export const ferrySprites: Record<string, PixelSprite> = {
  ferryBell: spriteFrom([ferryBell(0), ferryBell(0), ferryBell(1), ferryBell(0), ferryBell(2)], 700),
  ferryBoat: spriteFrom([ferryBoat(0), ferryBoat(1)], 1100)
}
