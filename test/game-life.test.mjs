import assert from 'node:assert/strict'
import test from 'node:test'

import { FOOD, RECIPES, REGIONAL_CHANCE, SELL_PRICES, regionalFish, rollRegionalCatch } from '../app/utils/game-life.ts'
import { GUIDE, guideFound } from '../app/utils/field-guide.ts'

test('each regional fish bites only in its own waters', () => {
  assert.equal(regionalFish('frostfjord'), 'icefish')
  assert.equal(regionalFish('coral-atolls'), 'parrotfish')
  assert.equal(regionalFish('mangrove-bayou'), 'mudEel')
  assert.equal(regionalFish('hearthwick'), null)
  assert.equal(regionalFish(null), null)
  // A plain fish roll becomes the local kind under the regional chance, and only then.
  assert.equal(rollRegionalCatch(0.1, REGIONAL_CHANCE - 0.01, 'frostfjord'), 'icefish')
  assert.equal(rollRegionalCatch(0.1, REGIONAL_CHANCE + 0.01, 'frostfjord'), 'fish')
  assert.equal(rollRegionalCatch(0.1, 0, 'hearthwick'), 'fish')
  // Rarer catches are never swapped out.
  assert.equal(rollRegionalCatch(0.75, 0, 'frostfjord'), 'bigFish')
})

test('every regional fish can be cooked, eaten and sold', () => {
  for (const fish of ['icefish', 'parrotfish', 'mudEel']) {
    const recipe = RECIPES.find((r) => r.needs[fish])
    assert.ok(recipe, `${fish} goes into a recipe`)
    assert.ok(FOOD.some((f) => f.item === recipe.makes), `${recipe.makes} is edible`)
    assert.ok((SELL_PRICES[fish] ?? 0) > 0, `${fish} sells`)
  }
})

test('the field guide lists each thing once and finds it by meeting it', () => {
  const ids = GUIDE.map((e) => `${e.category}:${e.id}`)
  assert.equal(new Set(ids).size, ids.length, 'no duplicate guide entries')
  assert.ok(GUIDE.length >= 50, 'a guide worth filling')
  const sheep = GUIDE.find((e) => e.id === 'sheep')
  const icefish = GUIDE.find((e) => e.id === 'icefish')
  assert.equal(guideFound(sheep, {}, {}), false)
  assert.equal(guideFound(sheep, { sheep: 1 }, {}), true)
  assert.equal(guideFound(icefish, { icefish: 3 }, {}), false, 'fish are found by catching, not watching')
  assert.equal(guideFound(icefish, {}, { icefish: 1 }), true)
})
