/**
 * High-resolution sprite bank for Willow Hollow.
 *
 * This module is the single integration point between the specialized
 * 32px sprite modules and the renderer. It keeps the renderer's existing
 * `terrainSprites`, `propSprites`, and `playerSprites` contracts while
 * replacing the old 16px bank with native 32px art.
 */

import { gothicSprites } from '~/utils/pixel-sprite-gothic'
import { witchwoodSprites } from '~/utils/pixel-sprite-witchwood'
import { romanSprites } from '~/utils/pixel-sprite-roman'
import { portalSprites } from '~/utils/pixel-sprite-portal'
import { adventureSprites } from '~/utils/pixel-sprite-adventure'
import { homeSprites } from '~/utils/pixel-sprite-home'
import { frontierSprites } from '~/utils/pixel-sprite-frontier'
import { wildlandSprites } from '~/utils/pixel-sprite-wildlands'
import { harborSprites } from '~/utils/pixel-sprite-harbor'
import { ferrySprites } from '~/utils/pixel-sprite-ferry'
import { eastSetpieceSprites } from '~/utils/pixel-sprite-setpieces-east'
import { setpieceSouthSprites } from '~/utils/pixel-sprite-setpieces-south'
import { grandShipSprites } from '~/utils/pixel-sprite-grandships'
import { mountSprites } from '~/utils/pixel-sprite-mounts'
import { foeSprites } from '~/utils/pixel-sprite-foes'
import { terrainSpriteSet as baseTerrainSprites } from '~/utils/pixel-sprite-terrain'
import { waterSprites } from '~/utils/pixel-sprite-water'
import { cliffSprites } from '~/utils/pixel-sprite-cliff'
import { grassSprites } from '~/utils/pixel-sprite-grass'
import { playerSpriteSet } from '~/utils/pixel-sprite-player'
import { fishSprites } from '~/utils/pixel-sprite-fish'
import { bugSprites } from '~/utils/pixel-sprite-bugs'
import { birdSprites } from '~/utils/pixel-sprite-birds'
import { farmSprites } from '~/utils/pixel-sprite-farm'
import { buildingSprites } from '~/utils/pixel-sprite-buildings'
import { animalSprites } from '~/utils/pixel-sprite-animals'
import { cozySprites } from '~/utils/pixel-sprite-cozy'
import { villageSprites } from '~/utils/pixel-sprite-village'
import { shoreSprites } from '~/utils/pixel-sprite-shore'
import { pineSprite } from '~/utils/pixel-sprite-tree-pine'
import { willowSprite } from '~/utils/pixel-sprite-tree-willow'
import { oakSprite } from '~/utils/pixel-sprite-tree-oak'
import { bushSprite } from '~/utils/pixel-sprite-tree-bush'
import { rockSprite } from '~/utils/pixel-sprite-tree-rock'
import { legacyPropSprites } from '~/utils/pixel-sprites'
import { magicSprites } from '~/utils/pixel-sprite-magic'
import { magicCreatureSprites } from '~/utils/pixel-sprite-magic-creatures'
import { winterSprites } from '~/utils/pixel-sprite-winter'
import { volcanoSprites } from '~/utils/pixel-sprite-volcano'
import { desertSprites } from '~/utils/pixel-sprite-desert'
import { blossomSprites } from '~/utils/pixel-sprite-blossom'
import { ruinsSprites } from '~/utils/pixel-sprite-ruins'
import { mountainSprites } from '~/utils/pixel-sprite-mountains'
import { castleSprites } from '~/utils/pixel-sprite-castle'
import { monumentsSprites } from '~/utils/pixel-sprite-monuments'
import { hauntedJungleSprites } from '~/utils/pixel-sprite-jungle'
import { volcanicSprites } from '~/utils/pixel-sprite-volcano'
import { dragonSprites } from '~/utils/pixel-sprite-dragon'
import { wildsSprites } from '~/utils/pixel-sprite-wilds'
import { regionSprites } from '~/utils/pixel-sprite-regions'
import { garrisonSprites } from '~/utils/pixel-sprite-garrison'
import { bridgeSprites } from '~/utils/pixel-sprite-bridges'
import { fantasySprites } from '~/utils/pixel-sprite-fantasy'
import { southSprites } from '~/utils/pixel-sprite-south'
import { armySprites } from '~/utils/pixel-sprite-army'
import { hamletSprites } from '~/utils/pixel-sprite-hamlet'
import { peopleSprites } from '~/utils/pixel-sprite-people'
import { phoenixSprite } from '~/utils/pixel-sprite-phoenix'
import { dragonRoostSprite, mothSprite } from '~/utils/pixel-sprite-roost'
import { miningSprites } from '~/utils/pixel-sprite-mining'
import { homesteadSprites } from '~/utils/pixel-sprite-homestead'
import { frostSprites } from '~/utils/pixel-sprite-frost'
import {
  dragonDenSprite,
  dragonSprite,
  frozenFallsSprite,
  lavaFallSprite,
  princessSprite,
  princessTowerSprite,
  waterfallSprite
} from '~/utils/pixel-sprite-landmarks'

export const terrainSprites = {
  ...baseTerrainSprites,

  // Organic grass cuts, selected per tile by the renderer's hash.
  grassA: grassSprites.a,
  grassB: grassSprites.b,
  grassC: grassSprites.c,
  grassD: grassSprites.d,
  grassE: grassSprites.e,

  // Native 32px water and shoreline overlays.
  water: waterSprites.base,
  waterEdgeN: waterSprites.edgeN,
  waterEdgeS: waterSprites.edgeS,
  waterEdgeE: waterSprites.edgeE,
  waterEdgeW: waterSprites.edgeW,
  waterCornerNE: waterSprites.cornerNE,
  waterCornerNW: waterSprites.cornerNW,
  waterCornerSE: waterSprites.cornerSE,
  waterCornerSW: waterSprites.cornerSW,

  // Tall cliff faces and their cap/rubble companions.
  cliffFace: cliffSprites.face,
  cliffTop: cliffSprites.top,
  cliffRubble: cliffSprites.rubble,

  // Regional ground variants, selected per tile by the renderer's hash.
  snowA: winterSprites.snowA,
  snowB: winterSprites.snowB,
  lavaA: volcanoSprites.lavaA,
  lavaB: volcanoSprites.lavaB,

  // Region floors for the 256x200 continent.
  ashA: regionSprites.ground.ashA,
  ashB: regionSprites.ground.ashB,
  jungleA: regionSprites.ground.jungleA,
  jungleB: regionSprites.ground.jungleB,
  marshA: regionSprites.ground.marshA,
  marshB: regionSprites.ground.marshB,
  gravelA: regionSprites.ground.gravelA,
  gravelB: regionSprites.ground.gravelB,
  iceA: regionSprites.ground.iceA,
  iceB: regionSprites.ground.iceB,
  pavingA: regionSprites.ground.pavingA,
  pavingB: regionSprites.ground.pavingB,
  redRockA: regionSprites.ground.redRockA,
  redRockB: regionSprites.ground.redRockB,
  crystalA: regionSprites.ground.crystalA,
  crystalB: regionSprites.ground.crystalB,
  faeA: regionSprites.ground.faeA,
  faeB: regionSprites.ground.faeB,
  moorA: regionSprites.ground.moorA,
  moorB: regionSprites.ground.moorB,

  // Farm ground.
  soil: farmSprites.soil,
  crops: farmSprites.crops,
  sprout: farmSprites.sprout
} as const

export const propSprites = {
  // Legacy props that are still small, cozy, and read well at 32px.
  ...legacyPropSprites,

  // Buildings and standing structures (from the buildings module).
  cottage: buildingSprites.cottage,
  barn: farmSprites.barn,
  store: buildingSprites.store,
  windmill: buildingSprites.windmill,
  well: buildingSprites.well,
  waterWheel: buildingSprites.waterWheel,
  wheel: buildingSprites.waterWheel,
  house: buildingSprites.house,
  hut: buildingSprites.hut,
  mudHut: buildingSprites.mudHut,
  campfire: farmSprites.campfire,
  scarecrow: farmSprites.scarecrow,
  hayBale: farmSprites.hayBale,
  haybale: farmSprites.hayBale,
  chicken: farmSprites.chicken,
  waterTrough: farmSprites.waterTrough,
  trough: farmSprites.waterTrough,
  farmGate: farmSprites.farmGate,
  farmGateVertical: farmSprites.farmGateVertical,
  gate: farmSprites.farmGate,
  gateVertical: farmSprites.farmGateVertical,
  fence: farmSprites.fence,
  fenceVertical: farmSprites.fenceVertical,
  crop: farmSprites.crops,
  crops: farmSprites.crops,
  sprout: farmSprites.sprout,

  // Pasture animals for the meadow herd.
  cow: animalSprites.cow,
  bull: animalSprites.bull,
  horse: animalSprites.horse,
  goat: animalSprites.goat,
  pig: animalSprites.pig,

  // Cozy village and meadow dressing.
  bench: cozySprites.bench,
  picnicBlanket: cozySprites.picnicBlanket,
  mailbox: cozySprites.mailbox,
  beeSkep: cozySprites.beeSkep,
  stoneWall: cozySprites.stoneWall,
  stoneWallVertical: cozySprites.stoneWallVertical,
  stonePost: cozySprites.stonePost,

  // Castle grounds: connectable curtain walls and their landmark structures.
  castleWallPillar: castleSprites.wallPillar,
  castleWallH: castleSprites.wallH,
  castleWallV: castleSprites.wallV,
  castleWallCornerNW: castleSprites.wallCornerWN,
  castleWallCornerNE: castleSprites.wallCornerNE,
  castleWallCornerSE: castleSprites.wallCornerES,
  castleWallCornerSW: castleSprites.wallCornerSW,
  castleWallTNES: castleSprites.wallT_NES,
  castleWallTESW: castleSprites.wallT_ESW,
  castleWallTSWN: castleSprites.wallT_SWN,
  castleWallTWNE: castleSprites.wallT_WNE,
  castleWallCross: castleSprites.wallCross,
  castleWallEnd: castleSprites.wallEnd,
  castleWallEndN: castleSprites.wallEndN,
  castleWallEndE: castleSprites.wallEndE,
  castleWallEndS: castleSprites.wallEndS,
  castleWallEndW: castleSprites.wallEndW,
  gatehouse: castleSprites.gatehouse,
  tower: castleSprites.tower,
  keep: castleSprites.keep,

  // Region-scale monuments (re-authored for the 256x200 continent).
  dragonDenBig: dragonDenSprite,
  volcanoBig: monumentsSprites.volcanoBig,
  volcanoMassif: volcanicSprites.volcanoMassif,
  lavaFlow: monumentsSprites.lavaFlow,
  glacier: wildsSprites.glacier,

  // Street props redrawn at native 32px; these override the legacy lamp/sign.
  lamp: villageSprites.lamp,
  sign: villageSprites.sign,

  // Shore props for the south beach and river mouth.
  driftwood: shoreSprites.driftwood,
  rowboat: shoreSprites.rowboat,
  crate: shoreSprites.crate,

  // Trees and undergrowth.
  pine: pineSprite,
  willow: willowSprite,
  oak: oakSprite,
  bush: bushSprite,
  rock: rockSprite,

  // Pond life.
  koi: fishSprites.koi,
  bass: fishSprites.bass,
  minnow: fishSprites.minnow,
  fish: fishSprites.koi,
  lily: legacyPropSprites.lily,

  // Bugs.
  butterfly: bugSprites.monarch,
  monarch: bugSprites.monarch,
  beetle: bugSprites.beetle,
  dragonfly: bugSprites.dragonfly,
  firefly: bugSprites.firefly,
  moth: mothSprite,
  dragonRoost: dragonRoostSprite,

  // Birds.
  bird: birdSprites.sparrow,
  sparrow: birdSprites.sparrow,
  robin: birdSprites.robin,
  gull: birdSprites.gull,

  // Witchwood structures, props, and creatures.
  witchHouse: magicSprites.witchHouse,
  witchWell: magicSprites.witchWell,
  potionPot: magicSprites.potionPot,
  hauntedHouse: magicSprites.hauntedHouse,
  castle: magicSprites.castle,
  dragonDen: magicSprites.dragonDen,
  deadTree: magicSprites.deadTree,
  gravestone: magicSprites.gravestone,
  crystalCluster: magicSprites.crystalCluster,
  magicMushroom: magicSprites.magicMushroom,
  witch: magicCreatureSprites.witch,
  dragon: dragonSprite,
  crocodile: magicCreatureSprites.crocodile,
  bat: magicCreatureSprites.bat,

  // Frozen Crags.
  snowman: winterSprites.snowman,
  snowPine: winterSprites.snowPine,
  penguin: winterSprites.penguin,
  iceShard: winterSprites.iceShard,

  // Cinder Badlands.
  volcanoCone: volcanoSprites.volcanoCone,
  fireVent: volcanoSprites.fireVent,
  obsidian: volcanoSprites.obsidian,
  charredTree: volcanoSprites.charredTree,

  // Sunscar Dunes.
  bones: desertSprites.bones,
  scarab: desertSprites.scarab,

  // Cherry Grove.
  stoneLantern: blossomSprites.stoneLantern,
  blossomArch: blossomSprites.blossomArch,
  bunny: blossomSprites.bunny,

  // Sunken Ruins.
  mossyStatue: ruinsSprites.mossyStatue,
  vineArch: ruinsSprites.vineArch,
  owl: ruinsSprites.owl,

  // Mountain valleys.
  mineEntrance: mountainSprites.mineEntrance,
  gemVein: mountainSprites.gemVein,
  mountainShrine: mountainSprites.mountainShrine,
  cairn: mountainSprites.cairn,

  // Haunted Deep jungle.
  hauntedTree: hauntedJungleSprites.hauntedTreeA,
  hauntedTreeB: hauntedJungleSprites.hauntedTreeB,
  hauntedTreeC: hauntedJungleSprites.hauntedTreeC,
  hauntedBush: hauntedJungleSprites.hauntedBush,
  hangingVines: hauntedJungleSprites.hangingVines,
  skullPile: hauntedJungleSprites.skullPile,
  mistPatch: hauntedJungleSprites.mistPatch,

  // Cinder Crown volcanic region.
  basaltColumn: volcanicSprites.basaltColumnA,
  basaltColumnB: volcanicSprites.basaltColumnB,
  basaltColumnC: volcanicSprites.basaltColumnC,
  lavaPool: volcanicSprites.lavaPool,
  emberVent: volcanicSprites.emberVent,
  burntTree: volcanicSprites.burntTree,
  ashMound: volcanicSprites.ashMound,
  volcanicRock: volcanicSprites.volcanicRock,
  lavaFall: lavaFallSprite,
  steamVent: volcanicSprites.steamVent,

  // Dragon's Reach.
  princessTower: princessTowerSprite,
  princess: princessSprite,
  hoard: dragonSprites.hoard,
  scorchMark: dragonSprites.scorchMark,
  bonePile: dragonSprites.bonePile,

  // Wilds re-authored at region scale.
  iceCave: wildsSprites.iceCave,
  frozenFalls: frozenFallsSprite,
  palm: wildsSprites.palmA,
  palmB: wildsSprites.palmB,
  tent: wildsSprites.tent,
  cactus: wildsSprites.cactusA,
  cactusB: wildsSprites.cactusB,
  teaHouse: wildsSprites.teaHouse,
  cherryTree: wildsSprites.cherryTreeA,
  cherryTreeB: wildsSprites.cherryTreeB,
  brokenTemple: wildsSprites.brokenTemple,
  pillar: wildsSprites.pillarA,
  pillarB: wildsSprites.pillarB,
  waterfall: waterfallSprite,
  ropeBridge: wildsSprites.ropeBridge,

  // Castle Hill additions.
  chapel: castleSprites.chapel,
  stable: castleSprites.stable,
  banner: castleSprites.banner,
  brazier: castleSprites.brazier,
  portcullis: castleSprites.portcullis,

  // Castle Hill garrison.
  ...armySprites,
  ...miningSprites,
  ...homesteadSprites,
  ...frostSprites,
  ...gothicSprites,
  ...witchwoodSprites,
  ...romanSprites,
  ...portalSprites,
  ...adventureSprites,
  ...homeSprites,
  ...frontierSprites,
  ...wildlandSprites,
  ...harborSprites,
  ...ferrySprites,
  ...eastSetpieceSprites,
  ...setpieceSouthSprites,
  ...grandShipSprites,
  ...mountSprites,
  ...foeSprites,
  ...hamletSprites,
  ...peopleSprites,
  cannon: garrisonSprites.cannon,
  weaponRack: garrisonSprites.weaponRack,

  // Whole-span bridge pieces, composed per crossing by the span pass.
  bridgeArchSegH: bridgeSprites.bridgeArchSegH,
  bridgeArchSegV: bridgeSprites.bridgeArchSegV,
  bridgeArchSegHPale: bridgeSprites.bridgeArchSegHPale,
  bridgeArchSegVPale: bridgeSprites.bridgeArchSegVPale,
  bridgeArchSegHBlackstone: bridgeSprites.bridgeArchSegHBlackstone,
  bridgeArchSegVBlackstone: bridgeSprites.bridgeArchSegVBlackstone,
  bridgeArchAbut: bridgeSprites.bridgeArchAbut,
  bridgeArchAbutPale: bridgeSprites.bridgeArchAbutPale,
  bridgeArchAbutBlackstone: bridgeSprites.bridgeArchAbutBlackstone,
  bridgeAbutFill: bridgeSprites.bridgeAbutFill,
  bridgeAbutFillPale: bridgeSprites.bridgeAbutFillPale,
  bridgeAbutFillBlackstone: bridgeSprites.bridgeAbutFillBlackstone,
  bridgePlankSegH: bridgeSprites.bridgePlankSegH,
  bridgePlankSegV: bridgeSprites.bridgePlankSegV,
  bridgePlankAbut: bridgeSprites.bridgePlankAbut,
  bridgePlankSlab: bridgeSprites.bridgePlankSlab,

  // Southern fantasy creatures.
  griffin: fantasySprites.griffin,
  golem: fantasySprites.golem,
  phoenix: phoenixSprite,
  seaSerpent: fantasySprites.seaSerpent,
  treant: fantasySprites.treant,
  willOWisp: fantasySprites.willOWisp,
  unicorn: fantasySprites.unicorn,

  // Southern structures and props.
  wizardTower: southSprites.wizardTower,
  crystalSpire: southSprites.crystalSpire,
  crystalSpireMinor: southSprites.crystalSpireMinor,
  floatingIsland: southSprites.floatingIsland,
  faeRing: southSprites.faeRing,
  obelisk: southSprites.obelisk,
  lighthouse: southSprites.lighthouse,
  bridgeTroll: southSprites.bridgeTroll,
  mythrilVein: southSprites.mythrilVein,
  spellBook: southSprites.spellBook,
  starShard: southSprites.starShard,
  runeStone: southSprites.runeStone,
  emberGlass: southSprites.emberGlass,
  glowCoral: southSprites.glowCoral,
  moonPetal: southSprites.moonPetal,
  buoy: southSprites.buoy,
  seaStack: southSprites.seaStack,
  wreckBow: southSprites.wreckBow
} as const

export { playerSpriteSet as playerSprites }
