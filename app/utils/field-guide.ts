/**
 * The Field Guide: creatures, fish and plants of the world, each a "?" until
 * you meet it. Meeting means interacting with one (the game counts every
 * interaction by type) or, for fish, landing one on your line.
 */

export type GuideCategory = 'creatures' | 'fish' | 'plants'

export interface GuideEntry {
  /** Object type (or caught item id for fish) that marks it found. */
  id: string
  name: string
  /** Sprite key for the picture. */
  sprite: string
  text: string
  category: GuideCategory
  /** Fish found by catching rather than by watching. */
  caught?: boolean
}

const c = (id: string, name: string, text: string, sprite = id): GuideEntry => ({ id, name, sprite, text, category: 'creatures' })
const f = (id: string, name: string, text: string, sprite: string, caught = true): GuideEntry => ({ id, name, sprite, text, category: 'fish', caught })
const p = (id: string, name: string, text: string, sprite = id): GuideEntry => ({ id, name, sprite, text, category: 'plants' })

export const GUIDE: readonly GuideEntry[] = [
  c('horse', 'Horse', 'Win one with a carrot, then whistle with R.'),
  c('cow', 'Cow', 'Chews slowly and judges you, kindly.'),
  c('sheep', 'Sheep', 'Clouds that graze the Cloudwool Downs.'),
  c('goat', 'Goat', 'Climbs anything, eats everything.'),
  c('pig', 'Pig', 'Happiest in the mud by the farm.'),
  c('chicken', 'Hen', 'Scratches for seeds and gossip.'),
  c('bunny', 'Bunny', 'Gone in a blink of white tail.'),
  c('owl', 'Owl', 'Watches the woods all night.'),
  c('penguin', 'Penguin', 'Waddles the icy north in a smart coat.'),
  c('gull', 'Gull', 'Will steal your lunch. Has no regrets.'),
  c('butterfly', 'Butterfly', 'Drifts from flower to flower.'),
  c('firefly', 'Firefly', 'Little lanterns of summer nights.'),
  c('dragonfly', 'Dragonfly', 'A blue flicker over still water.'),
  c('crocodile', 'Crocodile', 'A log with teeth. Keep your distance.'),
  c('seaTurtle', 'Sea Turtle', 'Feed one three fish to ride the sea.'),
  c('yak', 'Woolly Yak', 'An apple wins one; it carries you over snow.'),
  c('camel', 'Camel', 'A pumpkin wins one; it carries you over sand.'),
  c('whale', 'Whale', 'Sings in the deep. Watch for the spout.'),
  c('mammoth', 'Mammoth', 'An old giant of the frozen north.'),
  c('iceBear', 'Ice Bear', 'White as the snow it sleeps in.'),
  c('unicorn', 'Unicorn', 'Seen in the glade by the lucky few.'),
  c('griffin', 'Griffin', 'Half eagle, half lion, all pride.'),
  c('phoenix', 'Phoenix', 'Burns, and is born again.'),
  c('seaSerpent', 'Sea Serpent', 'Coils through the deep water.'),
  c('willOWisp', "Will-o'-Wisp", 'A curious light that leads somewhere.'),
  f('fish', 'River Fish', 'The everyday catch. Grill it.', 'iconFish'),
  f('bigFish', 'Big Pike', 'A whopper. Cook it into a feast.', 'iconBigFish'),
  f('goldenFish', 'Golden Fish', 'Rare and shining, worth a fortune.', 'iconGoldenFish'),
  f('icefish', 'Icefish', 'Only bites in cold northern waters.', 'iconIcefish'),
  f('parrotfish', 'Parrotfish', 'Only bites around the coral seas.', 'iconParrotfish'),
  f('mudEel', 'Mud Eel', 'Only bites in the marshes.', 'iconEel'),
  f('koi', 'Koi', 'Glides under the lilies. Just watch.', 'koi', false),
  f('bass', 'Bass', 'A flick of silver in the shallows.', 'bass', false),
  f('minnow', 'Minnows', 'A darting shoal near the shore.', 'minnow', false),
  p('oak', 'Oak', 'The old trees of the heartland.'),
  p('pine', 'Pine', 'Evergreen, from the hills to the peaks.'),
  p('willow', 'Willow', 'Weeps gracefully over the water.'),
  p('cherryTree', 'Cherry Tree', 'Drops pale petals in the breeze.'),
  p('appleTree', 'Apple Tree', 'Shake it for apples. Yaks love them.'),
  p('palm', 'Palm', 'Leans over warm sand.'),
  p('mapleTree', 'Red Maple', 'Burns red all year in Emberleaf.'),
  p('mapleTreeGold', 'Golden Maple', 'The light under it is honey-coloured.'),
  p('bamboo', 'Bamboo', 'Knocks and creaks in the misty vale.'),
  p('lavender', 'Lavender', 'Purple rows that hum with bees.'),
  p('acacia', 'Acacia', 'A flat umbrella of shade on the savanna.'),
  p('cactus', 'Cactus', 'Hugs not recommended.'),
  p('snowPine', 'Snow Pine', 'Wears its snow like a coat.'),
  p('giantMushroom', 'Giant Toadstool', 'Someone small lives inside.'),
  p('magicMushroom', 'Magic Mushroom', 'Glows a soft, sickly green.'),
  p('glowcap', 'Glowcap', 'A glowing mushroom. Witches love them.'),
  p('cattails', 'Cattails', 'Rustle at the marsh edge.'),
  p('hauntedTree', 'Haunted Tree', 'It was watching you. Probably.'),
  p('deadTree', 'Dead Tree', 'Bare branches against the sky.'),
  p('crystalCluster', 'Crystal Cluster', 'Hums faintly when you touch it.'),
  p('moonPetal', 'Moon Petal', 'Glows like moonlight. The stargazer studies them.')
]

/** Whether an entry has been found, given the interaction counts and catches. */
export function guideFound(entry: GuideEntry, actions: Readonly<Record<string, number>>, caught: Readonly<Record<string, number>>): boolean {
  if (entry.caught) return (caught[entry.id] ?? 0) > 0
  return (actions[entry.id] ?? 0) > 0
}

export const GUIDE_CATEGORIES: readonly { id: GuideCategory; label: string }[] = [
  { id: 'creatures', label: 'Creatures' },
  { id: 'fish', label: 'Fish' },
  { id: 'plants', label: 'Plants & Trees' }
]
