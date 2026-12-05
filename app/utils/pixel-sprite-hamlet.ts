/**
 * Hearthwick: the lived-in village. Timber houses, a thatched cottage, the
 * bakery, the Hearth & Hound inn, a small chapel, a mill with a big water
 * wheel, plus market stalls, a fountain, a wagon and lots of small village
 * props. Painted in code with pixel-paint, lit from the top left.
 *
 * Art is painted at 16 px per tile and exported at 2x.
 */
import { Paint, mix, noise, rampDither, shade, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

type Ramp = readonly Hex[]

const WOOD: Ramp = ['#2a1a12', '#46291a', '#66402a', '#855a3a', '#a57649', '#c4986a']
const PLASTER: Ramp = ['#a8957f', '#c4b296', '#dccdb0', '#eee2c6', '#fbf3dc']
const TILE: Ramp = ['#43191a', '#6e2a24', '#93392b', '#b44f35', '#d26b45', '#e8895a']
const THATCH: Ramp = ['#5a4220', '#7d5e2a', '#a17d38', '#c49c4a', '#e0bf6a', '#f2dc92']
const STONE: Ramp = ['#463f3b', '#645b54', '#847a6e', '#a39886', '#c1b6a1', '#dbd1bd']
const SLATE: Ramp = ['#232b3a', '#35445a', '#4a5f7b', '#647c9a', '#839bb6', '#a3b8cc']
const BRICK: Ramp = ['#51231f', '#76352a', '#964834', '#b15d3e', '#c97849', '#dd9660']
const GLASS: Ramp = ['#8c3d14', '#c4651c', '#eb9230', '#ffbf4a', '#ffe08a', '#fff4c4']
const LEAF: Ramp = ['#1f3d22', '#2f5a2c', '#437a35', '#5e9a42', '#86bb5a']
const WOOD_LIGHT: Ramp = ['#6b4128', '#8c5a36', '#ad7647', '#c9955f', '#e0b27e', '#f0cb9a']
const WATER: Ramp = ['#244a72', '#31689a', '#4b8cc0', '#79b6dc', '#b4dcf0', '#eaf8ff']
const STRAW: Ramp = ['#8a6420', '#b08a2e', '#d3ac45', '#ecc962', '#fadf8c']
const IRON: Ramp = ['#1c1e24', '#33373f', '#4d525c', '#6f7580', '#9aa1ab']

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

type WallKind = 'plaster' | 'stone' | 'brick' | 'plank'

function wall(p: Paint, x0: number, y0: number, w: number, h: number, kind: WallKind, seed = 1, tint?: Ramp): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const u = (x - x0) / Math.max(1, w - 1)
      const v = (y - y0) / Math.max(1, h - 1)
      let l = 0.66 - u * 0.24 + (1 - v) * 0.06
      if (kind === 'plaster') {
        l += (noise(x, y, seed) - 0.5) * 0.14 + (noise(x >> 2, y >> 1, seed + 4) - 0.5) * 0.1
        p.set(x, y, rampDither(tint ?? PLASTER, l, x, y))
      } else if (kind === 'stone') {
        const r = Math.floor((y - y0) / 5)
        const ry = (y - y0) % 5
        const off = (r * 5 + seed) % 7
        const bx = Math.floor((x - x0 + off) / 7)
        const rx = (x - x0 + off) % 7
        const ramp = tint ?? STONE
        if (ry === 4 || rx === 6) {
          p.set(x, y, ramp[1]!)
        } else {
          let ll = l - 0.08 + (noise(bx, r, seed) - 0.5) * 0.3
          if (ry === 0) ll += 0.14
          if (rx === 0) ll += 0.08
          p.set(x, y, rampDither(ramp, ll, x, y))
        }
      } else if (kind === 'brick') {
        const r = Math.floor((y - y0) / 3)
        const ry = (y - y0) % 3
        const off = (r % 2) * 3
        const rx = (x - x0 + off) % 6
        const bx = Math.floor((x - x0 + off) / 6)
        if (ry === 2 || rx === 5) {
          p.set(x, y, mix(BRICK[1]!, '#e2c4a0', 0.28 + (1 - u) * 0.12))
        } else {
          const ll = l + (noise(bx, r, seed) - 0.5) * 0.35 + (ry === 0 ? 0.1 : 0)
          p.set(x, y, rampDither(tint ?? BRICK, ll, x, y))
        }
      } else {
        const rx = (x - x0) % 4
        if (rx === 3) p.set(x, y, (tint ?? WOOD)[1]!)
        else p.set(x, y, rampDither(tint ?? WOOD, l + (noise(Math.floor((x - x0) / 4), 0, seed) - 0.5) * 0.35 + (noise(x, y, seed) - 0.5) * 0.1, x, y))
      }
    }
  }
}

type RoofKind = 'tile' | 'thatch' | 'slate'

interface RoofOpts {
  xl: number
  xr: number
  y0: number
  y1: number
  inset: number
  kind: RoofKind
  ramp?: Ramp
  seed?: number
}

/** A hip roof seen from the front: a trapezoid sloping away, with a ridge cap. */
function roof(p: Paint, o: RoofOpts): void {
  const ramp = o.ramp ?? (o.kind === 'tile' ? TILE : o.kind === 'thatch' ? THATCH : SLATE)
  const seed = o.seed ?? 3
  const H = o.y1 - o.y0
  for (let y = o.y0; y < o.y1; y++) {
    const t = (y - o.y0) / H
    const L = Math.round(o.xl + o.inset * (1 - t))
    const R = Math.round(o.xr - o.inset * (1 - t))
    for (let x = L; x <= R; x++) {
      const u = (x - L) / Math.max(1, R - L)
      let l = 0.74 - u * 0.3 - t * 0.06
      const yy = y - o.y0
      if (o.kind === 'tile') {
        const r = Math.floor(yy / 4)
        const ry = yy % 4
        const cx = (x + (r % 2) * 3) % 6
        if (ry === 3) l -= 0.34
        else if (ry === 0) l += 0.12
        if (cx === 0) l -= 0.22
        l += (noise(Math.floor((x + (r % 2) * 3) / 6), r, seed) - 0.5) * 0.22
      } else if (o.kind === 'slate') {
        const r = Math.floor(yy / 3)
        const ry = yy % 3
        const cx = (x + (r % 2) * 3) % 6
        if (ry === 2) l -= 0.3
        else if (ry === 0) l += 0.08
        if (cx === 0) l -= 0.2
        l += (noise(Math.floor((x + (r % 2) * 3) / 6), r, seed) - 0.5) * 0.2
      } else {
        const ry = yy % 5
        l += (noise(x, Math.floor(yy / 3), seed) - 0.5) * 0.38
        if (ry === 4) l -= 0.28
        if (ry === 0) l += 0.1
        l += (noise(Math.floor(x / 2), yy, seed + 1) - 0.5) * 0.14
        if (y >= o.y1 - 2 && noise(x, y, seed + 9) > 0.55) continue
      }
      let c = rampDither(ramp, l, x, y)
      if (x === L || x === R) c = shade(c, 0.72)
      if (y === o.y1 - 1) c = shade(c, 0.6)
      p.set(x, y, c)
    }
  }
  // Ridge cap.
  const cap = ramp
  for (let x = Math.round(o.xl + o.inset) - 1; x <= Math.round(o.xr - o.inset) + 1; x++) {
    p.set(x, o.y0, cap[cap.length - 2]!)
    p.set(x, o.y0 + 1, shade(cap[cap.length - 2]!, 0.82 + (x % 2) * 0.05))
  }
}

/** Darken the wall just under the eaves. */
function eave(p: Paint, x0: number, x1: number, y: number): void {
  const f = [0.55, 0.72, 0.88]
  for (let dy = 0; dy < f.length; dy++) {
    for (let x = x0; x < x1; x++) {
      const c = p.get(x, y + dy)
      if (c) p.set(x, y + dy, shade(c, f[dy]!))
    }
  }
}

function flowers(p: Paint, x: number, y: number, w: number, seed: number, cols: readonly Hex[] = ['#e8556a', '#ffd24a', '#f4f0ff', '#ff8fb4']): void {
  for (let i = 0; i < w; i++) {
    const hgt = 2 + Math.floor(noise(i, 0, seed) * 2)
    for (let k = 0; k < hgt; k++) p.set(x + i, y - k, LEAF[1 + ((i + k) % 3)]!)
  }
  for (let i = 0; i < w; i += 2) {
    const cx = x + i + (noise(i, 1, seed) > 0.5 ? 1 : 0)
    const cy = y - 2 - Math.floor(noise(i, 2, seed) * 2)
    const c = cols[Math.floor(noise(i, 3, seed) * cols.length)]!
    p.set(cx, cy, c)
    p.set(cx, cy - 1, shade(c, 1.25))
  }
}

interface WinOpts {
  shutter?: Hex
  box?: boolean
  trim?: Hex
  seed?: number
}

function windowW(p: Paint, x: number, y: number, w: number, h: number, o: WinOpts = {}): void {
  const trim = o.trim ?? '#f1e7ce'
  if (o.shutter) {
    const sr: Ramp = [shade(o.shutter, 0.6), shade(o.shutter, 0.82), o.shutter, shade(o.shutter, 1.2)]
    for (const sx of [x - 3, x + w + 1]) {
      for (let yy = y - 1; yy < y + h + 1; yy++) {
        for (let k = 0; k < 2; k++) {
          const slat = (yy - y) % 3 === 2
          p.set(sx + k, yy, slat ? sr[0]! : sr[k === 0 ? 3 : 2]!)
        }
      }
    }
  }
  p.rect(x - 1, y - 1, w + 2, h + 2, (px, py) => shade(trim, 0.82 + (px === x - 1 || py === y - 1 ? 0.18 : 0)))
  p.rect(x, y, w, h, (px, py, u, v) => rampDither(GLASS, 0.3 + v * 0.55 - u * 0.12 + (noise(px, py, 5) - 0.5) * 0.1, px, py))
  const mx = x + Math.floor(w / 2)
  const my = y + Math.floor(h / 2)
  for (let yy = y; yy < y + h; yy++) p.set(mx, yy, shade(trim, 0.72))
  for (let xx = x; xx < x + w; xx++) p.set(xx, my, shade(trim, 0.72))
  p.set(x, y, GLASS[5]!)
  p.set(x + 1, y, GLASS[4]!)
  p.rect(x - 2, y + h + 1, w + 4, 1, shade(trim, 0.9))
  for (let xx = x - 2; xx < x + w + 2; xx++) {
    const c = p.get(xx, y + h + 2)
    if (c) p.set(xx, y + h + 2, shade(c, 0.7))
  }
  if (o.box) {
    p.rect(x - 1, y + h, w + 2, 3, (_px, py) => (py === y + h ? WOOD[4]! : py === y + h + 1 ? WOOD[3]! : WOOD[1]!))
    flowers(p, x - 1, y + h - 1, w + 2, o.seed ?? 7)
  }
}

interface DoorOpts {
  round?: boolean
  ramp?: Ramp
  frame?: Hex
  glass?: boolean
}

function door(p: Paint, x: number, y: number, w: number, h: number, o: DoorOpts = {}): void {
  const ramp = o.ramp ?? WOOD
  const frame = o.frame ?? STONE[2]!
  const r = w / 2
  const inside = (px: number, py: number, pad: number): boolean => {
    if (!o.round) return true
    if (py >= y + r) return true
    const dx = px + 0.5 - (x + r)
    const dy = py + 0.5 - (y + r)
    const rr = r + pad
    return dx * dx + dy * dy <= rr * rr
  }
  for (let py = y - 1; py < y + h; py++) {
    for (let px = x - 1; px < x + w + 1; px++) {
      if (inside(px, py, 1)) p.set(px, py, shade(frame, 0.8 + (px < x + 1 ? 0.2 : 0) + (py < y ? 0.1 : 0)))
    }
  }
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      if (!inside(px, py, 0)) continue
      const pl = (px - x) % 3
      const u = (px - x) / (w - 1)
      let l = 0.62 - u * 0.22 + (noise(px, py, 2) - 0.5) * 0.1
      if (pl === 2) l -= 0.3
      p.set(px, py, rampDither(ramp, l, px, py))
    }
  }
  // Iron straps and a brass handle.
  const sy1 = y + Math.floor(h * 0.28)
  const sy2 = y + Math.floor(h * 0.72)
  for (let px = x; px < x + w; px++) {
    if (p.get(px, sy1)) p.set(px, sy1, IRON[1]!)
    if (p.get(px, sy2)) p.set(px, sy2, IRON[1]!)
  }
  p.set(x + w - 3, y + Math.floor(h * 0.55), '#f2cd5a')
  p.set(x + w - 3, y + Math.floor(h * 0.55) + 1, '#b58a2a')
  if (o.glass) {
    p.rect(x + 2, y + 2, w - 4, 3, (px, py, _u, v) => rampDither(GLASS, 0.5 + v * 0.4, px, py))
  }
}

function step(p: Paint, x: number, y: number, w: number): void {
  p.rect(x, y, w, 2, (px, py) => (py === y ? STONE[5]! : px === x + w - 1 ? STONE[2]! : STONE[3]!))
  p.rect(x + 1, y + 2, w - 2, 1, STONE[1]!)
}

function chimney(p: Paint, x: number, y: number, w: number, h: number, ramp: Ramp = BRICK, kind: WallKind = 'brick', seed = 5): void {
  wall(p, x, y, w, h, kind, seed, ramp)
  for (let yy = y; yy < y + h; yy++) {
    const c = p.get(x + w - 1, yy)
    if (c) p.set(x + w - 1, yy, shade(c, 0.62))
    const c2 = p.get(x + w - 2, yy)
    if (c2) p.set(x + w - 2, yy, shade(c2, 0.82))
  }
  p.rect(x - 1, y, w + 2, 2, (px, py) => (py === y ? ramp[5]! : px > x + w - 3 ? ramp[1]! : ramp[3]!))
  p.rect(x, y + 2, w, 1, ramp[0]!)
  // Soot at the mouth.
  p.rect(x + 1, y, w - 2, 1, ramp[0]!)
}

/** Rising chimney smoke: three soft puffs on a loop. */
function smoke(p: Paint, x: number, y: number, phase: number, frames = 3): void {
  for (let i = 0; i < 3; i++) {
    const t = (phase / frames + i / 3) % 1
    const px = x + t * 3 + Math.sin(t * 5 + i * 2) * 1.2
    const py = y - 1 - t * 8
    const r = 1.9 + t * 2
    p.ellipse(px, py, r, r * 0.85, (qx, qy, u, v) => {
      if (t > 0.5 && noise(qx, qy, i + 11) < (t - 0.4) * 1.1) return null
      const k = u * 0.6 + v * 0.8
      return k > 0.35 ? '#aaa5a8' : k < -0.4 ? '#f4f2f1' : '#d6d3d3'
    })
  }
}

function pole(p: Paint, x: number, y0: number, y1: number, w = 2): void {
  p.rect(x, y0, w, y1 - y0, (_px, _py, u) => (u < 0.5 ? WOOD[4]! : WOOD[2]!))
}

/** Soft dark contact pixels under feet. */
function contact(p: Paint, x: number, y: number, w: number): void {
  for (let i = 0; i < w; i++) {
    if (!p.get(x + i, y)) p.set(x + i, y, '#2a2418')
  }
}


/* ------------------------------------------------------------------ */
/* Village house A: timber frame, red tile roof                         */
/* ------------------------------------------------------------------ */

function houseAFrame(phase: number): Paint {
  const p = new Paint(48, 52)
  wall(p, 5, 28, 38, 24, 'plaster', 2)
  // Stone footing.
  wall(p, 5, 48, 38, 4, 'stone', 3)
  // Timber frame: corner posts, top beam, mid rail, braces.
  const beam = (x: number, y: number, w: number, h: number): void =>
    p.rect(x, y, w, h, (px, py) => (py === y || px === x ? WOOD[4]! : py === y + h - 1 || px === x + w - 1 ? WOOD[1]! : WOOD[2]!))
  beam(5, 28, 38, 2)
  beam(5, 28, 2, 21)
  beam(41, 28, 2, 21)
  beam(17, 30, 2, 19)
  beam(30, 30, 2, 19)
  beam(5, 44, 38, 2)
  for (let i = 0; i < 4; i++) {
    p.set(7 + i, 33 - i, WOOD[2]!)
    p.set(7 + i, 34 - i, WOOD[3]!)
    p.set(40 - i, 33 - i, WOOD[2]!)
    p.set(40 - i, 34 - i, WOOD[3]!)
  }
  windowW(p, 9, 33, 6, 7, { box: true, seed: 3 })
  windowW(p, 34, 33, 6, 7, { box: true, seed: 8, shutter: '#4f7a5a' })
  door(p, 20, 33, 9, 17, { glass: true })
  step(p, 18, 50, 13)
  // Hanging lantern by the door.
  p.rect(31, 36, 1, 1, IRON[1]!)
  p.rect(30, 37, 3, 3, (px, py) => (px === 31 && py === 38 ? '#fff4c4' : GLASS[3]!))
  roof(p, { xl: 1, xr: 46, y0: 13, y1: 29, inset: 9, kind: 'tile', seed: 4 })
  eave(p, 5, 43, 29)
  // Attic vent and chimney.
  chimney(p, 33, 9, 6, 14)
  p.outline(0.5)
  smoke(p, 35, 8, phase)
  return p
}

export const villageHouseA: PixelSprite = spriteFrom([0, 1, 2].map(houseAFrame), 420)

/* ------------------------------------------------------------------ */
/* Village house B: stone cottage under thatch                          */
/* ------------------------------------------------------------------ */

function houseB(): Paint {
  const p = new Paint(48, 52)
  wall(p, 6, 30, 36, 22, 'stone', 4)
  chimney(p, 9, 4, 6, 20, STONE, 'stone', 2)
  roof(p, { xl: 0, xr: 47, y0: 9, y1: 32, inset: 8, kind: 'thatch', seed: 6 })
  eave(p, 6, 42, 32)
  // Little eyebrow window in the thatch.
  p.ellipse(31, 24, 4.5, 3, (px, py) => shade(THATCH[1]!, 0.8 + (py - 21) * 0.02 + noise(px, py, 2) * 0.1))
  p.rect(28, 24, 7, 1, THATCH[3]!)
  windowW(p, 29, 22, 5, 3, {})
  // Round-top door in a stone arch with ivy.
  door(p, 19, 35, 10, 16, { round: true, ramp: ['#1f3b34', '#2d5a4c', '#3f7a64', '#58977c'], frame: STONE[3]! })
  step(p, 17, 50, 14)
  windowW(p, 9, 37, 6, 7, { box: true, seed: 11, shutter: '#4a8c88' })
  windowW(p, 34, 37, 6, 7, { box: true, seed: 12, shutter: '#4a8c88' })
  // Creeping ivy up the right corner.
  for (let y = 33; y < 50; y++) {
    const w = 1 + Math.floor(noise(0, y, 3) * 3)
    for (let k = 0; k < w; k++) p.set(41 - k, y, LEAF[1 + ((y + k) % 4)]!)
  }
  p.outline(0.5)
  return p
}

export const villageHouseB: PixelSprite = spriteFrom([houseB()], 600)

/* ------------------------------------------------------------------ */
/* Dormer used by the bigger houses                                     */
/* ------------------------------------------------------------------ */

function dormer(p: Paint, cx: number, y: number, kind: RoofKind): void {
  const hw = 7
  wall(p, cx - hw + 1, y + 6, hw * 2 - 2, 8, 'plaster', 9)
  windowW(p, cx - 2, y + 7, 5, 5, { shutter: '#4b78b4' })
  const ramp = kind === 'slate' ? SLATE : TILE
  p.poly([[cx - hw - 1, y + 7], [cx, y - 1], [cx + hw + 1, y + 7]], (px, py, u, v) => {
    const row = Math.floor((py - y) / 3)
    let l = 0.7 - u * 0.3 - v * 0.05
    if ((py - y) % 3 === 2) l -= 0.3
    if ((px + row * 3) % 6 === 0) l -= 0.18
    return rampDither(ramp, l, px, py)
  })
  eave(p, cx - hw + 1, cx + hw - 1, y + 7)
}

/* ------------------------------------------------------------------ */
/* Village house C: two storeys, blue shutters, slate and a dormer      */
/* ------------------------------------------------------------------ */

function houseC(): Paint {
  const p = new Paint(64, 56)
  wall(p, 6, 24, 52, 32, 'plaster', 6, ['#9fa3a8', '#bcc0bf', '#d6d6cb', '#ece8d8', '#faf5e4'])
  wall(p, 6, 52, 52, 4, 'stone', 5)
  const beam = (x: number, y: number, w: number, h: number): void =>
    p.rect(x, y, w, h, (px, py) => (py === y ? WOOD[4]! : py === y + h - 1 ? WOOD[1]! : px === x ? WOOD[3]! : WOOD[2]!))
  beam(6, 38, 52, 2)
  beam(6, 24, 2, 28)
  beam(56, 24, 2, 28)
  // Upper floor windows with blue shutters and one with a balcony.
  windowW(p, 12, 28, 7, 8, { shutter: '#3f78bd' })
  windowW(p, 29, 28, 7, 8, { shutter: '#3f78bd' })
  windowW(p, 45, 28, 7, 8, { shutter: '#3f78bd' })
  // Balcony under the middle window.
  p.rect(25, 37, 15, 2, (_px, py) => (py === 37 ? WOOD[4]! : WOOD[2]!))
  for (let x = 26; x < 40; x += 3) p.rect(x, 33, 1, 4, WOOD[3]!)
  p.rect(25, 33, 15, 1, WOOD[4]!)
  // Lower windows and the door.
  windowW(p, 12, 43, 7, 8, { shutter: '#3f78bd', box: true, seed: 21 })
  windowW(p, 45, 43, 7, 8, { shutter: '#3f78bd', box: true, seed: 22 })
  door(p, 27, 40, 10, 14, { frame: '#e6dcc2', ramp: ['#1b3556', '#27497a', '#3a6aa5', '#5489c4'], glass: true })
  step(p, 25, 54, 14)
  // Wall-mounted lantern.
  p.set(40, 43, IRON[1]!)
  p.rect(39, 44, 3, 3, (px, py) => (px === 40 && py === 45 ? '#fff4c4' : GLASS[3]!))
  roof(p, { xl: 1, xr: 62, y0: 7, y1: 25, inset: 14, kind: 'slate', seed: 8 })
  eave(p, 6, 58, 25)
  dormer(p, 32, 8, 'slate')
  chimney(p, 12, 0, 6, 15, STONE, 'stone', 4)
  p.outline(0.5)
  return p
}

export const villageHouseC: PixelSprite = spriteFrom([houseC()], 600)

/* ------------------------------------------------------------------ */
/* Bakery: warm brick, striped awning, hanging pretzel                  */
/* ------------------------------------------------------------------ */

function awning(p: Paint, x0: number, x1: number, y0: number, y1: number, a: Hex, b: Hex): void {
  const H = y1 - y0
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / H
    const L = Math.round(x0 - t * 2)
    const R = Math.round(x1 + t * 2)
    for (let x = L; x <= R; x++) {
      const stripe = Math.floor((x - x0 + 40) / 4) % 2 === 0
      const base = stripe ? a : b
      let c = shade(base, 1.08 - ((x - L) / (R - L)) * 0.28 - t * 0.12)
      if (y === y1) {
        c = shade(base, 0.7)
      }
      if (y === y0) c = shade(base, 1.18)
      p.set(x, y, c)
    }
  }
  // Scalloped lip.
  for (let x = Math.round(x0 - 2); x <= Math.round(x1 + 2); x++) {
    const stripe = Math.floor((x - x0 + 40) / 4) % 2 === 0
    if (((x - x0 + 40) % 4) === 1 || ((x - x0 + 40) % 4) === 2) p.set(x, y1 + 1, shade(stripe ? a : b, 0.8))
  }
}

function loaf(p: Paint, x: number, y: number, w = 4): void {
  p.ellipse(x, y, w / 2, 1.5, (_px, _py, u, v) => (v < -0.2 ? '#e8b668' : u > 0.3 ? '#a8692c' : '#cf8f44'))
  p.set(x - 1, y - 1, '#f8dc9a')
}

function bakeryFrame(phase: number): Paint {
  const p = new Paint(48, 54)
  wall(p, 5, 28, 38, 26, 'brick', 3)
  wall(p, 5, 50, 38, 4, 'stone', 6)
  const post = (x: number, y: number, h: number): void => p.rect(x, y, 2, h, (px) => (px === x ? WOOD[4]! : WOOD[2]!))
  post(5, 28, 22)
  post(41, 28, 22)
  p.rect(5, 28, 38, 2, (_px, py) => (py === 28 ? WOOD[4]! : WOOD[1]!))
  // Shop window with loaves on the sill.
  windowW(p, 10, 40, 13, 8, { trim: '#e9d7b0' })
  p.rect(9, 48, 15, 2, (_px, py) => (py === 48 ? WOOD[5]! : WOOD[2]!))
  loaf(p, 13, 47)
  loaf(p, 18, 47, 5)
  loaf(p, 22, 47)
  door(p, 29, 37, 10, 15, { glass: true, ramp: ['#3a2316', '#5a3822', '#7b4e2e', '#9a6a3f'] })
  step(p, 27, 52, 14)
  awning(p, 9, 38, 31, 36, '#c8402f', '#f3e8cc')
  for (let x = 8; x < 41; x++) {
    const c = p.get(x, 38)
    if (c) p.set(x, 38, shade(c, 0.6))
  }
  // Hanging pretzel sign on an iron bracket.
  p.line(43, 31, 47, 31, IRON[2]!)
  p.set(44, 32, IRON[3]!)
  p.set(46, 32, IRON[3]!)
  p.rect(43, 33, 5, 7, (px, py) => (px === 43 || py === 33 || px === 47 || py === 39 ? WOOD[3]! : '#ecdcae'))
  for (const [px, py] of [[44, 35], [45, 35], [46, 35], [44, 36], [46, 36], [45, 37], [44, 38], [46, 38], [45, 36]] as const) p.set(px, py, '#a8601f')
  p.set(45, 36, '#ecdcae')
  roof(p, { xl: 1, xr: 46, y0: 13, y1: 29, inset: 9, kind: 'tile', seed: 9, ramp: ['#3f1a1c', '#68291f', '#8d3a26', '#b04d2d', '#cf6a3c', '#e68a52'] })
  eave(p, 5, 43, 29)
  chimney(p, 30, 9, 7, 14)
  p.outline(0.5)
  smoke(p, 33, 8, phase)
  return p
}

export const bakery: PixelSprite = spriteFrom([0, 1, 2].map(bakeryFrame), 420)

/* ------------------------------------------------------------------ */
/* Tavern: the Hearth & Hound                                           */
/* ------------------------------------------------------------------ */

function barrel(p: Paint, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2
  p.ellipse(cx, y + h / 2, w / 2, h / 2 + 0.5, (px, py, u, v) => {
    const band = (py - y) % 5 === 0
    if (band) return IRON[2]!
    return rampDither(WOOD, 0.55 - u * 0.3 - v * 0.05 + (px % 3 === 0 ? -0.12 : 0), px, py)
  })
  p.ellipse(cx, y + 1.5, w / 2 - 0.5, 1.5, (px, py) => rampDither(WOOD, 0.8, px, py))
}

function tavernFrame(phase: number): Paint {
  const p = new Paint(64, 68)
  wall(p, 3, 34, 52, 34, 'plaster', 12)
  wall(p, 3, 64, 52, 4, 'stone', 14)
  const beam = (x: number, y: number, w: number, h: number): void =>
    p.rect(x, y, w, h, (px, py) => (py === y || px === x ? WOOD[4]! : py === y + h - 1 || px === x + w - 1 ? WOOD[1]! : WOOD[2]!))
  // Upper floor overhangs a little.
  beam(2, 46, 54, 3)
  for (const x of [3, 19, 36, 53]) {
    beam(x, 34, 2, 12)
    beam(x, 49, 2, 15)
  }
  beam(3, 34, 52, 2)
  for (let i = 0; i < 4; i++) {
    for (const bx of [5, 21, 38]) {
      p.set(bx + i, 40 - i, WOOD[2]!)
      p.set(bx + i, 41 - i, WOOD[3]!)
    }
  }
  windowW(p, 8, 37, 8, 8, { shutter: '#8f3a2c' })
  windowW(p, 25, 37, 8, 8, { shutter: '#8f3a2c' })
  windowW(p, 42, 37, 8, 8, { shutter: '#8f3a2c' })
  windowW(p, 8, 53, 8, 8, { box: true, seed: 31 })
  windowW(p, 42, 53, 8, 8, { box: true, seed: 32 })
  // Double door.
  door(p, 24, 49, 11, 17, { glass: true, ramp: ['#3a2316', '#5a3822', '#7b4e2e', '#9a6a3f'] })
  p.rect(29, 50, 1, 16, WOOD[0]!)
  step(p, 22, 66, 15)
  // Lamps beside the door.
  for (const lx of [21, 37]) {
    p.set(lx, 52, IRON[1]!)
    p.rect(lx - 1, 53, 3, 3, (px, py) => (px === lx && py === 54 ? '#fff4c4' : GLASS[3]!))
  }
  roof(p, { xl: 0, xr: 58, y0: 15, y1: 35, inset: 17, kind: 'tile', seed: 14 })
  eave(p, 3, 55, 35)
  dormer(p, 29, 16, 'tile')
  chimney(p, 13, 9, 7, 17, BRICK, 'brick', 4)
  chimney(p, 41, 9, 7, 17, BRICK, 'brick', 8)
  // Hanging sign with a mug.
  p.rect(55, 40, 8, 2, (_px, py) => (py === 40 ? WOOD[4]! : WOOD[1]!))
  p.line(58, 42, 58, 43, IRON[3]!)
  p.line(62, 42, 62, 43, IRON[3]!)
  p.rect(56, 43, 8, 10, (px, py) => (px === 56 || py === 43 || px === 63 || py === 52 ? WOOD[2]! : '#e7d3a0'))
  p.rect(58, 48, 4, 4, (px) => (px === 58 ? '#b9833e' : '#9a6a30'))
  p.rect(58, 47, 4, 1, '#fbf6e4')
  p.set(57, 47, '#fbf6e4')
  p.rect(62, 49, 1, 2, '#9a6a30')
  p.set(60, 45, '#fbf6e4')
  // Bench and barrel outside.
  p.rect(38, 62, 15, 2, (_px, py) => (py === 62 ? WOOD[5]! : WOOD[3]!))
  p.rect(39, 64, 2, 3, WOOD[2]!)
  p.rect(50, 64, 2, 3, WOOD[2]!)
  contact(p, 39, 67, 2)
  contact(p, 50, 67, 2)
  barrel(p, 4, 58, 9, 10)
  p.outline(0.5)
  smoke(p, 16, 8, phase)
  smoke(p, 44, 8, phase + 1)
  return p
}

export const tavern: PixelSprite = spriteFrom([0, 1, 2].map(tavernFrame), 420)

/* ------------------------------------------------------------------ */
/* Small chapel                                                         */
/* ------------------------------------------------------------------ */

function stainedWindow(p: Paint, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2
  for (let yy = y - 1; yy < y + h + 1; yy++) {
    for (let xx = x - 1; xx < x + w + 1; xx++) {
      const inRect = xx >= x && xx < x + w && yy >= y && yy < y + h
      const top = yy < y + w / 2
      const dx = xx + 0.5 - cx
      const dy = yy + 0.5 - (y + w / 2)
      const inArch = top ? dx * dx + dy * dy <= (w / 2) * (w / 2) : inRect
      const inFrame = top ? dx * dx + dy * dy <= (w / 2 + 1) * (w / 2 + 1) : xx >= x - 1 && xx < x + w + 1 && yy < y + h + 1
      if (!inFrame) continue
      if (!inArch) {
        p.set(xx, yy, STONE[4]!)
        continue
      }
      const blue = (xx + yy) % 4 < 2
      p.set(xx, yy, blue ? ['#2c5aa8', '#4a82d0'][yy % 2]! : ['#e8a62c', '#ffd25a'][yy % 2]!)
    }
  }
  for (let yy = y; yy < y + h; yy++) p.set(Math.floor(cx), yy, STONE[1]!)
}

function chapelFrame(): Paint {
  const p = new Paint(48, 64)
  wall(p, 5, 40, 38, 24, 'stone', 7)
  roof(p, { xl: 2, xr: 45, y0: 29, y1: 41, inset: 12, kind: 'slate', seed: 5 })
  eave(p, 5, 43, 41)
  stainedWindow(p, 9, 45, 5, 11)
  stainedWindow(p, 34, 45, 5, 11)
  // Bell tower, flush with the front.
  wall(p, 15, 14, 18, 50, 'stone', 3, [STONE[0]!, STONE[1]!, STONE[2]!, STONE[3]!, STONE[4]!, STONE[5]!])
  p.rect(15, 26, 18, 1, STONE[5]!)
  p.rect(15, 27, 18, 1, STONE[1]!)
  p.rect(15, 41, 18, 1, STONE[5]!)
  p.rect(15, 42, 18, 1, STONE[1]!)
  // Belfry arch with the bell.
  p.ellipse(24, 19, 4.5, 4.5, (px, py, u, v) => (v < 0 ? rampDither(['#14121a', '#241f2a'], 0.5 + u * 0.2, px, py) : null))
  p.rect(20, 19, 9, 6, (px, py, _u, v) => rampDither(['#14121a', '#241f2a', '#302a38'], 0.3 + v * 0.3, px, py))
  p.ellipse(24, 21, 2.5, 2.2, (_px, _py, u, v) => (v > 0.5 ? '#8a5a18' : u < -0.2 ? '#ffe07a' : '#e8b030'))
  p.rect(22, 23, 5, 1, '#8a5a18')
  p.set(24, 24, '#4a2e0c')
  // Rose window.
  p.ellipse(24, 34, 5.5, 5.5, (px, py) => shade(STONE[4]!, 0.85 + (py < 34 ? 0.15 : 0) + (px < 24 ? 0.05 : 0)))
  p.ellipse(24, 34, 4, 4, (px, py, u, v) => {
    const a = Math.atan2(v, u)
    const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8)
    if (Math.sqrt(u * u + v * v) < 0.3) return '#fff0a8'
    const spoke = Math.abs(((a + Math.PI) / (Math.PI * 2)) * 8 - Math.round(((a + Math.PI) / (Math.PI * 2)) * 8)) < 0.1
    if (spoke) return STONE[1]!
    return seg % 2 === 0 ? rampDither(['#2c5aa8', '#4a82d0'], 0.5 + v * 0.4, px, py) : rampDither(['#e8a62c', '#ffd25a'], 0.5 - v * 0.4, px, py)
  })
  // Arched door.
  door(p, 19, 46, 10, 16, { round: true, frame: STONE[4]! })
  step(p, 17, 62, 14)
  // Spire.
  p.poly([[12, 15], [24, 3], [36, 15]], (px, py, u, v) => {
    const r = Math.floor((py - 3) / 3)
    let l = 0.7 - u * 0.34 - v * 0.04
    if ((py - 3) % 3 === 2) l -= 0.3
    if ((px + r * 3) % 6 === 0) l -= 0.16
    return rampDither(SLATE, l, px, py)
  })
  p.rect(12, 15, 24, 1, SLATE[1]!)
  eave(p, 15, 33, 16)
  // Cross finial.
  p.set(24, 0, '#f2cd5a')
  p.set(24, 1, '#f2cd5a')
  p.set(24, 2, '#b58a2a')
  p.set(23, 1, '#f2cd5a')
  p.set(25, 1, '#b58a2a')
  p.outline(0.5)
  return p
}

export const chapelSmall: PixelSprite = spriteFrom([chapelFrame()], 600)

/* ------------------------------------------------------------------ */
/* Water wheel house                                                    */
/* ------------------------------------------------------------------ */

const WHEEL_CX = 50
const WHEEL_CY = 38.5
const WHEEL_WOOD: Ramp = ['#3a2416', '#5c3a22', '#7e5231', '#a2703f', '#c79257', '#e2b479']

function waterWheel(p: Paint, frame: number): void {
  const rot = (frame * Math.PI) / 16
  const cx = WHEEL_CX
  const cy = WHEEL_CY
  const spoke = (a: number, r0: number, r1: number, col: (t: number) => Hex, w: number): void => {
    p.line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, (_x, _y, t) => col(t), w)
  }
  // Axle beam back to the house.
  p.rect(36, 37, 12, 3, (_x, py) => (py === 37 ? WHEEL_WOOD[4]! : py === 39 ? WHEEL_WOOD[0]! : WHEEL_WOOD[2]!))
  // Spokes.
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4
    const side = (-Math.cos(a) - Math.sin(a)) * 0.5
    spoke(a, 2, 9.6, () => rampDither(WHEEL_WOOD, 0.6 + side * 0.4, Math.round(cx + Math.cos(a) * 6), Math.round(cy + Math.sin(a) * 6)), 2)
  }
  // Rim, then the bucket drum: boards with dark pockets between them.
  for (let y = Math.floor(cy - 14); y <= cy + 14; y++) {
    for (let x = cx - 14; x <= cx + 14; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const d = Math.sqrt(dx * dx + dy * dy)
      const lit = (-dx - dy) / 17
      if (d > 9.2 && d <= 10.6) p.set(x, y, rampDither(WHEEL_WOOD, 0.66 + lit * 0.45, x, y))
      else if (d > 10.6 && d <= 13.6) {
        const f = ((((Math.atan2(dy, dx) - rot) / (Math.PI / 4)) % 1) + 1) % 1
        const board = f < 0.3
        const l = board ? 0.78 + lit * 0.4 - (d > 12.8 ? 0.2 : 0) : 0.18 + (f - 0.3) * 0.3 + lit * 0.2
        p.set(x, y, rampDither(WHEEL_WOOD, l, x, y))
      }
    }
  }
  // Hub.
  p.ellipse(cx, cy, 2.8, 2.8, (x, y, u, v) => rampDither(IRON, 0.45 - u * 0.2 - v * 0.2, x, y))
  p.set(cx - 1, cy - 1, IRON[4]!)
  p.set(cx, cy, IRON[0]!)
}

function millFrame(frame: number): Paint {
  const p = new Paint(64, 56)
  // House: timber over stone.
  wall(p, 2, 26, 36, 25, 'plaster', 17)
  wall(p, 2, 39, 36, 12, 'stone', 18)
  const beam = (x: number, y: number, w: number, h: number): void =>
    p.rect(x, y, w, h, (px, py) => (py === y || px === x ? WOOD[4]! : py === y + h - 1 || px === x + w - 1 ? WOOD[1]! : WOOD[2]!))
  beam(2, 26, 36, 2)
  beam(2, 26, 2, 13)
  beam(36, 26, 2, 13)
  beam(2, 37, 36, 2)
  beam(23, 28, 2, 9)
  for (let i = 0; i < 4; i++) {
    p.set(5 + i, 31 - i, WOOD[2]!)
    p.set(5 + i, 32 - i, WOOD[3]!)
  }
  windowW(p, 28, 30, 5, 6, { shutter: '#4a6c90' })
  windowW(p, 7, 29, 5, 6, { box: true, seed: 41 })
  windowW(p, 28, 42, 5, 6, { box: true, seed: 43, shutter: '#4a6c90' })
  door(p, 13, 34, 10, 17, { ramp: ['#2c1c12', '#4a2f1c', '#6a4528', '#8a6035'], frame: STONE[4]! })
  step(p, 11, 50, 14)
  // Sacks by the door.
  for (const [sx, sy] of [[5, 46], [9, 47]] as const) {
    p.ellipse(sx + 2, sy + 2.5, 2.8, 3, (px, py, u, v) => rampDither(['#8a7048', '#b9a070', '#d9c595', '#efe0b6'], 0.55 - u * 0.25 - v * 0.15, px, py))
    p.rect(sx + 1, sy - 1, 3, 1, '#6a5430')
  }
  roof(p, { xl: 0, xr: 42, y0: 9, y1: 27, inset: 8, kind: 'tile', seed: 21, ramp: ['#3f1a1c', '#68291f', '#8d3a26', '#b04d2d', '#cf6a3c', '#e68a52'] })
  eave(p, 2, 38, 27)
  dormer(p, 20, 8, 'tile')
  chimney(p, 29, 3, 6, 15, STONE, 'stone', 3)
  // Millrace: a wooden flume feeding the top of the wheel.
  p.rect(37, 22, 18, 4, (px, py) => (py === 22 ? WOOD[5]! : py === 25 ? WOOD[0]! : px === 54 ? WOOD[1]! : WOOD[2]!))
  p.rect(38, 22, 16, 1, (px) => rampDither(WATER, 0.55 + ((px + frame * 2) % 5 === 0 ? 0.3 : 0), px, 22))
  p.rect(40, 26, 2, 3, WOOD[1]!)
  p.rect(40, 26, 1, 3, WOOD[3]!)
  // Falling water onto the wheel.
  for (let y = 24; y < 31; y++) {
    const l = (y + frame * 2) % 4 === 0
    p.set(54, y, l ? WATER[5]! : WATER[3]!)
    p.set(55, y, l ? WATER[4]! : WATER[2]!)
  }
  waterWheel(p, frame)
  // The pool: the wheel dips in; foam and ripples.
  const pool = (x: number, y: number, u: number, v: number): Hex | null => {
    const wave = Math.sin((x + frame * 2.5) * 0.9 + y) > 0.55
    const l = 0.5 - v * 0.15 + (wave ? 0.3 : 0) - u * 0.05 + (noise(x, y, 2) - 0.5) * 0.15
    return rampDither(WATER, l, x, y)
  }
  p.ellipse(50, 53.5, 13.5, 2.8, (x, y, u, v) => pool(x, y, u, v))
  // Foam where the paddles bite.
  for (let i = 0; i < 6; i++) {
    const fx = 40 + i * 4 + ((frame + i) % 3)
    const fy = 51 + ((i + frame) % 2)
    p.set(fx, fy, '#f4fcff')
    p.set(fx + 1, fy, WATER[4]!)
    if ((i + frame) % 3 === 0) p.set(fx, fy - 1, '#ffffff')
  }
  // Drips off the rising paddles on the right.
  for (let i = 0; i < 4; i++) {
    const dx = 59 + ((i * 3 + frame) % 3)
    const dy = 40 + ((i * 3 + frame * 2) % 8)
    p.set(dx, dy, WATER[4]!)
    p.set(dx, dy + 1, WATER[3]!)
  }
  p.outline(0.5)
  return p
}

export const waterWheelHouse: PixelSprite = spriteFrom([0, 1, 2, 3].map(millFrame), 160)

/* ------------------------------------------------------------------ */
/* Market stalls                                                        */
/* ------------------------------------------------------------------ */

type Goods = (p: Paint) => void

function stall(awningA: Hex, goods: Goods): Paint {
  const p = new Paint(34, 30)
  // Back shadow under the canopy, posts, counter.
  p.rect(3, 10, 28, 9, (px, py) => rampDither(['#2a1a12', '#46291a', '#66402a'], 0.2 + (py - 10) * 0.03 + (px > 20 ? 0 : 0.05), px, py))
  pole(p, 3, 8, 28)
  pole(p, 29, 8, 28)
  goods(p)
  // Counter: a plank front with a lit top edge.
  p.rect(2, 19, 30, 2, (_px, py) => (py === 19 ? WOOD[5]! : WOOD[4]!))
  p.rect(3, 21, 28, 8, (px, py) => {
    const plank = (px - 3) % 7 === 6
    return plank ? WOOD[1]! : rampDither(WOOD, 0.74 - ((px - 3) / 28) * 0.22 - (py - 21) * 0.015 + (noise(px, py, 4) - 0.5) * 0.08, px, py)
  })
  p.rect(3, 28, 28, 1, WOOD[0]!)
  contact(p, 3, 29, 2)
  contact(p, 29, 29, 2)
  awning(p, 3, 30, 3, 10, awningA, '#f3e8cc')
  p.outline(0.5)
  return p
}

function crate(p: Paint, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, (px, py) => (py === y ? WOOD[5]! : px === x ? WOOD[4]! : py === y + h - 1 || px === x + w - 1 ? WOOD[1]! : WOOD[3]!))
}

function dots(p: Paint, x: number, y: number, w: number, h: number, cols: readonly Hex[], seed: number): void {
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      if ((xx + yy) % 2 === 0) {
        const c = cols[Math.floor(noise(xx, yy, seed) * cols.length)]!
        p.set(x + xx, y + yy, c)
        if (noise(xx, yy, seed + 5) > 0.7) p.set(x + xx, y + yy - 1, shade(c, 1.3))
      }
    }
  }
}

function fruitGoods(p: Paint): void {
  crate(p, 5, 15, 10, 5)
  crate(p, 17, 15, 11, 5)
  p.ellipse(10, 14, 5, 2.4, (px, py, u, v) => rampDither(['#8a1e22', '#c83a32', '#e8584a', '#ff8a70'], 0.55 - u * 0.2 - v * 0.2, px, py))
  p.ellipse(22.5, 14, 5.5, 2.4, (px, py, u, v) => rampDither(['#6a3a10', '#c07020', '#e8982c', '#ffc858'], 0.55 - u * 0.2 - v * 0.2, px, py))
  dots(p, 6, 12, 9, 3, ['#ff8a70', '#8a1e22', '#c83a32'], 3)
  dots(p, 18, 12, 10, 3, ['#ffc858', '#e8982c', '#b4d24a'], 7)
  // Greens hanging from the beam.
  for (let x = 6; x < 28; x += 5) {
    p.line(x, 10, x, 12, '#3f7a35')
    p.set(x, 13, '#7fc04a')
  }
}

function breadGoods(p: Paint): void {
  p.rect(5, 17, 24, 2, WOOD[4]!)
  loaf(p, 8, 16, 6)
  loaf(p, 15, 16, 5)
  loaf(p, 22, 16, 6)
  loaf(p, 12, 13, 5)
  loaf(p, 19, 13, 6)
  loaf(p, 26, 14, 4)
  // Baguettes in a basket.
  p.rect(5, 12, 1, 5, '#e0a850')
  p.rect(6, 11, 1, 6, '#c88a38')
  // Hanging pretzels.
  for (const x of [11, 16, 21]) {
    p.line(x, 10, x, 11, IRON[3]!)
    p.rect(x - 1, 11, 3, 2, '#a8601f')
    p.set(x, 11, '#2a1a12')
  }
}

function fabricGoods(p: Paint): void {
  const cols: Hex[] = ['#d84a6a', '#4a7ad0', '#f0c850', '#8a5ac8', '#f4f0e0']
  for (let i = 0; i < 5; i++) {
    const x = 5 + i * 5
    p.rect(x, 13, 4, 6, (px, py) => rampDither([shade(cols[i]!, 0.6), shade(cols[i]!, 0.85), cols[i]!, shade(cols[i]!, 1.2)], 0.9 - (px - x) * 0.3 + ((py + px) % 5 === 0 ? -0.2 : 0), px, py))
    p.ellipse(x + 2, 13, 2, 1, shade(cols[i]!, 1.25))
    p.set(x + 2, 13, shade(cols[i]!, 0.6))
  }
  // A bolt of cloth draped over the front.
  p.rect(11, 19, 4, 4, '#4a7ad0')
  p.rect(11, 22, 4, 1, shade('#4a7ad0', 0.7))
  // Hanging ribbons.
  for (const [x, c] of [[8, '#f0c850'], [14, '#d84a6a'], [24, '#f4f0e0']] as const) p.line(x, 10, x, 13, c)
}

export const marketStallRed: PixelSprite = spriteFrom([stall('#c8402f', fruitGoods)], 600)
export const marketStallBlue: PixelSprite = spriteFrom([stall('#3f6cc0', breadGoods)], 600)
export const marketStallGreen: PixelSprite = spriteFrom([stall('#3f9a58', fabricGoods)], 600)

/* ------------------------------------------------------------------ */
/* Fountain                                                             */
/* ------------------------------------------------------------------ */

function fountainFrame(frame: number): Paint {
  const p = new Paint(36, 30)
  const cx = 18
  // Basin body and rim.
  p.ellipse(cx, 21, 17.5, 8.5, (x, y, u, v) => rampDither(STONE, 0.5 - u * 0.25 - v * 0.15 + (noise(x, y, 1) - 0.5) * 0.15, x, y))
  p.ellipse(cx, 17.5, 17.5, 9, (x, y, u, v) => rampDither(STONE, 0.78 - u * 0.2 - v * 0.2 + (noise(x, y, 2) - 0.5) * 0.12, x, y))
  // Mortar joints on the body.
  for (let x = 2; x < 34; x += 5) for (let y = 23; y < 29; y++) if (p.get(x, y)) p.set(x, y, STONE[1]!)
  // Water surface.
  p.ellipse(cx, 18, 14.5, 6.6, (x, y, u, v) => {
    const ring = Math.sqrt(u * u * 1.0 + v * v * 1.0)
    const ripple = Math.sin(ring * 9 - frame * 1.6) > 0.7
    return rampDither(WATER, 0.42 + v * 0.1 - u * 0.08 + (ripple ? 0.28 : 0) + (noise(x, y, 3) - 0.5) * 0.08, x, y)
  })
  // Inner lip shadow on the far side.
  for (let x = 5; x < 31; x++) {
    for (let y = 11; y < 14; y++) {
      const c = p.get(x, y)
      if (c && WATER.includes(c)) p.set(x, y, shade(c, 0.78))
    }
  }
  // Pillar and upper bowl.
  p.rect(cx - 2.5, 8, 5, 10, (_x, _y, u) => (u < 0.3 ? STONE[5]! : u < 0.7 ? STONE[4]! : STONE[2]!))
  p.ellipse(cx, 18, 3.4, 1.4, (_x, _y, u) => (u < 0 ? STONE[2]! : STONE[1]!))
  p.ellipse(cx, 11.5, 8, 3.2, (x, y, u, v) => rampDither(STONE, 0.78 - u * 0.2 - v * 0.2, x, y))
  p.ellipse(cx, 11, 6.4, 2.3, (x, y, u) => rampDither(WATER, 0.5 + u * -0.1 + ((x + frame) % 3 === 0 ? 0.2 : 0), x, y))
  p.rect(cx - 1, 4, 2, 6, (_x, _y, u) => (u < 0.5 ? STONE[4]! : STONE[2]!))
  p.rect(cx - 2, 3, 4, 1, STONE[5]!)
  // Splashes in the basin.
  for (const sx of [cx - 8, cx + 8, cx - 4, cx + 4]) p.set(sx + (frame % 2), 18 + (frame >> 1), '#f2fcff')
  p.outline(0.55)
  // Water arcs from the spout, animated.
  for (const dir of [-1, -0.62, 0.62, 1]) {
    for (let k = 0; k < 9; k++) {
      const sp = (((k + frame * 2.25) / 9) % 1)
      const x = cx + dir * sp * 11
      const y = 3 + sp * sp * 14 - sp * 6
      p.set(x, y, sp > 0.8 ? WATER[3]! : k % 2 === 0 ? WATER[5]! : WATER[4]!)
      if (k % 3 === 0) p.set(x + (dir > 0 ? -1 : 1), y, WATER[3]!)
    }
  }
  for (let k = 0; k < 3; k++) p.set(cx, 3 - k + (frame % 2), WATER[5 - k]!)
  p.set(cx - 5 + (frame % 2), 11, '#ffffff')
  p.set(cx + 5 - (frame % 2), 11, '#ffffff')
  return p
}

export const fountain: PixelSprite = spriteFrom([0, 1, 2, 3].map(fountainFrame), 200)

/* ------------------------------------------------------------------ */
/* Wagon, woodpile, laundry                                             */
/* ------------------------------------------------------------------ */

function wheel(p: Paint, cx: number, cy: number, r: number, rot: number): void {
  p.ellipse(cx, cy, r, r, (x, y, u, v) => rampDither(WOOD, 0.34 - u * 0.1 - v * 0.1, x, y))
  p.ellipse(cx, cy, r - 1.4, r - 1.4, (x, y) => (y < cy - 1 ? WOOD[2]! : WOOD[1]!))
  p.ellipse(cx, cy, r - 1.4, r - 1.4, null)
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3
    p.line(cx, cy, cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), WOOD[4]!)
  }
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (d > r - 1.4 && d <= r) p.set(x, y, rampDither(WOOD, 0.8 + (-(x - cx) - (y - cy)) / (r * 4), x, y))
    }
  }
  p.ellipse(cx, cy, 1.6, 1.6, IRON[2]!)
  p.set(cx, cy, IRON[4]!)
}

function wagonFrame(): Paint {
  const p = new Paint(36, 24)
  // Hay heap first (behind the side boards).
  p.ellipse(15, 9, 14, 6.5, (x, y, u, v) => rampDither(STRAW, 0.62 - u * 0.2 - v * 0.28 + (noise(x, y, 3) - 0.5) * 0.4, x, y))
  for (let i = 0; i < 9; i++) {
    const sx = 4 + Math.floor(noise(i, 1, 2) * 22)
    const sy = 4 + Math.floor(noise(i, 2, 2) * 6)
    p.line(sx, sy, sx + 2, sy - 2, STRAW[4]!)
  }
  // Wooden bed.
  p.rect(2, 12, 27, 7, (px, py) => {
    if (py === 12) return WOOD[5]!
    if (py === 18) return WOOD[0]!
    return (px + 3) % 7 === 0 ? WOOD[1]! : rampDither(WOOD, 0.6 - ((px - 2) / 27) * 0.22 + (noise(px, py, 6) - 0.5) * 0.12, px, py)
  })
  p.rect(2, 15, 27, 1, WOOD[1]!)
  // Shafts and driver's rail.
  p.rect(29, 16, 7, 2, (_x, py) => (py === 16 ? WOOD[4]! : WOOD[2]!))
  p.rect(33, 14, 3, 2, WOOD[3]!)
  p.rect(1, 9, 2, 3, WOOD[2]!)
  wheel(p, 9, 18, 5.5, 0.3)
  wheel(p, 24, 18, 5.5, 0.9)
  p.outline(0.5)
  contact(p, 5, 23, 8)
  contact(p, 20, 23, 8)
  return p
}

export const wagon: PixelSprite = spriteFrom([wagonFrame()], 600)

function woodpileFrame(): Paint {
  const p = new Paint(18, 14)
  const BARK = ['#3a2316', '#5a3822', '#7a4e2e', '#9a6a3f']
  // Horizontal split logs, stacked and staggered; cream cut ends on the left.
  const rows: ReadonlyArray<readonly [number, number, number]> = [[11, 0, 12], [8, 1, 11], [5, 0, 12], [2, 2, 8]]
  rows.forEach(([y, x, w], r) => {
    for (let k = 0; k < 3; k++) {
      p.rect(x, y + k, w, 1, (px, py) => {
        if (px < x + 2) return k === 1 ? '#efd29c' : k === 0 ? '#e0bd82' : '#b8894f'
        const grain = noise(px >> 1, py, r) > 0.7 ? -0.12 : 0
        return rampDither(BARK, (k === 0 ? 0.78 : k === 1 ? 0.55 : 0.22) + grain - (px - x) * 0.008, px, py)
      })
    }
    p.set(x + 1, y + 1, '#b0793f')
    p.set(x, y + 1, '#c9a066')
    p.set(x + w - 1, y + 1, BARK[0]!)
  })
  // Chopping block with an axe.
  p.rect(13, 9, 5, 5, (_x, py, u) => (py > 10 ? rampDither(['#3a2416', '#5a3822', '#7a4e2e'], 0.55 - u * 0.4, 1, 1) : WOOD[3]!))
  p.ellipse(15.5, 9.5, 2.8, 1.5, (x, y, u) => rampDither(['#b8884e', '#d8ae70', '#efd29c'], 0.6 - u * 0.25 + (noise(x, y, 2) - 0.5) * 0.2, x, y))
  p.line(15, 9, 17, 2, WOOD[3]!, 1)
  p.rect(14, 2, 4, 3, (_x, _y, u) => (u < 0.4 ? IRON[4]! : IRON[2]!))
  p.set(17, 4, IRON[1]!)
  p.outline(0.5)
  return p
}

export const woodpile: PixelSprite = spriteFrom([woodpileFrame()], 600)

function laundryFrame(frame: number): Paint {
  const p = new Paint(34, 26)
  pole(p, 2, 3, 26)
  pole(p, 30, 3, 26)
  p.line(4, 4, 30, 4, '#d8cdb0')
  for (let x = 5; x < 30; x++) p.set(x, 4 + Math.round(Math.sin(((x - 4) / 26) * Math.PI) * 1.5), '#d8cdb0')
  const sw = frame === 0 ? 0 : 1
  const cloth = (x: number, w: number, h: number, c: Hex, kind: 'shirt' | 'trouser' | 'sheet' | 'sock'): void => {
    const top = 5 + Math.round(Math.sin(((x - 4) / 26) * Math.PI) * 1.5)
    for (let yy = 0; yy < h; yy++) {
      const skew = Math.round((yy / h) * sw * 1.4)
      let ww = w
      let ox = 0
      if (kind === 'shirt' && yy < 3) {
        ww = w + 3
        ox = -1
      }
      if (kind === 'trouser' && yy > h * 0.45) {
        const half = Math.floor(w / 2)
        for (const lx of [0, half + 1]) {
          for (let k = 0; k < half; k++) p.set(x + lx + k + skew, top + yy, shade(c, 1.05 - (lx + k) * 0.03 - (k === 0 ? 0 : 0.1)))
        }
        continue
      }
      for (let k = 0; k < ww; k++) {
        const light = 1.1 - (k / ww) * 0.3 - (yy % 4 === 3 && kind === 'sheet' ? 0.1 : 0)
        p.set(x + ox + k + skew, top + yy, shade(c, light))
      }
    }
    p.set(x + 1, top - 1, '#8a5a30')
    p.set(x + w - 2, top - 1, '#8a5a30')
  }
  cloth(6, 6, 8, '#f2eee2', 'shirt')
  cloth(14, 5, 10, '#4a72c0', 'trouser')
  cloth(21, 7, 9, '#d8504a', 'sheet')
  cloth(26, 3, 4, '#f0c850', 'sock')
  contact(p, 1, 25, 4)
  contact(p, 29, 25, 4)
  p.outline(0.5)
  return p
}

export const laundryLine: PixelSprite = spriteFrom([0, 1].map(laundryFrame), 700)

/* ------------------------------------------------------------------ */
/* Small props                                                          */
/* ------------------------------------------------------------------ */

function flowerBoxFrame(): Paint {
  const p = new Paint(16, 10)
  p.rect(0, 6, 16, 4, (px, py) => (py === 6 ? WOOD[5]! : py === 9 ? WOOD[0]! : (px + 1) % 5 === 0 ? WOOD[1]! : rampDither(WOOD, 0.62 - (px / 16) * 0.2, px, py)))
  p.ellipse(8, 5, 8, 3.2, (x, y, u, v) => rampDither(LEAF, 0.45 - u * 0.15 - v * 0.2 + (noise(x, y, 4) - 0.5) * 0.4, x, y))
  const cols: Hex[] = ['#e8556a', '#ffd24a', '#f4f0ff', '#ff8fb4', '#7aa8ff']
  for (let i = 0; i < 7; i++) {
    const x = 1 + i * 2 + (i % 2)
    const y = 1 + ((i * 3) % 3)
    const c = cols[i % cols.length]!
    p.set(x, y, c)
    p.set(x + 1, y, shade(c, 0.85))
    p.set(x, y - 1, shade(c, 1.25))
    p.set(x, y + 1, c)
  }
  p.outline(0.55)
  return p
}

export const flowerBox: PixelSprite = spriteFrom([flowerBoxFrame()], 600)

function signpostFrame(): Paint {
  const p = new Paint(14, 24)
  p.rect(6, 2, 3, 22, (_x, _y, u) => (u < 0.34 ? WOOD[4]! : u < 0.7 ? WOOD[3]! : WOOD[1]!))
  p.rect(6, 1, 3, 1, WOOD[5]!)
  const board = (pts: ReadonlyArray<readonly [number, number]>, y0: number): void => {
    p.poly(pts, (x, y, u, v) => {
      if ((y - y0) % 6 === 5) return WOOD[1]!
      return rampDither(WOOD, 0.74 - u * 0.12 - v * 0.2 + (noise(x, y, 5) - 0.5) * 0.12, x, y)
    })
  }
  board([[1, 4], [10, 4], [13, 6.5], [10, 9], [1, 9]], 4)
  board([[13, 11], [4, 11], [1, 13.5], [4, 16], [13, 16]], 11)
  for (const x of [3, 4, 6, 7]) p.set(x, 6, WOOD[1]!)
  for (const x of [6, 7, 9, 10]) p.set(x, 13, WOOD[1]!)
  p.set(7, 5, IRON[3]!)
  p.set(7, 12, IRON[3]!)
  contact(p, 5, 23, 5)
  p.outline(0.5)
  return p
}

export const signpost: PixelSprite = spriteFrom([signpostFrame()], 600)

function haystackFrame(): Paint {
  const p = new Paint(20, 18)
  p.ellipse(8.5, 11, 8.5, 7, (x, y, u, v) => rampDither(STRAW, 0.7 - u * 0.2 - v * 0.3 + (noise(x, y, 3) - 0.5) * 0.18, x, y))
  for (let i = 0; i < 14; i++) {
    const sx = 2 + Math.floor(noise(i, 1, 4) * 12)
    const sy = 5 + Math.floor(noise(i, 2, 4) * 10)
    const c = noise(i, 3, 4) > 0.5 ? STRAW[4]! : STRAW[1]!
    if (p.get(sx, sy) && p.get(sx + 1, sy + 2)) p.line(sx, sy, sx + 1, sy + 2, c)
  }
  for (let x = 1; x < 17; x++) if (p.get(x, 16)) p.set(x, 17, STRAW[1]!)
  p.outline(0.5)
  p.set(1, 17, STRAW[3]!)
  p.set(17, 17, STRAW[2]!)
  // Pitchfork stuck upright in the ground beside it.
  p.rect(17, 2, 1, 12, WOOD[4]!)
  p.rect(18, 2, 1, 12, WOOD[2]!)
  p.rect(15, 13, 5, 1, IRON[3]!)
  for (const x of [15, 17, 19]) p.rect(x, 14, 1, 3, IRON[3]!)
  return p
}

export const haystack: PixelSprite = spriteFrom([haystackFrame()], 600)

function pumpkin(p: Paint, cx: number, cy: number, rx: number, ry: number): void {
  const O = ['#8a3a0c', '#c25a14', '#e8802a', '#ffa850', '#ffc878']
  p.ellipse(cx, cy, rx, ry, (x, y, u, v) => {
    const rib = Math.abs(Math.sin(u * 3.1)) < 0.2 ? -0.25 : 0
    return rampDither(O, 0.55 - u * 0.25 - v * 0.2 + rib, x, y)
  })
  p.rect(Math.round(cx) - 1, Math.round(cy - ry) - 1, 2, 2, '#4f6a2a')
  p.set(Math.round(cx), Math.round(cy - ry) - 2, '#6a8a3a')
}

function pumpkinFrame(): Paint {
  const p = new Paint(18, 12)
  // Vines and leaves.
  p.line(2, 5, 7, 3, LEAF[2]!)
  p.line(7, 3, 12, 4, LEAF[2]!)
  p.line(12, 4, 16, 2, LEAF[1]!)
  for (const [x, y] of [[3, 4], [8, 2], [13, 3], [16, 1]] as const) {
    p.rect(x - 1, y - 1, 3, 2, LEAF[3]!)
    p.set(x - 1, y - 1, LEAF[4]!)
    p.set(x + 1, y, LEAF[0]!)
  }
  pumpkin(p, 9, 5.6, 3.6, 2.9)
  pumpkin(p, 4, 9, 3.6, 2.9)
  pumpkin(p, 13, 9, 4.2, 3.1)
  p.outline(0.55)
  return p
}

export const pumpkinPatch: PixelSprite = spriteFrom([pumpkinFrame()], 600)

function cratesFrame(): Paint {
  const p = new Paint(20, 18)
  const crateAt = (x: number, y: number, w: number, h: number, seed: number): void => {
    p.rect(x, y, w, h, (px, py, u, v) => {
      if (py === y) return WOOD[5]!
      if (px === x || px === x + w - 1 || py === y + h - 1) return WOOD[1]!
      if ((py - y) % 4 === 0) return WOOD[2]!
      return rampDither(WOOD, 0.66 - u * 0.2 - v * 0.1 + (noise(px, py, seed) - 0.5) * 0.14, px, py)
    })
    for (let i = 0; i < Math.min(w, h) - 2; i++) p.set(x + 1 + i, y + 1 + i, WOOD[2]!)
  }
  crateAt(0, 9, 11, 9, 1)
  crateAt(2, 2, 8, 7, 2)
  // Grain sack, tied at the neck.
  p.ellipse(15, 13, 4.6, 5, (x, y, u, v) => rampDither(['#8a7048', '#b9a070', '#d9c595', '#efe0b6'], 0.58 - u * 0.28 - v * 0.2 + (noise(x, y, 9) - 0.5) * 0.12, x, y))
  p.rect(13, 6, 5, 4, (x, y, u) => rampDither(['#8a7048', '#b9a070', '#d9c595', '#efe0b6'], 0.55 - u * 0.25 + (y % 2) * 0.05, x, y))
  p.rect(13, 8, 5, 1, '#9a4a2a')
  p.rect(12, 5, 7, 1, '#c8b080')
  p.set(13, 5, '#efe0b6')
  p.set(19, 17, '#e8c860')
  p.set(11, 17, '#e8c860')
  p.outline(0.5)
  return p
}

export const cratesAndSacks: PixelSprite = spriteFrom([cratesFrame()], 600)

function wellFrame(): Paint {
  const p = new Paint(22, 30)
  // Stone ring: body then rim and the dark mouth.
  p.ellipse(11, 25.5, 10.4, 4.5, (x, y, u, v) => (((x + (y > 25 ? 3 : 0)) % 6 === 0 && y > 23) || y === 27 ? STONE[1]! : rampDither(STONE, 0.5 - u * 0.25 - v * 0.1 + (noise(x, y, 6) - 0.5) * 0.2, x, y)))
  p.ellipse(11, 22.5, 10.4, 4.6, (x, y, u, v) => rampDither(STONE, 0.8 - u * 0.2 - v * 0.2 + (noise(x, y, 5) - 0.5) * 0.15, x, y))
  p.ellipse(11, 22.2, 7.8, 3, (x, y, u, v) => rampDither(['#0d1620', '#1b2b3d', '#2e4a66'], 0.2 + v * 0.35 - u * 0.05, x, y))
  // Posts, beam and crank.
  p.rect(2, 9, 2, 15, (_x, _y, u) => (u < 0.5 ? WOOD[4]! : WOOD[2]!))
  p.rect(18, 9, 2, 15, (_x, _y, u) => (u < 0.5 ? WOOD[4]! : WOOD[2]!))
  p.rect(2, 12, 18, 2, (_x, py) => (py === 12 ? WOOD[5]! : WOOD[2]!))
  p.line(20, 13, 21, 17, IRON[3]!)
  p.set(21, 18, WOOD[4]!)
  p.line(11, 14, 11, 17, '#cbb98a')
  // Bucket.
  p.rect(8, 17, 6, 5, (px, py) => (py === 17 ? WOOD[5]! : py === 19 || py === 21 ? IRON[2]! : px < 10 ? WOOD[4]! : WOOD[2]!))
  p.rect(9, 17, 4, 1, WATER[3]!)
  // Shingled roof.
  roof(p, { xl: 0, xr: 21, y0: 1, y1: 10, inset: 6, kind: 'tile', ramp: WOOD_LIGHT, seed: 12 })
  eave(p, 2, 20, 10)
  p.outline(0.5)
  return p
}

export const villageWell: PixelSprite = spriteFrom([wellFrame()], 600)

/* ------------------------------------------------------------------ */

export const hamletSprites = {
  villageHouseA,
  villageHouseB,
  villageHouseC,
  bakery,
  tavern,
  chapelSmall,
  marketStallRed,
  marketStallBlue,
  marketStallGreen,
  fountain,
  waterWheelHouse,
  wagon,
  woodpile,
  laundryLine,
  flowerBox,
  signpost,
  haystack,
  pumpkinPatch,
  cratesAndSacks,
  villageWell
}
