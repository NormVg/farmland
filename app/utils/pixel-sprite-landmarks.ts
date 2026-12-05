/**
 * Landmark art, painted in code with pixel-paint: the dragon's den, the
 * dragon, the phoenix, the princess and her tower, the waterfalls and the
 * lava fall. Every piece is a natural silhouette (no boxed backgrounds) lit
 * from the top left, so it sits in the world instead of on top of it.
 *
 * Art is painted at 16 px per tile and exported at 2x.
 */
import { Paint, bayer, mix, noise, rampDither, shade, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

type Ramp = readonly Hex[]

const RED_ROCK: Ramp = ['#251014', '#3d1719', '#56211e', '#723024', '#8d412b', '#a85634', '#c07146', '#d6905c']
const BASALT: Ramp = ['#141216', '#1f1b21', '#2c262c', '#3b3338', '#4c4246', '#5f5457', '#776a6a']
const GREY_ROCK: Ramp = ['#2a2c33', '#3a3d45', '#4c5059', '#61666e', '#787d84', '#90959a', '#aab0b2']
const ICE_ROCK: Ramp = ['#2c3a4c', '#3e5167', '#566e86', '#7090a6', '#8fb0c4', '#b4d0de', '#dceef4']
const MOSS: Ramp = ['#2e4a26', '#3f6430', '#55803c', '#6f9c48']
const SNOW: Ramp = ['#9fb6c8', '#c4d6e2', '#e2edf3', '#f7fbfd']

/**
 * A lumpy rock mass: an ellipse with a noisy rim, lit from the top left,
 * with strata cracks. `top` > 0 gives it a flatter, lit crown.
 */
function rockMass(
  p: Paint,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rock: Ramp,
  seed: number,
  opts: { light?: number; cracks?: boolean } = {}
): void {
  const light = opts.light ?? 0
  for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) {
    for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const ang = Math.atan2(v, u)
      const rim = 1 + (smooth(Math.cos(ang) * 2.2 + seed, Math.sin(ang) * 2.2, seed) - 0.5) * 0.35
      const d = Math.sqrt(u * u + v * v)
      if (d > rim) continue
      // Lambert-ish: a dome normal against a top-left light.
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d / rim) ** 2))
      let l = 0.34 + (-u * 0.35 - v * 0.45) * (1 - nz * 0.4) + nz * 0.22 + light
      l += (smooth(x / 3.5, y / 2.5, seed + 9) - 0.5) * 0.25
      if (opts.cracks !== false && smooth(x / 6, y / 1.6, seed + 3) > 0.72) l -= 0.3
      p.set(x, y, rampDither(rock, l, x, y))
    }
  }
}

/** Moss or snow settled on the lit tops of whatever is painted. */
function settle(p: Paint, cover: Ramp, seed: number, amount: number, rock: Ramp): void {
  const rockSet = new Set(rock)
  const out: Array<[number, number, Hex]> = []
  for (let y = 1; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const c = p.get(x, y)
      if (!c || !rockSet.has(c)) continue
      // Only on upward-facing ground: open above within two pixels, or bright.
      const exposed = !p.solid(x, y - 1) || !p.solid(x, y - 2)
      const bright = rock.indexOf(c) >= rock.length - 3
      if ((exposed || bright) && smooth(x / 4, y / 3, seed) < amount) {
        out.push([x, y, rampDither(cover, 0.4 + (exposed ? 0.4 : 0) - noise(x, y, seed) * 0.3, x, y)])
      }
    }
  }
  for (const [x, y, c] of out) p.set(x, y, c)
}

/** A curve of tapered disks: tails, necks, horns. */
function strand(
  p: Paint,
  pts: ReadonlyArray<readonly [number, number]>,
  w0: number,
  w1: number,
  color: (t: number, x: number, y: number, side: number) => Hex
): void {
  const steps = 60
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // Catmull-Rom through the points.
    const s = t * (pts.length - 1)
    const k = Math.min(pts.length - 2, Math.floor(s))
    const f = s - k
    const p0 = pts[Math.max(0, k - 1)]!
    const p1 = pts[k]!
    const p2 = pts[k + 1]!
    const p3 = pts[Math.min(pts.length - 1, k + 2)]!
    const cr = (a: number, b: number, c: number, d: number): number =>
      0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f)
    const x = cr(p0[0], p1[0], p2[0], p3[0])
    const y = cr(p0[1], p1[1], p2[1], p3[1])
    const r = (w0 + (w1 - w0) * t) / 2
    p.ellipse(x, y, Math.max(0.5, r), Math.max(0.5, r), (px, py, _u, v) => color(t, px, py, v))
  }
}

/** A short-lived flame tongue, for fires, eyes and lava. */
function flame(p: Paint, x: number, y: number, h: number, w: number, seed: number): void {
  const FIRE: Ramp = ['#9c1f12', '#d4421b', '#f2762a', '#ffad3b', '#ffe07a', '#fff6c8']
  for (let yy = 0; yy < h; yy++) {
    const t = yy / h
    const half = (w / 2) * Math.sin(Math.PI * (0.15 + t * 0.85)) * (1 - t * 0.35)
    const sway = Math.sin(t * 5 + seed) * t * 1.4
    for (let xx = -Math.ceil(half); xx <= Math.ceil(half); xx++) {
      const e = Math.abs(xx) / Math.max(0.5, half)
      if (e > 1) continue
      const heat = (1 - e) * 0.7 + t * 0.3
      p.set(x + xx + sway, y - h + yy, rampDither(FIRE, heat + 0.1, x + xx, yy))
    }
  }
}

/* ------------------------------------------------------------------ */
/* The dragon's den: a craggy red-rock tor with a burning cave mouth    */
/* ------------------------------------------------------------------ */

function denFrame(phase: number): Paint {
  const W = 96
  const H = 64
  const p = new Paint(W, H)
  // The tor: back peaks first, then the flanks, then the face around the mouth.
  rockMass(p, 30, 22, 17, 18, RED_ROCK, 11, { light: 0.05 })
  rockMass(p, 66, 18, 19, 17, RED_ROCK, 12, { light: 0.1 })
  rockMass(p, 48, 12, 12, 11, RED_ROCK, 13, { light: 0.18 })
  rockMass(p, 14, 42, 13, 17, RED_ROCK, 14)
  rockMass(p, 82, 42, 13, 17, RED_ROCK, 15)
  rockMass(p, 48, 38, 26, 22, RED_ROCK, 16, { light: -0.05 })
  // Two spires breaking the skyline.
  p.poly([[58, 14], [63, -1], [66, 2], [69, 14]], (x, y, u) => rampDither(RED_ROCK, 0.75 - u * 0.5 - (y / 20) * 0.1, x, y))
  p.poly([[22, 16], [25, 3], [29, 6], [33, 17]], (x, y, u) => rampDither(RED_ROCK, 0.7 - u * 0.5, x, y))
  settle(p, MOSS, 4, 0.3, RED_ROCK)

  // The mouth: a tall arch, black at the back and glowing at the floor.
  const mx = 48
  const top = 26
  const bottom = 60
  const EMBER: Ramp = ['#0b0608', '#1d0b0b', '#3a1110', '#6a1c12', '#a8331a', '#e2622a', '#ffa64a']
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / (bottom - top)
    const half = 12 * Math.sqrt(Math.min(1, t * 2.2)) * (1 - Math.max(0, t - 0.92) * 2)
    for (let x = Math.floor(mx - half); x <= Math.ceil(mx + half); x++) {
      const e = Math.abs(x + 0.5 - mx) / Math.max(1, half)
      const glow = Math.max(0, t - 0.45) * 1.7 * (1 - e * 0.7) * (0.85 + 0.15 * Math.sin(phase * 1.7 + x * 0.4))
      p.set(x, y, rampDither(EMBER, glow, x, y))
    }
  }
  // Arch stones and fangs of rock hanging over the opening.
  for (let a = 0; a <= 20; a++) {
    const ang = Math.PI * (a / 20)
    const x = mx - Math.cos(ang) * 13.5
    const y = top + 9 - Math.sin(ang) * 10
    p.ellipse(x, y, 1.6, 1.6, rampDither(RED_ROCK, 0.85 - a / 60, Math.round(x), Math.round(y)))
  }
  for (const [fx, fl] of [[41, 6], [46, 4], [51, 5], [55, 6]] as const) {
    p.poly([[fx - 1.5, top + 1], [fx + 1.5, top + 1], [fx, top + 1 + fl]], (x, y) => rampDither(RED_ROCK, 0.55 - (y - top) / 20, x, y))
  }
  // Gold spilling out of the dark, coins glinting.
  const GOLD: Ramp = ['#6b4513', '#a8701c', '#d9a52c', '#f5d35a', '#fff3a8']
  p.ellipse(mx + 1, bottom - 1, 9, 3, (x, y, u, v) => rampDither(GOLD, 0.65 - v * 0.3 - u * 0.15 + (noise(x, y, 3) - 0.5) * 0.4, x, y))
  for (let i = 0; i < 6; i++) {
    const gx = mx - 6 + ((i * 37 + phase * 5) % 14)
    p.set(gx, bottom - 2 - (i % 2), '#fff8d0')
  }
  // Ember eyes deep in the dark, opening on alternate frames.
  if (phase % 4 !== 3) {
    p.set(mx - 3, top + 12, '#ffd36a')
    p.set(mx + 3, top + 12, '#ffd36a')
    p.set(mx - 3, top + 13, '#ff7a2a')
    p.set(mx + 3, top + 13, '#ff7a2a')
  }

  // Talus at the foot, bones, and claw scars on the face.
  rockMass(p, 20, 59, 6, 4, RED_ROCK, 21)
  rockMass(p, 77, 59, 7, 4, RED_ROCK, 22)
  rockMass(p, 30, 61, 3, 2, RED_ROCK, 23)
  rockMass(p, 68, 61, 3, 2, RED_ROCK, 24)
  for (let k = 0; k < 3; k++) p.line(70 + k * 3, 30, 66 + k * 3, 40, shade(RED_ROCK[1]!, 0.9))
  const BONE = '#e8dcc0'
  const BONE_SHADE = '#b3a587'
  // A horned skull on the left talus, ribs on the right.
  p.ellipse(19, 55, 3, 2.5, (x, y, _u, v) => (v > 0.3 ? BONE_SHADE : BONE))
  p.set(18, 55, '#2a1a12')
  p.set(20, 55, '#2a1a12')
  p.line(16, 54, 13, 51, BONE)
  p.line(22, 54, 25, 51, BONE)
  for (let r = 0; r < 4; r++) p.line(74 + r * 2, 55, 75 + r * 2, 58, r % 2 ? BONE_SHADE : BONE)
  p.line(73, 55, 81, 55, BONE)

  p.outline(0.42)

  // Smoke curling from a vent on the crown, drawn after the outline.
  for (let i = 0; i < 4; i++) {
    const t = ((phase + i) % 4) / 4
    const sx = 48 + Math.sin(t * 6 + i) * 2
    const sy = 6 - t * 6
    p.ellipse(sx, sy, 1.5 + t * 1.5, 1.2 + t, (x, y) => (bayer(x, y) < 0.7 - t * 0.4 ? mix('#8a7f7c', '#c9c0bb', t) : null))
  }
  return p
}

export const dragonDenSprite: PixelSprite = spriteFrom([denFrame(0), denFrame(1), denFrame(2), denFrame(3)], 260)

/* ------------------------------------------------------------------ */
/* The dragon                                                          */
/* ------------------------------------------------------------------ */

const SCALE: Ramp = ['#1c0a10', '#35101a', '#551722', '#7a1f28', '#a12d2e', '#c84a3a', '#e5724f']
const BELLY: Ramp = ['#7a4a1c', '#b0742a', '#d9a442', '#f2cf72']
const MEMBRANE: Ramp = ['#2a0c14', '#46131f', '#651c27', '#8a2a30', '#b0463c']
const HORN: Ramp = ['#4a3a2a', '#7a6548', '#b09a72', '#ddd0aa']

function dragonFrame(phase: number): Paint {
  const W = 96
  const H = 64
  const p = new Paint(W, H)
  const breathe = phase % 2 === 1 ? 1 : 0
  const wingLift = [0, 1, 2, 1][phase % 4]!
  const tailSway = [0, 1, 0, -1][phase % 4]!

  // Far wing (behind the body), darker.
  p.poly(
    [[58, 26], [66, 4 - wingLift], [76, 0 - wingLift], [92, 10 - wingLift], [86, 18], [80, 16], [76, 24], [70, 22], [64, 30]],
    (x, y, u, v) => rampDither(MEMBRANE, 0.25 + u * 0.15 - v * 0.1, x, y)
  )
  // Tail: from the haunch, sweeping round the front.
  strand(
    p,
    [[72, 44], [84, 52], [80, 60], [62, 61], [44, 60 + tailSway], [30, 58 + tailSway], [22, 54 + tailSway]],
    10,
    2,
    (t, x, y, side) => (side > 0.45 && t < 0.85 ? rampDither(BELLY, 0.5 - t * 0.2, x, y) : rampDither(SCALE, 0.55 - side * 0.35 - t * 0.1, x, y))
  )
  // Tail spade.
  p.poly([[23, 54 + tailSway], [17, 50 + tailSway], [15, 56 + tailSway], [20, 57 + tailSway]], (x, y) => rampDither(SCALE, 0.6, x, y))

  // Hind leg and body.
  p.ellipse(68, 45, 10, 11, (x, y, u, v) => rampDither(SCALE, 0.55 - u * 0.25 - v * 0.3, x, y))
  p.ellipse(56, 40 - breathe, 19, 13, (x, y, u, v) => {
    // A pale chest on the front of the body only.
    if (u < -0.35 && v > -0.2 && u * u + (v - 0.3) ** 2 < 0.75) return rampDither(BELLY, 0.65 - v * 0.3, x, y)
    // Scale texture: a diamond lattice catching light.
    const scale = ((x + y) % 4 === 0 || (x - y + 64) % 4 === 0) ? -0.08 : 0
    return rampDither(SCALE, 0.58 - u * 0.2 - v * 0.35 + scale + (smooth(x / 2, y / 2, 4) - 0.5) * 0.15, x, y)
  })
  // Chest plates.
  for (let k = 0; k < 4; k++) p.line(39, 37 + k * 3 - breathe, 44, 37 + k * 3 - breathe, BELLY[1]!)
  // Hind foot and front legs with claws.
  p.ellipse(70, 56, 7, 3, (x, y, u) => rampDither(SCALE, 0.45 - u * 0.2, x, y))
  for (const [lx, ly] of [[43, 45], [51, 47]] as const) {
    p.poly([[lx - 3, ly], [lx + 4, ly], [lx + 3, ly + 10], [lx - 2, ly + 10]], (x, y, u) => rampDither(SCALE, 0.62 - u * 0.4, x, y))
    p.ellipse(lx + 0.5, ly + 10, 4, 2, (x, y) => rampDither(SCALE, 0.5, x, y))
  }
  for (const cx of [41, 43, 45, 48, 50, 52, 64, 67, 70]) p.set(cx, cx > 60 ? 59 : 59, HORN[3]!)

  // Neck: an S rising to the head.
  strand(
    p,
    [[48, 34 - breathe], [40, 26], [34, 18], [30, 12]],
    11,
    7,
    (t, x, y, side) => (side > 0.78 ? rampDither(BELLY, 0.7 - t * 0.2, x, y) : rampDither(SCALE, 0.62 - side * 0.3 + t * 0.1, x, y))
  )
  // Throat plates across the belly stripe.
  for (let k = 0; k < 5; k++) p.set(39 - k * 2, 31 - k * 4, BELLY[0]!)
  // Spines down the neck and back.
  const spines: Array<[number, number]> = [[33, 9], [37, 14], [41, 20], [46, 25], [53, 27 - breathe], [60, 27 - breathe], [67, 30], [74, 35]]
  for (const [sx, sy] of spines) p.poly([[sx - 2, sy + 2], [sx + 1, sy - 3], [sx + 2, sy + 2]], (x, y) => rampDither(HORN, 0.45 - (y - sy) * 0.05, x, y))

  // Head: skull, snout, jaw.
  p.ellipse(27, 11, 7, 5.5, (x, y, u, v) => rampDither(SCALE, 0.68 - u * 0.2 - v * 0.35, x, y))
  p.poly([[23, 7], [10, 10], [9, 14], [24, 16]], (x, y, _u, v) => rampDither(SCALE, 0.7 - v * 0.45, x, y))
  p.poly([[22, 15], [11, 15], [12, 18], [24, 18]], (x, y) => rampDither(SCALE, 0.38, x, y))
  // Teeth, nostril, brow and a burning eye.
  p.set(13, 15, '#f4ecd4')
  p.set(16, 15, '#f4ecd4')
  p.set(19, 15, '#f4ecd4')
  p.set(10, 11, '#1a0608')
  p.line(21, 8, 26, 7, SCALE[1]!)
  p.set(24, 9, '#ffd84a')
  p.set(25, 9, '#ff9a2a')
  // Swept-back horns.
  strand(p, [[28, 7], [33, 3], [39, 1], [43, 2]], 3, 1, (t, x, y) => rampDither(HORN, 0.8 - t * 0.4, x, y))
  strand(p, [[25, 6], [28, 1], [32, -1]], 2.5, 1, (t, x, y) => rampDither(HORN, 0.7 - t * 0.3, x, y))
  // Jaw frill.
  p.poly([[30, 14], [36, 13], [33, 18]], (x, y) => rampDither(MEMBRANE, 0.5, x, y))

  // Near wing: folded but half raised, finger bones fanning from the shoulder.
  const shoulder: [number, number] = [52, 28 - breathe]
  const tips: Array<[number, number]> = [[60, 2 - wingLift], [72, 0 - wingLift], [84, 8 - wingLift], [88, 20 - wingLift]]
  p.poly(
    [shoulder, ...tips, [82, 24], [76, 22], [72, 30], [66, 28], [60, 34]],
    (x, y, u, v) => rampDither(MEMBRANE, 0.55 + (1 - u) * 0.2 - v * 0.25 + (smooth(x / 3, y / 3, 8) - 0.5) * 0.15, x, y)
  )
  // Scalloped trailing edge: bite arcs out between the fingers.
  const membrane = new Set(MEMBRANE)
  const bites: Array<[number, number, number]> = [[74, 26, 3], [82, 24, 2.6], [87, 21, 2.2]]
  for (const [bx, by, br] of bites) {
    for (let y = Math.floor(by + 1 - br); y <= by + 1 + br; y++) for (let x = Math.floor(bx - br); x <= bx + br; x++) {
      const c = p.get(x, y)
      if (c && membrane.has(c) && (x - bx) ** 2 + ((y - by - 1) / 0.8) ** 2 <= br * br) p.set(x, y, null)
    }
  }
  for (const [tx, ty] of tips) p.line(shoulder[0], shoulder[1], tx, ty, (x, y, t) => rampDither(SCALE, 0.5 - t * 0.15, x, y), 2)
  for (const [tx, ty] of tips) p.set(tx, ty - 1, HORN[2]!)
  p.line(shoulder[0], shoulder[1], 56, 0 - wingLift, SCALE[5]!)
  p.set(56, -1 - wingLift, HORN[3]!)

  p.outline(0.4)

  // Smoke from the nostril on the exhale.
  if (phase >= 2) {
    const t = phase - 2
    p.ellipse(7 - t * 2, 9 - t * 2, 1.5 + t, 1.2 + t * 0.6, (x, y) => (bayer(x, y) < 0.6 ? '#9b8f8a' : null))
  }
  return p
}

export const dragonSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(dragonFrame), 420)

/* ------------------------------------------------------------------ */
/* The phoenix                                                         */
/* ------------------------------------------------------------------ */

const PLUME: Ramp = ['#5c0f1a', '#9a1c1c', '#d43a1c', '#f2701f', '#ffa632', '#ffd659', '#fff4b8']

function phoenixFrame(phase: number): Paint {
  const p = new Paint(56, 54)
  const lift = [0, 1, 2, 1][phase]!
  const cx = 28
  // Perch: a charred crag with embers in the cracks.
  rockMass(p, cx, 50, 12, 4, BASALT, 31, { light: 0.05 })
  for (let i = 0; i < 6; i++) p.set(cx - 9 + i * 3.5, 50 + (i % 2), i % 2 ? '#ff7a2a' : '#ffb24a')

  // Tail: five long plumes falling past the perch, each ending in a curl.
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * 3.4
    const wave = Math.sin(phase * 1.5 + i * 1.3) * 1.2
    const curl = off >= 0 ? 1 : -1
    strand(
      p,
      [[cx + off * 0.25, 34], [cx + off * 0.8, 40], [cx + off * 1.4 + wave, 46], [cx + off * 1.7 + wave + curl * 3, 52], [cx + off * 1.7 + wave + curl * 5, 49]],
      4,
      1.2,
      (t, x, y) => rampDither(PLUME, 0.88 - t * 0.7, x, y)
    )
  }
  // Wings: seven flight feathers each, fanned from the shoulder.
  for (const dir of [-1, 1]) {
    const sx = cx + dir * 5
    const sy = 24
    for (let f = 4; f >= 0; f--) {
      const t = f / 4
      const ang = (-1.25 + t * 1.35) - lift * 0.05 * (1 - t)
      const len = 22 - t * 6
      const tipX = sx + dir * Math.cos(ang) * len
      const tipY = sy + Math.sin(ang) * len
      const midX = sx + dir * Math.cos(ang - 0.15) * len * 0.55
      const midY = sy + Math.sin(ang - 0.15) * len * 0.55
      const tone = f % 2 === 0 ? 0 : -0.08
      strand(p, [[sx, sy], [midX, midY], [tipX, tipY]], 7.5, 2.5, (s2, x, y) => rampDither(PLUME, 0.5 + (1 - s2) * 0.32 + tone - t * 0.12, x, y))
    }
    // Shoulder coverts: a bright cap where the feathers meet.
    p.ellipse(sx + dir * 3, sy - 2 - lift * 0.4, 5.5, 4.5, (x, y, _u, v) => rampDither(PLUME, 0.82 - v * 0.2, x, y))
  }
  // Body and breast.
  p.ellipse(cx, 30, 6.5, 9.5, (x, y, u, v) => rampDither(PLUME, 0.68 - Math.abs(u) * 0.25 - v * 0.18, x, y))
  p.ellipse(cx, 27, 3.5, 5.5, (x, y, _u, v) => rampDither(PLUME, 0.95 - v * 0.12, x, y))
  // Short legs gripping the perch.
  p.line(cx - 2, 39, cx - 2, 46, '#5a2a14')
  p.line(cx + 2, 39, cx + 2, 46, '#5a2a14')
  p.line(cx - 4, 46, cx - 1, 46, '#3a1a0c')
  p.line(cx + 1, 46, cx + 4, 46, '#3a1a0c')
  // Neck and head held high, beak to the left.
  strand(p, [[cx, 24], [cx - 1, 18], [cx - 1, 13]], 7, 5.5, (t, x, y) => rampDither(PLUME, 0.78 + t * 0.1, x, y))
  p.ellipse(cx - 1, 12, 4, 3.6, (x, y, u, v) => rampDither(PLUME, 0.6 - u * 0.15 - v * 0.2, x, y))
  p.poly([[cx - 4.5, 11], [cx - 9, 13], [cx - 4.5, 14.5]], (x, y) => rampDither(['#6a4a1a', '#c9962e', '#f2d05a'], 0.8 - (y - 11) * 0.2, x, y))
  p.set(cx - 2, 11, '#2a0a06')
  p.set(cx - 2, 10, '#fff4b8')
  // Crest: flame plumes streaming up and back, flickering.
  for (let k = 0; k < 4; k++) {
    const h = 6 + ((phase + k) % 3) + (k === 1 ? 2 : 0)
    strand(p, [[cx + k - 1, 9], [cx + 2 + k * 1.6, 9 - h * 0.6], [cx + 4 + k * 2.4, 9 - h]], 3, 1.2, (t, x, y) => rampDither(PLUME, 0.65 + t * 0.35, x, y))
  }
  p.outline(0.6)
  // Sparks rising off the wings.
  for (let i = 0; i < 6; i++) {
    const t = ((phase + i * 0.7) % 4) / 4
    const sx = cx + (i % 2 ? 1 : -1) * (10 + (i * 5) % 12)
    p.set(sx + Math.sin(t * 6), 20 - t * 18, t < 0.5 ? '#fff4b8' : '#ffa632')
  }
  return p
}

export const phoenixSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(phoenixFrame), 160)

/* Re-exported for the remaining sections. */
export { BASALT, GREY_ROCK, ICE_ROCK, MOSS, RED_ROCK, SNOW, flame, rockMass, settle, strand }

/* ------------------------------------------------------------------ */
/* Falls: water, ice and lava pouring over real rock                    */
/* ------------------------------------------------------------------ */

const WATER: Ramp = ['#1d4f7a', '#2a6a9a', '#3f86b6', '#62a7cf', '#8fc8e2', '#c4e6f2', '#f2fbff']
const ICE: Ramp = ['#3d6a8a', '#5a8fb0', '#7fb2cc', '#a6d0e2', '#cde7f1', '#eef8fc', '#ffffff']
const LAVA: Ramp = ['#5c1408', '#9a2410', '#d4421b', '#f2762a', '#ffad3b', '#ffe07a', '#fff6c8']

/**
 * A falling sheet between x0 and x1 from y0 to y1: vertical streaks that
 * scroll with `phase`, bright at the lip, a churning splash at the foot.
 */
function cascade(p: Paint, x0: number, x1: number, y0: number, y1: number, ramp: Ramp, phase: number, seed: number): void {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / Math.max(1, y1 - y0)
    // The sheet narrows a touch as it falls, edges ragged.
    const inset = Math.round(t * 1.2)
    for (let x = x0 + inset; x <= x1 - inset; x++) {
      const streak = smooth(x * 0.9 + seed, (y - phase * 3) / 3.5, seed)
      let l = 0.45 + streak * 0.45 - t * 0.1
      if (y - y0 < 2) l = 0.92
      if (x === x0 + inset || x === x1 - inset) l -= 0.25
      p.set(x, y, rampDither(ramp, l, x, y + phase))
    }
  }
}

/** Foam and spray where a cascade lands. */
function splash(p: Paint, cx: number, cy: number, rx: number, ramp: Ramp, phase: number): void {
  p.ellipse(cx, cy, rx, rx * 0.42, (x, y, u, v) => rampDither(ramp, 0.55 + (1 - Math.abs(u)) * 0.3 - v * 0.15 + (noise(x, y, phase) - 0.5) * 0.3, x, y))
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI + phase * 0.6
    const r = rx * (0.7 + ((i * 13 + phase * 7) % 10) / 25)
    p.set(cx + Math.cos(a) * r, cy - Math.abs(Math.sin(a)) * r * 0.55 - 1, ramp[ramp.length - 1]!)
  }
}

/** The river waterfall: a mossy ledge across the stream, 5 tiles wide. */
function waterfallFrame(phase: number): Paint {
  const p = new Paint(80, 34)
  // The ledge: a row of boulders spanning the bank, the river cut through it.
  for (let i = 0; i < 7; i++) {
    const bx = 4 + i * 12 + (i % 2) * 2
    if (bx > 14 && bx < 34) continue
    rockMass(p, bx, 16 + (i % 2) * 2, 7, 9, GREY_ROCK, 40 + i)
  }
  rockMass(p, 13, 14, 5, 7, GREY_ROCK, 50)
  rockMass(p, 35, 14, 5, 7, GREY_ROCK, 51)
  settle(p, MOSS, 6, 0.55, GREY_ROCK)
  // The fall, lined up with the river tile (art x 16-31).
  cascade(p, 17, 30, 4, 27, WATER, phase, 3)
  // Lip of glassy water over the top.
  p.ellipse(23.5, 5, 7.5, 2, (x, y) => rampDither(WATER, 0.75, x, y))
  splash(p, 23.5, 28, 9, WATER, phase)
  p.outline(0.5)
  // Spray drifting off the foam.
  for (let i = 0; i < 5; i++) p.set(15 + ((i * 7 + phase * 3) % 18), 22 - ((i * 5 + phase * 2) % 8), '#e6f6ff')
  return p
}

export const waterfallSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(waterfallFrame), 140)

/** The frozen falls: an ice curtain spilling south off the river between two pillars. */
function frozenFallsFrame(phase: number): Paint {
  const W = 48
  const H = 64
  const p = new Paint(W, H)
  // The lip: snowy rock across the top, joining the cliff pillars either side.
  rockMass(p, 6, 10, 7, 10, ICE_ROCK, 61)
  rockMass(p, 42, 10, 7, 10, ICE_ROCK, 62)
  rockMass(p, 24, 6, 18, 6, ICE_ROCK, 63, { light: 0.1 })
  // The curtain: frozen columns with a thin live stream down the middle.
  for (let c = 0; c < 9; c++) {
    const x = 9 + c * 3.4
    const len = 36 + ((c * 7) % 9) - Math.abs(c - 4) * 1.5
    for (let y = 8; y < 8 + len; y++) {
      const t = (y - 8) / len
      const w = 1.8 * (1 - t * t)
      for (let dx = -Math.ceil(w); dx <= Math.ceil(w); dx++) {
        if (Math.abs(dx) > w) continue
        const l = 0.75 - Math.abs(dx) / (w + 0.5) * 0.35 + (c % 2 ? -0.1 : 0.05) - t * 0.15
        p.set(x + dx, y, rampDither(ICE, l, Math.round(x + dx), y))
      }
    }
  }
  cascade(p, 21, 26, 10, 48, WATER, phase, 9)
  // The frozen plunge pool, cracked, with snow drifted round the rim.
  p.ellipse(24, 54, 20, 8, (x, y, u, v) => {
    const crack = Math.abs(smooth(x / 3, y / 2, 70) - 0.5) < 0.04
    return rampDither(ICE, crack ? 0.35 : 0.7 - v * 0.2 + u * 0.05, x, y)
  })
  splash(p, 24, 50, 5, ICE, phase)
  for (const [sx, sy] of [[6, 57], [43, 56], [12, 61], [37, 61]] as const) {
    p.ellipse(sx, sy, 5, 2.5, (x, y, _u, v) => rampDither(SNOW, 0.8 - v * 0.3, x, y))
  }
  settle(p, SNOW, 5, 0.75, ICE_ROCK)
  p.outline(0.55)
  // Glints on the ice.
  for (let i = 0; i < 4; i++) p.set(12 + ((i * 11 + phase * 5) % 26), 18 + ((i * 9) % 26), '#ffffff')
  return p
}

export const frozenFallsSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(frozenFallsFrame), 200)

/** A lava fall: a basalt crag spilling molten rock into its pool. */
function lavaFallFrame(phase: number): Paint {
  const p = new Paint(32, 44)
  rockMass(p, 16, 18, 13, 17, BASALT, 81, { light: 0.05 })
  rockMass(p, 8, 30, 7, 9, BASALT, 82)
  rockMass(p, 25, 31, 7, 8, BASALT, 83)
  // Glowing veins in the rock.
  p.map((x, y, c) => (Math.abs(smooth(x / 3, y / 4, 84) - 0.5) < 0.035 && y > 6 ? rampDither(LAVA, 0.45, x, y) : c))
  // The tongue of lava pouring from a cleft near the top.
  cascade(p, 13, 19, 6, 38, LAVA, phase, 5)
  p.ellipse(16, 6, 4, 2, (x, y) => rampDither(LAVA, 0.9, x, y))
  splash(p, 16, 39, 8, LAVA, phase)
  p.outline(0.45)
  // Embers spitting from the splash.
  for (let i = 0; i < 4; i++) {
    const t = ((phase + i) % 4) / 4
    p.set(10 + i * 4, 37 - t * 10, t < 0.5 ? '#ffe07a' : '#ff7a2a')
  }
  return p
}

export const lavaFallSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(lavaFallFrame), 150)

/* ------------------------------------------------------------------ */
/* The princess tower and the princess                                  */
/* ------------------------------------------------------------------ */

const STONE: Ramp = ['#3a3540', '#514a56', '#6a626c', '#857c84', '#a1979c', '#bdb3b4', '#d8d0cc']
const SLATE: Ramp = ['#25233f', '#353362', '#47478a', '#5d63ad', '#7d86c8', '#a4addd']
const IVY: Ramp = ['#1f3a22', '#2d5430', '#3f7040', '#58904f']

/** Where the princess appears, as fractions of the tower sprite (for the renderer). */
export const PRINCESS_WINDOW = { x: 0.5, top: 0.33 }

function towerFrame(phase: number): Paint {
  const W = 48
  const H = 96
  const p = new Paint(W, H)
  const cx = 24
  // Rocky outcrop the tower stands on.
  rockMass(p, cx, 88, 21, 8, GREY_ROCK, 91)
  settle(p, MOSS, 7, 0.5, GREY_ROCK)
  // The shaft: a slightly tapering cylinder of coursed stone.
  const shaftTop = 30
  const shaftBottom = 86
  for (let y = shaftTop; y <= shaftBottom; y++) {
    const t = (y - shaftTop) / (shaftBottom - shaftTop)
    const half = 9 + t * 2
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
      const u = (x + 0.5 - cx) / half
      if (Math.abs(u) > 1) continue
      // Cylinder lighting from the left, courses every 4 rows, staggered joints.
      let l = 0.62 - u * 0.38 - Math.abs(u) ** 3 * 0.2
      const course = Math.floor((y - shaftTop) / 4)
      if ((y - shaftTop) % 4 === 0) l -= 0.18
      else if ((Math.round((u + 1) * 6) + course) % 4 === 0 && (y - shaftTop) % 4 === 2) l -= 0.12
      l += (noise(x, y, 92) - 0.5) * 0.1
      p.set(x, y, rampDither(STONE, l, x, y))
    }
  }
  // A belt course and a corbelled gallery under the balcony.
  p.rect(cx - 12, 46, 25, 2, (x, y, u) => rampDither(STONE, 0.8 - u * 0.5, x, y))
  for (let k = 0; k < 6; k++) p.rect(cx - 11 + k * 4, 48, 2, 2, (x, y) => rampDither(STONE, 0.5, x, y))
  // The princess's window: tall, arched, warmly lit, with a little balcony.
  const wy = 32
  p.rect(cx - 4, wy + 3, 9, 11, (x, y) => rampDither(['#3a1f14', '#7a3a1c', '#d0802e', '#ffc865'], 0.75 - (y - wy) / 30, x, y))
  p.ellipse(cx + 0.5, wy + 3, 4.5, 3, (x, y) => (y <= wy + 3 ? rampDither(['#7a3a1c', '#d0802e', '#ffc865'], 0.9, x, y) : null))
  p.line(cx + 0.5, wy + 1, cx + 0.5, wy + 13, '#4a2a1a')
  p.line(cx - 4, wy + 8, cx + 5, wy + 8, '#4a2a1a')
  // Balcony: a stone ledge with a rail.
  p.rect(cx - 7, wy + 14, 15, 2, (x, y, u) => rampDither(STONE, 0.85 - u * 0.4, x, y))
  for (let k = 0; k < 5; k++) p.rect(cx - 6 + k * 3, wy + 11, 1, 3, STONE[5]!)
  p.line(cx - 7, wy + 11, cx + 7, wy + 11, STONE[6]!)
  // Arrow slits and the door at the foot.
  for (const sy of [56, 68]) p.rect(cx - 1 + (sy === 68 ? 3 : -3), sy, 2, 5, '#1d1820')
  p.ellipse(cx, 80, 4, 4, (x, y) => (y >= 77 ? rampDither(['#2a170e', '#4a2a16', '#6a3e20'], 0.5 + (x % 2) * 0.2, x, y) : null))
  p.rect(cx - 4, 80, 8, 6, (x, y) => rampDither(['#2a170e', '#4a2a16', '#6a3e20'], 0.5 + (x % 2) * 0.25, x, y))
  p.set(cx + 2, 82, '#d9b45a')
  // Ivy climbing the shady side.
  for (let i = 0; i < 70; i++) {
    const x = cx + 4 + Math.floor(noise(i, 1, 93) * 8)
    const y = 52 + Math.floor(noise(i, 2, 93) * 34)
    if (smooth(x / 3, y / 5, 94) > 0.45 && p.get(x, y)) p.set(x, y, IVY[Math.floor(noise(i, 3, 93) * 4)]!)
  }
  // Roof: a tall slate cone with a little overhang, gold finial and pennant.
  const roofBase = 31
  const roofTip = 4
  for (let y = roofTip; y <= roofBase; y++) {
    const t = (y - roofTip) / (roofBase - roofTip)
    const half = 1 + t * 12.5
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
      const u = (x + 0.5 - cx) / half
      if (Math.abs(u) > 1) continue
      let l = 0.62 - u * 0.4
      if ((y + Math.floor((u + 1) * 5)) % 3 === 0) l -= 0.12
      p.set(x, y, rampDither(SLATE, l, x, y))
    }
  }
  p.rect(cx - 13, roofBase, 27, 2, (x, y, u) => rampDither(SLATE, 0.35 - u * 0.2, x, y))
  // Dormer window on the roof.
  p.rect(cx - 2, 20, 4, 4, '#ffc865')
  p.poly([[cx - 3, 20], [cx, 16], [cx + 3, 20]], (x, y) => rampDither(SLATE, 0.7, x, y))
  p.line(cx, 4, cx, 0, '#c9a13a')
  p.set(cx, 3, '#ffe28a')
  const wave = [0, 1, 0, -1][phase % 4]!
  p.poly([[cx + 1, 0], [cx + 9, 1 + wave], [cx + 1, 3]], (x, y, u) => rampDither(['#8a2a4a', '#c8467a', '#ef7aa8'], 0.8 - u * 0.4, x, y))
  p.outline(0.45)
  return p
}

export const princessTowerSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(towerFrame), 300)

/** The princess at her window: waist up, waving, a crown catching the light. */
function princessFrame(phase: number): Paint {
  const p = new Paint(18, 20)
  const cx = 9
  const HAIR: Ramp = ['#6a3a14', '#a8641e', '#d9a03a', '#f2cd6a']
  const DRESS: Ramp = ['#6a1f4a', '#a83a72', '#d86a9e', '#f4a6c6']
  const SKIN: Ramp = ['#c0805e', '#e6a882', '#f8cfae']
  // Gown bodice and puffed sleeves.
  p.poly([[cx - 4, 12], [cx + 4, 12], [cx + 5, 19], [cx - 5, 19]], (x, y, u) => rampDither(DRESS, 0.7 - u * 0.4, x, y))
  p.ellipse(cx - 4.5, 12.5, 2, 1.8, (x, y) => rampDither(DRESS, 0.85, x, y))
  p.ellipse(cx + 4.5, 12.5, 2, 1.8, (x, y) => rampDither(DRESS, 0.6, x, y))
  p.line(cx - 2, 14, cx + 2, 14, DRESS[3]!)
  // Long golden hair framing the face.
  p.ellipse(cx, 7, 5, 6, (x, y, u) => rampDither(HAIR, 0.7 - u * 0.3, x, y))
  p.rect(cx - 5, 7, 2, 8, (x, y) => rampDither(HAIR, 0.55, x, y))
  p.rect(cx + 4, 7, 2, 8, (x, y) => rampDither(HAIR, 0.45, x, y))
  // Face.
  p.ellipse(cx, 8, 3.2, 3.5, (x, y, u) => rampDither(SKIN, 0.8 - u * 0.3, x, y))
  p.set(cx - 1, 8, '#3a2418')
  p.set(cx + 1, 8, '#3a2418')
  p.set(cx - 2, 9, '#f2a0a0')
  p.set(cx + 2, 9, '#f2a0a0')
  p.set(cx, 10, '#c0605a')
  // Fringe and crown.
  p.rect(cx - 3, 4, 7, 2, (x, y) => rampDither(HAIR, 0.8, x, y))
  p.rect(cx - 3, 2, 7, 2, '#e8b83a')
  for (const k of [-3, 0, 3]) p.set(cx + k, 1, '#ffe28a')
  p.set(cx, 2, '#e8405a')
  // The waving arm, raised on alternate frames.
  const up = phase % 2 === 0
  if (up) {
    p.line(cx + 5, 12, cx + 7, 6, SKIN[1]!, 2)
    p.ellipse(cx + 7.5, 5, 1.4, 1.4, SKIN[2]!)
  } else {
    p.line(cx + 5, 12, cx + 8, 8, SKIN[1]!, 2)
    p.ellipse(cx + 8.5, 7.5, 1.4, 1.4, SKIN[2]!)
  }
  p.line(cx - 5, 13, cx - 3, 17, SKIN[1]!, 2)
  p.outline(0.5)
  return p
}

export const princessSprite: PixelSprite = spriteFrom([0, 1].map(princessFrame), 380)
