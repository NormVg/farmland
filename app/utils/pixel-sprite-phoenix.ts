/**
 * The phoenix: a firebird perched on a basalt roost, seen in 3/4 side view
 * facing right. Painted natively at 128x128 screen px (a 64x64 art-px
 * footprint), so feather edges, the eye and the flame wisps get
 * single-screen-pixel detail.
 *
 * Built silhouette-first: a proud head with a hooked beak and flame crest,
 * a slim neck, a full chest, two raised wings painted as solid layered
 * feather fans (coverts over secondaries over primaries) and long tail
 * plumes that sweep down behind the roost and end in eye-spots.
 *
 * Geometry is authored in art px (0..64) and scaled by K to the canvas.
 */
import { Paint, mix, noise, rampDither, smooth, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'
import { BASALT, rockMass } from '~/utils/pixel-sprite-landmarks'

type Ramp = readonly Hex[]
type Pt = readonly [number, number]

/** Canvas pixels per art pixel. */
const K = 1.5
const SIZE = 64 * K
/** Fine details below were placed for K = 2; this keeps them on the head. */
const E = K / 2

/** Deep crimson to pale gold. */
const FIRE: Ramp = ['#3e0a10', '#5a0f12', '#8a1816', '#bb2a1a', '#e2521c', '#f5832a', '#ffb23c', '#ffd862', '#fff2b0']
const BEAK: Ramp = ['#5a3410', '#9a6a1e', '#d9a43a', '#f6dc7a']
const LEG: Ramp = ['#3a1a0c', '#6a3a16', '#9a6224']
const LAVA: Ramp = ['#7a1a0c', '#d4421b', '#ff9a34', '#ffe07a']

/** Top-left light term from canvas coords, roughly -0.5..0.5. */
function light(fx: number, fy: number): number {
  const x = fx / K
  const y = fy / K
  return ((32 - x) / 64) * 0.5 + ((32 - y) / 64) * 0.6
}

/** Point on a cubic Bezier. */
function bez(a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt {
  const m = 1 - t
  return [
    m * m * m * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * c[0] + t * t * t * d[0],
    m * m * m * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * c[1] + t * t * t * d[1],
  ]
}

type Shader = (fx: number, fy: number, u: number, v: number) => Hex | null

/** Ellipse in art px. */
function ell(p: Paint, cx: number, cy: number, rx: number, ry: number, fill: Shader | Hex): void {
  p.ellipse(cx * K, cy * K, rx * K, ry * K, fill)
}

/**
 * A feather (or plume) along a cubic curve, in art px. The width follows
 * `profile(t)`; the colour callback gets t along the shaft, s across it
 * (-1..1) and canvas coords.
 */
function quill(
  p: Paint,
  ctrl: readonly [Pt, Pt, Pt, Pt],
  width: number,
  profile: (t: number) => number,
  color: (t: number, s: number, fx: number, fy: number) => Hex | null
): void {
  const N = 64
  const pts: Pt[] = []
  for (let i = 0; i <= N; i++) {
    const [x, y] = bez(ctrl[0], ctrl[1], ctrl[2], ctrl[3], i / N)
    pts.push([x * K, y * K])
  }
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  const pad = width * K
  for (let fy = Math.floor(y0 - pad); fy <= Math.ceil(y1 + pad); fy++) {
    for (let fx = Math.floor(x0 - pad); fx <= Math.ceil(x1 + pad); fx++) {
      const px = fx + 0.5
      const py = fy + 0.5
      let best = Infinity
      let bi = 0
      for (let i = 0; i <= N; i++) {
        const d = (pts[i]![0] - px) ** 2 + (pts[i]![1] - py) ** 2
        if (d < best) {
          best = d
          bi = i
        }
      }
      const t = bi / N
      const hw = ((width * K) / 2) * profile(t)
      if (hw <= 0.1 || Math.sqrt(best) > hw) continue
      const a = pts[Math.max(0, bi - 1)]!
      const b = pts[Math.min(N, bi + 1)]!
      const tx = b[0] - a[0]
      const ty = b[1] - a[1]
      const cross = (tx * (py - pts[bi]![1]) - ty * (px - pts[bi]![0])) / Math.max(1e-6, Math.hypot(tx, ty))
      const s = Math.max(-1, Math.min(1, cross / Math.max(0.5, hw)))
      const c = color(t, s, fx, fy)
      if (c) p.setFine(fx, fy, c)
    }
  }
}

/** Feather shape: narrow root, full body, rounded tip. */
const featherProfile = (t: number): number => (t < 0.15 ? 0.6 + t * 2.6 : Math.sqrt(Math.max(0, 1 - ((t - 0.15) / 0.85) ** 2.2)))
/** Plume shape: tapers to a thin end. */
const plumeProfile = (t: number): number => 1 - t * 0.72

/** Point along a polyline by arc length fraction. */
function along(line: readonly Pt[], f: number): Pt {
  const lens: number[] = []
  let total = 0
  for (let i = 1; i < line.length; i++) {
    const l = Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1])
    lens.push(l)
    total += l
  }
  let d = Math.max(0, Math.min(1, f)) * total
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i]! || i === lens.length - 1) {
      const k = Math.min(1, d / lens[i]!)
      return [line[i]![0] + (line[i + 1]![0] - line[i]![0]) * k, line[i]![1] + (line[i + 1]![1] - line[i]![1]) * k]
    }
    d -= lens[i]!
  }
  return line[line.length - 1]!
}

interface WingSpec {
  /** Leading edge: shoulder, wrist, hand. */
  arm: readonly Pt[]
  /** Trailing edge curve, from the wingtip back to the body. */
  trail: readonly [Pt, Pt, Pt, Pt]
  feathers: number
  /** Brightness offset (far wing is darker). */
  tone: number
}

/**
 * A wing as one solid fan: long flight feathers whose rounded tips make a
 * scalloped trailing edge, then a row of coverts, then a bright lesser
 * covert band along the leading edge.
 */
function wing(p: Paint, w: WingSpec): void {
  const n = w.feathers
  const feathers: Array<{ a: Pt; e: Pt; k: number }> = []
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1)
    // Outer feathers root along the hand, inner ones along the forearm.
    const a = along(w.arm, 1 - (f * 0.94 + 0.03))
    const e = bez(w.trail[0], w.trail[1], w.trail[2], w.trail[3], f)
    feathers.push({ a, e, k })
  }
  // Flight feathers: outermost first so inner ones overlap them.
  for (const { a, e, k } of feathers) {
    const dx = e[0] - a[0]
    const dy = e[1] - a[1]
    const len = Math.hypot(dx, dy)
    const nx = -dy / len
    const ny = dx / len
    const bend = 0.12 * len
    const ctrl: [Pt, Pt, Pt, Pt] = [a, [a[0] + dx * 0.33 + nx * bend, a[1] + dy * 0.33 + ny * bend], [a[0] + dx * 0.7 + nx * bend * 0.6, a[1] + dy * 0.7 + ny * bend * 0.6], e]
    const primary = k < n / 2
    quill(p, ctrl, primary ? 5.4 : 6, featherProfile, (t, s, fx, fy) => {
      let l = 0.76 - t * 0.5 + light(fx, fy) * 0.35 + w.tone
      if (s > 0.6) l -= 0.16 // the overlapped edge falls into shade
      if (s > 0.86) l -= 0.12 // crisp dark seam between feathers
      if (s < -0.62 && t > 0.2) l += 0.1 // lit rim on the other edge
      if (Math.abs(s) < 0.1 && t > 0.15 && t < 0.8) l += 0.1 // shaft
      if (t > 0.88) l = Math.min(l, 0.2 + w.tone) // crimson tip
      return rampDither(FIRE, l, fx, fy)
    })
  }
  // Greater coverts: shorter, brighter feathers over the flight feather roots.
  for (const { a, e, k } of feathers) {
    if (k === 0) continue
    const m: Pt = [a[0] + (e[0] - a[0]) * 0.46, a[1] + (e[1] - a[1]) * 0.46]
    const ctrl: [Pt, Pt, Pt, Pt] = [a, [a[0] + (m[0] - a[0]) * 0.35, a[1] + (m[1] - a[1]) * 0.35], [a[0] + (m[0] - a[0]) * 0.7, a[1] + (m[1] - a[1]) * 0.7], m]
    quill(p, ctrl, 5.6, featherProfile, (t, s, fx, fy) => {
      let l = 0.88 - t * 0.26 + light(fx, fy) * 0.3 + w.tone
      if (s > 0.55) l -= 0.16
      if (t > 0.8) l -= 0.32
      return rampDither(FIRE, l, fx, fy)
    })
  }
  // Lesser coverts: a bright band hugging the leading edge.
  for (let i = 0; i <= 60; i++) {
    const f = i / 60
    const [x, y] = along(w.arm, f * 0.9)
    const r = 1.9 - f * 0.6
    ell(p, x - 0.6, y + 0.4, r, r, (fx, fy, u, v) => {
      let l = 0.94 + light(fx, fy) * 0.3 + w.tone
      if (u + v > 0.9) l -= 0.18
      return rampDither(FIRE, l, fx, fy)
    })
  }
}

/** A tiny flame wisp licking off a tip, in canvas px (painted after the outline). */
function wisp(p: Paint, fx: number, fy: number, h: number, dx: number, seed: number): void {
  for (let i = 0; i < h; i++) {
    const t = i / Math.max(1, h - 1)
    const c = t < 0.3 ? '#fff2b0' : t < 0.55 ? '#ffd862' : t < 0.8 ? '#f5832a' : '#bb2a1a'
    if (i > 1 && noise(fx, fy + i, seed) < 0.12) continue
    const x = fx + Math.round(dx * t * t)
    p.setFine(x, fy - i, c)
    if (t < 0.45) p.setFine(x + 1, fy - i, i === 0 ? '#ffd862' : '#f5832a')
  }
}

function phoenixFrame(phase: number): Paint {
  const p = new Paint(SIZE, SIZE, 1)
  const lift = [0, 1, 2, 1][phase]!
  const flick = (k: number): number => (phase + k) % 4

  /* ---- Tail plumes: a bundled train sweeping down behind the roost. ---- */
  const root: Pt = [23, 46]
  const tails: Array<{ c1: Pt; c2: Pt; end: Pt; w: number }> = [
    { c1: [13, 47], c2: [0, 46], end: [4, 37], w: 5 },
    { c1: [13, 50], c2: [-2, 52], end: [3, 47], w: 5.6 },
    { c1: [14, 52], c2: [2, 58], end: [7, 57], w: 5.6 },
    { c1: [17, 54], c2: [10, 63], end: [15, 61], w: 5 },
  ]
  tails.forEach((tl, i) => {
    const sway = Math.sin((phase / 4) * Math.PI * 2 + i * 1.1) * 1.1
    const end: Pt = [tl.end[0] + sway, tl.end[1] - Math.abs(sway) * 0.3]
    const c2: Pt = [tl.c2[0] - sway * 0.6, tl.c2[1]]
    quill(p, [root, tl.c1, c2, end], tl.w, plumeProfile, (t, s, fx, fy) => {
      let l = 0.78 - t * 0.4 + light(fx, fy) * 0.3
      if (s > 0.35) l -= 0.2
      if (s > 0.8) l -= 0.15
      if (s < -0.7) l += 0.06
      if (Math.abs(s) < 0.14) l += 0.12
      return rampDither(FIRE, l, fx, fy)
    })
    // Eye-spot at the end of the plume.
    const [ex, ey] = end
    ell(p, ex, ey, 2.7, 2.4, (fx, fy, u, v) => {
      const d = Math.sqrt(u * u + v * v)
      if (d > 0.78) return rampDither(FIRE, 0.16 + light(fx, fy) * 0.2, fx, fy)
      if (d > 0.5) return '#ffb23c'
      if (d > 0.22) return u + v < 0 ? '#fff2b0' : '#e2521c'
      return '#8a1816'
    })
  })

  /* ---- Far wing: smaller and darker, peeking above the near wing. ---- */
  wing(p, {
    arm: [[33, 36], [31, 19 - lift], [22, 3 - lift * 1.3]],
    trail: [[19, 1 - lift * 1.3], [11, 8], [13, 22], [23, 33]],
    feathers: 9,
    tone: -0.26,
  })

  /* ---- Body: a full chest tilted up toward the head. ---- */
  const bodyShade = (fx: number, fy: number, v: number): Hex => {
    let l = 0.74 + light(fx, fy) * 0.4 - v * 0.24
    // Small breast-feather scallops at fine resolution.
    const sx = fx % 6
    const sy = (fy + (Math.floor(fx / 6) % 2) * 3) % 6
    if (sy === 0 && sx > 0 && sx < 5 && v > -0.5) l -= 0.1
    return rampDither(FIRE, l, fx, fy)
  }
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    const cx = 23 + t * 13
    const cy = 45 - t * 6
    const r = 5.6 + Math.sin(t * Math.PI) * 1.6
    ell(p, cx, cy, r, r * 0.92, (fx, fy, _u, v) => bodyShade(fx, fy, v))
  }

  /* ---- Legs gripping the roost. ---- */
  for (const lx of [29, 33]) {
    p.line(lx * K, 48 * K, lx * K + 1, 52 * K, (fx, fy) => rampDither(LEG, 0.75 - (fy / K - 48) * 0.1, fx, fy), 2.4)
  }

  /* ---- Neck and head. ---- */
  quill(p, [[33, 40], [37, 35], [37, 29], [40, 24]], 7.5, (t) => 1 - t * 0.38, (t, s, fx, fy) => {
    let l = 0.86 + light(fx, fy) * 0.3 + t * 0.06
    if (s > 0.55) l -= 0.14
    return rampDither(FIRE, l, fx, fy)
  })
  ell(p, 41.5, 22.5, 3.9, 3.4, (fx, fy, u, v) => rampDither(FIRE, 0.92 - u * 0.06 - v * 0.16 + light(fx, fy) * 0.2, fx, fy))

  /* ---- Crest: swept-back flame plumes rising off the crown. ---- */
  const crest: Array<{ a: Pt; c1: Pt; c2: Pt; e: Pt; w: number }> = [
    { a: [42, 20], c1: [41, 15], c2: [39, 12], e: [38, 8], w: 3 },
    { a: [41, 20], c1: [39, 16], c2: [36, 13], e: [34, 10], w: 3.2 },
    { a: [40, 20.5], c1: [37, 18], c2: [34, 16], e: [31, 14], w: 3 },
    { a: [39, 21], c1: [36, 20], c2: [34, 20], e: [31, 19], w: 2.4 },
  ]
  crest.forEach((c, k) => {
    const f = flick(k)
    const e: Pt = [c.e[0] - (f % 2), c.e[1] - (f === 2 ? 1 : 0)]
    quill(p, [c.a, c.c1, c.c2, e], c.w, plumeProfile, (t, s, fx, fy) => {
      let l = 0.92 - t * 0.5 + light(fx, fy) * 0.15
      if (s > 0.4) l -= 0.18
      if (s < -0.5 && t < 0.6) l += 0.08
      return rampDither(FIRE, l, fx, fy)
    })
  })

  /* ---- Hooked golden beak. ---- */
  p.poly(
    [[44.5 * K, 20.4 * K], [47.6 * K, 21 * K], [49.4 * K, 22.8 * K], [49 * K, 25.6 * K], [47.8 * K, 24.6 * K], [45 * K, 24.4 * K]],
    (fx, fy) => rampDither(BEAK, 0.92 - (fy / K - 20.5) * 0.17, fx, fy)
  )
  // Ridge highlight, nostril, gape line, dark hook tip.
  p.line(90 * E, 41 * E, 95 * E, 42 * E, BEAK[3]!)
  p.setFine(93 * E, 44 * E, BEAK[0]!)
  p.line(90 * E, 47 * E, 95 * E, 47 * E, BEAK[1]!)
  p.setFine(97 * E, 50 * E, BEAK[0]!)
  p.setFine(97 * E, 51 * E, BEAK[0]!)
  p.setFine(96 * E, 50 * E, BEAK[1]!)

  /* ---- Eye: crimson mask stroke, amber eye, white glint. ---- */
  p.line(78 * E, 45 * E, 83 * E, 44 * E, FIRE[3]!)
  p.line(79 * E, 46 * E, 83 * E, 45 * E, FIRE[4]!)
  p.rect(84 * E, 42 * E, 4 * E, 4 * E, '#2a0806')
  p.setFine(85 * E, 43 * E, '#ffb23c')
  p.setFine(86 * E, 43 * E, '#ffd862')
  p.setFine(85 * E, 44 * E, '#e2521c')
  p.setFine(86 * E, 44 * E, '#140404')
  p.setFine(85 * E, 43 * E, '#ffffff')
  p.setFine(84 * E, 41 * E, FIRE[4]!)
  p.setFine(87 * E, 41 * E, FIRE[4]!)

  /* ---- Near wing: raised and half-open over the back. ---- */
  wing(p, {
    arm: [[30, 38], [25, 22 - lift], [10, 9 - lift * 1.5]],
    trail: [[5, 6 - lift * 1.5], [-1, 26], [8, 40], [20, 44]],
    feathers: 12,
    tone: 0,
  })

  /* ---- Roost: craggy basalt with glowing cracks and a warm rim. ---- */
  const rock = new Paint(SIZE, SIZE, 1)
  rockMass(rock, 39 * K, 60.5 * K, 8 * K, 3.6 * K, BASALT, 17, { light: -0.04 })
  rockMass(rock, 22 * K, 61.5 * K, 6 * K, 2.6 * K, BASALT, 5, { light: -0.06 })
  rockMass(rock, 31 * K, 58 * K, 10 * K, 6.2 * K, BASALT, 41, { light: 0.1 })
  // A jagged crown where the talons grip.
  rock.poly([[25 * K, 54 * K], [28 * K, 51.6 * K], [31 * K, 52.4 * K], [34 * K, 51.4 * K], [37 * K, 53.6 * K], [36 * K, 56 * K], [26 * K, 56 * K]], (fx, fy) =>
    rampDither(BASALT, 0.62 + light(fx, fy) * 0.5 - (fy / K - 52) * 0.08 + (smooth(fx / 5, fy / 3, 2) - 0.5) * 0.3, fx, fy)
  )
  const lit: Array<[number, number, Hex]> = []
  for (let fy = 0; fy < SIZE; fy++) {
    for (let fx = 0; fx < SIZE; fx++) {
      const c = rock.getFine(fx, fy)
      if (!c) continue
      const open1 = !rock.getFine(fx, fy - 1)
      const open2 = !rock.getFine(fx, fy - 2) || !rock.getFine(fx, fy - 3)
      if (open1 || open2) lit.push([fx, fy, mix(c, '#e2521c', open1 ? 0.5 : 0.25)])
      else if (Math.abs(smooth(fx / 11, fy / 6, 23) - 0.5) < 0.035 && fy > 55 * K) {
        const g = (phase + Math.floor(fx / 12)) % 4 === 0 ? 1 : 0.62
        lit.push([fx, fy, rampDither(LAVA, g - noise(fx, fy, 3) * 0.3, fx, fy)])
      }
    }
  }
  for (const [fx, fy, c] of lit) rock.setFine(fx, fy, c)
  rock.outline(0.7)
  p.blit(rock, 0, 0)
  // Talons curling over the rock lip.
  for (const lx of [29, 33]) {
    const fx = lx * K
    p.rect(fx - 3, Math.round(104 * E), 6, 2, LEG[1]!)
    p.setFine(fx - 4, Math.round(105 * E), '#2a140a')
    p.setFine(fx - 4, Math.round(106 * E), '#2a140a')
    p.setFine(fx + 5, Math.round(105 * E), '#2a140a')
    p.setFine(fx + 5, Math.round(106 * E), '#2a140a')
    p.setFine(fx - 1, Math.round(104 * E), LEG[2]!)
  }

  p.outline(0.55)

  /* ---- Fire: wisps licking off the tips, embers drifting up. ---- */
  const tipY = (y: number, k: number): number => Math.round((y - lift * k) * K)
  wisp(p, 10 - (phase % 2), tipY(6, 1.5), 6 + (phase % 2) * 2, -2, phase)
  wisp(p, 4, tipY(14, 1), 4 + (flick(1) % 2) * 2, -2, phase + 5)
  wisp(p, 38, tipY(1, 1.3), 4 + (flick(2) % 2) * 2, -1, phase + 7)
  wisp(p, 76 - (flick(0) % 2) * 2, 15 - (flick(0) === 2 ? 2 : 0), 5 + (flick(3) % 2) * 2, -1, phase + 3)
  wisp(p, 67 - (flick(1) % 2) * 2, 19, 4 + (flick(2) % 2), -2, phase + 9)
  wisp(p, 61 - (flick(2) % 2) * 2, 27, 3, -1, phase + 11)
  for (let i = 0; i < 8; i++) {
    const t = ((phase + i * 1.37) % 4) / 4
    const ex = [24, 92, 40, 104, 14, 70, 56, 110][i]! + Math.round(Math.sin(t * 6 + i) * 2.4)
    const ey = [60, 64, 26, 30, 88, 6, 4, 56][i]! - Math.round(t * 20)
    if (ey < 0 || p.getFine(ex, ey)) continue
    p.setFine(ex, ey, t < 0.5 ? '#fff2b0' : '#f5832a')
    if (t < 0.4) p.setFine(ex, ey + 1, '#e2521c')
  }
  return p
}

export const phoenixSprite: PixelSprite = spriteFrom([0, 1, 2, 3].map(phoenixFrame), 150, 1)
