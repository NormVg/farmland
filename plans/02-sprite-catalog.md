# 02 - Sprite catalog for the six new regions

Seven new modules, one DeepSeek editor each, all in parallel. Every module
imports PixelFrame, PixelPalette, PixelSprite from '~/utils/pixel-sprite-types'
and may reuse the compose helpers from '~/utils/pixel-sprite-compose' the way
app/utils/pixel-sprite-buildings.ts does. No module runs pnpm build.

## Authoring conventions (binding for every sprite agent)

- Name the grid and the palette as numbers in the file header comment: for
  example "48x40, 14-color palette, ash-and-ember family".
- Limited palettes: 8 to 16 colors per sprite, one family. No gradients, no
  anti-aliasing, no soft shadows; hard-edged cells only, which the string
  grid enforces by construction.
- Frame consistency: every frame keeps the same character, same palette,
  same grid; only the motion changes between frames. Four-frame cycles read
  as motion; six only when the motion needs it.
- Light falls from the top left; near-black outline #2a2431 or the theme's
  own near-black; every frame row exactly the frame width.
- Ground tiles (snowA, snowB, lavaA, lavaB) are 32x32, static, edge-neutral,
  and never animated.
- Every agent self-verifies with a /tmp script: capture each bracketed
  array of quoted rows, assert uniform row width per frame, assert every
  non-dot char exists in that sprite's palette. Report the check output.

## Modules and types

1. app/utils/pixel-sprite-magic.ts exports magicSprites:
   witchHouse 3x3, witchWell 1x1 (2 glow frames), potionPot 1x1 (4
   bubbling frames), hauntedHouse 3x3 (2 frames, ghost flicker in one
   window), castle 5x4 with towers and banner, dragonDen 2x2 cave mouth,
   deadTree 1x1, gravestone 1x1, crystalCluster 1x1 (2 frames), magicMushroom
   1x1 (2 frames). Palette: deep purples, bruised greens, glowing violet
   and witch-green.
2. app/utils/pixel-sprite-magic-creatures.ts exports magicCreatureSprites:
   witch 6f 32x32 on a broom, dragon 6f 48x40 wings up and down, crocodile
   4f 40x18 tail swish, bat 6f 24x18 wings folding.
3. app/utils/pixel-sprite-winter.ts exports winterSprites: iceCave 2x2,
   snowman, snowPine 2f, penguin 4f waddle, iceShard 2f, snowA, snowB.
   Palette: pale blues, whites, ice teals.
4. app/utils/pixel-sprite-volcano.ts exports volcanoSprites: volcanoCone
   3x3 with glowing crater, fireVent 3f, obsidian, charredTree, lavaA,
   lavaB. Palette: ash greys, ember oranges, deep reds.
5. app/utils/pixel-sprite-desert.ts exports desertSprites: cactus, palm 2f,
   tent 2x2 striped canvas, bones, scarab 4f gold and lapis. Palette: warm
   sands, bone, terracotta.
6. app/utils/pixel-sprite-blossom.ts exports blossomSprites: cherryTree 2f
   with falling petal pixels, teaHouse 3x3 curved eave, stoneLantern 2f,
   blossomArch, bunny 4f. Palette: soft pinks, cream, fresh greens.
7. app/utils/pixel-sprite-ruins.ts exports ruinsSprites: brokenTemple 4x4
   crumbled marble with a gold glint, pillar, mossyStatue, vineArch, owl 6f
   28x24. Palette: pale marble, moss, gold flecks.

## Wiring checklist (phase 4, one agent owns it)

Files: app/utils/pixel-sprite-bank.ts, app/utils/world-renderer.ts,
app/utils/world-map.ts.

- propSprites registers every type from all seven modules.
- world-map.ts: solidObjectTypes gains every contract solid; walkableGroundChars
  gains 'n'.
- world-renderer.ts: CHAR_KINDS 'n' to a snow kind with bank keys
  ['snowA','snowB']; 'v' to a lava kind ['lavaA','lavaB'], never walkable.
- BUG_TYPES gains witch, dragon, bat, owl, scarab; FLYER_PACE witch 1.1,
  dragon 0.8, bat 0.9, owl 1.0, scarab 1.2; FLYER_DRAW_SCALE dragon 1.0,
  witch 0.7, bat 0.6, owl 0.8, scarab 0.5.
- FISH_TYPES gains crocodile.
- PROP_SCHEDULES: potionPot and fireVent 'campfire'; witchWell,
  crystalCluster, iceShard, stoneLantern 'lampGlow'; snowPine, palm,
  cherryTree 'pineSway'.
- SHADOW_PROFILES: castle, brokenTemple, witchHouse, hauntedHouse, teaHouse,
  volcanoCone, dragonDen, iceCave, tent copy the cottage profile scaled by
  footprint; small new props copy the rock profile.

Acceptance: pnpm build green with the assembled map in place.
