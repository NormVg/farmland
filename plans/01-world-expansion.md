# 01 - World expansion: 64x44 to 96x60

## Shape

Existing content keeps every coordinate: the old map is untouched at
x0-63, y0-43. New land is the east strip x64-95 y0-36 and the south
continent x0-95 y44-59. Sea rows y37-43 run the full new width. A stone
causeway 'D' at x46-47, y37-43 crosses the sea to the south continent,
landing on walkable grass at (46,44) and (47,44) in the Blossom Grove.

New ground chars: 'n' snow (walkable) and 'v' lava (blocked, never
walkable). Snow tiles are static with two variants; lava tiles are static
with two variants; floor tiles never animate.

## Regions

| Region | Box | Signature objects | Landmarks |
|--------|-----|-------------------|-----------|
| Frozen Crags | x64-79 y0-11 | iceCave 2x2 (73,2), snowman (68,8), snowPine x5, penguin x2, iceShard x2, ice pond x67-72 y2-5, meltwater stream x70 y6-11 | frozen (72,7) The Frozen Crags |
| Cinder Badlands | x80-95 y0-11 | volcanoCone 3x3 (90,1), fireVent x2, obsidian x3, charredTree x4, lava blob x84-89 y4-7 | volcano (86,7) The Cinder Badlands |
| Witchwood | x64-95 y12-36 | castle 5x4 (85,15), dragonDen 2x2 (74,15), witchHouse 3x3 (66,17), witchWell (69,18), potionPot x3, hauntedHouse 3x3 (79,20), gravestone x6, deadTree x6, crystalCluster x2, magicMushroom x3, crocodile x3 in the river, witch x2, bat x2, dragon (75,16) | witchwood (68,20), haunted (82,23), castle (87,19), dragonDen (75,17) |
| Golden Dunes | x0-31 y44-59 | palm x3, tent 2x2 x2, cactus x5, bones x2, scarab, oasis x10-15 y48-51, outlet x12 y44-47 | desert (22,50), oasis (13,46) |
| Blossom Grove | x32-63 y44-59 | teaHouse 3x3 (44,47), cherryTree x8, stoneLantern x3, blossomArch (40,50), bunny x2, koi pond x54-58 y52-55, outlet x56 y44-51 | blossom (48,52) |
| Sunken Ruins | x64-95 y44-59 | brokenTemple 4x4 (78,46), pillar x6, mossyStatue x3, vineArch x2, owl | ruins (80,52) |

Landmark roster after assembly: 23 ids (13 existing + frozen, volcano,
witchwood, haunted, castle, dragonDen, desert, oasis, blossom, ruins).

## Water law

One connected body. The sea spans rows 37-43 at full width; the causeway
is fluid; the meltwater stream feeds the swamp river into the sea; the
oasis and koi pond each drain north to the sea through their outlets. The
assembler flood-fills and refuses to write if anything is stranded.

## Assembler rules and fixes applied

Script: /tmp/assemble-expansion.mjs. It pads the old rows, stamps the six
fragments, lays the causeway, then validates: unique anchors, no object in
water or on cliffs (koi, bass, minnow, lily, crocodile may sit in water;
gulls may sit on water or sand), one connected waterway, and every
landmark reachable from spawn through the collision grid.

Fixes applied while assembling:
- Gull exception mirrored from the suite (D3).
- deadTree (79,23) moved to (81,23); it was planted in the river (D4).
- Pending: the east Witchwood dam crossing at (74,20),(74,21) (D5).

## Map test checklist (test/world-map.test.mjs)

- Dimensions: 96 wide, 60 tall (lines asserting 64 and 44).
- allowedGround gains 'n' and 'v'; walkableGround gains 'n'; blocked is
  implied by 'v' not being walkable.
- Sea rows 37-43: every tile water except the causeway columns 46-47,
  which must be 'D'.
- Crossing roster: D gains (46,37..43) and (47,37..43) plus the Witchwood
  dam (74,20),(74,21); the "walkable land east and west" rule becomes
  axis-aware: each crossing tile needs at least one orthogonal neighbor
  that is walkable or the same crossing char.
- Fluid count: take the assembler's printed total and pin it.
- Landmark roster: 23 ids exactly, no duplicates.
- New region coverage test: snow count in the Frozen Crags box, lava count
  in the Cinder box, castle, witchHouse, hauntedHouse, dragonDen, iceCave,
  volcanoCone, tents, teaHouse, brokenTemple all present with their
  contract footprints; crocodile count 3 and each on water.
- waterDwellers in the footprint test gains 'crocodile'.
- The farm, paddock, forest, and interaction tests must stay green
  untouched.

Acceptance: pnpm test fully green after assembly.
