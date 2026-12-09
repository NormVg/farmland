/**
 * The wildlands: props for the east and south lands beyond the far country.
 * Emberleaf's maples, Lavendale's lavender, Mistbamboo's bamboo, Glowcap
 * Hollow's giant mushrooms and the Coral Lagoon's sea turtles.
 *
 * Painted with the shared Paint helpers at the frontier's scale, so they sit
 * beside the rest of the world.
 */
import { Paint, rampDither, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const BARK: Ramp = ['#2a1a10', '#4a2e1a', '#6c4426', '#8e5e36']
const MAPLE_RED: Ramp = ['#5a1210', '#9a2218', '#d44a22', '#f4823a', '#ffc070']
const MAPLE_GOLD: Ramp = ['#6a3a0c', '#a8641a', '#dc9a26', '#f4c848', '#fff0a0']
const BAMBOO: Ramp = ['#2a4a1c', '#3e7028', '#5e9a34', '#8cc450']
const BAMBOO_LEAF: Ramp = ['#1e3a1a', '#2e5e26', '#4a8a36', '#76b850']
const LAVENDER: Ramp = ['#3a2058', '#5e3a8c', '#8a62c0', '#b896e6']
const STEM: Ramp = ['#2a3a1c', '#40582a', '#5e7c3a']
const CAP_RED: Ramp = ['#4a0c10', '#8a1a1c', '#c83a2c', '#f0684a']
const CAP_BLUE: Ramp = ['#14204a', '#24407c', '#3c6cb4', '#6aa0e4']
const STALK: Ramp = ['#8a7a64', '#c0ae90', '#e6d8bc', '#fff6e4']
const SHELL: Ramp = ['#24301a', '#3e5228', '#5e7a3a', '#86a452']
const SKIN: Ramp = ['#3a5a4a', '#5a8a6a', '#86b894', '#b4e0bc']

/** A round, many-lobed maple in red or gold, leaves dappled and drifting. */
function maple(leaves: Ramp, frame: number): Paint {
  const p = new Paint(32, 48)
  // trunk, splitting into two limbs
  for (let y = 30; y < 47; y++) {
    const w = y > 42 ? 3 : 2
    for (let x = 0; x < w; x++) p.set(15 + x, y, BARK[1 + ((x + y) % 3 === 0 ? 1 : 0)]!)
  }
  p.set(13, 31, BARK[2]!); p.set(14, 32, BARK[2]!); p.set(18, 31, BARK[2]!); p.set(19, 30, BARK[2]!)
  p.rect(12, 46, 9, 1, BARK[0]!)
  // overlapping crown lobes
  const sway = frame === 0 ? 0 : 0.6
  const lobes: ReadonlyArray<readonly [number, number, number]> = [[16, 16, 10], [9, 21, 7], [23, 20, 7.5], [12, 11, 6.5], [21, 11, 6.5], [16, 25, 7]]
  for (const [cx, cy, r] of lobes) {
    p.ellipse(cx + sway, cy, r, r * 0.9, (x, y, u, v) => {
      const speck = (x * 7 + y * 11) % 9 === 0 ? 0.18 : (x * 5 + y * 3) % 13 === 0 ? -0.15 : 0
      return rampDither(leaves, clamp01(0.74 - v * 0.4 - u * 0.18 + speck), x, y)
    })
  }
  // a couple of falling leaves
  p.set(4 + sway * 2, 36 + frame, leaves[3]!)
  p.set(27 - sway, 40 - frame, leaves[2]!)
  p.outline(0.5)
  return p
}

/** A clump of bamboo canes with ringed joints and feathery leaves. */
function bamboo(frame: number): Paint {
  const p = new Paint(24, 56)
  const canes: ReadonlyArray<readonly [number, number]> = [[7, 4], [12, 0], [17, 6], [10, 12]]
  for (const [cx, top] of canes) {
    for (let y = top; y < 56; y++) {
      const lean = ((56 - y) / 56) * (frame === 0 ? 0 : 1)
      const x = cx + lean
      p.set(x, y, BAMBOO[2]!)
      p.set(x + 1, y, BAMBOO[3 - ((y % 9) === 0 ? 2 : 0)]!)
      if (y % 9 === 0) { p.set(x - 1, y, BAMBOO[0]!); p.set(x + 2, y, BAMBOO[0]!) }
    }
    // leaf sprays near the top
    for (let i = 0; i < 3; i++) {
      const ly = top + 4 + i * 7
      for (let k = 0; k < 5; k++) {
        const side = i % 2 === 0 ? 1 : -1
        p.set(cx + side * (2 + k) + (frame === 0 ? 0 : 1), ly + k * 0.6, BAMBOO_LEAF[1 + (k % 3)]!)
      }
    }
  }
  p.outline(0.45)
  return p
}

/** A low mound of lavender, purple spikes swaying over grey-green stems. */
function lavender(frame: number): Paint {
  const p = new Paint(16, 16)
  p.ellipse(8, 12.5, 6.5, 3, (x, y, u, v) => rampDither(STEM, clamp01(0.6 - v * 0.4), x, y))
  for (let i = 0; i < 7; i++) {
    const bx = 2.5 + i * 1.8
    const top = 3 + ((i * 5) % 4)
    const lean = frame === 0 ? 0 : (i % 2 === 0 ? 0.6 : -0.4)
    for (let y = top + 4; y < 12; y++) p.set(bx + lean * 0.3, y, STEM[1]!)
    for (let y = top; y < top + 5; y++) p.set(bx + lean, y, LAVENDER[(y + i) % 2 === 0 ? 2 : 3]!)
    p.set(bx + lean, top - 1, LAVENDER[3]!)
  }
  p.outline(0.5)
  return p
}

/** A giant toadstool you could live under, with a round door and a lit window. */
function giantMushroom(cap: Ramp): Paint {
  const p = new Paint(48, 56)
  // stalk with a round door
  p.rect(15, 26, 18, 28, (x, y, u) => rampDither(STALK, clamp01(0.75 - Math.abs(u) * 0.6), x, y))
  p.ellipse(24, 46, 4.2, 6, '#5a3a22')
  p.ellipse(24, 46, 3.2, 5, '#7a5230')
  p.set(26, 47, '#f0d070')
  p.ellipse(19, 34, 2, 2, '#ffd880')
  p.set(19, 34, '#fff6c0')
  p.rect(13, 54, 22, 2, STALK[0]!)
  // the cap: a broad dome with white spots and a pale gill rim
  p.ellipse(24, 20, 22, 14, (x, y, u, v) => (v > 0.55 ? null : rampDither(cap, clamp01(0.82 - v * 0.45 - Math.abs(u) * 0.2), x, y)))
  for (let x = 4; x < 45; x++) p.set(x, 27 + Math.round(Math.sin(x * 0.7)), STALK[1]!)
  for (const [x, y, r] of [[14, 12, 2.4], [26, 8, 2.8], [35, 14, 2.2], [20, 19, 1.8], [32, 21, 1.6], [8, 20, 1.5], [40, 21, 1.4]] as const) {
    p.ellipse(x, y, r, r * 0.8, (xx, yy, u, v) => (v < -0.3 ? '#ffffff' : '#f4ece0'))
  }
  p.outline(0.5)
  return p
}

/** A sea turtle resting on the sand, lifting its head now and then. */
function seaTurtle(frame: number): Paint {
  const p = new Paint(24, 16)
  // flippers
  p.ellipse(5, 11, 3, 1.5, SKIN[1]!)
  p.ellipse(18, 11, 3, 1.5, SKIN[1]!)
  p.ellipse(6, 5, 2.5, 1.3, SKIN[1]!)
  p.ellipse(17, 5, 2.5, 1.3, SKIN[1]!)
  // shell with hex plates
  p.ellipse(11.5, 8, 7.5, 5.5, (x, y, u, v) => {
    const plate = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0
    return rampDither(SHELL, clamp01(0.7 - v * 0.35 - u * 0.15 + (plate ? 0.08 : -0.06)), x, y)
  })
  // head
  const hx = frame === 0 ? 20 : 21
  p.ellipse(hx, 8, 2.4, 2, (x, y, u, v) => rampDither(SKIN, clamp01(0.7 - v * 0.3), x, y))
  p.set(hx + 1, 7, '#101810')
  p.outline(0.5)
  return p
}

export const wildlandSprites: Record<string, PixelSprite> = {
  mapleTree: spriteFrom([maple(MAPLE_RED, 0), maple(MAPLE_RED, 1)], 1700),
  mapleTreeGold: spriteFrom([maple(MAPLE_GOLD, 0), maple(MAPLE_GOLD, 1)], 1900),
  bamboo: spriteFrom([bamboo(0), bamboo(1)], 1600),
  lavender: spriteFrom([lavender(0), lavender(1)], 1500),
  giantMushroom: spriteFrom([giantMushroom(CAP_RED)], 1000),
  giantMushroomBlue: spriteFrom([giantMushroom(CAP_BLUE)], 1000),
  seaTurtle: spriteFrom([seaTurtle(0), seaTurtle(0), seaTurtle(1)], 1400)
}
