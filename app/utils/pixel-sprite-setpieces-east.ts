/**
 * Set pieces for the eastern lands: the hearts of Frostfjord, the Aurora
 * Tundra, Sunscorch Savanna, Redrock Canyons and Port Saltmere. A Viking
 * mead hall and longship, a frost giant's throne, a baobab with its herds,
 * a frontier boomtown, and a harbour fort, shipyard and warehouse.
 *
 * Light falls from the upper left, as everywhere else in the world.
 */
import { Paint, rampDither, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const TIMBER: Ramp = ['#24150b', '#3e2614', '#5c3a1e', '#7e552c', '#a2763e']
const SHINGLE: Ramp = ['#1c1a1e', '#2e2b33', '#45414c', '#5f5a66', '#7c7684']
const TURF: Ramp = ['#24341a', '#3a5026', '#567034', '#768f46']
const SNOW: Ramp = ['#9fb3c8', '#c4d4e4', '#e2ecf6', '#ffffff']
const ICE: Ramp = ['#2c4c72', '#3f6a96', '#5e90bc', '#8cbadc', '#c4e4f4', '#f0faff']
const STONE: Ramp = ['#2c2e36', '#454852', '#62666f', '#848891', '#a8acb3', '#cfd2d6']
const GOLD: Ramp = ['#6e4a12', '#a8771c', '#dca830', '#f8d85c']
const RED: Ramp = ['#4c0e16', '#82161f', '#bd2c2c', '#e2573f']
const CREAM: Ramp = ['#8a7a5c', '#b8a882', '#dccca4', '#f4ead0']
const BARK: Ramp = ['#3a2a22', '#5a4234', '#7c5e4a', '#9e7e66', '#bea088']
const LEAF: Ramp = ['#2a3a14', '#425a1e', '#5e7c2a', '#7e9c3a', '#a2bc52']
const GIRAFFE: Ramp = ['#7a4a1a', '#b07028', '#dca048', '#f2cc7a']
const ZEBRA_W: Ramp = ['#9a9a98', '#c8c8c4', '#ecece6', '#ffffff']
const ELEPHANT: Ramp = ['#3c3a3e', '#57545a', '#747078', '#938e96', '#b0aab2']
const PLANK: Ramp = ['#3a2412', '#5c3a1c', '#80562c', '#a6763e', '#c89a5a']
const PAINT_RED: Ramp = ['#4a1a14', '#7a2a1e', '#a83e2a', '#cc5e3e']
const BRICK: Ramp = ['#3e1a12', '#62281a', '#863a24', '#a8543a', '#c47456']
const SEA_STONE: Ramp = ['#2a3036', '#424a52', '#5e6870', '#7e8890', '#a2aab0']
const IRON: Ramp = ['#14161a', '#24282e', '#3a3f48', '#5a606a']
const SAIL: Ramp = ['#9a8e72', '#c4b896', '#e2d8b8', '#f6f0dc']

/** Shade a filled region by a lit side: u runs 0..1 left to right, v top to bottom. */
const lit = (ramp: Ramp, base: number, xs: number, ys: number) =>
  (x: number, y: number, u: number, v: number): string => rampDither(ramp, clamp01(base - u * xs - v * ys), x, y)

/* --------------------------------- Frostfjord --------------------------------- */

/** A great Viking mead hall: a long curved roof, dragon gables, carved doors and smoke. */
function meadHall(): Paint {
  const p = new Paint(128, 104)
  // stone footing
  p.rect(8, 92, 112, 10, lit(STONE, 0.7, 0.35, 0.3))
  for (let x = 10; x < 118; x += 9) p.line(x, 92, x, 101, STONE[1]!)
  // timber walls of upright staves
  p.rect(12, 58, 104, 35, (x, y, u, v) => {
    const stave = x % 5 === 0 ? -0.22 : x % 5 === 1 ? 0.08 : 0
    return rampDither(TIMBER, clamp01(0.7 - u * 0.35 - v * 0.25 + stave), x, y)
  })
  // carved band under the eaves: a running knot
  for (let x = 13; x < 115; x++) {
    p.set(x, 59, TIMBER[0]!)
    if ((x + Math.round(Math.sin(x * 0.7) * 1.5)) % 4 === 0) p.set(x, 61, GOLD[1]!)
    p.set(x, 62, TIMBER[0]!)
  }
  // a long low roof, curved like an upturned hull, of dark shingles under snow
  p.poly([[0, 62], [20, 26], [64, 14], [108, 26], [128, 62], [104, 58], [64, 52], [24, 58]], (x, y, u, v) => {
    const row = Math.floor(y / 3) % 2
    const shingle = (x + row * 2) % 4 === 0 ? -0.18 : 0
    return rampDither(SHINGLE, clamp01(0.78 - u * 0.4 - v * 0.2 + shingle), x, y)
  })
  // turf patches and snow along the ridge
  for (let x = 18; x < 112; x++) {
    const ridge = 14 + Math.abs(x - 64) * (12 / 46)
    for (let k = 0; k < 4; k++) {
      const y = Math.round(ridge + k)
      if (k < 2) p.set(x, y, SNOW[3 - k]!)
      else if ((x * 7 + k) % 5 !== 0) p.set(x, y, SNOW[1]!)
    }
  }
  for (const [cx, cy] of [[34, 40], [58, 34], [86, 38], [104, 48], [22, 50]] as const) {
    p.ellipse(cx, cy, 5, 2, (x, y, u, v) => rampDither(TURF, clamp01(0.7 - v * 0.4), x, y))
  }
  // eave line
  for (let x = 6; x < 122; x++) {
    const eave = 62 - Math.round(Math.pow((x - 64) / 64, 2) * 6)
    p.set(x, eave, SHINGLE[0]!)
    if (x % 7 === 0) p.set(x, eave + 1, SNOW[2]!)
  }
  // crossed dragon-head gables at both ends
  for (const [bx, dir] of [[20, -1], [108, 1]] as const) {
    p.line(bx, 28, bx + dir * 8, 12, TIMBER[3]!, 2)
    p.line(bx + dir * 8, 12, bx + dir * 12, 10, TIMBER[3]!, 2)
    p.set(bx + dir * 13, 9, GOLD[2]!)
    p.set(bx + dir * 11, 11, RED[2]!)
  }
  p.line(64, 14, 60, 4, TIMBER[3]!, 2)
  p.line(64, 14, 68, 4, TIMBER[3]!, 2)
  p.set(58, 3, GOLD[2]!)
  p.set(70, 3, GOLD[2]!)
  // smoke from the roof hole
  for (const [sx, sy, r] of [[74, 11, 2.2], [77, 7, 2.8], [75, 3, 2.4]] as const) {
    p.ellipse(sx, sy, r, r * 0.8, (x, y, u, v) => (v < -0.2 ? '#e2e6ea' : '#b4bac2'))
  }
  // great carved double doors under a porch
  p.poly([[50, 58], [64, 46], [78, 58]], lit(TIMBER, 0.8, 0.4, 0.2))
  p.rect(53, 66, 22, 27, TIMBER[0]!)
  p.rect(54, 67, 9, 26, lit(TIMBER, 0.55, 0.3, 0.2))
  p.rect(65, 67, 9, 26, lit(TIMBER, 0.45, 0.3, 0.2))
  for (let y = 70; y < 92; y += 6) { p.line(55, y, 62, y, IRON[2]!); p.line(66, y, 73, y, IRON[2]!) }
  p.set(62, 80, GOLD[3]!)
  p.set(66, 80, GOLD[3]!)
  // shields hung along the walls
  const shields = [RED, GOLD, ['#1a2c4c', '#2a4a7c', '#3d6ba8', '#5f90cc'] as Ramp, RED, GOLD, ['#1a3a22', '#2a5a34', '#3c7a46', '#5a9a5e'] as Ramp]
  shields.forEach((ramp, i) => {
    const sx = i < 3 ? 20 + i * 10 : 82 + (i - 3) * 10
    p.ellipse(sx, 72, 4, 4, (x, y, u, v) => (Math.abs(u) < 0.2 || Math.abs(v) < 0.2 ? IRON[2]! : rampDither(ramp, clamp01(0.75 - u * 0.3 - v * 0.3), x, y)))
    p.set(sx, 72, GOLD[3]!)
  })
  // warm narrow windows
  for (const wx of [26, 38, 88, 100]) {
    p.rect(wx, 80, 3, 6, '#3a1e0c')
    p.rect(wx, 81, 3, 4, '#f4b850')
    p.set(wx + 1, 81, '#fff0b0')
  }
  // torches by the door
  for (const tx of [47, 81]) {
    p.rect(tx, 70, 1, 8, TIMBER[1]!)
    p.ellipse(tx + 0.5, 68, 1.6, 2.4, '#f49a30')
    p.set(tx, 67, '#fff2a0')
  }
  p.outline(0.5)
  return p
}

/** A dragon-prowed longship: striped sail, shields along the rail, oars shipped. */
function longship(frame: number): Paint {
  const p = new Paint(72, 40)
  const bob = frame === 0 ? 0 : 1
  // hull: a long shallow curve rising to prow and stern
  p.poly([[4, 22 + bob], [14, 30 + bob], [58, 30 + bob], [68, 22 + bob], [62, 34 + bob], [10, 34 + bob]], (x, y, u, v) => {
    const strake = Math.floor((y - bob) / 2) % 2 === 0 ? 0.06 : -0.06
    return rampDither(PLANK, clamp01(0.72 - v * 0.5 - u * 0.15 + strake), x, y)
  })
  // prow dragon and curled stern
  p.line(66, 24 + bob, 70, 12 + bob, PLANK[3]!, 2)
  p.ellipse(69, 11 + bob, 2.5, 2, PLANK[3]!)
  p.set(70, 10 + bob, RED[2]!)
  p.set(71, 12 + bob, GOLD[2]!)
  p.line(6, 24 + bob, 2, 14 + bob, PLANK[3]!, 2)
  p.ellipse(3, 13 + bob, 2, 2, PLANK[2]!)
  // shields along the rail
  for (let i = 0; i < 9; i++) {
    const sx = 15 + i * 5
    const ramp = i % 3 === 0 ? RED : i % 3 === 1 ? GOLD : SNOW
    p.ellipse(sx, 28 + bob, 2.4, 2.4, (x, y, u, v) => rampDither(ramp, clamp01(0.7 - u * 0.3 - v * 0.3), x, y))
    p.set(sx, 28 + bob, IRON[1]!)
  }
  // mast, yard and a red-and-cream striped square sail
  p.line(36, 2 + bob, 36, 27 + bob, TIMBER[1]!, 1)
  p.line(22, 4 + bob, 50, 4 + bob, TIMBER[2]!)
  p.poly([[23, 5 + bob], [49, 5 + bob], [51, 21 + bob], [21, 21 + bob]], (x, y, u, v) => {
    const belly = 1 - Math.abs(u - 0.5) * 2
    const stripe = Math.floor((x - 21) / 4) % 2 === 0
    return rampDither(stripe ? PAINT_RED : SAIL, clamp01(0.5 + belly * 0.35 - v * 0.15), x, y)
  })
  p.line(36, 2 + bob, 66, 22 + bob, '#3a2a1a')
  p.line(36, 2 + bob, 6, 22 + bob, '#3a2a1a')
  p.outline(0.5)
  return p
}

/* -------------------------------- Aurora Tundra -------------------------------- */

/** A frost giant's throne: a seat of grey stone sheathed in ice, a frozen crown above. */
function giantThrone(): Paint {
  const p = new Paint(112, 120)
  // tiered stone dais
  p.rect(4, 104, 104, 14, lit(STONE, 0.7, 0.35, 0.3))
  p.rect(12, 96, 88, 9, lit(STONE, 0.8, 0.4, 0.3))
  for (let x = 8; x < 106; x += 11) p.line(x, 105, x, 117, STONE[1]!)
  for (let x = 16; x < 98; x += 11) p.line(x, 97, x, 104, STONE[1]!)
  // frozen stair runner
  p.rect(46, 96, 20, 22, lit(ICE, 0.75, 0.3, 0.3))
  for (let y = 98; y < 118; y += 4) p.line(46, y, 65, y, ICE[1]!)
  // towering back with jagged ice crown
  p.poly([[22, 96], [24, 30], [34, 16], [44, 24], [56, 2], [68, 24], [78, 16], [88, 30], [90, 96]], (x, y, u, v) => {
    const vein = Math.abs(Math.sin(x * 0.4 + y * 0.15)) < 0.08 ? 0.2 : 0
    return rampDither(STONE, clamp01(0.78 - u * 0.5 - v * 0.15 + vein), x, y)
  })
  // ice sheeting down the back, catching light
  p.poly([[30, 40], [56, 10], [82, 40], [78, 70], [34, 70]], (x, y, u, v) => rampDither(ICE, clamp01(0.85 - u * 0.5 - v * 0.3), x, y))
  for (let i = 0; i < 7; i++) {
    const x = 36 + i * 6
    p.line(x, 42, x - 2, 66, ICE[5]!)
  }
  // the seat and great armrests, giant-scale
  p.rect(30, 70, 52, 16, lit(STONE, 0.62, 0.3, 0.2))
  p.rect(32, 72, 48, 4, ICE[4]!)
  for (const [ax, dir] of [[14, -1], [86, 1]] as const) {
    p.rect(ax, 58, 14, 38, lit(STONE, dir < 0 ? 0.85 : 0.55, 0.3, 0.2))
    p.ellipse(ax + 7, 58, 8, 5, (x, y, u, v) => rampDither(STONE, clamp01(0.85 - u * 0.4 - v * 0.4), x, y))
    p.ellipse(ax + 7, 56, 7, 2.5, SNOW[3]!)
    // carved rune on each arm
    p.line(ax + 5, 68, ax + 9, 76, ICE[5]!)
    p.line(ax + 9, 68, ax + 5, 76, ICE[5]!)
    p.line(ax + 7, 66, ax + 7, 80, ICE[4]!)
  }
  // icicles hanging from the seat edge
  for (let x = 32; x < 80; x += 3) {
    const len = 3 + ((x * 7) % 5)
    for (let k = 0; k < len; k++) p.set(x, 86 + k, k < len - 1 ? ICE[4]! : ICE[5]!)
  }
  // a glowing blue gem set in the crown
  p.ellipse(56, 22, 4, 5, (x, y, u, v) => (u * u + v * v < 0.25 ? '#e8ffff' : '#5ad0ff'))
  // snow drifts at the base
  for (const [cx, w] of [[10, 9], [100, 10], [36, 6], [76, 6]] as const) p.ellipse(cx, 117, w, 3, (x, y, u, v) => rampDither(SNOW, clamp01(0.9 - v * 0.4), x, y))
  p.outline(0.5)
  return p
}

/* ------------------------------ Sunscorch Savanna ------------------------------ */

/** A giant baobab: a swollen trunk and a flat cap of stubby branches. */
function baobab(frame: number): Paint {
  const p = new Paint(72, 88)
  // roots spreading into the dust
  p.ellipse(36, 84, 24, 4, BARK[0]!)
  // the swollen bottle trunk
  p.poly([[20, 86], [16, 66], [20, 46], [26, 34], [46, 34], [52, 46], [56, 66], [52, 86]], (x, y, u, v) => {
    const fold = Math.abs(Math.sin(x * 0.55)) < 0.18 ? -0.2 : 0
    return rampDither(BARK, clamp01(0.82 - u * 0.6 - v * 0.1 + fold), x, y)
  })
  // a hollow in the trunk
  p.ellipse(32, 66, 4, 6, BARK[0]!)
  p.ellipse(33, 67, 2.5, 4.5, '#1c120c')
  // stubby branches like roots in the sky
  const sway = frame === 0 ? 0 : 1
  for (const [x0, x1, y1] of [[28, 10, 18], [32, 22, 10], [36, 36, 6], [40, 50, 10], [44, 62, 18], [30, 16, 26], [42, 58, 26]] as const) {
    p.line(x0, 36, x1 + sway, y1, BARK[2]!, 2)
  }
  // a thin flat canopy of leaf clumps at the tips
  for (const [cx, cy, rx] of [[10, 16, 7], [22, 8, 8], [36, 5, 9], [50, 8, 8], [62, 16, 7], [16, 24, 5], [58, 24, 5]] as const) {
    p.ellipse(cx + sway, cy, rx, 3.5, (x, y, u, v) => rampDither(LEAF, clamp01(0.78 - v * 0.5 - u * 0.15 + ((x * 3 + y * 5) % 7 === 0 ? 0.15 : 0)), x, y))
  }
  // hanging fruit
  for (const [fx, fy] of [[18, 14], [44, 12], [60, 20]] as const) {
    p.line(fx + sway, fy, fx + sway, fy + 3, BARK[1]!)
    p.ellipse(fx + sway, fy + 4, 1.2, 1.8, CREAM[1]!)
  }
  p.outline(0.5)
  return p
}

/** A giraffe, tall and spotted, bending its neck to browse. */
function giraffe(frame: number): Paint {
  const p = new Paint(22, 40)
  const bend = frame === 0 ? 0 : 1
  // legs
  for (const [x, y] of [[5, 26], [8, 26], [13, 26], [16, 26]] as const) p.rect(x, y, 1.5, 13, GIRAFFE[2]!)
  // body
  p.ellipse(11, 24, 7, 4, (x, y, u, v) => rampDither(GIRAFFE, clamp01(0.85 - v * 0.4 - u * 0.2), x, y))
  // long neck and head
  p.line(15, 22, 17 + bend, 6 + bend, GIRAFFE[2]!, 2)
  p.ellipse(18 + bend, 5 + bend, 2.8, 1.8, GIRAFFE[3]!)
  p.set(20 + bend, 6 + bend, GIRAFFE[1]!)
  p.set(17 + bend, 2 + bend, '#4a2a10')
  p.set(19 + bend, 2 + bend, '#4a2a10')
  p.set(18 + bend, 4 + bend, '#1a0e06')
  // patchwork spots
  p.map((x, y, c) => (c === GIRAFFE[2] || c === GIRAFFE[3]) && (x * 5 + y * 3) % 7 < 2 && y > 8 ? GIRAFFE[0]! : c)
  // tail
  p.line(4, 23, 2, 29, GIRAFFE[1]!)
  p.outline(0.5)
  return p
}

/** A zebra grazing, bold stripes and a tufted tail. */
function zebra(frame: number): Paint {
  const p = new Paint(28, 20)
  const head = frame === 0 ? 0 : 2
  for (const x of [6, 9, 18, 21]) p.rect(x, 12, 2, 7, ZEBRA_W[2]!)
  p.ellipse(14, 10, 9, 4.5, (x, y, u, v) => rampDither(ZEBRA_W, clamp01(0.85 - v * 0.4), x, y))
  // neck and head lowered to graze
  p.line(21, 9, 24, 8 + head, ZEBRA_W[2]!, 2)
  p.ellipse(25, 10 + head, 2.5, 2, ZEBRA_W[2]!)
  p.set(27, 11 + head, '#1a1a1a')
  // mane
  for (let x = 20; x < 24; x++) p.set(x, 6 + Math.floor((x - 20) * 0.4 + head * 0.3), '#1a1a1a')
  // bold curving stripes across everything white
  p.map((x, y, c) => (ZEBRA_W.includes(c) && (x + Math.round(Math.sin(y * 0.8) * 1.5)) % 3 === 0 ? '#1c1c20' : c))
  p.line(5, 9, 3, 14, '#1c1c20')
  p.outline(0.5)
  return p
}

/** An elephant ambling, ears flapping, trunk swaying. */
function elephant(frame: number): Paint {
  const p = new Paint(44, 36)
  const flap = frame === 0 ? 0 : 1
  // legs like pillars
  for (const [x, dy] of [[8, 0], [14, flap], [26, 0], [32, flap]] as const) p.rect(x, 24 + dy, 5, 11 - dy, lit(ELEPHANT, 0.6, 0.3, 0.2))
  // body
  p.ellipse(21, 18, 16, 10, (x, y, u, v) => rampDither(ELEPHANT, clamp01(0.78 - v * 0.35 - u * 0.2 + ((x * 3 + y * 7) % 11 === 0 ? -0.1 : 0)), x, y))
  // head with a big flapping ear
  p.ellipse(36, 14, 7, 7, (x, y, u, v) => rampDither(ELEPHANT, clamp01(0.82 - v * 0.3 - u * 0.2), x, y))
  p.ellipse(32 - flap, 15, 5 + flap, 7, (x, y, u, v) => rampDither(ELEPHANT, clamp01(0.55 - v * 0.3), x, y))
  // trunk curling down
  p.line(41, 16, 42, 26, ELEPHANT[2]!, 2)
  p.line(42, 26, 40 + flap, 30, ELEPHANT[2]!, 2)
  // tusk and eye
  p.line(39, 20, 43, 23, CREAM[3]!)
  p.set(38, 12, '#141214')
  // tail
  p.line(5, 16, 3, 24, ELEPHANT[1]!)
  p.outline(0.5)
  return p
}

/* ------------------------------- Redrock Canyons ------------------------------- */

/** A frontier saloon: a tall false front, a porch, swing doors and a painted sign. */
function saloon(): Paint {
  const p = new Paint(96, 92)
  // boardwalk porch
  p.rect(2, 82, 92, 8, lit(PLANK, 0.7, 0.3, 0.3))
  for (let x = 4; x < 94; x += 4) p.line(x, 82, x, 89, PLANK[1]!)
  // clapboard building
  p.rect(8, 34, 80, 48, (x, y, u, v) => rampDither(PLANK, clamp01(0.74 - u * 0.35 - v * 0.15 + (y % 3 === 0 ? -0.18 : 0)), x, y))
  // the stepped false front rising above the roof
  p.poly([[8, 34], [8, 14], [22, 14], [22, 8], [74, 8], [74, 14], [88, 14], [88, 34]], (x, y, u, v) => rampDither(PAINT_RED, clamp01(0.74 - u * 0.4 - v * 0.2 + (y % 3 === 0 ? -0.15 : 0)), x, y))
  for (let x = 8; x < 88; x++) p.set(x, 34, PLANK[0]!)
  // painted sign board
  p.rect(26, 14, 44, 13, CREAM[3]!)
  p.rect(26, 14, 44, 1, PLANK[1]!)
  p.rect(26, 26, 44, 1, PLANK[1]!)
  // block letters for SALOON
  const letters: Record<string, string[]> = {
    S: ['111', '100', '111', '001', '111'], A: ['111', '101', '111', '101', '101'], L: ['100', '100', '100', '100', '111'], O: ['111', '101', '101', '101', '111'], N: ['1001', '1101', '1011', '1001', '1001']
  }
  'SALOON'.split('').forEach((ch, i) => {
    const g = letters[ch]!
    g.forEach((row, ry) => row.split('').forEach((b, rx) => { if (b === '1') p.set(29 + i * 7 + rx, 18 + ry, PAINT_RED[1]!) }))
  })
  // porch roof on posts
  p.rect(4, 48, 88, 4, lit(SHINGLE, 0.7, 0.3, 0.2))
  for (const x of [6, 30, 64, 88]) p.rect(x, 52, 2, 30, PLANK[2]!)
  // upstairs windows with curtains
  for (const wx of [14, 42, 70]) {
    p.rect(wx, 38, 12, 8, PLANK[0]!)
    p.rect(wx + 1, 39, 10, 6, '#f2c060')
    p.rect(wx + 1, 39, 3, 6, PAINT_RED[2]!)
    p.rect(wx + 8, 39, 3, 6, PAINT_RED[2]!)
  }
  // swing doors
  p.rect(40, 58, 16, 24, '#2a1608')
  p.rect(41, 64, 6, 10, PLANK[3]!)
  p.rect(49, 64, 6, 10, PLANK[3]!)
  for (const x of [41, 49]) for (let y = 65; y < 74; y += 2) p.line(x, y, x + 5, y, PLANK[1]!)
  // lit windows downstairs
  for (const wx of [14, 66]) {
    p.rect(wx, 60, 14, 12, PLANK[0]!)
    p.rect(wx + 1, 61, 12, 10, '#f4c860')
    p.line(wx + 7, 61, wx + 7, 70, PLANK[1]!)
    p.set(wx + 3, 62, '#fff4c0')
  }
  // a barrel and a hitching rail
  p.ellipse(90, 84, 3, 4, lit(PLANK, 0.7, 0.3, 0.2))
  p.line(2, 76, 12, 76, PLANK[1]!)
  p.outline(0.5)
  return p
}

/** The sheriff's office: a squat timber jail with a star over the door. */
function sheriffOffice(): Paint {
  const p = new Paint(60, 64)
  p.rect(2, 56, 56, 6, lit(PLANK, 0.7, 0.3, 0.3))
  p.rect(4, 20, 52, 37, (x, y, u, v) => rampDither(PLANK, clamp01(0.7 - u * 0.35 - v * 0.15 + (y % 3 === 0 ? -0.16 : 0)), x, y))
  // false front
  p.poly([[4, 20], [4, 8], [56, 8], [56, 20]], (x, y, u, v) => rampDither(CREAM, clamp01(0.75 - u * 0.4 + (y % 3 === 0 ? -0.15 : 0)), x, y))
  p.rect(4, 6, 52, 2, PLANK[1]!)
  // a gold star badge
  const star = [[30, 10], [28, 13], [24, 13], [27, 15], [26, 19], [30, 17], [34, 19], [33, 15], [36, 13], [32, 13]] as const
  p.poly(star.map(([x, y]) => [x, y] as const), (x, y, u, v) => rampDither(GOLD, clamp01(0.9 - v * 0.4), x, y))
  // barred jail window and door
  p.rect(8, 30, 14, 12, IRON[0]!)
  p.rect(9, 31, 12, 10, '#5a3a20')
  for (let x = 10; x < 21; x += 3) p.line(x, 31, x, 40, IRON[3]!)
  p.rect(34, 34, 12, 22, '#2a1608')
  p.rect(35, 35, 10, 21, lit(PLANK, 0.55, 0.3, 0.2))
  p.set(43, 45, GOLD[2]!)
  // wanted poster
  p.rect(25, 34, 6, 8, CREAM[3]!)
  p.rect(26, 35, 4, 3, '#6a4a2a')
  p.line(26, 40, 29, 40, '#8a2a1a')
  p.outline(0.5)
  return p
}

/** A water tower on timber legs, banded tank and a dripping spout. */
function waterTower(): Paint {
  const p = new Paint(40, 76)
  // splayed legs and cross bracing
  p.line(8, 74, 12, 34, PLANK[1]!, 2)
  p.line(32, 74, 28, 34, PLANK[1]!, 2)
  p.line(20, 74, 20, 34, PLANK[2]!, 2)
  for (const y of [44, 58]) { p.line(10, y, 30, y + 10, PLANK[2]!); p.line(30, y, 10, y + 10, PLANK[2]!) }
  // the tank
  p.rect(6, 12, 28, 24, (x, y, u, v) => rampDither(PLANK, clamp01(0.8 - u * 0.55 - v * 0.15 + (x % 4 === 0 ? -0.15 : 0)), x, y))
  for (const y of [16, 24, 32]) p.line(6, y, 33, y, IRON[2]!)
  // conical roof
  p.poly([[3, 13], [20, 1], [37, 13]], (x, y, u, v) => rampDither(SHINGLE, clamp01(0.8 - u * 0.5), x, y))
  // spout and drip
  p.line(33, 30, 38, 33, IRON[2]!)
  p.set(38, 35, '#8cc8f0')
  p.set(38, 38, '#8cc8f0')
  p.outline(0.5)
  return p
}

/* -------------------------------- Port Saltmere -------------------------------- */

/** A squat harbour fort of sea-grey stone: bastions, cannons in the embrasures, a flag. */
function harborFort(): Paint {
  const p = new Paint(128, 116)
  // sloped base where it meets the quay
  p.poly([[2, 114], [10, 70], [118, 70], [126, 114]], (x, y, u, v) => {
    const course = y % 6 === 0 ? -0.18 : (x + Math.floor(y / 6) * 4) % 10 === 0 ? -0.12 : 0
    return rampDither(SEA_STONE, clamp01(0.78 - u * 0.45 - v * 0.2 + course), x, y)
  })
  // main wall
  p.rect(14, 38, 100, 34, (x, y, u, v) => {
    const course = y % 6 === 0 ? -0.18 : (x + Math.floor(y / 6) * 4) % 10 === 0 ? -0.12 : 0
    return rampDither(SEA_STONE, clamp01(0.8 - u * 0.4 - v * 0.15 + course), x, y)
  })
  // crenellations
  for (let x = 14; x < 114; x += 8) p.rect(x, 32, 5, 6, lit(SEA_STONE, 0.85, 0.4, 0.2))
  // two round bastions
  for (const [cx, base] of [[14, 0.85], [114, 0.5]] as const) {
    p.rect(cx - 12, 28, 24, 60, (x, y, u, v) => rampDither(SEA_STONE, clamp01(base + 0.1 - Math.abs(u - 0.35) * 0.6 - v * 0.15 + (y % 6 === 0 ? -0.15 : 0)), x, y))
    for (let x = cx - 12; x < cx + 12; x += 6) p.rect(x, 22, 4, 6, lit(SEA_STONE, base, 0.3, 0.2))
    p.ellipse(cx, 28, 12, 3, SEA_STONE[1]!)
  }
  // cannons poking out of embrasures
  for (const cx of [36, 56, 76, 96]) {
    p.rect(cx - 3, 50, 7, 6, SEA_STONE[0]!)
    p.rect(cx - 1, 52, 7, 3, IRON[2]!)
    p.set(cx + 5, 53, IRON[0]!)
  }
  // arched gate with a portcullis
  p.ellipse(64, 84, 12, 12, (x, y, u, v) => (v < 0 || true ? '#1a1c20' : null))
  p.rect(52, 84, 24, 28, '#1a1c20')
  for (let x = 54; x < 76; x += 4) p.line(x, 76, x, 111, IRON[2]!)
  for (let y = 80; y < 111; y += 5) p.line(53, y, 75, y, IRON[2]!)
  p.rect(48, 70, 32, 4, lit(SEA_STONE, 0.9, 0.3, 0.2))
  // a flag over the gatehouse
  p.line(64, 2, 64, 32, PLANK[1]!)
  p.poly([[65, 3], [84, 7], [65, 12]], (x, y, u, v) => (v < 0.5 ? '#2a5aa8' : '#e8e0c8'))
  p.rect(66, 6, 4, 2, GOLD[2]!)
  // cannonball stacks by the walls
  for (const [bx, by] of [[30, 106], [98, 106]] as const) {
    for (const [dx, dy] of [[0, 0], [3, 0], [6, 0], [1.5, -2.5], [4.5, -2.5], [3, -5]] as const) p.ellipse(bx + dx, by + dy, 1.6, 1.6, IRON[1]!)
  }
  // lamps
  for (const lx of [44, 84]) { p.rect(lx, 76, 2, 4, '#f4c860'); p.set(lx, 76, '#fff4c0') }
  p.outline(0.5)
  return p
}

/** A galleon being built on a slipway: half-planked hull, ribs showing, scaffolding round it. */
function shipOnStocks(): Paint {
  const p = new Paint(120, 76)
  // the stone slipway sloping toward the sea
  p.poly([[0, 74], [8, 62], [118, 66], [120, 74]], lit(SEA_STONE, 0.7, 0.3, 0.3))
  // keel blocks
  for (let x = 16; x < 104; x += 12) p.rect(x, 58, 6, 6, lit(TIMBER, 0.6, 0.3, 0.2))
  // hull: planked at the stern, bare ribs at the bow
  p.poly([[12, 30], [108, 26], [100, 50], [92, 58], [24, 58], [16, 48]], (x, y, u, v) => {
    if (x > 66) return null
    return rampDither(PLANK, clamp01(0.75 - v * 0.55 - u * 0.2 + (y % 3 === 0 ? -0.14 : 0)), x, y)
  })
  for (let x = 68; x < 106; x += 4) {
    const top = 27 + (x - 66) * 0.02
    const bottom = 58 - Math.max(0, (x - 92) * 0.8)
    p.line(x, top, x - 2, bottom, PLANK[2]!, 1)
  }
  p.line(66, 30, 108, 26, PLANK[3]!, 2)
  p.line(24, 58, 98, 56, PLANK[1]!, 2)
  // the stem post rising at the bow
  p.line(106, 26, 112, 8, PLANK[2]!, 2)
  // a raised stern castle, planked
  p.rect(12, 18, 22, 13, lit(PLANK, 0.75, 0.3, 0.2))
  for (const wx of [15, 21, 27]) { p.rect(wx, 23, 3, 2, '#f2c060'); p.set(wx, 23, '#fff0b0') }
  p.line(12, 20, 33, 20, GOLD[1]!)
  // scaffolding poles, ladders and walkways
  for (const x of [8, 40, 72, 104, 116]) p.line(x, 64, x, 14, TIMBER[2]!)
  for (const y of [22, 40]) p.line(8, y, 116, y - 2, TIMBER[3]!)
  for (let y = 44; y < 62; y += 3) p.line(42, y, 46, y, TIMBER[3]!)
  p.line(42, 42, 42, 62, TIMBER[2]!)
  p.line(46, 42, 46, 62, TIMBER[2]!)
  // a crane boom hoisting a plank
  p.line(116, 14, 92, 4, TIMBER[2]!, 2)
  p.line(94, 5, 94, 18, '#3a2a1a')
  p.rect(86, 18, 16, 2, PLANK[3]!)
  // sawdust and timber piles
  p.ellipse(56, 70, 6, 2, CREAM[2]!)
  for (let i = 0; i < 4; i++) p.rect(66, 66 - i * 2, 18 - i * 2, 2, PLANK[2 + (i % 2)]!)
  p.outline(0.5)
  return p
}

/** A brick dockside warehouse with a loading door, a hoist beam and crates. */
function warehouse(): Paint {
  const p = new Paint(96, 72)
  p.rect(4, 22, 88, 48, (x, y, u, v) => {
    const row = Math.floor(y / 3)
    const mortar = y % 3 === 0 || (x + (row % 2) * 3) % 6 === 0
    return mortar ? BRICK[0]! : rampDither(BRICK, clamp01(0.74 - u * 0.35 - v * 0.2), x, y)
  })
  // gabled slate roof
  p.poly([[0, 24], [48, 2], [96, 24]], (x, y, u, v) => rampDither(SHINGLE, clamp01(0.8 - u * 0.45 - v * 0.2 + (y % 3 === 0 ? -0.15 : 0)), x, y))
  for (let x = 1; x < 95; x++) p.set(x, 24, SHINGLE[0]!)
  // a hoist beam and pulley over the upper loading door
  p.rect(42, 10, 12, 12, '#1c140e')
  p.rect(43, 11, 10, 11, lit(PLANK, 0.6, 0.3, 0.2))
  p.line(48, 6, 48, 2, TIMBER[2]!)
  p.line(48, 6, 60, 6, TIMBER[2]!, 2)
  p.line(59, 7, 59, 26, '#c8a46a')
  p.rect(56, 26, 7, 6, lit(PLANK, 0.7, 0.3, 0.2))
  // big ground-floor doors and windows
  p.rect(36, 44, 24, 26, '#1c140e')
  p.rect(37, 45, 11, 25, lit(PLANK, 0.6, 0.3, 0.2))
  p.rect(49, 45, 10, 25, lit(PLANK, 0.5, 0.3, 0.2))
  p.line(37, 45, 47, 69, PLANK[1]!)
  p.line(49, 45, 58, 69, PLANK[1]!)
  for (const wx of [12, 72]) {
    p.ellipse(wx + 5, 40, 5, 3, '#2a2420')
    p.rect(wx, 40, 10, 12, '#2a2420')
    p.rect(wx + 1, 41, 8, 10, '#9ab4c4')
    p.line(wx + 5, 38, wx + 5, 50, '#2a2420')
  }
  // painted company name band
  p.rect(14, 28, 68, 5, CREAM[2]!)
  for (let x = 17; x < 80; x += 3) p.set(x, 30, x % 6 === 0 ? PAINT_RED[1]! : '#2a4a7c')
  // crates and sacks at the door
  for (const [cx, cy, s] of [[16, 62, 8], [24, 64, 6], [70, 63, 7], [78, 64, 6]] as const) {
    p.rect(cx, cy, s, s, lit(PLANK, 0.75, 0.3, 0.2))
    p.line(cx, cy, cx + s - 1, cy + s - 1, PLANK[1]!)
  }
  p.ellipse(88, 66, 4, 4, CREAM[1]!)
  p.outline(0.5)
  return p
}

export const eastSetpieceSprites: Record<string, PixelSprite> = {
  meadHall: spriteFrom([meadHall()], 1000),
  longship: spriteFrom([longship(0), longship(1)], 1300),
  giantThrone: spriteFrom([giantThrone()], 1000),
  baobab: spriteFrom([baobab(0), baobab(1)], 2100),
  giraffe: spriteFrom([giraffe(0), giraffe(0), giraffe(1)], 1400),
  zebra: spriteFrom([zebra(0), zebra(0), zebra(1)], 1200),
  elephant: spriteFrom([elephant(0), elephant(1)], 1100),
  saloon: spriteFrom([saloon()], 1000),
  sheriffOffice: spriteFrom([sheriffOffice()], 1000),
  waterTower: spriteFrom([waterTower()], 1000),
  harborFort: spriteFrom([harborFort()], 1000),
  shipOnStocks: spriteFrom([shipOnStocks()], 1000),
  warehouse: spriteFrom([warehouse()], 1000)
}
