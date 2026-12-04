/**
 * Dependency-free grid pathfinding for the autopilot walker.
 *
 * Grid convention matches `createCollisionGrid` in world-map.ts:
 * `blocked[y][x] === true` marks a tile the walker cannot enter, and
 * out-of-bounds reads as blocked.
 *
 * Search runs on a binary heap with typed arrays, so even a full flood of
 * the 256x300 world (an unreachable goal) costs a few milliseconds instead
 * of the hundreds a sorted-array frontier paid. Multi-goal search finds the
 * nearest reachable goal of a whole set in a single pass.
 */

export interface PathNode {
  x: number
  y: number
}

const ORTHOGONAL_COST = 1
const DIAGONAL_COST = Math.SQRT2
const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1]
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1]

/** Out-of-bounds cells read as blocked, which also guards the start and goal. */
function isBlockedAt(blocked: readonly boolean[][], x: number, y: number): boolean {
  const row = blocked[y]
  return row === undefined || x < 0 || x >= row.length || row[x] !== false
}

function gridWidth(blocked: readonly boolean[][]): number {
  let width = 0
  for (const row of blocked) if (row.length > width) width = row.length
  return width
}

/** Octile distance: admissible and consistent for 8-way moves at these costs. */
function octile(dx: number, dy: number): number {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  return ax > ay ? ax + (DIAGONAL_COST - 1) * ay : ay + (DIAGONAL_COST - 1) * ax
}

/** Minimal binary min-heap of (index, priority) pairs over typed arrays. */
class IndexHeap {
  private indices: Int32Array
  private priorities: Float64Array
  size = 0

  constructor(capacity: number) {
    this.indices = new Int32Array(Math.max(16, capacity))
    this.priorities = new Float64Array(Math.max(16, capacity))
  }

  push(index: number, priority: number): void {
    if (this.size === this.indices.length) {
      const indices = new Int32Array(this.size * 2)
      indices.set(this.indices)
      this.indices = indices
      const priorities = new Float64Array(this.size * 2)
      priorities.set(this.priorities)
      this.priorities = priorities
    }
    let i = this.size++
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.priorities[parent]! <= priority) break
      this.indices[i] = this.indices[parent]!
      this.priorities[i] = this.priorities[parent]!
      i = parent
    }
    this.indices[i] = index
    this.priorities[i] = priority
  }

  /** Remove and return the cheapest index. Callers check `size` first. */
  pop(): number {
    const top = this.indices[0]!
    const lastIndex = this.indices[--this.size]!
    const lastPriority = this.priorities[this.size]!
    let i = 0
    const half = this.size >> 1
    while (i < half) {
      let child = 2 * i + 1
      const right = child + 1
      if (right < this.size && this.priorities[right]! < this.priorities[child]!) child = right
      if (this.priorities[child]! >= lastPriority) break
      this.indices[i] = this.indices[child]!
      this.priorities[i] = this.priorities[child]!
      i = child
    }
    this.indices[i] = lastIndex
    this.priorities[i] = lastPriority
    return top
  }
}

function reconstruct(cameFrom: Int32Array, startIndex: number, goalIndex: number, width: number): PathNode[] {
  const path: PathNode[] = []
  let index = goalIndex
  while (index !== startIndex && index !== -1) {
    const x = index % width
    path.push({ x, y: (index - x) / width })
    index = cameFrom[index] ?? -1
  }
  path.reverse()
  return path
}

/**
 * Core search. With `heuristicTo` it is A* toward one goal; without, it is
 * Dijkstra that stops at the first goal in `goalSet`, which is by
 * construction the nearest reachable one.
 */
function search(
  blocked: readonly boolean[][],
  start: PathNode,
  goalSet: Uint8Array,
  heuristicTo: PathNode | null
): { goalIndex: number; path: PathNode[] } | null {
  const height = blocked.length
  const width = gridWidth(blocked)
  if (isBlockedAt(blocked, start.x, start.y)) return null
  const total = width * height
  const startIndex = start.y * width + start.x
  if (goalSet[startIndex] === 1) return { goalIndex: startIndex, path: [] }

  const gScore = new Float64Array(total).fill(Infinity)
  const cameFrom = new Int32Array(total).fill(-1)
  const closed = new Uint8Array(total)
  const heap = new IndexHeap(1024)
  gScore[startIndex] = 0
  heap.push(startIndex, heuristicTo ? octile(start.x - heuristicTo.x, start.y - heuristicTo.y) : 0)

  while (heap.size > 0) {
    const current = heap.pop()
    if (closed[current] === 1) continue
    if (goalSet[current] === 1) {
      return { goalIndex: current, path: reconstruct(cameFrom, startIndex, current, width) }
    }
    closed[current] = 1
    const x = current % width
    const y = (current - x) / width
    const base = gScore[current]!
    for (let k = 0; k < 8; k++) {
      const dx = STEP_X[k]!
      const dy = STEP_Y[k]!
      const nx = x + dx
      const ny = y + dy
      if (isBlockedAt(blocked, nx, ny)) continue
      const diagonal = k >= 4
      // No corner cutting: a diagonal needs both orthogonal neighbours open.
      if (diagonal && (isBlockedAt(blocked, x + dx, y) || isBlockedAt(blocked, x, y + dy))) continue
      const next = ny * width + nx
      if (closed[next] === 1) continue
      const tentative = base + (diagonal ? DIAGONAL_COST : ORTHOGONAL_COST)
      if (tentative >= gScore[next]!) continue
      gScore[next] = tentative
      cameFrom[next] = current
      const h = heuristicTo ? octile(nx - heuristicTo.x, ny - heuristicTo.y) : 0
      heap.push(next, tentative + h)
    }
  }
  return null
}

/** Shortest 8-way path from start to goal (excluding start), or null. */
export function findPath(blocked: readonly boolean[][], start: PathNode, goal: PathNode): PathNode[] | null {
  if (isBlockedAt(blocked, goal.x, goal.y)) return null
  const width = gridWidth(blocked)
  const goalSet = new Uint8Array(width * blocked.length)
  goalSet[goal.y * width + goal.x] = 1
  return search(blocked, start, goalSet, goal)?.path ?? null
}

/**
 * The goal with the shortest walk from start, and that walk, found in one
 * Dijkstra pass however many goals there are. Blocked goals are ignored.
 */
export function nearestReachableTarget(
  blocked: readonly boolean[][],
  start: PathNode,
  goals: readonly PathNode[]
): { goal: PathNode; path: PathNode[] } | null {
  const width = gridWidth(blocked)
  const goalSet = new Uint8Array(width * blocked.length)
  let any = false
  for (const goal of goals) {
    if (isBlockedAt(blocked, goal.x, goal.y)) continue
    goalSet[goal.y * width + goal.x] = 1
    any = true
  }
  if (!any) return null
  const found = search(blocked, start, goalSet, null)
  if (!found) return null
  const x = found.goalIndex % width
  return { goal: { x, y: (found.goalIndex - x) / width }, path: found.path }
}

function isCollinear(a: PathNode, b: PathNode, c: PathNode): boolean {
  const abx = b.x - a.x, aby = b.y - a.y, bcx = c.x - b.x, bcy = c.y - b.y
  return abx * bcy - aby * bcx === 0 && abx * bcx + aby * bcy > 0
}

/** Drop interior nodes that lie on a straight run. */
export function prunePath(path: readonly PathNode[]): PathNode[] {
  if (path.length <= 2) return path.slice()
  const pruned: PathNode[] = path.slice(0, 1)
  for (let index = 1; index < path.length - 1; index += 1) {
    const previous = pruned[pruned.length - 1]!
    if (!isCollinear(previous, path[index]!, path[index + 1]!)) pruned.push(path[index]!)
  }
  pruned.push(...path.slice(-1))
  return pruned
}

/**
 * True when a walker with a feet box of `clearance` tiles (half-width) can
 * walk the straight segment between two tile centres. Samples the segment
 * densely and tests the box corners, so no shortcut grazes a wall.
 */
export function hasLineOfSight(
  blocked: readonly boolean[][],
  a: PathNode,
  b: PathNode,
  clearance = 0.3
): boolean {
  const ax = a.x + 0.5
  const ay = a.y + 0.5
  const bx = b.x + 0.5
  const by = b.y + 0.5
  const length = Math.hypot(bx - ax, by - ay)
  const steps = Math.max(1, Math.ceil(length * 4))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = ax + (bx - ax) * t
    const y = ay + (by - ay) * t
    if (
      isBlockedAt(blocked, Math.floor(x - clearance), Math.floor(y - clearance)) ||
      isBlockedAt(blocked, Math.floor(x + clearance), Math.floor(y - clearance)) ||
      isBlockedAt(blocked, Math.floor(x - clearance), Math.floor(y + clearance)) ||
      isBlockedAt(blocked, Math.floor(x + clearance), Math.floor(y + clearance))
    ) return false
  }
  return true
}

/**
 * String-pulls a grid path: from each kept node, jump to the farthest later
 * node still in clear line of sight. The walker then heads straight across
 * open ground instead of tracing the grid's 45-degree zigzags.
 */
export function smoothPath(
  blocked: readonly boolean[][],
  start: PathNode,
  path: readonly PathNode[],
  clearance = 0.3
): PathNode[] {
  if (path.length <= 1) return path.slice()
  const out: PathNode[] = []
  let anchor = start
  let index = 0
  while (index < path.length) {
    // Look ahead a bounded distance so a long path stays cheap.
    let farthest = index
    const limit = Math.min(path.length - 1, index + 40)
    for (let probe = limit; probe > index; probe--) {
      if (hasLineOfSight(blocked, anchor, path[probe]!, clearance)) {
        farthest = probe
        break
      }
    }
    const node = path[farthest]!
    out.push(node)
    anchor = node
    index = farthest + 1
  }
  return out
}
