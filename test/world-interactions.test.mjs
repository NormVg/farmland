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
  'witchHouse',
  'witchWell',
  'potionPot',
  'hauntedHouse',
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
  'cairn'
]

// The mountain band is not stamped into the map yet. These four types carry
// specs now and join the map-presence check once the band lands.
const mountainTypes = ['mineEntrance', 'gemVein', 'mountainShrine', 'cairn']

const retiredTypes = ['fence', 'gate', 'waterWheel', 'crop']

// These specs remain valid for stories and saves, but their old map placements
// have been replaced by the castle grounds and region-scale monuments.
const mapPresenceExemptTypes = new Set([
  'cat',
  ...mountainTypes,
  'castle',
  'dragonDen',
  'iceCave',
  'volcanoCone'
])

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0

const specs = Object.entries(registry)
const objectsOf = (type) => world.objects.filter((object) => object.type === type)

test('the interaction registry carries at least 40 specs', () => {
  assert.equal(specs.length >= 40, true, `the registry needs at least 40 specs, found ${specs.length}`)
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
