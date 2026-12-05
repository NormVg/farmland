/**
 * The far country: props for the regions beyond the old map edges. The
 * stargazer's telescope, the downs' sheep and their tethered balloon, marsh
 * cattails, beach shells and orchard apples.
 *
 * Painted with the same Paint helpers as the people, at half resolution
 * (one logical pixel is two sprite pixels), so they sit beside the rest.
 */
import { Paint, rampDither, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const BRASS: Ramp = ['#5a3a10', '#9a6a1c', '#d4a038', '#f6d878']
const WOOD: Ramp = ['#2e1c10', '#52331b', '#7a5128', '#a37a43']
const WOOL: Ramp = ['#9a927e', '#c8c0aa', '#e8e2ce', '#fffbee']
const FACE: Ramp = ['#14100e', '#2a2220', '#433834', '#5e504a']
const SHELL: Ramp = ['#a85a5a', '#e08c82', '#f6c0a8', '#fff0dc']
const APPLE: Ramp = ['#5a0e12', '#a01e1e', '#dc3a2c', '#ff7a5a']
const LEAF: Ramp = ['#1c3a18', '#2e6026', '#4a9036', '#7cc456']
const CLOTH_A: Ramp = ['#6a1a1a', '#b03028', '#e05a3c', '#ff9a6a']
const CLOTH_B: Ramp = ['#8a6a20', '#d0a630', '#f2d050', '#fff0a0']
const CLOTH_C: Ramp = ['#7a7060', '#c8bea4', '#f0e8d0', '#ffffff']
const WICKER: Ramp = ['#4a2e14', '#7a5024', '#a87838', '#d0a058']
const REED: Ramp = ['#2a3a14', '#4a6a22', '#6e9434', '#9ac050']
const CATTAIL: Ramp = ['#2a160c', '#4a2a14', '#6e4220', '#946032']

function telescope(): Paint {
  const p = new Paint(16, 24)
  // tripod
  for (let i = 0; i < 10; i++) {
    p.set(8 - i * 0.45, 13 + i, WOOD[1 + (i % 2)]!)
    p.set(8 + i * 0.45, 13 + i, WOOD[2]!)
    p.set(8, 13 + i, WOOD[1]!)
  }
  // brass tube pointing at the sky
  for (let i = 0; i < 11; i++) {
    const x = 3 + i
    const y = 14 - i * 0.9
    p.ellipse(x, y, 1.4 - i * 0.03, 1.4 - i * 0.03, (xx, yy, u, v) => rampDither(BRASS, clamp01(0.7 - u * 0.25 - v * 0.35), xx, yy))
  }
  p.ellipse(14, 4.5, 1.8, 1.8, (x, y, u, v) => rampDither(BRASS, clamp01(0.85 - v * 0.4 - u * 0.1), x, y))
  p.set(14, 4, '#bfe6ff')
  p.set(2, 15, BRASS[1]!)
  p.outline(0.5)
  return p
}

function sheep(frame: number): Paint {
  const p = new Paint(16, 12)
  // legs
  for (const x of [5, 7, 10, 12]) {
    p.set(x, 10, FACE[1]!)
    p.set(x, 11, FACE[0]!)
  }
  // fluffy body: overlapping puffs
  for (const [cx, cy, r] of [[8, 6, 3.6], [11, 6.2, 3.2], [6, 6.6, 3], [9.5, 4.6, 3]] as const) {
    p.ellipse(cx, cy, r, r * 0.85, (x, y, u, v) => rampDither(WOOL, clamp01(0.78 - v * 0.35 - u * 0.15 + ((x * 7 + y * 3) % 5 === 0 ? -0.15 : 0)), x, y))
  }
  // head, bobbing as it grazes
  const hy = frame === 0 ? 5 : 6.5
  p.ellipse(3, hy, 2, 1.8, (x, y, u, v) => rampDither(FACE, clamp01(0.55 - v * 0.3 - u * 0.2), x, y))
  p.set(2, hy - 0.5, '#f0e8e0')
  p.set(4.5, hy - 1.8, FACE[2]!)
  p.ellipse(4.2, hy - 2, 1, 0.8, (x, y) => rampDither(WOOL, 0.85, x, y))
  p.outline(0.5)
  return p
}

function seashell(): Paint {
  const p = new Paint(16, 16)
  // a scallop lying on the sand
  p.ellipse(8, 11, 4.4, 3.4, (x, y, u, v) => (v > 0.7 ? null : rampDither(SHELL, clamp01(0.75 - v * 0.3 - Math.abs(u) * 0.2 + (Math.round(u * 5) % 2 ? -0.15 : 0.05)), x, y)))
  p.rect(7, 13, 3, 1.4, SHELL[1]!)
  for (const x of [5.5, 7, 8.5, 10]) p.set(x, 9 + Math.abs(x - 8) * 0.3, SHELL[3]!)
  p.set(11.5, 12.4, '#fff7ea')
  p.outline(0.5)
  return p
}

function apple(): Paint {
  const p = new Paint(16, 16)
  p.ellipse(8, 9.5, 4.6, 4.2, (x, y, u, v) => rampDither(APPLE, clamp01(0.72 - u * 0.3 - v * 0.35), x, y))
  p.set(6, 7.5, '#ffd2c0')
  p.set(6.5, 8.5, APPLE[3]!)
  p.rect(7.6, 3.5, 1, 2.5, WOOD[2]!)
  p.ellipse(10.2, 4.6, 2.1, 1.1, (x, y, u) => rampDither(LEAF, clamp01(0.7 - u * 0.4), x, y))
  p.outline(0.5)
  return p
}

function balloon(frame: number): Paint {
  const p = new Paint(32, 48)
  const bob = frame === 0 ? 0 : 1
  const cx = 16
  const cy = 15 + bob
  // envelope with vertical gores in three colours
  p.ellipse(cx, cy, 12, 13.5, (x, y, u, v) => {
    const gore = Math.floor((u + 1) * 3.5) % 3
    const r = gore === 0 ? CLOTH_A : gore === 1 ? CLOTH_B : CLOTH_C
    return rampDither(r, clamp01(0.8 - u * 0.35 - v * 0.3 - Math.abs(u) * 0.15), x, y)
  })
  // the narrowing skirt below the envelope
  for (let r = 0; r < 5; r++) {
    const w = 9 - r * 1.2
    for (let x = -w; x <= w; x++) p.set(cx + x, cy + 12 + r, rampDither(CLOTH_A, clamp01(0.55 - x / 14), cx + x, r))
  }
  // ropes down to the basket
  for (let y = cy + 17; y < 40 + bob; y++) {
    p.set(cx - 4 + (y - cy - 17) * 0.25, y, WICKER[1]!)
    p.set(cx + 4 - (y - cy - 17) * 0.25, y, WICKER[1]!)
  }
  // basket
  p.rect(cx - 4, 40 + bob, 8, 5, (x, y, u, v) => rampDither(WICKER, clamp01(0.7 - u * 0.3 - v * 0.3 + ((x + y) % 2 ? 0.08 : -0.08)), x, y))
  p.rect(cx - 5, 40 + bob, 10, 1, WICKER[3]!)
  // a little flame at night shows in the throat
  p.set(cx, cy + 16, '#ffd060')
  p.outline(0.5)
  return p
}

function cattails(frame: number): Paint {
  const p = new Paint(16, 24)
  const sway = frame === 0 ? 0 : 1
  const stems: ReadonlyArray<readonly [number, number, boolean]> = [[4, 9, true], [7, 5, true], [10, 8, false], [12, 11, true], [6, 12, false], [9, 3, false]]
  for (const [x, top, tail] of stems) {
    for (let y = top; y < 24; y++) {
      const lean = ((24 - y) / 24) * sway
      p.set(x + lean, y, REED[1 + ((x + y) % 3 === 0 ? 1 : 0)]!)
    }
    if (tail) {
      const lean = ((24 - top) / 24) * sway
      p.rect(x - 0.5 + lean, top + 1, 2, 4, (xx, yy, u) => rampDither(CATTAIL, clamp01(0.6 - u * 0.3), xx, yy))
    } else {
      // a long leaf bending outward
      for (let i = 0; i < 6; i++) p.set(x + i * 0.5 + sway, top + i * 1.4, REED[2]!)
    }
  }
  p.outline(0.45)
  return p
}

export const frontierSprites: Record<string, PixelSprite> = {
  telescope: spriteFrom([telescope()], 1000),
  sheep: spriteFrom([sheep(0), sheep(1)], 1400),
  seashell: spriteFrom([seashell()], 1000),
  iconSeashell: spriteFrom([seashell()], 1000),
  iconApple: spriteFrom([apple()], 1000),
  hotAirBalloon: spriteFrom([balloon(0), balloon(1)], 1300),
  cattails: spriteFrom([cattails(0), cattails(1)], 1500)
}
