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
const HARD_KINDS: ReadonlySet<string> = new Set(['cliff', 'lava', 'crop'])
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
const CACHE_LIMIT = 160
/** Pixels of margin baked around each chunk so seam and shore passes see neighbours. */
const PAD = 5
/** How far (px) the shore pass looks for the other medium. */
const SHORE_REACH = 4
/** Deepest water tile distance that still darkens further. */
const DEPTH_CAP = 6
/** Spread (in tiles) of the floor vote: rounds corners, keeps 1-tile lanes. */
const VOTE_SIGMA = 0.55

const FOAM = { r: 226, g: 240, b: 236 }
const WATER_SHALLOW = { r: 86, g: 168, b: 196 }
const WATER_DEEP = { r: 34, g: 82, b: 140 }

/** Running bake timings, for profiling the floor pass. */
export const bakeStats = { count: 0, totalMs: 0, maxMs: 0 }

export class GroundBaker {
  private readonly cache = new Map<string, HTMLCanvasElement>()
  private readonly kindCache = new Map<string, number>()
  private readonly kindNames: string[] = []
  /** Per tile: distance in tiles to the nearest non-water tile (0 on land). */
  private depth: Uint8Array | null = null
  /** Per tile: the host floor an isolated speck sits in, or '' if not a speck. */
  private speckHost: string[] | null = null

  constructor(private readonly source: GroundBakerSource) {}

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
      if (oldest !== undefined) this.cache.delete(oldest)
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
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const image = ctx.createImageData(size, size)
    const out = image.data
    const elevation = this.traitElevation
    const hard = this.traitHard
    let memoId = -1
    let memoX = -1
    let memoY = -1
    let memoTex: Texels | null = null
    let memoDabs: Texels | null = null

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
            if (id !== tileIds[(ty - t0y) * tw + tx - t0x]) {
              su = su === 0 ? 1 : su === tex.width - 1 ? tex.width - 2 : su
              sv = sv === 0 ? 1 : sv === tex.height - 1 ? tex.height - 2 : sv
            }
            // Soft floors flip per tile, so one texture never stamps a grid.
            const flip = hashCoordinates(sampleX, sampleY, 0x51f1)
            if (flip & 1) su = tex.width - 1 - su
            if (flip & 2) sv = tex.height - 1 - sv
          }
          const ti = (sv * tex.width + su) * 4
          if (tex.data[ti + 3]! > 0) {
            r = tex.data[ti]!
            g = tex.data[ti + 1]!
            b = tex.data[ti + 2]!
          }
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
          const depth = Math.min(DEPTH_CAP, this.depthAt(wx, wy)) / DEPTH_CAP
          const t = Math.sqrt(depth)
          r = WATER_SHALLOW.r + (WATER_DEEP.r - WATER_SHALLOW.r) * t
          g = WATER_SHALLOW.g + (WATER_DEEP.g - WATER_SHALLOW.g) * t
          b = WATER_SHALLOW.b + (WATER_DEEP.b - WATER_SHALLOW.b) * t
          const swirl = lattice(broadField, x + PAD, y + PAD)
          r += swirl * 7
          g += swirl * 9
          b += swirl * 10
          const ripple = valueNoise(wx / 6.5, wy / 1.6, 97)
          if (ripple > 0.62) {
            r += 38
            g += 42
            b += 36
          } else if (ripple < -0.7) {
            r -= 10
            g -= 10
            b -= 6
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
