/**
 * Regional ground tiles and consequence particles for Pixelworld.
 *
 * Ground tiles are native 16x16, one static frame each, and fully opaque.
 * Their mottling is generated from periodic value noise and every feature
 * (cracks, pebbles, leaves, reeds, puddles, strata) is placed with wrapped
 * coordinates, so neighbouring copies meet without a seam, grid line, or
 * border. Light falls from the top left; shade piles into the bottom right.
 *
 * Particles are small 8-16px consequence sprites with a transparent
 * background, one frame each, drawn with hard pixels and the same top-left
 * light. '.' is transparent.
 *
 * Conventions:
 * - Every frame row is exactly the frame width.
 * - Each character maps to a color in that sprite's own palette.
 * - `frameMs` is how long one frame is held before advancing. Every sprite
 *   here is static, so each holds its single frame for 1000ms.
 */

import type { PixelFrame, PixelPalette, PixelSprite } from '~/utils/pixel-sprite-types'

/* ------------------------------------------------------------------ */
/* Ground palettes                                                     */
/* ------------------------------------------------------------------ */

const ASH_GROUND_PALETTE: PixelPalette = {
  a: '#2b262a', // ash base
  b: '#3a3339', // ash light
  c: '#211d21', // ash dark
  d: '#4a4248', // ash fleck
  r: '#7a2e1e', // ember dim
  R: '#b8482a', // ember
  y: '#e08a3a', // ember hot
}

const JUNGLE_PALETTE: PixelPalette = {
  a: '#243d26', // floor base
  b: '#2e4a2c', // floor light
  c: '#1a2f1e', // floor dark
  d: '#3a5a34', // moss light
  e: '#4a6b3c', // moss highlight
  l: '#6b4a2a', // leaf litter
  L: '#8a6236', // litter light
  m: '#5f8a3e', // fern
}

const MARSH_PALETTE: PixelPalette = {
  a: '#3a3424', // mud base
  b: '#463e2a', // mud light
  c: '#2c281c', // mud dark
  d: '#524a32', // mud highlight
  w: '#4a5a52', // wet sheen
  W: '#6a7a6a', // glint
  r: '#5a6a32', // reed stem
  R: '#7a8a42', // reed tip
}

const GRAVEL_PALETTE: PixelPalette = {
  a: '#4a4a4e', // gravel base
  b: '#3a3a3e', // gravel dark
  c: '#5e5e62', // gravel light
  d: '#74747a', // pebble highlight
  e: '#2e2e32', // deep gap
}

const ICE_PALETTE: PixelPalette = {
  a: '#a8d4e4', // ice base
  b: '#c8e8f2', // ice light
  c: '#8fbcd0', // ice shade
  d: '#eefaff', // glint
  k: '#6a9cb8', // crack
  K: '#5a8aa8', // deep crack
}

const PAVING_PALETTE: PixelPalette = {
  j: '#3a3630', // joint
  s: '#6b665c', // stone base
  l: '#807a6e', // stone light
  h: '#948d80', // stone highlight
  d: '#565148', // stone shade
  m: '#4a5a3a', // moss
  k: '#2e2a26', // crack
}

const RED_ROCK_PALETTE: PixelPalette = {
  a: '#7a3a2a', // rock base
  b: '#964a32', // rock light
  c: '#5a2a22', // rock dark
  d: '#b0603c', // rock highlight
  e: '#46201a', // rock deep
  k: '#3a1814', // crack
}

const CRYSTAL_PALETTE: PixelPalette = {
  a: '#a8a3d0', // crystal base
  b: '#c4c0e4', // crystal light
  c: '#8f8abc', // crystal shade
  d: '#f0eeff', // facet glint
  s: '#7d78a8', // faint seam
  v: '#b89ad8', // violet facet
  k: '#6a6598', // deep seam
}

const FAE_PALETTE: PixelPalette = {
  a: '#22382a', // moss base
  b: '#2c4632', // moss light
  c: '#182a20', // moss dark
  d: '#3a5a3c', // moss highlight
  t: '#2f6a60', // teal glow dim
  T: '#5fb8a4', // teal glow
  w: '#eef6e0', // moonpetal white
  p: '#c8d8b0', // moonpetal pale
}

const MOOR_PALETTE: PixelPalette = {
  j: '#2a2431', // joint ink
  s: '#8a8274', // stone base
  l: '#a0988a', // stone light
  h: '#b8b0a0', // stone highlight
  d: '#6e675c', // stone shade
  m: '#4a5a3a', // moss
  k: '#3a342e', // crack
  r: '#8a7a5a', // rune chip
  R: '#b8a878', // rune mark
}

/* ------------------------------------------------------------------ */
/* Ground frames                                                       */
/* ------------------------------------------------------------------ */

const ASH_A: PixelFrame = [
  'abaddddbdbbbbbba',
  'aabbddddbbbdbbba',
  'aaaabbrddbbbbbba',
  'abbbbbrbbbdddbba',
  'abbaarrbbbdddbba',
  'bbbbarbbabdddbaa',
  'bbbaarbbabdbbbaa',
  'aaaaaaaaabbbaaac',
  'aacaaacaaabbbbba',
  'caacaacaaabaaaac',
  'aabacabaaaaaacac',
  'ababbddbaaaaaacc',
  'bbbbrrrRrrrrracc',
  'baabbbbaaaaaccaa',
  'aaabbbabbaaacaaa',
  'aabbbbbabbbabaaa',
]

const ASH_B: PixelFrame = [
  'bddbabdbrbbddbbb',
  'bdbbaabrbrdbdbba',
  'dbbbbaaaabrrbbab',
  'ddbbbbbbbbbrrbbd',
  'dddddbbbddbbbyrb',
  'dbbbbbbbbbbddbRr',
  'baaaabbrabbdbbbr',
  'abaacaaaaabbdbbr',
  'abbaaccaaaadbdba',
  'bbbaaacababbbbab',
  'bbbbaaabbabbaaab',
  'bbdbbbrbaaabbbaa',
  'bbbddbbabbabbbbb',
  'bbbrbrbbbbbbbbbb',
  'aabbabrbbbbbbdbb',
  'bbbbabbrabbbdbaa',
]

const JUNGLE_A: PixelFrame = [
  'lbbaabbbbabbbbLl',
  'caaaabaababbbbbc',
  'aaacaabbbbbbaaaa',
  'caaaaaaabbbaaaac',
  'ccaaaacbbacaaaac',
  'caaaaabbbbbaaaaa',
  'aaaabddbdbdbaaba',
  'Lmbbdbdbdbdbbbaa',
  'lcddbbbbbdddbbba',
  'lmLLlLbbbbbbddbb',
  'dblcclcabaabbdbb',
  'bblcalcaaaabmbdb',
  'bbdaaaaacccmaaLb',
  'ddbacaacacaaaalc',
  'dbbaaaaaaaaabalc',
  'abbaaaaaaaabaaaa',
]

const JUNGLE_B: PixelFrame = [
  'aalcdbaaaabbbbba',
  'abbdddbaaababbbb',
  'bbbdddbbaLaabbba',
  'babbaaabalcaaaaa',
  'baaacaabdlcaaaaa',
  'baaabaaabbaaeaad',
  'baaabbaaaaeambaa',
  'aaaaaacaeammbbba',
  'aaabaacammbbbdba',
  'ababbaccaaabbbbb',
  'dbbbbaaccaaabbbb',
  'bbbddbaaaaLabbbb',
  'abbbddbabalcbLll',
  'bbddddaaaalcaacc',
  'aaLbddaacabaaccc',
  'calcdbaacdbaaaaa',
]

const MARSH_A: PixelFrame = [
  'ddbaaaaaaRdddrbb',
  'bbbaaaabbrrbbbbb',
  'ddbbabbbbrrbdddb',
  'dbdbbbawwrbbbbbb',
  'bdddbbwWWwbbbabb',
  'bbbbbbbwwcbbbbab',
  'baaaabbaccaaabbb',
  'bacacaaaaaabwwwa',
  'aaaaaaabbaawWWww',
  'aaaaaaaaaaabwwwa',
  'baaaaaaacaabbbba',
  'aaaaacccaabbaaaa',
  'aacacccaaRaaaRcc',
  'aacaccaacRabbRcc',
  'aaaaccaaarabrraa',
  'baaacaaaaRbbbrrb',
]

const MARSH_B: PixelFrame = [
  'dRdddrbacaaacaab',
  'bRdddrraaaaaaabR',
  'arbddrbbaabaaabR',
  'crbbwwbaabbbbbbr',
  'rrawWWwaabbbbbbr',
  'crrbwwbaaaabbbbr',
  'arabdbbaccabbbaa',
  'bbbbbbbaaaaRbbbb',
  'dddddbbaaaaRbbdR',
  'bbbbbbaaaaarbbdR',
  'bbaaabbbbbarbbrr',
  'rbaacaabbbbrrbbr',
  'dbcaaaabbbbrbbbr',
  'dbaaaaabbbbbbbab',
  'ddbbbRbacabbaabb',
  'dbbbbRbacaaacaab',
]

const GRAVEL_A: PixelFrame = [
  'ccbacccccaaccdaa',
  'bbaaccccaaccddaa',
  'bacccacaaacccadc',
  'bacccaaaaaacdccc',
  'baccccabbaacccbb',
  'aaaaccabbaacddad',
  'aaaacccabaaaaaaa',
  'aaaaaaaaacaaabab',
  'abbaaaacdcaababb',
  'aaaaaadaccabbdaa',
  'acaaacaaccabbaaa',
  'acbaacccccadabaa',
  'ccbaaaccccbaaaaa',
  'bbaaaccccaabbaab',
  'daaacccaaaaaaaab',
  'acbcccccacaaacda',
]

const GRAVEL_B: PixelFrame = [
  'cbabbcbbaacccccc',
  'baacccaaacbccccb',
  'dcaaacaaccbdcccd',
  'dcaaaaacbbddccdd',
  'dcccacbcccddccdd',
  'ccccccbccdcccccd',
  'cccabbaccccccccc',
  'ccccccacccaaaccb',
  'dccccdbaaaaaaccb',
  'cccccbbbcccacbbc',
  'cacccccbaccccccc',
  'adbcdbbcccccccca',
  'bbbcdcccdcaccdba',
  'aaaccccccacddbba',
  'aaaccbacbaabdbcc',
  'cbaccbccbaacbbaa',
]

const ICE_A: PixelFrame = [
  'bbbacbbbbbabddbb',
  'bkkaaaabbbbbbdbb',
  'aakkaaabbbbbbbba',
  'aabbdbbbbbbbbbba',
  'aaaaakbbddbbbbbb',
  'aaaabbKbbbbdabbb',
  'aaaaaaaKaaaaabba',
  'aaaaaaaakcaabbaa',
  'aaaaaaacckcaaaba',
  'dbbaaaaaackabaaa',
  'bdbbcabbaabkbbca',
  'bbbaababbbbbbbbb',
  'dbbbababbbbbabdb',
  'bbbaaababbbbbbbb',
  'baacccbaabbbdbbd',
  'bbaccaabbabbbbbb',
]

const ICE_B: PixelFrame = [
  'abbddbbacabbabda',
  'bbbbbbbaabdbabbb',
  'bbbaaabbdbbbbabb',
  'bbaaaaaadbbbaaka',
  'aaaaaaaabbbaaaka',
  'aaaaadbabbbaaaka',
  'aaaaaabaabbbaaka',
  'aaaaaaababaaaakc',
  'accaabdaaaacaakc',
  'aaaaaaabbaaaackc',
  'aaabaaaaabaabacc',
  'aaaaaaaabbaabaaa',
  'aacaadaaaacaaaac',
  'aaaaaadaaaaabbaa',
  'kkkkkkkcaaabbbac',
  'aabbdbaacabbbbaa',
]

const PAVING_A: PixelFrame = [
  'jjjjjjjjjjjjjjjj',
  'jhlllllljhllllll',
  'jlllllldjlllllld',
  'jlddddddjldddddd',
  'jjjjjjjjjjjjjjjj',
  'lllljhlllllljhll',
  'llldjlddddddjlll',
  'ddddjlddddddjldd',
  'jjjjjjjjjjjjjjjj',
  'jhlllllljhllllll',
  'jlsssssdjldddddd',
  'jlddddddjldddddd',
  'jjjjjjjjjjjjjjjj',
  'lllljhlllllljhll',
  'llldjlllllldjlll',
  'ddddjlddddddjldd',
]

const PAVING_B: PixelFrame = [
  'jjjjjjjjjjjjkjkj',
  'jhlllllljhllllll',
  'jlddddddjlllllld',
  'jlddddddjldddddd',
  'jjjjjjjjjjjjjjjj',
  'mllljhlllllljhmm',
  'sssdjlddddddjlms',
  'ddddjlddddddjldd',
  'jjjjjjjjjjjjjjjj',
  'jhlllllljhllllll',
  'jlllllldjlsssssd',
  'jlddddddjldddddd',
  'jjjjjjjjjjjjjjjj',
  'lllljhlllllljhll',
  'llldjlsssssdjlll',
  'ddddjldddddkjkdk',
]

const RED_ROCK_A: PixelFrame = [
  'bbbbdbbkaakaaaab',
  'bbbbbbbbaaaaabbb',
  'bbbbebbbbbdbbbbb',
  'bbbbbbbbbbbbbbbb',
  'aaaaabbbbbbeebbb',
  'aaaaaaabbbbebbba',
  'aaaaaaeabbbbbeaa',
  'bbbbbaaaaaaaaaaa',
  'cccccbbaaaaaaadd',
  'cccccccbaaaaabbc',
  'cccceccebbbbbcdc',
  'bbbbbcccccccccdd',
  'daaaabbccccccdcd',
  'aaaaaaabckcccbba',
  'aaaeaaaddkkbbaaa',
  'bbbbbaaekkkaaaaa',
]

const RED_ROCK_B: PixelFrame = [
  'aabcccccccdbbaaa',
  'aaabbcccddddaaaa',
  'aaaeabbbbbdaaaaa',
  'bbaaaaaaaaaaabbb',
  'ebbaaaaaaddbkbbb',
  'ebebbaaaaabbkbbb',
  'bbebebbbbbbbkbdb',
  'bbbbbbbbbbbbkbbb',
  'aabbbbbbbbbbkaaa',
  'eaabdbbbbebaaaaa',
  'aaadabkkbbaaaaea',
  'bbaaaakaaaaaabbb',
  'ccbaeakaaaabbccc',
  'ccckbakaaabccccc',
  'cccecbbbdbcccccc',
  'bbkkcccccccccbbb',
]

const CRYSTAL_A: PixelFrame = [
  'aaaaaaaaaaaaabba',
  'aaaaaaaaaaaaaaaa',
  'aaabaaaaaaaaaaaa',
  'aaaadaaaaaaaaaaa',
  'aaaaaaaaaabbsaaa',
  'aaaaaaaaaaaaakaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaasaaaaaaaaa',
  'aaaaaskaaaaaavva',
  'aaaasaaaaaaaavaa',
  'aaaaaaaaaaaaaacc',
  'aaaaaaaaaaadaacc',
  'aavvcaaaaaaabaaa',
  'aavccaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
]

const CRYSTAL_B: PixelFrame = [
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaabaaaa',
  'ccaaaaaaaaaadaaa',
  'aaaaaaaaaaaaaaaa',
  'avvaaaaaaaaaaaaa',
  'avaaaaaasaaaaaaa',
  'aaaaaaakaaaaaaaa',
  'aaaaaasaaaaaaaaa',
  'aaaaaaaaaaaaaabb',
  'aaaaaaaaaaakaabb',
  'aaadaaaaaakvkaaa',
  'aaaabaaaaakdkvva',
  'aaaaaaaaaakkkvaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
]

const FAE_A: PixelFrame = [
  'aaaaaaaaddddaaaa',
  'aaaaaaaaadddaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaadtdadddaaaaa',
  'aaaatTtadddaaaaa',
  'aaaadtdaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaabbbaaaaaaa',
  'aaaaaaaaaadtdaaa',
  'aaaaaaaaaatTtaaa',
  'ccccaaaaaadtdaaa',
  'cccaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
]

const FAE_B: PixelFrame = [
  'aaaaaaaaabbaaaaa',
  'aaaaaaaaabbaaaaa',
  'aaaaaaaaaaaaddaa',
  'aaaaaaaadtdaddaa',
  'aaaaaaaatTtaaaaa',
  'aaaaaaaadtdaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaawaaa',
  'aaaaaaadddaaapaa',
  'aaaaawadddaaaadd',
  'aaaaaapaaaaaaadd',
  'aadtdaaaaaaaaaaa',
  'aatTtaaaaaaaaaaa',
  'aadtdaaaaaaaawaa',
  'aaaaaaaaaaaaaapa',
  'aaaaaaaaaaaaaaaa',
]

const MOOR_A: PixelFrame = [
  'jjjjjjjjjjjjjjjj',
  'jhlllllljhllllll',
  'jlsssssdjllssssd',
  'jssssssdjssssssd',
  'jssssssdjssssssd',
  'jjjjjmjjjjjmjjjj',
  'lllljllllllljlll',
  'lsssjlllssssjlll',
  'sssdjsssssssdjss',
  'sssdjsskssssdjss',
  'jjjmjjjjjjjmjjjj',
  'jhlllllljhllllll',
  'jssssssdjllssssd',
  'jssssssdjssssssd',
  'jssksssdjssssssd',
  'jsssssmdjsssssmd',
]

const MOOR_B: PixelFrame = [
  'jjjjjjjjjjjjjjjj',
  'jhlllllljhllllll',
  'jllssssdjllssssd',
  'jssssssdjssssssd',
  'jsskssssdjsssssd',
  'jjjjjmjjjjjmjjjj',
  'lllljllllllljlll',
  'lsssjlllrrrjllll',
  'sssdjsssrRrjssss',
  'sssdjsssrrrjssss',
  'jjjmjjjjjjjmjjjj',
  'jhlllllljhllllll',
  'jssssssdjllssssd',
  'jssssssdjssksssd',
  'jssssssdjssssssd',
  'jsssssmdjsssssmd',
]

/* ------------------------------------------------------------------ */
/* Particle palettes and frames                                        */
/* ------------------------------------------------------------------ */

const GRAIN_PALETTE: PixelPalette = {
  a: '#8a6a2a', // husk dark
  b: '#c9a24a', // grain body
  c: '#e8c86a', // grain light
  d: '#f6e6a8', // highlight
}

const GRAIN: PixelFrame = [
  '...aa...',
  '..abba..',
  '.adbbba.',
  'abccbbba',
  'abcccbba',
  '.abccba.',
  '..abba..',
  '...aa...',
]

const MILK_PALETTE: PixelPalette = {
  w: '#ffffff', // splash light
  c: '#f2f6fa', // milk body
  b: '#dbe6f0', // milk shade
  s: '#b8c8d8', // milk deep
}

const MILK: PixelFrame = [
  '........',
  '..ww....',
  '.wccw...',
  'wcccbw..',
  'wccbbw..',
  '.wbbsw..',
  '..ww....',
  '........',
]

const LETTER_PALETTE: PixelPalette = {
  o: '#4a3e36', // outline
  e: '#e8e0cc', // paper
  f: '#f6f0e0', // paper light
  d: '#cfc4a8', // paper shade
  s: '#b03a3a', // wax seal
  k: '#8a2a2a', // seal shade
}

const LETTER: PixelFrame = [
  '............',
  '..oooooooo..',
  '..offffffo..',
  '..ofeffefo..',
  '..oefssfeo..',
  '..oesskseo..',
  '..oeeeeeeo..',
  '..oooooooo..',
  '............',
]

const GHOST_PALETTE: PixelPalette = {
  o: '#5a6a80', // outline
  w: '#f4f8ff', // body light
  c: '#e2ecf8', // body
  b: '#c8d8ea', // body shade
  e: '#3a4a60', // eyes
}

const GHOST: PixelFrame = [
  '....oooo....',
  '..oowwwwoo..',
  '.owwwwwwwwo.',
  '.owwwwwwwwo.',
  '.owwewwewwo.',
  '.owwewwewwo.',
  '.owwwwwwwwo.',
  '.owwwwwccwo.',
  '.owwwwcccwo.',
  '.owwwcccwo..',
  '.owococo....',
  '..o.o.o.....',
]

const BUBBLE_PALETTE: PixelPalette = {
  o: '#5a8ab0', // rim
  b: '#a8d8f0', // body
  c: '#7ab8dc', // shade
  w: '#e8f8ff', // highlight
}

const BUBBLE: PixelFrame = [
  '..oooo..',
  '.obbbbo.',
  'obwwbbbo',
  'obwbbbbo',
  'obbbbbco',
  'obbbbcco',
  '.obccco.',
  '..oooo..',
]

const EMBER_PALETTE: PixelPalette = {
  o: '#8a2a18', // rim
  y: '#f0a030', // glow
  w: '#ffe9a0', // core
}

const EMBER: PixelFrame = [
  '........',
  '..oooo..',
  '.oyyyyo.',
  'oywwwwyo',
  'oywwwwyo',
  '.oyyyyo.',
  '..oooo..',
  '........',
]

const SMOKE_PALETTE: PixelPalette = {
  d: '#4a4a52', // smoke dark
  m: '#6a6a74', // smoke mid
  l: '#8a8a94', // smoke light
  h: '#a8a8b2', // smoke highlight
}

const SMOKE: PixelFrame = [
  '............',
  '....dddd....',
  '..ddlllld...',
  '.dllllllmd..',
  '.dlllllmmd..',
  'dlllllmmmmd.',
  'dllllmmmmmd.',
  '.dmmmmmmmd..',
  '..dmmmmmd...',
  '...ddddd....',
  '............',
  '............',
]

const STEAM_PALETTE: PixelPalette = {
  w: '#f8fcff', // steam light
  c: '#e0eef6', // steam body
  b: '#c4dce8', // steam shade
}

const STEAM: PixelFrame = [
  '...ww.....',
  '..wccw....',
  '...wccw...',
  '..wwccw...',
  '.wccww....',
  '.wccw.....',
  '..wccw....',
  '...wccw...',
  '..wwccw...',
  '.wccww....',
  '..ww......',
  '..........',
]

const ASH_PALETTE: PixelPalette = {
  d: '#4a4a4e', // flake dark
  m: '#6a6a70', // flake mid
  l: '#8a8a90', // flake light
}

const ASH: PixelFrame = [
  '..dd....',
  '.dmld...',
  'dmllmd..',
  '.dmld...',
  '..dd....',
  '........',
  '........',
  '........',
]

const SNOW_PALETTE: PixelPalette = {
  w: '#ffffff', // flake core
  c: '#d8ecf8', // flake tip
}

const SNOW: PixelFrame = [
  '...cc...',
  'c..cc..c',
  '.c.ww.c.',
  '..wwww..',
  '..wwww..',
  '.c.ww.c.',
  'c..cc..c',
  '...cc...',
]

const PETAL_PALETTE: PixelPalette = {
  p: '#e88aa8', // petal edge
  q: '#f4b0c4', // petal body
  r: '#c86a8a', // petal shade
  w: '#ffe0e8', // petal light
}

const PETAL: PixelFrame = [
  '...pp...',
  '..pwwp..',
  '.pqwwqp.',
  '.pqqqqp.',
  '..pqqp..',
  '..prrp..',
  '...pp...',
  '........',
]

const SPORE_PALETTE: PixelPalette = {
  g: '#4a7a3a', // spore rim
  l: '#7ab05a', // spore body
  w: '#c8e8a0', // spore dot
}

const SPORE: PixelFrame = [
  '........',
  '..gggg..',
  '.gllllg.',
  'gllwlllg',
  'gllllwlg',
  '.gllllg.',
  '..gggg..',
  '........',
]

const COIN_PALETTE: PixelPalette = {
  o: '#8a6a1a', // rim
  g: '#c9a02a', // gold
  y: '#e8c85a', // gold light
  w: '#fff0b0', // highlight
  d: '#a87e1e', // gold shade
}

const COIN: PixelFrame = [
  '...oooo...',
  '..oyyyyo..',
  '.oywwyygo.',
  '.oywyyygo.',
  '.oyyyyggo.',
  '.oyyygggo.',
  '.ogygggdo.',
  '..ogggdo..',
  '...oooo...',
  '..........',
]

const FISH_PALETTE: PixelPalette = {
  b: '#3a6a8a', // fish body
  l: '#5a8aa8', // fish light
  d: '#2a4a62', // fish shade
  e: '#e8e8e8', // eye
}

const FISH: PixelFrame = [
  '............',
  '...bbbb.....',
  '..blllbb....',
  '.blllebbbb..',
  'blllllbbbbb.',
  '.bllllbbbb..',
  '..bbbbbb....',
  '....bb......',
]

const BIRD_PALETTE: PixelPalette = {
  d: '#2a2a30', // body
  m: '#4a4a52', // wing
  l: '#6a6a74', // wing light
}

const BIRD: PixelFrame = [
  '..........',
  '.mm....mm.',
  'mmml..lmmm',
  '.mmlddmmm.',
  '...dddd...',
  '....dd....',
  '..........',
  '..........',
]

const FEATHER_PALETTE: PixelPalette = {
  q: '#f8f0d8', // cream quill
  a: '#7a5428', // tawny dark
  b: '#a87840', // tawny base
  c: '#c89858', // tawny light
  d: '#e8d8b0', // downy pale
}

const FEATHER: PixelFrame = [
  '.........d......',
  '.......dcqba....',
  '.......dcqba....',
  '.....dccqbba....',
  '......ccqbba....',
  '....dcccqbbb....',
  '....cccqbbbad...',
  '...dcccqbbb.....',
  '....cccqbbba....',
  '..dcccqbbb......',
  '....ccqbba......',
  '...dccqbb.......',
  'd..ccqbba.......',
  '...dcqb.........',
  '...ddqda........',
  '...q............',
]

const SPARK_PALETTE: PixelPalette = {
  w: '#fff6c8', // spark core
  y: '#ffd05a', // spark hot
  o: '#f09030', // ember
  r: '#c85a20', // ember dim
  d: '#7a2a14', // trail dark
}

const SPARK: PixelFrame = [
  '................',
  '................',
  '.........y......',
  '........ywy.....',
  '........ywwy....',
  '.........yy.....',
  '........o.......',
  '.......o..y.....',
  '......o.........',
  '..o..o..........',
  '....r...........',
  '...r............',
  '..d.............',
  '................',
  '................',
  '................',
]

const SPLASH_PALETTE: PixelPalette = {
  w: '#f4fbff', // foam light
  c: '#cfeaf6', // foam body
  b: '#9ac8e0', // foam shade
  d: '#6a9ab8', // foam deep
}

const SPLASH: PixelFrame = [
  '................',
  '................',
  '....w......w....',
  '....w......w....',
  '................',
  '...c........c...',
  '...c...ww...c...',
  '..c...cwwc...c..',
  '..c..c.ww.c..c..',
  '..b.c..ww..c.b..',
  '..bbccwwwwccbb..',
  '...bbbbbbbbbb...',
  '....dddddddd....',
  '................',
  '................',
  '................',
]

/**
 * Region floors were authored on a 16px grid, but the world's native tile is
 * 32px (the grass sprite sets the scale). Drawn at natural size they left a
 * 16px ring of base green around every tile. Upscale 2x so each floor fills
 * its cell and tiles seamlessly, exactly as the coarse terrain art intends.
 */
function upscaleFloor(frame: PixelFrame): PixelFrame {
  const out: string[] = []
  for (const row of frame) {
    const doubled = row
      .split('')
      .map((ch) => ch + ch)
      .join('')
    out.push(doubled, doubled)
  }
  return out
}

export const regionSprites: {
  ground: Record<string, PixelSprite>
  particles: Record<string, PixelSprite>
} = {
  ground: {
    ashA: { palette: ASH_GROUND_PALETTE, frames: [upscaleFloor(ASH_A)], frameMs: 1000 },
    ashB: { palette: ASH_GROUND_PALETTE, frames: [upscaleFloor(ASH_B)], frameMs: 1000 },
    jungleA: { palette: JUNGLE_PALETTE, frames: [upscaleFloor(JUNGLE_A)], frameMs: 1000 },
    jungleB: { palette: JUNGLE_PALETTE, frames: [upscaleFloor(JUNGLE_B)], frameMs: 1000 },
    marshA: { palette: MARSH_PALETTE, frames: [upscaleFloor(MARSH_A)], frameMs: 1000 },
    marshB: { palette: MARSH_PALETTE, frames: [upscaleFloor(MARSH_B)], frameMs: 1000 },
    gravelA: { palette: GRAVEL_PALETTE, frames: [upscaleFloor(GRAVEL_A)], frameMs: 1000 },
    gravelB: { palette: GRAVEL_PALETTE, frames: [upscaleFloor(GRAVEL_B)], frameMs: 1000 },
    iceA: { palette: ICE_PALETTE, frames: [upscaleFloor(ICE_A)], frameMs: 1000 },
    iceB: { palette: ICE_PALETTE, frames: [upscaleFloor(ICE_B)], frameMs: 1000 },
    pavingA: { palette: PAVING_PALETTE, frames: [upscaleFloor(PAVING_A)], frameMs: 1000 },
    pavingB: { palette: PAVING_PALETTE, frames: [upscaleFloor(PAVING_B)], frameMs: 1000 },
    redRockA: { palette: RED_ROCK_PALETTE, frames: [upscaleFloor(RED_ROCK_A)], frameMs: 1000 },
    redRockB: { palette: RED_ROCK_PALETTE, frames: [upscaleFloor(RED_ROCK_B)], frameMs: 1000 },
    crystalA: { palette: CRYSTAL_PALETTE, frames: [upscaleFloor(CRYSTAL_A)], frameMs: 1000 },
    crystalB: { palette: CRYSTAL_PALETTE, frames: [upscaleFloor(CRYSTAL_B)], frameMs: 1000 },
    faeA: { palette: FAE_PALETTE, frames: [upscaleFloor(FAE_A)], frameMs: 1000 },
    faeB: { palette: FAE_PALETTE, frames: [upscaleFloor(FAE_B)], frameMs: 1000 },
    moorA: { palette: MOOR_PALETTE, frames: [upscaleFloor(MOOR_A)], frameMs: 1000 },
    moorB: { palette: MOOR_PALETTE, frames: [upscaleFloor(MOOR_B)], frameMs: 1000 },
  },
  particles: {
    grain: { palette: GRAIN_PALETTE, frames: [GRAIN], frameMs: 1000 },
    milk: { palette: MILK_PALETTE, frames: [MILK], frameMs: 1000 },
    letter: { palette: LETTER_PALETTE, frames: [LETTER], frameMs: 1000 },
    ghost: { palette: GHOST_PALETTE, frames: [GHOST], frameMs: 1000 },
    bubble: { palette: BUBBLE_PALETTE, frames: [BUBBLE], frameMs: 1000 },
    ember: { palette: EMBER_PALETTE, frames: [EMBER], frameMs: 1000 },
    smoke: { palette: SMOKE_PALETTE, frames: [SMOKE], frameMs: 1000 },
    steam: { palette: STEAM_PALETTE, frames: [STEAM], frameMs: 1000 },
    ash: { palette: ASH_PALETTE, frames: [ASH], frameMs: 1000 },
    snow: { palette: SNOW_PALETTE, frames: [SNOW], frameMs: 1000 },
    petal: { palette: PETAL_PALETTE, frames: [PETAL], frameMs: 1000 },
    spore: { palette: SPORE_PALETTE, frames: [SPORE], frameMs: 1000 },
    coin: { palette: COIN_PALETTE, frames: [COIN], frameMs: 1000 },
    fish: { palette: FISH_PALETTE, frames: [FISH], frameMs: 1000 },
    bird: { palette: BIRD_PALETTE, frames: [BIRD], frameMs: 1000 },
    feather: { palette: FEATHER_PALETTE, frames: [FEATHER], frameMs: 1000 },
    spark: { palette: SPARK_PALETTE, frames: [SPARK], frameMs: 1000 },
    splash: { palette: SPLASH_PALETTE, frames: [SPLASH], frameMs: 1000 },
  }
}
