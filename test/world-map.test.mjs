import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const mapPath = new URL('../app/utils/world-map.json', import.meta.url)
const regionsPath = new URL('../app/utils/world-regions.json', import.meta.url)
const world = JSON.parse(readFileSync(mapPath, 'utf8'))
// Shared with app/utils/world-map.ts and the assembler.
const rules = JSON.parse(readFileSync(new URL('../app/utils/world-rules.json', import.meta.url), 'utf8'))
const regionData = JSON.parse(readFileSync(regionsPath, 'utf8'))

// From world-rules.json: ground the player can walk on.
const walkableGround = new Set(rules.walkableGround)
// Blocked ground: water, lava, and the true cliff.
const blockedGround = new Set(rules.blockedGround)
const allowedGround = new Set([...walkableGround, ...blockedGround])
const fluidChars = new Set(['~', 'B', 'D', 'A'])

// The world grew on every side: the original 320x356 map sits at this offset.
const OX = 48
const OY = 40

// From world-rules.json: object types the player cannot walk through.
const solidTypes = new Set(rules.solidObjectTypes)

const objectsOf = (type) => world.objects.filter((object) => object.type === type)
const objectOf = (type) => objectsOf(type)[0]
const countChar = (ch) => {
  let count = 0
  for (const row of world.ground) {
    for (const candidate of row) if (candidate === ch) count += 1
  }
  return count
}

function footprintOf(object) {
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
for (const object of world.objects) {
  if (!solidTypes.has(object.type)) continue
  for (const tile of footprintOf(object)) {
    solidTiles.set(`${tile.x},${tile.y}`, object.type)
  }
}

test('world dimensions and ground rows are valid', () => {
  assert.equal(world.width, 1024, 'the world is 1024 tiles wide')
  assert.equal(world.height, 1024, 'the world is 1024 tiles tall')
  assert.equal(world.tileSize, 32)
  assert.equal(world.ground.length, world.height)
  for (const row of world.ground) {
    assert.equal(row.length, world.width)
    for (const ch of row) {
      assert.equal(allowedGround.has(ch), true, `unknown ground character "${ch}"`)
    }
  }
  assert.equal(world.spawn.x, 144 + OX, 'spawn sits on the village square')
  assert.equal(world.spawn.y, 72 + OY)
})

test('the twenty-four regions tile the map exactly', () => {
  const regions = regionData.regions
  assert.equal(regions.length, 54, 'the world declares fifty-four regions')
  const covered = new Uint8Array(world.width * world.height)
  for (const region of regions) {
    assert.ok(region.x0 >= 0 && region.y0 >= 0 && region.x1 < world.width && region.y1 < world.height)
    for (let y = region.y0; y <= region.y1; y += 1) {
      for (let x = region.x0; x <= region.x1; x += 1) {
        const index = y * world.width + x
        assert.equal(covered[index], 0, `regions overlap at (${x},${y})`)
        covered[index] = 1
      }
    }
  }
  for (let index = 0; index < covered.length; index += 1) {
    assert.equal(covered[index], 1, `uncovered tile at (${index % world.width},${Math.floor(index / world.width)})`)
  }
})

test('ground roster covers every biome floor the world uses', () => {
  for (const required of ['.', '-', 's', '~', 'f', 't', 'n', 'C', 'a', 'j', 'm', 'g', 'i', 'p', 'r', 'X']) {
    assert.equal(countChar(required) > 0, true, `world needs ground "${required}"`)
  }
  // Retired farm block tiles never come back; tilled soil 'd' returns only
  // as the player's homestead fields in Hearth Fields.
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      if (world.ground[y][x] === 'd') assert.equal(x >= 192 + OX && y >= 300 + OY && y <= 347 + OY, true, `tilled soil only on the homestead, found at (${x},${y})`)
    }
  }
  for (const retired of ['c', 'w']) {
    assert.equal(countChar(retired), 0, `the world retires "${retired}"`)
  }
})

test('lake, rivers, delta, and sea form one connected waterway', () => {
  const fluidTiles = []
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      if (fluidChars.has(world.ground[y][x])) fluidTiles.push({ x, y })
    }
  }
  assert.equal(fluidTiles.length, 519752, 'the waterway should carry 519752 fluid tiles')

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
  assert.equal(seen.size, fluidKeys.size, 'every lake, river, and sea tile is one connected body')
})

test('the strait bounds the south and the arches cross it whole', () => {
  // The South Strait: rows 193-199 stay open water except the three arch runs.
  const archCols = new Set([40, 41, 128, 129, 204, 205].map((x) => x + OX))
  for (let y = 193 + OY; y <= 199 + OY; y += 1) {
    const row = world.ground[y]
    for (let x = OX; x < OX + 320; x += 1) {
      const expected = archCols.has(x) ? 'A' : '~'
      assert.equal(row[x], expected, `strait row ${y} col ${x} should be "${expected}"`)
    }
  }
  // The two river mouths still cross the shore row.
  assert.equal(world.ground[192 + OY][80 + OX], '~', 'the jungle river reaches the strait at x80')
  assert.equal(world.ground[192 + OY][144 + OX], '~', 'the vale river reaches the strait at x144')
  // The far south is real land, not open water.
  assert.equal(
    world.ground[250 + OY].split('').every((ch) => ch === '~'),
    false,
    'row 250 should carry southern land, not open water'
  )
})

test('the crossings roster: three strait arches, the wreck pier, and the northern bridges unchanged', () => {
  // Three two-tile-wide arch runs cross the strait's seven water rows.
  for (const [start, end] of [[40 + OX, 41 + OX], [128 + OX, 129 + OX], [204 + OX, 205 + OX]]) {
    for (let y = 193 + OY; y <= 199 + OY; y += 1) {
      let runStart = -1
      let found = false
      for (let x = 0; x <= world.width; x += 1) {
        const on = x < world.width && world.ground[y][x] === 'A'
        if (on && runStart < 0) runStart = x
        if (!on && runStart >= 0) {
          if (runStart === start && x - 1 === end) found = true
          runStart = -1
        }
      }
      assert.equal(found, true, `strait row ${y} needs the arch run x${start}-${end}`)
    }
  }
  // The wreck islet's plank pier reaches the Ember coast.
  assert.equal(world.ground[244 + OY][244 + OX], 'B', 'the pier starts at (244,244)')
  assert.equal(world.ground[244 + OY][245 + OX], 'B', 'the pier ends at (245,244)')
  // Every northern crossing tile is unchanged by the expansion.
  let northA = 0
  let northB = 0
  for (let y = OY; y < 192 + OY; y += 1) {
    for (const ch of world.ground[y].slice(OX, OX + 320)) {
      if (ch === 'A') northA += 1
      if (ch === 'B') northB += 1
    }
  }
  assert.equal(northA, 62, 'the northern arch tiles are unchanged')
  assert.equal(northB, 16, 'the northern timber tiles are unchanged')
})

test('spawn and landmarks sit on walkable ground off solid footprints', () => {
  const assertWalkableStart = (point, label) => {
    const tile = world.ground[point.y]?.[point.x]
    assert.equal(tile !== undefined, true, `${label} is outside the map`)
    assert.equal(walkableGround.has(tile), true, `${label} sits on blocked tile "${tile}"`)
    assert.equal(solidTiles.has(`${point.x},${point.y}`), false, `${label} overlaps a solid footprint`)
  }
  assertWalkableStart(world.spawn, 'spawn')
  for (const landmark of world.landmarks) {
    assertWalkableStart(landmark, `landmark ${landmark.id}`)
  }
})

test('every landmark is reachable from spawn', () => {
  const blocked = new Set()
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      if (!walkableGround.has(world.ground[y][x])) blocked.add(`${x},${y}`)
    }
  }
  for (const key of solidTiles.keys()) blocked.add(key)

  // A ferry is an edge: ring the bell at one pier and you step off at the other.
  const ferryHops = new Map()
  for (const ferry of world.ferries ?? []) {
    const a = `${ferry.a.x},${ferry.a.y}`
    const b = `${ferry.b.x},${ferry.b.y}`
    ferryHops.set(a, [...(ferryHops.get(a) ?? []), [ferry.b.x, ferry.b.y]])
    ferryHops.set(b, [...(ferryHops.get(b) ?? []), [ferry.a.x, ferry.a.y]])
  }
  const queue = [[world.spawn.x, world.spawn.y]]
  const visited = new Set([`${world.spawn.x},${world.spawn.y}`])
  while (queue.length > 0) {
    const [x, y] = queue.shift()
    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
    for (const [nextX, nextY] of [...steps, ...(ferryHops.get(`${x},${y}`) ?? [])]) {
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

test('the landmark roster carries exactly the sixty-four named places', () => {
  const ids = new Set(world.landmarks.map((landmark) => landmark.id))
  const required = [
    'shepherd', 'peaks', 'bellVale', 'delve',
    'frozen',
    'dragonDen', 'princess', 'dragonReach',
    'mirrorLake', 'highlands', 'lookout',
    'cottage', 'pass', 'meadow', 'pond', 'farm', 'campfire', 'orchard', 'store', 'garden', 'pasture',
    'castle', 'fortress',
    'witchwood', 'haunted', 'hauntedDeep', 'beach',
    'blossom', 'teaHouse',
    'desert', 'oasis',
    'ruins', 'delta',
    'volcano', 'basaltField',
    // The southern wave: twenty new places plus the two northern additions.
    'dragonRoost', 'faeRing',
    'lighthouse', 'griffinAerie', 'seaCaves',
    'wizardTower', 'crystalSpire', 'moonwell',
    'phoenixRoost', 'emberShrine', 'glassFlats',
    'heartwood', 'unicornGlade', 'wispMire',
    'obelisk', 'golemCircle', 'giantStair',
    'coralLagoon', 'serpentLair', 'smugglersCove',
    'wreckBell', 'capeLight',
    // Hearthwick and the garrison.
    'hearthwick', 'hearthMill', 'hearthTavern', 'hearthFields', 'hearthWoods', 'hearthCauseway', 'garrisonCamp',
    // The wildlands, east and south.
    'emberleaf', 'mapleMill', 'emberFalls', 'harvestBarn',
    'lavenderRows', 'perfumery', 'lavendaleMill', 'honeyHives',
    'bambooShrine', 'moonPond', 'mistFalls', 'teaPavilion',
    'toadstoolVillage', 'wispPond', 'glowcapGrove', 'faeCircle',
    'lagoonVillage', 'turtleAtoll', 'pearlReef', 'coralCauseway',
    // The vast lands: the eastern continent and the southern seas.
    'fjordhold', 'yakPastures', 'iceHoles', 'fjordSpring',
    'auroraFields', 'mammothTrail', 'iglooCamp', 'needleIce',
    'wateringHole', 'nomadCamp', 'acaciaGrove', 'longGrassRise',
    'redMesa', 'canyonOutpost', 'echoGorge', 'boneFlats',
    'saltmereQuay', 'shipyard', 'fishMarket', 'harbourBridge',
    'stiltTown', 'crocCreek', 'glowflyBend', 'mangroveMaze',
    'blackflagFort', 'treasureBeach', 'skullRock', 'rumrunnerWreck',
    'whaleRock', 'spoutingGrounds', 'whaleWalkLanding',
    'standingStones', 'heatherfellVillage', 'greyCairns', 'heatherKeep',
    'drownedTemple', 'fallenKing', 'columnIsle', 'serpentShoals',
    'ghostHarbour', 'mistGraves', 'hollowIsle', 'wispLights',
    'greatAtoll', 'turtleBeach', 'coralGardens', 'palmIslet',
    'jungleTemple', 'emeraldFalls', 'greenRiver', 'treantGrove',
    'crystalCaves', 'starshardCrater', 'prismSpires', 'crystalRuneRing',
    // The set pieces of the vast lands: the boss lairs, then the story places round each heart.
    'trollCave', 'giantsThrone', 'lionRock', 'banditHideout', 'snapjawPool', 'ravenKeep',
    'drownedThrone', 'phantomPier', 'jadePyramid', 'prismCitadel',
    'longshipHarbour', 'mammothGraveyard', 'deadwaterMine', 'saltmereFort', 'saltmereSquare', 'swampShrine',
    'piratesDock', 'driftingBazaar', 'pearlhaven', 'explorersCamp'
  ]
  for (const id of required) {
    assert.equal(ids.has(id), true, `world needs a ${id} landmark`)
  }
  assert.equal(ids.size, 202, 'the landmark roster should carry exactly the two hundred and two named ids')
  assert.equal(world.landmarks.length, 202, 'the landmark roster should not duplicate ids')
})

test('the great structures sit at their region-scale footprints', () => {
  const footprints = [
    ['keep', 224, 92, 10, 10],
    ['gatehouse', 224, 112, 4, 4],
    ['chapel', 208, 96, 4, 4],
    ['stable', 240, 96, 4, 3],
    ['grandWitchHouse', 24, 149, 7, 5],
    ['grandManor', 54, 164, 8, 6],
    ['dragonDenBig', 12, 104, 6, 4],
    ['princessTower', 32, 96, 3, 6],
    ['volcanoMassif', 208, 172, 12, 10],
    ['glacier', 216, 16, 8, 6],
    ['cottage', 144, 64, 4, 4],
    ['store', 136, 68, 4, 4],
    ['house', 132, 60, 4, 4],
    ['barn', 144, 96, 5, 4],
    ['windmill', 160, 48, 2, 2],
    ['hut', 32, 16, 2, 3],
    ['mountainShrine', 96, 16, 2, 2],
    ['mineEntrance', 168, 16, 2, 2],
    ['dragon', 20, 102, 1, 1],
    ['cauldronWell', 33, 153, 4, 3]
  ]
  for (const [type, x, y, width, height] of footprints) {
    const object = objectOf(type)
    assert.equal(object !== undefined, true, `world needs a ${type}`)
    assert.equal(object.x, x + OX, `${type} should sit at x ${x + OX}`)
    assert.equal(object.y, y + OY, `${type} should sit at y ${y + OY}`)
    assert.equal(object.width ?? 1, width, `${type} should be ${width} tiles wide`)
    assert.equal(object.height ?? 1, height, `${type} should be ${height} tiles tall`)
  }
})

test('the castle is the largest structure in the world', () => {
  // The curtain wall ring owns the whole plateau spur.
  assert.equal(objectsOf('castleWall').length >= 100, true, 'the curtain wall runs around the whole grounds')
  assert.equal(objectsOf('tower').filter((t) => t.x < 512 && t.y < 540).length, 8, 'the fortress keeps eight towers')
  // The keep is the largest single building; natural formations are excluded.
  const buildingTypes = new Set([
    'cottage', 'house', 'barn', 'store', 'keep', 'gatehouse', 'chapel', 'stable',
    'teaHouse', 'witchHouse', 'hauntedHouse', 'brokenTemple'
  ])
  const keep = objectOf('keep')
  const keepArea = (keep.width ?? 1) * (keep.height ?? 1)
  for (const object of world.objects) {
    if (!buildingTypes.has(object.type)) continue
    const area = (object.width ?? 1) * (object.height ?? 1)
    assert.equal(
      object.type === 'keep' || area <= keepArea,
      true,
      `${object.type} at (${object.x},${object.y}) outsizes the keep`
    )
  }
})

test('the wild places keep their signatures', () => {
  // The Haunted Deep is a jungle: haunted trees dominate it.
  assert.equal(objectsOf('hauntedTree').length >= 500, true, 'the haunted jungle needs 500+ haunted trees')
  // The Old Forest stays a temperate woodland.
  const forestTrees = objectsOf('pine').length + objectsOf('oak').length + objectsOf('willow').length
  assert.equal(forestTrees >= 250, true, 'the old forest needs 250+ trees')
  // The dragon's reach is far from the village and the barn.
  const den = objectOf('dragonDenBig')
  const barn = objectOf('barn')
  const denDistance = Math.abs(den.x - barn.x) + Math.abs(den.y - barn.y)
  assert.equal(denDistance >= 100, true, `the den must be far from the barn, got ${denDistance}`)
  // The princess tower stands near the den, and the mansion near the witch.
  const tower = objectOf('princessTower')
  const towerDistance = Math.abs(tower.x - den.x) + Math.abs(tower.y - den.y)
  assert.equal(towerDistance <= 32, true, `the tower guards the den, got ${towerDistance}`)
  const witch = objectOf('grandWitchHouse')
  const mansion = objectOf('grandManor')
  const mansionDistance = Math.abs(mansion.x - witch.x) + Math.abs(mansion.y - witch.y)
  assert.equal(mansionDistance <= 48, true, `the mansion sits near the witch, got ${mansionDistance}`)
  // The Cinder Crown is ash and lava, not grass.
  let ashInCrown = 0
  let lavaInCrown = 0
  for (let y = 160 + OY; y <= 191 + OY; y += 1) {
    for (let x = 160 + OX; x <= 255 + OX; x += 1) {
      const ch = world.ground[y][x]
      if (ch === 'a') ashInCrown += 1
      if (ch === 'v') lavaInCrown += 1
    }
  }
  assert.equal(ashInCrown >= 800, true, 'the Cinder Crown should be an ash plain')
  assert.equal(lavaInCrown >= 40, true, 'the Cinder Crown should carry real lava')
})

test('the world carries butterflies, dragonflies, birds, and fish, but no beetles', () => {
  assert.equal(objectsOf('beetle').length, 0, 'the world retires the beetles')
  for (const [type, minimum] of [
    ['butterfly', 2],
    ['dragonfly', 2],
    ['sparrow', 2],
    ['robin', 2],
    ['gull', 1]
  ]) {
    assert.equal(objectsOf(type).length >= minimum, true, `the world needs at least ${minimum} ${type}s`)
  }
  const fish = world.objects.filter((object) => ['koi', 'bass', 'minnow'].includes(object.type))
  assert.equal(fish.length >= 4, true, 'the waterway needs at least four fish')
  for (const object of fish) {
    assert.equal(fluidChars.has(world.ground[object.y]?.[object.x]), true, `${object.type} must swim in water`)
  }
})

test('the southern wave carries its creature and structure floors', () => {
  for (const [type, minimum] of [
    ['golem', 8],
    ['phoenix', 3],
    ['unicorn', 3],
    ['treant', 4],
    ['willOWisp', 11],
    ['griffin', 4],
    ['seaSerpent', 5],
    ['obelisk', 9],
    ['faeRing', 3]
  ]) {
    assert.equal(objectsOf(type).length >= minimum, true, `the south needs at least ${minimum} ${type}s`)
  }
  const spires = objectsOf('crystalSpire').length + objectsOf('crystalSpireMinor').length
  assert.equal(spires >= 10, true, 'the Sunspire hills need at least ten crystal spires')
  assert.equal(objectsOf('wizardTower').length, 2, 'two towers: the Sunspire wizard and the Starfall Observatory')
  assert.equal(objectsOf('lighthouse').length, 3, 'three lighthouses: the cape, the cliffs and Gullwing Light')
  assert.equal(objectsOf('bridgeTroll').length, 1, 'one toll troll under the Ash Arch')
  assert.equal(objectsOf('dragonRoost').length, 1, 'one dragon roost in the northern reach')
})

test('object footprints stay in bounds, avoid water, cliffs, lava, crossings, and lanes, and anchors are unique', () => {
  const anchors = new Set()
  const waterDwellers = new Set(['koi', 'bass', 'minnow', 'lily', 'crocodile', 'seaSerpent', 'glowCoral', 'buoy', 'galleon', 'pirateShip', 'ghostShip', 'sailboat', 'whale', 'longship', 'raftHouse', 'giantClam', 'manOWar', 'carrack', 'pierPost', 'ferryBoat'])
  const shoreDwellers = new Set(['gull'])
  const waterStructures = new Set(['waterWheelHouse'])

  for (const object of world.objects) {
    const anchor = `${object.x},${object.y}`
    assert.equal(anchors.has(anchor), false, `duplicate object anchor at (${anchor})`)
    anchors.add(anchor)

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
      assert.notEqual(ground, 'X', `${object.type} footprint cannot stand on the blocked cliff`)
      assert.notEqual(ground, 'v', `${object.type} footprint cannot stand in lava`)
      assert.notEqual(ground, 'B', `${object.type} footprint cannot stand on the bridge`)
      assert.notEqual(ground, 'D', `${object.type} footprint cannot stand on the dam`)
      assert.notEqual(ground, 'A', `${object.type} footprint cannot stand on the arch bridge`)
    }
  }
})

test('every ground character in the map is classified, and the game walkability covers them', () => {
  const seen = new Set()
  for (const row of world.ground) for (const ch of row) seen.add(ch)
  for (const ch of seen) {
    assert.equal(allowedGround.has(ch), true, `ground "${ch}" is neither walkable nor blocked`)
  }
  // The game reads the same rules file; make sure world-map.ts still does.
  const source = readFileSync(new URL('../app/utils/world-map.ts', import.meta.url), 'utf8')
  assert.match(source, /new Set\(worldRules\.walkableGround\)/, 'world-map.ts builds walkability from world-rules.json')
  assert.match(source, /new Set\(worldRules\.solidObjectTypes\)/, 'world-map.ts builds solidity from world-rules.json')
  for (const ch of seen) {
    for (const other of rules.blockedGround) assert.equal(walkableGround.has(other), false, `"${other}" is both walkable and blocked`)
    if (blockedGround.has(ch)) continue
    assert.equal(walkableGround.has(ch), true, `game walkability is missing ground "${ch}"`)
  }
})

test('every bridge connects walkable banks and keeps its approaches clear', () => {
  const bridgeChars = new Set(['A', 'B', 'D'])
  const solid = new Set()
  for (const object of world.objects) {
    if (!solidTypes.has(object.type)) continue
    for (const tile of footprintOf(object)) solid.add(`${tile.x},${tile.y}`)
  }
  const walk = (x, y) => {
    if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false
    return walkableGround.has(world.ground[y][x]) && !solid.has(`${x},${y}`)
  }
  const seen = new Set()
  const runs = []
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const ch = world.ground[y][x]
      if (!bridgeChars.has(ch) || seen.has(`${x},${y}`)) continue
      let x2 = x
      while (x2 + 1 < world.width && world.ground[y][x2 + 1] === ch) x2++
      let y2 = y
      while (y2 + 1 < world.height && world.ground[y2 + 1][x] === ch) y2++
      const w = x2 - x + 1
      const h = y2 - y + 1
      if (w >= h) {
        for (let i = x; i <= x2; i++) seen.add(`${i},${y}`)
        runs.push({ ch, x, y, w, h: 1 })
      } else {
        for (let i = y; i <= y2; i++) seen.add(`${x},${i}`)
        runs.push({ ch, x, y, w: 1, h })
      }
    }
  }
  assert.ok(runs.length >= 20, 'the world keeps its bridge network')
  for (const run of runs) {
    const { x, y, w, h } = run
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
    const open = [north, south, west, east].filter(Boolean).length
    assert.ok(open >= 2, `bridge ${run.ch} at (${x},${y}) does not connect walkable banks`)
    const approaches = []
    if (w === 1 && h === 1) approaches.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1])
    else if (w >= h) for (let i = 0; i < h; i++) approaches.push([x - 1, y + i], [x + w, y + i])
    else for (let i = 0; i < w; i++) approaches.push([x + i, y - 1], [x + i, y + h])
    for (const [ax, ay] of approaches) {
      assert.equal(solid.has(`${ax},${ay}`), false, `a solid prop blocks the bridge at (${x},${y}) from (${ax},${ay})`)
    }
  }
})

test('the ferries land on walkable piers with a bell at each end', () => {
  const ferries = world.ferries ?? []
  assert.ok(ferries.length >= 15 && ferries.length <= 30, `the seas need 15 to 30 ferry routes, found ${ferries.length}`)
  const ids = new Set()
  const bells = objectsOf('ferryBell')
  for (const ferry of ferries) {
    assert.equal(ids.has(ferry.id), false, `ferry ${ferry.id} is listed twice`)
    ids.add(ferry.id)
    assert.ok(typeof ferry.name === 'string' && ferry.name.length > 0, `ferry ${ferry.id} needs a name`)
    for (const end of [ferry.a, ferry.b]) {
      const tile = world.ground[end.y]?.[end.x]
      assert.equal(walkableGround.has(tile), true, `ferry ${ferry.id} ends on blocked ground at (${end.x},${end.y})`)
      assert.equal(solidTiles.has(`${end.x},${end.y}`), false, `ferry ${ferry.id} ends inside a solid prop at (${end.x},${end.y})`)
      const bell = bells.some((b) => Math.abs(b.x - end.x) <= 2 && Math.abs(b.y - end.y) <= 2)
      assert.equal(bell, true, `ferry ${ferry.id} needs a ferry bell within two tiles of (${end.x},${end.y})`)
    }
  }
})

test('no bridge in the new lands runs longer than ten tiles', () => {
  const isOld = (x, y) => x < 512 && y < 540
  for (let y = 0; y < world.height; y++) {
    const row = world.ground[y]
    for (let x = 0; x < world.width; x++) {
      if (row[x] !== 'B') continue
      if (x === 0 || row[x - 1] !== 'B') {
        let end = x
        while (end + 1 < world.width && row[end + 1] === 'B') end++
        if (!(isOld(x, y) && isOld(end, y))) assert.ok(end - x + 1 <= 10, `bridge at (${x},${y}) runs ${end - x + 1} tiles east`)
      }
      if (y === 0 || world.ground[y - 1][x] !== 'B') {
        let end = y
        while (end + 1 < world.height && world.ground[end + 1][x] === 'B') end++
        if (!(isOld(x, y) && isOld(x, end))) assert.ok(end - y + 1 <= 10, `bridge at (${x},${y}) runs ${end - y + 1} tiles south`)
      }
    }
  }
})

test('every region with land and places to see has its own portal gate', () => {
  const gates = objectsOf('portalGate')
  for (const region of regionData.regions) {
    if (region.landmarks.length === 0) continue
    let land = 0
    for (let y = region.y0; y <= region.y1; y++) {
      for (let x = region.x0; x <= region.x1; x++) {
        const ch = world.ground[y][x]
        if (walkableGround.has(ch) && !fluidChars.has(ch)) land++
      }
    }
    // A sea strip with a rock or two in it has nowhere to stand a gate.
    if (land < 200) continue
    const inside = gates.filter((g) => g.x >= region.x0 && g.x <= region.x1 && g.y >= region.y0 && g.y <= region.y1)
    assert.ok(inside.length >= 1, `${region.id} needs a portal gate`)
  }
})
