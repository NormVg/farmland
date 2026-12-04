/**
 * High-resolution player sprite bank for the 2.5D world of Willow Hollow.
 *
 * Conventions (for the renderer):
 * - Named grid `PLAYER_32X40`: every frame is 40 rows of 32 characters. The
 *   renderer anchors the sprite at its base row and centers it horizontally.
 * - `PLAYER_PALETTE` has 22 shared walk colors; `PLAYER_ACTION_PALETTE`
 *   aliases five shades so each action pose uses at most 16 actual colors.
 *   Each character maps to a palette color; `.` is transparent.
 * - The silhouette carries a hard 2px near-black plum outline. Internal
 *   contours (arm seams, leg splits, tunic hem) are 1px so the limbs stay
 *   readable at native size. Light falls from the top left; shade piles
 *   into the bottom right.
 * - Six unique walk frames per direction: contact, down, pass, up, contact,
 *   pass. The pass frames lift the whole upper body by 1px while the planted
 *   foot stays on the ground, and the arms counterswing against the legs.
 * - The `side` sprite faces LEFT; mirror it horizontally for right.
 * - `frameMs` is how long one frame is held before advancing. 130ms matches
 *   `playerWalkAnimation` in `world-animation.ts`, so a full stride is 780ms.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

const PLAYER_PALETTE: PixelPalette = {
  o: '#241f2b', // outline
  j: '#3f2415', // deep hair
  h: '#5e3620', // hair base
  H: '#7d4a2a', // hair light
  i: '#a06a3c', // hair highlight
  s: '#f2c79a', // skin
  S: '#d9a273', // skin shade
  n: '#e8a07a', // cheek blush
  e: '#2b2230', // eye and mouth
  w: '#fff6e6', // eye glint
  m: '#c8922f', // mustard scarf
  M: '#a06f1e', // scarf shade
  l: '#e8b95a', // scarf light
  t: '#d85846', // terracotta tunic
  T: '#b03e30', // tunic shade
  u: '#e8765f', // tunic light
  p: '#4a5a8c', // indigo pants
  P: '#37446b', // pants shade
  b: '#7a4e2e', // leather boots
  B: '#5a3a22', // boot sole
  c: '#a86a3c', // boot highlight
  d: '#6b4226', // belt leather
  g: '#c9a24a', // brass buckle
}

/** One held frame of the walk cycle, in milliseconds. */
const PLAYER_FRAME_MS = 130

/* ------------------------------------------------------------------ */
/* Facing the camera                                                  */
/* ------------------------------------------------------------------ */

/* Contact A: left foot forward, right heel lifting; left arm swings back. */
const PLAYER_DOWN_CONTACT_A: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutTommmotTttttTooutToo....',
  '....ooutTommmooTttttTooutToo....',
  '...ooMMTo.omMmoTttttTo.outToo...',
  '...oossSo.oooooTttttTo.outToo...',
  '...oossSo.outttTttttTo.outToo...',
  '...oooooo.oodddogddddo.outToo...',
  '..........oodgdogddddo.oMMToo...',
  '.........otttttTTtttttoossSoo...',
  '........oooooooooooooooossSoo...',
  '.......oppppPo....oppppoooooo...',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......ooooooo....ooooo.........',
  '......obbbbbbo....obbbbo........',
  '......ocbbbbbBo...ocbbbBo.......',
  '......oBBBBBBo....ooooooo.......',
  '.....ooooooooo..................',
]

/* Down A: weight settles on the left leg, right boot peels off the ground. */
const PLAYER_DOWN_DOWN_A: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutToommmoTttttTooutToo....',
  '....ooutToommmoTttttTooutToo....',
  '...ooMMTo.oomMmottttTo.outToo...',
  '...oossSo.oooooottttTo.outToo...',
  '...oossSo.outttTttttTo.outToo...',
  '...oooooo.oodddogddddo.outToo...',
  '..........oodgdogddddo.oMMToo...',
  '.........otttttTTtttttoossSoo...',
  '........oooooooooooooooossSoo...',
  '.........oppppPo.oppppPoooooo...',
  '.........oppppPo.oppppPo........',
  '.........oppppPo.oppppPo........',
  '.........oppppPo.ooooo..........',
  '.........ooooooo.obbbbo.........',
  '........obbbbbbo.ocbbbBo........',
  '........ocbbbbbBoooooooo........',
  '........oBBBBBBo................',
  '.......ooooooooo................',
]

/* Pass A: right leg swings through, the whole upper body lifts 1px. */
const PLAYER_DOWN_PASS_A: PixelFrame = [
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutTommmotTttttTooutToo....',
  '....ooutTommmooTttttTooutToo....',
  '...ooutTo.omMmoTttttTo.outToo...',
  '...ooutTo.oooooTttttTo.outToo...',
  '...ooMMTo.outttTttttTo.oMMToo...',
  '...oossSo.oodddogddddo.ossSoo...',
  '...oossSo.oodgdogddddo.ossSoo...',
  '...oooooootttttTTtttttooooooo...',
  '........oooooooooooooooo........',
  '........oppppppppppppppo........',
  '.........opppoppppPo............',
  '.........opppoppppPo............',
  '.........opppoppppPo............',
  '.........oppppooooo.............',
  '.........ooooobbbbo.............',
  '........obbbbocbbbBo............',
  '........ocbbooooooo.............',
  '........oBBBBBBo................',
  '.......ooooooooo................',
]

/* Up A: left leg pushes off, right leg reaches forward; arms cross the body. */
const PLAYER_DOWN_UP_A: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutommmottTttttTooutToo....',
  '....ooutommmotoTttttTooutToo....',
  '...ooutToomMmooTttttTo.oMMToo...',
  '...ooutTooooootTttttTo.ossSoo...',
  '...ooutTo.outttTttttTo.ossSoo...',
  '...ooutTo.oodddogddddo.oooooo...',
  '...ooMMTo.oodgdogddddo..........',
  '...oossSootttttTTttttto.........',
  '...oossSoooooooooooooooo........',
  '...oooooooppppoppppPo...........',
  '.........oppppoppppPo...........',
  '.........oppppoppppPo...........',
  '.........oppppoooooo............',
  '.........ooooobbbbbo............',
  '........obbbbocbbbbBo...........',
  '........ocbboooooooo............',
  '........oBBBBBBo................',
  '.......ooooooooo................',
]

/* Contact B: right foot forward, left heel lifting; right arm swings back. */
const PLAYER_DOWN_CONTACT_B: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutTommmotTttttTooutToo....',
  '....ooutTommmooTttttTooutToo....',
  '...ooutTo.omMmoTttttTo.oMMToo...',
  '...ooutTo.oooooTttttTo.ossSoo...',
  '...ooutTo.outttTttttTo.ossSoo...',
  '...ooutTo.oodddogddddo.oooooo...',
  '...ooMMTo.oodgdogddddo..........',
  '...oossSootttttTTttttto.........',
  '...oossSoooooooooooooooo........',
  '...ooooooppppo....oPppppo.......',
  '.......oPppppo....oPppppo.......',
  '.......oPppppo....oPppppo.......',
  '.......oPppppo....oPppppo.......',
  '.........ooooo....ooooooo.......',
  '........obbbbo....obbbbbbo......',
  '.......oBbbbco...oBbbbbbco......',
  '.......ooooooo....oBBBBBBo......',
  '..................ooooooooo.....',
]

/* Pass B: left leg swings through, the whole upper body lifts 1px. */
const PLAYER_DOWN_PASS_B: PixelFrame = [
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutToommmoTttttTooutToo....',
  '....ooutToommmoTttttTooutToo....',
  '...ooutTo.oomMmottttTo.outToo...',
  '...ooutTo.oooooottttTo.outToo...',
  '...ooMMTo.outttTttttTo.oMMToo...',
  '...oossSo.oodddogddddo.ossSoo...',
  '...oossSo.oodgdogddddo.ossSoo...',
  '...oooooootttttTTtttttooooooo...',
  '........oooooooooooooooo........',
  '........oppppppppppppppo........',
  '............oPppppopppo.........',
  '............oPppppopppo.........',
  '............oPppppopppo.........',
  '.............oooooppppo.........',
  '.............obbbbooooo.........',
  '............oBbbbcobbbbo........',
  '.............ooooooobbco........',
  '................oBBBBBBo........',
  '................ooooooooo.......',
]

/* ------------------------------------------------------------------ */
/* Facing away from the camera                                        */
/* ------------------------------------------------------------------ */

/* Contact A: left foot forward, right heel lifting; left arm swings back. */
const PLAYER_UP_CONTACT_A: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHjjHHHiihho.......',
  '.......ohhHHHHHjjHHHHHhho.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmmmo.........',
  '.....oooooooommooommooooooo.....',
  '....ooTTToouommotommoooTTToo....',
  '....ooutToouommotommoooutToo....',
  '....ooutToouommotommoooutToo....',
  '...ooutTo.ouommotommoo.oMMToo...',
  '...ooutTo.ouooootooooo.ossSoo...',
  '...ooutTo.outttTttttTo.ossSoo...',
  '...ooutTo.oddddddddddo.oooooo...',
  '...ooMMTo.oddddddddddo..........',
  '...oossSootttttTTttttto.........',
  '...oossSoooooooooooooooo........',
  '...ooooooppppo....oPppppo.......',
  '.......oPppppo....oPppppo.......',
  '.......oPppppo....oPppppo.......',
  '.......oPppppo....oPppppo.......',
  '.........ooooo....ooooooo.......',
  '........obbbbo....obbbbbbo......',
  '.......oBbbbco...oBbbbbbco......',
  '.......ooooooo....oBBBBBBo......',
  '..................ooooooooo.....',
]

/* Down A: weight settles on the left leg, right boot peels off the ground. */
const PLAYER_UP_DOWN_A: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHjjHHHiihho.......',
  '.......ohhHHHHHjjHHHHHhho.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmmmo.........',
  '.....ooooooooommooommoooooo.....',
  '....ooTTTooutommotommooTTToo....',
  '....ooutTooutommotommooutToo....',
  '....ooutTooutommotommooutToo....',
  '...ooutTo.outommotommo.oMMToo...',
  '...ooutTo.outooootoooo.ossSoo...',
  '...ooutTo.outttTttttTo.ossSoo...',
  '...ooutTo.oddddddddddo.oooooo...',
  '...ooMMTo.oddddddddddo..........',
  '...oossSootttttTTttttto.........',
  '...oossSoooooooooooooooo........',
  '...ooooooPppppo.oPppppo.........',
  '........oPppppo.oPppppo.........',
  '........oPppppo.oPppppo.........',
  '..........ooooo.oPppppo.........',
  '.........obbbbo.ooooooo.........',
  '........oBbbbco.obbbbbbo........',
  '........ooooooooBbbbbbco........',
  '................oBBBBBBo........',
  '................ooooooooo.......',
]

/* Pass A: right leg swings through, the whole upper body lifts 1px. */
const PLAYER_UP_PASS_A: PixelFrame = [
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHjjHHHiihho.......',
  '.......ohhHHHHHjjHHHHHhho.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmmmo.........',
  '.....oooooooommooommooooooo.....',
  '....ooTTToouommotommoooTTToo....',
  '....ooutToouommotommoooutToo....',
  '....ooutToouommotommoooutToo....',
  '...ooutTo.ouommotommoo.outToo...',
  '...ooutTo.ouooootooooo.outToo...',
  '...ooMMTo.outttTttttTo.oMMToo...',
  '...oossSo.oddddddddddo.ossSoo...',
  '...oossSo.oddddddddddo.ossSoo...',
  '...oooooootttttTTtttttooooooo...',
  '........oooooooooooooooo........',
  '........oppppppppppppppo........',
  '............oPppppopppo.........',
  '............oPppppopppo.........',
  '............oPppppopppo.........',
  '.............oooooppppo.........',
  '.............obbbbooooo.........',
  '............oBbbbcobbbbo........',
  '.............ooooooobbco........',
  '................oBBBBBBo........',
  '................ooooooooo.......',
]

/* Up A: left leg pushes off, right leg reaches forward; arms cross the body. */
const PLAYER_UP_UP_A: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHjjHHHiihho.......',
  '.......ohhHHHHHjjHHHHHhho.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmmmo.........',
  '.....ooooooommooommoooooooo.....',
  '....ooTTTooommoTommoTooTTToo....',
  '....ooutTooommoTommoTooutToo....',
  '....ooutTooommoTommoTooutToo....',
  '...ooMMTo.oommoTommoTo.outToo...',
  '...oossSo.oooooTooooTo.outToo...',
  '...oossSo.outttTttttTo.outToo...',
  '...oooooo.oddddddddddo.outToo...',
  '..........oddddddddddo.oMMToo...',
  '.........otttttTTtttttoossSoo...',
  '........oooooooooooooooossSoo...',
  '...........oPppppoppppooooooo...',
  '...........oPppppoppppo.........',
  '...........oPppppoppppo.........',
  '............ooooooppppo.........',
  '............obbbbbooooo.........',
  '...........oBbbbbcobbbbo........',
  '............oooooooobbco........',
  '................oBBBBBBo........',
  '................ooooooooo.......',
]

/* Contact B: right foot forward, left heel lifts; right arm swings back. */
const PLAYER_UP_CONTACT_B: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHjjHHHiihho.......',
  '.......ohhHHHHHjjHHHHHhho.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmmmo.........',
  '.....oooooooommooommooooooo.....',
  '....ooTTToouommotommoooTTToo....',
  '....ooutToouommotommoooutToo....',
  '....ooutToouommotommoooutToo....',
  '...ooMMTo.ouommotommoo.outToo...',
  '...oossSo.ouooootooooo.outToo...',
  '...oossSo.outttTttttTo.outToo...',
  '...oooooo.oddddddddddo.outToo...',
  '..........oddddddddddo.oMMToo...',
  '.........otttttTTtttttoossSoo...',
  '........oooooooooooooooossSoo...',
  '.......oppppPo....oppppoooooo...',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......ooooooo....ooooo.........',
  '......obbbbbbo....obbbbo........',
  '......ocbbbbbBo...ocbbbBo.......',
  '......oBBBBBBo....ooooooo.......',
  '.....ooooooooo..................',
]

/* Pass B: left leg swings through, the whole upper body lifts 1px. */
const PLAYER_UP_PASS_B: PixelFrame = [
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHjjHHHiihho.......',
  '.......ohhHHHHHjjHHHHHhho.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.......ojjhhhhhjjhhhhhjjo.......',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmmmo.........',
  '.....ooooooooommooommoooooo.....',
  '....ooTTTooutommotommooTTToo....',
  '....ooutTooutommotommooutToo....',
  '....ooutTooutommotommooutToo....',
  '...ooutTo.outommotommo.outToo...',
  '...ooutTo.outooootoooo.outToo...',
  '...ooMMTo.outttTttttTo.oMMToo...',
  '...oossSo.oddddddddddo.ossSoo...',
  '...oossSo.oddddddddddo.ossSoo...',
  '...oooooootttttTTtttttooooooo...',
  '........oooooooooooooooo........',
  '........oppppppppppppppo........',
  '.........opppoppppPo............',
  '.........opppoppppPo............',
  '.........opppoppppPo............',
  '.........oppppooooo.............',
  '.........ooooobbbbo.............',
  '........obbbbocbbbBo............',
  '........ocbbooooooo.............',
  '........oBBBBBBo................',
  '.......ooooooooo................',
]

/* ------------------------------------------------------------------ */
/* Facing left (mirror for right)                                     */
/* ------------------------------------------------------------------ */

/* Contact A: near leg strides forward, far leg trails; near arm swings back. */
const PLAYER_SIDE_CONTACT_A: PixelFrame = [
  '................................',
  '................................',
  '............ohho................',
  '..........oooooooooo............',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '......oohhhhhhhhhhhhhhhhoo......',
  '......ohhhhiiHHHHhhhhhhhho......',
  '.....ohhhhiiHHHHHHjhhhhhho......',
  '.....ohhhhHHHHHHHHjhhhhjjo......',
  '.....ohhjjhhhhhhhhjhhhhjjo......',
  '.....ohhsssssssshhjhhhhjjo......',
  '....ohossswessssshjhhhhhho......',
  '....ohossseesssSShjhhhhhho......',
  '....ohhhseessssshhjhhhhhho......',
  '....ohhhsssssssshhjhhhhhho......',
  '.....ohhhsssssshhhhhhhhhho......',
  '.........ommmmmmmmmmo...........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmommMo........',
  '......oooooooooooooommMooo......',
  '........ouooTTToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........outooutToTtommMo........',
  '........outooutToTtooooo........',
  '........outooMMToTttttTo........',
  '........oggoossSoddddo..........',
  '........oggoossSoddddo..........',
  '.......otttoooooottttttto.......',
  '......oooooooooooooooooooo......',
  '......ooppppppPppoPBPPPoo.......',
  '......opppppPPpppoPPBPPPo.......',
  '......oppppPppppooPPPBPPo.......',
  '......opppPppppooPPPPPBPo.......',
  '......ooooooooooooooooooo.......',
  '......obbbbbbo...ooBBBBBBo......',
  '.....ocbbbbBBo....oBBBBBBBo.....',
  '.....oBBBBBBBo....oBBBBBBBo.....',
  '.....ooooooooo....ooooooooo.....',
]

/* Down A: near leg plants, far heel peels off the ground. */
const PLAYER_SIDE_DOWN_A: PixelFrame = [
  '................................',
  '................................',
  '............ohho................',
  '..........oooooooooo............',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '......oohhhhhhhhhhhhhhhhoo......',
  '......ohhhhiiHHHHhhhhhhhho......',
  '.....ohhhhiiHHHHHHjhhhhhho......',
  '.....ohhhhHHHHHHHHjhhhhjjo......',
  '.....ohhjjhhhhhhhhjhhhhjjo......',
  '.....ohhsssssssshhjhhhhjjo......',
  '....ohossswessssshjhhhhhho......',
  '....ohossseesssSShjhhhhhho......',
  '....ohhhseessssshhjhhhhhho......',
  '....ohhhsssssssshhjhhhhhho......',
  '.....ohhhsssssshhhhhhhhhho......',
  '.........ommmmmmmmmmo...........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmommMo.......',
  '......ooooooooooooooommMoo......',
  '........ouooTTToTTttommMo.......',
  '........ouooutToTTttommMo.......',
  '........ouooutToTTttommMo.......',
  '........outooutToTttommMo.......',
  '........outooutToTttooooo.......',
  '........outooMMToTttttTo........',
  '........oggoossSoddddo..........',
  '........oggoossSoddddo..........',
  '.......otttoooooottttttto.......',
  '......oooooooooooooooooooo......',
  '.......oopppppPppoPBPPPoo.......',
  '.......opppppPpppoPPBPPPo.......',
  '.......oppppPpppooPPPBPPo.......',
  '.......opppPpppooPPPPPBPo.......',
  '.......opoooooooooooooooo.......',
  '.......oobbbbbbo.ooBBBBBBo......',
  '.......ocbbbbBBo..oBBBBBBBo.....',
  '.......oBBBBBBBo..oBBBBBBBo.....',
  '.......ooooooooo................',
]

/* Pass A: far leg swings through under the body, the upper body lifts 1px. */
const PLAYER_SIDE_PASS_A: PixelFrame = [
  '................................',
  '............ohho................',
  '..........oooooooooo............',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '......oohhhhhhhhhhhhhhhhoo......',
  '......ohhhhiiHHHHhhhhhhhho......',
  '.....ohhhhiiHHHHHHjhhhhhho......',
  '.....ohhhhHHHHHHHHjhhhhjjo......',
  '.....ohhjjhhhhhhhhjhhhhjjo......',
  '.....ohhsssssssshhjhhhhjjo......',
  '....ohossswessssshjhhhhhho......',
  '....ohossseesssSShjhhhhhho......',
  '....ohhhseessssshhjhhhhhho......',
  '....ohhhsssssssshhjhhhhhho......',
  '.....ohhhsssssshhhhhhhhhho......',
  '.........ommmmmmmmmmo...........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmommMo........',
  '......oooooooooooooommMooo......',
  '........ouooTTToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........ouooutToTTtooooo........',
  '........ouooMMToTTttttTo........',
  '........ogoossSodddddo..........',
  '........ogoossSodddddo..........',
  '.......ottooooootttttttto.......',
  '......oooooooooooooooooooo......',
  '..........oppppPpoBPPo..........',
  '..........oppppPpoPBPo..........',
  '..........opppPppooooo..........',
  '..........opppPppoBBBBo.........',
  '..........opppPpooBBBBo.........',
  '..........opooooooBBBBo.........',
  '..........oobbbbbbooo...........',
  '..........ocbbbbBBo.............',
  '..........oBBBBBBBo.............',
  '..........ooooooooo.............',
]

/* Up A: near leg pushes off, far leg reaches forward; near arm swings forward. */
const PLAYER_SIDE_UP_A: PixelFrame = [
  '................................',
  '................................',
  '............ohho................',
  '..........oooooooooo............',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '......oohhhhhhhhhhhhhhhhoo......',
  '......ohhhhiiHHHHhhhhhhhho......',
  '.....ohhhhiiHHHHHHjhhhhhho......',
  '.....ohhhhHHHHHHHHjhhhhjjo......',
  '.....ohhjjhhhhhhhhjhhhhjjo......',
  '.....ohhsssssssshhjhhhhjjo......',
  '....ohossswessssshjhhhhhho......',
  '....ohossseesssSShjhhhhhho......',
  '....ohhhseessssshhjhhhhhho......',
  '....ohhhsssssssshhjhhhhhho......',
  '.....ohhhsssssshhhhhhhhhho......',
  '.........ommmmmmmmmmo...........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMommMo.........',
  '......ooooooooooooommMoooo......',
  '........ouooTTToTTommMoo........',
  '........ouooutToTTommMoo........',
  '........ouooutToTTommMoo........',
  '........oooutTotTTommMoo........',
  '........oooutTotTToooooo........',
  '........oooMMTotTTttttTo........',
  '........ooossSoddddddo..........',
  '........ooossSoddddddo..........',
  '.......otoooooottttttttto.......',
  '......oooooooooooooooooooo......',
  '.......oopppppPppoPPo...........',
  '.......opppppPpppoooo...........',
  '.......oppppPpppooBBo...........',
  '.......opppPpppooBBBo...........',
  '.......opoooooooBBBBo...........',
  '.......oobbbbbboooo.............',
  '.......ocbbbbBBo................',
  '.......oBBBBBBBo................',
  '.......ooooooooo................',
]

/* Contact B: near leg trails, far leg strides forward; near arm swings forward. */
const PLAYER_SIDE_CONTACT_B: PixelFrame = [
  '................................',
  '................................',
  '............ohho................',
  '..........oooooooooo............',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '......oohhhhhhhhhhhhhhhhoo......',
  '......ohhhhiiHHHHhhhhhhhho......',
  '.....ohhhhiiHHHHHHjhhhhhho......',
  '.....ohhhhHHHHHHHHjhhhhjjo......',
  '.....ohhjjhhhhhhhhjhhhhjjo......',
  '.....ohhsssssssshhjhhhhjjo......',
  '....ohossswessssshjhhhhhho......',
  '....ohossseesssSShjhhhhhho......',
  '....ohhhseessssshhjhhhhhho......',
  '....ohhhsssssssshhjhhhhhho......',
  '.....ohhhsssssshhhhhhhhhho......',
  '.........ommmmmmmmmmo...........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmommMo........',
  '......oooooooooooooommMooo......',
  '........ouooTTToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........ouooutToTTtommMo........',
  '........oooutTotTTtommMo........',
  '........oooutTotTTtooooo........',
  '........oooMMTotTTttttTo........',
  '........ooossSoddddddo..........',
  '........ooossSoddddddo..........',
  '.......otoooooottttttttto.......',
  '......oooooooooooooooooooo......',
  '.........oooppppPppppoo.........',
  '.........oPopppppPPpppo.........',
  '.........oPooppppppPppo.........',
  '.........oPPooppppppPpo.........',
  '.........oooooooooooooo.........',
  '.........oBBBBBoobbbbbbo........',
  '........oBBBBBBBoBBbbbbco.......',
  '........oBBBBBBBoBBBBBBBo.......',
  '........ooooooooooooooooo.......',
]

/* Pass B: near leg swings through under the body, the upper body lifts 1px. */
const PLAYER_SIDE_PASS_B: PixelFrame = [
  '................................',
  '............ohho................',
  '..........oooooooooo............',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '......oohhhhhhhhhhhhhhhhoo......',
  '......ohhhhiiHHHHhhhhhhhho......',
  '.....ohhhhiiHHHHHHjhhhhhho......',
  '.....ohhhhHHHHHHHHjhhhhjjo......',
  '.....ohhjjhhhhhhhhjhhhhjjo......',
  '.....ohhsssssssshhjhhhhjjo......',
  '....ohossswessssshjhhhhhho......',
  '....ohossseesssSShjhhhhhho......',
  '....ohhhseessssshhjhhhhhho......',
  '....ohhhsssssssshhjhhhhhho......',
  '.....ohhhsssssshhhhhhhhhho......',
  '.........ommmmmmmmmmo...........',
  '........ollmmmmmmmmmmmmo........',
  '.........ommmmMMMMmmommMo.......',
  '......ooooooooooooooommMoo......',
  '........ouooTTToTTttommMo.......',
  '........ouooutToTTttommMo.......',
  '........ouooutToTTttommMo.......',
  '........ouooutToTTttommMo.......',
  '........ouooutToTTttooooo.......',
  '........ouooMMToTTttttTo........',
  '........ogoossSodddddo..........',
  '........ogoossSodddddo..........',
  '.......ottooooootttttttto.......',
  '......oooooooooooooooooooo......',
  '...........opppPpppooo..........',
  '...........oppppPppppo..........',
  '...........oppppoooooo..........',
  '...........oopppobbbbbbo........',
  '............ooppoBBbbbbco.......',
  '.............oopoBBBBBBBo.......',
  '.............ooooooooo..........',
  '.............oBBBBBBBo..........',
  '.............oBBBBBBBo..........',
  '.............ooooooooo..........',
]

/* ------------------------------------------------------------------ */
/* Held action poses: bend toward the target and reach with both arms. */
/* ------------------------------------------------------------------ */

const PLAYER_DOWN_ACTION: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjssssssssssssjjo.......',
  '.......ojjsswessssewssjjo.......',
  '.......ojjsseesssseessjjo.......',
  '.......ojjssnnssSSssnnssjjo.....',
  '.......ojjssssseesssssjjo.......',
  '.........oossssSSssssoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '........ommmommmmmmo............',
  '........oMMMooMMMMo.............',
  '....ooutTommmotTttttTooutToo....',
  '....ooutTommmooTttttTooutToo....',
  '...ooMMTo.omMmoTttttTo.outToo...',
  '...oossSo.oooooTttttTo.outToo...',
  '...oossSo.outttTttttTo.outToo...',
  '...oooooo.outttTTttttTooutToo...',
  '..........ottttTTtttttoossSoo...',
  '.........otttttTTtttttoossSoo...',
  '........oooooooooooooooossSoo...',
  '.......oppppPo....oppppoooooo...',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......ooooooo....ooooo.........',
  '......obbbbbbo....obbbbo........',
  '......ocbbbbbBo...ocbbbBo.......',
  '......oBBBBBBo...oBBBBBBo.......',
  '.....ooooooooo...oooooooo.......',
]

const PLAYER_UP_ACTION: PixelFrame = [
  '................................',
  '................................',
  '.............ohho...............',
  '...........oooooooooo...........',
  '.........oohhhhhhhhhhoo.........',
  '........oohhhhhhhhhhhhoo........',
  '.......oohhhhhhhhhhhhhhoo.......',
  '.......ohhHHhhhhhhhhHHhho.......',
  '.......ohhiiHHHHHHHHiihho.......',
  '.......ohhHHHHHHHHHHHHhho.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '.......ojjhhhhhhhhhhhhjjo.......',
  '........ojjhhhhhhhhhhjjo........',
  '.........oohhhhhhhhhhoo.........',
  '..........ommmmmmmmmmo..........',
  '........ollmmmmmmmmmmmmo........',
  '........ommmomMMMMmmmmo.........',
  '....ooutTommmomMMMMoTttttToo....',
  '...ooutTo.ommmomMMMo.TttttToo...',
  '...oossSo.ommmomMMMo.TttttToo...',
  '...oossSo.ommmomMMMo.TttttToo...',
  '...oooooo.ommmomMMMo.TttttToo...',
  '..........ommmomMMMo.TttttTo....',
  '..........ommmomMMMo.TttttTo....',
  '..........ommmomMMMo.TttttTo....',
  '..........ommmomMMMo.TttttTo....',
  '..........ommmomMMMo.TttttTo....',
  '.........otttttTTttttto.........',
  '........ooooooooooooooo.........',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......oppppPo....oppppPo.......',
  '.......ooooooo....ooooooo.......',
  '......obbbbbbo....obbbbo........',
  '......ocbbbbbBo...ocbbbBo.......',
  '......oBBBBBBo...oBBBBBBo.......',
  '.....ooooooooo...oooooooo.......',
]

const PLAYER_SIDE_ACTION: PixelFrame = [
  '................................',
  '................................',
  '..........ohho..................',
  '........oooooooooo..............',
  '......oohhhhhhhhhhhhoo..........',
  '.....oohhhhhhhhhhhhhhoo.........',
  '....oohhhhhhhhhhhhhhhhoo........',
  '....ohhhhiiHHHHhhhhhhhho........',
  '...ohhhhiiHHHHHHjhhhhhho........',
  '...ohhhhHHHHHHHHjhhhhjjo........',
  '...ohhjjhhhhhhhhjhhhhjjo........',
  '...ohhsssssssshhjhhhhjjo........',
  '..ohossswessssshjhhhhhho........',
  '..ohossseesssSShjhhhhhho........',
  '..ohhhseessssshhjhhhhhho........',
  '..ohhhsssssssshhjhhhhhho........',
  '...ohhhsssssshhhhhhhhhho........',
  '.......ommmmmmmmmmo.............',
  '......ollmmmmmmmmmmmmo..........',
  '.....oommmmMMMMmommMo...........',
  '....oossooTTToTTtommMo..........',
  '...oossSoooutToTTtommMo.........',
  '..oossSo..ooutToTTtommMo........',
  '..ooooo...oooutTotTTtommMo......',
  '..........oooutTotTTtooooo......',
  '..........oooMMTotTTttttTo......',
  '..........ooossSoddddddo........',
  '..........ooossSoddddddo........',
  '.........otoooooottttttttto.....',
  '........oooooooooooooooooooo....',
  '.........oooppppPppppoo.........',
  '.........oPopppppPPpppo.........',
  '.........oPooppppppPppo.........',
  '.........oPPooppppppPpo.........',
  '.........oooooooooooooo.........',
  '.........oBBBBBoobbbbbbo........',
  '........oBBBBBBBoBBbbbbco.......',
  '........oBBBBBBBoBBBBBBBo.......',
  '........ooooooooooooooooo.......',
  '........ooooooooooooooooo.......',
]

/** Aliased action shades keep the held poses within their 16-color budget. */
const PLAYER_ACTION_PALETTE: PixelPalette = {
  ...PLAYER_PALETTE,
  j: '#5e3620',
  n: '#d9a273',
  l: '#c8922f',
  u: '#d85846',
  c: '#7a4e2e',
}

/** The six held action silhouettes available in every authored direction. */
export type PlayerActionPose =
  | 'reach-out'
  | 'bend-low'
  | 'raise-hand'
  | 'pull-back'
  | 'stir-circle'
  | 'stand-neutral'

type ActionDirection = 'down' | 'up' | 'side'
/** Action frames are painted in place, so their rows stay mutable. */
type PixelSpriteFrame = string[]
type ActionFrameBank = Record<PlayerActionPose, PixelSpriteFrame>
type ActionSpriteBank = Record<PlayerActionPose, PixelSprite>

function cloneActionFrame(frame: readonly string[]): PixelSpriteFrame {
  return frame.map((row) => row)
}

function paintActionPixel(frame: PixelSpriteFrame, x: number, y: number, color: string): void {
  if (x < 0 || x >= 32 || y < 0 || y >= 40) return
  const row = frame[y]
  if (row === undefined) return
  frame[y] = `${row.slice(0, x)}${color}${row.slice(x + 1)}`
}

function clearActionArm(frame: PixelSpriteFrame, armX: number): void {
  for (let y = 12; y <= 23; y++) {
    for (let x = armX - 1; x <= armX + 6; x++) paintActionPixel(frame, x, y, '.')
  }
}

function paintActionLine(
  frame: PixelSpriteFrame,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string
): void {
  const steps = Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY))
  for (let step = 0; step <= steps; step++) {
    const progress = steps === 0 ? 0 : step / steps
    const x = Math.round(fromX + (toX - fromX) * progress)
    const y = Math.round(fromY + (toY - fromY) * progress)
    paintActionPixel(frame, x, y, color)
    paintActionPixel(frame, x + 1, y, color)
  }
}

/** Lower the head, torso and arms while leaving the feet planted. */
function bendActionFrame(frame: readonly string[]): PixelSpriteFrame {
  const bent = cloneActionFrame(frame)
  for (let y = 4; y <= 22; y++) bent[y] = '.'.repeat(32)
  for (let y = 4; y <= 22; y++) {
    const row = frame[y]
    if (row === undefined) continue
    for (let x = 0; x < 32; x++) {
      const color = row[x]
      if (color !== undefined && color !== '.') paintActionPixel(bent, x, y + 3, color)
    }
  }
  return bent
}

/**
 * Build distinct poses from the untouched standing and reach grids. Keeping
 * the head, palette and 32x40 footprint shared makes the action read as the
 * same character rather than a second art set.
 */
function makeActionFrames(
  neutral: readonly string[],
  reach: readonly string[],
  armX: number
): ActionFrameBank {
  const raiseHand = cloneActionFrame(neutral)
  clearActionArm(raiseHand, armX)
  paintActionLine(raiseHand, armX, 15, armX + 1, 11, 's')
  paintActionLine(raiseHand, armX + 1, 10, armX + 3, 6, 'h')
  paintActionPixel(raiseHand, armX + 3, 5, 'H')

  const pullBack = cloneActionFrame(neutral)
  clearActionArm(pullBack, armX)
  paintActionLine(pullBack, armX, 16, armX + 2, 13, 's')
  paintActionLine(pullBack, armX + 2, 13, armX + 4, 15, 'h')
  paintActionPixel(pullBack, armX + 4, 14, 'H')

  const stirCircle = cloneActionFrame(neutral)
  clearActionArm(stirCircle, armX)
  paintActionLine(stirCircle, armX, 15, armX + 2, 18, 's')
  paintActionLine(stirCircle, armX + 2, 18, armX + 4, 20, 'h')
  paintActionPixel(stirCircle, armX + 4, 19, 'H')
  for (let y = 21; y <= 25; y++) paintActionPixel(stirCircle, armX + 5, y, 'w')

  return {
    'reach-out': cloneActionFrame(reach),
    'bend-low': bendActionFrame(reach),
    'raise-hand': raiseHand,
    'pull-back': pullBack,
    'stir-circle': stirCircle,
    'stand-neutral': cloneActionFrame(neutral)
  }
}

function makeActionSprites(frames: ActionFrameBank): ActionSpriteBank {
  return {
    'reach-out': { palette: PLAYER_ACTION_PALETTE, frames: [frames['reach-out']], frameMs: PLAYER_FRAME_MS },
    'bend-low': { palette: PLAYER_ACTION_PALETTE, frames: [frames['bend-low']], frameMs: PLAYER_FRAME_MS },
    'raise-hand': { palette: PLAYER_ACTION_PALETTE, frames: [frames['raise-hand']], frameMs: PLAYER_FRAME_MS },
    'pull-back': { palette: PLAYER_ACTION_PALETTE, frames: [frames['pull-back']], frameMs: PLAYER_FRAME_MS },
    'stir-circle': { palette: PLAYER_ACTION_PALETTE, frames: [frames['stir-circle']], frameMs: PLAYER_FRAME_MS },
    'stand-neutral': { palette: PLAYER_ACTION_PALETTE, frames: [frames['stand-neutral']], frameMs: PLAYER_FRAME_MS }
  }
}

const PLAYER_DOWN_ACTIONS = makeActionFrames(PLAYER_DOWN_CONTACT_A, PLAYER_DOWN_ACTION, 20)
const PLAYER_UP_ACTIONS = makeActionFrames(PLAYER_UP_CONTACT_A, PLAYER_UP_ACTION, 20)
const PLAYER_SIDE_ACTIONS = makeActionFrames(PLAYER_SIDE_CONTACT_A, PLAYER_SIDE_ACTION, 19)

/** Six poses per direction; every frame remains on the original 32x40 grid. */
export const playerActionSprites: Record<ActionDirection, ActionSpriteBank> = {
  down: makeActionSprites(PLAYER_DOWN_ACTIONS),
  up: makeActionSprites(PLAYER_UP_ACTIONS),
  side: makeActionSprites(PLAYER_SIDE_ACTIONS)
}

export const playerSpriteSet: { down: PixelSprite; up: PixelSprite; side: PixelSprite } = {
  down: {
    palette: PLAYER_PALETTE,
    frames: [
      PLAYER_DOWN_CONTACT_A,
      PLAYER_DOWN_DOWN_A,
      PLAYER_DOWN_PASS_A,
      PLAYER_DOWN_UP_A,
      PLAYER_DOWN_CONTACT_B,
      PLAYER_DOWN_PASS_B,
    ],
    frameMs: PLAYER_FRAME_MS,
  },
  up: {
    palette: PLAYER_PALETTE,
    frames: [
      PLAYER_UP_CONTACT_A,
      PLAYER_UP_DOWN_A,
      PLAYER_UP_PASS_A,
      PLAYER_UP_UP_A,
      PLAYER_UP_CONTACT_B,
      PLAYER_UP_PASS_B,
    ],
    frameMs: PLAYER_FRAME_MS,
  },
  side: {
    palette: PLAYER_PALETTE,
    frames: [
      PLAYER_SIDE_CONTACT_A,
      PLAYER_SIDE_DOWN_A,
      PLAYER_SIDE_PASS_A,
      PLAYER_SIDE_UP_A,
      PLAYER_SIDE_CONTACT_B,
      PLAYER_SIDE_PASS_B,
    ],
    frameMs: PLAYER_FRAME_MS,
  },
}
