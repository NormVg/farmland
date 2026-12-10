/**
 * The ground baker: pre-renders the floor in square chunks, pixel by pixel.
 *
 * Tile art alone gives every biome seam a hard, staircased square edge. The
 * baker keeps the tile textures but decides, per pixel, which floor shows:
 *
 *  - Soft floors (grass, path, sand, snow, moss...) meet along a domain-warped
 *    boundary, so seams read as organic curves and lone tiles become blobs.
 *  - Hard floors (water, cliff, lava, crop rows, crossings) never move: their
 *    edges stay tile-exact, so what you see always matches collision.
 *  - Floors carry an elevation; where a higher floor meets a lower one the
 *    seam gets a lit rim, a darker side face and a soft cast shadow.
 *  - Broad low-frequency tinting breaks up big flat fields of one color.
 *
 * Chunks are baked lazily at native pixel size and cached (LRU), so the floor
 * pass costs a handful of drawImage calls per frame instead of one per tile.
 */

/** Deterministic 32-bit hash of an integer pair and a seed. */
export function hashCoordinates(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return h >>> 0
}

/** Smooth value noise in [-1, 1]. */
export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hashCoordinates(ix, iy, seed) / 2147483648 - 1
  const b = hashCoordinates(ix + 1, iy, seed) / 2147483648 - 1
  const c = hashCoordinates(ix, iy + 1, seed) / 2147483648 - 1
  const d = hashCoordinates(ix + 1, iy + 1, seed) / 2147483648 - 1
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** A tile texture as raw RGBA. */
/* ---------------- Procedural floors ----------------
   Paving and gravel are painted in world texel space instead of stamped from
   a 16px tile, so a courtyard is one laid floor of irregular flagstones and a
   gravel yard is loose pebbles, never a repeating brick grid. */

type Rgb3 = [number, number, number]

interface Cell {
  /** Distance to the nearest feature point, and the margin to the next. */
  d1: number
  gap: number
  /** Hash of the owning cell: its stable identity. */
  owner: number
  /** Offset from the owning feature point, in cells. */
  dx: number
  dy: number
}

const cellScratch: Cell = { d1: 0, gap: 0, owner: 0, dx: 0, dy: 0 }

/** Jittered Voronoi lookup at (fx, fy) in cell units. Reuses one scratch object. */
function voronoi(fx: number, fy: number, seed: number): Cell {
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  let d1 = 99
  let d2 = 99
  let owner = 0
  let ox = 0
  let oy = 0
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = ix + i
      const cy = iy + j
      const h = hashCoordinates(cx, cy, seed)
      const px = cx + 0.1 + ((h % 1000) / 1000) * 0.8
      const py = cy + 0.1 + (((h >>> 10) % 1000) / 1000) * 0.8
      const d = (px - fx) * (px - fx) + (py - fy) * (py - fy)
      if (d < d1) {
        d2 = d1
        d1 = d
        owner = h
        ox = fx - px
        oy = fy - py
      } else if (d < d2) d2 = d
    }
  }
  cellScratch.d1 = Math.sqrt(d1)
  cellScratch.gap = Math.sqrt(d2) - cellScratch.d1
  cellScratch.owner = owner
  cellScratch.dx = ox
  cellScratch.dy = oy
  return cellScratch
}

const FLAG_CELL = 9

/** Laid flagstones: irregular slabs with mortar joints, bevels and wear. */
export function paintPaving(wx: number, wy: number): Rgb3 {
  // A gentle warp keeps the joints from looking computed.
  const warp = valueNoise(wx / 7, wy / 7, 0x1d) * 0.9
  const cell = voronoi(wx / FLAG_CELL + warp * 0.12, wy / FLAG_CELL - warp * 0.12, 0x3f1)
  const grain = (hashCoordinates(wx, wy, 0x5a5) % 9) - 4
  const joint = 1.4 / FLAG_CELL
  if (cell.gap < joint) {
    if (hashCoordinates(wx, wy, 0x77) % 19 === 0) return [88, 116, 64]
    return [86 + grain, 82 + grain, 76 + grain]
  }
  const h = cell.owner
  const tone = (h % 27) - 13
  const warm = ((h >>> 5) % 9) - 4
  let r = 160 + tone + warm
  let g = 154 + tone
  let b = 142 + tone - warm
  // Bevel along the joint: the north-west lip catches light, the far lip shades.
  if (cell.gap < joint * 2.2) {
    if (cell.dy < 0 || cell.dx < -0.2) { r += 14; g += 14; b += 12 } else { r -= 16; g -= 16; b -= 14 }
  }
  const wear = valueNoise(wx / 6, wy / 6, 0x41 + (h % 13))
  return [r + wear * 9 + grain, g + wear * 9 + grain, b + wear * 8 + grain]
}

const PEBBLE_CELL = 3.6

/** Loose pebbles bedded in packed earth: a jittered Voronoi of small stones. */
export function paintGravel(wx: number, wy: number): Rgb3 {
  const cell = voronoi(wx / PEBBLE_CELL, wy / PEBBLE_CELL, 0x6e1)
  const grain = (hashCoordinates(wx, wy, 0x5a6) % 7) - 3
  const owner = cell.owner
  if (cell.gap < 0.22 || (owner >>> 20) % 6 === 0) {
    // Earth between the stones (and where a stone is missing).
    return [112 + grain, 98 + grain, 80 + grain]
  }
  const tone = (owner % 31) - 15
  const hue = (owner >>> 7) % 4
  let r = 150 + tone
  let g = 146 + tone
  let b = 138 + tone
  if (hue === 0) { r += 10; g += 4; b -= 6 } else if (hue === 1) { r -= 6; g -= 2; b += 6 }
  // A highlight on the top of each pebble, a shade under it.
  if (cell.dy < -0.18 && cell.gap > 0.4) { r += 18; g += 18; b += 16 } else if (cell.dy > 0.25) { r -= 16; g -= 16; b -= 14 }
  return [r + grain, g + grain, b + grain]
}

/**
 * A cliff massif, painted per texel. `fromBase` counts texels up from the
 * massif's south edge; `fromTop` counts down from its north edge (large when
 * the massif continues north). The bottom ~1.2 tiles are the sheer face;
 * everything above is the rocky plateau top.
 */
export function paintCliff(wx: number, wy: number, n: number, fromBase: number, fromTop: number): Rgb3 {
  const grain = (hashCoordinates(wx, wy, 0x7c1) % 9) - 4
  const faceHeight = n * 1.2 + valueNoise(wx / 5, 0.5, 0x2c) * n * 0.3
  if (fromBase < faceHeight) {
    // The face: tall rock columns split by dark cracks, lit at the crown and
    // falling into shadow toward the foot.
    const t = fromBase / faceHeight
    const cell = voronoi(wx / 5, wy / 16, 0x4a7)
    const tone = (cell.owner % 19) - 9
    const light = 0.62 + t * 0.4
    let r = (118 + tone) * light
    let g = (110 + tone) * light
    let b = (102 + tone) * light
    if (cell.gap < 0.12) { r *= 0.62; g *= 0.62; b *= 0.66 } else if (cell.dx < -0.25) { r *= 1.1; g *= 1.1; b *= 1.08 }
    // A bright rim where the plateau breaks into the face.
    if (faceHeight - fromBase < 1.5) { r = 176; g = 168; b = 150 }
    return [r + grain, g + grain, b + grain]
  }
  // The plateau: weathered slabs and boulders with moss in the hollows.
  const cell = voronoi(wx / 7, wy / 6, 0x4b9)
  const tone = (cell.owner % 23) - 11
  let r = 132 + tone
  let g = 126 + tone
  let b = 114 + tone
  if (cell.gap < 0.1) { r -= 26; g -= 24; b -= 22 } else if (cell.dy < -0.2) { r += 12; g += 12; b += 10 }
  const moss = valueNoise(wx / 14, wy / 14, 0x61) + valueNoise(wx / 4, wy / 4, 0x62) * 0.35
  if (moss > 0.25) {
    const m = Math.min(1, (moss - 0.25) * 2.5)
    r += (92 - r) * m * 0.7
    g += (124 - g) * m * 0.7
    b += (70 - b) * m * 0.7
  }
  // The north rim catches the light.
  if (fromTop < 2) { r += 22; g += 22; b += 18 }
  return [r + grain, g + grain, b + grain]
}

/** Volcanic ash: dark basalt grit with pale dust drifts and rare ember cracks. */
export function paintAsh(wx: number, wy: number): Rgb3 {
  const grain = (hashCoordinates(wx, wy, 0x3a1) % 11) - 5
  const dust = valueNoise(wx / 18, wy / 18, 0x3a2) + valueNoise(wx / 6, wy / 6, 0x3a3) * 0.3
  let r = 62
  let g = 57
  let b = 58
  if (dust > 0.15) {
    const d = Math.min(1, (dust - 0.15) * 2)
    r += 34 * d
    g += 32 * d
    b += 30 * d
  }
  const cell = voronoi(wx / 5, wy / 5, 0x3a4)
  if (cell.gap > 0.5 && (cell.owner % 5) === 0) { r -= 14; g -= 14; b -= 12 }
  // Thin glowing fissures, sparse and meandering.
  const crack = Math.abs(valueNoise(wx / 16, wy / 16, 0x3a5))
  if (crack < 0.016 && valueNoise(wx / 40, wy / 40, 0x3a6) > 0.35) return [236, 104 + grain * 2, 36]
  if (crack < 0.035 && valueNoise(wx / 40, wy / 40, 0x3a6) > 0.35) { r += 40; g += 10 }
  return [r + grain, g + grain, b + grain]
}

/** Lava: cooling crust plates floating on bright molten seams. */
export function paintLava(wx: number, wy: number): Rgb3 {
  const warp = valueNoise(wx / 9, wy / 9, 0x5b1)
  const cell = voronoi(wx / 7 + warp * 0.3, wy / 6 - warp * 0.3, 0x5b2)
  const grain = (hashCoordinates(wx, wy, 0x5b3) % 9) - 4
  if (cell.gap < 0.08) {
    const t = cell.gap / 0.08
    return [255, 226 - t * 90 + grain, 110 - t * 80]
  }
  if (cell.gap < 0.17) return [236 + grain, 96 + grain, 28]
  const heat = Math.max(0, 1 - (cell.gap - 0.17) / 0.35)
  const tone = (cell.owner % 15) - 7
  return [
    78 + tone + heat * 90 + grain,
    34 + tone * 0.5 + heat * 22 + grain,
    28 + tone * 0.5 + grain
  ]
}

/** Floors painted procedurally, by kind name. */
const PAINTERS: Readonly<Record<string, (wx: number, wy: number) => Rgb3>> = {
  paving: paintPaving,
  gravel: paintGravel,
  ash: paintAsh,
  lava: paintLava
}

/** Organic floors that may also turn a quarter per tile (square art only). */
const TURNABLE: ReadonlySet<string> = new Set([
  'grass', 'tallGrass', 'flower', 'sand', 'snow', 'ash', 'jungle', 'marsh',
  'ice', 'redRock', 'crystal', 'fae', 'moor'
])

export interface Texels {
  width: number
  height: number
  data: Uint8ClampedArray
}

export interface GroundBakerSource {
  /** World size in tiles. */
  width: number
  height: number
  /** Native (unscaled) tile size in pixels. */
  native: number
  /** Ground character at a tile; callers clamp out-of-map reads. */
  charAt: (tx: number, ty: number) => string
  /** Ground kind name for a character (grass, path, water, ...). */
  kindOf: (char: string) => string
  /** The texture a tile of `char` at (tx, ty) would show. */
  texels: (char: string, tx: number, ty: number) => Texels | null
  /** Grass speckle dabs for a tile, or null. */
  speckles: (tx: number, ty: number) => Texels | null
}

/** Floors whose edges must stay on the tile grid. */
const HARD_KINDS: ReadonlySet<string> = new Set(['cliff', 'crop'])
/** Water whose edge may wander a little; crossings and the dam never move. */
const OPEN_WATER = '~'

/** Relative height of each soft floor: the seam is shaded from high to low. */
const ELEVATION: Readonly<Record<string, number>> = {
  path: 0, paving: 0, gravel: 0, sand: 0,
  soil: 1, marsh: 1, ash: 1, ice: 1,
  grass: 2, flower: 2, snow: 2, moor: 2, redRock: 2, crystal: 2, fae: 2, flat: 2,
  tallGrass: 3, jungle: 3
}

/** Living floors take the warm/cool tint drift; the rest only brighten and dim. */
const VEGETATED: ReadonlySet<string> = new Set(['grass', 'flower', 'tallGrass', 'jungle', 'moor', 'fae'])

/** Meadow floors take the warm sunlit grade. */
const MEADOW: ReadonlySet<string> = new Set(['grass', 'flower', 'tallGrass'])

/** Chunk edge in tiles. Small chunks keep a single bake under a few ms. */
export const CHUNK_TILES = 8
/**
 * Baked chunks kept, most recently drawn last. Each is a 256px canvas (a
 * quarter megabyte), so touch screens keep fewer. The view is capped at
 * 24x15 tiles on any screen, at most about 40 chunks with the warm ring,
 * so 96 is still more than two screens' worth, even on a tablet.
 */
const CACHE_LIMIT = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 96 : 160
/** Evicted chunk canvases kept for reuse, so walking does not churn the GC. */
const SPARE_LIMIT = 8
/** Pixels of margin baked around each chunk so seam and shore passes see neighbours. */
const PAD = 5
/** How far (px) the shore pass looks for the other medium. */
const SHORE_REACH = 4
/** Deepest water tile distance that still darkens further. */
const DEPTH_CAP = 12
/** Spread (in tiles) of the floor vote: rounds corners, keeps 1-tile lanes. */
const VOTE_SIGMA = 0.55

const FOAM = { r: 226, g: 240, b: 236 }
/** Three stops: clear turquoise shallows, a blue middle, deep navy far out. */
const WATER_SHALLOW = { r: 96, g: 196, b: 200 }
const WATER_MID = { r: 50, g: 128, b: 184 }
const WATER_DEEP = { r: 24, g: 62, b: 122 }
/** Tiles of shallows before the water turns properly blue. */
const SHALLOW_TILES = 2.6

/** Running bake timings, for profiling the floor pass. */
export const bakeStats = { count: 0, totalMs: 0, maxMs: 0 }

export class GroundBaker {
  private readonly cache = new Map<string, HTMLCanvasElement>()
  private readonly spare: HTMLCanvasElement[] = []
  /** One pixel buffer shared by every bake: putImageData copies it out. */
  private scratch: ImageData | null = null
  private readonly kindCache = new Map<string, number>()
  private readonly kindNames: string[] = []
  /** Per tile: distance in tiles to the nearest non-water tile (0 on land). */
  private depth: Uint8Array | null = null
  /** Per tile: the host floor an isolated speck sits in, or '' if not a speck. */
  private speckHost: string[] | null = null

  private readonly source: GroundBakerSource

  constructor(source: GroundBakerSource) {
    this.source = source
  }

  /** Forget every baked chunk (the map or palette changed). */
  clear(): void {
    this.cache.clear()
  }

  /** The baked chunk at chunk coordinates, baking it on first use. */
  chunk(cx: number, cy: number): HTMLCanvasElement | null {
    const key = `${cx},${cy}`
    const hit = this.cache.get(key)
    if (hit) {
      // Refresh recency for the LRU.
      this.cache.delete(key)
      this.cache.set(key, hit)
      return hit
    }
    const started = performance.now()
    const canvas = this.bake(cx, cy)
    if (!canvas) return null
    const ms = performance.now() - started
    bakeStats.count += 1
    bakeStats.totalMs += ms
    bakeStats.maxMs = Math.max(bakeStats.maxMs, ms)
    this.cache.set(key, canvas)
    if (this.cache.size > CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value
      if (oldest !== undefined) {
        const old = this.cache.get(oldest)
        this.cache.delete(oldest)
        if (old && this.spare.length < SPARE_LIMIT) this.spare.push(old)
      }
    }
    return canvas
  }

  /** True when this chunk is already baked. */
  has(cx: number, cy: number): boolean {
    return this.cache.has(`${cx},${cy}`)
  }

  private kindIndex(char: string): number {
    let index = this.kindCache.get(char)
    if (index === undefined) {
      index = this.kindNames.length
      this.kindNames.push(this.source.kindOf(char))
      this.kindCache.set(char, index)
    }
    return index
  }

  private clampedChar(tx: number, ty: number): string {
    const { width, height } = this.source
    const x = tx < 0 ? 0 : tx >= width ? width - 1 : tx
    const y = ty < 0 ? 0 : ty >= height ? height - 1 : ty
    return this.source.charAt(x, y)
  }

  private isWaterChar(char: string): boolean {
    return this.kindNames[this.kindIndex(char)] === 'water'
  }

  /** Whole-map tables, built once: water depth and speck hosts. */
  private ensureTables(): void {
    if (this.depth && this.speckHost) return
    const { width, height } = this.source
    const depth = new Uint8Array(width * height).fill(255)
    const queue: number[] = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!this.isWaterChar(this.source.charAt(x, y))) {
          depth[y * width + x] = 0
          queue.push(y * width + x)
        }
      }
    }
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head]!
      const x = index % width
      const y = (index - x) / width
      const next = depth[index]! + 1
      if (next > DEPTH_CAP) continue
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const ni = ny * width + nx
        if (depth[ni]! > next) {
          depth[ni] = next
          queue.push(ni)
        }
      }
    }
    for (let i = 0; i < depth.length; i++) if (depth[i] === 255) depth[i] = DEPTH_CAP

    // A soft tile with no same-floor orthogonal neighbour is a speck: the map
    // uses those as detail (a gravel scatter, a flower clump), so it draws as
    // a small patch inside the floor around it rather than a full square.
    const hosts: string[] = new Array(width * height).fill('')
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const char = this.source.charAt(x, y)
        const kind = this.kindNames[this.kindIndex(char)]!
        if (kind === 'water' || HARD_KINDS.has(kind) || kind === 'path') continue
        const counts = new Map<string, number>()
        let same = false
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const other = this.clampedChar(x + dx, y + dy)
          if (other === char) { same = true; break }
          const otherKind = this.kindNames[this.kindIndex(other)]!
          if (otherKind === 'water' || HARD_KINDS.has(otherKind) || otherKind === 'path') continue
          counts.set(other, (counts.get(other) ?? 0) + 1)
        }
        if (same || counts.size === 0) continue
        let host = ''
        let best = 0
        for (const [other, count] of counts) {
          if (count > best) { best = count; host = other }
        }
        hosts[y * width + x] = host
      }
    }
    this.depth = depth
    this.speckHost = hosts
  }

  /** Smoothly interpolated water depth (in tiles) at a world pixel. */
  private depthAt(wx: number, wy: number): number {
    const { width, height, native: n } = this.source
    const fx = wx / n - 0.5
    const fy = wy / n - 0.5
    const x0 = Math.floor(fx)
    const y0 = Math.floor(fy)
    const u = fx - x0
    const v = fy - y0
    const read = (x: number, y: number): number => {
      const cx = x < 0 ? 0 : x >= width ? width - 1 : x
      const cy = y < 0 ? 0 : y >= height ? height - 1 : y
      return this.depth![cy * width + cx]!
    }
    const top = read(x0, y0) * (1 - u) + read(x0 + 1, y0) * u
    const bottom = read(x0, y0 + 1) * (1 - u) + read(x0 + 1, y0 + 1) * u
    return top * (1 - v) + bottom * v
  }

  /** Per-character traits, indexed by a small id so the hot loops avoid strings. */
  private readonly charIds = new Map<string, number>()
  private readonly charList: string[] = []
  private traitKind: string[] = []
  private traitWater = new Uint8Array(64)
  private traitOpen = new Uint8Array(64)
  private traitMovable = new Uint8Array(64)
  private traitHard = new Uint8Array(64)
  private traitElevation = new Int8Array(64)
  private traitGrass = new Uint8Array(64)
  private traitVegetated = new Uint8Array(64)
  private traitMeadow = new Uint8Array(64)

  private charId(char: string): number {
    let id = this.charIds.get(char)
    if (id !== undefined) return id
    id = this.charList.length
    if (id >= this.traitWater.length) {
      const grow = <T extends Uint8Array | Int8Array>(old: T, make: (n: number) => T): T => {
        const next = make(old.length * 2)
        next.set(old)
        return next
      }
      this.traitWater = grow(this.traitWater, (n) => new Uint8Array(n))
      this.traitOpen = grow(this.traitOpen, (n) => new Uint8Array(n))
      this.traitMovable = grow(this.traitMovable, (n) => new Uint8Array(n))
      this.traitHard = grow(this.traitHard, (n) => new Uint8Array(n))
      this.traitElevation = grow(this.traitElevation, (n) => new Int8Array(n))
      this.traitGrass = grow(this.traitGrass, (n) => new Uint8Array(n))
      this.traitVegetated = grow(this.traitVegetated, (n) => new Uint8Array(n))
      this.traitMeadow = grow(this.traitMeadow, (n) => new Uint8Array(n))
    }
    const kind = this.source.kindOf(char)
    const water = kind === 'water'
    const hard = HARD_KINDS.has(kind)
    this.charIds.set(char, id)
    this.charList.push(char)
    this.traitKind.push(kind)
    this.traitWater[id] = water ? 1 : 0
    this.traitOpen[id] = char === OPEN_WATER ? 1 : 0
    this.traitHard[id] = hard ? 1 : 0
    this.traitMovable[id] = !hard && (!water || char === OPEN_WATER) ? 1 : 0
    this.traitElevation[id] = hard || water ? -1 : ELEVATION[kind] ?? 2
    this.traitGrass[id] = kind === 'grass' ? 1 : 0
    this.traitVegetated[id] = VEGETATED.has(kind) ? 1 : 0
    this.traitMeadow[id] = MEADOW.has(kind) ? 1 : 0
    return id
  }

  private bake(cx: number, cy: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null
    this.ensureTables()
    const { width: mapW, height: mapH } = this.source
    const hosts = this.speckHost!
    const n = this.source.native
    const size = CHUNK_TILES * n
    const span = size + PAD * 2
    const originX = cx * size - PAD
    const originY = cy * size - PAD

    // Tile ids (and speck hosts) around the chunk, with room for the vote.
    const t0x = Math.floor(originX / n) - 2
    const t0y = Math.floor(originY / n) - 2
    const tw = Math.ceil(span / n) + 5
    const tileIds = new Int16Array(tw * tw)
    const hostIds = new Int16Array(tw * tw)
    for (let j = 0; j < tw; j++) {
      for (let i = 0; i < tw; i++) {
        const tx = t0x + i
        const ty = t0y + j
        tileIds[j * tw + i] = this.charId(this.clampedChar(tx, ty))
        const inMap = tx >= 0 && ty >= 0 && tx < mapW && ty < mapH
        const host = inMap ? hosts[ty * mapW + tx]! : ''
        hostIds[j * tw + i] = host === '' ? -1 : this.charId(host)
      }
    }
    const movable = this.traitMovable
    const open = this.traitOpen

    // Coarse noise lattice: warp offsets and the broad tint, interpolated
    // per pixel. Every field here is far smoother than the lattice step.
    const G = 4
    const gw = Math.ceil(span / G) + 2
    const warpX = new Float32Array(gw * gw)
    const warpY = new Float32Array(gw * gw)
    const broadField = new Float32Array(gw * gw)
    const warpAmp = n * 0.32
    const lowFreq = 1 / (n * 0.95)
    for (let j = 0; j < gw; j++) {
      for (let i = 0; i < gw; i++) {
        const wx = originX + i * G
        const wy = originY + j * G
        warpX[j * gw + i] = valueNoise(wx * lowFreq, wy * lowFreq, 11) * warpAmp
        warpY[j * gw + i] = valueNoise(wx * lowFreq, wy * lowFreq, 37) * warpAmp
        broadField[j * gw + i] = valueNoise(wx / (n * 5), wy / (n * 5), 59) * 0.7 +
          valueNoise(wx / (n * 1.8), wy / (n * 1.8), 61) * 0.3
      }
    }
    const lattice = (field: Float32Array, px: number, py: number): number => {
      const gx = px / G
      const gy = py / G
      const i = gx | 0
      const j = gy | 0
      const u = gx - i
      const v = gy - j
      const k = j * gw + i
      const top = field[k]! + (field[k + 1]! - field[k]!) * u
      const bottom = field[k + gw]! + (field[k + gw + 1]! - field[k + gw]!) * u
      return top + (bottom - top) * v
    }

    // Gaussian weights by offset (tiles), sampled at 1/64 tile.
    const lutScale = 64
    const lut = this.voteLut ?? (this.voteLut = (() => {
      const table = new Float32Array(4 * lutScale + 1)
      const k = 1 / (2 * VOTE_SIGMA * VOTE_SIGMA)
      for (let i = 0; i < table.length; i++) {
        const d = i / lutScale - 2
        table[i] = Math.exp(-d * d * k)
      }
      return table
    })())
    const votes = new Float64Array(this.traitWater.length + 64)
    const touched: number[] = []
    const weightAt = (d: number): number => lut[Math.round((d + 2) * lutScale)] ?? 0

    /** The floor id that wins the weighted 3x3 vote around a world point. */
    const vote = (sx: number, sy: number): number => {
      const fx = sx / n
      const fy = sy / n
      const tcx = Math.floor(fx)
      const tcy = Math.floor(fy)
      const li = tcx - t0x
      const lj = tcy - t0y
      const center = lj * tw + li
      // A speck keeps its own small round patch: a vote would erase it.
      const host = hostIds[center]!
      if (host >= 0) {
        const dx = fx - tcx - 0.5
        const dy = fy - tcy - 0.5
        const radius = 0.34 + valueNoise(sx * 0.31, sy * 0.31, 73) * 0.1
        return dx * dx + dy * dy > radius * radius ? host : tileIds[center]!
      }
      const ux = fx - tcx - 0.5
      const uy = fy - tcy - 0.5
      const wxs0 = weightAt(ux + 1)
      const wxs1 = weightAt(ux)
      const wxs2 = weightAt(ux - 1)
      touched.length = 0
      for (let dy = -1; dy <= 1; dy++) {
        const wy = weightAt(uy - dy)
        const row = (lj + dy) * tw + li
        for (let dx = -1; dx <= 1; dx++) {
          const id = tileIds[row + dx]!
          if (movable[id] === 0) continue
          const w = wy * (dx === -1 ? wxs0 : dx === 0 ? wxs1 : wxs2)
          if (votes[id] === 0) touched.push(id)
          votes[id]! += w
        }
      }
      let best = tileIds[center]!
      let bestWeight = -1
      for (const id of touched) {
        if (votes[id]! > bestWeight) { bestWeight = votes[id]!; best = id }
        votes[id] = 0
      }
      return best
    }

    // Pass 1: decide which floor owns each pixel (with margin).
    const owner = new Int16Array(span * span)
    const waterFlag = new Uint8Array(span * span)
    // Coastlines wander less than floor seams: kept inside the player's feet
    // box, so standing on a bank never looks like wading.
    const shoreScale = 0.6
    for (let py = 0; py < span; py++) {
      const wy = originY + py
      const lj = Math.floor(wy / n) - t0y
      for (let px = 0; px < span; px++) {
        const wx = originX + px
        const own = tileIds[lj * tw + Math.floor(wx / n) - t0x]!
        let id = own
        if (movable[own] === 1) {
          const ox = lattice(warpX, px, py)
          const oy = lattice(warpY, px, py)
          id = vote(wx + ox, wy + oy)
          // Land-water seams use the shorter warp.
          if (open[id] !== open[own]) id = vote(wx + ox * shoreScale, wy + oy * shoreScale)
        }
        owner[py * span + px] = id
        waterFlag[py * span + px] = this.traitWater[id]!
      }
    }

    // Pass 2: sample textures, then shade seams, shores and depth.
    // A recycled chunk canvas when one is free; putImageData below writes
    // every pixel, so nothing of its old floor survives.
    const recycled = this.spare.pop()
    const canvas = recycled && recycled.width === size ? recycled : document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    if (!this.scratch || this.scratch.width !== size) this.scratch = ctx.createImageData(size, size)
    const image = this.scratch
    const out = image.data
    const elevation = this.traitElevation
    const hard = this.traitHard
    let memoId = -1
    let memoX = -1
    let memoY = -1
    let memoTex: Texels | null = null
    let memoDabs: Texels | null = null
    let memoPaint: ((wx: number, wy: number) => Rgb3) | null = null
    let memoTurn = false
    let memoCliff = false
    let cliffBelow = 0
    let cliffAbove = 0

    for (let y = 0; y < size; y++) {
      const wy = cy * size + y
      const ty = Math.floor(wy / n)
      const v = wy - ty * n
      const sampleY = ty < 0 ? 0 : ty >= mapH ? mapH - 1 : ty
      for (let x = 0; x < size; x++) {
        const wx = cx * size + x
        const tx = Math.floor(wx / n)
        const u = wx - tx * n
        const sampleX = tx < 0 ? 0 : tx >= mapW ? mapW - 1 : tx
        const at = (y + PAD) * span + (x + PAD)
        const id = owner[at]!
        const water = waterFlag[at] === 1
        const isHard = hard[id] === 1

        if (id !== memoId || sampleX !== memoX || sampleY !== memoY) {
          memoId = id
          memoX = sampleX
          memoY = sampleY
          memoTex = this.source.texels(this.charList[id]!, sampleX, sampleY)
          memoPaint = PAINTERS[this.traitKind[id] ?? ''] ?? null
          memoTurn = TURNABLE.has(this.traitKind[id] ?? '')
          memoCliff = this.traitKind[id] === 'cliff'
          if (memoCliff) {
            // How far the massif runs south and north of this tile.
            const self = this.charList[id]!
            cliffBelow = 0
            while (cliffBelow < 3 && this.clampedChar(sampleX, sampleY + cliffBelow + 1) === self) cliffBelow++
            cliffAbove = 0
            while (cliffAbove < 3 && this.clampedChar(sampleX, sampleY - cliffAbove - 1) === self) cliffAbove++
          }
          memoDabs = this.traitGrass[id] === 1 ? this.source.speckles(sampleX, sampleY) : null
        }
        let r = 110, g = 170, b = 90
        const tex = memoTex
        if (tex) {
          let su = u % tex.width
          let sv = v % tex.height
          if (!isHard) {
            // A borrowed texture skips its outer 1px ring: some tile art draws
            // a faint frame there, and a frame inside a curved seam reads as grid.
            // Many floor tiles also frame themselves, which stamps a grid on
            // a wide field, so soft floors skip the ring everywhere.
            su = su === 0 ? 1 : su === tex.width - 1 ? tex.width - 2 : su
            sv = sv === 0 ? 1 : sv === tex.height - 1 ? tex.height - 2 : sv
            // Soft floors flip (and organic ones turn) per tile, so one
            // texture never stamps a grid.
            const flip = hashCoordinates(sampleX, sampleY, 0x51f1)
            if (flip & 1) su = tex.width - 1 - su
            if (flip & 2) sv = tex.height - 1 - sv
            if (flip & 4 && memoTurn && tex.width === tex.height) {
              const t = su
              su = sv
              sv = t
            }
          }
          const ti = (sv * tex.width + su) * 4
          if (tex.data[ti + 3]! > 0) {
            r = tex.data[ti]!
            g = tex.data[ti + 1]!
            b = tex.data[ti + 2]!
          }
        }
        if (memoCliff) {
          const painted = paintCliff(wx, wy, n, cliffBelow * n + (n - 1 - v), cliffAbove * n + v)
          r = painted[0]
          g = painted[1]
          b = painted[2]
        } else if (memoPaint) {
          const painted = memoPaint(wx, wy)
          r = painted[0]
          g = painted[1]
          b = painted[2]
        }
        if (memoDabs) {
          const dabs = memoDabs
          const di = ((v % dabs.height) * dabs.width + (u % dabs.width)) * 4
          if (dabs.data[di + 3]! > 0) {
            r = dabs.data[di]!
            g = dabs.data[di + 1]!
            b = dabs.data[di + 2]!
          }
        }

        // Distance (px) to the other medium.
        let shore = SHORE_REACH + 1
        const w = water ? 1 : 0
        for (let d = 1; d <= SHORE_REACH; d++) {
          if (waterFlag[at - d] !== w || waterFlag[at + d] !== w ||
            waterFlag[at - d * span] !== w || waterFlag[at + d * span] !== w) {
            shore = d
            break
          }
        }

        let shade = 1
        if (water && open[id] === 1) {
          // Open water is painted, not tiled: a depth ramp from bright
          // shallows to deep blue, with sparse pixel ripple dashes that
          // stretch along the current. Crossings keep their own tile art.
          const tiles = Math.min(DEPTH_CAP, this.depthAt(wx, wy))
          if (tiles < SHALLOW_TILES) {
            const t = tiles / SHALLOW_TILES
            const e = t * t * (3 - 2 * t)
            r = WATER_SHALLOW.r + (WATER_MID.r - WATER_SHALLOW.r) * e
            g = WATER_SHALLOW.g + (WATER_MID.g - WATER_SHALLOW.g) * e
            b = WATER_SHALLOW.b + (WATER_MID.b - WATER_SHALLOW.b) * e
            // Sunlight netting on the sandy floor, fading as it deepens.
            const net = Math.abs(valueNoise(wx / 5.5, wy / 4.2, 41)) + Math.abs(valueNoise(wx / 3.1, wy / 2.6, 43)) * 0.5
            if (net < 0.09) {
              const glow = (1 - t) * 26
              r += glow
              g += glow
              b += glow * 0.8
            }
          } else {
            const t = Math.min(1, (tiles - SHALLOW_TILES) / (DEPTH_CAP - SHALLOW_TILES))
            const e = Math.sqrt(t)
            r = WATER_MID.r + (WATER_DEEP.r - WATER_MID.r) * e
            g = WATER_MID.g + (WATER_DEEP.g - WATER_MID.g) * e
            b = WATER_MID.b + (WATER_DEEP.b - WATER_MID.b) * e
          }
          const swirl = lattice(broadField, x + PAD, y + PAD)
          r += swirl * 6
          g += swirl * 8
          b += swirl * 9
          // Broad swells: slow light and dark bands across open water.
          const swell = valueNoise(wx / 150, wy / 70, 7) * Math.min(1, tiles / 4)
          r += swell * 9
          g += swell * 12
          b += swell * 14
          // Ripple dashes along the current, sparser and softer out deep.
          const ripple = valueNoise(wx / 8, wy / 1.5, 97)
          const lift = tiles > 6 ? 0.76 : 0.68
          if (ripple > lift) {
            const k = tiles > 6 ? 0.55 : 0.8
            r += 34 * k
            g += 40 * k
            b += 36 * k
          } else if (ripple < -0.72) {
            r -= 9
            g -= 8
            b -= 4
          }
        }
        if (water) {
          let bankAbove = 0
          for (let d = 1; d <= 3; d++) {
            if (waterFlag[at - d * span] === 0) { bankAbove = d; break }
          }
          if (bankAbove > 0) {
            // A north bank stands over the water: a dark wall, then shadow.
            shade *= bankAbove === 1 ? 0.58 : bankAbove === 2 ? 0.72 : 0.86
          } else if (shore <= SHORE_REACH) {
            // Lapping foam on the line, a pale shallows band behind it.
            const foam = shore === 1 ? 0.75 : shore === 2 ? 0.35 : shore === 3 ? 0.12 : 0.05
            r += (FOAM.r - r) * foam
            g += (FOAM.g - g) * foam
            b += (FOAM.b - b) * foam
          }
        } else if (!isHard) {
          // Seam shading: light from the north, so a raised floor shows a lit
          // crown on its north rim and a darker face on its south rim, and the
          // lower floor beneath that face sits in a soft cast shadow.
          const e = elevation[id]!
          const up = elevation[owner[at - span]!]!
          const up2 = elevation[owner[at - span * 2]!]!
          const down = elevation[owner[at + span]!]!
          const down2 = elevation[owner[at + span * 2]!]!
          const left = elevation[owner[at - 1]!]!
          const right = elevation[owner[at + 1]!]!
          if (down >= 0 && down < e) shade *= 0.66
          else if (down2 >= 0 && down2 < e) shade *= 0.82
          else if (up >= 0 && up < e) shade *= 1.14
          if (up > e) shade *= 0.74
          else if (up2 > e) shade *= 0.86
          if (left > e || right > e) shade *= 0.8
          else if (down > e) shade *= 0.88
          // Wet ground where it meets the water.
          if (shore <= 2) shade *= shore === 1 ? 0.78 : 0.9

          // Broad drift: lush and dry patches on living floors, gentle
          // brightness swells on everything else.
          const broad = lattice(broadField, x + PAD, y + PAD)
          if (this.traitVegetated[id] === 1) {
            if (this.traitMeadow[id] === 1) {
              // Warm the cool mint of the tile art toward a sunlit meadow green.
              const grey = (r + g + b) / 3
              r = r * 1.02 + 12
              g = g * 0.96 + 4
              b = grey * 0.25 + b * 0.5
            }
            r += broad * 22
            g += broad * 6
            b -= broad * 12
            shade *= 1 + broad * 0.07
          } else {
            shade *= 1 + broad * 0.05
          }
        }
        const oi = (y * size + x) * 4
        out[oi] = r * shade
        out[oi + 1] = g * shade
        out[oi + 2] = b * shade
        out[oi + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
    return canvas
  }

  private voteLut: Float32Array | null = null
}
