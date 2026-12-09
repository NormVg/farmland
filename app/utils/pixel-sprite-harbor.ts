/**
 * The vast lands: harbours and the wide sea, the fjords, the savanna and the
 * canyons. Galleons and sailboats, mooring bollards, acacias, longhouses,
 * red mesas, yaks, camels, whales and the X that marks buried treasure.
 */
import { Paint, rampDither, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const HULL: Ramp = ['#2a160c', '#4a2a16', '#6e4224', '#94603a', '#b8844e']
const HULL_GHOST: Ramp = ['#1a2226', '#2c3a40', '#46585e', '#6a8086', '#93aab0']
const SAIL: Ramp = ['#a89a7a', '#cfc2a0', '#ece2c4', '#fbf6e6']
const SAIL_GHOST: Ramp = ['#5a6e70', '#7c9496', '#a2bcbc', '#cfe4e0']
const IRON: Ramp = ['#1c1e24', '#30343c', '#4a505a', '#6e7682']
const ACACIA_LEAF: Ramp = ['#3a4a18', '#566a22', '#7a8e30', '#a2b244']
const BARK: Ramp = ['#2e1e12', '#4e3420', '#6e4c2e', '#8e6840']
const TIMBER: Ramp = ['#2a1a0e', '#4a2e18', '#6c4626', '#8e6236']
const TURF: Ramp = ['#2e3e1c', '#46582a', '#62763a', '#86984e']
const REDROCK: Ramp = ['#4a1c10', '#7a321a', '#a84e28', '#cc7040', '#e8a064']
const YAK: Ramp = ['#1e140e', '#3a281a', '#5a3e28', '#7c583a']
const CAMEL: Ramp = ['#6a4622', '#9a6c36', '#c49450', '#e2bc78']
const WHALE: Ramp = ['#14223a', '#203658', '#345280', '#5274a6', '#8aa6cc']

/** A three-masted galleon riding at anchor, rocking gently. */
function galleon(frame: number, hull: Ramp, sail: Ramp, flag: string): Paint {
  const p = new Paint(72, 56)
  const tilt = frame === 0 ? 0 : 1
  // hull: a long curved belly with a raised stern castle
  p.poly([[4, 38 + tilt], [68, 36 - tilt], [62, 50], [12, 51]], (x, y, u, v) => rampDither(hull, clamp01(0.85 - v * 0.6 - u * 0.1), x, y))
  p.rect(50, 30 - tilt, 16, 7, (x, y, u, v) => rampDither(hull, clamp01(0.7 - v * 0.3), x, y))
  p.rect(4, 33 + tilt, 9, 6, (x, y, u, v) => rampDither(hull, clamp01(0.7 - v * 0.3), x, y))
  // gold trim, gun ports and a stern window
  for (let x = 8; x < 64; x++) p.set(x, 40 + Math.round(tilt * (1 - x / 36)), '#d8a83a')
  for (let x = 14; x < 58; x += 7) p.rect(x, 43, 2, 2, IRON[0]!)
  p.rect(58, 32 - tilt, 3, 2, '#f4d070')
  // masts, yards and billowing sails
  for (const [mx, top, w] of [[20, 6, 14], [36, 2, 18], [54, 10, 12]] as const) {
    p.line(mx, top, mx, 38, BARK[1]!)
    for (let s = 0; s < 2; s++) {
      const y0 = top + 4 + s * 12
      const sw = w - s * 2
      p.line(mx - sw / 2, y0, mx + sw / 2, y0, BARK[2]!)
      p.poly([[mx - sw / 2, y0 + 1], [mx + sw / 2, y0 + 1], [mx + sw / 2 - 1, y0 + 10], [mx - sw / 2 + 1, y0 + 10]], (x, y, u, v) => {
        const belly = 1 - Math.abs(u - 0.5) * 2
        return rampDither(sail, clamp01(0.55 + belly * 0.4 - v * 0.2), x, y)
      })
    }
  }
  p.rect(36, 0, 5, 3, flag)
  p.set(41, 1, flag)
  // bowsprit and rigging
  p.line(4, 34, 0, 30, BARK[1]!)
  p.line(0, 30, 20, 8, '#3a2a1a')
  p.line(54, 12, 66, 30, '#3a2a1a')
  p.outline(0.5)
  return p
}

/** A small sailboat with a striped sail, bobbing at its mooring. */
function sailboat(frame: number): Paint {
  const p = new Paint(28, 24)
  const bob = frame === 0 ? 0 : 1
  p.poly([[2, 16 + bob], [26, 16 + bob], [22, 22 + bob], [6, 22 + bob]], (x, y, u, v) => rampDither(HULL, clamp01(0.85 - v * 0.6), x, y))
  for (let x = 4; x < 24; x++) p.set(x, 17 + bob, '#e8e0c8')
  p.line(13, 2 + bob, 13, 16 + bob, BARK[1]!)
  p.poly([[14, 3 + bob], [24, 14 + bob], [14, 14 + bob]], (x, y, u, v) => (Math.floor(v * 5) % 2 === 0 ? SAIL[2]! : '#c84a3a'))
  p.poly([[12, 5 + bob], [12, 14 + bob], [5, 14 + bob]], (x, y, u, v) => rampDither(SAIL, clamp01(0.7 - u * 0.3), x, y))
  p.outline(0.5)
  return p
}

/** An iron mooring bollard with a loop of rope. */
function bollard(): Paint {
  const p = new Paint(12, 14)
  p.ellipse(6, 11.5, 4.5, 2, IRON[0]!)
  p.rect(3, 4, 6, 8, (x, y, u) => rampDither(IRON, clamp01(0.8 - u * 0.6), x, y))
  p.ellipse(6, 4, 4, 2, IRON[3]!)
  p.line(2, 8, 10, 9, '#c8a46a')
  p.outline(0.5)
  return p
}

/** A flat-topped acacia, its crown a wind-shaped umbrella. */
function acacia(frame: number): Paint {
  const p = new Paint(48, 40)
  p.line(24, 39, 23, 24, BARK[1]!, 2)
  p.line(23, 26, 15, 16, BARK[2]!)
  p.line(24, 25, 32, 15, BARK[2]!)
  p.line(24, 30, 28, 20, BARK[2]!)
  p.rect(20, 38, 9, 2, BARK[0]!)
  const sway = frame === 0 ? 0 : 1
  for (const [cx, cy, rx, ry] of [[24, 12, 20, 5], [14, 14, 9, 3.5], [34, 13, 10, 3.5], [24, 9, 13, 3.5]] as const) {
    p.ellipse(cx + sway, cy, rx, ry, (x, y, u, v) => rampDither(ACACIA_LEAF, clamp01(0.78 - v * 0.45 + ((x * 7 + y * 3) % 11 === 0 ? 0.2 : 0)), x, y))
  }
  p.outline(0.5)
  return p
}

/** A Norse longhouse: turf roof, carved dragon gables, a round shield by the door. */
function longhouse(): Paint {
  const p = new Paint(64, 48)
  // timber walls
  p.rect(6, 26, 52, 18, (x, y, u, v) => rampDither(TIMBER, clamp01(0.75 - v * 0.3 + ((x % 4) === 0 ? -0.2 : 0)), x, y))
  // a long low turf roof, snow on its ridge
  p.poly([[2, 28], [32, 6], [62, 28]], (x, y, u, v) => rampDither(TURF, clamp01(0.8 - v * 0.4 - Math.abs(u - 0.5) * 0.3), x, y))
  for (let x = 12; x < 52; x++) {
    const ridge = 6 + Math.abs(x - 32) * (22 / 30)
    for (let k = 0; k < 2; k++) if (ridge + k < 28) p.set(x, Math.round(ridge + k), k === 0 ? '#f4f8ff' : '#d8e2ee')
  }
  // carved gable heads
  p.line(30, 6, 28, 1, TIMBER[2]!)
  p.line(34, 6, 36, 1, TIMBER[2]!)
  p.set(27, 1, TIMBER[3]!); p.set(37, 1, TIMBER[3]!)
  // door, shield and a warm window
  p.rect(28, 32, 8, 12, TIMBER[0]!)
  p.rect(29, 33, 6, 11, '#3a2410')
  p.ellipse(44, 34, 3.5, 3.5, (x, y, u, v) => (Math.abs(u) < 0.25 || Math.abs(v) < 0.25 ? '#e8d070' : '#b8342a'))
  p.rect(14, 32, 4, 3, '#f4c860')
  p.rect(6, 43, 52, 2, TIMBER[0]!)
  p.outline(0.5)
  return p
}

/** A red sandstone mesa, layered and flat-topped. */
function mesa(): Paint {
  const p = new Paint(80, 56)
  p.poly([[6, 54], [14, 14], [24, 8], [58, 6], [68, 14], [76, 54]], (x, y, u, v) => {
    const band = Math.floor((y + Math.sin(x * 0.3) * 1.5) / 5) % 2 === 0 ? 0.08 : -0.06
    return rampDither(REDROCK, clamp01(0.82 - u * 0.5 - v * 0.1 + band), x, y)
  })
  // a sunlit flat top with scrub
  p.poly([[16, 13], [25, 8], [57, 7], [66, 13], [40, 15]], (x, y, u, v) => rampDither(REDROCK, clamp01(0.95 - v * 0.2), x, y))
  for (const [x, y] of [[30, 10], [44, 9], [52, 11]] as const) p.ellipse(x, y, 2, 1.2, '#7a7a30')
  // dark cracks and a cave mouth
  p.line(30, 20, 28, 40, REDROCK[0]!)
  p.line(56, 18, 58, 44, REDROCK[0]!)
  p.ellipse(44, 48, 5, 4, (x, y, u, v) => (v > 0.4 ? null : '#2a0e08'))
  p.outline(0.5)
  return p
}

/** A shaggy yak grazing in the snow, with curling horns. */
function yak(frame: number): Paint {
  const p = new Paint(28, 20)
  const head = frame === 0 ? 0 : 1
  // body with a long shaggy fringe
  p.ellipse(13, 10, 10, 6, (x, y, u, v) => rampDither(YAK, clamp01(0.72 - v * 0.35 - u * 0.1), x, y))
  for (let x = 4; x < 23; x++) p.set(x, 15 + ((x * 3) % 2), YAK[1]!)
  // legs
  for (const x of [6, 9, 17, 20]) p.rect(x, 15, 2, 4, YAK[0]!)
  // head low and forward, horns curling up
  p.ellipse(24, 11 + head, 3.5, 3, YAK[1]!)
  p.set(26, 11 + head, '#e8dcc0')
  p.line(22, 8 + head, 21, 5 + head, '#e8dcc0')
  p.line(26, 8 + head, 27, 5 + head, '#e8dcc0')
  // a pale saddle blanket
  p.rect(10, 5, 6, 3, '#b8342a')
  p.rect(10, 5, 6, 1, '#e8c040')
  p.outline(0.5)
  return p
}

/** A one-humped camel with a striped saddle blanket. */
function camel(frame: number): Paint {
  const p = new Paint(28, 26)
  const step = frame === 0 ? 0 : 1
  p.ellipse(13, 13, 9, 5, (x, y, u, v) => rampDither(CAMEL, clamp01(0.75 - v * 0.35), x, y))
  p.ellipse(13, 8, 5, 4, (x, y, u, v) => rampDither(CAMEL, clamp01(0.85 - v * 0.3), x, y))
  for (const [x, dy] of [[6, step], [9, 0], [16, 0], [19, step]] as const) p.rect(x, 17, 2, 8 - dy, CAMEL[1]!)
  // long neck and head
  p.line(21, 12, 23, 5, CAMEL[2]!, 2)
  p.ellipse(25, 4, 3, 2, CAMEL[2]!)
  p.set(26, 3, '#2a1a10')
  // saddle blanket in desert stripes
  for (let x = 9; x < 18; x++) p.set(x, 10, x % 2 === 0 ? '#c83a2a' : '#2a6aa8')
  p.rect(9, 11, 9, 1, '#e8c040')
  p.outline(0.5)
  return p
}

/** A whale surfacing: its back rolls, then a spout of spray. */
function whale(frame: number): Paint {
  const p = new Paint(56, 28)
  const rise = [0, 2, 3, 2][frame]!
  p.ellipse(26, 22 - rise, 22, 5 + rise, (x, y, u, v) => (v > 0.15 ? null : rampDither(WHALE, clamp01(0.8 - v * 0.6 - u * 0.15), x, y)))
  // tail flukes rising at the far end
  if (frame >= 2) {
    p.poly([[48, 20], [55, 13], [52, 20], [55, 24]], WHALE[2]!)
  }
  // barnacles and an eye
  p.set(14, 20 - rise, WHALE[4]!); p.set(30, 18 - rise, WHALE[4]!)
  p.set(9, 21 - rise, '#0c1424')
  if (frame === 2 || frame === 3) {
    // the spout
    const h = frame === 2 ? 10 : 6
    for (let i = 0; i < h; i++) {
      p.set(12, 16 - rise - i, '#e8f8ff')
      if (i > h - 4) { p.set(10 + (i % 2), 16 - rise - i, '#cfeeff'); p.set(14 - (i % 2), 16 - rise - i, '#cfeeff') }
    }
  }
  p.outline(0.45)
  return p
}

/** An X scratched in the sand, a shovel stuck beside it. */
function digSpot(): Paint {
  const p = new Paint(16, 14)
  p.ellipse(8, 10, 6.5, 3, '#c8a868')
  p.line(4, 8, 12, 12, '#7a3a1a', 2)
  p.line(12, 8, 4, 12, '#7a3a1a', 2)
  p.line(13, 1, 13, 9, BARK[2]!)
  p.rect(12, 9, 3, 3, IRON[2]!)
  p.outline(0.5)
  return p
}

export const harborSprites: Record<string, PixelSprite> = {
  galleon: spriteFrom([galleon(0, HULL, SAIL, '#c83a2a'), galleon(1, HULL, SAIL, '#c83a2a')], 1400),
  ghostShip: spriteFrom([galleon(0, HULL_GHOST, SAIL_GHOST, '#9ce8d0'), galleon(1, HULL_GHOST, SAIL_GHOST, '#9ce8d0')], 1800),
  pirateShip: spriteFrom([galleon(0, HULL, ['#1a1a1e', '#2c2c32', '#46464e', '#62626a'], '#101014'), galleon(1, HULL, ['#1a1a1e', '#2c2c32', '#46464e', '#62626a'], '#101014')], 1500),
  sailboat: spriteFrom([sailboat(0), sailboat(1)], 1100),
  bollard: spriteFrom([bollard()], 1000),
  acacia: spriteFrom([acacia(0), acacia(1)], 1900),
  longhouse: spriteFrom([longhouse()], 1000),
  mesa: spriteFrom([mesa()], 1000),
  yak: spriteFrom([yak(0), yak(0), yak(1)], 1300),
  camel: spriteFrom([camel(0), camel(1)], 1500),
  whale: spriteFrom([whale(0), whale(1), whale(2), whale(3), whale(1), whale(0), whale(0), whale(0)], 700),
  digSpot: spriteFrom([digSpot()], 1000)
}
