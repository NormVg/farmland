import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import {
  findPath,
  hasLineOfSight,
  nearestReachableTarget,
  prunePath,
  smoothPath
} from '../app/utils/world-pathfinding.ts'
import {
  hashCoordinates,
  paintAsh,
  paintCliff,
  paintGravel,
  paintLava,
  paintPaving,
  valueNoise
} from '../app/utils/world-ground-baker.ts'

/** Build a blocked grid from rows of '.' (open) and '#' (wall). */
function grid(rows) {
  return rows.map((row) => [...row].map((c) => c === '#'))
}

test('findPath walks around a wall without cutting corners', () => {
  const blocked = grid([
    '.....',
    '.###.',
    '.#...',
    '.#.#.',
    '.....'
  ])
  const path = findPath(blocked, { x: 0, y: 0 }, { x: 2, y: 2 })
  assert.ok(path, 'a path exists')
  assert.deepEqual(path.at(-1), { x: 2, y: 2 })
  let prev = { x: 0, y: 0 }
  for (const node of path) {
    assert.equal(blocked[node.y][node.x], false, `node ${node.x},${node.y} is open`)
    const dx = node.x - prev.x
    const dy = node.y - prev.y
    assert.ok(Math.abs(dx) <= 1 && Math.abs(dy) <= 1, 'steps are adjacent')
    if (dx !== 0 && dy !== 0) {
      assert.equal(blocked[prev.y][node.x], false, 'no corner cut')
      assert.equal(blocked[node.y][prev.x], false, 'no corner cut')
    }
    prev = node
  }
})

test('findPath returns null for walled-off or blocked goals', () => {
  const blocked = grid([
    '..#..',
    '..#..',
    '..#..'
  ])
  assert.equal(findPath(blocked, { x: 0, y: 0 }, { x: 4, y: 0 }), null)
  assert.equal(findPath(blocked, { x: 0, y: 0 }, { x: 2, y: 1 }), null)
  assert.equal(findPath(blocked, { x: 0, y: 0 }, { x: 9, y: 9 }), null)
})

test('nearestReachableTarget picks the shortest walk, not the closest crow-flight', () => {
  const blocked = grid([
    '.#......',
    '.#......',
    '.#......',
    '........'
  ])
  // (2,0) is close as the crow flies but behind the wall; (0,3) is a short walk.
  const found = nearestReachableTarget(blocked, { x: 0, y: 0 }, [{ x: 2, y: 0 }, { x: 0, y: 3 }])
  assert.ok(found)
  assert.deepEqual(found.goal, { x: 0, y: 3 })
  assert.equal(found.path.length, 3)
  assert.equal(nearestReachableTarget(blocked, { x: 0, y: 0 }, [{ x: 1, y: 0 }]), null)
})

test('smoothPath only shortcuts through clear line of sight', () => {
  const open = grid(['........', '........', '........'])
  const straight = findPath(open, { x: 0, y: 1 }, { x: 7, y: 1 })
  assert.deepEqual(smoothPath(open, { x: 0, y: 1 }, straight), [{ x: 7, y: 1 }])

  const walled = grid([
    '........',
    '...#....',
    '........'
  ])
  assert.equal(hasLineOfSight(walled, { x: 0, y: 1 }, { x: 7, y: 1 }), false)
  const raw = findPath(walled, { x: 0, y: 1 }, { x: 7, y: 1 })
  const smooth = smoothPath(walled, { x: 0, y: 1 }, raw)
  let from = { x: 0, y: 1 }
  for (const node of smooth) {
    assert.ok(hasLineOfSight(walled, from, node), `clear leg to ${node.x},${node.y}`)
    from = node
  }
  assert.deepEqual(smooth.at(-1), { x: 7, y: 1 })
  assert.ok(smooth.length < raw.length)
})

test('prunePath drops collinear interior nodes', () => {
  const path = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 1 }, { x: 4, y: 2 }]
  assert.deepEqual(prunePath(path), [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 4, y: 2 }])
})

test('pathfinding floods the full world fast enough for the autopilot', () => {
  const world = JSON.parse(readFileSync(new URL('../app/utils/world-map.json', import.meta.url), 'utf8'))
  const blockedChars = new Set(['~', 'v', 'X'])
  const blocked = world.ground.map((row) => [...row].map((c) => blockedChars.has(c)))
  const start = world.spawn ?? { x: 144, y: 72 }
  const t0 = performance.now()
  // A blocked goal costs nothing; an island goal floods the whole reachable world.
  findPath(blocked, start, { x: 1, y: 299 })
  const ms = performance.now() - t0
  assert.ok(ms < 250, `full flood took ${ms.toFixed(1)}ms`)
})

test('noise and hashing are deterministic and bounded', () => {
  assert.equal(hashCoordinates(3, 7, 11), hashCoordinates(3, 7, 11))
  assert.notEqual(hashCoordinates(3, 7, 11), hashCoordinates(7, 3, 11))
  for (let i = 0; i < 200; i++) {
    const v = valueNoise(i * 0.37, i * 0.91, 5)
    assert.ok(v >= -1 && v <= 1, `noise ${v} in range`)
  }
})

test('procedural floors are deterministic, in gamut and varied', () => {
  const painters = { paintPaving, paintGravel, paintAsh, paintLava }
  for (const [name, paint] of Object.entries(painters)) {
    const seen = new Set()
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const a = paint(x, y)
        assert.deepEqual(a, paint(x, y), `${name} is deterministic`)
        for (const c of a) assert.ok(Number.isFinite(c) && c > -40 && c < 300, `${name} channel ${c}`)
        seen.add(a.map((c) => Math.round(c / 16)).join(','))
      }
    }
    assert.ok(seen.size > 12, `${name} has texture (${seen.size} tones)`)
  }
})

test('cliffs paint a face near their south edge and a plateau above it', () => {
  const n = 16
  const brightness = ([r, g, b]) => r + g + b
  let face = 0
  let top = 0
  for (let x = 0; x < 64; x++) {
    face += brightness(paintCliff(x, 100, n, 2, 40))
    top += brightness(paintCliff(x, 60, n, 40, 40))
  }
  // The foot of the face sits in shadow, darker than the plateau.
  assert.ok(face < top, `face ${face} darker than top ${top}`)
})
