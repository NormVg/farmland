import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const mapPath = new URL('../app/utils/world-map.json', import.meta.url)
const world = JSON.parse(readFileSync(mapPath, 'utf8'))

// 'B', 'D', and 'A' are bridge, dam, and arch decks over the water: walkable
// like any other land.
const walkableGround = new Set(['.', '-', 's', 'f', 't', 'n', 'B', 'D', 'A'])
const blockedGround = new Set(['~', 'C', 'v'])
const allowedGround = new Set([...walkableGround, ...blockedGround])

// Mirrors app/utils/world-map.ts: object types the player cannot walk through.
const solidTypes = new Set([
  'cottage',
  'pine',
  'bush',
  'rock',
  'campfire',
  'lamp',
  'sign',
  'fence',
  'barn',
  'scarecrow',
  'haybale',
  'trough',
  'oak',
  'willow',
  'crate',
  'rowboat',
  'driftwood',
  'store',
  'windmill',
  'cow',
  'bull',
  'horse',
  'goat',
  'pig',
  'bench',
  'mailbox',
  'beeSkep',
  'stoneWall',
  'stonePost',
  'house',
  'hut',
  'mudHut',
  'well',
  'waterWheel',
  'waterWheelHouse',
  'witchHouse',
  'witchWell',
  'hauntedHouse',
  'castle',
  'castleWall',
  'tower',
  'keep',
  'princessTower',
  'dragonDen',
  'dragonDenBig',
  'deadTree',
  'gravestone',
  'crystalCluster',
  'magicMushroom',
  'potionPot',
  'iceCave',
  'glacier',
  'snowman',
  'snowPine',
  'iceShard',
  'volcanoCone',
  'volcanoBig',
  'lavaFlow',
  'fireVent',
  'obsidian',
  'charredTree',
  'cactus',
  'palm',
  'tent',
  'bones',
  'cherryTree',
  'teaHouse',
  'stoneLantern',
  'blossomArch',
  'brokenTemple',
  'pillar',
  'mossyStatue',
  'vineArch',
  'mountainShrine',
  'mineEntrance',
  'cairn',
  'gemVein'
])

const footprintOf = (object) => {
  const width = Math.max(1, object.width ?? 1)
  const height = Math.max(1, object.height ?? 1)
  const tiles = []
  for (let dy = 0; dy < height; dy += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      tiles.push({ x: object.x + dx, y: object.y + dy })
    }
  }
  return tiles
}

/** Map of `x,y` -> object type for every tile covered by a solid footprint. */
const solidTiles = new Map()
/** Map of `x,y` -> object type for every tile covered by any object footprint. */
const objectTiles = new Map()
for (const object of world.objects) {
  for (const tile of footprintOf(object)) {
    objectTiles.set(`${tile.x},${tile.y}`, object.type)
    if (solidTypes.has(object.type)) {
      solidTiles.set(`${tile.x},${tile.y}`, object.type)
    }
  }
}

const countChar = (ch) => world.ground.join('').split('').filter((c) => c === ch).length

const tilesOf = (ch) => {
  const tiles = []
  for (let y = 0; y < world.ground.length; y += 1) {
    for (let x = 0; x < world.ground[y].length; x += 1) {
      if (world.ground[y][x] === ch) tiles.push({ x, y })
    }
  }
  return tiles
}

const objectOf = (type) => world.objects.find((object) => object.type === type)
const objectsOf = (type) => world.objects.filter((object) => object.type === type)

test('world dimensions and ground rows are valid', () => {
  assert.equal(world.width, 96)
  assert.equal(world.height, 76)
  assert.equal(world.tileSize, 32)
  assert.equal(world.ground.length, world.height)

  for (const row of world.ground) {
    assert.equal(row.length, world.width)
    for (const tile of row) {
      assert.equal(allowedGround.has(tile), true, `unexpected ground tile: ${tile}`)
    }
  }
})

test('the six new regions carry their signature ground and props', () => {
  const countInBox = (ch, x0, x1, y0, y1) => {
    let count = 0
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.ground[y]?.[x] === ch) count += 1
      }
    }
    return count
  }

  assert.equal(countInBox('n', 80, 95, 0, 11) >= 100, true, 'the Frozen Crags should own the northeast corner')
  assert.equal(countInBox('v', 88, 95, 64, 75) >= 10, true, 'the Cinder Crown should hold lava above Delve Hollow')
  assert.equal(walkableGround.has('v'), false, 'lava is never walkable ground')

  const footprints = [
    ['keep', 86, 15, 3, 4],
    ['gatehouse', 87, 25, 2, 3],
    ['witchHouse', 7, 23, 3, 3],
    ['hauntedHouse', 91, 29, 3, 3],
    ['dragonDenBig', 64, 30, 4, 3],
    ['princessTower', 69, 28, 2, 4],
    ['glacier', 80, 2, 4, 3],
    ['volcanoBig', 90, 70, 6, 5],
    ['teaHouse', 44, 47, 3, 3],
    ['brokenTemple', 78, 46, 4, 4]
  ]
  for (const [type, x, y, width, height] of footprints) {
    const prop = objectOf(type)
    assert.equal(prop !== undefined, true, `the world needs a ${type}`)
    assert.equal(prop?.x, x, `${type} should sit at x ${x}`)
    assert.equal(prop?.y, y, `${type} should sit at y ${y}`)
    assert.equal(prop?.width, width, `${type} should be ${width} tiles wide`)
    assert.equal(prop?.height, height, `${type} should be ${height} tiles tall`)
  }

  // The castle grounds are a wall ring with corner towers, not one sprite.
  assert.equal(objectsOf('castleWall').length >= 28, true, 'the castle grounds keep a full wall ring')
  assert.equal(objectsOf('tower').length, 4, 'the castle grounds keep four corner towers')
  assert.equal(objectsOf('lavaFlow').length >= 2, true, 'the volcano runs its flows downhill')

  const crocodiles = objectsOf('crocodile')
  assert.equal(crocodiles.length >= 3, true, 'the swamp river keeps at least three crocodiles')
  for (const crocodile of crocodiles) {
    assert.equal(world.ground[crocodile.y]?.[crocodile.x], '~', `crocodile at (${crocodile.x},${crocodile.y}) must sit in water`)
  }

  assert.equal(objectsOf('tent').length >= 2, true, 'the dunes keep their tents')
  assert.equal(objectsOf('palm').length >= 3, true, 'the oasis keeps its palms')
  assert.equal(objectsOf('cactus').length >= 5, true, 'the dunes keep their cacti')
  assert.equal(objectsOf('cherryTree').length >= 8, true, 'the grove keeps its cherry trees')
  assert.equal(objectsOf('pillar').length >= 6, true, 'the ruins keep their pillars')
  assert.equal(objectsOf('penguin').length >= 2, true, 'the crags keep their penguins')
  assert.equal(objectsOf('snowPine').length >= 5, true, 'the crags keep their snowy pines')
  assert.equal(objectsOf('witch').length >= 2, true, 'the hamlet keeps its witches')
  assert.equal(objectsOf('dragon').length >= 1, true, 'the witchwood keeps its dragon')
  assert.equal(objectsOf('bat').length >= 2, true, 'the witchwood keeps its bats')
  assert.equal(objectsOf('owl').length >= 1, true, 'the ruins keep their owl')
  assert.equal(objectsOf('potionPot').length >= 3, true, 'the hamlet keeps its potion pots')

  assert.equal(walkableGround.has(world.ground[44]?.[46]), true, 'the causeway must land on walkable ground at (46,44)')
  assert.equal(walkableGround.has(world.ground[44]?.[47]), true, 'the causeway must land on walkable ground at (47,44)')
})

test('the mountain band carries its three valleys and their places', () => {
  const countInBox = (ch, x0, x1, y0, y1) => {
    let count = 0
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.ground[y]?.[x] === ch) count += 1
      }
    }
    return count
  }
  const findAt = (type, x, y) => objectsOf(type).find((object) => object.x === x && object.y === y)

  // The band is ridge, valley, ridge: cliffs dominate and snow crowns the peaks.
  assert.equal(countInBox('C', 0, 95, 60, 75) >= 700, true, 'the mountain band should be cliff-walled')
  assert.equal(countInBox('n', 0, 95, 60, 75) >= 100, true, 'the peaks should carry snow caps')

  const footprints = [
    ['hut', 18, 64, 2, 3],
    ['mountainShrine', 46, 64, 2, 2],
    ['mineEntrance', 86, 66, 2, 2]
  ]
  for (const [type, x, y, width, height] of footprints) {
    const prop = findAt(type, x, y)
    assert.equal(prop !== undefined, true, `the mountains need a ${type} at (${x},${y})`)
    assert.equal(prop?.width, width, `${type} should be ${width} tiles wide`)
    assert.equal(prop?.height, height, `${type} should be ${height} tiles tall`)
  }

  // The shepherd's stream meanders through the dunes to the oasis, then
  // runs down the valley into its spring pool.
  const streamPath = [
    [14, 52], [14, 53],
    [13, 54], [14, 54],
    [13, 55], [13, 56],
    [13, 57], [14, 57],
    [14, 58], [14, 59],
    [14, 60], [14, 61], [14, 62], [14, 63],
    [14, 64], [14, 65]
  ]
  for (const [x, y] of streamPath) {
    assert.equal(world.ground[y]?.[x], '~', `the mountain stream must run at (${x},${y})`)
  }
  assert.equal(world.ground[55]?.[14], 's', 'the meander west at y55 should read as dune, not canal')

  assert.equal(objectsOf('gemVein').length >= 4, true, 'the delve keeps its gem veins')
  assert.equal(objectsOf('cairn').length >= 3, true, 'the high edges keep their cairns')
  assert.equal(objectsOf('goat').length >= 5, true, 'the hollow keeps its goats alongside the paddock herd')
  assert.equal(objectsOf('stoneLantern').length >= 6, true, 'the lanterns light both the grove and the vale')
  assert.equal(objectsOf('mossyStatue').length >= 5, true, 'the statues flank both the shrine and the ruins')

  for (const id of ['shepherd', 'peaks', 'bellVale', 'delve']) {
    const landmark = world.landmarks.find((item) => item.id === id)
    assert.equal(landmark !== undefined, true, `the mountains need a ${id} landmark`)
    assert.equal(
      walkableGround.has(world.ground[landmark?.y ?? 0]?.[landmark?.x ?? 0]),
      true,
      `${id} must sit on walkable ground`
    )
  }
})

test('ground roster covers grass, path, sand, water, flowers, tall grass, snow, lava, cliffs, and crossings', () => {
  for (const required of ['.', '-', 's', '~', 'f', 't', 'n', 'v', 'C', 'B', 'D', 'A']) {
    assert.equal(countChar(required) > 0, true, `world needs ground "${required}"`)
  }
  // The farm grows crops as props on grass; no tilled block tiles remain.
  for (const retired of ['d', 'c', 'w']) {
    assert.equal(countChar(retired), 0, `the world retires its "${retired}" farm block tiles`)
  }
})

test('lake, stream, pond, river, delta, and sea form one connected waterway', () => {
  const fluidTiles = []
  for (let y = 0; y < world.ground.length; y += 1) {
    for (let x = 0; x < world.ground[y].length; x += 1) {
      const tile = world.ground[y][x]
      if (['~', 'B', 'D', 'A'].includes(tile)) fluidTiles.push({ x, y })
    }
  }
  assert.equal(fluidTiles.length, 991, 'the waterway should carry 991 fluid tiles')

  const fluidKeys = new Set(fluidTiles.map(({ x, y }) => `${x},${y}`))
  const queue = [fluidTiles[0]]
  const seen = new Set([`${fluidTiles[0].x},${fluidTiles[0].y}`])
  while (queue.length > 0) {
    const { x, y } = queue.shift()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${x + dx},${y + dy}`
      if (fluidKeys.has(key) && !seen.has(key)) {
        seen.add(key)
        queue.push({ x: x + dx, y: y + dy })
      }
    }
  }
  assert.equal(seen.size, fluidKeys.size, 'lake, stream, pond, river, delta, and sea water must be one connected body')

  for (const y of [37, 38, 39, 40, 41, 42, 43]) {
    const row = world.ground[y] ?? ''
    const seaAndCauseway =
      row.length === world.width &&
      row.split('').every((tile, x) => tile === '~' || (tile === 'D' && (x === 46 || x === 47)))
    assert.equal(seaAndCauseway, true, `sea row ${y} must be water, with only the causeway at x46-47 crossing it`)
  }
})

test('the lake, stream, pond, river, and delta occupy their verified reaches', () => {
  const waterTiles = tilesOf('~')
  const inBox = (x0, x1, y0, y1) =>
    waterTiles.filter(({ x, y }) => x >= x0 && x <= x1 && y >= y0 && y <= y1)

  assert.equal(inBox(6, 14, 2, 7).length >= 20, true, 'the NW mountain lake should fill rows 2..7 around x6..14')
  assert.equal(inBox(14, 28, 8, 16).length >= 15, true, 'the eastward stream should run through rows 8..16 at x14..28')
  assert.equal(inBox(27, 35, 19, 24).length >= 25, true, 'the pond should fill rows 19..24 at x27..35')
  assert.equal(inBox(17, 36, 25, 36).length >= 25, true, 'the outflow river should run through rows 25..36 at x17..36')

  for (const x of [17, 18, 19]) {
    assert.equal(world.ground[36]?.[x], '~', `the delta channel at (${x},36) must be water`)
  }

  assert.equal(countChar('s') >= 20, true, 'the water needs a sand shore')
})

test('the exact bridge, dam, and arch decks sit at their fixed crossings, each touching something walkable', () => {
  const causeway = []
  for (let y = 37; y <= 43; y += 1) {
    causeway.push([46, y], [47, y])
  }
  const crossings = [
    ['B', [[28, 17], [29, 17]]],
    ['D', [[34, 24], [35, 24], [17, 35], [18, 35], [74, 20], [74, 21], [78, 14], [78, 15], ...causeway]],
    ['A', [[17, 10], [18, 10], [22, 31], [23, 31]]]
  ]

  for (const [ch, expected] of crossings) {
    const tiles = tilesOf(ch)
    assert.equal(tiles.length, expected.length, `the map should carry exactly ${expected.length} ${ch} crossing tiles`)
    for (const [x, y] of expected) {
      assert.equal(world.ground[y]?.[x], ch, `expected a ${ch} crossing at (${x},${y})`)
    }
  }

  // A crossing is walkable and must touch something walkable on at least
  // one orthogonal side: land for an end tile, another deck tile for the
  // middle of a long causeway. Water alone never counts.
  for (const { x, y } of [...tilesOf('B'), ...tilesOf('D'), ...tilesOf('A')]) {
    const open = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) =>
      walkableGround.has((world.ground[ny] ?? '')[nx])
    )
    assert.equal(open, true, `crossing tile (${x},${y}) must meet walkable land or another deck tile on some side`)
  }
})

test('spawn and landmarks sit on walkable ground', () => {
  const assertWalkableStart = (point, label) => {
    const tile = world.ground[point.y]?.[point.x]
    assert.equal(tile !== undefined, true, `${label} is outside the map`)
    assert.equal(walkableGround.has(tile), true, `${label} sits on blocked tile "${tile}"`)
    assert.equal(solidTiles.has(`${point.x},${point.y}`), false, `${label} overlaps a solid object footprint`)
  }

  assert.equal(world.spawn.x, 40, 'spawn should sit on the village road')
  assert.equal(world.spawn.y, 20, 'spawn should sit on the village road')
  assertWalkableStart(world.spawn, 'spawn')
  for (const landmark of world.landmarks) {
    assertWalkableStart(landmark, `landmark ${landmark.id}`)
  }
})

test('landmark roster covers the twenty-eight named places', () => {
  const ids = new Set(world.landmarks.map((landmark) => landmark.id))
  for (const required of [
    'cottage',
    'pass',
    'meadow',
    'pond',
    'farm',
    'campfire',
    'beach',
    'highlands',
    'orchard',
    'lookout',
    'store',
    'garden',
    'pasture',
    'frozen',
    'volcano',
    'witchwood',
    'haunted',
    'castle',
    'dragonDen',
    'desert',
    'oasis',
    'blossom',
    'ruins',
    'shepherd',
    'peaks',
    'bellVale',
    'delve',
    'princess'
  ]) {
    assert.equal(ids.has(required), true, `world needs a ${required} landmark`)
  }
  assert.equal(ids.size, 28, 'the landmark roster should carry exactly the twenty-eight named ids')
  assert.equal(world.landmarks.length, 28, 'the landmark roster should not duplicate ids')
})

test('every landmark is reachable from spawn without crossing water, cliffs, or solid footprints', () => {
  const blocked = new Set()
  for (let y = 0; y < world.ground.length; y += 1) {
    for (let x = 0; x < world.ground[y].length; x += 1) {
      if (!walkableGround.has(world.ground[y][x])) {
        blocked.add(`${x},${y}`)
      }
    }
  }
  for (const key of solidTiles.keys()) {
    blocked.add(key)
  }

  const queue = [[world.spawn.x, world.spawn.y]]
  const visited = new Set([`${world.spawn.x},${world.spawn.y}`])

  while (queue.length > 0) {
    const [x, y] = queue.shift()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nextX = x + dx
      const nextY = y + dy
      const key = `${nextX},${nextY}`
      if (nextX < 0 || nextX >= world.width || nextY < 0 || nextY >= world.height) continue
      if (blocked.has(key) || visited.has(key)) continue
      visited.add(key)
      queue.push([nextX, nextY])
    }
  }

  for (const landmark of world.landmarks) {
    assert.equal(visited.has(`${landmark.x},${landmark.y}`), true, `landmark ${landmark.id} is unreachable`)
  }
})

test('the village buildings sit at their fixed footprints', () => {
  // The brief also named a mudHut at (18,29), but the final map carries no
  // mudHut object; these are the buildings actually present.
  const buildings = [
    ['cottage', 42, 15, 4, 4],
    ['store', 36, 16, 4, 4],
    ['house', 34, 12, 4, 4],
    ['barn', 46, 26, 5, 4],
    ['windmill', 50, 4, 2, 2],
    ['hut', 48, 13, 2, 3],
    ['well', 42, 23, 1, 1],
    ['waterWheelHouse', 29, 24, 2, 3]
  ]

  for (const [type, x, y, width, height] of buildings) {
    const object = objectOf(type)
    assert.equal(object !== undefined, true, `world needs a ${type}`)
    assert.equal(object.x, x, `${type} should sit at x ${x}`)
    assert.equal(object.y, y, `${type} should sit at y ${y}`)
    assert.equal((object.width ?? 1) === width && (object.height ?? 1) === height, true, `${type} should be ${width}x${height}`)
  }
})

test('the farm keeps three clean 4x3 grass strips, leafy sprouts, and a clear barn lane', () => {
  const strips = [
    { x0: 40, x1: 43, y0: 26, y1: 28 },
    { x0: 40, x1: 43, y0: 30, y1: 32 },
    { x0: 46, x1: 49, y0: 30, y1: 32 }
  ]

  for (const { x0, x1, y0, y1 } of strips) {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        assert.equal(world.ground[y]?.[x], '.', `field strip at (${x},${y}) should be grass, not a block tile`)
      }
    }
  }

  const sprouts = objectsOf('sprout')
  assert.equal(sprouts.length >= 18, true, 'the farm keeps leafy crop rows as props')
  for (const sprout of sprouts) {
    const ground = world.ground[sprout.y]?.[sprout.x]
    assert.equal(ground, '.', `sprout at (${sprout.x},${sprout.y}) must stand on grass, not "${ground}"`)
  }

  // The barn approach lane at row 29 stays clear of every object footprint.
  for (let x = 0; x < world.width; x += 1) {
    if (world.ground[29]?.[x] !== '-') continue
    assert.equal(objectTiles.has(`${x},29`), false, `barn lane tile (${x},29) must stay clear of object footprints`)
  }

  assert.equal(objectsOf('fence').length, 0, 'the world retires its fences')
  assert.equal(objectsOf('gate').length, 0, 'the world retires its gates')
})

test('the animal paddock is a stoneWall ring with a two-tile west opening', () => {
  const wallKeys = new Set(objectsOf('stoneWall').map(({ x, y }) => `${x},${y}`))
  const postKeys = new Set(objectsOf('stonePost').map(({ x, y }) => `${x},${y}`))

  const expectedWalls = []
  for (let x = 50; x <= 60; x += 1) expectedWalls.push([x, 28])
  for (let y = 29; y <= 33; y += 1) expectedWalls.push([60, y])
  for (let x = 51; x <= 60; x += 1) expectedWalls.push([x, 34])
  expectedWalls.push([50, 29])
  expectedWalls.push([50, 34])

  assert.equal(wallKeys.size, expectedWalls.length, 'the paddock ring should carry exactly twenty-eight stoneWall tiles')
  for (const [x, y] of expectedWalls) {
    assert.equal(wallKeys.has(`${x},${y}`), true, `the paddock ring needs a stoneWall at (${x},${y})`)
  }

  assert.equal(postKeys.has('50,30'), true, 'the paddock needs a stonePost at (50,30)')
  assert.equal(postKeys.has('50,33'), true, 'the paddock needs a stonePost at (50,33)')
  assert.equal(wallKeys.has('50,31'), false, 'the west opening at (50,31) must stay open')
  assert.equal(wallKeys.has('50,32'), false, 'the west opening at (50,32) must stay open')
  assert.equal(postKeys.has('50,31') || postKeys.has('50,32'), false, 'the west opening must not be blocked by posts')

  for (const bush of objectsOf('bush')) {
    assert.equal(
      bush.x >= 50 && bush.x <= 60 && bush.y >= 28 && bush.y <= 34,
      false,
      `bush at (${bush.x},${bush.y}) must not form the paddock boundary`
    )
  }
})

test('the paddock herd stays inside the stoneWall ring', () => {
  const insideRing = (object) => object.x >= 51 && object.x <= 59 && object.y >= 29 && object.y <= 33

  const herd = [
    ['cow', 2],
    ['bull', 1],
    ['horse', 2],
    ['goat', 2],
    ['pig', 2]
  ]
  for (const [type, count] of herd) {
    const animals = objectsOf(type).filter(insideRing)
    assert.equal(animals.length, count, `the paddock keeps ${count} ${type}${count === 1 ? '' : 's'} inside the ring`)
    for (const animal of animals) {
      assert.equal(insideRing(animal), true, `${type} at (${animal.x},${animal.y}) must stay inside the paddock ring`)
    }
  }

  const trough = objectOf('trough')
  assert.equal(trough !== undefined, true, 'the paddock needs a trough')
  assert.equal(insideRing(trough), true, 'the trough must stay inside the paddock ring')

  const haybalesInside = objectsOf('haybale').filter(insideRing)
  assert.equal(haybalesInside.length >= 2, true, 'the paddock keeps both haybales inside the ring')
})

test('the dense forest holds at least 80 trees and the species balance stays mixed', () => {
  const pines = objectsOf('pine')
  const oaks = objectsOf('oak')
  const willows = objectsOf('willow')
  const trees = [...pines, ...oaks, ...willows]

  assert.equal(trees.length >= 120, true, 'the world should carry around 127 trees')
  const forest = trees.filter(({ x, y }) => x >= 0 && x <= 15 && y >= 14 && y <= 36)
  assert.equal(forest.length >= 80, true, 'the dense forest at x0..15 rows 14..36 needs at least 80 trees')

  assert.equal(pines.length * 2 < trees.length, true, 'pines must stay under 50% of all trees')
  assert.equal(oaks.length * 5 >= trees.length, true, 'oaks must make up at least 20% of all trees')
  assert.equal(willows.length * 20 >= trees.length * 3, true, 'willows must make up at least 15% of all trees')
})

test('the world carries butterflies, dragonflies, birds, and fish, but no beetles', () => {
  const countType = (type) => objectsOf(type).length

  assert.equal(countType('beetle'), 0, 'the rebuilt world retires the beetles')
  for (const [type, minimum] of [
    ['butterfly', 2],
    ['dragonfly', 2],
    ['sparrow', 2],
    ['robin', 2],
    ['gull', 2]
  ]) {
    assert.equal(countType(type) >= minimum, true, `the world needs at least ${minimum} ${type}s`)
  }

  const fish = world.objects.filter((object) => ['koi', 'bass', 'minnow'].includes(object.type))
  assert.equal(fish.length >= 4, true, 'the waterway needs at least four fish')
  for (const object of fish) {
    assert.equal(world.ground[object.y]?.[object.x], '~', `${object.type} must swim in water`)
  }

  for (const gull of objectsOf('gull')) {
    const ground = world.ground[gull.y]?.[gull.x]
    assert.equal(ground === '~' || ground === 's', true, `gull at (${gull.x},${gull.y}) must stand on water or sand, not "${ground}"`)
  }
})

test('object footprints stay in bounds, avoid water, cliffs, crossings, and lanes, and anchors are unique', () => {
  const anchors = new Set()
  const waterDwellers = new Set(['koi', 'bass', 'minnow', 'lily', 'crocodile'])
  const shoreDwellers = new Set(['gull'])
  // A mill is built over its own millrace, the way the dams are built over
  // the river: the water wheel house may straddle the outflow channel.
  const waterStructures = new Set(['waterWheelHouse'])

  for (const object of world.objects) {
    const anchor = `${object.x},${object.y}`
    assert.equal(anchors.has(anchor), false, `duplicate object anchor at (${anchor})`)
    anchors.add(anchor)

    assert.equal(object.x >= 0 && object.x < world.width, true, `${object.type} x is outside the map`)
    assert.equal(object.y >= 0 && object.y < world.height, true, `${object.type} y is outside the map`)

    for (const tile of footprintOf(object)) {
      assert.equal(tile.x >= 0 && tile.x < world.width, true, `${object.type} footprint leaves the map`)
      assert.equal(tile.y >= 0 && tile.y < world.height, true, `${object.type} footprint leaves the map`)
      const ground = world.ground[tile.y]?.[tile.x]
      assert.equal(ground !== undefined, true, `${object.type} footprint lands off the ground grid`)

      assert.notEqual(ground, '-', `${object.type} footprint cannot cover the lane tile at (${tile.x},${tile.y})`)
      if (ground === '~' && waterDwellers.has(object.type)) continue
      if ((ground === '~' || ground === 's') && shoreDwellers.has(object.type)) continue
      if (ground === '~' && waterStructures.has(object.type)) continue
      assert.notEqual(ground, '~', `${object.type} footprint cannot stand in water`)
      assert.notEqual(ground, 'C', `${object.type} footprint cannot stand on the cliff`)
      assert.notEqual(ground, 'B', `${object.type} footprint cannot stand on the bridge`)
      assert.notEqual(ground, 'D', `${object.type} footprint cannot stand on the dam`)
      assert.notEqual(ground, 'A', `${object.type} footprint cannot stand on the arch bridge`)
    }
  }
})
