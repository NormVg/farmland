/**
 * Willow, the player's cat companion: an orange tabby in side three-quarter
 * view, painted at NATIVE resolution (40x30 screen px, one painted pixel per
 * screen pixel, 32 px per tile) so she carries far more detail than the
 * chunky 2x art around her. Faces LEFT; the engine mirrors her for rightward
 * travel. Lit from the top-left.
 *
 * - `walk`  4 frames: a trot (diagonal leg pairs alternate), body bob, tail
 *   raised in a soft question mark and swaying.
 * - `sit`   2 frames: upright, tail wrapped round the front paws; frame 2 is
 *   a slow blink.
 * - `stare` 2 frames: standing alert, head turned to the viewer, ears up,
 *   tail tip twitching.
 */
import { Paint, bayer, mix, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

const W = 40
const H = 30
const FOOT = 29 // bottom row

/* ------------------------------ palette ------------------------------ */

const FUR = ['#7a3414', '#a64d1c', '#cf6d25', '#eb8d36', '#f8b058', '#fdd08a'] // dark -> light
const STRIPE = ['#4e1f0e', '#6e2c12', '#8f3c17', '#b0521f'] // dark -> light
const CREAM = ['#b98d66', '#dcb98f', '#f2dcb8', '#fff3de'] // dark -> light
const PINK = ['#c86a74', '#ec9aa2', '#f9c3c4']
const NOSE = '#e0707e'
const NOSE_D = '#a8475a'
const MOUTH = '#6b3a2a'
const EYE_RIM = '#2a1a1a'
const PUPIL = '#140d0e'
const IRIS = '#4f9a3e'
const IRIS_L = '#9fd86a'
const GLINT = '#ffffff'

const clamp01 = (t: number): number => Math.max(0, Math.min(0.9999, t))

/** Pick a ramp step, dithering only in a narrow band between steps. */
function tone(colors: readonly Hex[], t: number, x: number, y: number): Hex {
  const s = clamp01(t) * (colors.length - 1)
  let i = Math.floor(s)
  const f = s - i
  if (f > 0.66) i++
  else if (f > 0.34 && (f - 0.34) / 0.32 > bayer(x, y)) i++
  return colors[Math.min(colors.length - 1, i)]!
}

/** Top-left light from a shape's local -1..1 coordinates. */
const lit = (u: number, v: number, bias = 0): number => 0.58 + bias - u * 0.22 - v * 0.42 - Math.max(0, u * u + v * v - 0.7) * 0.25

/* ------------------------------ layers ------------------------------ */

/**
 * Selective contour for a part painted over another: only the edges facing
 * away from the light (right / bottom) darken, so a near leg or the head
 * separates from the body without boxing.
 */
function shadowEdge(p: Paint, k = 0.72): void {
  const hits: [number, number][] = []
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!p.solid(x, y)) continue
      if (!p.solid(x + 1, y) || !p.solid(x, y + 1)) hits.push([x, y])
    }
  }
  for (const [x, y] of hits) p.set(x, y, darker(p.get(x, y)!, k))
}

function darker(c: Hex, k: number): Hex {
  return mix(c, '#3a1408', 1 - k)
}

/** Every painted pixel of `p` one tone darker (far-side limbs). */
function dim(p: Paint, k = 0.78): void {
  p.map((_x, _y, c) => darker(c, k))
}

/** A tapering tube along a polyline, built from small shaded discs. */
function tube(
  p: Paint,
  pts: ReadonlyArray<readonly [number, number]>,
  r0: number,
  r1: number,
  color: (t: number, u: number, v: number, x: number, y: number) => Hex | null
): void {
  const lens: number[] = [0]
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]))
  const total = lens[lens.length - 1]! || 1
  const steps = Math.ceil(total * 3)
  for (let s = 0; s <= steps; s++) {
    const d = (s / steps) * total
    let i = 1
    while (i < pts.length - 1 && lens[i]! < d) i++
    const a = pts[i - 1]!
    const b = pts[i]!
    const seg = lens[i]! - lens[i - 1]! || 1
    const k = (d - lens[i - 1]!) / seg
    const x = a[0] + (b[0] - a[0]) * k
    const y = a[1] + (b[1] - a[1]) * k
    const t = d / total
    const r = r0 + (r1 - r0) * t
    p.ellipse(x, y, r, r, (px, py, u, v) => color(t, u, v, px, py))
  }
}

/** Smooth curve through control points (Catmull-Rom), as a dense polyline. */
function curve(ctrl: ReadonlyArray<readonly [number, number]>, per = 8): [number, number][] {
  const out: [number, number][] = []
  const P = (i: number): readonly [number, number] => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))]!
  for (let i = 0; i < ctrl.length - 1; i++) {
    for (let s = 0; s < per; s++) {
      const t = s / per
      const p0 = P(i - 1)
      const p1 = P(i)
      const p2 = P(i + 1)
      const p3 = P(i + 2)
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push([...ctrl[ctrl.length - 1]!] as [number, number])
  return out
}

/* ------------------------------ parts ------------------------------ */

function tail(p: Paint, ctrl: ReadonlyArray<readonly [number, number]>, r0 = 2.3, r1 = 1.7): void {
  tube(p, curve(ctrl), r0, r1, (t, u, v, x, y) => {
    const l = lit(u, v, 0.02)
    if (t > 0.86) return tone(CREAM, l + 0.1, x, y)
    const ring = (t * 6.2) % 1
    if (ring > 0.66 && t > 0.08) return tone(STRIPE, l, x, y)
    return tone(FUR, l, x, y)
  })
}

interface Leg {
  front: boolean
  /** Where the leg leaves the body. */
  hip: readonly [number, number]
  /** Foot centre x on the ground. */
  foot: number
  lift?: number
}

function leg(p: Paint, l: Leg): void {
  const fy = FOOT - 1.2 - (l.lift ?? 0)
  const [hx, hy] = l.hip
  const fx = l.foot
  const pts: [number, number][] = l.front
    ? [[hx, hy], [hx + (fx - hx) * 0.5, hy + (fy - hy) * 0.55], [fx, fy - 1]]
    : [[hx, hy], [hx + (fx - hx) * 0.35 + 1.6, fy - 3.4], [fx, fy - 1]]
  tube(p, pts, l.front ? 2.1 : 2.4, 1.75, (t, u, v, x, y) => {
    const c = tone(FUR, lit(u, v * 0.4, 0.12 - t * 0.3), x, y)
    // A faint stripe band on the upper leg.
    if (t > 0.3 && t < 0.42) return tone(STRIPE, lit(u, 0, 0.1), x, y)
    return c
  })
  // Cream paw with toe creases.
  p.ellipse(fx - 0.4, fy + 0.15, 2.5, 1.25, (x, y, u, v) => tone(CREAM, lit(u, v, 0.15), x, y))
  const ty = Math.round(fy + 0.5)
  p.set(Math.round(fx - 1), ty, CREAM[0]!)
  p.set(Math.round(fx + 0.6), ty, CREAM[0]!)
}

interface Head {
  x: number
  y: number
  /** 1 = three-quarter view facing left, 0 = facing the viewer. */
  turn: number
  blink?: boolean
  alert?: boolean
}

/** Head silhouette + fur + muzzle + ears (no face details). */
function headBase(p: Paint, h: Head): void {
  const { x: hx, y: hy, turn } = h
  const fc = hx - 1.4 * turn // face centre
  const furAt = (x: number, y: number): Hex => {
    const u = (x + 0.5 - hx) / 7
    const v = (y + 0.5 - hy) / 6.2
    return tone(FUR, lit(u, v, 0.08), x, y)
  }
  // Ears (behind the skull edge).
  const up = h.alert ? 1.4 : 0
  const earL: [number, number][] = turn > 0.5
    ? [[hx - 6.3, hy - 1.5], [hx - 5.6, hy - 9.6 - up], [hx - 1.2, hy - 4.8]]
    : [[hx - 6.6, hy - 1.8], [hx - 5.4, hy - 9.6 - up], [hx - 1.4, hy - 4.6]]
  const earR: [number, number][] = turn > 0.5
    ? [[hx - 0.2, hy - 5.2], [hx + 4.4, hy - 9.4 - up], [hx + 6.2, hy - 1.8]]
    : [[hx + 1.4, hy - 4.6], [hx + 5.4, hy - 9.6 - up], [hx + 6.6, hy - 1.8]]
  for (const e of [earL, earR]) p.poly(e, (x, y) => furAt(x, y - 2))
  const inset = (e: [number, number][], k: number): [number, number][] => {
    const cx = (e[0]![0] + e[1]![0] + e[2]![0]) / 3
    const cy = (e[0]![1] + e[1]![1] + e[2]![1]) / 3
    return e.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k + 0.6])
  }
  p.poly(inset(earL, 0.56), (_x, _y, _u, v) => (v < 0.45 ? PINK[1]! : PINK[2]!))
  p.poly(inset(earR, 0.56), (_x, _y, _u, v) => (v < 0.5 ? PINK[0]! : PINK[1]!))

  // Skull, then fuller cheeks below it.
  p.ellipse(hx, hy - 0.4, 6.4, 5.4, (x, y) => furAt(x, y))
  p.ellipse(hx + 0.2, hy + 1.5, 7.1, 3.9, (x, y) => furAt(x, y))
  // Muzzle bump forward in three-quarter view.
  if (turn > 0.5) p.ellipse(hx - 4.6, hy + 1.9, 3.2, 2.5, (x, y) => furAt(x, y))

  // Cream muzzle + chin.
  const mx = fc - 1.6 * turn
  p.ellipse(mx - 1.6, hy + 2.6, 2.4, 1.9, (x, y, u, v) => tone(CREAM, lit(u, v, 0.25), x, y))
  p.ellipse(mx + 1.6, hy + 2.6, 2.4, 1.9, (x, y, u, v) => tone(CREAM, lit(u, v, 0.15), x, y))
  p.ellipse(mx, hy + 4.1, 2.6, 1.3, (x, y, u, v) => tone(CREAM, lit(u, v, 0.05), x, y))
}

function face(p: Paint, h: Head): void {
  const { x: hx, y: hy, turn } = h
  const fc = hx - 1.4 * turn
  const stripe = (x: number, y: number): void => {
    const c = p.get(x, y)
    if (!c) return
    const i = FUR.indexOf(c)
    p.set(x, y, STRIPE[Math.max(0, Math.min(3, (i < 0 ? 3 : i) - 1))]!)
  }
  // Forehead "M".
  const fx = Math.round(fc)
  const ty = Math.round(hy - 5)
  for (const [dx, dy] of [[0, 0], [0, 1], [0, 2], [-2, 0], [-2, 1], [-3, 2], [2, 0], [2, 1], [3, 2], [-1, -1], [1, -1]] as const) stripe(fx + dx, ty + dy)
  // Cheek stripes running back from the eyes.
  const back = Math.round(hx + 5)
  for (const [dx, dy] of [[0, 0], [1, 0], [2, 1], [0, 2], [1, 2], [2, 3]] as const) stripe(back + dx, Math.round(hy) + dy)
  if (turn < 0.5) {
    const fwd = Math.round(hx - 5)
    for (const [dx, dy] of [[0, 0], [-1, 0], [-2, 1], [0, 2], [-1, 2], [-2, 3]] as const) stripe(fwd + dx, Math.round(hy) + dy)
  }

  // Eyes: 3x4 with rim, pupil, iris ring and a catchlight.
  const eyeY = Math.round(hy - 2)
  const eyes = turn > 0.5 ? [Math.round(hx - 5.6), Math.round(hx + 0.4)] : [Math.round(fc - 4), Math.round(fc + 1)]
  for (const [n, ex] of eyes.entries()) {
    if (h.blink) {
      p.set(ex, eyeY + 2, EYE_RIM)
      p.set(ex + 1, eyeY + 3, EYE_RIM)
      p.set(ex + 2, eyeY + 2, EYE_RIM)
      p.set(ex + 1, eyeY + 2, FUR[1]!)
      continue
    }
    const far = turn > 0.5 && n === 1
    for (let dx = 0; dx < 3; dx++) p.set(ex + dx, eyeY, EYE_RIM)
    for (let dy = 1; dy < 4; dy++) {
      p.set(ex, eyeY + dy, IRIS)
      p.set(ex + 1, eyeY + dy, PUPIL)
      p.set(ex + 2, eyeY + dy, IRIS)
    }
    p.set(ex + 1, eyeY + 3, IRIS_L)
    p.set(ex, eyeY + 3, mix(IRIS, IRIS_L, 0.5))
    p.set(ex + 2, eyeY + 3, mix(IRIS, IRIS_L, 0.5))
    p.set(far ? ex + 2 : ex, eyeY + 1, GLINT)
    p.set(ex - 1, eyeY + 1, n === 0 ? EYE_RIM : p.get(ex - 1, eyeY + 1))
  }

  // Nose and mouth.
  const nx = Math.round(fc - 2.6 * turn)
  const ny = Math.round(hy + 1)
  if (turn > 0.5) {
    p.set(nx - 4, ny, NOSE)
    p.set(nx - 3, ny, NOSE)
    p.set(nx - 4, ny + 1, NOSE_D)
    p.set(nx - 4, ny + 2, MOUTH)
    p.set(nx - 3, ny + 3, MOUTH)
    p.set(nx - 5, ny + 3, MOUTH)
  } else {
    p.set(nx - 1, ny, NOSE)
    p.set(nx, ny, NOSE)
    p.set(nx, ny + 1, NOSE_D)
    p.set(nx - 1, ny + 1, NOSE)
    p.set(nx, ny + 2, MOUTH)
    p.set(nx - 1, ny + 3, MOUTH)
    p.set(nx + 1, ny + 3, MOUTH)
    p.set(nx - 2, ny + 3, MOUTH)
  }
}

/* ------------------------------ bodies ------------------------------ */

/** The standing body: a long, slightly arched barrel with chest and rump. */
function standingBody(p: Paint, bx: number, by: number): void {
  const shader = (x: number, y: number): Hex => {
    const u = (x + 0.5 - bx) / 12
    const v = (y + 0.5 - by) / 5.8
    const l = lit(u * 0.6, v, 0.04)
    if (v > 0.55 && u < 0.1) return tone(CREAM, l + 0.35, x, y)
    // Tabby bands leaning back toward the belly; the spine runs darker.
    const s = x - 2.2 * v + smooth(y * 0.4, x * 0.1, 3) * 1.2
    const band = ((s % 5.2) + 5.2) % 5.2
    if (v < 0.42 && u > -0.62 && band < 1.55 + v * 0.3) return tone(STRIPE, l, x, y)
    if (v < -0.72 && u > -0.7) return tone(STRIPE, l + 0.3, x, y)
    return tone(FUR, l, x, y)
  }
  p.ellipse(bx, by, 11.2, 5.4, shader)
  p.ellipse(bx - 7.6, by - 0.6, 4.6, 5.6, shader) // chest
  p.ellipse(bx + 8, by - 0.2, 4.4, 5.4, shader) // rump
  // Pale chest bib under the chin.
  p.ellipse(bx - 9.6, by + 0.6, 2.6, 3.8, (x, y, u, v) => tone(CREAM, lit(u, v, 0.2), x, y))
}

/** The near haunch (thigh) over the back leg. */
function haunch(p: Paint, x: number, y: number): void {
  p.ellipse(x, y, 4.2, 4.6, (px, py, u, v) => {
    const l = lit(u, v, 0.06)
    const ring = Math.hypot(u + 0.2, v + 0.3)
    if (ring > 0.55 && ring < 0.8 && v < 0.5) return tone(STRIPE, l, px, py)
    return tone(FUR, l, px, py)
  })
}

/* ------------------------------ poses ------------------------------ */

interface Stand {
  bx: number
  by: number
  head: Head
  tail: ReadonlyArray<readonly [number, number]>
  legs: { nearFront: Leg; farFront: Leg; nearBack: Leg; farBack: Leg }
}

function compose(layers: Paint[]): Paint {
  const out = new Paint(W, H, 1)
  for (const l of layers) out.blit(l, 0, 0)
  return out
}

const layer = (draw: (p: Paint) => void): Paint => {
  const p = new Paint(W, H, 1)
  draw(p)
  return p
}

function standing(s: Stand): Paint {
  const far = layer((p) => {
    leg(p, s.legs.farFront)
    leg(p, s.legs.farBack)
  })
  dim(far)
  const tl = layer((p) => tail(p, s.tail))
  shadowEdge(tl, 0.8)
  const body = layer((p) => standingBody(p, s.bx, s.by))
  const near = layer((p) => {
    leg(p, s.legs.nearBack)
    haunch(p, s.bx + 8, s.by + 0.6)
    leg(p, s.legs.nearFront)
  })
  shadowEdge(near)
  const head = layer((p) => headBase(p, s.head))
  shadowEdge(head, 0.78)
  const out = compose([far, tl, body, near, head])
  out.outline(0.5)
  face(out, s.head)
  return out
}

/** Frames in the walk cycle. */
const WALK_FRAMES = 6

/**
 * A real cat walk: diagonal pairs (near-front with far-back, far-front with
 * near-back) swing on a sine, each paw lifting as it comes forward. The
 * body dips on each footfall, the head nods a beat behind, and the tail
 * sways the other way.
 */
function walkFrame(f: number): Paint {
  const t = (f / WALK_FRAMES) * Math.PI * 2
  const dip = Math.abs(Math.sin(t)) > 0.5 ? 0 : 1
  const by = 16 + dip
  const STRIDE = 4.2
  const legAt = (front: boolean, hip: readonly [number, number], base: number, phase: number): Leg => {
    const a = t + phase
    // cos drives the paw back and forth; it lifts only while swinging forward.
    return { front, hip, foot: base - Math.cos(a) * STRIDE, lift: Math.max(0, Math.sin(a)) * 2.6 }
  }
  const nod = Math.round(Math.sin(t - 0.8) * 0.8)
  const sway = Math.sin(t + Math.PI) * 1.4
  return standing({
    bx: 20,
    by,
    head: { x: 8, y: 10 + dip + nod, turn: 1 },
    tail: [[29.5, by - 2], [33.5, by - 6], [35.5 + sway * 0.5, by - 11], [34.5 + sway, 2.5 + dip], [31.8 + sway, 1.5 + dip]],
    legs: {
      nearFront: legAt(true, [12.5, by + 2], 12, 0),
      farBack: legAt(false, [27, by + 2], 27.5, 0),
      farFront: legAt(true, [14.5, by + 2], 14.5, Math.PI),
      nearBack: legAt(false, [29, by + 2], 29.5, Math.PI)
    }
  })
}

function stareFrame(f: number): Paint {
  return standing({
    bx: 21,
    by: 17,
    head: { x: 9, y: 10, turn: 0, alert: true },
    tail: f === 0
      ? [[30.5, 15], [34.5, 11], [36, 6], [35, 2.5], [32.5, 2]]
      : [[30.5, 15], [34.5, 11], [36, 6], [36.5, 2.2], [38.2, 2.5]],
    legs: {
      nearFront: { front: true, hip: [13.5, 19], foot: 12.5 },
      farFront: { front: true, hip: [16, 19], foot: 16.5 },
      nearBack: { front: false, hip: [30, 19], foot: 30 },
      farBack: { front: false, hip: [27.5, 19], foot: 27 }
    }
  })
}

function sitFrame(f: number): Paint {
  const head: Head = { x: 13, y: 12, turn: 1, blink: f === 1 }
  const far = layer((p) => leg(p, { front: true, hip: [16.5, 20], foot: 17 }))
  dim(far)
  const body = layer((p) => {
    const shader = (x: number, y: number): Hex => {
      const u = (x + 0.5 - 20) / 9
      const v = (y + 0.5 - 21) / 8
      const l = lit(u, v, 0.05)
      const s = y + 1.8 * u * u * 3 + smooth(x * 0.3, y * 0.2, 5)
      const band = ((s % 4.6) + 4.6) % 4.6
      if (u > -0.2 && band < 1.4) return tone(STRIPE, l, x, y)
      return tone(FUR, l, x, y)
    }
    p.ellipse(22.5, 23, 8.4, 6.6, shader) // haunches
    p.ellipse(17, 19, 5.6, 7.4, shader) // chest
    p.ellipse(15.4, 20, 3, 5.6, (x, y, u, v) => tone(CREAM, lit(u, v, 0.25), x, y)) // bib
  })
  const tl = layer((p) => tail(p, [[29.5, 27], [26, 28.2], [18, 28.3], [10, 28], [6.5, 26 - f * 0.6], [6.4, 23.5 - f * 0.4]], 2.2, 1.7))
  shadowEdge(tl, 0.8)
  const near = layer((p) => {
    haunch(p, 24.5, 23.2)
    leg(p, { front: true, hip: [12.5, 20], foot: 12.5 })
  })
  shadowEdge(near)
  const hd = layer((p) => headBase(p, head))
  shadowEdge(hd, 0.78)
  const out = compose([far, body, near, tl, hd])
  out.outline(0.5)
  face(out, head)
  return out
}

export const catSprites = {
  walk: spriteFrom(Array.from({ length: WALK_FRAMES }, (_, i) => walkFrame(i)), 110, 1),
  sit: spriteFrom([0, 1].map(sitFrame), 900, 1),
  stare: spriteFrom([0, 1].map(stareFrame), 520, 1)
} as const satisfies Record<string, PixelSprite>
