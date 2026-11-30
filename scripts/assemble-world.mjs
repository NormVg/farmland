#!/usr/bin/env node
// Assembles the 256x300 world from twenty region fragments in /tmp.
// Each fragment is { region, ground: string[], objects: [], landmarks: [] }
// authored in absolute map coordinates. The assembler validates the whole
// world before writing app/utils/world-map.json:
//   - region boxes tile the map exactly (no gaps, no overlaps)
//   - every fragment's ground matches its region box
//   - object anchors are unique and footprints stay in bounds
//   - footprints never cover water, blocked cliffs, lava, crossings, or lanes
//   - landmarks sit on walkable ground and off solid footprints
//   - the waterway is one connected body
//   - every landmark is reachable from spawn
// Usage: node scripts/assemble-world.mjs [--check]

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MAP_PATH = fileURLToPath(new URL('../app/utils/world-map.json', import.meta.url))
const REGIONS_PATH = fileURLToPath(new URL('../app/utils/world-regions.json', import.meta.url))
const FRAGMENT_DIR = '/tmp'

const regions = JSON.parse(readFileSync(REGIONS_PATH, 'utf8'))
const WIDTH = regions.width
const HEIGHT = regions.height
const SPAWN = regions.spawn

const WALKABLE = new Set(['.', '-', 's', 'f', 't', 'n', 'C', 'B', 'D', 'A', 'a', 'j', 'm', 'g', 'i', 'p', 'r', 'k', 'e', 'h'])
const BLOCKED = new Set(['~', 'v', 'X'])
const FLUID = new Set(['~', 'B', 'D', 'A'])
const FORBIDDEN_FOOTPRINT = new Set(['~', 'X', 'v', 'B', 'D', 'A', '-'])
const WATER_DWELLERS = new Set(['koi', 'bass', 'minnow', 'lily', 'crocodile', 'seaSerpent', 'glowCoral', 'buoy'])
const SHORE_DWELLERS = new Set(['gull'])
const WATER_STRUCTURES = new Set(['waterWheelHouse'])

const SOLID_TYPES = new Set([
  'cottage', 'pine', 'bush', 'rock', 'campfire', 'lamp', 'sign', 'fence', 'barn', 'scarecrow',
  'haybale', 'trough', 'oak', 'willow', 'crate', 'rowboat', 'driftwood', 'store', 'windmill',
  'cow', 'bull', 'horse', 'goat', 'pig', 'bench', 'mailbox', 'beeSkep', 'stoneWall', 'stonePost',
  'house', 'hut', 'mudHut', 'waterWheelHouse', 'well', 'waterWheel', 'witchHouse', 'witchWell',
  'hauntedHouse', 'castle', 'castleWall', 'tower', 'keep', 'princessTower', 'dragonDen',
  'dragonDenBig', 'deadTree', 'gravestone', 'crystalCluster', 'magicMushroom', 'potionPot',
  'iceCave', 'glacier', 'snowman', 'snowPine', 'iceShard', 'volcanoCone', 'volcanoBig', 'lavaFlow',
  'fireVent', 'obsidian', 'charredTree', 'cactus', 'palm', 'tent', 'bones', 'cherryTree', 'teaHouse',
  'stoneLantern', 'blossomArch', 'brokenTemple', 'pillar', 'mossyStatue', 'vineArch',
  'mountainShrine', 'mineEntrance', 'cairn', 'gemVein',
  // New world types from the redesign.
  'hauntedTree', 'hauntedBush', 'hangingVines', 'skullPile', 'basaltColumn', 'lavaPool',
  'emberVent', 'burntTree', 'ashMound', 'volcanicRock', 'lavaFall', 'steamVent', 'chapel',
  'stable', 'banner', 'brazier', 'hoard', 'scorchMark', 'bonePile', 'frozenFalls',
  'waterfall', 'ropeBridge', 'volcanoMassif', 'knight', 'cannon', 'weaponRack',
  // Southern expansion: fantasy creatures and structures (deliberately never
  // solid: willOWisp, faeRing, floatingIsland, moonPetal, glowCoral, buoy).
  'griffin', 'golem', 'phoenix', 'seaSerpent', 'treant', 'unicorn',
  'wizardTower', 'crystalSpire', 'dragonRoost', 'obelisk', 'lighthouse',
  'bridgeTroll', 'runeStone', 'seaStack', 'wreckBow', 'mythrilVein',
  'starShard', 'emberGlass', 'spellBook'
])

function fail(message) {
  console.error('ASSEMBLY FAILED: ' + message)
  process.exit(1)
}

// --- Region tiling ---------------------------------------------------------
const covered = new Uint8Array(WIDTH * HEIGHT)
for (const region of regions.regions) {
  for (let y = region.y0; y <= region.y1; y++) {
    for (let x = region.x0; x <= region.x1; x++) {
      if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) fail(`region ${region.id} leaves the map`)
      const index = y * WIDTH + x
      if (covered[index] === 1) fail(`region ${region.id} overlaps another region at (${x},${y})`)
      covered[index] = 1
    }
  }
}
for (let index = 0; index < covered.length; index++) {
  if (covered[index] === 0) fail(`uncovered tile at (${index % WIDTH},${Math.floor(index / WIDTH)})`)
}

// --- Load fragments --------------------------------------------------------
const ground = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => '.'))
const objects = []
const landmarks = []
const seenAnchors = new Set()

for (const region of regions.regions) {
  const path = `${FRAGMENT_DIR}/frag-${region.id}.json`
  if (!existsSync(path)) fail(`missing fragment ${path}`)
  const fragment = JSON.parse(readFileSync(path, 'utf8'))
  if (fragment.region !== region.id) fail(`fragment ${path} declares region ${fragment.region}`)
  const width = region.x1 - region.x0 + 1
  const height = region.y1 - region.y0 + 1
  if (!Array.isArray(fragment.ground) || fragment.ground.length !== height) {
    fail(`fragment ${region.id} needs ${height} ground rows`)
  }
  for (let row = 0; row < height; row++) {
    const line = fragment.ground[row]
    if (typeof line !== 'string' || line.length !== width) {
      fail(`fragment ${region.id} row ${row} must be ${width} chars`)
    }
    for (let col = 0; col < width; col++) {
      const ch = line[col]
      if (!WALKABLE.has(ch) && !BLOCKED.has(ch)) fail(`fragment ${region.id} uses unknown ground "${ch}"`)
      ground[region.y0 + row][region.x0 + col] = ch
    }
  }
  for (const object of fragment.objects ?? []) {
    const key = `${object.x},${object.y}`
    if (seenAnchors.has(key)) fail(`duplicate object anchor at (${key})`)
    seenAnchors.add(key)
    objects.push(object)
  }
  for (const landmark of fragment.landmarks ?? []) {
    landmarks.push(landmark)
  }
}

// --- Seam softening ---------------------------------------------------------
// Region boxes tile exactly, which would leave hard ruled borders between
// biomes. Blend the biome floors across a two-tile band on each internal
// border with a deterministic hash, so edges read ragged and organic.
// Water, lava, paths, crossings, cliffs, and ridge cover never mix, and
// every mixable character is walkable, so reachability cannot change.
const MIXABLE = new Set(['.', 's', 'f', 't', 'n', 'C', 'a', 'j', 'm', 'g', 'i', 'p', 'r'])
const SEAM_BAND = 2

function seamHash(x, y, side) {
  const value = Math.imul(x * 73856093, 31) ^ Math.imul(y * 19349663, 17) ^ Math.imul(side + 11, 2654435761)
  return (Math.abs(value) >>> 0) % 100
}

function softenSeam(axis, border, from, to, side) {
  // axis 'x': a vertical border at column `border`, rows `from..to`.
  // axis 'y': a horizontal border at row `border`, columns `from..to`.
  for (let along = from; along <= to; along += 1) {
    for (let depth = 1; depth <= SEAM_BAND; depth += 1) {
      // The west/north side sits before the border, the other after it.
      const near = depth === 1 ? border - 1 : border - depth
      const far = border + depth - 1
      const a = axis === 'x' ? ground[along]?.[near] : ground[near]?.[along]
      const b = axis === 'x' ? ground[along]?.[far] : ground[far]?.[along]
      if (a === undefined || b === undefined) continue
      if (!MIXABLE.has(a) || !MIXABLE.has(b) || a === b) continue
      // Ragged edge: nearer the border, likelier the swap.
      const chanceNear = Math.max(25, 70 - depth * 20)
      if (seamHash(axis === 'x' ? near : along, axis === 'x' ? along : near, 1) < chanceNear) {
        if (axis === 'x') ground[along][near] = b
        else ground[near][along] = b
      }
      if (seamHash(axis === 'x' ? far : along, axis === 'x' ? along : far, 2) < chanceNear) {
        if (axis === 'x') ground[along][far] = a
        else ground[far][along] = a
      }
    }
  }
}

// Internal vertical borders: for each column seam shared by a west and an
// east region, blend over the overlapping row span.
for (let x = 1; x < WIDTH - 1; x += 1) {
  for (let y = 1; y < HEIGHT - 1; y += 1) {
    const west = regions.regions.find((r) => x - 1 >= r.x0 && x - 1 <= r.x1 && y >= r.y0 && y <= r.y1)
    const east = regions.regions.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)
    if (!west || !east || west.id === east.id) continue
    softenSeam('x', x, y, y, 0)
  }
}
// Internal horizontal borders: same, for row seams.
for (let y = 1; y < HEIGHT - 1; y += 1) {
  for (let x = 1; x < WIDTH - 1; x += 1) {
    const north = regions.regions.find((r) => y - 1 >= r.y0 && y - 1 <= r.y1 && x >= r.x0 && x <= r.x1)
    const south = regions.regions.find((r) => y >= r.y0 && y <= r.y1 && x >= r.x0 && x <= r.x1)
    if (!north || !south || north.id === south.id) continue
    softenSeam('y', y, x, x, 0)
  }
}

// --- Object footprints -----------------------------------------------------
const solidTiles = new Set()
for (const object of objects) {
  const width = Math.max(1, Math.floor(object.width ?? 1))
  const height = Math.max(1, Math.floor(object.height ?? 1))
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const x = object.x + dx
      const y = object.y + dy
      if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) fail(`${object.type} footprint leaves the map at (${x},${y})`)
      const ch = ground[y][x]
      if (ch === '-') fail(`${object.type} at (${object.x},${object.y}) covers the lane tile (${x},${y})`)
      if (ch === '~' && WATER_DWELLERS.has(object.type)) continue
      if ((ch === '~' || ch === 's') && SHORE_DWELLERS.has(object.type)) continue
      if (ch === '~' && WATER_STRUCTURES.has(object.type)) continue
      if (FORBIDDEN_FOOTPRINT.has(ch)) {
        fail(`${object.type} at (${object.x},${object.y}) stands on "${ch}" at (${x},${y})`)
      }
      if (SOLID_TYPES.has(object.type)) solidTiles.add(`${x},${y}`)
    }
  }
}

// --- Landmarks -------------------------------------------------------------
const landmarkIds = new Set()
for (const landmark of landmarks) {
  if (landmarkIds.has(landmark.id)) fail(`duplicate landmark id ${landmark.id}`)
  landmarkIds.add(landmark.id)
  const ch = ground[landmark.y]?.[landmark.x]
  if (ch === undefined) fail(`landmark ${landmark.id} is outside the map`)
  if (!WALKABLE.has(ch)) fail(`landmark ${landmark.id} sits on blocked "${ch}"`)
  if (solidTiles.has(`${landmark.x},${landmark.y}`)) fail(`landmark ${landmark.id} overlaps a solid footprint`)
}

// --- Waterway connectivity -------------------------------------------------
const fluidTiles = []
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    if (FLUID.has(ground[y][x])) fluidTiles.push({ x, y })
  }
}
if (fluidTiles.length === 0) fail('the world has no water')
const fluidKeys = new Set(fluidTiles.map(({ x, y }) => `${x},${y}`))
const seenFluid = new Set([`${fluidTiles[0].x},${fluidTiles[0].y}`])
const fluidQueue = [fluidTiles[0]]
while (fluidQueue.length > 0) {
  const { x, y } = fluidQueue.pop()
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const key = `${x + dx},${y + dy}`
    if (fluidKeys.has(key) && !seenFluid.has(key)) {
      seenFluid.add(key)
      fluidQueue.push({ x: x + dx, y: y + dy })
    }
  }
}
if (seenFluid.size !== fluidKeys.size) {
  fail(`the waterway is split: ${seenFluid.size} of ${fluidKeys.size} fluid tiles connect`)
}

// --- Bridge crossings ------------------------------------------------------
// A bridge must connect walkable banks, and no solid prop may sit on its
// approaches: a bridge you cannot step onto is a dead end, not a crossing.
const bridgeChars = new Set(['A', 'B', 'D'])
const bridgeRuns = []
const bridgeSeen = new Set()
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    const ch = ground[y][x]
    if (!bridgeChars.has(ch) || bridgeSeen.has(`${x},${y}`)) continue
    let x2 = x
    while (x2 + 1 < WIDTH && ground[y][x2 + 1] === ch) x2++
    let y2 = y
    while (y2 + 1 < HEIGHT && ground[y2 + 1][x] === ch) y2++
    const w = x2 - x + 1
    const h = y2 - y + 1
    if (w >= h) {
      for (let i = x; i <= x2; i++) bridgeSeen.add(`${i},${y}`)
      bridgeRuns.push({ ch, x, y, w, h: 1 })
    } else {
      for (let i = y; i <= y2; i++) bridgeSeen.add(`${x},${i}`)
      bridgeRuns.push({ ch, x, y, w: 1, h })
    }
  }
}
for (const run of bridgeRuns) {
  const { x, y, w, h } = run
  const walk = (tx, ty) =>
    tx >= 0 && ty >= 0 && tx < WIDTH && ty < HEIGHT &&
    WALKABLE.has(ground[ty][tx]) && !solidTiles.has(`${tx},${ty}`)
  let north = false
  let south = false
  let west = false
  let east = false
  for (let i = 0; i < w; i++) {
    if (walk(x + i, y - 1)) north = true
    if (walk(x + i, y + h)) south = true
  }
  for (let i = 0; i < h; i++) {
    if (walk(x - 1, y + i)) west = true
    if (walk(x + w, y + i)) east = true
  }
  // A crossing needs at least two open sides: opposite sides for a straight
  // span, adjacent sides for an L-shaped corner crossing.
  const openSides = [north, south, west, east].filter(Boolean).length
  if (openSides < 2) {
    fail(`bridge ${run.ch} at (${x},${y}) does not connect walkable banks`)
  }
  const approaches = []
  if (w === 1 && h === 1) {
    approaches.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1])
  } else if (w >= h) {
    for (let i = 0; i < h; i++) approaches.push([x - 1, y + i], [x + w, y + i])
  } else {
    for (let i = 0; i < w; i++) approaches.push([x + i, y - 1], [x + i, y + h])
  }
  for (const [ax, ay] of approaches) {
    if (solidTiles.has(`${ax},${ay}`)) {
      fail(`a solid prop blocks the bridge at (${x},${y}) from (${ax},${ay})`)
    }
  }
}

// --- Landmark reachability -------------------------------------------------
const blocked = new Set()
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    if (!WALKABLE.has(ground[y][x])) blocked.add(`${x},${y}`)
  }
}
for (const key of solidTiles) blocked.add(key)
const visited = new Set([`${SPAWN.x},${SPAWN.y}`])
const queue = [[SPAWN.x, SPAWN.y]]
while (queue.length > 0) {
  const [x, y] = queue.pop()
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx
    const ny = y + dy
    const key = `${nx},${ny}`
    if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT) continue
    if (blocked.has(key) || visited.has(key)) continue
    visited.add(key)
    queue.push([nx, ny])
  }
}
if (!WALKABLE.has(ground[SPAWN.y][SPAWN.x])) fail('spawn is not walkable')
if (solidTiles.has(`${SPAWN.x},${SPAWN.y}`)) fail('spawn overlaps a solid footprint')
for (const landmark of landmarks) {
  if (!visited.has(`${landmark.x},${landmark.y}`)) fail(`landmark ${landmark.id} is unreachable from spawn`)
}

// --- Write -----------------------------------------------------------------
const map = {
  width: WIDTH,
  height: HEIGHT,
  tileSize: 32,
  spawn: { x: SPAWN.x, y: SPAWN.y },
  ground: ground.map((row) => row.join('')),
  objects,
  landmarks
}
const json = JSON.stringify(map, null, 2) + '\n'
if (process.argv.includes('--check')) {
  console.log(`CHECK OK: ${WIDTH}x${HEIGHT}, ${objects.length} objects, ${landmarks.length} landmarks, ${fluidTiles.length} fluid tiles, all reachable`)
} else {
  writeFileSync(MAP_PATH, json)
  console.log(`WROTE ${MAP_PATH}: ${WIDTH}x${HEIGHT}, ${objects.length} objects, ${landmarks.length} landmarks, ${fluidTiles.length} fluid tiles`)
}
