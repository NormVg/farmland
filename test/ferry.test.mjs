import assert from 'node:assert/strict'
import test from 'node:test'

import { clearLeg, ferryEndNames, findWaterRoute, isSailable, nearestFerryEnd, pointAlong, routeLength } from '../app/utils/ferry-routes.ts'

// Two shores (west and east) with a sea between them and an island in the
// middle; a separate inland lake in the north-west that joins nothing.
const MAP = [
  '....................',
  '.~~.................',
  '.~~...~~~~~~~~~.....',
  '..p...~~~~~~~~~.....',
  '.....p~~~~..~~~p....',
  '.....p~~~~..~~~p....',
  '......~~~~~~~~~.....',
  '......~~~~~~~~~.....',
  '....................'
]

const ferries = [
  { id: 'west-east', name: 'West – East Ferry', a: { x: 5, y: 4 }, b: { x: 15, y: 5 } },
  { id: 'lake', name: 'Lake Ferry', a: { x: 2, y: 3 }, b: { x: 15, y: 4 } }
]

const isWater = (p) => isSailable(MAP[p.y]?.charAt(p.x))

test('the nearest ferry end within reach wins, and the far end is the other one', () => {
  const pick = nearestFerryEnd(ferries, 6, 5)
  assert.equal(pick?.ferry.id, 'west-east')
  assert.equal(pick?.side, 'a')
  assert.deepEqual(pick?.far, { x: 15, y: 5 })
  const east = nearestFerryEnd(ferries, 16, 5)
  assert.equal(east?.side, 'b')
  assert.deepEqual(east?.far, { x: 5, y: 4 })
})

test('no ferry end in reach, or no ferry data at all, means no ferry', () => {
  assert.equal(nearestFerryEnd(ferries, 10, 0), null)
  assert.equal(nearestFerryEnd(undefined, 5, 4), null)
  assert.equal(nearestFerryEnd([], 5, 4), null)
})

test('a route sails over water only, from pier to pier', () => {
  const route = findWaterRoute(MAP, { x: 5, y: 4 }, { x: 15, y: 5 })
  assert.ok(route)
  assert.deepEqual(route[0], { x: 5, y: 4 })
  assert.deepEqual(route.at(-1), { x: 15, y: 5 })
  // Every point between the two pier ends is water, and every leg is clear.
  for (const p of route.slice(1, -1)) assert.ok(isWater(p), `(${p.x},${p.y}) is water`)
  for (let i = 1; i < route.length - 2; i++) assert.ok(clearLeg(MAP, route[i], route[i + 1]))
  // Thinned to a few legs, not a tile-by-tile crawl.
  assert.ok(route.length <= 6, `route has ${route.length} points`)
})

test('the route goes round the island, never over it', () => {
  const route = findWaterRoute(MAP, { x: 5, y: 4 }, { x: 15, y: 5 })
  assert.ok(route)
  for (let i = 1; i < route.length - 2; i++) {
    const a = route[i]
    const b = route[i + 1]
    for (let k = 0; k <= 20; k++) {
      const x = Math.floor(a.x + 0.5 + (b.x - a.x) * (k / 20))
      const y = Math.floor(a.y + 0.5 + (b.y - a.y) * (k / 20))
      assert.notEqual(MAP[y].charAt(x), '.', `leg crosses land at (${x},${y})`)
    }
  }
})

test('water that joins nothing gives no route', () => {
  assert.equal(findWaterRoute(MAP, { x: 2, y: 3 }, { x: 15, y: 4 }), null)
})

test('the node cap gives up rather than stalling', () => {
  assert.equal(findWaterRoute(MAP, { x: 5, y: 4 }, { x: 15, y: 5 }, { maxNodes: 3 }), null)
})

test('a ferry name gives each end its own name', () => {
  assert.deepEqual(ferryEndNames({ id: 'x', name: 'Blackflag Fort – Rumrunner Wreck Ferry', a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }), { a: 'Blackflag Fort', b: 'Rumrunner Wreck' })
  assert.deepEqual(ferryEndNames({ id: 'x', name: "Pirates' Dock - Ghost Harbour Ferry", a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }), { a: "Pirates' Dock", b: 'Ghost Harbour' })
  assert.equal(ferryEndNames({ id: 'x', name: 'The Old Ferry', a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }), null)
})

test('a point along the route walks it end to end', () => {
  const route = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }]
  assert.equal(routeLength(route), 7)
  assert.deepEqual(pointAlong(route, 0), { x: 0, y: 0, dx: 1 })
  assert.deepEqual(pointAlong(route, 2 / 7), { x: 2, y: 0, dx: 1 })
  const end = pointAlong(route, 1)
  assert.equal(end.x, 4)
  assert.equal(end.y, 3)
})
