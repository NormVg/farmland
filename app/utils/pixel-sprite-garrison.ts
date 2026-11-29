/**
 * Castle garrison for Willow Hollow.
 *
 * Three static pieces that dress the castle courtyard:
 *
 * - `knight` 32x64 (1x2 tiles), one frame. A standing castle guard in
 *   plate armor: a kettle helm with a wide brim and a dark visor slit,
 *   steel pauldrons and greaves, a banner-red tabard with a gold crest
 *   and belt, a spear held upright with a small pennant, and a round
 *   shield leaning at his side.
 * - `cannon` 32x32 (1x1), one frame. A small bronze bombard on a wooden
 *   carriage: a tapered barrel with two iron bands, a dark muzzle, a
 *   cascabel knob and a touch hole, and two spoked wheels.
 * - `weaponRack` 32x32 (1x1), one frame. A timber rack with two posts
 *   and two rails holding two spears and a sword, with a round shield
 *   leaning beside it.
 *
 * Conventions:
 * - Each frame is a grid of rows; every row is exactly the sprite's width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - The bank shares one near-black plum outline (#2a2431), light from the
 *   top-left, and shade piling into the bottom-right.
 * - `frameMs` is 1000ms: these props are static and hold their single frame.
 * - The art's bottom row is the base line, so the renderer can anchor each
 *   piece on its footprint.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Knight                                                             */
/* ------------------------------------------------------------------ */

const KNIGHT_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  L: '#c9d0d8', // steel light
  l: '#a3acb8', // steel mid
  s: '#7c8695', // steel shade
  d: '#565f6d', // steel deep
  R: '#c25a48', // banner red light
  r: '#9a3f36', // banner red
  D: '#6e2b25', // banner red shade
  y: '#d9b45a', // gold
  Y: '#f0d488', // gold light
  w: '#8a6a44', // spear wood and boot leather
  W: '#b08a5c', // spear wood light
  k: '#4a3a2a', // belt leather and boot sole
}

/** 32x64 castle guard: kettle helm, red tabard, spear and pennant, shield. */
const KNIGHT: PixelFrame = [
  '.....o..........................',
  '....oLo.........................',
  '....oLo.........................',
  '....olo.........................',
  '....oso.........................',
  '....ooo.........................',
  '....Wwooooooooo.................',
  '....Wwyyyyyyyyy.................',
  '....Wwrrrrrrrrr.................',
  '....Wwrrrrrrrro.................',
  '....Wwrrrrrrro..................',
  '....Wwrrrrrro...................',
  '....Wwrrrrro....................',
  '....Wwrrrro.....................',
  '....Ww......oooooooo............',
  '....Ww.....oLLLLLLLLo...........',
  '....Ww....oLLLLLLLLLLo..........',
  '....Ww...ollllllllllllo.........',
  '....Ww...osssssssssssso.........',
  '....Ww....ollllllllllo..........',
  '....Ww....oddddddddddo..........',
  '....Ww....ollllllllllo..........',
  '....Ww....osssssssssso..........',
  '....Ww.....oddddddddo...........',
  '....Ww....oLLLLLLLLLLo..........',
  '....Ww...ollllllllllllo.........',
  '....Ww..oLLolllllllloLLo........',
  '....Ww.oLoollllllllllooLo.......',
  '....Ww.oLoollllllllllooso.......',
  '....Ww.oLoolrrrrrrrrlooso.......',
  '....WwoLLoolrrrrrrrrlooso.......',
  '....WwoLLoolrrrrrrrrlooso.......',
  '....WwoLLoolrryyyyrrlooso.......',
  '....WwoLLoolrryYYyrrlooso.......',
  '....Ww....olrryYYyrrlooso.......',
  '....Ww....olrryyyyrrlooso.......',
  '....Ww....olrrryyrrrlooso.......',
  '....Ww....okkkkyykkkkooso.......',
  '....Ww....okkkkyykkkkooso.......',
  '....Ww....olrrrrrrrrlooso.......',
  '....Ww....olrrrrrrrrlooso.......',
  '....Ww....olrrrrrrrrlooso.......',
  '....Ww....olDDDDDDDDlooso.......',
  '....Ww.....ollllllllo.oLo.......',
  '....Ww.....ollllllllo.oLo.......',
  '....Ww.....ollllllllo.ooo.......',
  '....Ww.....olllo.olllo..........',
  '....Ww.....olllo.olllo..........',
  '....Ww.....olllo.olllo..........',
  '....Ww.....olllo.olllo..........',
  '....Ww.....oLLLo.oLLLo..........',
  '....Ww.....oLLLo.oLLLo..ooooo...',
  '....Ww.....oLLLo.oLLLo.oLLLLLo..',
  '....Ww.....ossso.osssooLRRRRRLo.',
  '....Ww.....ossso.osssoLRRRRRRRLo',
  '....Ww.....ossso.osssoLRrrrrrRLo',
  '....Ww.....ossso.osssoLRrrYrrRLo',
  '....Ww.....ossso.osssoLRrrrrrRLo',
  '....Ww.....ossso.osssoLRRRRRRRLo',
  '....Ww.....ossso.osssooLrrrrrLo.',
  '....Ww....owwwwo.owwwwoLrrrrrLo.',
  '....Ww....owwwwo.owwwwooLrrrLo..',
  '....Ww....owwwwo.owwwwooLrrrLo..',
  '....Ww....okkkko.okkkko.ooooo...',
]

/* ------------------------------------------------------------------ */
/* Cannon                                                             */
/* ------------------------------------------------------------------ */

const CANNON_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  B: '#d9a05a', // bronze light
  b: '#b07a3c', // bronze
  d: '#7a5228', // bronze shade
  Y: '#f0c878', // bronze highlight
  i: '#4a4a52', // iron band
  I: '#6e6e78', // iron light
  m: '#241f28', // muzzle dark
  w: '#8a5a30', // wheel wood
  W: '#b07a44', // carriage wood light
  k: '#5e3c20', // carriage wood dark
}

/** 32x32 bronze bombard: iron-banded barrel, dark muzzle, two spoked wheels. */
const CANNON: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '...........oooooooooooooo.......',
  '.........oYiYYYYYYYYYYYYYYo.....',
  '.....oBooBBBiiBBBBBBiiBBBBoooo..',
  '.....oboBBBBiiBBBBBBiiBBBBommo..',
  '.....obobbbbiibbbbbbiibbbbommo..',
  '.....obobbbbiibbbbbbiibbbbommo..',
  '.....oooobbbiibbbbbbiibbbboooo..',
  '.........oddddddddddddddddo.....',
  '..........oooooooooooooooo......',
  '.........oWWWWWWWWWWWWWWWWo.....',
  '........oWWWWWWWWWWWWWWWWWWo....',
  '.......owwwwwwwwwwwwwwwwwwwwo...',
  '.......owwwwwwwwwwwwwwwwwwwwo...',
  '.......okkkkkkkkkkkkkkkkkkkko...',
  '.......ooookkkkkkkkkkooookko....',
  '......oIIIIooooooooooIIIIoo.....',
  '.....oIwwwwIo......oIwwwwIo.....',
  '.....oIwwwwIo......oIwwwwIo.....',
  '.....oIwIIwIo......oIwIIwIo.....',
  '.....oIwwwwIo......oIwwwwIo.....',
  '.....oIwwwwIo......oIwwwwIo.....',
  '......oIIIIo........oIIIIo......',
  '.......oooo..........oooo.......',
]

/* ------------------------------------------------------------------ */
/* Weapon rack                                                        */
/* ------------------------------------------------------------------ */

const WEAPON_RACK_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  W: '#b07a44', // wood light
  w: '#8a5a30', // wood
  k: '#5e3c20', // wood dark
  L: '#c9d0d8', // steel light
  l: '#a3acb8', // steel mid
  s: '#7c8695', // steel shade
  R: '#c25a48', // shield red light
  r: '#9a3f36', // shield red
  y: '#d9b45a', // gold
  Y: '#f0d488', // gold light
}

/** 32x32 timber rack: two spears, a sword, and a round shield leaning beside. */
const WEAPON_RACK: PixelFrame = [
  '................................',
  '................................',
  '..........o....o................',
  '.........oLo..oLo...............',
  '.........oLo..oLo...............',
  '.........olo..olo...............',
  '.........ooo..ooooYYo...........',
  '..........Ww...Wwokko...........',
  '.....oWwo.Ww...WwokkooWwo.......',
  '.....oWwo.Ww...WoyyyyoWwo.......',
  '.....oWwo.Ww...WoyyyyoWwo.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWWWWWWWWWWWWWWWWWWo.......',
  '.....owwwwwwwwwwwwwwwwwwo.......',
  '.....okkkkkkkkkkkkkkkkkko.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWwo.Ww...WwoLlooWwo.......',
  '.....oWwo.Ww...WwoLlooWwoooooo..',
  '.....oWwo.Ww...WwoLlooWwoLLLLLo.',
  '.....oWwo.Ww...WwoLlooWoLRRRRRLo',
  '.....oWWWWWWWWWWWWWWWWWoLRrrrRLo',
  '.....owwwwwwwwwwwwwwwwwoLRrYrRLo',
  '.....okkkkkkkkkkkkkkkkkoLRrrrRLo',
  '.....oWwo.Ww...WwossooWoLRRRRRLo',
  '.....oWwo.Ww...Ww.oo.oWwoLrrrLo.',
  '.....oWwo.Ww...Ww....oWwoLrrrLo.',
  '.....oWwo.Ww...Ww....oWwoorrro..',
  '.....oWwo.Ww...Ww....oWwoooooo..',
]

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const garrisonSprites: Record<string, PixelSprite> = {
  knight: { palette: KNIGHT_PALETTE, frames: [KNIGHT], frameMs: 1000 },
  cannon: { palette: CANNON_PALETTE, frames: [CANNON], frameMs: 1000 },
  weaponRack: { palette: WEAPON_RACK_PALETTE, frames: [WEAPON_RACK], frameMs: 1000 },
}
