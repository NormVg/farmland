/**
 * Ferries: crossings over open sea in place of endless plank bridges. Each
 * ferry joins two pier ends (walkable tiles). Ring the bell by one end and a
 * boat carries you over the water to the other, along a route found by a
 * bounded breadth-first search over sailable tiles and thinned to a few
 * straight legs so the boat sails, rather than zig-zags, across.
 *
 * Pure functions only, so the route finder is easy to test on a tiny map.
 */

export interface FerryEnd { x: number; y: number }

export interface Ferry {
  id: string
  name: string
  a: FerryEnd
  b: FerryEnd
}

/** How close (in tiles, either axis) the player must stand to a pier end to board. */
export const FERRY_REACH = 2
/** The fare, paid when you have it; the ferryman waves you aboard when you do not. */
export const FERRY_FARE = 5

/**
 * The two ends' names, read from a ferry named "A – B Ferry" (an en dash,
 * a hyphen or "to" between them); null when the name does not say.
 */
export function ferryEndNames(ferry: Ferry): { a: string; b: string } | null {
  const body = ferry.name.replace(/\s+ferry\s*$/i, '').trim()
  // A dash first, so a place called "Road to Ruin" keeps its "to".
  let parts = body.split(/\s+[–—-]\s+/)
  if (parts.length !== 2) parts = body.split(/\s+to\s+/)
  if (parts.length !== 2) return null
  const [a, b] = parts.map((part) => part.trim())
  return a && b ? { a, b } : null
}

/** Open water, and the water under bridges and arches, which a boat may pass beneath. */
export function isSailable(ch: string | undefined): boolean {
  return ch === '~' || ch === 'B' || ch === 'A'
}

export interface FerryChoice {
  ferry: Ferry
  side: 'a' | 'b'
  near: FerryEnd
  far: FerryEnd
}

/** The ferry end within `reach` tiles of (x, y), nearest first; null if none. */
export function nearestFerryEnd(
  ferries: readonly Ferry[] | undefined,
  x: number,
  y: number,
  reach = FERRY_REACH
): FerryChoice | null {
  if (!ferries) return null
  let best: FerryChoice | null = null
  let bestD = Infinity
  for (const ferry of ferries) {
    for (const side of ['a', 'b'] as const) {
      const end = ferry[side]
      const cheb = Math.max(Math.abs(end.x - x), Math.abs(end.y - y))
      if (cheb > reach) continue
      const d = Math.hypot(end.x - x, end.y - y)
      if (d < bestD) {
        bestD = d
        best = { ferry, side, near: end, far: side === 'a' ? ferry.b : ferry.a }
      }
    }
  }
  return best
}

export interface RouteOptions {
  /** How far from a pier end the boat may launch or land, in tiles. */
  launchReach?: number
  /** Extra tiles of search box around the two ends. */
  margin?: number
  /** Hard cap on tiles visited, so a bad route can never stall a frame. */
  maxNodes?: number
}

/** True when every tile a straight leg from a to b crosses is sailable. */
export function clearLeg(ground: readonly string[], a: FerryEnd, b: FerryEnd): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 3))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // Sample the leg between tile centres, plus a little sideways, so a leg
    // never shaves a headland corner.
    const fx = a.x + 0.5 + dx * t
    const fy = a.y + 0.5 + dy * t
    for (const [ox, oy] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]] as const) {
      if (!isSailable(ground[Math.floor(fy + oy)]?.charAt(Math.floor(fx + ox)))) return false
    }
  }
  return true
}

/**
 * A boat route between two pier ends: [from, launch, ...legs, landing, to],
 * in tile coordinates, or null when no water joins them inside the search box.
 */
export function findWaterRoute(
  ground: readonly string[],
  from: FerryEnd,
  to: FerryEnd,
  options: RouteOptions = {}
): FerryEnd[] | null {
  const reach = options.launchReach ?? 3
  const margin = options.margin ?? 80
  const maxNodes = options.maxNodes ?? 600_000
  const height = ground.length
  const width = ground[0]?.length ?? 0
  if (!width || !height) return null
  const x0 = Math.max(0, Math.min(from.x, to.x) - margin)
  const y0 = Math.max(0, Math.min(from.y, to.y) - margin)
  const x1 = Math.min(width - 1, Math.max(from.x, to.x) + margin)
  const y1 = Math.min(height - 1, Math.max(from.y, to.y) + margin)
  const bw = x1 - x0 + 1
  const bh = y1 - y0 + 1
  const sail = (x: number, y: number): boolean =>
    x >= x0 && x <= x1 && y >= y0 && y <= y1 && isSailable(ground[y]?.charAt(x))
  const prev = new Int32Array(bw * bh).fill(-2)
  const idx = (x: number, y: number): number => (y - y0) * bw + (x - x0)
  const queue = new Int32Array(Math.min(bw * bh, maxNodes) + 8)
  let head = 0
  let tail = 0
  // Launch from every sailable tile around the near pier, nearest first.
  const launches: FerryEnd[] = []
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if (sail(from.x + dx, from.y + dy)) launches.push({ x: from.x + dx, y: from.y + dy })
    }
  }
  launches.sort((p, q) => Math.hypot(p.x - from.x, p.y - from.y) - Math.hypot(q.x - from.x, q.y - from.y))
  for (const l of launches) {
    const i = idx(l.x, l.y)
    if (prev[i] !== -2) continue
    prev[i] = -1
    queue[tail++] = i
  }
  const isGoal = (x: number, y: number): boolean => Math.abs(x - to.x) <= reach && Math.abs(y - to.y) <= reach
  let goal = -1
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const
  while (head < tail) {
    const i = queue[head++]!
    const cx = (i % bw) + x0
    const cy = Math.floor(i / bw) + y0
    if (isGoal(cx, cy)) { goal = i; break }
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx
      const ny = cy + dy
      if (!sail(nx, ny)) continue
      // No cutting a corner between two bits of land.
      if (dx !== 0 && dy !== 0 && (!sail(cx + dx, cy) || !sail(cx, cy + dy))) continue
      const j = idx(nx, ny)
      if (prev[j] !== -2) continue
      prev[j] = i
      if (tail >= queue.length) return null
      queue[tail++] = j
    }
  }
  if (goal < 0) return null
  const water: FerryEnd[] = []
  for (let i = goal; i >= 0; i = prev[i]!) water.push({ x: (i % bw) + x0, y: Math.floor(i / bw) + y0 })
  water.reverse()
  return [{ x: from.x, y: from.y }, ...thinRoute(ground, water), { x: to.x, y: to.y }]
}

/** Keep only the turns: from each kept point, jump to the farthest one still in clear sight. */
export function thinRoute(ground: readonly string[], path: readonly FerryEnd[]): FerryEnd[] {
  if (path.length <= 2) return path.slice()
  const out: FerryEnd[] = [path[0]!]
  let i = 0
  while (i < path.length - 1) {
    // Stretch the leg forward while the water stays clear; stop at the first
    // point out of sight, which keeps this linear on a long straight run.
    let j = i + 1
    while (j + 1 < path.length && clearLeg(ground, path[i]!, path[j + 1]!)) j++
    out.push(path[j]!)
    i = j
  }
  return out
}

/** Total length of a route, in tiles. */
export function routeLength(route: readonly FerryEnd[]): number {
  let total = 0
  for (let i = 1; i < route.length; i++) total += Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.y - route[i - 1]!.y)
  return total
}

/** The point a fraction `t` (0..1) of the way along a route, in tiles, with the heading's x sign. */
export function pointAlong(route: readonly FerryEnd[], t: number): { x: number; y: number; dx: number } {
  const total = routeLength(route)
  if (route.length === 0) return { x: 0, y: 0, dx: 0 }
  if (route.length === 1 || total === 0) return { x: route[0]!.x, y: route[0]!.y, dx: 0 }
  let want = Math.max(0, Math.min(1, t)) * total
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!
    const b = route[i]!
    const seg = Math.hypot(b.x - a.x, b.y - a.y)
    if (want <= seg || i === route.length - 1) {
      const k = seg === 0 ? 1 : Math.min(1, want / seg)
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: Math.sign(b.x - a.x) }
    }
    want -= seg
  }
  const last = route[route.length - 1]!
  return { x: last.x, y: last.y, dx: 0 }
}
