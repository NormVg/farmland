/**
 * Mountain-band sprites for the southern range.
 *
 * Four sprites, each authored at native pixel resolution:
 *
 * - `mineEntrance` 64x64 (2x2 footprint), one frame. A timbered adit cut
 *   into a blue-grey rock face: a heavy lintel, two posts on stone
 *   footings, a dark opening with a hanging gold lantern, and a rail
 *   running out over sleepers.
 * - `gemVein` 32x32, two sparkle frames. A gold crystal cluster in a
 *   blue-grey rock face; the second frame adds a star glint at the tall
 *   crystal's tip.
 * - `mountainShrine` 64x64 (2x2 footprint), two sway frames. A little
 *   bell shrine under a tiled roof, with a gold bell, prayer flags on a
 *   line, a stone plinth, and a front step. The second frame sways the
 *   bell and flags one pixel right.
 * - `cairn` 32x32, one frame. Three stacked trail stones with a gold
 *   lichen fleck and a soft contact shadow.
 *
 * Palette: 14 colors, one blue-grey mountain-stone family with timber and
 * warm gold accents. Light falls from the top left; the shared outline is
 * near-black #2a2431.
 *
 * Conventions:
 * - Every frame is a grid of rows; every row is exactly the frame width.
 * - Each character maps to a color in `MOUNTAIN_PALETTE`; '.' is
 *   transparent.
 * - `frameMs` is how long one frame is held before advancing.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

const MOUNTAIN_PALETTE: PixelPalette = {
  o: '#2a2431', // shared outline
  w: '#c8d2de', // stone bright edge
  S: '#a8b2c2', // stone light
  s: '#8a94a6', // stone base
  d: '#6a7486', // stone shade
  D: '#4e5666', // stone deep
  k: '#343a46', // crevice and contact shadow
  n: '#1a1e26', // adit dark
  T: '#b07a4a', // timber light
  t: '#8a5a34', // timber base
  u: '#5e3c22', // timber shade
  Y: '#ffe9b3', // gold bright
  y: '#ffd98c', // gold glow
  a: '#d9a44a', // gold amber
}

/** 64x64 timbered adit: heavy lintel, dark opening, hanging lantern, and a rail running out. */
const MINE_ENTRANCE: PixelFrame = [
  '................................................................',
  '............................oooooooo............................',
  '........................ooooksdddsssoooo........................',
  '....................oooodddsssssssssssssoooo....................',
  '................oooossssdddsssssssssssssssddoooo................',
  '............oooossssssssdddsssssssssssssssdddsssoooo............',
  '.........ooossSsssssssssssssssdddssssSssssssssssssssooo.........',
  '.......oosssssssssssksssssssssdddssssssssssssssssSsssssoo.......',
  '.....ookssssskssssssssssssssSsdddssssssssssssssssssssssssoo.....',
  '....osssssssssssssssssssssssssssssssssssksssssssssssssskssso....',
  '...ossskSssssssssssssssssssssssSsssssssssssssssssssksssssssso...',
  '..osssssSssssssksssssssssssssssSssssssssssssssssssssssskssssso..',
  '.osssssskSsssssdkdsssdddssssSsddddddssssssssssssssssssssssssso..',
  '.osssssskssssssddksssdddssssssddddddssssssssssssssssssksssssso..',
  '.osssssskssssssdddsssdddssssssddddddssSsssssssssssssssssssssSo..',
  '..osssssksssssssskssssssdddssssssssssskdddsssssssssssSsskdddso..',
  '..osssssksssssssssssssssdddssssssssssssdddsssssssssssssssdddso..',
  '..osssssssssssssssSssskkdddkssssssssSssdddsssssssssssssssdddso..',
  '..ossssssssssssssssssdddsssssssssssssssssssskssSsssdkdssssssdo..',
  '.osssssssssssssssSkssdddsssssssssssssssssssssssssssddkssssssdo..',
  '.osssssssssSssssoooooooooooooooooooooooooooooooosssdddksssssdo..',
  '.ossssdddsssddddoTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTosssddddkdddddo..',
  '.ossksdddsssddddottTTTTTTTTTTTTTTTTTTTTTTTTTTttosssddddddddddo..',
  '.ossssdddsssddddottttttttttttttttttttttttttttttosssddddddddddo..',
  '..ossssssdddssssouuuuuuuuuuuuuuuuuuuuuuuuuuuuuuosksdddssSsssdo..',
  '..ossssssdddssksoooooooooooooooooooooooooooooooosssdddssssssdo..',
  '..ossskskdddssssssooooonnnnnnnnnknnnnnnnnooooosssssdddssssssddo.',
  '..osssssksssdddsssoTtuonnnnnnnnnknnnnnnnnoTtuosssssssssssssssso.',
  '..osssssssssdddsssoTtuonnnnnnnnnknnnnnnnnoTtuoSssssssssskssssso.',
  '..osssssssssdddsssoTtuonnnnnnnnnknnnnnnnnoTtuossssssssssssssso..',
  '..ossssssdddsssdddoTtuonnnnnnkoooooknnnnnoTtuossdddsssysssssso..',
  '..ossssssdddsssdddoTtuonnnnnnkoYYyoknnnnnoTtuoksdddsssssssssso..',
  '..oskssssdaysssdddoTtuonnnnnnkoYyyoknnnnnoTtuossdddsssssssssso..',
  '..osssssssssdkdsssoTtuonnnnnnkoyyaoknnnnnoTtuoddsssssssssdddso..',
  '..osssssssssdddsssoTtuonnnnnnnoaaaonnnnnnoTtuoddsssksssssdddso..',
  '..osssssssssdddsssoTtuonnnnnnnooooonnnnnnoTtuoddsssssssssdddso..',
  '..ossssssSssssssssoTtuonnnnnnnnkkknnnnnnnoTtuosssssdddsssssssso.',
  '..osssssssssksssssoTtuonnnnnnnnnnnnnnnnnnoTtuoSssssdddsssssssso.',
  '..osssssssssssssssoTtuooooooooooooooooooooTtuosSsssdddsssssssso.',
  '..ossssssdddsssdddoTtuonTTTTTTTTTTTTTTTTnoTtuoksdddssssssssssso.',
  '..ossssssdddsssdddoTtuonttttttttttttttttnoTtuossdddksssksssssso.',
  '..ossssssdddsssdddoTtuooooooooooooooooooooTtuossdddsssssssssso..',
  '..osssssssssssssssoTtuonnoTtnnnnnnnnoTtnnoTtuossssssssssssssso..',
  '..ossssssSssssssssoTtuonnoTtnnnnnnnnoTtnnoTtuossssssssssssssso..',
  '.ossskssssssksssssoTtuonnoTtknnnnnnnoTtnnoTtuossksssasssskssso..',
  '.osssssssdddskssssoTtuonnoTtnnnnnnnnoTtnkoTtuoddsssssssssdddso..',
  '.osssksssdddskkkssoTtuonnoTtknknknnnoTtnnoTtuoddsssssskssdddso..',
  '..osksssSdddssssssoTtuoknoTtnnnnnnnnoTtnnoTtuoddSssssssssdddso..',
  '..ossssksdddssssssoTtuokkoTtkkkkkkkkoTtkkoTtuossssksssdddsssdo..',
  '..osSssssdddssskssoTtuokkoTtkkkkkkkkoTtkkoTtuossssssssdddsssdo..',
  '..oSsssssdddssssssoTtuokkoTtkkkkkkkkoTtkkoTtuosssSskssdddsssdo..',
  '..osssssssssssssssoTtuokkoTtkkkkkkkkoTtkkoTtuosSsssssssssdddso..',
  '..ossssyssSsssssssoTtuokkoTtkkkkkkkkoTtkkoTtuoSssssssssssdkdso..',
  '..osssssssssssssssoTtuokkoookkkkkkkkoookkoTtuossSssssssssdddso..',
  '..osssssssssssksssoTtuooTTTTwSTTTTSsTTTTooTtuoddsssdddskssssso..',
  '..ossssssSssssssssoooooottttwSttttSsttttooooooddsssdddssssssso..',
  '..osssssssssssssssoSSSooDTTTwSTTTTSsTTTDooSSSoddSssdddssssssso..',
  '..odddssssssssssssosssooDtttwSttttSstttDoosssossssssssssssssso..',
  '..odddssssssssssssodddooDkDkwSDkDDSsDDDDoodddosssssssssssSssso..',
  '..odddsssssssssssssssssoDTTTwSTTTTSsTTTDosssssssssssSsssssssso..',
  '..oddddddssssssssssssskoDtttwSttttSstttDossssssssSsSssssssssso..',
  '..okdddddssssssssssssssoDDkDwSDDDDSsDDDDosssssssssssssssssssSo..',
  '..oddddddssssssssssssssoDTTTwSTTTTSsTTTkosssssssssssssssssssso..',
  '..oooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo..',
]

/** 32x32 gem vein, calm frame: gold crystals in a blue-grey rock face. */
const GEM_VEIN_CALM: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '..........oooooooooooo..........',
  '........oossssssssssSsoo........',
  '......oossswssssksssssssoo......',
  '.....osssssossSssssssssssso.....',
  '....osSssSoYosssssssssssssso....',
  '...osssssoYYyoskssSssSsssssso...',
  '...osssSoYYyyyossssssssSsssso...',
  '...oskssoYYyyyossssssssssssso...',
  '...ossssoYyayyosssossssssssso...',
  '...ossssoYyaayodkoYosdddsSsSo...',
  '...ossssoYyaayodoYYyodddsssso...',
  '...osssssoaaaosdoYyyodddsskso...',
  '...oSsssssooosssoYyyosssdddso...',
  '...oskosssssssssoYaaosssdddso...',
  '...osoYossssssssoaaaosssdddso...',
  '...osoYyosssssSssooosdddsskso...',
  '...okoYyossssssssSsssdddsssso...',
  '...osoaaossssssssssssdddsssso...',
  '...ossoodsssddddddsssdddsssso...',
  '...osSdddsssddddddsssdddassso...',
  '...ossdddsssddkdddsssdddsssso...',
  '...osssssdddsssssssssssksssso...',
  '...osssssdddsssssssssssskssso...',
  '...osssyskddsssssssssssskksso...',
  '...ossssssssdddssssssssssksso...',
  '...ossssssssdddsskssssSssssso...',
  '...ossssssssdddksssssssssssso...',
  '...osSssSdddsssdddsssssssssSo...',
  '....oooooooooooooooooooooooo....',
]

/** 32x32 gem vein, sparkle frame: a star glint at the tall crystal tip. */
const GEM_VEIN_SPARKLE: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '..........oooooooooooo..........',
  '........ooYwYsssssssSsoo........',
  '......oosssYssssksssssssoo......',
  '.....osssssossSssssssssssso.....',
  '....osSssSoYosssssssssssssso....',
  '...osssssoYYyoskssSssSsssssso...',
  '...osssSoYYyyyossswssssSsssso...',
  '...oskssoYYyyyossssssssssssso...',
  '...ossssoYyayyosssossssssssso...',
  '...ossssoYyaayodkoYosdddsSsSo...',
  '...ossssoYyaayodoYYyodddsssso...',
  '...osssssoaaaosdoYyyodddsskso...',
  '...oSsssssooosssoYyyosssdddso...',
  '...oskosssssssssoYaaosssdddso...',
  '...osoYossssssssoaaaosssdddso...',
  '...osoYyosssssSssooosdddsskso...',
  '...okoYyossssssssSsssdddsssso...',
  '...osoaaossssssssssssdddsssso...',
  '...ossoodsssddddddsssdddsssso...',
  '...osSdddsssddddddsssdddassso...',
  '...ossdddsssddkdddsssdddsssso...',
  '...osssssdddsssssssssssksssso...',
  '...osssssdddsssssssssssskssso...',
  '...osssyskddsssssssssssskksso...',
  '...ossssssssdddssssssssssksso...',
  '...ossssssssdddsskssssSssssso...',
  '...ossssssssdddksssssssssssso...',
  '...osSssSdddsssdddsssssssssSo...',
  '....oooooooooooooooooooooooo....',
]

/** 64x64 mountain shrine, calm frame: tiled roof, gold bell, prayer flags, stone plinth. */
const MOUNTAIN_SHRINE_CALM: PixelFrame = [
  '................................................................',
  '..............................oooo..............................',
  '..............................oYYo..............................',
  '..............................oaao..............................',
  '........................oooooowwwwoooooo........................',
  '........................oSSSSSSSSSSSSSSo........................',
  '........................osssssssssssssso........................',
  '.........................osssssdddDddDo.........................',
  '........................osssssdsddddDddo........................',
  '.......................odddddddSDDDDDDDDo.......................',
  '......................oSSdSSSSSdsssssDssso......................',
  '.....................ossdsssSsdsdDddDdddddo.....................',
  '....................ossdsSsSSdssdDdDdddddDdo....................',
  '...................oddddddddddddDDDDDDDDDDDDo...................',
  '..................oSSSSSdSSSSSdSssssDsssssDsso..................',
  '.................osssssdssssSdssdddDdddDdDddddo.................',
  '................osssssdsssssdssSddDdDdddDddDddDo................',
  '...............oddddddddddddddddDDDDDDDDDDDDDDDDo...............',
  '..............oSSdSSSSSdSSSSSdSSsssDsssssDssssDDso..............',
  '.............ossdSssssdsssssdsssddDdddDdDdddddDdddo.............',
  '............ossdsssssdsssssdssssdDdddddDdDdddDdddddo............',
  '...........oddddddddddddddddddddDDDDDDDDDDDDDDDDDDDDo...........',
  '..........oSSSSSdSSSSSdSSSSSdSSSssDsssssDssssDDsssssDo..........',
  '.........osssssdsssssdsssssdssssdDdddDdDdddddDdddddDddo.........',
  '..ooo...osssssdsssssdsssssdsssssDdddddDdddddDdddddDddddo...ooo..',
  '..oSSo.oddddddddddddddddddddddSdDDDDDDDDDDDDDDDDDDDDDDDDo.oddo..',
  '...oSSoSSdSSSSSdSSSSSdSSSSSdSSSSsDsssssDsssssDsssssDsssssoddo...',
  '....oSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSo....',
  '.....okksssssssssssssssssssssssssssssssssssssssssssssssskko.....',
  '......ooookDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDooooo......',
  '..........oYYYooooooooooooooooooooooooooooooooooookko...........',
  '..........oyookkkkTTTTTTTTTTTTTTTTTTTTTTTTTTTTkkkkyyyo..........',
  '..........oo.oooookkkkkkooooooooooooooookkkkkkooooyao...........',
  '..........o...ooooonyyyykkkkkkkkkkkkkkkkYYYYnoooooao............',
  '..............oTtuonyaannnnnnnnknnnnnnnnYyynnoTtuoo.............',
  '..............oTtuonaannnnnnnnnknnnnnnnnyynnnoTtuo..............',
  '..............oTtuonannnnnnnnoooonnnnnnnynnnnoTtuo..............',
  '..............oTtuonnnnnnnnnoYYyyonnnnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnnoYYYyyyonnnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnnoYyyyyyonnnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnoYYYyyyyyonnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnoYyyyyyyyonnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnoYYYYyyyyyyonnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnoYyyyyyyyyyonnnnnnnnoTtuo..............',
  '..............oTtuonnnnnoaaaaaaaaaaaaonnnnnnnoTtuo..............',
  '..............oTtuonnknnoaaaaaaaaaaaaonnknnknoTtuo..............',
  '..............oTtuonnnknnnnkknoaonnnnnknnnnnnoTtuo..............',
  '..............oTtuonnnnknnkknnnonnnnnkknnnnnnoTtuo..............',
  '..............oTtuonnnnnnnknnnkakknnnknknnnnnoTtuo..............',
  '..............oTtuokkkkkkkkkkkkakkkkkkkkkkkkkoTtuo..............',
  '..............oTtuokkkooooooooooooooooooookkkoTtuo..............',
  '..............oTtuokkkoSSSSSSSSSSSSSSSSSSokkkoTtuo..............',
  '..............oTtuokkkossssssssssssssssssokkkoTtuo..............',
  '..............oooookkkooooooooooooooooooookkkooooo..............',
  '............oooooooooooooooooooooooooooooooooooooooo............',
  '............oSddSddSSdSSSSSSdSSSSSddSSSSSSdSSdSSddSo............',
  '............osdsdssssdssdsssddsssssdssssssdssssssdso............',
  '............oSdSSSdSSSSSSdSSSSSSdSSSSSSdSSSdSSdSSSdo............',
  '............osssssddsssssdssssssdssssssdssssssddssso............',
  '............oSSddSSSSSdSSdSSSdSSSSSSdSSSSSSdSSSdSSdo............',
  '............oooooooooooooooooooooooooooooooooooooooo............',
  '......................oSSSSSSSSSSSSSSSSSSo......................',
  '......................osssssssssssssssssso......................',
  '......................oooooooooooooooooooo......................',
]

/** 64x64 mountain shrine, sway frame: bell and flags one pixel right. */
const MOUNTAIN_SHRINE_SWAY: PixelFrame = [
  '................................................................',
  '..............................oooo..............................',
  '..............................oYYo..............................',
  '..............................oaao..............................',
  '........................oooooowwwwoooooo........................',
  '........................oSSSSSSSSSSSSSSo........................',
  '........................osssssssssssssso........................',
  '.........................osssssdddDddDo.........................',
  '........................osssssdsddddDddo........................',
  '.......................odddddddSDDDDDDDDo.......................',
  '......................oSSdSSSSSdsssssDssso......................',
  '.....................ossdsssSsdsdDddDdddddo.....................',
  '....................ossdsSsSSdssdDdDdddddDdo....................',
  '...................oddddddddddddDDDDDDDDDDDDo...................',
  '..................oSSSSSdSSSSSdSssssDsssssDsso..................',
  '.................osssssdssssSdssdddDdddDdDddddo.................',
  '................osssssdsssssdssSddDdDdddDddDddDo................',
  '...............oddddddddddddddddDDDDDDDDDDDDDDDDo...............',
  '..............oSSdSSSSSdSSSSSdSSsssDsssssDssssDDso..............',
  '.............ossdSssssdsssssdsssddDdddDdDdddddDdddo.............',
  '............ossdsssssdsssssdssssdDdddddDdDdddDdddddo............',
  '...........oddddddddddddddddddddDDDDDDDDDDDDDDDDDDDDo...........',
  '..........oSSSSSdSSSSSdSSSSSdSSSssDsssssDssssDDsssssDo..........',
  '.........osssssdsssssdsssssdssssdDdddDdDdddddDdddddDddo.........',
  '..ooo...osssssdsssssdsssssdsssssDdddddDdddddDdddddDddddo...ooo..',
  '..oSSo.oddddddddddddddddddddddSdDDDDDDDDDDDDDDDDDDDDDDDDo.oddo..',
  '...oSSoSSdSSSSSdSSSSSdSSSSSdSSSSsDsssssDsssssDsssssDsssssoddo...',
  '....oSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSo....',
  '.....okkkssssssssssssssssssssssssssssssssssssssssssssssssko.....',
  '......oooookDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDoooo......',
  '...........oYYYooooooooooooooooooooooooooooooooooookko..........',
  '...........oyyTkkkkTTTTTTTTTTTTTTTTTTTTTTTTTTTTkkkkyyyo.........',
  '...........ooooooookkkkkkooooooooooooooookkkkkkooooyao..........',
  '...........o..ooooonnyyyykkkkkkkkkkkkkkkkYYYYooooo.oo...........',
  '..............oTtuonnyaannnnnnnnknnnnnnnnYyynoTtuo.o............',
  '..............oTtuonnaannnnnnnnnknnnnnnnnyynnoTtuo..............',
  '..............oTtuonnannnnnnnnoooonnnnnnnynnnoTtuo..............',
  '..............oTtuonnnnnnnnnnoYYyyonnnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnnnoYYYyyyonnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnnnoYyyyyyonnnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnnoYYYyyyyyonnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnnoYyyyyyyyonnnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnoYYYYyyyyyyonnnnnnnoTtuo..............',
  '..............oTtuonnnnnnnoYyyyyyyyyyonnnnnnnoTtuo..............',
  '..............oTtuonnnnnnoaaaaaaaaaaaaonnnnnnoTtuo..............',
  '..............oTtuonnknnnoaaaaaaaaaaaaonknnknoTtuo..............',
  '..............oTtuonnnknnnnkknkoaonnnnknnnnnnoTtuo..............',
  '..............oTtuonnnnknnkknnnnonnnnkknnnnnnoTtuo..............',
  '..............oTtuonnnnnnnknnnknaknnnknknnnnnoTtuo..............',
  '..............oTtuokkkkkkkkkkkkkakkkkkkkkkkkkoTtuo..............',
  '..............oTtuokkkooooooooooooooooooookkkoTtuo..............',
  '..............oTtuokkkoSSSSSSSSSSSSSSSSSSokkkoTtuo..............',
  '..............oTtuokkkossssssssssssssssssokkkoTtuo..............',
  '..............oooookkkooooooooooooooooooookkkooooo..............',
  '............oooooooooooooooooooooooooooooooooooooooo............',
  '............oSddSddSSdSSSSSSdSSSSSddSSSSSSdSSdSSddSo............',
  '............osdsdssssdssdsssddsssssdssssssdssssssdso............',
  '............oSdSSSdSSSSSSdSSSSSSdSSSSSSdSSSdSSdSSSdo............',
  '............osssssddsssssdssssssdssssssdssssssddssso............',
  '............oSSddSSSSSdSSdSSSdSSSSSSdSSSSSSdSSSdSSdo............',
  '............oooooooooooooooooooooooooooooooooooooooo............',
  '......................oSSSSSSSSSSSSSSSSSSo......................',
  '......................osssssssssssssssssso......................',
  '......................oooooooooooooooooooo......................',
]

/** 32x32 cairn: three stacked trail stones with a gold lichen fleck. */
const CAIRN: PixelFrame = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.............oooo...............',
  '............osdsso..............',
  '...........osdsssso.............',
  '...........osssadso.............',
  '...........odssssso.............',
  '...........osssssso.............',
  '............oooooo..............',
  '.............oSSSSooo...........',
  '...........oossssdsssoo.........',
  '..........ossssdsssdssso........',
  '..........osksssssssssso........',
  '..........osskssssssssso........',
  '..........osssssssssssso........',
  '...........osssssssssso.........',
  '............oooooooooo..........',
  '........ooooSSSSSSSSSSoo........',
  '......oossdsssssssssssssoo......',
  '.....osddssssssssdsssssssso.....',
  '.....ossssaysssssskssssssso.....',
  '.....ossssssssssdsskssdddso.....',
  '.....ossssssssdssssksssssso.....',
  '.....ossssssssdssssssssssso.....',
  '......osssssssssssssssssso......',
  '.......oddddddddddddddddo.......',
  '.......okkkkkkkkkkkkkkkko.......',
  '........oooooooooooooooo........',
]

export const mountainSprites: {
  mineEntrance: PixelSprite
  gemVein: PixelSprite
  mountainShrine: PixelSprite
  cairn: PixelSprite
} = {
  mineEntrance: { palette: MOUNTAIN_PALETTE, frames: [MINE_ENTRANCE], frameMs: 1000 },
  gemVein: { palette: MOUNTAIN_PALETTE, frames: [GEM_VEIN_CALM, GEM_VEIN_SPARKLE], frameMs: 700 },
  mountainShrine: { palette: MOUNTAIN_PALETTE, frames: [MOUNTAIN_SHRINE_CALM, MOUNTAIN_SHRINE_SWAY], frameMs: 900 },
  cairn: { palette: MOUNTAIN_PALETTE, frames: [CAIRN], frameMs: 1000 },
}

