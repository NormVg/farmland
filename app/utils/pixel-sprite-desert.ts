/**
 * Desert props and creatures for the Golden Dunes.
 *
 * Five sprites, each authored as a literal pixel grid:
 *
 * - `cactus`  32x32, 9-color palette, warm sand and cactus green. A round
 *   saguaro with two raised arms, vertical ribs, pale spines, and a pink
 *   bloom on the crown.
 * - `palm`    32x32, 11-color palette, warm sand and palm green. A leaning
 *   trunk with ring bands, seven broad fronds, and a three-coconut cluster.
 *   Two sway frames shift the outer fronds while the trunk stays planted.
 * - `tent`    64x64, 16-color palette, cream and terracotta canvas. A striped
 *   A-frame with a shaded side panel, a rolled flap, a lantern, a ridge pole,
 *   and guy ropes.
 * - `bones`   32x32, 10-color palette, sun-bleached bone and sand. A horned
 *   skull beside a ribcage, with a wavy sand shadow and pebbles.
 * - `scarab`  32x32, 12-color palette, gold and lapis. A domed beetle with a
 *   lapis seam and shoulder spots, four frames of tripod-gait walking.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in that sprite's own palette; '.' is
 *   transparent.
 * - The bank shares one near-black plum outline (#2a2431), light from the
 *   top-left, and shade piling into the bottom-right.
 * - `frameMs` is how long one frame is held before advancing. The cactus,
 *   tent, and bones are static at 1000ms; the palm sways at 900ms; the scarab
 *   walks at 140ms.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Cactus                                                             */
/* ------------------------------------------------------------------ */

const CACTUS_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  G: '#9ccf6e', // sunlit cactus
  g: '#74a94f', // cactus base
  d: '#4f7d38', // cactus shade
  D: '#3a5c2c', // deep rib groove
  s: '#f2e6b8', // pale spine
  f: '#e8798a', // flower petal
  F: '#f4a6b0', // flower light
  y: '#f2c94c', // flower center
}

/** 32x32 round saguaro: ribbed trunk, two arms, spines, pink crown bloom. */
const CACTUS: PixelFrame = [
  '.............o...o..............',
  '............ofo.ofo.............',
  '............ofFoFfo.............',
  '.............ofyfo..............',
  '............ofFyFfo.............',
  '.............sfyfs..............',
  '..............ooo...............',
  '............ooGGdoo.............',
  '...........oGGGgdGgo....o.......',
  '...........oGdGgdGgo...ogo......',
  '......o...oGgdGgdGgdo.oGGdo.....',
  '.....ogo...ogdGgdGgdo..oGdos....',
  '....oGGdo..ogdDgdGDdos.oGdo.....',
  '.....oGdo.sogdDgdGDdo..oGdo.....',
  '.....oGdo..ogdDgdGDdo..oGdo.....',
  '....soGdo..ogdDgdGDdGooGGdo.....',
  '.....oGdo..ogdDgdGDdGGGGGdos....',
  '.....oGdo..ogdDgdGDdGddGGdo.....',
  '.....oGddooGgdDgdGDdGoooooo.....',
  '.....oGddGsGgdDgdGDdo...........',
  '....soGddddGgdDgdGDdos..........',
  '.....ooooooGgdDgdGDdo...........',
  '...........ogdDgdGDdo...........',
  '...........ogdDgdGDdo...........',
  '...........ogdDgdGDdo...........',
  '.........s.ogdDgdGDdo...........',
  '...........ogdDgdGDdo.s.........',
  '...........ogdDgdGDdo...........',
  '...........ogdDgdGDdo...........',
  '...........ogdDgdGDdo...........',
  '...........oooooooooo...........',
  '................................',
]

/* ------------------------------------------------------------------ */
/* Palm                                                               */
/* ------------------------------------------------------------------ */

const PALM_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  T: '#d9b07a', // trunk light
  t: '#b8894f', // trunk base
  d: '#8a6038', // trunk shade
  k: '#5e3f24', // trunk ring
  G: '#8fc45e', // frond light
  g: '#6a9e45', // frond base
  D: '#3f6b34', // frond shade
  C: '#c98a4a', // coconut light
  c: '#9a6034', // coconut base
  w: '#f2e6b8', // pale leaflet tip
}

/** 32x32 leaning palm, calm frame: broad fronds and a coconut cluster. */
const PALM_CALM: PixelFrame = [
  '......w.....................w...',
  '.....woooo..............oooo....',
  '......ogggo.............ogggo...',
  '.......ogggo...........ogggo....',
  '.......oggggo.........oggggo....',
  '........oggggo.......oggggo.....',
  '.........oggggo.....oggggo......',
  '........oGGGGGGo..ooGGGGo.......',
  '.....ooogggggggDoogggggggooo....',
  '..oooggggooooggggGgggGooooggooo.',
  '.oggggooo....oGGGGGGGo....oooggo',
  '.oggoo......oGGTkkoGGGo......ogo',
  'wooo......oogogkko.ooggooo....oo',
  '........ooggCCoDotoo.oogggoo...w',
  '......oogggocccCCoto...oggggoo..',
  '.....oggggooococccoo....ogggggo.',
  '....oggggo...oCocoto.....oggggo.',
  '....ogggo...occcoto.......ogggo.',
  '....oooo.....ocokko.......oooo..',
  '...w.........oottto...........w.',
  '.............otttto.............',
  '.............okkkko.............',
  '............otttto..............',
  '............otttto..............',
  '............okkkko..............',
  '............otttto..............',
  '............otttto..............',
  '............okkkko..............',
  '...........otttto...............',
  '...........otttto...............',
  '...........oooooo...............',
  '................................',
]

/** 32x32 leaning palm, breeze frame: the outer fronds shift one pixel. */
const PALM_BREEZE: PixelFrame = [
  '.....w......................w...',
  '.....woooo................oooo..',
  '.....ogggo...............ogggo..',
  '......ogggo.............ogggo...',
  '......oggggo...........oggggo...',
  '.......oggggo.........oggggo....',
  '........oggggo.......oggggo.....',
  '........oGGGGGo...oooGGGGo......',
  '.....ooogggggggo.oggggggggoo....',
  '.oooogggooooogggoGggggooooogoooo',
  'oggggooo.....oGGGGGGGo.....ooogo',
  'oggoo.......oGGTkkoGGGo.......oo',
  'ooo.......oogogkko.ooogooo.....o',
  '.......oooggCCototoo..ooggooo...',
  '.....ooggggocccCCoto....oggggoo.',
  '....oggggoo.ococccoo.....ogggggo',
  '...oggggo....oCocoto......oggggo',
  '...ogggo....occcoto........ogggo',
  '...oooo......ocokko........oooo.',
  '.............oottto.............',
  '.............otttto.............',
  '.............okkkko.............',
  '............otttto..............',
  '............otttto..............',
  '............okkkko..............',
  '............otttto..............',
  '............otttto..............',
  '............okkkko..............',
  '...........otttto...............',
  '...........otttto...............',
  '...........oooooo...............',
  '................................',
]

/* ------------------------------------------------------------------ */
/* Tent                                                               */
/* ------------------------------------------------------------------ */

const TENT_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  C: '#f4e4c0', // canvas light
  c: '#e0c9a0', // canvas base
  e: '#c9ad80', // canvas shade
  E: '#a88a60', // canvas deep
  R: '#d97a5a', // stripe light
  r: '#c05a3e', // stripe base
  d: '#96402e', // stripe shade
  D: '#7a3226', // stripe deep
  n: '#3a2a28', // opening dark
  N: '#241a18', // opening deep
  w: '#e8d9b0', // rope
  k: '#6a4226', // pole wood
  K: '#8a5a34', // pole light
  y: '#f2c94c', // lantern glow
  Y: '#ffe9b3', // lantern core
}

/** 64x64 striped A-frame tent: rolled flap, lantern, pole, guy ropes. */
const TENT: PixelFrame = [
  '................................................................',
  '.........................KKKK...................................',
  '..........................Kko...................................',
  '..........................Kko...................................',
  '..........................Kko...................................',
  '..........................Kko...................................',
  '..........................Kko...................................',
  '..........................Kko...................................',
  '..........................odDo..................................',
  '..........................odDo..................................',
  '.........................oRdcDo.................................',
  '.........................oRdcDEo................................',
  '........................oRRdccDEo...............................',
  '........................oRRdccDeEo..............................',
  '.......................oRRRdcccDeEo.............................',
  '.......................oRRRdcccDeEo.............................',
  '......................oRRRRdccccDeDo............................',
  '......................oRRRRdccccDedDo...........................',
  '.....................oRRRRRdcccccDddDo..........................',
  '.....................oRRRRRdcccccDdddDo.........................',
  '....................oeRRRRRdccccceDdddDo........................',
  '....................oeRRRRRdccccceDdddDo........................',
  '...................oCeRRRRRdcccccerDdddDo.......................',
  '...................oCeRRRRRdcccccerDddddEo......................',
  '..................oCCeRRRRRdcccccerrDdddeEo.....................',
  '..................oCCeRRRRRdcccccerrDdddeeEo....................',
  '.................oooooooooooooooooooooddeeeEo...................',
  '...............ooCCCCCCCCCwwwCCCCCCCCCCoeeeEo...................',
  '..............oCeCCCCCCCCCwwwCCCCCCCCCeCoeeeEo..................',
  '..............occeccccccccwwwcccccccceccoeeeeEo.................',
  '..............ocececccccccwwwcccccccececoeeeeeDo................',
  '...............oeeeeeeeeeewwweeeeeeeeeeoeeeeeedDo...............',
  '..............odCooooooooowwwooooooooordDeeeeedDo...............',
  '..............odCCCCCeRRoNNwNNoccerrrrrdDeeeeeddDo..............',
  '.............oRdCCCCCeRRoNwwwNoccerrrrrdcDeeeedddDo.............',
  '.............oRdCCCCCeRRonnwnnoccerrrrrdcDeeeeddddDo............',
  '............oRRdCCCCCeRonnnwnnnocerrrrrdccDeeedddddDo...........',
  '............oRRdCCCCCeRonooooonocerrrrrdccDeeeddddddEo..........',
  '...........oRRRdCCCCCeonnoYYyonnoerrrrrdcccDeeddddddEo..........',
  '...........oRRRdCCCCCeonnoyyyonnoerrrrrdcccDeeddddddeEo.........',
  '..........oRRRRdCCCCCeonnoyyyonnoerrrrrdccccDeddddddeeEo........',
  '..........oRRRRdCCCCConnnokkkonnnorrrrrdccccDeddddddeeeEo.......',
  '.........oRRRRRdCCCCConnnnnnnnnnnorrrrrdcccccDddddddeeeeEo......',
  '.........oRRRRRdCCCConnnnnnnnnnnnnorrrrdcccccDddddddeeeeeEo.....',
  '........oeRRRRRdCCCConnnnnnnnnnnnnorrrrdccccceDdddddeeeeeEo.....',
  '........oeRRRRRdCCCConnnnnnnnnnnnnorrrrdccccceDdddddeeeeeeDo....',
  '.......oCeRRRRRdCCConnnnnnnnnnnnnnnorrrdcccccerDddddeeeeeedDo...',
  '.......oCeRRRRRdCCConnnnnnnnnnnnnnnorrrdcccccerDddddeeeeeedDo...',
  '......oCCeRRRRRdCCConnnnnnnnnnnnnnnorrrdcccccerrDdddeeeeeeDo....',
  '......oCCeRRRRRdCConnnnnnnnnnnnnnnnnorrdcccccerrDdddeeeeeeDo....',
  '.....owCCeRRRRRdCConnnnnnnnnnnnnnnnnorrdcccccerrrDwdeeeeeeDo....',
  '.....wCCCeRRRRRdCConnnnnnnnnnnnnnnnnorrdcccccerrrDdweeeeeEo.....',
  '....owCCCeRRRRRdConnnnnnnnnnnnnnnnnnnordcccccerrrrDdweeeeEo.....',
  '....wCCCCeRRRRRdConnnnnnnnnnnnnnnnnnnordcccccerrrrDdewweeEo.....',
  '...owCCCCeRRRRRdoncccccccccccccccccccnodcccccerrrrrDeeewEo......',
  '...woooooooooooooooooooooooooooooooooooooooooooooooooooowo......',
  '...w.....................................................w......',
  '..w.......................................................w.....',
  '..w........................................................ww...',
  '.w...........................................................w..',
  '.w............................................................w.',
  '.kK..........................................................Kk.',
  '.k............................................................k.',
  '................................................................',
]

/* ------------------------------------------------------------------ */
/* Bones                                                              */
/* ------------------------------------------------------------------ */

const BONES_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  B: '#f4ead2', // bone light
  b: '#ddcba6', // bone base
  d: '#b8a47c', // bone shade
  k: '#8a7654', // bone dark
  w: '#fffaf0', // tooth highlight
  c: '#a08a62', // hairline crack
  s: '#ecd9a0', // sand highlight
  S: '#d9bf7d', // sand shadow
  p: '#b89a58', // pebble
}

/** 32x32 sun-bleached skull and ribcage on a wavy sand shadow. */
const BONES: PixelFrame = [
  '................................',
  '................................',
  '...o...........o................',
  '..o.............o...............',
  '..o.............o...............',
  '.oo..............oo.............',
  '.oo..............oo.............',
  '.obo............obo.............',
  '..oo.....o......oo..............',
  '..obo.ooobooo..oboo..o..o..o....',
  '...oboBBBBbcboobo.oooBooBooBo...',
  '....oBbBbbbbcbbo.oBBBBBBBBBBBo..',
  '....obbbbbbbbbo.obBkbBkbBkbBkbo.',
  '...obkokbbbkokbobbBkbBkbBkbBkbo.',
  '....okkkbbbkkko.oBkbBkbBkbBkbbo.',
  '....obbbbbbbbbo.oBkbBkbBkbBkbbo.',
  '.....obbbbbbdo..oBkbBkbBkbBkbbo.',
  '......obbbbbo...obBkbBkbBkBkbbo.',
  '.......obkko....obBkbBkbBkBkbbo.',
  '.......obkko.....oBkbBkbBkBkbo..',
  '........obo.......oBkBkbBkBko...',
  '........obo........okbBkBkbo....',
  '........obo.........okBkbbo.....',
  '........ooo..........ooooo......',
  '................................',
  '................................',
  '.....s.........s....s.........s.',
  '....SSSS..s.SSSS....SSSS.s..SSS.',
  '..SS....SSSp....SSSS....SpSS....',
  '....p.............p.............',
  '................................',
  '................................',
]

/* ------------------------------------------------------------------ */
/* Scarab                                                             */
/* ------------------------------------------------------------------ */

const SCARAB_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  G: '#f2c94c', // gold light
  g: '#d9a62e', // gold base
  d: '#a87a1e', // gold shade
  D: '#7a5614', // gold deep
  L: '#6a8fe0', // lapis light
  l: '#3a5aa8', // lapis base
  b: '#2a3f7a', // lapis deep
  e: '#1a1418', // eye
  k: '#4a3a2a', // leg dark
  K: '#6a5236', // leg light
  w: '#fff2b0', // shell glint
}

/** 32x32 gold-and-lapis scarab, walk frame 0: front-left lead. */
const SCARAB_0: PixelFrame = [
  '................................',
  '..........o...........o.........',
  '...........o.........o..........',
  '............o.......o...........',
  '.............o..o..o............',
  '..............oodoo.............',
  '.............oedddeo............',
  '..............odddo.............',
  '............ooggdggoo...........',
  '..o.......ooggggdggggoo.........',
  '...o......ogggggdgggggo.........',
  '....ooo..oggggggdggggggo........',
  '....ookoo.owggggbgggggo.........',
  '......ookoGGggglblggggo.oo......',
  '........okGGGGgLblgggo..okoo....',
  '........oGGGGGGLblggggo..ookoo..',
  '.........oGGGGglblgggggo...ooo..',
  '.........ogGggglblgggggo......o.',
  '..oooooookgLlgglblgggLlgooooooo.',
  '....oooookgllgglblgggllgoooooko.',
  '.........oggggglblgddddo.....o..',
  '.........oggggglblddddddo..ooo..',
  '.........oggggglbbdddddddookoo..',
  '........okogggglbbddddddkkoo....',
  '......ooko.oggglblgdddodoo......',
  '....ookoo...oooobooooo.o........',
  '...oooo.........o.....o.........',
  '..o.............................',
  '................................',
  '................................',
  '................................',
  '................................',
]

/** 32x32 gold-and-lapis scarab, walk frame 1: neutral brace. */
const SCARAB_1: PixelFrame = [
  '................................',
  '...........o.........o..........',
  '............o.......o...........',
  '.............o.....o............',
  '.............o..o..o............',
  '..............oodoo.............',
  '.............oedddeo............',
  '..............odddo.............',
  '............ooggdggoo...........',
  '..........ooggggdggggoo.........',
  '..........ogggggdgggggo.........',
  '.........oggggggdggggggo........',
  '..........owggggbgggggo.........',
  '..ooooooooGGggglblggggo.ooooooo.',
  '....ooookkGGGGgLblgggo..oooooo..',
  '........oGGGGGGLblggggo.........',
  '.........oGGGGglblgggggo........',
  '.........ogGggglblgggggo........',
  '..oooooookgLlgglblgggLlgooooooo.',
  '....oooookgllgglblgggllgoooooo..',
  '.........oggggglblgddddo........',
  '.........oggggglblddddddo.......',
  '.........oggggglbbdddddddo......',
  '..oooooookogggglbbddddddkkooooo.',
  '....oooooo.oggglblgdddodoooooo..',
  '............oooobooooo.o........',
  '................o.....o.........',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
]

/** 32x32 gold-and-lapis scarab, walk frame 2: front-right lead. */
const SCARAB_2: PixelFrame = [
  '................................',
  '..........o...........o.........',
  '...........o.........o..........',
  '............o.......o...........',
  '.............o..o..o............',
  '..............oodoo.............',
  '.............oedddeo............',
  '..............odddo.............',
  '............ooggdggoo...........',
  '..........ooggggdggggoo.......o.',
  '..........ogggggdgggggo......o..',
  '.........oggggggdggggggo...ooo..',
  '..........owggggbgggggo..ookoo..',
  '........ooGGggglblggggo.okoo....',
  '......ookkGGGGgLblgggo..oo......',
  '....ookooGGGGGGLblggggo.........',
  '...oooo..oGGGGglblgggggo........',
  '..o......ogGggglblgggggo........',
  '..oooooookgLlgglblgggLlgooooooo.',
  '..o.oooookgllgglblgggllgoooooo..',
  '...o.....oggggglblgddddo........',
  '....ooo..oggggglblddddddo.......',
  '....ookoogggggglbbdddddddo......',
  '......ookkogggglbbddddddko......',
  '........oo.oggglblgdddodokoo....',
  '............oooobooooo.o.ookoo..',
  '................o.....o....ooo..',
  '..............................o.',
  '................................',
  '................................',
  '................................',
  '................................',
]

/** 32x32 gold-and-lapis scarab, walk frame 3: neutral brace, antennae raised. */
const SCARAB_3: PixelFrame = [
  '................................',
  '..........o...........o.........',
  '...........o.........o..........',
  '............o.......o...........',
  '.............o..o..o............',
  '..............oodoo.............',
  '.............oedddeo............',
  '..............odddo.............',
  '............ooggdggoo...........',
  '..........ooggggdggggoo.........',
  '..........ogggggdgggggo.........',
  '.........oggggggdggggggo........',
  '..........owggggbgggggo.........',
  '..ooooooooGGggglblggggo.ooooooo.',
  '....ooookkGGGGgLblgggo..oooooo..',
  '........oGGGGGGLblggggo.........',
  '.........oGGGGglblgggggo........',
  '.........ogGggglblgggggo........',
  '..oooooookgLlgglblgggLlgooooooo.',
  '....oooookgllgglblgggllgoooooo..',
  '.........oggggglblgddddo........',
  '.........oggggglblddddddo.......',
  '.........oggggglbbdddddddo......',
  '..oooooookogggglbbddddddkkooooo.',
  '....oooooo.oggglblgdddodoooooo..',
  '............oooobooooo.o........',
  '................o.....o.........',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
]

/* ------------------------------------------------------------------ */
/* Bank                                                               */
/* ------------------------------------------------------------------ */

export const desertSprites: {
  cactus: PixelSprite
  palm: PixelSprite
  tent: PixelSprite
  bones: PixelSprite
  scarab: PixelSprite
} = {
  cactus: { palette: CACTUS_PALETTE, frames: [CACTUS], frameMs: 1000 },
  palm: { palette: PALM_PALETTE, frames: [PALM_CALM, PALM_BREEZE], frameMs: 900 },
  tent: { palette: TENT_PALETTE, frames: [TENT], frameMs: 1000 },
  bones: { palette: BONES_PALETTE, frames: [BONES], frameMs: 1000 },
  scarab: {
    palette: SCARAB_PALETTE,
    frames: [SCARAB_0, SCARAB_1, SCARAB_2, SCARAB_3],
    frameMs: 140
  }
}
