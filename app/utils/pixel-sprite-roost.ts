/**
 * The dragon roost (a red-rock ledge with a scorched nest, bones and
 * glowing embers) and the night moth. Both used to have no art and fell
 * back to the engine's grey placeholder block.
 */
import { Paint, mix, rampDither, shade, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'
import { RED_ROCK, rockMass } from '~/utils/pixel-sprite-landmarks'

type Ramp = readonly Hex[]

const NEST: Ramp = ['#2a1a10', '#45291a', '#5e3a22', '#7a4e2c', '#98663a']
const BONE: Ramp = ['#8a7a64', '#b8a888', '#e0d4b8', '#f6eedc']
const EMBER: Ramp = ['#5a140c', '#a8301a', '#ee6a22', '#ffb444', '#fff0a0']

/** 64x48 art px: a 4x3 footprint. */
function roostFrame(phase: number): Paint {
  const p = new Paint(64, 48)
  // The ledge: a broad flat-topped rock shelf with a lit crown.
  rockMass(p, 32, 34, 30, 13, RED_ROCK, 21, { light: 0.05 })
  rockMass(p, 12, 30, 11, 12, RED_ROCK, 22, { light: 0.12 })
  rockMass(p, 52, 29, 12, 13, RED_ROCK, 23, { light: 0.08 })
  rockMass(p, 46, 16, 7, 9, RED_ROCK, 24, { light: 0.2 })
  // The nest: a bowl of charred branches woven into the shelf top.
  p.ellipse(30, 24, 16, 6.5, (x, y, u, v) => rampDither(NEST, 0.75 - v * 0.45 - u * 0.15 + ((x * 7 + y * 3) % 5 === 0 ? 0.2 : 0), x, y))
  p.ellipse(30, 23, 11.5, 3.6, (x, y, u, v) => rampDither(NEST, 0.12 + v * 0.18 - u * 0.05, x, y))
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    p.line(30 + Math.cos(a) * 13, 24 + Math.sin(a) * 5, 30 + Math.cos(a + 0.7) * 17, 24 + Math.sin(a + 0.7) * 6.5, i % 2 ? NEST[3]! : NEST[1]!)
  }
  // Three scorched eggs, the middle one glowing from inside.
  const eggs: Array<[number, number, number]> = [[25, 21, 0], [30, 20, 1], [35, 21, 0]]
  for (const [ex, ey, hot] of eggs) {
    p.ellipse(ex, ey, 2.6, 3.2, (x, y, u, v) => {
      const t = 0.75 - v * 0.35 - u * 0.25
      return hot ? rampDither(EMBER, 0.45 + t * 0.4 + (phase % 2) * 0.08, x, y) : rampDither(['#3a2a2a', '#5a4040', '#7a5a52', '#9a7a6a'], t, x, y)
    })
  }
  // Embers flickering in the bowl.
  for (let i = 0; i < 6; i++) {
    const ex = 20 + ((i * 37 + phase * 11) % 21)
    const ey = 24 + ((i * 13) % 3)
    p.set(ex, ey, EMBER[2 + ((i + phase) % 3)]!)
  }
  // A ribcage and a skull at the ledge edge: the dragon eats well.
  for (let i = 0; i < 4; i++) p.line(46 + i * 2.2, 31, 47 + i * 2.2, 27, BONE[2 - (i % 2)]!)
  p.line(45, 31, 54, 31, BONE[1]!)
  p.ellipse(11, 34, 3.2, 2.6, (x, y, u, v) => rampDither(BONE, 0.8 - v * 0.4 - u * 0.3, x, y))
  p.set(10, 34, '#2a2018')
  p.set(12, 34, '#2a2018')
  // Scorch marks down the face.
  p.map((x, y, c) => (y > 30 && ((x * 5 + y * 3) % 23 === 0) ? mix(c, '#1a0c0c', 0.5) : c))
  p.outline(0.55)
  // Heat shimmer: a few sparks drifting up.
  for (let i = 0; i < 3; i++) {
    const sy = 15 - ((phase * 3 + i * 5) % 12)
    p.set(26 + i * 4, sy, shade(EMBER[3]!, 1))
  }
  return p
}

export const dragonRoostSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(roostFrame), 220)

const MOTH_WING: Ramp = ['#6a5a48', '#9a8a70', '#c8b896', '#e8dcc0']

/** 16x14 art px, three wingbeat frames. */
function mothFrame(beat: number): Paint {
  const p = new Paint(16, 14)
  const spread = [6.5, 4.5, 2.5][beat]!
  const lift = [0, 1, 2][beat]!
  for (const side of [-1, 1]) {
    // Forewing and hindwing on each side, dusty and soft.
    p.ellipse(8 + side * spread * 0.75, 6 - lift * 0.5, spread * 0.7 + 1, 3.4, (x, y, u, v) => rampDither(MOTH_WING, 0.8 - v * 0.4 - Math.abs(u) * 0.25, x, y))
    p.ellipse(8 + side * spread * 0.55, 9.5 - lift * 0.3, spread * 0.5 + 0.8, 2.4, (x, y, u, v) => rampDither(MOTH_WING, 0.55 - v * 0.3, x, y))
    p.set(8 + side * Math.round(spread * 0.75), 6 - Math.round(lift * 0.5), '#5a4a3a')
  }
  // Furry body and feathery antennae.
  p.ellipse(8, 7.5, 1.4, 4, (x, y, u, v) => rampDither(['#4a3a2a', '#7a6650', '#a89070'], 0.7 - v * 0.4, x, y))
  p.line(7.5, 3.5, 5.5, 1, '#5a4a3a')
  p.line(8.5, 3.5, 10.5, 1, '#5a4a3a')
  p.outline(0.6)
  return p
}

export const mothSprite: PixelSprite = spriteFrom([0, 1, 2, 1].map(mothFrame), 90)
