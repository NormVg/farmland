import assert from 'node:assert/strict'
import test from 'node:test'

import { HAVEN_RADIUS, LAIR_RADIUS, havenTiles, isHaven, lairSpawnTiles, parseLairKey } from '../app/utils/game-lairs.ts'

const regionTiles = (region) => (region === 'frostfjord' ? [[1, 1], [2, 2]] : [])

test('a lair key names a region and maybe a landmark', () => {
  assert.deepEqual(parseLairKey('elderwood'), { region: 'elderwood', landmark: null })
  assert.deepEqual(parseLairKey('frostfjord@trollCave'), { region: 'frostfjord', landmark: 'trollCave' })
  assert.deepEqual(parseLairKey('frostfjord@'), { region: 'frostfjord', landmark: null })
})

test('a boss spawns around its lair landmark', () => {
  const world = { landmarks: [{ id: 'trollCave', x: 50, y: 40 }], regionTiles, free: () => true }
  const tiles = lairSpawnTiles('frostfjord@trollCave', world)
  assert.ok(tiles.length > 0)
  for (const [x, y] of tiles) assert.ok((x - 50) ** 2 + (y - 40) ** 2 <= LAIR_RADIUS ** 2)
  assert.ok(tiles.some(([x, y]) => x === 50 && y === 40))
})

test('a missing landmark falls back to the whole region', () => {
  const world = { landmarks: [{ id: 'elsewhere', x: 5, y: 5 }], regionTiles, free: () => true }
  assert.deepEqual(lairSpawnTiles('frostfjord@trollCave', world), [[1, 1], [2, 2]])
})

test('a walled-in landmark falls back to the region too', () => {
  const world = { landmarks: [{ id: 'trollCave', x: 50, y: 40 }], regionTiles, free: () => false }
  assert.deepEqual(lairSpawnTiles('frostfjord@trollCave', world), [[1, 1], [2, 2]])
})

test('roaming foes keep clear of villagers and gates', () => {
  const mask = havenTiles([{ type: 'jarlNpc', x: 20, y: 20 }, { type: 'snowPine', x: 60, y: 60 }, { type: 'portalGate', x: 90, y: 5 }], 100)
  assert.ok(mask.has(20 * 100 + 20))
  assert.ok(mask.has(20 * 100 + 20 + HAVEN_RADIUS))
  assert.ok(!mask.has(20 * 100 + 20 + HAVEN_RADIUS + 1))
  assert.ok(!mask.has(60 * 100 + 60), 'a tree is no haven')
  assert.ok(mask.has(5 * 100 + 90))
  assert.ok(isHaven('villagerWoman') && isHaven('snowVillager') && !isHaven('pirate'))
})

test('a plain region key is the region', () => {
  const world = { landmarks: [], regionTiles, free: () => true }
  assert.deepEqual(lairSpawnTiles('frostfjord', world), [[1, 1], [2, 2]])
})
