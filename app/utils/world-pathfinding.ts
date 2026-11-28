/**
 * Dependency-free A* pathfinding for the autopilot walker.
 * Grid convention matches `createCollisionGrid` in world-map.ts:
 * `blocked[y][x] === true` marks a tile the walker cannot enter.
 */

export interface PathNode {
  x: number
  y: number
}

interface FrontierEntry { index: number; priority: number }

const ORTHOGONAL_COST = 1, DIAGONAL_COST = 1.4
const STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1]
]

function gridWidth(blocked: readonly boolean[][]): number {
  return blocked.reduce((width, row) => Math.max(width, row.length), 0)
}

/** Out-of-bounds cells read as blocked, which also guards the start and goal. */
function isBlockedAt(blocked: readonly boolean[][], x: number, y: number): boolean {
  const row = blocked[y]
  return row === undefined || x < 0 || x >= row.length || row[x] !== false
}

function manhattan(a: PathNode, b: PathNode): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
}

/** Keeps the frontier sorted by descending priority, so `pop()` yields the cheapest entry. */
function pushFrontier(frontier: FrontierEntry[], entry: FrontierEntry): void {
  let index = frontier.length
  while (index > 0 && (frontier[index - 1]?.priority ?? -Infinity) < entry.priority) index -= 1
  frontier.splice(index, 0, entry)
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

export function findPath(
  blocked: readonly boolean[][],
  start: PathNode,
  goal: PathNode
): PathNode[] | null {
  const height = blocked.length
  const width = gridWidth(blocked)
  if (isBlockedAt(blocked, start.x, start.y) || isBlockedAt(blocked, goal.x, goal.y)) return null

  const startIndex = start.y * width + start.x
  const goalIndex = goal.y * width + goal.x
  if (startIndex === goalIndex) return []

  const total = width * height
  const gScore = new Float64Array(total).fill(Infinity)
  const cameFrom = new Int32Array(total).fill(-1)
  const closed = new Uint8Array(total)
  const frontier: FrontierEntry[] = []
  gScore[startIndex] = 0
  pushFrontier(frontier, { index: startIndex, priority: manhattan(start, goal) })

  while (frontier.length > 0) {
    const current = frontier.pop()
    if (current === undefined || closed[current.index] === 1) continue
    if (current.index === goalIndex) return reconstruct(cameFrom, startIndex, goalIndex, width)
    closed[current.index] = 1

    const x = current.index % width
    const y = (current.index - x) / width
    for (const [dx, dy] of STEPS) {
      const nextX = x + dx
      const nextY = y + dy
      if (isBlockedAt(blocked, nextX, nextY)) continue
      const diagonal = dx !== 0 && dy !== 0
      if (diagonal && (isBlockedAt(blocked, x + dx, y) || isBlockedAt(blocked, x, y + dy))) continue
      const nextIndex = nextY * width + nextX
      if (closed[nextIndex] === 1) continue
      const tentative = (gScore[current.index] ?? Infinity) + (diagonal ? DIAGONAL_COST : ORTHOGONAL_COST)
      if (tentative >= (gScore[nextIndex] ?? Infinity)) continue
      gScore[nextIndex] = tentative
      cameFrom[nextIndex] = current.index
      pushFrontier(frontier, {
        index: nextIndex,
        priority: tentative + manhattan({ x: nextX, y: nextY }, goal)
      })
    }
  }

  return null
}

export function nearestReachableTarget(
  blocked: readonly boolean[][],
  start: PathNode,
  goals: readonly PathNode[]
): { goal: PathNode; path: PathNode[] } | null {
  let best: { goal: PathNode; path: PathNode[] } | null = null
  for (const goal of goals) {
    const path = findPath(blocked, start, goal)
    if (path !== null && (best === null || path.length < best.path.length)) best = { goal, path }
  }
  return best
}

function isCollinear(a: PathNode, b: PathNode, c: PathNode): boolean {
  const abx = b.x - a.x, aby = b.y - a.y, bcx = c.x - b.x, bcy = c.y - b.y
  return abx * bcy - aby * bcx === 0 && abx * bcx + aby * bcy > 0
}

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
