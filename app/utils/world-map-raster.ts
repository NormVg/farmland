/**
 * Map rasterisers for the minimap and the full world chart.
 *
 * Both write RGBA pixels straight into a buffer for one putImageData. On the
 * vast map that replaces one to four million fillRect calls, which held the
 * main thread for most of a second, with a few milliseconds of array writes.
 * The pixels are the ones the old fillRect drawing produced, computed directly.
 */

export type PixelRgb = readonly [number, number, number]

/** '#rrggbb' as [r, g, b]. */
export function hexRgb(hex: string): PixelRgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** A palette keyed by ground character, as a lookup by character code. */
export function paletteByCode(palette: Readonly<Record<string, string>>): Array<PixelRgb | undefined> {
  const out: Array<PixelRgb | undefined> = []
  for (const [ch, hex] of Object.entries(palette)) out[ch.charCodeAt(0)] = hexRgb(hex)
  return out
}

export interface RasterObject {
  type: string
  x: number
  y: number
  width?: number
  height?: number
}

/** One pixel per tile: ground colours, then object footprints on top. */
export function paintMinimap(
  px: Uint8ClampedArray,
  ground: readonly string[],
  W: number,
  H: number,
  groundRgb: ReadonlyArray<PixelRgb | undefined>,
  fallback: PixelRgb,
  objects: readonly RasterObject[],
  objectHex: (type: string) => string | null
): void {
  for (let y = 0; y < H; y += 1) {
    const row = ground[y] ?? ''
    for (let x = 0; x < W; x += 1) {
      const c = groundRgb[row.charCodeAt(x)] ?? fallback
      const i = (y * W + x) * 4
      px[i] = c[0]
      px[i + 1] = c[1]
      px[i + 2] = c[2]
      px[i + 3] = 255
    }
  }
  for (const object of objects) {
    const hex = objectHex(object.type)
    if (hex === null) continue
    const c = hexRgb(hex)
    const x1 = Math.min(W, object.x + Math.max(1, Math.floor(object.width ?? 1)))
    const y1 = Math.min(H, object.y + Math.max(1, Math.floor(object.height ?? 1)))
    for (let y = Math.max(0, object.y); y < y1; y++) {
      for (let x = Math.max(0, object.x); x < x1; x++) {
        const i = (y * W + x) * 4
        px[i] = c[0]
        px[i + 1] = c[1]
        px[i + 2] = c[2]
      }
    }
  }
}

const WATER = 126 // '~'
const CLIFF = 88 // 'X'

/**
 * The chart floor, S pixels per tile: each tile gently shaded by `hash`, a
 * foam line on the water side of every shore, a faint rim on cliff tops.
 * `px` is (W*S) x ((rowEnd-rowStart)*S) RGBA: the tile rows from rowStart
 * up to rowEnd, so a big chart can be painted in strips through one small
 * buffer instead of one buffer the size of the whole chart.
 */
export function paintChartFloor(
  px: Uint8ClampedArray,
  ground: readonly string[],
  W: number,
  H: number,
  S: number,
  groundRgb: ReadonlyArray<PixelRgb | undefined>,
  fallback: PixelRgb,
  hash: (x: number, y: number) => number,
  rowStart = 0,
  rowEnd = H
): void {
  const PW = W * S
  const oy = rowStart * S
  // Past the top and bottom rows reads as sea; past the side edges as
  // nothing, so the side rims keep their foam line as they always have.
  const code = (x: number, y: number): number => {
    if (y < 0 || y >= H) return WATER
    const row = ground[y] ?? ''
    return x >= 0 && x < row.length ? row.charCodeAt(x) : 0
  }
  const blend = (x0: number, y0: number, w: number, h: number, r: number, g: number, b: number, a: number): void => {
    for (let yy = y0; yy < y0 + h; yy++) {
      for (let xx = x0; xx < x0 + w; xx++) {
        const i = ((yy - oy) * PW + xx) * 4
        px[i] = Math.round(r * a + px[i]! * (1 - a))
        px[i + 1] = Math.round(g * a + px[i + 1]! * (1 - a))
        px[i + 2] = Math.round(b * a + px[i + 2]! * (1 - a))
      }
    }
  }
  for (let y = rowStart; y < rowEnd; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const ch = code(x, y)
      const c = groundRgb[ch] ?? fallback
      // Gentle per-tile variation so big fields read as terrain, not paint.
      const f = 0.94 + hash(x, y) * 0.1
      const r = Math.max(0, Math.min(255, Math.round(c[0] * f)))
      const g = Math.max(0, Math.min(255, Math.round(c[1] * f)))
      const b = Math.max(0, Math.min(255, Math.round(c[2] * f)))
      for (let yy = y * S; yy < y * S + S; yy++) {
        let i = ((yy - oy) * PW + x * S) * 4
        for (let k = 0; k < S; k++, i += 4) {
          px[i] = r
          px[i + 1] = g
          px[i + 2] = b
          px[i + 3] = 255
        }
      }
      if (ch === WATER) {
        // Foam where water meets land, on the water side.
        if (code(x, y - 1) !== WATER) blend(x * S, y * S, S, 1, 214, 238, 248, 0.75)
        if (code(x, y + 1) !== WATER) blend(x * S, y * S + S - 1, S, 1, 214, 238, 248, 0.75)
        if (code(x - 1, y) !== WATER) blend(x * S, y * S, 1, S, 214, 238, 248, 0.75)
        if (code(x + 1, y) !== WATER) blend(x * S + S - 1, y * S, 1, S, 214, 238, 248, 0.75)
      } else if (ch === CLIFF && code(x, y - 1) !== CLIFF) {
        blend(x * S, y * S, S, 1, 255, 255, 255, 0.12)
      }
    }
  }
}
