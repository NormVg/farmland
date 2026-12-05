import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const interactionsPath = new URL('../app/utils/world-interactions.json', import.meta.url)
const mapPath = new URL('../app/utils/world-map.json', import.meta.url)
const registry = JSON.parse(readFileSync(interactionsPath, 'utf8'))
const world = JSON.parse(readFileSync(mapPath, 'utf8'))

// Mirrors the InteractionEffect union in app/utils/world-interactions.ts.
const validEffects = new Set([
  'sit',
  'pet',
  'harvest',
  'read',
  'open',
  'warm',
  'drink',
  'watch',
  'feed',
  'forage',
  'shake',
  'lean'
])

// Mirrors the InteractionParticle union in app/utils/world-interactions.ts.
const validParticles = new Set(['heart', 'sparkle', 'leaf', 'berry'])

// Mirrors the InteractionSound union in app/utils/world-interactions.ts.
const validSounds = new Set(['interact', 'rustle', 'cat'])

const coreTypes = [
  'cat',
  'bench',
  'picnicBlanket',
  'campfire',
  'well',
  'mailbox',
  'sign',
  'store',
  'cottage',
  'house',
  'hut',
  'mudHut',
  'barn',
  'windmill',
  'waterWheelHouse',
  'beeSkep',
  'scarecrow',
  'haybale',
  'trough',
  'cow',
  'bull',
  'horse',
  'goat',
  'pig',
  'chicken',
  'sprout',
  'pine',
  'oak',
  'willow',
  'bush',
  'rock',
  'stoneWall',
  'stonePost',
  'driftwood',
  'rowboat',
  'crate',
  'lily',
  'koi',
  'bass',
  'minnow',
  'butterfly',
  'dragonfly',
  'sparrow',
  'robin',
  'gull',
  'grandWitchHouse',
  'cauldronWell',
  'potionPot',
  'grandManor',
  'castle',
  'castleWall',
  'tower',
  'gatehouse',
  'keep',
  'dragonDen',
  'dragonDenBig',
  'deadTree',
  'gravestone',
  'crystalCluster',
  'magicMushroom',
  'witch',
  'dragon',
  'bat',
  'crocodile',
  'iceCave',
  'glacier',
  'snowman',
  'snowPine',
  'penguin',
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
  'scarab',
  'cherryTree',
  'teaHouse',
  'stoneLantern',
  'blossomArch',
  'bunny',
  'brokenTemple',
  'pillar',
  'mossyStatue',
  'vineArch',
  'owl',
  'mineEntrance',
  'gemVein',
  'mountainShrine',
  'cairn',
  // Southern expansion: every new interactable carries a spec.
  'golem',
  'phoenix',
  'seaSerpent',
  'treant',
  'willOWisp',
  'unicorn',
  'griffin',
  'bridgeTroll',
  'wizardTower',
  'crystalSpire',
  'crystalSpireMinor',
  'floatingIsland',
  'faeRing',
  'obelisk',
  'lighthouse',
  'dragonRoost',
  'mythrilVein',
  'spellBook',
  'starShard',
  'runeStone',
  'emberGlass',
  'moonPetal',
  'glowCoral',
  'buoy',
  'seaStack',
  'wreckBow'
]

// The mountain band is not stamped into the map yet. These four types carry
// specs now and join the map-presence check once the band lands.
const mountainTypes = ['mineEntrance', 'gemVein', 'mountainShrine', 'cairn']

const retiredTypes = ['fence', 'gate', 'waterWheel', 'crop']

// These specs remain valid for stories and saves, but the 256x200 world
// replaces their placements with region-scale art: the castle wall ring, the
// dragonDenBig den, the volcano massif, lava painted as ground, and rope
// bridges painted as decks.
const mapPresenceExemptTypes = new Set([
  'cat',
  ...mountainTypes,
  'castle',
  'dragonDen',
  'volcanoCone',
  'volcanoBig',
  'lavaFlow',
  'lavaPool',
  'ropeBridge',
  'mudHut',
  'waterWheelHouse'
])

// Mirrors the InteractionConsequence union in app/utils/world-interactions.ts.
const validConsequences = new Set([
  'window-appear', 'throw-player', 'cannon-fire', 'scatter-grain', 'milk-pail', 'ghost-appear', 'witch-smoke',
  'potion-bubble', 'eruption', 'lava-bubble', 'ice-crack', 'bell-ring', 'portcullis', 'banner-snap',
  'bucket-raise', 'letter-fly', 'shutter-open', 'sprout-pop', 'scarecrow-straighten', 'bee-swarm',
  'sail-turn', 'wheel-splash', 'mine-cart', 'ore-strike', 'stamp-thud', 'hoist-ride', 'crystal-chime', 'lamp-lit', 'wish-coin', 'falls-rainbow', 'keep-fanfare', 'aurora-burst', 'fish-catch', 'mammoth-trumpet', 'yeti-snowball', 'harvest-pop', 'water-sprinkle', 'hen-egg', 'ship-coins', 'portal-warp', 'portal-arrive', 'coffin-open', 'bat-burst', 'clock-chime', 'cauldron-bubble', 'ghost-wail', 'sun-flare', 'crowd-roar', 'chariot-dash', 'aqueduct-flow', 'gem-glint', 'cairn-wobble', 'snow-puff', 'penguin-slide',
  'cactus-spine', 'coconut-fall', 'tent-flap', 'ghost-explorer', 'scarab-roll', 'petal-fall',
  'tea-steam', 'lantern-glow', 'bunny-hop', 'temple-light', 'statue-eyes', 'vine-bird', 'owl-hoot',
  'den-smoke', 'croc-snap', 'bat-flutter', 'fire-vent', 'obsidian-reflect', 'ash-drift', 'snow-glint',
  'grave-read', 'mushroom-spore', 'crystal-glow', 'dead-tree-rattle', 'tree-sway', 'animal-squash',
  'water-ripple', 'flare', 'lantern-flip', 'building-nudge', 'stone-dust', 'sit', 'read', 'flutter',
  'crate-shift',
  // Southern expansion consequences.
  'golem-shove', 'phoenix-scorch', 'unicorn-bolt', 'troll-toll', 'serpent-surge', 'wisp-lure',
  'griffin-gust', 'treant-sweep', 'tower-spark', 'isle-drift', 'rune-flare', 'pixie-swirl', 'beam-sweep',
  'siege-fire',
  'salute',
  'villager-chat',
  'market-coins',
  'target-hit',
  'dummy-whack',
  'forge-sparks',
  'bell-ring',
  'chimney-puff'
])

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0

const specs = Object.entries(registry)
const objectsOf = (type) => world.objects.filter((object) => object.type === type)

test('the interaction registry carries at least 100 specs', () => {
  assert.equal(specs.length >= 100, true, `the registry needs at least 100 specs, found ${specs.length}`)
})

test('every interaction spec is well formed', () => {
  for (const [type, spec] of specs) {
    assert.equal(nonEmpty(spec.verb), true, `${type} needs a non-empty verb`)
    assert.equal(nonEmpty(spec.label), true, `${type} needs a non-empty label`)
    assert.equal(validEffects.has(spec.effect), true, `${type} has an invalid effect: ${spec.effect}`)
    assert.equal(
      typeof spec.cooldownMs === 'number' && spec.cooldownMs > 0,
      true,
      `${type} needs a positive cooldownMs`
    )
    assert.equal(validSounds.has(spec.sound), true, `${type} has an invalid sound: ${spec.sound}`)
    if (spec.particle !== undefined) {
      assert.equal(validParticles.has(spec.particle), true, `${type} has an invalid particle: ${spec.particle}`)
    }
  }
})

test('every core object type has an interaction spec', () => {
  for (const type of coreTypes) {
    assert.equal(registry[type] !== undefined, true, `the registry is missing a spec for ${type}`)
  }
})

test('every core object type without a map-presence exemption appears in the map objects', () => {
  for (const type of coreTypes) {
    if (mapPresenceExemptTypes.has(type)) continue
    assert.equal(objectsOf(type).length > 0, true, `the map needs at least one ${type}`)
  }
})

test('every interactable map object always yields response text', () => {
  for (const object of world.objects) {
    const spec = registry[object.type]
    if (spec === undefined) continue
    const hasText = nonEmpty(object.message) || nonEmpty(spec.response)
    assert.equal(
      hasText,
      true,
      `${object.type} at (${object.x},${object.y}) has neither a map message nor a spec response`
    )
  }
})

test('the map carries at least 18 sprouts', () => {
  assert.equal(objectsOf('sprout').length >= 18, true, 'the farm needs at least 18 sprouts')
})

test('retired object types stay out of the interaction registry', () => {
  for (const type of retiredTypes) {
    assert.equal(registry[type], undefined, `the registry retires the ${type} type`)
  }
})

test('every interaction spec names a valid consequence', () => {
  for (const [type, spec] of specs) {
    assert.equal(
      validConsequences.has(spec.consequence),
      true,
      `${type} has an invalid consequence: ${spec.consequence}`
    )
  }
})

test('the headline consequences are wired to their targets', () => {
  assert.equal(registry.princessTower.consequence, 'window-appear', 'calling the princess must bring her to the window')
  assert.equal(registry.dragon.consequence, 'throw-player', 'provoking the dragon must throw the player')
  assert.equal((registry.dragon.knockback?.tiles ?? 0) >= 2, true, 'the dragon throws at least two tiles')
  assert.equal(registry.chicken.consequence, 'scatter-grain', 'feeding the hens must scatter grain')
  assert.equal(registry.cow.consequence, 'milk-pail', 'milking the cow brings a pail')
  assert.equal(registry.grandManor.consequence, 'ghost-wail', 'the haunted manor must answer with its ghosts')
  assert.equal(registry.volcanoMassif.consequence, 'eruption', 'the volcano must flare')
  assert.equal(registry.golem.consequence, 'golem-shove', 'waking the golem must shove the player')
  assert.equal((registry.golem.knockback?.tiles ?? 0) >= 4, true, 'the golem shoves at least four tiles')
  assert.equal(registry.willOWisp.consequence, 'wisp-lure', 'following the wisp must pull the player')
  assert.equal(registry.willOWisp.knockback?.toward, 'target', 'the wisp pulls toward its target')
  assert.equal(registry.bridgeTroll.consequence, 'troll-toll', 'paying the troll must pay off')
  assert.equal(registry.bridgeTroll.knockback, undefined, 'the troll never shoves; it only takes its toll')
})
