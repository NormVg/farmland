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
 * - `dragon`    96x64, six frames, 15-color violet-and-ember palette. A
 *   majestic dragon: huge spread bat wings with three visible finger bones
 *   and claws, a long serpentine neck rising to a horned reptilian skull with
 *   a narrow ember eye, dark purple-black scales, violet wing membranes, a
 *   lean clawed body, and a long tail that trails and curls at the tip. The
 *   wings beat high, mid, low, mid, and the last pair of frames sways the tail.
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
 *   hovers at 140ms, the dragon beats slowly at 200ms, the crocodile swishes
 *   at 180ms, and the bat flaps at 110ms, so no two creatures move in
 *   lockstep.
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
  V: '#0e0b14', // deepest shadow, mouth, finger bones
  S: '#332a4a', // scale base
  s: '#4a3f6b', // scale mid
  L: '#6a5a8e', // scale light
  H: '#9480bd', // scale highlight
  W: '#35204d', // wing membrane dark
  w: '#5a3780', // wing membrane mid
  x: '#8a55bd', // wing membrane light
  r: '#8a7a6a', // horn light and claws
  R: '#4a4038', // horn shade and tail ridge
  B: '#54406e', // belly
  e: '#ff5a1e', // ember eye
  E: '#ffc25a', // ember core
  m: '#8f8a9a', // smoke
}

const DRAGON_0: PixelFrame = [
  '................................................................................................',
  '........................................m..m.........o..........................................',
  '......................................m.......moo..ooro.........................................',
  '...................o..........................orroorrRo......................o..................',
  '..................oRo................m.....ooorRRrrRRo......................oRo.................',
  '..................oroo................o..ooLHHHrrRRoo......................ooro.................',
  '...................orLoo.............omooLLsssrRRoRRRo...................ooLro..................',
  '................oooVssLLo............orLVVVsssRsRRooo...................oLLssVooo...............',
  '.............oooVVVVssssLoo..........oVmeVsssssRSoVVVo................ooLssssVVVVooo............',
  '..........oooVVVWWWVVWsssLLo........oVLLLssssssrSoVVVo...............oLLsssWVVWWWVVVooo.........',
  '.......oooVVVWWWWWVWVWWxsssLo........oVVVVVVVVVVroVVVVo.............oLsssxWWVWVWWWWWVVVooo......',
  '..o.oooVVVWWWWWwWWVWWVWwxsssLoo......orBBBBBBBBBorVVVVVo..........ooLsssxwWVWWVWWwWWWWWVVVooo.o.',
  '.oroVVVWWWWWwwwWWVWWWVWwwwxssLLo......ooooooooooSSSVVVVVo........oLLssxwwwWVWWWVWWwwwWWWWWVVVoro',
  '.oVVWWWWWwwwwwWWVWWWWVWWwwwxsssLo..........oVVVSSSSSVVVVo.......oLsssxwwwWWVWWWWVWWwwwwwWWWWWVVo',
  '..ooVVVwwwwwwwWWVWWWWVWWwwwwxsssLo.........oVVVVSSSSSVVVo......oLsssxwwwwWWVWWWWVWWwwwwwwwVVVoo.',
  '....ooVVwwwwwWWVWWwWWVWWwwwwwxxssLo........oVVVVSSSSSSVVVo....oLssxxwwwwwWWVWWwWWVWWwwwwwVVoo...',
  '......oVwwwwwWVVWWwwWVWWwwwwwwxxssLo.......oVLVVVSSSSSRVVo...oLssxxwwwwwwWWVWwwWWVVWwwwwwVo.....',
  '......oVVwwwWWVWWwwwWVWWwwwwwwwxxssLo.....oBBBVVVVSSSSVVVo..oLssxxwwwwwwwWWVWwwwWWVWWwwwVVo.....',
  '.......oVwwWWVVWwwwwWWVWwwwwwwwwxxssLo.....oVVVVVVSSSSSVVo.oLssxxwwwwwwwwWVWWwwwwWVVWWwwVo......',
  '.......oVVwWWVWWwwwwWWVWwwwwwwwwwxxsso.....oLVVVVVSSSSSVVo.ossxxwwwwwwwwwWVWWwwwwWWVWWwVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwxxLo.....oVVVVVVSSSSSVRo.oLxxwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '........oVWWVWWwwwwwWWVWWwwwwwwwwwwxsLo...oBBBVVVVSSSSSVVooLsxwwwwwwwwwwWWVWWwwwwwWWVWWVo.......',
  '........oVWVWWwwwwwwWWVWWwwwwwwwwwwxssLo...oLVVVVVSSSSSVVoLssxwwwwwwwwwwWWVWWwwwwwwWWVWVo.......',
  '........oVVWWwwwwwwwwWVWWwwwwwwwwwwwxssLo..oVVVVVVSSSSSVVLssxwwwwwwwwwwwWWVWwwwwwwwwWWVVo.......',
  '........oVVWWwwwwwwwwWVWWwwwwwwwwwwwwxsso..oVVVVVSSSSSSVRssxwwwwwwwwwwwwWWVWwwwwwwwwWWVVo.......',
  '........oVWWwwwwwwwwwWWVWwwwwwwwwwwwwxxsLo.oBLBVSSSSSSVVVsxxwwwwwwwwwwwwWVWWwwwwwwwwwWWVo.......',
  '.......orVVVVVVVVwwwwWWVWwwwwwwwwwwwwwxxso.oVVVSSSSSSSVVVxxwwwwwwwwwwwwwWVWWwwwwVVVVVVVVro......',
  '.......oVooooooVVVVwwWWVWWwwwwwwwwwwwwwxso.oVVSSSSSSSSRVsxwwwwwwwwwwwwwWWVWWwwVVVVooooooVo......',
  '........o......ooVVVwWWVWWwwwwwwwwwwwwwxso.oVSBLBSSSSVVVsxwwwwwwwwwwwwwWWVWWwVVVoo......o.......',
  '.................ooVVWWVWWwwwwwwwwVVVVVVVsooVSSSSSSSVVVVVVVVVVVwwwwwwwwWWVWWVVoo................',
  '...................oVVWVWWwwwwwVVVVVVVVoossoSSSSSSSSVVVVVoVVVVVVVVwwwwwWWVWVVo..................',
  '....................oVVVWWwwVVVVVoooooo..osoVSSSSSSVVVsLVVVoooooVVVVVwwWWVVVo...................',
  '.....................oVWVWVVVVooo.........ooVSSSSSVVVssssLVo....oooVVVVWVWVo....................',
  '......................oVVVVVoo.............oVVVSVVVVVsssSsVo.......ooVVVVVo.....................',
  '.......................orVoo................oooVLLssssSSSSVo.........ooVro......................',
  '.......................oVo...................oVHLsssSsSSSSVVo..........oVo......................',
  '........................o...................oVVLLsssSSSSSSSVo...........o........ooooo..........',
  '............................................oVLLsssSSSSSSSSVo...................oVVRVVooooo.....',
  '............................................oVHsssssSSSSSSSVo..................oVVRLSSLSVVVo....',
  '............................................oVVVVVVVVSSSSSSVVo................oVVSLSSSSSLSVo....',
  '............................................oVVVSSSVVSSSSHSSVo...............oVVLSSSSSSSSSSo....',
  '............................................oVVSSSSSVSSSsssVVo...............oVVSSSSVSSSSLSVo...',
  '...........................................oVVSSSSSSVSLssssso................oVSLSVVVVVSSSSVo...',
  '...........................................oVVSSLSSSVSVVVVVVVoooooooooooooooooVSSRVVVVVSSSRSo...',
  '...........................................oVVSSSSSVVsVVLSSVVsVVVVVVVVVVVVVVVVVVSLVVVVVVSSLSVo..',
  '...........................................oVSSLSSSVVsVSSSSSVVSVVVVVVVVVVVVVVVVVSSVVVVVVSSSSSo..',
  '...........................................oVSSSSSVVSsVSSLSSVVSSSVVVVVVVVVVVVVVVSSSVVVVVSLSSSo..',
  '...........................................oVSLSSSVVSSVSSSSSSVSSSSVVVVVVVVVVVVVVrrrVVVVSSSSSSo..',
  '...........................................oVSSSSSVVSSVVSSSLSVSSSSSSSVVVVVVVVVVVVRVVVVSLSSSSVo..',
  '...........................................oVLSSSVVVSSVVSSSSSVSSLRSSSSSVVVVVVVVVVVVVVSRSSSSVo...',
  '...........................................oVSSSSVVVSSSVVSSSLVSSSSSLSSSRSSVVVVVVVVSRSSLSSSVo....',
  '...........................................oVSLSSVVVSSSVVSSSSVSSSSSSSSSSSSSRSSSSSSSSSSSSSSo.....',
  '...........................................oVSSSSVVooSSVVSSLSVSSSSSSSSSLSLSSSSSSRSSLSSSSSo......',
  '...........................................oVSSLSVVooSSVVSSSSVoSSSSSSSSSSSSSSLSSLSSSSSSSVo......',
  '...........................................oVVVVVVVVVVVVVVVVVVVVooSSSSSSSSSSSSSSSSSSSSVoo.......',
  '...........................................oVsSVsSVsSVVsSVsSVsSVo.ooSSSSSSSSSSSSSSSSSoo.........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo...oooSSSSSSSSSSSSoo...........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo......oooooooooooo.............',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo...............................',
  '............................................oRRoRRoRRooRRoRRoRRo................................',
  '.............................................oo.oo.oo..oo.oo.oo.................................',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
]

const DRAGON_1: PixelFrame = [
  '................................................................................................',
  '........................................m..m.........o..........................................',
  '......................................m.......moo..ooro.........................................',
  '..............................................orroorrRo.........................................',
  '.....................................m.....ooorRRrrRRo..........................................',
  '......................................o..ooLHHHrrRRoo...........................................',
  '.....................................omooLLsssrRRoRRRo..........................................',
  '.....................................orLVVVsssRsRRooo...........................................',
  '...................o.................oVmeVsssssRSoVVVo.......................o..................',
  '..................oRo...............oVLLLssssssrSoVVVo......................oRo.................',
  '..................oroo...............oVVVVVVVVVVroVVVVo....................ooro.................',
  '...................orLoo.............orBBBBBBBBBorVVVVVo.................ooLro..................',
  '................oooVssLLoo............ooooooooooSSSVVVVVo..............ooLLssVooo...............',
  '..............ooVVVVssssLLoo...............oVVVSSSSSVVVVo............ooLLssssVVVVoo.............',
  '............ooVVVWWVVWssssLLoo.............oVVVVSSSSSVVVo..........ooLLssssWVVWWVVVoo...........',
  '.........oooVVWWWWVWVWWxssssLLo............oVVVVSSSSSSVVVo........oLLssssxWWVWVWWWWVVooo........',
  '......oooVVWWWWWWWVWWVWwwxssssLo...........oVLVVVSSSSSRVVo.......oLssssxwwWVWWVWWWWWWWVVooo.....',
  '..o.ooVVVWWWWWwWWVWWWVWwwwwxsssLoo........oBBBVVVVSSSSVVVo.....ooLsssxwwwwWVWWWVWWwWWWWWVVVoo.o.',
  '.oroVVVWWWWwwwWWVWWWWVWWwwwwxxssLLo........oVVVVVVSSSSSVVo....oLLssxxwwwwWWVWWWWVWWwwwWWWWVVVoro',
  '.oVVWWWWWwwwwwWWVWWWWVWWwwwwwwxsxsLo.......oLVVVVVSSSSSVVo...oLsxsxwwwwwwWWVWWWWVWWwwwwwWWWWWVVo',
  '..oooVVwwwwwwWWVWWwWWVWWwwwwwwwxsssLo......oVVVVVVSSSSSVRo..oLsssxwwwwwwwWWVWWwWWVWWwwwwwwVVooo.',
  '.....oVVwwwwwWVVWWwwWVWWwwwwwwwwxxssLo....oBBBVVVVSSSSSVVo.oLssxxwwwwwwwwWWVWwwWWVVWwwwwwVVo....',
  '......oVVwwwWWVWWwwwWVWWwwwwwwwwwxxsLo.....oLVVVVVSSSSSVVo.oLsxxwwwwwwwwwWWVWwwwWWVWWwwwVVo.....',
  '......oVVwwWWVVWwwwwWWVWwwwwwwwwwwxxsLo....oVVVVVVSSSSSVVooLsxxwwwwwwwwwwWVWWwwwwWVVWWwwVVo.....',
  '.......oVVwWWVWWwwwwWWVWWwwwwwwwwwwxssLo...oVVVVVSSSSSSVRoLssxwwwwwwwwwwWWVWWwwwwWWVWWwVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwxssLo..oBLBVSSSSSSVVVLssxwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwwxssLo.oVVVSSSSSSSVVVssxwwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '........oVWVWWwwwwwwWWVWWwwwwwwwwwwwwwxsso.oVVSSSSSSSSRVssxwwwwwwwwwwwwwWWVWWwwwwwwWWVWVo.......',
  '........oVVWWwwwwwwwwWVWWwwwwwwwwwwwwwwxso.oVSBLBSSSSVVVsxwwwwwwwwwwwwwwWWVWwwwwwwwwWWVVo.......',
  '........oVVWWwwwwwwwwWWVWwwwwwwwwwwwwwwVssooVSSSSSSSVVVVsVwwwwwwwwwwwwwwWVWWwwwwwwwwWWVVo.......',
  '........oVWVVVwwwwwwwWWVWwwwwwwwwwwwVVVVVssoSSSSSSSSVVVVVVVVVwwwwwwwwwwwWVWWwwwwwwwVVVWVo.......',
  '.......orVVVVVVVVVwwwWWVWWwwwwwwwwVVVVoooosoVSSSSSSVVVsLVVVVVVVwwwwwwwwWWVWWwwwVVVVVVVVVro......',
  '.......oVoooooooVVVVwWWVWWwwwwwVVVVooo....ooVSSSSSVVVssssLVoooVVVVwwwwwWWVWWwVVVVoooooooVo......',
  '........o.......ooVVVWWVWWwwwwVVVoo........oVVVSVVVVVsssSsVo..ooVVVwwwwWWVWWVVVoo.......o.......',
  '..................ooVVWVWWwwVVVoo...........oooVLLssssSSSSVo....ooVVVwwWWVWVVoo.................',
  '....................oVVVWWwVVVo..............oVHLsssSsSSSSVVo.....oVVVwWWVVVo...................',
  '.....................oVWVVVVoo..............oVVLLsssSSSSSSSVo......ooVVVVWVo.....ooooo..........',
  '......................oVVVVo................oVLLsssSSSSSSSSVo........oVVVVo.....oVVRVVooooo.....',
  '.......................orVo.................oVHsssssSSSSSSSVo.........oVro.....oVVRLSSLSVVVo....',
  '.......................oVo..................oVVVVVVVVSSSSSSVVo.........oVo....oVVSLSSSSSLSVo....',
  '........................o...................oVVVSSSVVSSSSHSSVo..........o....oVVLSSSSSSSSSSo....',
  '............................................oVVSSSSSVSSSsssVVo...............oVVSSSSVSSSSLSVo...',
  '...........................................oVVSSSSSSVSLssssso................oVSLSVVVVVSSSSVo...',
  '...........................................oVVSSLSSSVSVVVVVVVoooooooooooooooooVSSRVVVVVSSSRSo...',
  '...........................................oVVSSSSSVVsVVLSSVVsVVVVVVVVVVVVVVVVVVSLVVVVVVSSLSVo..',
  '...........................................oVSSLSSSVVsVSSSSSVVSVVVVVVVVVVVVVVVVVSSVVVVVVSSSSSo..',
  '...........................................oVSSSSSVVSsVSSLSSVVSSSVVVVVVVVVVVVVVVSSSVVVVVSLSSSo..',
  '...........................................oVSLSSSVVSSVSSSSSSVSSSSVVVVVVVVVVVVVVrrrVVVVSSSSSSo..',
  '...........................................oVSSSSSVVSSVVSSSLSVSSSSSSSVVVVVVVVVVVVRVVVVSLSSSSVo..',
  '...........................................oVLSSSVVVSSVVSSSSSVSSLRSSSSSVVVVVVVVVVVVVVSRSSSSVo...',
  '...........................................oVSSSSVVVSSSVVSSSLVSSSSSLSSSRSSVVVVVVVVSRSSLSSSVo....',
  '...........................................oVSLSSVVVSSSVVSSSSVSSSSSSSSSSSSSRSSSSSSSSSSSSSSo.....',
  '...........................................oVSSSSVVooSSVVSSLSVSSSSSSSSSLSLSSSSSSRSSLSSSSSo......',
  '...........................................oVSSLSVVooSSVVSSSSVoSSSSSSSSSSSSSSLSSLSSSSSSSVo......',
  '...........................................oVVVVVVVVVVVVVVVVVVVVooSSSSSSSSSSSSSSSSSSSSVoo.......',
  '...........................................oVsSVsSVsSVVsSVsSVsSVo.ooSSSSSSSSSSSSSSSSSoo.........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo...oooSSSSSSSSSSSSoo...........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo......oooooooooooo.............',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo...............................',
  '............................................oRRoRRoRRooRRoRRoRRo................................',
  '.............................................oo.oo.oo..oo.oo.oo.................................',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
]

const DRAGON_2: PixelFrame = [
  '................................................................................................',
  '........................................m..m.........o..........................................',
  '......................................m.......moo..ooro.........................................',
  '..............................................orroorrRo.........................................',
  '.....................................m.....ooorRRrrRRo..........................................',
  '......................................o..ooLHHHrrRRoo...........................................',
  '.....................................omooLLsssrRRoRRRo..........................................',
  '.....................................orLVVVsssRsRRooo...........................................',
  '.....................................oVmeVsssssRSoVVVo..........................................',
  '....................................oVLLLssssssrSoVVVo..........................................',
  '.....................................oVVVVVVVVVVroVVVVo.........................................',
  '.....................................orBBBBBBBBBorVVVVVo........................................',
  '......................................ooooooooooSSSVVVVVo.......................................',
  '...........................................oVVVSSSSSVVVVo.......................................',
  '......................o....................oVVVVSSSSSVVVo.................o.....................',
  '.....................oRo...................oVVVVSSSSSSVVVo...............oRo....................',
  '.....................orooo.................oVLVVVSSSSSRVVo.............oooro....................',
  '......................orLLooo.............oBBBVVVVSSSSVVVo..........oooLLro.....................',
  '....................ooVssLLLLoo............oVVVVVVSSSSSVVo........ooLLLLssVoo...................',
  '.................oooVVVsssssoLLo...........oLVVVVVSSSSSVVo.......oLLosssssVVVooo................',
  '...............ooVVVWWVVWsssssLLoo.........oVVVVVVSSSSSVRo.....ooLLsssssWVVWWVVVoo..............',
  '............oooVVVWWWVVVWWwxxsssLLo.......oBBBVVVVSSSSSVVo....oLLsssxxwWWVVVWWWVVVooo...........',
  '..........ooVVVWWWWWVVWWVWwwwxssssLoo......oLVVVVVSSSSSVVo..ooLssssxwwwWVWWVVWWWWWVVVoo.........',
  '......o.ooVVVWWWWwWWVWWWVWwwwwwxsssLLo.....oVVVVVVSSSSSVVo.oLLsssxwwwwwWVWWWVWWwWWWWVVVoo.o.....',
  '.....oroVVWWWWWwwWWVVWWWVWwwwwwwwxsssLo....oVVVVVSSSSSSVRooLsssxwwwwwwwWVWWWVVWWwwWWWWWVVoro....',
  '.....oVVWWWWwwwwwWWVWWWWVWWwwwwwwwxsssLo...oBLBVSSSSSSVVVoLsssxwwwwwwwWWVWWWWVWWwwwwwWWWWVVo....',
  '......oooVVwwwwwWWVVWwWWVWWwwwwwwwwxxssLo..oVVVSSSSSSSVVVLssxxwwwwwwwwWWVWWwWVVWWwwwwwVVooo.....',
  '.........oVVwwwwWWVWWwWWVWWwwwwwwwwwwxssLo.oVVSSSSSSSSRVLssxwwwwwwwwwwWWVWWwWWVWWwwwwVVo........',
  '..........oVVwwWWVWWwwWWVWWwwwwwwwwwwwxsso.oVSBLBSSSSVVVssxwwwwwwwwwwwWWVWWwwWWVWWwwVVo.........',
  '...........oVwwWVVWWwwwWVWWwwwwwwwwwwwwxssooVSSSSSSSVVVVsxwwwwwwwwwwwwWWVWwwwWWVVWwwVo..........',
  '...........oVVWWVWWwwwwWVWWwwwwwwwwwwwwVVssoSSSSSSSSVVVVVVwwwwwwwwwwwwWWVWwwwwWWVWWVVo..........',
  '...........oVVWVVWWwwwwWWVWwwwwwwwwwwVVVoosoVSSSSSSVVVsLVVVVwwwwwwwwwwWVWWwwwwWWVVWVVo..........',
  '...........oVVWVWWwwwwwWWVWwwwwwwwwwVVVo..ooVSSSSSVVVssssLVVVwwwwwwwwwWVWWwwwwwWWVWVVo..........',
  '............oVVVWwwwwwwWWVWWwwwwwwVVVoo....oVVVSVVVVVsssSsVoVVVwwwwwwWWVWWwwwwwwWVVVo...........',
  '............oVVWWwwwwwwWWVWWwwwwwVVVo.......oooVLLssssSSSSVooVVVwwwwwWWVWWwwwwwwWWVVo...........',
  '............oVWVVVVwwwwWWVWWwwwwVVoo.........oVHLsssSsSSSSVVoooVVwwwwWWVWWwwwwVVVVWVo...........',
  '...........orVVVVVVVVwwWWVWWwwwVVo..........oVVLLsssSSSSSSSVo..oVVwwwWWVWWwwVVVVVVVVro..........',
  '...........oVoooooooVVVwWVWWwwVVo...........oVLLsssSSSSSSSSVo...oVVwwWWVWwVVVooooVVRVVooooo.....',
  '............o.......ooVVWVWWwVVo............oVHsssssSSSSSSSVo....oVVwWWVWVVoo..oVVRLSSLSVVVo....',
  '......................oVVWVWVVo.............oVVVVVVVVSSSSSSVVo....oVVWVWVVo...oVVSLSSSSSLSVo....',
  '.......................oVVVVVo..............oVVVSSSVVSSSSHSSVo.....oVVVVVo...oVVLSSSSSSSSSSo....',
  '........................oVVVo...............oVVSSSSSVSSSsssVVo......oVVVo....oVVSSSSVSSSSLSVo...',
  '.........................oro...............oVVSSSSSSVSLssssso........oro.....oVSLSVVVVVSSSSVo...',
  '.........................oVo...............oVVSSLSSSVSVVVVVVVoooooooooVoooooooVSSRVVVVVSSSRSo...',
  '..........................o................oVVSSSSSVVsVVLSSVVsVVVVVVVVVVVVVVVVVVSLVVVVVVSSLSVo..',
  '...........................................oVSSLSSSVVsVSSSSSVVSVVVVVVVVVVVVVVVVVSSVVVVVVSSSSSo..',
  '...........................................oVSSSSSVVSsVSSLSSVVSSSVVVVVVVVVVVVVVVSSSVVVVVSLSSSo..',
  '...........................................oVSLSSSVVSSVSSSSSSVSSSSVVVVVVVVVVVVVVrrrVVVVSSSSSSo..',
  '...........................................oVSSSSSVVSSVVSSSLSVSSSSSSSVVVVVVVVVVVVRVVVVSLSSSSVo..',
  '...........................................oVLSSSVVVSSVVSSSSSVSSLRSSSSSVVVVVVVVVVVVVVSRSSSSVo...',
  '...........................................oVSSSSVVVSSSVVSSSLVSSSSSLSSSRSSVVVVVVVVSRSSLSSSVo....',
  '...........................................oVSLSSVVVSSSVVSSSSVSSSSSSSSSSSSSRSSSSSSSSSSSSSSo.....',
  '...........................................oVSSSSVVooSSVVSSLSVSSSSSSSSSLSLSSSSSSRSSLSSSSSo......',
  '...........................................oVSSLSVVooSSVVSSSSVoSSSSSSSSSSSSSSLSSLSSSSSSSVo......',
  '...........................................oVVVVVVVVVVVVVVVVVVVVooSSSSSSSSSSSSSSSSSSSSVoo.......',
  '...........................................oVsSVsSVsSVVsSVsSVsSVo.ooSSSSSSSSSSSSSSSSSoo.........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo...oooSSSSSSSSSSSSoo...........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo......oooooooooooo.............',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo...............................',
  '............................................oRRoRRoRRooRRoRRoRRo................................',
  '.............................................oo.oo.oo..oo.oo.oo.................................',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
]

const DRAGON_3: PixelFrame = [
  '................................................................................................',
  '........................................m..m.........o..........................................',
  '......................................m.......moo..ooro.........................................',
  '..............................................orroorrRo.........................................',
  '.....................................m.....ooorRRrrRRo..........................................',
  '......................................o..ooLHHHrrRRoo...........................................',
  '.....................................omooLLsssrRRoRRRo..........................................',
  '.....................................orLVVVsssRsRRooo...........................................',
  '...................o.................oVmeVsssssRSoVVVo.......................o..................',
  '..................oRo...............oVLLLssssssrSoVVVo......................oRo.................',
  '..................oroo...............oVVVVVVVVVVroVVVVo....................ooro.................',
  '...................orLoo.............orBBBBBBBBBorVVVVVo.................ooLro..................',
  '................oooVssLLoo............ooooooooooSSSVVVVVo..............ooLLssVooo...............',
  '..............ooVVVVssssLLoo...............oVVVSSSSSVVVVo............ooLLssssVVVVoo.............',
  '............ooVVVWWVVWssssLLoo.............oVVVVSSSSSVVVo..........ooLLssssWVVWWVVVoo...........',
  '.........oooVVWWWWVWVWWxssssLLo............oVVVVSSSSSSVVVo........oLLssssxWWVWVWWWWVVooo........',
  '......oooVVWWWWWWWVWWVWwwxssssLo...........oVLVVVSSSSSRVVo.......oLssssxwwWVWWVWWWWWWWVVooo.....',
  '..o.ooVVVWWWWWwWWVWWWVWwwwwxsssLoo........oBBBVVVVSSSSVVVo.....ooLsssxwwwwWVWWWVWWwWWWWWVVVoo.o.',
  '.oroVVVWWWWwwwWWVWWWWVWWwwwwxxssLLo........oVVVVVVSSSSSVVo....oLLssxxwwwwWWVWWWWVWWwwwWWWWVVVoro',
  '.oVVWWWWWwwwwwWWVWWWWVWWwwwwwwxsxsLo.......oLVVVVVSSSSSVVo...oLsxsxwwwwwwWWVWWWWVWWwwwwwWWWWWVVo',
  '..oooVVwwwwwwWWVWWwWWVWWwwwwwwwxsssLo......oVVVVVVSSSSSVRo..oLsssxwwwwwwwWWVWWwWWVWWwwwwwwVVooo.',
  '.....oVVwwwwwWVVWWwwWVWWwwwwwwwwxxssLo....oBBBVVVVSSSSSVVo.oLssxxwwwwwwwwWWVWwwWWVVWwwwwwVVo....',
  '......oVVwwwWWVWWwwwWVWWwwwwwwwwwxxsLo.....oLVVVVVSSSSSVVo.oLsxxwwwwwwwwwWWVWwwwWWVWWwwwVVo.....',
  '......oVVwwWWVVWwwwwWWVWwwwwwwwwwwxxsLo....oVVVVVVSSSSSVVooLsxxwwwwwwwwwwWVWWwwwwWVVWWwwVVo.....',
  '.......oVVwWWVWWwwwwWWVWWwwwwwwwwwwxssLo...oVVVVVSSSSSSVRoLssxwwwwwwwwwwWWVWWwwwwWWVWWwVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwxssLo..oBLBVSSSSSSVVVLssxwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwwxssLo.oVVVSSSSSSSVVVssxwwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '........oVWVWWwwwwwwWWVWWwwwwwwwwwwwwwxsso.oVVSSSSSSSSRVssxwwwwwwwwwwwwwWWVWWwwwwwwWWVWVo.......',
  '........oVVWWwwwwwwwwWVWWwwwwwwwwwwwwwwxso.oVSBLBSSSSVVVsxwwwwwwwwwwwwwwWWVWwwwwwwwwWWVVo.......',
  '........oVVWWwwwwwwwwWWVWwwwwwwwwwwwwwwVssooVSSSSSSSVVVVsVwwwwwwwwwwwwwwWVWWwwwwwwwwWWVVo.......',
  '........oVWVVVwwwwwwwWWVWwwwwwwwwwwwVVVVVssoSSSSSSSSVVVVVVVVVwwwwwwwwwwwWVWWwwwwwwwVVVWVo.......',
  '.......orVVVVVVVVVwwwWWVWWwwwwwwwwVVVVoooosoVSSSSSSVVVsLVVVVVVVwwwwwwwwWWVWWwwwVVVVVVVVVro......',
  '.......oVoooooooVVVVwWWVWWwwwwwVVVVooo....ooVSSSSSVVVssssLVoooVVVVwwwwwWWVWWwVVVVoooooooVo......',
  '........o.......ooVVVWWVWWwwwwVVVoo........oVVVSVVVVVsssSsVo..ooVVVwwwwWWVWWVVVoo.......o.......',
  '..................ooVVWVWWwwVVVoo...........oooVLLssssSSSSVo....ooVVVwwWWVWVVoo.................',
  '....................oVVVWWwVVVo..............oVHLsssSsSSSSVVo.....oVVVwWWVVVo...................',
  '.....................oVWVVVVoo..............oVVLLsssSSSSSSSVo......ooVVVVWVo.....ooooo..........',
  '......................oVVVVo................oVLLsssSSSSSSSSVo........oVVVVo.....oVVRVVooooo.....',
  '.......................orVo.................oVHsssssSSSSSSSVo.........oVro.....oVVRLSSLSVVVo....',
  '.......................oVo..................oVVVVVVVVSSSSSSVVo.........oVo....oVVSLSSSSSLSVo....',
  '........................o...................oVVVSSSVVSSSSHSSVo..........o....oVVLSSSSSSSSSSo....',
  '............................................oVVSSSSSVSSSsssVVo...............oVVSSSSVSSSSLSVo...',
  '...........................................oVVSSSSSSVSLssssso................oVSLSVVVVVSSSSVo...',
  '...........................................oVVSSLSSSVSVVVVVVVoooooooooooooooooVSSRVVVVVSSSRSo...',
  '...........................................oVVSSSSSVVsVVLSSVVsVVVVVVVVVVVVVVVVVVSLVVVVVVSSLSVo..',
  '...........................................oVSSLSSSVVsVSSSSSVVSVVVVVVVVVVVVVVVVVSSVVVVVVSSSSSo..',
  '...........................................oVSSSSSVVSsVSSLSSVVSSSVVVVVVVVVVVVVVVSSSVVVVVSLSSSo..',
  '...........................................oVSLSSSVVSSVSSSSSSVSSSSVVVVVVVVVVVVVVrrrVVVVSSSSSSo..',
  '...........................................oVSSSSSVVSSVVSSSLSVSSSSSSSVVVVVVVVVVVVRVVVVSLSSSSVo..',
  '...........................................oVLSSSVVVSSVVSSSSSVSSLRSSSSSVVVVVVVVVVVVVVSRSSSSVo...',
  '...........................................oVSSSSVVVSSSVVSSSLVSSSSSLSSSRSSVVVVVVVVSRSSLSSSVo....',
  '...........................................oVSLSSVVVSSSVVSSSSVSSSSSSSSSSSSSRSSSSSSSSSSSSSSo.....',
  '...........................................oVSSSSVVooSSVVSSLSVSSSSSSSSSLSLSSSSSSRSSLSSSSSo......',
  '...........................................oVSSLSVVooSSVVSSSSVoSSSSSSSSSSSSSSLSSLSSSSSSSVo......',
  '...........................................oVVVVVVVVVVVVVVVVVVVVooSSSSSSSSSSSSSSSSSSSSVoo.......',
  '...........................................oVsSVsSVsSVVsSVsSVsSVo.ooSSSSSSSSSSSSSSSSSoo.........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo...oooSSSSSSSSSSSSoo...........',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo......oooooooooooo.............',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo...............................',
  '............................................oRRoRRoRRooRRoRRoRRo................................',
  '.............................................oo.oo.oo..oo.oo.oo.................................',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
]

const DRAGON_4: PixelFrame = [
  '................................................................................................',
  '........................................m..m.........o..........................................',
  '......................................m.......moo..ooro.........................................',
  '..............................................orroorrRo.........................................',
  '.....................................m.....ooorRRrrRRo..........................................',
  '......................................o..ooLHHHrrRRoo...........................................',
  '.....................................omooLLsssrRRoRRRo..........................................',
  '.....................................orLVVVsssRsRRooo...........................................',
  '...................o.................oVmeVsssssRSoVVVo.......................o..................',
  '..................oRo...............oVLLLssssssrSoVVVo......................oRo.................',
  '..................oroo...............oVVVVVVVVVVroVVVVo....................ooro.................',
  '...................orLoo.............orBBBBBBBBBorVVVVVo.................ooLro..................',
  '................oooVssLLoo............ooooooooooSSSVVVVVo..............ooLLssVooo...............',
  '..............ooVVVVssssLLoo...............oVVVSSSSSVVVVo............ooLLssssVVVVoo.............',
  '............ooVVVWWVVWssssLLoo.............oVVVVSSSSSVVVo..........ooLLssssWVVWWVVVoo...........',
  '.........oooVVWWWWVWVWWxssssLLo............oVVVVSSSSSSVVVo........oLLssssxWWVWVWWWWVVooo........',
  '......oooVVWWWWWWWVWWVWwwxssssLo...........oVLVVVSSSSSRVVo.......oLssssxwwWVWWVWWWWWWWVVooo.....',
  '..o.ooVVVWWWWWwWWVWWWVWwwwwxsssLoo........oBBBVVVVSSSSVVVo.....ooLsssxwwwwWVWWWVWWwWWWWWVVVoo.o.',
  '.oroVVVWWWWwwwWWVWWWWVWWwwwwxxssLLo........oVVVVVVSSSSSVVo....oLLssxxwwwwWWVWWWWVWWwwwWWWWVVVoro',
  '.oVVWWWWWwwwwwWWVWWWWVWWwwwwwwxsxsLo.......oLVVVVVSSSSSVVo...oLsxsxwwwwwwWWVWWWWVWWwwwwwWWWWWVVo',
  '..oooVVwwwwwwWWVWWwWWVWWwwwwwwwxsssLo......oVVVVVVSSSSSVRo..oLsssxwwwwwwwWWVWWwWWVWWwwwwwwVVooo.',
  '.....oVVwwwwwWVVWWwwWVWWwwwwwwwwxxssLo....oBBBVVVVSSSSSVVo.oLssxxwwwwwwwwWWVWwwWWVVWwwwwwVVo....',
  '......oVVwwwWWVWWwwwWVWWwwwwwwwwwxxsLo.....oLVVVVVSSSSSVVo.oLsxxwwwwwwwwwWWVWwwwWWVWWwwwVVo.....',
  '......oVVwwWWVVWwwwwWWVWwwwwwwwwwwxxsLo....oVVVVVVSSSSSVVooLsxxwwwwwwwwwwWVWWwwwwWVVWWwwVVo.....',
  '.......oVVwWWVWWwwwwWWVWWwwwwwwwwwwxssLo...oVVVVVSSSSSSVRoLssxwwwwwwwwwwWWVWWwwwwWWVWWwVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwxssLo..oBLBVSSSSSSVVVLssxwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwwxssLo.oVVVSSSSSSSVVVssxwwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '........oVWVWWwwwwwwWWVWWwwwwwwwwwwwwwxsso.oVVSSSSSSSSRVssxwwwwwwwwwwwwwWWVWWwwwwwwWWVWVo.......',
  '........oVVWWwwwwwwwwWVWWwwwwwwwwwwwwwwxso.oVSBLBSSSSVVVsxwwwwwwwwwwwwwwWWVWwwwwwwwwWWVVo.......',
  '........oVVWWwwwwwwwwWWVWwwwwwwwwwwwwwwVssooVSSSSSSSVVVVsVwwwwwwwwwwwwwwWVWWwwwwwwwwWWVVo.......',
  '........oVWVVVwwwwwwwWWVWwwwwwwwwwwwVVVVVssoSSSSSSSSVVVVVVVVVwwwwwwwwwwwWVWWwwwwwwwVVVWVo.......',
  '.......orVVVVVVVVVwwwWWVWWwwwwwwwwVVVVoooosoVSSSSSSVVVsLVVVVVVVwwwwwwwwWWVWWwwwVVVVVVVVVro......',
  '.......oVoooooooVVVVwWWVWWwwwwwVVVVooo....ooVSSSSSVVVssssLVoooVVVVwwwwwWWVWWwVVVVoooooooVo......',
  '........o.......ooVVVWWVWWwwwwVVVoo........oVVVSVVVVVsssSsVo..ooVVVwwwwWWVWWVVVooooooo..o.......',
  '..................ooVVWVWWwwVVVoo...........oooVLLssssSSSSVo....ooVVVwwWWVWVVoo.oVVRVVooooo.....',
  '....................oVVVWWwVVVo..............oVHLsssSsSSSSVVo.....oVVVwWWVVVo..oVVSLSSRSVVVo....',
  '.....................oVWVVVVoo..............oVVLLsssSSSSSSSVo......ooVVVVWVo..oVVSLSSSLSLSVo....',
  '......................oVVVVo................oVLLsssSSSSSSSSVo........oVVVVo..oVVRSSSSSSSSSVo....',
  '.......................orVo.................oVHsssssSSSSSSSVo.........oVro...oVVLSSSVSSSSSSo....',
  '.......................oVo..................oVVVVVVVVSSSSSSVVo.........oVo...oVSLSVVVVVSSLSo....',
  '........................o...................oVVVSSSVVSSSSHSSVo..........o....oVSSRVVVVVSSSSVo...',
  '............................................oVVSSSSSVSSSsssVVo.....oooooooooooVVSLVVVVVSSSSSo...',
  '...........................................oVVSSSSSSVSLsssssoooooooVVVVVVVVVVVVVSSVVVVVSSSSSo...',
  '...........................................oVVSSLSSSVSVVVVVVVSSVVVVVVVVVVVVVVVVVSSSVVVVVSSRSo...',
  '...........................................oVVSSSSSVVsVVLSSVVsSSSSVVVVVVVVVVVVVVrrrVVVVVSSLSVo..',
  '...........................................oVSSLSSSVVsVSSSSSVVSSSSSSSVVVVVVVVVVVVRVVVVVSSLSSSo..',
  '...........................................oVSSSSSVVSsVSSLSSVVSSLRSSSSSVVVVVVVVVVVVVVSRLSSSSSo..',
  '...........................................oVSLSSSVVSSVSSSSSSVSSSSSLSSSSSSVVVVVVVVSSSSLSSSSSSo..',
  '...........................................oVSSSSSVVSSVVSSSLSVSSSSSSSSSLSSSRSSSSSSSLSSSSSSSSVo..',
  '...........................................oVLSSSVVVSSVVSSSSSVSSSSSSSSSSSLSSSSSSRSSSSSSSSSVoo...',
  '...........................................oVSSSSVVVSSSVVSSSLVSSSSSSSSSSSSSSSLSSLSSSSSSSVoo.....',
  '...........................................oVSLSSVVVSSSVVSSSSVooooSSSSSSSSSSSSSSSSSSSSVoo.......',
  '...........................................oVSSSSVVooSSVVSSLSVo...ooSSSSSSSSSSSSSSSSSoo.........',
  '...........................................oVSSLSVVooSSVVSSSSVoo....oooSSSSSSSSSSSSoo...........',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo......oooooooooooo.............',
  '...........................................oVsSVsSVsSVVsSVsSVsSVo...............................',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo...............................',
  '...........................................oVSSVSSVSSVVSSVSSVSSVo...............................',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo...............................',
  '............................................oRRoRRoRRooRRoRRoRRo................................',
  '.............................................oo.oo.oo..oo.oo.oo.................................',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
]

const DRAGON_5: PixelFrame = [
  '................................................................................................',
  '........................................m..m.........o..........................................',
  '......................................m.......moo..ooro.........................................',
  '..............................................orroorrRo.........................................',
  '.....................................m.....ooorRRrrRRo..........................................',
  '......................................o..ooLHHHrrRRoo...........................................',
  '.....................................omooLLsssrRRoRRRo..........................................',
  '.....................................orLVVVsssRsRRooo...........................................',
  '...................o.................oVmeVsssssRSoVVVo.......................o..................',
  '..................oRo...............oVLLLssssssrSoVVVo......................oRo.................',
  '..................oroo...............oVVVVVVVVVVroVVVVo....................ooro.................',
  '...................orLoo.............orBBBBBBBBBorVVVVVo.................ooLro..................',
  '................oooVssLLoo............ooooooooooSSSVVVVVo..............ooLLssVooo...............',
  '..............ooVVVVssssLLoo...............oVVVSSSSSVVVVo............ooLLssssVVVVoo.............',
  '............ooVVVWWVVWssssLLoo.............oVVVVSSSSSVVVo..........ooLLssssWVVWWVVVoo...........',
  '.........oooVVWWWWVWVWWxssssLLo............oVVVVSSSSSSVVVo........oLLssssxWWVWVWWWWVVooo........',
  '......oooVVWWWWWWWVWWVWwwxssssLo...........oVLVVVSSSSSRVVo.......oLssssxwwWVWWVWWWWWWWVVooo.....',
  '..o.ooVVVWWWWWwWWVWWWVWwwwwxsssLoo........oBBBVVVVSSSSVVVo.....ooLsssxwwwwWVWWWVWWwWWWWWVVVoo.o.',
  '.oroVVVWWWWwwwWWVWWWWVWWwwwwxxssLLo........oVVVVVVSSSSSVVo....oLLssxxwwwwWWVWWWWVWWwwwWWWWVVVoro',
  '.oVVWWWWWwwwwwWWVWWWWVWWwwwwwwxsxsLo.......oLVVVVVSSSSSVVo...oLsxsxwwwwwwWWVWWWWVWWwwwwwWWWWWVVo',
  '..oooVVwwwwwwWWVWWwWWVWWwwwwwwwxsssLo......oVVVVVVSSSSSVRo..oLsssxwwwwwwwWWVWWwWWVWWwwwwwwVVooo.',
  '.....oVVwwwwwWVVWWwwWVWWwwwwwwwwxxssLo....oBBBVVVVSSSSSVVo.oLssxxwwwwwwwwWWVWwwWWVVWwwwwwVVo....',
  '......oVVwwwWWVWWwwwWVWWwwwwwwwwwxxsLo.....oLVVVVVSSSSSVVo.oLsxxwwwwwwwwwWWVWwwwWWVWWwwwVVo.....',
  '......oVVwwWWVVWwwwwWWVWwwwwwwwwwwxxsLo....oVVVVVVSSSSSVVooLsxxwwwwwwwwwwWVWWwwwwWVVWWwwVVo.....',
  '.......oVVwWWVWWwwwwWWVWWwwwwwwwwwwxssLo...oVVVVVSSSSSSVRoLssxwwwwwwwwwwWWVWWwwwwWWVWWwVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwxssLo..oBLBVSSSSSSVVVLssxwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '.......oVVWWVWWwwwwwWWVWWwwwwwwwwwwwwxssLo.oVVVSSSSSSSVVVssxwwwwwwwwwwwwWWVWWwwwwwWWVWWVVo......',
  '........oVWVWWwwwwwwWWVWWwwwwwwwwwwwwwxsso.oVVSSSSSSSSRVssxwwwwwwwwwwwwwWWVWWwwwwwwWWVWVo.......',
  '........oVVWWwwwwwwwwWVWWwwwwwwwwwwwwwwxso.oVSBLBSSSSVVVsxwwwwwwwwwwwwwwWWVWwwwwwwwwWWVVo.......',
  '........oVVWWwwwwwwwwWWVWwwwwwwwwwwwwwwVssooVSSSSSSSVVVVsVwwwwwwwwwwwwwwWVWWwwwwwwwwWWVVo.......',
  '........oVWVVVwwwwwwwWWVWwwwwwwwwwwwVVVVVssoSSSSSSSSVVVVVVVVVwwwwwwwwwwwWVWWwwwwwwwVVVWVo.......',
  '.......orVVVVVVVVVwwwWWVWWwwwwwwwwVVVVoooosoVSSSSSSVVVsLVVVVVVVwwwwwwwwWWVWWwwwVVVVVVVVVro......',
  '.......oVoooooooVVVVwWWVWWwwwwwVVVVooo....ooVSSSSSVVVssssLVoooVVVVwwwwwWWVWWwVVVVoooooooVo......',
  '........o.......ooVVVWWVWWwwwwVVVoo........oVVVSVVVVVsssSsVo..ooVVVwwwwWWVWWVVVoo.......o.......',
  '..................ooVVWVWWwwVVVoo...........oooVLLssssSSSSVo....ooVVVwwWWVWVVoo.................',
  '....................oVVVWWwVVVo..............oVHLsssSsSSSSVVo.....oVVVwWWVVVo...................',
  '.....................oVWVVVVoo..............oVVLLsssSSSSSSSVo......ooVVVVWVo....................',
  '......................oVVVVo................oVLLsssSSSSSSSSVo........oVVVVo.....................',
  '.......................orVo.................oVHsssssSSSSSSSVo.........oVro......................',
  '.......................oVo..................oVVVVVVVVSSSSSSVVo.........oVo.......ooooo..........',
  '........................o...................oVVVSSSVVSSSSHSSVo..........o.......oVVRVVooooo.....',
  '............................................oVVSSSSSVSSSsssVVo.................oVVSLSSRSVVVo....',
  '...........................................oVVSSSSSSVSLssssso.................oVVSLSSSLSLSVo....',
  '...........................................oVVSSLSSSVSVVVVVVVoooo............oVVRSSSSSSSSLSVo...',
  '...........................................oVVSSSSSVVsVVLSSVVsVVVoooooo......oVVLSSSVSSSSSRSVo..',
  '...........................................oVSSLSSSVVsVSSSSSVVVVVVVVVVVoooooooVSLSVVVVVSSSLSSo..',
  '...........................................oVSSSSSVVSsVSSLSSVVSVVVVVVVVVVVVVVoVSSRVVVVVVSLSSSo..',
  '...........................................oVSLSSSVVSSVSSSSSSVSSVVVVVVVVVVVVVVVVSLVVVVVVSRSSSo..',
  '...........................................oVSSSSSVVSSVVSSSLSRSSSVVVVVVVVVVVVVVVSSVVVVVSSSSSVo..',
  '...........................................oVLSSSVVVSSVVSSSSSVSSSSVVVVVVVVVVVVVVSSSVVVSSSSSVo...',
  '...........................................oVSSSSVVVSSSVVSSSLVSSSSVVVVVVVVVVVVVVrrrVVVSLSSSVo...',
  '...........................................oVSLSSVVVSSSVVSSSSVSSSSSSSVVVVVVVVVVVVRVVVSSSSSSo....',
  '...........................................oVSSSSVVooSSVVSSLSVSSLRSSSSSVVVVVVVVVVVVVVSRSSSVo....',
  '...........................................oVSSLSVVooSSVVSSSSVSSSSSLSSSSSSVVVVVVVVSSSSLSSSo.....',
  '...........................................oVVVVVVVVVVVVVVVVVVVVSSSSSSSLSSSRSSSSSSSLSSSSSVo.....',
  '...........................................oVsSVsSVsSVVsSVsSVsSVSSSSSSSSSLSSSSSSRSSSSSSSSo......',
  '...........................................oVSSVSSVSSVVSSVSSVSSVSSSSSSSSSSSSSLSSLSSSSSSSVo......',
  '...........................................oVSSVSSVSSVVSSVSSVSSVooSSSSSSSSSSSSSSSSSSSSVoo.......',
  '...........................................oVVVVVVVVVVVVVVVVVVVVo.ooSSSSSSSSSSSSSSSSSoo.........',
  '............................................oRRoRRoRRooRRoRRoRRo....oooSSSSSSSSSSSSoo...........',
  '.............................................oo.oo.oo..oo.oo.oo........oooooooooooo.............',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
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

/**
 * Split the dragon's single blocky lower body into two legs with a gap.
 * Every frame shares the same leg block (x 43-60, rows 43-60), so the gap is
 * carved below the belly: one pixel at the crotch, widening to three at the
 * feet, with both inner edges outlined so the legs read as separate columns.
 */
function splitDragonLegs(frame: PixelFrame): PixelFrame {
  const rows = frame.map((row) => row.split(''))
  const put = (x: number, y: number, ch: string): void => {
    if (rows[y]?.[x] !== undefined) rows[y][x] = ch
  }
  for (let y = 47; y <= 60; y++) {
    const half = y < 49 ? 0 : 1
    for (let x = 53 - half; x <= 53 + half; x++) put(x, y, '.')
    put(52 - half, y, 'o')
    put(54 + half, y, 'o')
  }
  return rows.map((row) => row.join(''))
}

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
    frames: [DRAGON_0, DRAGON_1, DRAGON_2, DRAGON_3, DRAGON_4, DRAGON_5].map(splitDragonLegs),
    frameMs: 200,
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
