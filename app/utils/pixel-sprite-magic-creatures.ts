/**
 * Magic creature sprites for the Witchwood.
 *
 * Three flyers and one low swimmer, authored as native-resolution pixel
 * grids so the renderer can anchor them over a world tile and mirror them
 * without losing the silhouette:
 *
 * - `witch`     32x32, six frames, 16-color witchwood purple-and-green
 *   palette. A small witch in a pointed hat and cloak rides a broom; the
 *   whole sprite bobs two pixels while the straw tips flicker.
 * - `dragon`    48x40, six frames, 15-color moss-and-violet palette. A
 *   compact friendly dragon with horns, a cream belly, a curling tail, and
 *   a broad wing that sweeps from high to low through the cycle.
 * - `crocodile` 40x18, four frames, 11-color swamp-green palette. A low
 *   swimmer with a long snout, teeth, and a tail that swishes up and down.
 * - `bat`       24x18, six frames, 9-color dusk-purple palette. A top-down
 *   bat with upright ears and wings that fold in and spread wide.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in that creature's own palette; '.' is
 *   transparent.
 * - The silhouette carries a one-pixel near-black outline. Light falls from
 *   the top left, so highlights sit on the upper-left of each form and
 *   shade piles into the lower right.
 * - `frameMs` is how long one frame is held before advancing. The witch
 *   hovers at 140ms, the dragon beats at 160ms, the crocodile swishes at
 *   180ms, and the bat flaps at 110ms, so no two creatures move in lockstep.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

const WITCH_PALETTE: PixelPalette = {
  o: '#2a2431', // outline
  H: '#5c3a78', // hat light
  h: '#3a2350', // hat base and shade
  v: '#a06bd0', // violet hat band
  m: '#d8b4ec', // pale violet highlight
  g: '#6fae5a', // hair green
  G: '#a8dc7a', // hair light
  C: '#4a2a63', // cloak base
  P: '#6b3f8a', // cloak light and shade
  F: '#e8c9a0', // skin
  b: '#7a4a2e', // broom wood
  B: '#a86a3e', // broom light
  s: '#c9a35a', // straw
  S: '#e6c884', // straw light
  k: '#241c2c', // cord and boots
  e: '#161114', // eye
}

const WITCH_0: PixelFrame = [
  '................................',
  '................................',
  '...........omho.................',
  '..........oHHhho................',
  '.........oHHHhhho...............',
  '........oHHHHhhhho..............',
  '.......oHHHHHhhhhho.............',
  '......oHHHHHHhhhhhho............',
  '.....oHHHvvvvvvvhhhho...........',
  '...oooooooooooooooooo...........',
  '..oHHHHHHHHHHHHHHHHHHo..........',
  '..ohhhhhhhhhhhhhhhhhho..........',
  '...oooooooooooooooooo...........',
  '......oooooooooo................',
  '.....ogFFFFFFgFFo...............',
  '....oFGeFeFFeGFFFo..............',
  '....oFFFFFmmFFFFFo..............',
  '.....oFFFFFFFFFFo.............o.',
  '......oooooooooo............oo..',
  '.....oCPCCvmCCPCo.........oosso.',
  '....oCPCCCCCCCCPCo......kkkssso.',
  '...oCPCCCCCCCCCCPCo.....kvkssso.',
  '..oCPCCCCCCCCCCCCPCo....kvkssoo.',
  'oooooCCCCCCCCCCCCCooooookkkoooo.',
  'omFFooooooooooooooomFFoBkkkBBBB.',
  'oFFFobbbbbbbbbbbbboFFFobkkkbbbb.',
  'ooooooooooooooooooooooookkkoooo.',
  '........................kkkssso.',
  '..........................ooooo.',
  '..............................o.',
  '................................',
  '................................',
]

const WITCH_1: PixelFrame = [
  '................................',
  '...........omho.................',
  '..........oHHhho................',
  '.........oHHHhhho...............',
  '........oHHHHhhhho..............',
  '.......oHHHHHhhhhho.............',
  '......oHHHHHHhhhhhho............',
  '.....oHHHvvvvvvvhhhho...........',
  '...oooooooooooooooooo...........',
  '..oHHHHHHHHHHHHHHHHHHo..........',
  '..ohhhhhhhhhhhhhhhhhho..........',
  '...oooooooooooooooooo...........',
  '......oooooooooo................',
  '.....ogFFFFFFgFFo...............',
  '....oFGeFeFFeGFFFo..............',
  '....oFFFFFmmFFFFFo..............',
  '.....oFFFFFFFFFFo.............o.',
  '......oooooooooo............ooS.',
  '.....oCPCCvmCCPCo.........oosso.',
  '....oCPCCCCCCCCPCo......kkkssso.',
  '...oCPCCCCCCCCCCPCo.....kvkssso.',
  '..oCPCCCCCCCCCCCCPCo....kvkssoo.',
  'oooooCCCCCCCCCCCCCooooookkkoooo.',
  'omFFooooooooooooooomFFoBkkkBBBB.',
  'oFFFobbbbbbbbbbbbboFFFobkkkbbbb.',
  'ooooooooooooooooooooooookkkoooo.',
  '........................kkkssso.',
  '..........................oooos.',
  '..............................o.',
  '................................',
  '................................',
  '................................',
]

const WITCH_2: PixelFrame = [
  '...........omho.................',
  '..........oHHhho................',
  '.........oHHHhhho...............',
  '........oHHHHhhhho..............',
  '.......oHHHHHhhhhho.............',
  '......oHHHHHHhhhhhho............',
  '.....oHHHvvvvvvvhhhho...........',
  '...oooooooooooooooooo...........',
  '..oHHHHHHHHHHHHHHHHHHo..........',
  '..ohhhhhhhhhhhhhhhhhho..........',
  '...oooooooooooooooooo...........',
  '......oooooooooo................',
  '.....ogFFFFFFgFFo...............',
  '....oFGeFeFFeGFFFo..............',
  '....oFFFFFmmFFFFFo..............',
  '.....oFFFFFFFFFFo.............o.',
  '......oooooooooo............oo..',
  '.....oCPCCvmCCPCo.........oosso.',
  '....oCPCCCCCCCCPCo......kkkssso.',
  '...oCPCCCCCCCCCCPCo.....kvkssso.',
  '..oCPCCCCCCCCCCCCPCo....kvkssoo.',
  'oooooCCCCCCCCCCCCCooooookkkoooo.',
  'omFFooooooooooooooomFFoBkkkBBBB.',
  'oFFFobbbbbbbbbbbbboFFFobkkkbbbb.',
  'ooooooooooooooooooooooookkkoooo.',
  '........................kkkssso.',
  '..........................ooooo.',
  '..............................o.',
  '................................',
  '................................',
  '................................',
  '................................',
]

const WITCH_3: PixelFrame = [
  '................................',
  '...........omho.................',
  '..........oHHhho................',
  '.........oHHHhhho...............',
  '........oHHHHhhhho..............',
  '.......oHHHHHhhhhho.............',
  '......oHHHHHHhhhhhho............',
  '.....oHHHvvvvvvvhhhho...........',
  '...oooooooooooooooooo...........',
  '..oHHHHHHHHHHHHHHHHHHo..........',
  '..ohhhhhhhhhhhhhhhhhho..........',
  '...oooooooooooooooooo...........',
  '......oooooooooo................',
  '.....ogFFFFFFgFFo...............',
  '....oFGeFeFFeGFFFo..............',
  '....oFFFFFmmFFFFFo..............',
  '.....oFFFFFFFFFFo.............o.',
  '......oooooooooo............ooS.',
  '.....oCPCCvmCCPCo.........oosso.',
  '....oCPCCCCCCCCPCo......kkkssso.',
  '...oCPCCCCCCCCCCPCo.....kvkssso.',
  '..oCPCCCCCCCCCCCCPCo....kvkssoo.',
  'oooooCCCCCCCCCCCCCooooookkkoooo.',
  'omFFooooooooooooooomFFoBkkkBBBB.',
  'oFFFobbbbbbbbbbbbboFFFobkkkbbbb.',
  'ooooooooooooooooooooooookkkoooo.',
  '........................kkkssso.',
  '..........................oooos.',
  '..............................o.',
  '................................',
  '................................',
  '................................',
]

const WITCH_4: PixelFrame = [
  '................................',
  '................................',
  '...........omho.................',
  '..........oHHhho................',
  '.........oHHHhhho...............',
  '........oHHHHhhhho..............',
  '.......oHHHHHhhhhho.............',
  '......oHHHHHHhhhhhho............',
  '.....oHHHvvvvvvvhhhho...........',
  '...oooooooooooooooooo...........',
  '..oHHHHHHHHHHHHHHHHHHo..........',
  '..ohhhhhhhhhhhhhhhhhho..........',
  '...oooooooooooooooooo...........',
  '......oooooooooo................',
  '.....ogFFFFFFgFFo...............',
  '....oFGeFeFFeGFFFo..............',
  '....oFFFFFmmFFFFFo..............',
  '.....oFFFFFFFFFFo.............o.',
  '......oooooooooo............oo..',
  '.....oCPCCvmCCPCo.........oosso.',
  '....oCPCCCCCCCCPCo......kkkssso.',
  '...oCPCCCCCCCCCCPCo.....kvkssso.',
  '..oCPCCCCCCCCCCCCPCo....kvkssoo.',
  'oooooCCCCCCCCCCCCCooooookkkoooo.',
  'omFFooooooooooooooomFFoBkkkBBBB.',
  'oFFFobbbbbbbbbbbbboFFFobkkkbbbb.',
  'ooooooooooooooooooooooookkkoooo.',
  '........................kkkssso.',
  '..........................ooooo.',
  '..............................o.',
  '................................',
  '................................',
]

const WITCH_5: PixelFrame = [
  '................................',
  '...........omho.................',
  '..........oHHhho................',
  '.........oHHHhhho...............',
  '........oHHHHhhhho..............',
  '.......oHHHHHhhhhho.............',
  '......oHHHHHHhhhhhho............',
  '.....oHHHvvvvvvvhhhho...........',
  '...oooooooooooooooooo...........',
  '..oHHHHHHHHHHHHHHHHHHo..........',
  '..ohhhhhhhhhhhhhhhhhho..........',
  '...oooooooooooooooooo...........',
  '......oooooooooo................',
  '.....ogFFFFFFgFFo...............',
  '....oFGeFeFFeGFFFo..............',
  '....oFFFFFmmFFFFFo..............',
  '.....oFFFFFFFFFFo.............o.',
  '......oooooooooo............ooS.',
  '.....oCPCCvmCCPCo.........oosso.',
  '....oCPCCCCCCCCPCo......kkkssso.',
  '...oCPCCCCCCCCCCPCo.....kvkssso.',
  '..oCPCCCCCCCCCCCCPCo....kvkssoo.',
  'oooooCCCCCCCCCCCCCooooookkkoooo.',
  'omFFooooooooooooooomFFoBkkkBBBB.',
  'oFFFobbbbbbbbbbbbboFFFobkkkbbbb.',
  'ooooooooooooooooooooooookkkoooo.',
  '........................kkkssso.',
  '..........................oooos.',
  '..............................o.',
  '................................',
  '................................',
  '................................',
]

const DRAGON_PALETTE: PixelPalette = {
  o: '#2a2431', // outline
  G: '#5f9e4a', // scale green
  g: '#3f7a38', // scale shade
  H: '#8fc46a', // scale light
  C: '#e8d9a8', // belly cream
  c: '#c9b47e', // belly shade
  v: '#8a5aa8', // wing membrane
  V: '#6b3f8a', // wing shade
  b: '#4a7a3a', // wing bone
  y: '#f2c14a', // eye amber
  e: '#1d1822', // pupil and smile
  r: '#d9a86e', // horn
  R: '#b07a44', // horn shade
  k: '#241c2c', // claws
  s: '#a8dc7a', // spikes
}

const DRAGON_0: PixelFrame = [
  '................................................',
  '................................................',
  '............................................o...',
  '...........................................o....',
  '............o.....o.......................oo....',
  '............o.....o......................ovo....',
  '...........Ro....Ro.....................ovo.....',
  '...........oro...oro...................ovvo.....',
  '...........oro...oro..................ovvvo.....',
  '...........orroo.oro.................ovvvvo.....',
  '..........oHHHHHoHo.................ovvvvo......',
  '.........oGGGGGGGGGo..............oovvvvvo......',
  '........oGGGGGGGGGGGo............ovvvvvvvo......',
  '.......oGGGGGGGGGGGGGo..........ovvvvvvvvo......',
  '......oGGGGGGGGGGGGGGGo........ovvvvvvvvo.......',
  '......oGGGGGGGGGGGGGGGo.......ovvvvvvvvvo.......',
  '......oGGGyeGGGGGGGGGso..o...ovvvvvvvvvvo.......',
  '.....oGGGGyeGGGGGGGGGsGo.o..osvvvvvvvvvo........',
  '.....oGGGGGGGGGGGGGGGsGo.o.ovsvvvsvvvvvo........',
  '....oGGGGGGGGGGGGGGGGGGo..oGGsvvvsvvvvvo........',
  '...oGGGGGGGGGGGGGGGGHHHHooHHHHHHHsvvvvvo.....o..',
  '...oeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvo.....oo..',
  '..oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvo...o.oo..',
  '...oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGoo..ooo...',
  '...oGeeeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o..oGGo..',
  '....ooooooGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o.oGGGo..',
  '..........oooGGGGGGGGGGGGGGGGGGGGGGGGGo.ooooooo.',
  '.............ooooGGGGGGGGGGGCGGGGGGGGo.oo.......',
  '.................oGGGGGCCCCCCCCCCCGGGo..........',
  '..................ooGGCCCCCCCCCCCCCGGo..........',
  '....................oCCcCCCCCCCCcCCCo...........',
  '.....................oCCCCcCCcCCCCCo............',
  '....................oGgCCCCCCCCCCCgGo...........',
  '....................oGGGGGGoooGGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................okokoko...okokoko...........',
  '................................................',
]

const DRAGON_1: PixelFrame = [
  '................................................',
  '................................................',
  '................................................',
  '................................................',
  '............o.....o.............................',
  '............o.....o.............................',
  '...........Ro....Ro..........................o..',
  '...........oro...oro........................o...',
  '...........oro...oro......................ooo...',
  '...........orroo.oro.....................ovo....',
  '..........oHHHHHoHo....................oovvo....',
  '.........oGGGGGGGGGo..................ovvvvo....',
  '........oGGGGGGGGGGGo...............oovvvvo.....',
  '.......oGGGGGGGGGGGGGo.............ovvvvvvo.....',
  '......oGGGGGGGGGGGGGGGo..........oovvvvvvo......',
  '......oGGGGGGGGGGGGGGGo.........ovvvvvvvvo......',
  '......oGGGyeGGGGGGGGGso..o....oovvvvvvvvvo......',
  '.....oGGGGyeGGGGGGGGGsGo.o...ovvvvvvvvvvo.......',
  '.....oGGGGGGGGGGGGGGGsGo.o.oosvvvsvvvvvvo.......',
  '....oGGGGGGGGGGGGGGGGGGo..oGGsvvvsvvvvvo........',
  '...oGGGGGGGGGGGGGGGGHHHHooHHHHHHHsvvvvvo....oo..',
  '...oeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvvo....oo..',
  '..oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvo...ooGo..',
  '...oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGoo..oGGo..',
  '...oGeeeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o.osGGo..',
  '....ooooooGGGGGGGGGGGGGGGGGGGGGGGGGGGo.ooGGoooo.',
  '..........oooGGGGGGGGGGGGGGGGGGGGGGGGGooooo.....',
  '.............ooooGGGGGGGGGGGCGGGGGGGGGo.........',
  '.................oGGGGGCCCCCCCCCCCGGGo..........',
  '..................ooGGCCCCCCCCCCCCCGGo..........',
  '....................oCCcCCCCCCCCcCCCo...........',
  '.....................oCCCCcCCcCCCCCo............',
  '....................oGgCCCCCCCCCCCgGo...........',
  '....................oGGGGGGoooGGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................okokoko...okokoko...........',
  '................................................',
]

const DRAGON_2: PixelFrame = [
  '................................................',
  '................................................',
  '................................................',
  '................................................',
  '............o.....o.............................',
  '............o.....o.............................',
  '...........Ro....Ro.............................',
  '...........oro...oro............................',
  '...........oro...oro............................',
  '...........orroo.oro............................',
  '..........oHHHHHoHo...........................o.',
  '.........oGGGGGGGGGo........................oo..',
  '........oGGGGGGGGGGGo.....................ooo...',
  '.......oGGGGGGGGGGGGGo..................oovvo...',
  '......oGGGGGGGGGGGGGGGo...............oovvvo....',
  '......oGGGGGGGGGGGGGGGo............ooovvvvvo....',
  '......oGGGyeGGGGGGGGGso..o.......oovvvvvvvo.....',
  '.....oGGGGyeGGGGGGGGGsGo.o...o.oovvvvvvvvvo.....',
  '.....oGGGGGGGGGGGGGGGsGo.o...oovvsvvvvvvvo......',
  '....oGGGGGGGGGGGGGGGGGGo...oosvvvsvvvvvvo...o...',
  '...oGGGGGGGGGGGGGGGGHHHHoooHHHHHHsvvvvvvo...oo..',
  '...oeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvvo...oGo..',
  '..oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvo..oGGo..',
  '...oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGoo.osGGo..',
  '...oGeeeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o.osGooo.',
  '....ooooooGGGGGGGGGGGGGGGGGGGGGGGGGGGo.ooooo....',
  '..........oooGGGGGGGGGGGGGGGGGGGGGGGGGooo.......',
  '.............ooooGGGGGGGGGGGCGGGGGGGGo..........',
  '.................oGGGGGCCCCCCCCCCCGGGo..........',
  '..................ooGGCCCCCCCCCCCCCGGo..........',
  '....................oCCcCCCCCCCCcCCCo...........',
  '.....................oCCCCcCCcCCCCCo............',
  '....................oGgCCCCCCCCCCCgGo...........',
  '....................oGGGGGGoooGGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................okokoko...okokoko...........',
  '................................................',
]

const DRAGON_3: PixelFrame = [
  '................................................',
  '................................................',
  '................................................',
  '................................................',
  '............o.....o.............................',
  '............o.....o.............................',
  '...........Ro....Ro.............................',
  '...........oro...oro............................',
  '...........oro...oro............................',
  '...........orroo.oro............................',
  '..........oHHHHHoHo.............................',
  '.........oGGGGGGGGGo............................',
  '........oGGGGGGGGGGGo...........................',
  '.......oGGGGGGGGGGGGGo..........................',
  '......oGGGGGGGGGGGGGGGo.......................o.',
  '......oGGGGGGGGGGGGGGGo....................ooo..',
  '......oGGGyeGGGGGGGGGso..o.............oooovo...',
  '.....oGGGGyeGGGGGGGGGsGo.o...o.....oooovvvvo....',
  '.....oGGGGGGGGGGGGGGGsGo.o...o..ooovvvvvvvo.....',
  '....oGGGGGGGGGGGGGGGGGGo...oosoovsvvvvvvvvo.....',
  '...oGGGGGGGGGGGGGGGGHHHHoooHHHHHHsvvvvvvvo..oo..',
  '...oeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvvvo...oo..',
  '..oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvo..ooGo..',
  '...oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGoo..oGGo..',
  '...oGeeeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o.osGGo..',
  '....ooooooGGGGGGGGGGGGGGGGGGGGGGGGGGGo.ooGGoooo.',
  '..........oooGGGGGGGGGGGGGGGGGGGGGGGGGooooo.....',
  '.............ooooGGGGGGGGGGGCGGGGGGGGGo.........',
  '.................oGGGGGCCCCCCCCCCCGGGo..........',
  '..................ooGGCCCCCCCCCCCCCGGo..........',
  '....................oCCcCCCCCCCCcCCCo...........',
  '.....................oCCCCcCCcCCCCCo............',
  '....................oGgCCCCCCCCCCCgGo...........',
  '....................oGGGGGGoooGGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................okokoko...okokoko...........',
  '................................................',
]

const DRAGON_4: PixelFrame = [
  '................................................',
  '................................................',
  '................................................',
  '................................................',
  '............o.....o.............................',
  '............o.....o.............................',
  '...........Ro....Ro.............................',
  '...........oro...oro............................',
  '...........oro...oro............................',
  '...........orroo.oro............................',
  '..........oHHHHHoHo..........................o..',
  '.........oGGGGGGGGGo.......................oo...',
  '........oGGGGGGGGGGGo....................oovo...',
  '.......oGGGGGGGGGGGGGo.................oovvo....',
  '......oGGGGGGGGGGGGGGGo..............oovvvvo....',
  '......oGGGGGGGGGGGGGGGo............oovvvvvo.....',
  '......oGGGyeGGGGGGGGGso..o.......oovvvvvvvo.....',
  '.....oGGGGyeGGGGGGGGGsGo.o...o.oovvvvvvvvo......',
  '.....oGGGGGGGGGGGGGGGsGo.o...oovvsvvvvvvvo......',
  '....oGGGGGGGGGGGGGGGGGGo...oosvvvsvvvvvvo.......',
  '...oGGGGGGGGGGGGGGGGHHHHoooHHHHHHsvvvvvvo....o..',
  '...oeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvvo....oo..',
  '..oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvo..o.oo..',
  '...oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGoo..ooo...',
  '...oGeeeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o..oGGo..',
  '....ooooooGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o.oGGGo..',
  '..........oooGGGGGGGGGGGGGGGGGGGGGGGGGo.ooooooo.',
  '.............ooooGGGGGGGGGGGCGGGGGGGGo.oo.......',
  '.................oGGGGGCCCCCCCCCCCGGGo..........',
  '..................ooGGCCCCCCCCCCCCCGGo..........',
  '....................oCCcCCCCCCCCcCCCo...........',
  '.....................oCCCCcCCcCCCCCo............',
  '....................oGgCCCCCCCCCCCgGo...........',
  '....................oGGGGGGoooGGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................okokoko...okokoko...........',
  '................................................',
]

const DRAGON_5: PixelFrame = [
  '................................................',
  '................................................',
  '................................................',
  '................................................',
  '............o.....o.............................',
  '............o.....o.............................',
  '...........Ro....Ro.........................o...',
  '...........oro...oro.......................o....',
  '...........oro...oro......................oo....',
  '...........orroo.oro....................oovo....',
  '..........oHHHHHoHo....................ovvo.....',
  '.........oGGGGGGGGGo.................oovvvo.....',
  '........oGGGGGGGGGGGo...............ovvvvvo.....',
  '.......oGGGGGGGGGGGGGo............oovvvvvo......',
  '......oGGGGGGGGGGGGGGGo..........ovvvvvvvo......',
  '......oGGGGGGGGGGGGGGGo.........ovvvvvvvvo......',
  '......oGGGyeGGGGGGGGGso..o....oovvvvvvvvo.......',
  '.....oGGGGyeGGGGGGGGGsGo.o...ovvvvvvvvvvo.......',
  '.....oGGGGGGGGGGGGGGGsGo.o.oosvvvsvvvvvvo.......',
  '....oGGGGGGGGGGGGGGGGGGo..oGGsvvvsvvvvvo........',
  '...oGGGGGGGGGGGGGGGGHHHHooHHHHHHHsvvvvvo....oo..',
  '...oeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvvvo....oo..',
  '..oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGvo...ooGo..',
  '...oGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGoo..oGGo..',
  '...oGeeeGGGGGGGGGGGGGGGGGGGGGGGGGGGGGo.o.osGGo..',
  '....ooooooGGGGGGGGGGGGGGGGGGGGGGGGGGGo.ooGGoooo.',
  '..........oooGGGGGGGGGGGGGGGGGGGGGGGGGooooo.....',
  '.............ooooGGGGGGGGGGGCGGGGGGGGGo.........',
  '.................oGGGGGCCCCCCCCCCCGGGo..........',
  '..................ooGGCCCCCCCCCCCCCGGo..........',
  '....................oCCcCCCCCCCCcCCCo...........',
  '.....................oCCCCcCCcCCCCCo............',
  '....................oGgCCCCCCCCCCCgGo...........',
  '....................oGGGGGGoooGGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................oGGGGGo...oGGGGGo...........',
  '....................okokoko...okokoko...........',
  '................................................',
]

const CROCODILE_PALETTE: PixelPalette = {
  o: '#2a2431', // outline
  G: '#5f8a4a', // swamp green
  g: '#3f6a38', // scale shade
  H: '#8fbf6a', // snout light
  C: '#d9d0a8', // belly cream
  c: '#b0a878', // belly shade
  y: '#f2c14a', // eye amber
  e: '#1d1822', // pupil and nostril
  w: '#f4ecd8', // teeth
  k: '#241c2c', // claws
  s: '#a8dc7a', // tail spikes
}

const CROCODILE_0: PixelFrame = [
  '........................................',
  '........................................',
  '........................................',
  '...........oo...........................',
  '..........oyeGo.........................',
  '....ooooooGGGGGooooooooooooo............',
  '...oGGGGGGGGGGGGGGGGGGGGGGGooooo........',
  '..oHHHHHHHGGGGGGGGgGGgGGGGGoGGGGo.......',
  '.oeGGGGGGGGGGGGgGGGGGGGGgGGgoGGGGo......',
  '.oGGGGGGGGGGGGGGGGGGGGGGGGGGoGGGo.......',
  '..oGwGwGwGGGGGCCCCCCCCCCCGGoooo.........',
  '...oGGGGGGGGCCCCCCCCCCCCCCo.............',
  '....ooooooooooooooooooooooo.............',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]

const CROCODILE_1: PixelFrame = [
  '........................................',
  '........................................',
  '........................................',
  '...........oo...........................',
  '..........oyeGo.........................',
  '....ooooooGGGGGooooooooooooo............',
  '...oGGGGGGGGGGGGGGGGGGGGGGGo............',
  '..oHHHHHHHGGGGGGGGgGGgGGGGGooooo........',
  '.oeGGGGGGGGGGGGgGGGGGGGGgGGgoGGGGo......',
  '.oGGGGGGGGGGGGGGGGGGGGGGGGGGoGGGGo......',
  '..oGwGwGwGGGGGCCCCCCCCCCCGGoGGGo........',
  '...oGGGGGGGGCCCCCCCCCCCCCCoooo..........',
  '....ooooooooooooooooooooooo.............',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]

const CROCODILE_2: PixelFrame = [
  '........................................',
  '........................................',
  '........................................',
  '...........oo...........................',
  '..........oyeGo.........................',
  '....ooooooGGGGGooooooooooooo............',
  '...oGGGGGGGGGGGGGGGGGGGGGGGo............',
  '..oHHHHHHHGGGGGGGGgGGgGGGGGo............',
  '.oeGGGGGGGGGGGGgGGGGGGGGgGGgooooo.......',
  '.oGGGGGGGGGGGGGGGGGGGGGGGGGGoGGGGo......',
  '..oGwGwGwGGGGGCCCCCCCCCCCGGoGGGGo.......',
  '...oGGGGGGGGCCCCCCCCCCCCCCoGGGo.........',
  '....ooooooooooooooooooooooooooo.........',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]

const CROCODILE_3: PixelFrame = [
  '........................................',
  '........................................',
  '........................................',
  '...........oo...........................',
  '..........oyeGo.........................',
  '....ooooooGGGGGooooooooooooo............',
  '...oGGGGGGGGGGGGGGGGGGGGGGGo............',
  '..oHHHHHHHGGGGGGGGgGGgGGGGGooooo........',
  '.oeGGGGGGGGGGGGgGGGGGGGGgGGgoGGGGo......',
  '.oGGGGGGGGGGGGGGGGGGGGGGGGGGoGGGGo......',
  '..oGwGwGwGGGGGCCCCCCCCCCCGGoGGGo........',
  '...oGGGGGGGGCCCCCCCCCCCCCCoooo..........',
  '....ooooooooooooooooooooooo.............',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]

const BAT_PALETTE: PixelPalette = {
  o: '#2a2431', // outline
  B: '#4a3a5a', // body fur
  b: '#6b5578', // fur light
  W: '#5a3f6b', // wing membrane
  w: '#7a5a8a', // membrane light
  V: '#3a2a48', // wing veins
  y: '#f2c14a', // eye amber
  e: '#1d1822', // pupil
  k: '#2a1f30', // ear inner
}

const BAT_0: PixelFrame = [
  '........................',
  '........................',
  '........oo....oo........',
  '.......oBko..okBo.......',
  '.......oBBBBBBBBo.......',
  '......oBBBBBBBBBBo......',
  '.oo..oBByBBBBByBBo..oo..',
  '.oWo.oBBBBBBBBBBBo.oWo..',
  '.oWWooBBBBBBBBBBBoWWo...',
  '.oWWWWoBBBBBBBBBoWWWWo..',
  '.oWWWWVoBBBBBBBoWVWWWo..',
  '.oWWWVWWoBBBBBoWWWVWWo..',
  '.oWWWWWWWoooooWWWWWWWo..',
  '.oWWWWWWWWWWWWWWWWWWWo..',
  '.oWWWWWWWWWWWWWWWWWWWo..',
  '..ooooooooooooooooooo...',
  '........................',
  '........................',
]

const BAT_1: PixelFrame = [
  '........................',
  '........................',
  '........oo....oo........',
  '.......oBko..okBo.......',
  '.......oBBBBBBBBo.......',
  '......oBBBBBBBBBBo......',
  '...oo.oByeBBBByeBBo.oo..',
  '...oWo.oBBBBBBBBBBBo.oWo',
  '...oWWooBBBBBBBBBBBoWWo.',
  '...oWWWVoBBBBBBBBBoWWWWo',
  '...oWWVWwoBBBBBBBoWWWWWo',
  '....oVWWWWoBBBBBoWVWWWo.',
  '....oWWWWWWoooooWWWWWWo.',
  '.....oWWWWWWWWWWWWWWWo..',
  '......oWWWWWWWWWWWWWo...',
  '.......ooooooooooooo....',
  '........................',
  '........................',
]

const BAT_2: PixelFrame = [
  '........................',
  '........................',
  '........oo....oo........',
  '.......oBko..okBo.......',
  '.......oBBBBBBBBo.......',
  '......oBBBBBBBBBBo......',
  '......oByeBBBByeBBo.....',
  '......oBBBBBBBBBBBo.....',
  '.....oWWoBBBBBBBoWWo....',
  '....oWWVoBBBBBBBoWWWo...',
  '....oWVWwoBBBBBoWVWWo...',
  '....oVWWWWoBBBoWWWVWo...',
  '.....oWWWWWoooWWWWWo....',
  '......oWWWWWWWWWWWo.....',
  '.......oWWWWWWWWWo......',
  '........ooooooooo.......',
  '........................',
  '........................',
]

const BAT_3: PixelFrame = [
  '........................',
  '........................',
  '........oo....oo........',
  '.......oBko..okBo.......',
  '.......oBBBBBBBBo.......',
  '......oBBBBBBBBBBo......',
  '......oByeBBBByeBBo.....',
  '......oBBBBBBBBBBBo.....',
  '.....oWWoBBBBBBBoWWo....',
  '....oWWVoBBBBBBBoWWWo...',
  '....oWVWwoBBBBBoWVWWo...',
  '....oVWWWWoBBBoWWWVWo...',
  '.....oWWWWWoooWWWWWo....',
  '......oWWWWWWWWWWWo.....',
  '.......oWWWWWWWWWo......',
  '........ooooooooo.......',
  '........................',
  '........................',
]

const BAT_4: PixelFrame = [
  '........................',
  '........................',
  '........oo....oo........',
  '.......oBko..okBo.......',
  '.......oBBBBBBBBo.......',
  '......oBBBBBBBBBBo......',
  '...oo.oByeBBBByeBBo.oo..',
  '...oWo.oBBBBBBBBBBBo.oWo',
  '...oWWooBBBBBBBBBBBoWWo.',
  '...oWWWVoBBBBBBBBBoWWWWo',
  '...oWWVWwoBBBBBBBoWWWWWo',
  '....oVWWWWoBBBBBoWVWWWo.',
  '....oWWWWWWoooooWWWWWWo.',
  '.....oWWWWWWWWWWWWWWWo..',
  '......oWWWWWWWWWWWWWo...',
  '.......ooooooooooooo....',
  '........................',
  '........................',
]

const BAT_5: PixelFrame = [
  '........................',
  '........................',
  '........oo....oo........',
  '.......oBko..okBo.......',
  '.......oBBBBBBBBo.......',
  '......oBBBBBBBBBBo......',
  '.oo..oBByBBBBByBBo..oo..',
  '.oWo.oBBBBBBBBBBBo.oWo..',
  '.oWWooBBBBBBBBBBBoWWo...',
  '.oWWWWoBBBBBBBBBoWWWWo..',
  '.oWWWWVoBBBBBBBoWVWWWo..',
  '.oWWWVWWoBBBBBoWWWVWWo..',
  '.oWWWWWWWoooooWWWWWWWo..',
  '.oWWWWWWWWWWWWWWWWWWWo..',
  '.oWWWWWWWWWWWWWWWWWWWo..',
  '..ooooooooooooooooooo...',
  '........................',
  '........................',
]

export const magicCreatureSprites: {
  witch: PixelSprite
  dragon: PixelSprite
  crocodile: PixelSprite
  bat: PixelSprite
} = {
  witch: {
    palette: WITCH_PALETTE,
    frames: [WITCH_0, WITCH_1, WITCH_2, WITCH_3, WITCH_4, WITCH_5],
    frameMs: 140,
  },
  dragon: {
    palette: DRAGON_PALETTE,
    frames: [DRAGON_0, DRAGON_1, DRAGON_2, DRAGON_3, DRAGON_4, DRAGON_5],
    frameMs: 160,
  },
  crocodile: {
    palette: CROCODILE_PALETTE,
    frames: [CROCODILE_0, CROCODILE_1, CROCODILE_2, CROCODILE_3],
    frameMs: 180,
  },
  bat: {
    palette: BAT_PALETTE,
    frames: [BAT_0, BAT_1, BAT_2, BAT_3, BAT_4, BAT_5],
    frameMs: 110,
  }
}
