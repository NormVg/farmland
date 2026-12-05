/**
 * Willow, the player's cat companion: a charming orange tabby in side
 * three-quarter view. Painted at 20x15 art px (40x30 output), facing LEFT;
 * the engine mirrors her for rightward travel. Lit from the top-left.
 *
 * - `walk`  4 frames: a real trot (diagonal leg pairs alternate), body bob,
 *   tail raised and swaying.
 * - `sit`   2 frames: upright, tail wrapped round the paws, second frame blinks.
 * - `stare` 2 frames: alert, ears forward, tail tip twitching.
 */
import { Paint, mix, shade, type Hex } from '~/utils/pixel-paint'
import { spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

const W = 20
const H = 15

const FUR = ['#9a4a1c', '#c8681f', '#e8832c', '#f5a24a'] // dark -> light
const STRIPE = '#7a3414'
const CREAM = '#fbe7c8'
const CREAM_D = '#e3c49a'
const PINK = '#f4a0a8'
const NOSE = '#e0707e'
const EYE = '#2a1a1c'
const GLINT = '#ffffff'
const IRIS = '#7bc96a'
const TOE_D = '#6a3a1c'

function fur(u: number, v: number): Hex {
  const t = 0.5 - (u * 0.5 + v * 0.55) * 0.55
  return FUR[Math.max(0, Math.min(3, Math.round(t * 3 + 0.2)))]!
}

const furShader = (_x: number, _y: number, u: number, v: number): Hex => fur(u, v)

interface Pose {
  head: [number, number] // head centre
  body: [number, number] // body centre
  tail: [number, number][] // tail polyline, base first
  legs: { x: number; top: number; bot: number; far?: boolean; lift?: number }[]
  sit?: boolean
  blink?: boolean
  alert?: boolean
}

function stripeOn(p: Paint, pts: [number, number][], c: Hex = STRIPE): void {
  for (const [x, y] of pts) if (p.solid(x, y)) p.set(x, y, c)
}

function cat(pose: Pose): Paint {
  const p = new Paint(W, H)
  const [hx, hy] = pose.head
  const [bx, by] = pose.body

  // tail (behind body)
  const tp = pose.tail
  for (let i = 0; i < tp.length - 1; i++) {
    const a = tp[i]!
    const b = tp[i + 1]!
    p.line(a[0], a[1], b[0], b[1], (x, y) => fur((x - bx) / 6, (y - by) / 4), 2.6)
  }

  // legs
  for (const l of pose.legs) {
    const top = l.top
    const bot = l.bot - (l.lift ?? 0)
    p.rect(l.x, top, 2, bot - top + 1, l.far ? FUR[1]! : FUR[2]!)
    if (!l.far) p.set(l.x + 1, top + 1, FUR[1]!)
    p.rect(l.x, bot, 2, 1, l.far ? CREAM_D : CREAM)
  }

  // body
  if (pose.sit) {
    p.ellipse(bx, by, 4.5, 5, furShader)
  } else {
    p.ellipse(bx, by, 6.2, 3.6, furShader)
  }

  // head: cheeks, then ears
  p.ellipse(hx, hy, 4.4, 3.6, furShader)
  const ey = pose.alert ? 0 : 0
  p.poly([[hx - 4.4, hy - 2], [hx - 3.6, hy - 6 + ey], [hx - 0.6, hy - 3]], FUR[2]!)
  p.poly([[hx + 0.6, hy - 3], [hx + 3.4, hy - 6 + ey], [hx + 4.2, hy - 2]], FUR[1]!)
  // inner ears
  p.set(hx - 3, hy - 3, PINK)
  p.set(hx - 3, hy - 4, PINK)
  p.set(hx + 2, hy - 3, PINK)
  p.set(hx + 3, hy - 4, mix(PINK, FUR[1]!, 0.3))

  // cream muzzle + chest
  p.ellipse(hx - 1.5, hy + 1.6, 2.4, 1.6, CREAM)
  if (pose.sit) {
    p.ellipse(hx + 1.5, hy + 5.5, 2.5, 3, CREAM)
  } else {
    p.ellipse(hx + 3, by + 1.5, 2.4, 1.8, CREAM)
  }

  p.outline(0.55)

  // stripes: forehead, back, tail
  stripeOn(p, [[hx - 1, hy - 3], [hx, hy - 3], [hx, hy - 2], [hx + 1, hy - 3], [hx + 2, hy - 2], [hx - 3, hy - 1], [hx + 3, hy]])
  if (pose.sit) {
    stripeOn(p, [[bx + 3, by - 2], [bx + 4, by - 1], [bx + 4, by + 1], [bx + 3, by + 3], [bx + 2, by - 4], [bx + 3, by - 3]])
  } else {
    stripeOn(p, [[bx - 1, by - 3], [bx - 1, by - 2], [bx + 1, by - 3], [bx + 1, by - 2], [bx + 1, by - 1], [bx + 3, by - 3], [bx + 3, by - 2], [bx + 4, by - 1], [bx + 5, by - 2]])
  }
  for (let i = 1; i < tp.length - 1; i += 2) {
    const [x, y] = tp[i]!
    stripeOn(p, [[x, y], [x + 1, y], [x - 1, y]])
  }
  const tip = tp[tp.length - 1]!
  p.set(tip[0], tip[1], CREAM)
  p.set(tip[0], tip[1] + 1, CREAM_D)

  // face
  const ex = hx - 3
  const ey2 = hy - 1
  if (pose.blink) {
    p.set(ex, ey2 + 1, EYE)
    p.set(ex + 1, ey2 + 1, EYE)
    p.set(hx + 1, ey2 + 1, EYE)
    p.set(hx + 2, ey2 + 1, EYE)
  } else {
    for (const x0 of [ex, hx + 1]) {
      p.set(x0, ey2, GLINT)
      p.set(x0 + 1, ey2, IRIS)
      p.set(x0, ey2 + 1, EYE)
      p.set(x0 + 1, ey2 + 1, EYE)
    }
    p.set(ex, ey2, GLINT)
  }
  p.set(hx - 3, hy + 1, NOSE)
  p.set(hx - 2, hy + 2, TOE_D)
  p.set(hx - 1, hy + 2, shade(CREAM_D, 0.8))

  return p
}

/* walk: trot, diagonal pairs. legs: near-front, far-back (pair A), far-front, near-back (pair B) */
function walkFrame(f: number): Paint {
  const bob = f === 1 || f === 3 ? 0 : 1
  const hy = 7 + bob - 1
  const by = 8 + bob
  const reach = [-1, 0, 1, 0][f]!
  const swing = [1, 0, -1, 0][f]!
  const lift = (on: boolean): number => (on ? 1 : 0)
  const tails: [number, number][][] = [
    [[16, by - 1], [18, by - 3], [18, by - 6], [17, by - 7]],
    [[16, by - 1], [18, by - 3], [19, by - 6], [18, by - 8]],
    [[16, by - 1], [18, by - 3], [19, by - 5], [19, by - 7]],
    [[16, by - 1], [18, by - 3], [18, by - 6], [19, by - 8]]
  ]
  return cat({
    head: [5, hy],
    body: [11, by],
    tail: tails[f]!,
    legs: [
      { x: 14 + swing, top: by + 1, bot: 14, far: true, lift: lift(f === 0) },
      { x: 5 + reach + 1, top: by + 1, bot: 14, far: true, lift: lift(f === 2) },
      { x: 13 - swing, top: by + 1, bot: 14, lift: lift(f === 2) },
      { x: 5 - reach, top: by + 1, bot: 14, lift: lift(f === 0) }
    ]
  })
}

function sitFrame(f: number): Paint {
  const tails: [number, number][][] = [
    [[13, 12], [10, 14], [6, 14], [4, 13]],
    [[13, 12], [10, 14], [6, 14], [4, 12]]
  ]
  return cat({
    head: [6, 5],
    body: [10, 9],
    sit: true,
    blink: f === 1,
    tail: tails[f]!,
    legs: [
      { x: 5, top: 10, bot: 13 },
      { x: 8, top: 10, bot: 13 }
    ]
  })
}

function stareFrame(f: number): Paint {
  const tails: [number, number][][] = [
    [[16, 9], [18, 10], [19, 9], [19, 7]],
    [[16, 9], [18, 10], [19, 11], [19, 12]]
  ]
  return cat({
    head: [4, 7],
    body: [11, 9],
    alert: true,
    tail: tails[f]!,
    legs: [
      { x: 14, top: 10, bot: 14, far: true },
      { x: 6, top: 10, bot: 14, far: true },
      { x: 12, top: 10, bot: 14 },
      { x: 4, top: 10, bot: 14 }
    ]
  })
}

export const catSprites = {
  walk: spriteFrom([0, 1, 2, 3].map(walkFrame), 140),
  sit: spriteFrom([0, 1].map(sitFrame), 900),
  stare: spriteFrom([0, 1].map(stareFrame), 520)
} as const satisfies Record<string, PixelSprite>
