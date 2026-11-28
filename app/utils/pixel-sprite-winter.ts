/**
 * Frozen Crags props and ground for the winter region.
 *
 * Grids and palettes:
 * - `iceCave` 64x64 (2x2 footprint), 13-color ice-and-snow palette. A
 *   blue-white ice mountain with a dark cave mouth, a bright rim, and
 *   icicle teeth. Composed with the shared building helpers.
 * - `snowman` 32x32, 13-color palette. Two snowballs, coal eyes, an
 *   icicle nose, twig arms, a teal scarf, and a snow drift.
 * - `snowPine` 32x32, 2 sway frames, 10-color palette. Three snow-laden
 *   tiers over a short trunk; the canopy shears while the trunk stays put.
 * - `penguin` 32x32, 4 waddle frames, 9-color palette. A side-view
 *   penguin facing left; the body rocks over alternating feet.
 * - `iceShard` 32x32, 2 sparkle frames, 9-color palette. Three ice
 *   crystals in a snow mound; only the glint moves between frames.
 * - `snowA` / `snowB` 32x32, 8-color palette. Static, edge-neutral snow
 *   ground with broad drifts and sparse ice glints.
 *
 * Conventions:
 * - Every frame row is exactly the frame width; '.' is transparent.
 * - Each character maps to a color in that sprite's own palette.
 * - Light falls from the top left; shade piles into the bottom right.
 * - The shared near-black is a cold #1f2a38, the winter theme's outline.
 * - Ground tiles are fully opaque and keep their features clear of the
 *   edges, so adjacent copies meet without a seam.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'
import { buildingRun, buildingSet, emptyBuildingGrid, outlineSilhouette } from '~/utils/pixel-sprite-compose'

/* ------------------------------------------------------------------ */
/* Snow ground                                                         */
/* ------------------------------------------------------------------ */

const SNOW_PALETTE: PixelPalette = {
  a: '#eef6fc', // drift light
  b: '#e2eef8', // snow base
  c: '#d3e4f2', // drift shade
  d: '#c0d6e8', // deep drift shade
  e: '#f8fcff', // drift highlight
  g: '#bfeef0', // ice glint
  h: '#8fd8dc', // ice sparkle
  i: '#ffffff', // sparkle core
}

/** 32x32 static snow tile: a broad upper-left drift and a lower-right drift. */
const SNOW_A: PixelFrame = [
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbabbihbbbbbbbbbbbbbbbb',
  'bbbbbeeeeeaaaaaaabbbbbbbbbbbbbbb',
  'bbbbeeeeaaaaaaaaaaabbbbbbbbbbbbb',
  'bbbaaaaaaaaaaaaaaaaabbbbbbbbbbbb',
  'bbaaaaaaaaaaaaaaaaaaabbbbbbbbbbb',
  'bbbaaaaaaaaaaaaaaaaaaabbbbihbbbb',
  'bbbbaaaaaaaaaaaaaaaaabbbbbbbbbbb',
  'bbbbbbcccaaaaaaaaacccbbbbbbbbbbb',
  'bbbbbbbcccccccccbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbcdcbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbcdcbbbbbbbbbbbbbbbbbbbbb',
  'bbbihbbbbbbbbbbbbbbbihbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbihbbbbbbbbbabbbbbbbbbb',
  'bbbbbbbbbbbbbbbbaeeeeeaaaaabbbbb',
  'bbbbbbbbbbbbbbbaaaeeeaaaaaaabbbb',
  'bbbbbbbbbbbbbbaaaaaaaaaaaaaaabbb',
  'bbbbbbbbbbbbbaaaaaaaaaaaaaaaaabb',
  'bbbbbbbbbbbbbbaaaaaaaaaaaaaaaabb',
  'bbbbbdcbbbbbbbbaaaaaaaaaaaaaabbb',
  'bbbbbbbbbbbbbbbcccaaaaaaaacccbbb',
  'bbbbbbbbbbbbbbbbbbccccccccbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbihbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
]

/** 32x32 static snow tile: the drifts sit on the opposite diagonal. */
const SNOW_B: PixelFrame = [
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbabbbbbbbbbb',
  'bbbbbbbbihbbbbbbbaeeeeeaaaaabbbb',
  'bbbbbbbbbbbbbbbbaeeeeaaaaaaaaihb',
  'bbbbbbbbbbbbbbbaaaaaaaaaaaaaaabb',
  'bbbbbbbbbbbbbbaaaaaaaaaaaaaaaaab',
  'bbbbbbbbbbbbbbaaaaaaaaaaaaaaaabb',
  'bbbbbbbbbbbbbbbaihaaaaaaaaaaabbb',
  'bbbbbbbbbbbbbbbcccaaaaaaaaacccbb',
  'bbbbbbbbbbbbbbbbbbcccccccccbbbbb',
  'bbbbcdcbbbbbbbbbbbbbbbbbbbbbihbb',
  'bbbbbbbbbbbbbbeeeebbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbaaaaaaabbbbbbbbbbbb',
  'bbbbbbbbbbbbaaaaaaaaabbbbbbbbbbb',
  'bbbbbbbbbbbbbaaaaaaabbbbbbbbbbbb',
  'bbbbbbbbbbbbbcccccccbbbbbbbbbbbb',
  'bbbbbihbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbabbbbbbbbbbbbbbbbbbbbb',
  'bbbbbaeeeeeaaaaabbbbbbbbbcdcbbbb',
  'bbbbaaaeeeaaaaaaabbbbbbbbbbbbbbb',
  'bbbaaaaaaaaaaaaaaabbbbbbbbbbbbbb',
  'bbaaaaaaaaaaaaaaaaabbbbbbbbbbbbb',
  'bbbaaaaaaaaaaaaaaaabbbbbbbbbbbbb',
  'bbbbaaaaaaaaaaaaaabbbbbbbbbbbbbb',
  'bbbcccaaaaaaaaacccbbbbbbbbbbbbbb',
  'bbbbbbcccccccccbbbbbbbihbbbbbbbb',
  'bbbbbbbbbbbbdcbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
]

/* ------------------------------------------------------------------ */
/* Snowman                                                             */
/* ------------------------------------------------------------------ */

const SNOWMAN_PALETTE: PixelPalette = {
  o: '#1f2a38', // outline
  W: '#ffffff', // snow highlight
  w: '#f2f8fd', // snow light
  s: '#e3eef8', // snow base
  S: '#c9dcea', // snow shade
  c: '#2b3340', // coal
  C: '#4a5666', // coal highlight
  K: '#7fd6dc', // scarf light
  k: '#3fa8b8', // scarf base
  t: '#3a4452', // twig
  T: '#5a6678', // twig highlight
  i: '#b8ecf0', // icicle nose light
  I: '#6fd3cc', // icicle nose shade
}

/** 32x32 snowman: two snowballs, coal face, twig arms, scarf, snow drift. */
const SNOWMAN: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '..............oooo..............',
  '............oWWWWwwo............',
  '...........oWWWWwwso............',
  '..........oWWWWWwwsso...........',
  '..........oWCcWWwsCcSo..........',
  '..........oWccwwsSccSo..........',
  '..........oWWwwssSSSSo..........',
  '..........oWwwswiiSSSo..........',
  '...........owwssIISSo...........',
  '............ossSSSSo............',
  '..........oKKKKKKKKKKo..........',
  '..........okkkkkkkkkko..........',
  '...T......oWWwwwsssSKkko....T...',
  '...t.....oWWwwwsssSSKkko....t...',
  '...t....oWWwwwsssSSSKkko....t...',
  '..tttttoWWwwwssCcSSSKkkotttttt..',
  '.....t.oWWwwwsssSSSSKkko..t.....',
  '.....toWWwwwsssSSSSSKkko..t.....',
  '.....ToWWwwwsssCcSSSKkko..T.....',
  '......oWWwwwssssSSSSko..........',
  '......oWWwwwssssSSSSSo..........',
  '.......owwssssSCcSSSSSo.........',
  '.......owwssssSSSSSSSSo.........',
  '........owwssssSSSSSSSo.........',
  '.........owwssssSSSSSo..........',
  '...........osssSSSSSo...........',
  '.....ssssssssssssssssssssss.....',
  '...ssssssssssssssssssssssssss...',
  '....SSSSSSSSSSSSSSSSSSSSSSSS....',
]

/* ------------------------------------------------------------------ */
/* Snow pine                                                           */
/* ------------------------------------------------------------------ */

const SNOW_PINE_PALETTE: PixelPalette = {
  o: '#1f2a38', // outline
  W: '#ffffff', // snow highlight
  w: '#f2f8fd', // snow light
  s: '#e3eef8', // snow base
  S: '#c9dcea', // snow shade
  h: '#9fe8e0', // needle glint
  G: '#3f8f86', // lit needle
  g: '#2f6f6a', // needle
  t: '#4a5568', // trunk
  T: '#333d4c', // trunk shade
}

/** 32x32 snow pine, calm frame: three snow-capped tiers over a short trunk. */
const SNOW_PINE_CALM: PixelFrame = [
  '................................',
  '................................',
  '...............oo...............',
  '..............oWWo..............',
  '.............oWWWwo.............',
  '............oWWWWwso............',
  '...........oWWWWWwsSo...........',
  '..........oWWWWWWwssSo..........',
  '..........owwwwssSSSSo..........',
  '.........ohGggggggggggo.........',
  '..........oggggggggggo..........',
  '............oWWWWwso............',
  '...........oWWWWWwsSo...........',
  '..........oWWWWWWwssSo..........',
  '.........oWWWWWWWwssSSo.........',
  '........oWWWWWWWWwsssSSo........',
  '.......oWWWWWWWWwwsssSSSo.......',
  '.......owwwwwwsssSSSSSSSo.......',
  '......ohGggggggggggggggggo......',
  '.......ogggggggggggggggggo......',
  '..........oWWWWWWwssSo..........',
  '.........oWWWWWWWwssSSo.........',
  '........oWWWWWWWWwsssSSo........',
  '.......oWWWWWWWWwwsssSSSo.......',
  '......oWWWWWWWWwwssssSSSSo......',
  '.....owwwwwwwsssSSSSSSSSSSo.....',
  '.....ohGggggggggggggggggggo.....',
  '......ogggggggggggggggggggo.....',
  '...............tT...............',
  '...............tT...............',
  '.............tttTTT.............',
  '........ssssssssssssssss........',
]

/** 32x32 snow pine, sway frame: the canopy shears right, the trunk holds. */
const SNOW_PINE_SWAY: PixelFrame = [
  '................................',
  '................................',
  '.................oo.............',
  '................oWWo............',
  '...............oWWWwo...........',
  '..............oWWWWwso..........',
  '.............oWWWWWwsSo.........',
  '............oWWWWWWwssSo........',
  '...........owwwwssSSSSo.........',
  '..........ohGggggggggggo........',
  '...........oggggggggggo.........',
  '.............oWWWWwso...........',
  '............oWWWWWwsSo..........',
  '...........oWWWWWWwssSo.........',
  '..........oWWWWWWWwssSSo........',
  '.........oWWWWWWWWwsssSSo.......',
  '........oWWWWWWWWwwsssSSSo......',
  '........owwwwwwsssSSSSSSSo......',
  '.......ohGggggggggggggggggo.....',
  '........ogggggggggggggggggo.....',
  '...........oWWWWWWwssSo.........',
  '..........oWWWWWWWwssSSo........',
  '........oWWWWWWWWwsssSSo........',
  '.......oWWWWWWWWwwsssSSSo.......',
  '......oWWWWWWWWwwssssSSSSo......',
  '.....owwwwwwwsssSSSSSSSSSSo.....',
  '.....ohGggggggggggggggggggo.....',
  '......ogggggggggggggggggggo.....',
  '...............tT...............',
  '...............tT...............',
  '.............tttTTT.............',
  '........ssssssssssssssss........',
]

/* ------------------------------------------------------------------ */
/* Penguin                                                             */
/* ------------------------------------------------------------------ */

const PENGUIN_PALETTE: PixelPalette = {
  o: '#1f2a38', // outline and pupil
  k: '#2b3340', // back and head
  K: '#3f4a5a', // back highlight
  w: '#f7fbfe', // belly and face
  W: '#ffffff', // belly highlight
  s: '#d3e4f2', // belly shade
  b: '#7fd6dc', // beak and feet
  B: '#3fa8b8', // beak and feet shade
  e: '#ffffff', // eye glint
}

/** 32x32 penguin, frame 0: upright, left foot forward. */
const PENGUIN_0: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '...............oo...............',
  '..............okko..............',
  '............oKKkkkko............',
  '...........oKKKkkkkko...........',
  '..........owwwwkkkkkko..........',
  '.........oweowwwkkkkkko.........',
  '.........owoowwwkkkkkko.........',
  '......bbbwwwwwwkkkkkkkko........',
  '...BBbbbbwwwwwkkkkkkkkko........',
  '.....BBBBwwwwkkkkkkkkkko........',
  '.......oKKwwwwwwwskkkkkko.......',
  '.......oKwWWwwwwwwskkkoooo......',
  '.......oKwWWwwwwwwskkoKkko......',
  '......oKwWWwwwwwwwwskoKkko......',
  '......oKwWWwwwwwwwwskoKkko......',
  '......oKwWWwwwwwwwwskoKkko......',
  '......okwWWwwwwwwwwskoKkko......',
  '......okwWWwwwwwwwwskkokko......',
  '......okkwWWwwwwwwskkkokko......',
  '.......okwWWwwwwwwskkkkooo......',
  '.......okkwwwwwwwskkkkkko.......',
  '........okwwwwwwskkkkkko........',
  '.........okwwwwskkkkkko.........',
  '..........okwwskkkkkko..........',
  '............okkkkkko............',
  '........BbbbB.....BbbbB.........',
  '.......BbbBbbB...BbbBbbB........',
  '.......BBBBBBB...BBBBBBB........',
  '................................',
]

/** 32x32 penguin, frame 1: body leans left, feet together. */
const PENGUIN_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '..............oo................',
  '.............okko...............',
  '...........oKKkkkko.............',
  '..........oKKKkkkkko............',
  '.........owwwwkkkkkko...........',
  '........oweowwwkkkkkko..........',
  '........owoowwwkkkkkko..........',
  '.....bbbwwwwwwkkkkkkkko.........',
  '..BBbbbbwwwwwkkkkkkkkko.........',
  '....BBBBwwwwkkkkkkkkkko.........',
  '......oKKwwwwwwwskkkkkko........',
  '......oKwWWwwwwwwskkkoooo.......',
  '......oKwWWwwwwwwskkoKkko.......',
  '.....oKwWWwwwwwwwwskoKkko.......',
  '.....oKwWWwwwwwwwwskoKkko.......',
  '.....oKwWWwwwwwwwwskoKkko.......',
  '.....okwWWwwwwwwwwskoKkko.......',
  '.....okwWWwwwwwwwwskkokko.......',
  '.....okkwWWwwwwwwskkkokko.......',
  '......okwWWwwwwwwskkkkooo.......',
  '......okkwwwwwwwskkkkkko........',
  '.......okwwwwwwskkkkkko.........',
  '........okwwwwskkkkkko..........',
  '.........okwwskkkkkko...........',
  '...........okkkkkko.............',
  '..........BbbB...BbbB...........',
  '.........BbBbbB.BbBbbB..........',
  '.........BBBBBB.BBBBBB..........',
  '................................',
]

/** 32x32 penguin, frame 2: upright, right foot forward. */
const PENGUIN_2: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '...............oo...............',
  '..............okko..............',
  '............oKKkkkko............',
  '...........oKKKkkkkko...........',
  '..........owwwwkkkkkko..........',
  '.........oweowwwkkkkkko.........',
  '.........owoowwwkkkkkko.........',
  '......bbbwwwwwwkkkkkkkko........',
  '...BBbbbbwwwwwkkkkkkkkko........',
  '.....BBBBwwwwkkkkkkkkkko........',
  '.......oKKwwwwwwwskkkkkko.......',
  '.......oKwWWwwwwwwskkkoooo......',
  '.......oKwWWwwwwwwskkoKkko......',
  '......oKwWWwwwwwwwwskoKkko......',
  '......oKwWWwwwwwwwwskoKkko......',
  '......oKwWWwwwwwwwwskoKkko......',
  '......okwWWwwwwwwwwskoKkko......',
  '......okwWWwwwwwwwwskkokko......',
  '......okkwWWwwwwwwskkkokko......',
  '.......okwWWwwwwwwskkkkooo......',
  '.......okkwwwwwwwskkkkkko.......',
  '........okwwwwwwskkkkkko........',
  '.........okwwwwskkkkkko.........',
  '..........okwwskkkkkko..........',
  '............okkkkkko............',
  '..........BbbbB.BbbbB...........',
  '.........BbbBbbBbbBbbB..........',
  '.........BBBBBBBBBBBBB..........',
  '................................',
]

/** 32x32 penguin, frame 3: body leans right, feet together. */
const PENGUIN_3: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................oo..............',
  '...............okko.............',
  '.............oKKkkkko...........',
  '............oKKKkkkkko..........',
  '...........owwwwkkkkkko.........',
  '..........oweowwwkkkkkko........',
  '..........owoowwwkkkkkko........',
  '.......bbbwwwwwwkkkkkkkko.......',
  '....BBbbbbwwwwwkkkkkkkkko.......',
  '......BBBBwwwwkkkkkkkkkko.......',
  '........oKKwwwwwwwskkkkkko......',
  '........oKwWWwwwwwwskkkoooo.....',
  '........oKwWWwwwwwwskkoKkko.....',
  '.......oKwWWwwwwwwwwskoKkko.....',
  '.......oKwWWwwwwwwwwskoKkko.....',
  '.......oKwWWwwwwwwwwskoKkko.....',
  '.......okwWWwwwwwwwwskoKkko.....',
  '.......okwWWwwwwwwwwskkokko.....',
  '.......okkwWWwwwwwwskkkokko.....',
  '........okwWWwwwwwwskkkkooo.....',
  '........okkwwwwwwwskkkkkko......',
  '.........okwwwwwwskkkkkko.......',
  '..........okwwwwskkkkkko........',
  '...........okwwskkkkkko.........',
  '.............okkkkkko...........',
  '.........BbbB.....BbbB..........',
  '........BbBbbB...BbBbbB.........',
  '........BBBBBB...BBBBBB.........',
  '................................',
]

/* ------------------------------------------------------------------ */
/* Ice shard                                                           */
/* ------------------------------------------------------------------ */

const ICE_SHARD_PALETTE: PixelPalette = {
  o: '#1f2a38', // outline
  W: '#ffffff', // sparkle core and facet glint
  w: '#d8f6f8', // ice light
  i: '#9fe8e0', // ice mid
  I: '#6fd3cc', // ice base
  t: '#3fa9a8', // ice deep
  s: '#f2f8fd', // snow light
  S: '#c9dcea', // snow shade
  y: '#b8ecf0', // sparkle arm
}

/** 32x32 ice shard, frame 0: the central tip catches the sparkle. */
const ICE_SHARD_0: PixelFrame = [
  '................................',
  '................y...............',
  '...............yWy..............',
  '..............yWWWy.............',
  '...............yWy..............',
  '...............oyo..............',
  '..............owiIo.............',
  '..............owiIo.............',
  '.............owiiIIo...o........',
  '.............owiiIIo..owo.......',
  '............owiiiIIIo.owio......',
  '.........o..owiiiIIIoowiIo......',
  '........owo.owiiiIIIooWiiIo.....',
  '........owiowiiiiIIIIowiiIo.....',
  '.......owiIoWiiiiIIIIoiiIIo.....',
  '.......oWiiowiiiiIIIIoiiIIo.....',
  '.......owiiowiiiiIIIIoiiiIIo....',
  '......owiiIowiiiiIIIIoiiiIIo....',
  '......owiiIowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '....ssowiiiowiiiiIIIIoiiiIIos...',
  '...sswwwwwwssssssssssswwwwwwss..',
  '..sssssssssssssssssssssssssssss.',
  '..sssssssssssssssssssssssssssss.',
  '...SSSSSSSSSSSSSSSSSSSSSSSSSSS..',
  '.....SSSSSSSSSSSSSSSSSSSSSSS....',
  '......SSSSSSSSSSSSSSSSSSSSS.....',
  '........SSSSSSSSSSSSSSSSS.......',
]

/** 32x32 ice shard, frame 1: the sparkle slides to the right crystal. */
const ICE_SHARD_1: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................o...............',
  '...............owo..............',
  '...............owo..............',
  '..............owiIo....y........',
  '..............owiIo...yWy.......',
  '.............owiiIIo.yWWWy......',
  '.............owiiIIo..yWy.......',
  '............owiiiIIIo.oyio......',
  '.........o..owiiiIIIoowiIo......',
  '........owo.owiiiIIIooWiiIo.....',
  '........owiowiiiiIIIIowiiIo.....',
  '.......owiIoWiiiiIIIIoiiIIo.....',
  '.......oWiiowiiiiIIIIoiiIIo.....',
  '.......owiiowiiiiIIIIoiiiIIo....',
  '......owiiIowiiiiIIIIoiiiIIo....',
  '......owiiIowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '......owiiiowiiiiIIIIoiiiIIo....',
  '....ssowiiiowiiiiIIIIoiiiIIos...',
  '...sswwwwwwssssssssssswwwwwwss..',
  '..sssssssssssssssssssssssssssss.',
  '..sssssssssssssssssssssssssssss.',
  '...SSSSSSSSSSSSSSSSSSSSSSSSSSS..',
  '.....SSSSSSSSSSSSSSSSSSSSSSS....',
  '......SSSSSSSSSSSSSSSSSSSSS.....',
  '........SSSSSSSSSSSSSSSSS.......',
]

/* ------------------------------------------------------------------ */
/* Ice cave                                                            */
/* ------------------------------------------------------------------ */

const ICE_CAVE_PALETTE: PixelPalette = {
  o: '#1f2a38', // outline
  W: '#ffffff', // snow highlight
  w: '#f2f8fd', // snow light
  s: '#e3eef8', // snow base
  S: '#c9dcea', // snow shade
  d: '#a9c4d8', // snow deep
  i: '#b8ecf0', // ice light
  I: '#7fd6dc', // ice mid
  t: '#3fa8b8', // ice deep
  T: '#2a7f92', // ice shadow
  n: '#141c28', // cave dark
  g: '#2a5a6a', // cave glow
  G: '#4a8a9a', // cave glow light
}

/**
 * 64x64 ice cave, composed at native resolution: a stepped ice mountain
 * with a snow cap, a sunlit left wall, a shaded right wall, a dark arch
 * with a teal glow deep inside, a bright rim, and icicle teeth.
 */
function composeIceCave(): PixelFrame {
  const W = 64
  const H = 64
  const grid = emptyBuildingGrid(W, H)
  const mid = 32

  const edgesAt = (y: number): readonly [number, number] | null => {
    if (y < 2) return null
    if (y === 2) return [30, 33]
    if (y === 3) return [28, 35]
    if (y === 4) return [25, 38]
    if (y === 5) return [22, 41]
    if (y === 6) return [20, 43]
    if (y === 7) return [18, 45]
    if (y === 8) return [16, 47]
    if (y === 9) return [15, 48]
    if (y === 10) return [13, 50]
    if (y === 11) return [12, 51]
    if (y === 12) return [11, 52]
    if (y === 13) return [10, 53]
    if (y === 14) return [9, 54]
    if (y === 15) return [8, 55]
    if (y <= 40) return [8, 55]
    return [5, 58]
  }

  // Large regions: snow cap, ice face, snow base.
  for (let y = 2; y < H; y++) {
    const edges = edgesAt(y)
    if (!edges) continue
    const [left, right] = edges
    const width = right - left + 1
    for (let x = left; x <= right; x++) {
      const rel = (x - left) / width
      let ch: string
      if (y < 14) {
        ch = rel < 0.3 ? 'W' : rel < 0.75 ? 'w' : 's'
        if (rel > 0.92) ch = 'S'
      } else if (y < 41) {
        ch = rel < 0.22 ? 'i' : rel < 0.78 ? 'I' : 't'
        if (rel < 0.05) ch = 'W'
        if (rel > 0.94) ch = 'T'
      } else {
        ch = rel < 0.22 ? 'w' : rel < 0.78 ? 's' : 'S'
        if (rel < 0.05) ch = 'W'
        if (rel > 0.94) ch = 'd'
      }
      buildingSet(grid, x, y, ch)
    }
  }

  // Snow cap scallops and overhangs.
  const scallops: ReadonlyArray<readonly [number, 'L' | 'R']> = [
    [8, 'L'],
    [9, 'R'],
    [10, 'L'],
    [11, 'R'],
    [12, 'L'],
    [13, 'R'],
  ]
  for (const [y, side] of scallops) {
    const edges = edgesAt(y)
    if (!edges) continue
    const [left, right] = edges
    if (side === 'L') {
      buildingRun(grid, left - 1, left + 1, y, 'w')
      buildingSet(grid, left - 1, y, 'W')
    } else {
      buildingRun(grid, right - 1, right + 1, y, 'w')
      buildingSet(grid, right + 1, y, 's')
    }
  }

  // Scalloped shadow under the snow cap.
  for (let x = 10; x <= 53; x++) {
    if (grid[13][x] !== '.') buildingSet(grid, x, 13, x % 4 < 2 ? 'S' : 's')
  }

  // Cap fringe: a few short icicles hanging off the snow line.
  const capFringe: ReadonlyArray<readonly [number, number, number]> = [
    [14, 14, 4],
    [49, 14, 5],
    [11, 15, 3],
    [52, 15, 4],
  ]
  for (const [cx, top, len] of capFringe) {
    for (let i = 0; i < len; i++) {
      const w = i === 0 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        buildingSet(grid, cx + dx, top + i, dx < 0 ? 'i' : dx > 0 ? 't' : 'I')
      }
    }
  }

  // Large facet cracks on the ice face.
  const cracks: ReadonlyArray<readonly [number, number, number, number]> = [
    [14, 16, 20, 30],
    [48, 18, 42, 32],
    [9, 44, 13, 52],
    [51, 46, 47, 54],
    [16, 36, 19, 40],
  ]
  for (const [x0, y0, x1, y1] of cracks) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps)
      const y = Math.round(y0 + ((y1 - y0) * i) / steps)
      buildingSet(grid, x, y, 'T')
    }
  }

  // Embedded crystals on the walls.
  const crystals: ReadonlyArray<readonly [number, number]> = [
    [12, 34],
    [50, 40],
    [18, 50],
    [46, 52],
  ]
  for (const [cx, cy] of crystals) {
    buildingSet(grid, cx, cy - 1, 'i')
    buildingSet(grid, cx - 1, cy, 'i')
    buildingSet(grid, cx, cy, 'W')
    buildingSet(grid, cx + 1, cy, 'I')
    buildingSet(grid, cx, cy + 1, 't')
  }

  // Snow ledge above the cave mouth.
  for (let x = 8; x <= 55; x++) {
    if (grid[27][x] === '.') continue
    buildingSet(grid, x, 27, x < 20 ? 'w' : x > 44 ? 'S' : 's')
    buildingSet(grid, x, 28, x < 20 ? 's' : 'S')
  }

  // Sunlit left edge of the ice face.
  for (let y = 16; y <= 38; y++) {
    if (grid[y][10] !== '.') buildingSet(grid, 10, y, 'W')
    if (grid[y][11] !== '.') buildingSet(grid, 11, y, 'w')
  }

  // Cave mouth arch.
  const mouthSpan = (y: number): readonly [number, number] | null => {
    if (y < 30) return null
    if (y === 30) return [28, 35]
    if (y === 31) return [26, 37]
    if (y === 32) return [24, 39]
    if (y === 33) return [22, 41]
    if (y === 34) return [21, 42]
    if (y <= 56) return [20, 43]
    const extra = Math.round(((y - 56) / 7) * 4)
    return [20 - extra, 43 + extra]
  }
  const mouth: boolean[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => false))
  for (let y = 30; y < H; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    for (let x = span[0]; x <= span[1]; x++) {
      mouth[y][x] = true
      buildingSet(grid, x, y, 'n')
    }
  }

  // Subtle glow deep in the mouth.
  for (let y = 44; y <= 58; y++) {
    const span = y === 44 ? [29, 34] : y === 45 ? [28, 35] : [27, 36]
    buildingRun(grid, span[0], span[1], y, 'g')
  }
  for (let y = 50; y <= 56; y++) {
    const span = y === 50 ? [30, 33] : [29, 34]
    buildingRun(grid, span[0], span[1], y, 'G')
  }

  // Rim: dilate the mouth by two pixels and light the edge.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (mouth[y][x] || grid[y][x] === '.') continue
      let near = false
      for (let dy = -2; dy <= 2 && !near; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const ny = y + dy
          const nx = x + dx
          if (ny >= 0 && ny < H && nx >= 0 && nx < W && mouth[ny][nx]) {
            near = true
            break
          }
        }
      }
      if (!near) continue
      let ch = 'i'
      if (y < 30) ch = y < 28 ? 'W' : 'i'
      else if (x < 20) ch = 'i'
      else if (x > 43) ch = 'I'
      buildingSet(grid, x, y, ch)
    }
  }
  for (let y = 30; y < 60; y++) {
    const span = mouthSpan(y)
    if (!span) continue
    buildingSet(grid, span[1] + 2, y, 't')
  }
  buildingRun(grid, 26, 31, 28, 'W')
  buildingRun(grid, 24, 27, 29, 'W')

  // Icicle teeth: explicit triangular spans, separated by dark gaps.
  const icicles: ReadonlyArray<readonly [number, number, readonly number[]]> = [
    [24, 33, [3, 3, 3, 1, 1, 1]],
    [29, 33, [3, 3, 3, 3, 3, 1, 1, 1, 1, 1]],
    [34, 33, [3, 3, 3, 1, 1, 1, 1, 1]],
    [39, 33, [3, 3, 1, 1, 1]],
  ]
  for (const [cx, top, widths] of icicles) {
    for (let i = 0; i < widths.length; i++) {
      const w = widths[i]
      const half = Math.floor((w - 1) / 2)
      for (let dx = -half; dx <= half; dx++) {
        let ch = 'I'
        if (dx < 0) ch = 'i'
        else if (dx > 0) ch = 't'
        if (i === 0 && dx <= 0) ch = 'W'
        if (i === widths.length - 1) ch = 'T'
        buildingSet(grid, cx + dx, top + i, ch)
      }
    }
  }

  // Two small teeth rising from the floor.
  const floorTeeth: ReadonlyArray<readonly [number, number, number]> = [
    [23, 54, 4],
    [41, 54, 5],
  ]
  for (const [cx, top, len] of floorTeeth) {
    for (let i = 0; i < len; i++) {
      const w = i < 2 ? 1 : 0
      for (let dx = -w; dx <= w; dx++) {
        buildingSet(grid, cx + dx, top + i, dx < 0 ? 'i' : dx > 0 ? 't' : 'I')
      }
    }
  }

  // Snow drift floor: a rounded mound with a scalloped top.
  for (let x = 12; x <= 51; x++) {
    const topY = 57 + Math.round((Math.abs(x - mid) / 20) * 3)
    for (let y = topY; y < H; y++) {
      let ch = 's'
      if (y === topY) ch = x < 24 ? 'w' : 's'
      if (y >= 61) ch = 'S'
      if (x > 46) ch = y >= 61 ? 'd' : 'S'
      buildingSet(grid, x, y, ch)
    }
  }
  buildingRun(grid, 20, 30, 57, 'w')
  buildingRun(grid, 18, 27, 58, 'w')
  buildingRun(grid, 40, 48, 60, 'S')
  buildingRun(grid, 42, 50, 61, 'S')

  outlineSilhouette(grid)
  return grid.map((row) => row.join(''))
}

/** 64x64 ice cave (see `composeIceCave`). */
const ICE_CAVE: PixelFrame = composeIceCave()

/* ------------------------------------------------------------------ */
/* Bank                                                                */
/* ------------------------------------------------------------------ */

export const winterSprites: {
  iceCave: PixelSprite
  snowman: PixelSprite
  snowPine: PixelSprite
  penguin: PixelSprite
  iceShard: PixelSprite
  snowA: PixelSprite
  snowB: PixelSprite
} = {
  iceCave: { palette: ICE_CAVE_PALETTE, frames: [ICE_CAVE], frameMs: 1000 },
  snowman: { palette: SNOWMAN_PALETTE, frames: [SNOWMAN], frameMs: 1000 },
  snowPine: { palette: SNOW_PINE_PALETTE, frames: [SNOW_PINE_CALM, SNOW_PINE_SWAY], frameMs: 900 },
  penguin: { palette: PENGUIN_PALETTE, frames: [PENGUIN_0, PENGUIN_1, PENGUIN_2, PENGUIN_3], frameMs: 280 },
  iceShard: { palette: ICE_SHARD_PALETTE, frames: [ICE_SHARD_0, ICE_SHARD_1], frameMs: 700 },
  snowA: { palette: SNOW_PALETTE, frames: [SNOW_A], frameMs: 1200 },
  snowB: { palette: SNOW_PALETTE, frames: [SNOW_B], frameMs: 1200 },
}
