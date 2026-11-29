/**
 * High-resolution sprite bank for Willow Hollow.
 *
 * This module is the single integration point between the specialized
 * 32px sprite modules and the renderer. It keeps the renderer's existing
 * `terrainSprites`, `propSprites`, and `playerSprites` contracts while
 * replacing the old 16px bank with native 32px art.
 */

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
import { princessSprites } from '~/utils/pixel-sprite-princess'
import { winterSprites } from '~/utils/pixel-sprite-winter'
import { volcanoSprites } from '~/utils/pixel-sprite-volcano'
import { desertSprites } from '~/utils/pixel-sprite-desert'
import { blossomSprites } from '~/utils/pixel-sprite-blossom'
import { ruinsSprites } from '~/utils/pixel-sprite-ruins'
import { mountainSprites } from '~/utils/pixel-sprite-mountains'
import { castleSprites } from '~/utils/pixel-sprite-castle'
import { monumentsSprites } from '~/utils/pixel-sprite-monuments'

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
  waterWheelHouse: buildingSprites.waterWheelHouse,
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
  princessTower: princessSprites.princessTower,

  // Region-scale monuments.
  dragonDenBig: monumentsSprites.dragonDenBig,
  volcanoBig: monumentsSprites.volcanoBig,
  lavaFlow: monumentsSprites.lavaFlow,
  glacier: monumentsSprites.glacier,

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
  dragon: magicCreatureSprites.dragon,
  crocodile: magicCreatureSprites.crocodile,
  bat: magicCreatureSprites.bat,

  // Frozen Crags.
  iceCave: winterSprites.iceCave,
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
  cactus: desertSprites.cactus,
  palm: desertSprites.palm,
  tent: desertSprites.tent,
  bones: desertSprites.bones,
  scarab: desertSprites.scarab,

  // Cherry Grove.
  cherryTree: blossomSprites.cherryTree,
  teaHouse: blossomSprites.teaHouse,
  stoneLantern: blossomSprites.stoneLantern,
  blossomArch: blossomSprites.blossomArch,
  bunny: blossomSprites.bunny,

  // Sunken Ruins.
  brokenTemple: ruinsSprites.brokenTemple,
  pillar: ruinsSprites.pillar,
  mossyStatue: ruinsSprites.mossyStatue,
  vineArch: ruinsSprites.vineArch,
  owl: ruinsSprites.owl,

  // Mountain valleys.
  mineEntrance: mountainSprites.mineEntrance,
  gemVein: mountainSprites.gemVein,
  mountainShrine: mountainSprites.mountainShrine,
  cairn: mountainSprites.cairn
} as const

export { playerSpriteSet as playerSprites }
