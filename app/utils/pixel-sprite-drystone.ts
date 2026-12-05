/**
 * Dry-stone paddock walls that join up. A wall tile is drawn from its
 * neighbours (N=1, E=2, S=4, W=8, as the castle walls), so straight runs,
 * corners, tees and ends meet without gaps.
 *
 * Painted at native resolution: 32x44 screen px per tile. The bottom 32
 * rows are the tile; the 12 rows above let the wall's height and its cap
 * stones rise into the tile behind, which is what makes north-south runs
 * meet the next tile seamlessly. The renderer must draw these without
 * bottom-padding compensation (some masks are transparent at the bottom).
 */
import { Paint, mix, shade, spriteFrom, type Hex } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

const W = 32
const H = 44
/** How far the cap sits above the ground it covers. */
const LIFT = 12
/** Ground row of the tile's centre line. */
const MID = H - 16
/** Half thickness of the wall on the ground. */
const HALF = 7
/** Front face height. */
const FACE = 13

const CAP: readonly Hex[] = ['#6f7268', '#878a7e', '#9fa294', '#b8baa9']
const FACE_RAMP: readonly Hex[] = ['#3e403b', '#52554d', '#666960', '#7b7e72']
const MORTAR: Hex = '#2f312c'
const MOSS: readonly Hex[] = ['#4a6a34', '#5f8540', '#7aa24e']

function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x * 73856093 ^ y * 19349663 ^ s * 83492791, 2654435761)
  h ^= h >>> 15
  return ((h >>> 0) % 1000) / 1000
}

/**
 * Irregular coursed stones: rows of varying height, each split into stones
 * of varying length. Returns the stone id and the position inside it.
 * World coordinates keep the pattern continuous from tile to tile.
 */
function stoneAt(wx: number, wy: number, seed: number): { id: number; edge: boolean; v: number } {
  const course = Math.floor(wy / 5)
  const cy = wy - course * 5
  const offset = Math.floor(hash(course, 0, seed) * 9)
  const len = 6 + Math.floor(hash(course, 1, seed) * 4)
  const sx = wx + offset
  const stone = Math.floor(sx / len)
  const cx = sx - stone * len
  const edge = cy === 4 || cx === len - 1
  return { id: stone * 31 + course * 7, edge, v: cy / 4 }
}

function wallFrame(mask: number, tileX: number, tileY: number): Paint {
  const p = new Paint(W, H, 1)
  const n = (mask & 1) !== 0
  const e = (mask & 2) !== 0
  const s = (mask & 4) !== 0
  const w = (mask & 8) !== 0
  const cx = W / 2
  // The ground footprint of the wall in this tile, as a set of spans.
  const onWall = (x: number, gy: number): boolean => {
    const inX = x >= cx - HALF && x < cx + HALF
    const inY = gy >= MID - HALF && gy < MID + HALF
    if (inX && inY) return true
    if (n && inX && gy >= H - 32 && gy < MID) return true
    if (s && inX && gy >= MID && gy < H) return true
    if (e && inY && x >= cx) return true
    if (w && inY && x < cx) return true
    return false
  }
  // Cap: the wall's top, lifted by its height.
  const capBottom = new Array<number>(W).fill(-1)
  for (let gy = H - 32; gy < H; gy++) {
    for (let x = 0; x < W; x++) {
      if (!onWall(x, gy)) continue
      const y = gy - LIFT
      const wx = tileX * W + x
      const wy = tileY * 32 + gy
      const st = stoneAt(wx, wy, 3)
      const tone = hash(st.id, 5, 9)
      let c = CAP[1 + Math.min(2, Math.floor(tone * 3))]!
      if (st.edge) c = mix(c, MORTAR, 0.55)
      // Top-left light across each rounded stone.
      if (!st.edge && st.v < 0.3) c = mix(c, CAP[3]!, 0.5)
      if (hash(wx, wy, 11) < 0.07) c = MOSS[Math.floor(hash(wx, wy, 12) * 3)]!
      p.setFine(x, y, c)
      if (y + 1 > capBottom[x]!) capBottom[x] = y + 1
    }
  }
  // Front face: below the lowest cap row of each column.
  for (let x = 0; x < W; x++) {
    const top = capBottom[x]!
    if (top < 0) continue
    for (let k = 0; k < FACE; k++) {
      const y = top + k
      if (y >= H) break
      const wx = tileX * W + x
      const wy = tileY * 32 + y + 40
      const st = stoneAt(wx, wy, 7)
      const tone = hash(st.id, 2, 4)
      let c = FACE_RAMP[1 + Math.min(2, Math.floor(tone * 3))]!
      if (st.edge) c = MORTAR
      else if (st.v < 0.3) c = shade(c, 1.18)
      if (k === 0) c = mix(c, CAP[0]!, 0.5)
      // Darker toward the ground, with grass tufts at the foot.
      if (k >= FACE - 3) c = mix(c, '#2a2c26', 0.35)
      if (k === FACE - 1 && hash(wx, 3, 8) < 0.35) c = MOSS[1]!
      p.setFine(x, y, c)
    }
  }
  return p
}

/** All sixteen join masks. The pattern is stable per mask. */
export const drystoneWallByMask: Readonly<Record<number, PixelSprite>> = Object.fromEntries(
  Array.from({ length: 16 }, (_, mask) => [mask, spriteFrom([wallFrame(mask, mask, mask * 3)], 1000, 1)])
)
