# 12 - World redesign: one coherent 256x200 continent

## Summary

The 96x76 map is replaced by a **256x200** continent (51,200 tiles, 7x the
area) authored as **12 regions that tile the map exactly**. The rebuild is a
full re-composition with block reuse: the proven village/farm, forest,
desert/oasis, grove, ruins, mountain, ice, and volcano compositions are
relocated as blocks; the castle, haunted jungle, dragon's reach, and volcanic
region are re-authored at region scale.

All existing systems stay: the map JSON schema, the renderer, the interaction
registry, the jobs/story, the autopilot, and the test suite. New ground
characters and object types are additive. Every interaction gains a specific
visible consequence; the headline cases are the princess appearing at her
window, the dragon throwing the player, and grain scattering while hens peck.

**Current state (authoritative, from the JSON).** The map is 96x76 with 517
objects and 28 landmarks; spawn is (40,20). The village/farm sits at x32-63,
y0-36, the witch hamlet in the NW forest at x7-11, y23-27, the castle at
x82-95, y13-27, the haunted house at (91,29), the den at (64,30), the princess
tower at (69,28), the ice at x80-95, y0-11, the volcano at x88-95, y64-75, the
south continent at y44-59, and the mountain band at y60-75. `plans/state.md`
still says 492 objects / 27 landmarks; the JSON is the truth. The runtime
treats `C` as walkable ridge cover while the test treats it as blocked; this
plan settles that with `C` walkable and a new `X` blocked cliff.

## Dimensions and coordinate system

- **256 x 200 tiles**, `tileSize` 32, origin top-left, x east, y south.
  World pixels 8192 x 6400; the 480x300 camera shows 15 x 9.4 tiles.
- **Spawn (144,72)**, on the village square in the High Vale.
- Region boxes tile the map with no gaps or overlaps. A new
  `app/utils/world-regions.json` is the geography manifest:
  `{ regions: [{ id, label, x0, y0, x1, y1, biome, focal, landmarks }] }`.
  The test suite asserts exact tiling and landmark containment.
- **Ground characters.** Existing: `.` grass, `-` path, `s` sand, `~` water,
  `f` flowers, `t` tall grass, `n` snow, `v` lava (blocked), `C` walkable
  ridge cover, `B`/`D`/`A` bridge/dam/arch decks (walkable).
  New: `a` ash, `j` jungle floor, `m` marsh, `g` gravel, `i` ice,
  `p` castle paving, `r` red rock, `X` blocked cliff.
  `C` stays walkable ridge cover and `X` becomes the true blocked cliff,
  fixing the current runtime/test disagreement about `C`.
- **Water law.** One connected body: the forest lake and stream, the vale
  river and pond, the frozen lake's meltwater, the jungle swamp river, the
  oasis outlet, the grove koi pond, the ruins lagoon, and the south sea.
  Lava (`v`) is a separate blocked fluid and is never counted as water.
- **Renderer fit.** The renderer derives world size from the JSON; there is
  no 96/76 constant in `world-renderer.ts` or the preview script. The scene is
  built once in the constructor and culled per entry each frame;
  `drawShadows`/`drawScene` iterate every entry, so the wiring phase adds a
  row-bucket index over `staticScene` (bucket by tile row, query camera rows
  plus margin) to keep per-frame cost proportional to visible entries at
  ~3,500 objects. Ground drawing is already viewport-culled. The constructor's
  sea scan, per-fish pond BFS, and scene sort are one-time costs; keep fish to
  the inland ponds and lakes and use gulls for the open sea.

## Region map

```
x:    0        48       96       144      192      256
y=0   +--------+--------+--------+--------+--------+
      | OLD PEAKS: Shepherd's | Bell Vale | Delve | FROZEN CRAGS
      | Hollow  |             | Hollow    | (ice) |
y=40  +--------+--------+--------+--------+--------+
      | DRAGON | OLD    | HIGH VALE (village/farm) | FROZEN
      | REACH  | FOREST |                          | CRAGS
y=80  +--------+--------+--------+--------+--------+
      | DRAGON | OLD    | HIGH VALE               | CASTLE HILL
      | REACH  | FOREST |                          | (fortress)
y=120 +--------+--------+--------+--------+--------+
      | HAUNTED DEEP     | BLOSSOM | GOLDEN DUNES    |
      | (witch jungle)   | GROVE   | (oasis)         |
y=160 +------------------+---------+-----------------+
      | HAUNTED DEEP     | SUNKEN  | CINDER CROWN    |
      |                  | RUINS   | (volcano)       |
y=192 +------------------+---------+-----------------+
      | SEA (south coast)                            |
y=200 +-----------------------------------------------+
```

| Region | Bounds | Biome | Focal point | Landmarks |
|--------|--------|-------|-------------|-----------|
| Old Peaks | x0-191, y0-39 | Alpine ridge, three valleys | Hut, shrine, mine | shepherd (36,18), peaks (32,4), bellVale (100,18), delve (172,18) |
| Frozen Crags | x192-255, y0-79 | Snow and ice | Glacier (216,16) | frozen (224,48), glacier (216,24) |
| Dragon's Reach | x0-47, y40-119 | Red-rock gorge | Den (12,104), tower framing | dragonDen (18,106), princess (36,98), dragonReach (24,80) |
| Old Forest | x48-95, y40-119 | Temperate dense forest | Mirror Lake (64,56) | mirrorLake (62,58), highlands (72,48), lookout (80,44) |
| High Vale | x96-191, y40-119 | Temperate valley, village/farm | Village square (144,72) | cottage (148,66), pass (128,40), meadow (120,88), pond (120,66), farm (144,104), campfire (114,90), orchard (168,56), store (140,70), garden (152,76), pasture (168,96) |
| Castle Hill | x192-255, y80-119 | Stone plateau | Keep (224,92) | castle (224,104), fortress (224,116) |
| Haunted Deep | x0-95, y120-191 | Haunted jungle | Witch clearing (32,152) | witchwood (38,154), haunted (62,166), hauntedDeep (48,136), beach (80,190) |
| Blossom Grove | x96-159, y120-159 | Temperate grove | Tea house (120,136) | blossom (128,136), teaHouse (124,138) |
| Golden Dunes | x160-255, y120-159 | Desert | Oasis (192,136) | desert (208,140), oasis (190,138) |
| Sunken Ruins | x96-159, y160-191 | Coastal lagoon ruins | Broken temple (120,176) | ruins (120,184), delta (144,190) |
| Cinder Crown | x160-255, y160-191 | Volcanic ash plains | Volcano massif (208,172) | volcano (208,182), basaltField (190,180) |
| Sea | x0-255, y192-199 | South coast | River mouth / lagoon | none |

The Old Peaks is a band of three valleys; each valley is a sub-region with one
focal point (hut, shrine, mine), so the one-focal-point rule applies per
valley. The Dragon's Reach is one composition: the den is the focal point and
the princess tower frames it.

## Structure placement

**Castle Hill (fortress).** Outer curtain wall x200-248, y84-116 with eight
towers: four corners, two flanking the gatehouse, two mid-wall. Gatehouse
(224,112) 4x4, non-solid so its arch stays walkable; keep (224,92) 10x10 with
a central donjon, four turrets, banners, and a gate; chapel (208,96) 4x4;
stable (240,96) 4x3; courtyard well (220,104); banners and braziers along the
walls. The approach road switchbacks from the vale at (192,104) to the
gatehouse. The keep is the tallest silhouette and the fortress is the largest
structure in the world.

**Haunted Deep (witch jungle).** Witch house (32,152) 4x4, witch well
(36,156), a 20x16 carved clearing ringed by haunted trees. Haunted mansion
(56,164) 5x5, 24 tiles east along an overgrown path; a blackwater swamp river
runs at x80 from the forest to the sea. 500+ haunted trees, dead trees,
gravestones, magic mushrooms, crystal clusters, potion pots, witches, bats,
crocodiles, fireflies, hanging vines, skull piles, and mist patches.

**Cinder Crown (volcano).** Volcano massif (208,172) 12x10 with crater glow
and ash slopes; lava flows running south and east into lava pools at
(216,184) and (232,184); basalt field (184,180) with five columns and a
walkable aisle landmark at (190,180); burnt trees (176,168) and (240,168);
ember vents (200,188) and (224,180); ash plains, volcanic rocks, steam vents,
and a lava delta at (224,188-191). Ash ground, not grass, is the region floor.

**Dragon's Reach.** Den (12,104) 6x4 built into the west cliff; princess tower
(32,96) 3x6 on a crag with a lit top window, golden roof, and vines; dragon
(20,102) at 96x64; hoard (16,100), bones, scorch marks, cairns, a rope bridge
at (40,80), and a waterfall at (24,120) where the gorge stream drops into the
jungle. The den is ~164 tiles (Manhattan) from the village spawn and ~140
from the barn.

**Old Forest.** Mirror Lake (64,56) 16x10, the stream east to the vale at
(96,64), 250+ mixed pines, oaks, and willows, the highlands at (72,48), the
lookout at (80,44), and a stone bridge at (96,64).

**Frozen Crags.** Glacier (216,16) 8x6; ice cave (240,24) 4x3; frozen lake
(208,40) 16x10; frozen falls (200,56) 3x4; snow pines, penguins, ice shards,
snowman. Meltwater runs west from the lake to the vale at (192,56).

**Golden Dunes.** Oasis (192,136) 14x8 with palms, reeds, tents, campfire,
bones, scarabs, cacti, and dunes; the oasis outlet runs west to the grove and
river at (160,136).

**High Vale (village/farm).** Cottage (144,64) 4x4, store (136,68) 4x4, house
(132,60) 4x4, barn (144,96) 5x4, windmill (160,48) 2x2, well (144,80), paddock
ring (168,96), three farm strips (144,104), orchard (168,56), pond (120,64),
garden (152,76), campfire (112,88), lookout (96,44). Spawn (144,72).

**Old Peaks.** Shepherd's Hollow x8-63 with hut (32,16) 2x3 and the stream at
x32; Bell Vale x72-127 with shrine (96,16) 2x2; Delve Hollow x136-191 with
mine (168,16) 2x2, gem veins, crates, lamps, and obsidian. Passes south at
x32, x96, and x160.

**Blossom Grove.** Tea house (120,136) 4x4, koi pond (136,148) 10x6, cherry
trees, blossom arch (144,120), stone lanterns, bunnies; the koi pond drains
north to the river.

**Sunken Ruins.** Broken temple (120,176) 6x6, pillars, mossy statues, vine
arches, owl, and a lagoon fed by the river at x144 and the sea at y192.

**Sea.** Rows y192-199: river delta at x144, ruins lagoon x96-159, volcano
lava delta x224, jungle mangrove coast x0-95, desert coast x160-191.

## Transitions

| Seam | Treatment |
|------|-----------|
| Peaks -> Dragon's Reach | Rocky pass at (32,40), cairns, scree, waterfall |
| Peaks -> Old Forest | Pass at (72,40); a mountain stream falls into Mirror Lake |
| Peaks -> High Vale | Pass at (128,40), switchback road, sign |
| Ice -> Peaks | Snowy pass at (192,24), glacier tongue |
| Ice -> High Vale | Meltwater stream at (192,56), stone bridge |
| Ice -> Castle Hill | Snowy pass at (224,80); the castle's north wall overlooks the ice |
| Forest -> High Vale | River at (96,64), wooden bridge, tree line thins |
| Forest -> Haunted Deep | Twisted trees at y120, mist, warning sign and gravestones |
| Dragon's Reach -> Haunted Deep | Waterfall at (24,120), rope bridge |
| High Vale -> Castle Hill | Road switchbacks up at x192, y104; grass gives way to paving |
| High Vale -> Blossom Grove | River at x144, y120; blossom arch; orchard becomes cherry |
| Blossom Grove -> Golden Dunes | Dry stone wall and irrigation channel at x160, y136; sand and palms |
| Blossom Grove -> Sunken Ruins | River at x144, y160; wet stone and lagoon |
| Golden Dunes -> Cinder Crown | Ash line at y160; basalt columns; smoke plume |
| Castle Hill -> Golden Dunes | Cliff at y120 with a switchback path down; the volcano's smoke plume is visible beyond |
| Sea -> land | Beaches, cliffs, deltas, lagoons, mangroves |

### Sightlines

- From spawn (144,72): the castle keep on the eastern hill is visible to the
  southeast; the mountain band rises north; the forest closes the west; the
  grove opens south; the volcano's smoke plume and the ice peaks sit on the
  southeast and northeast horizons.
- From the castle keep: the whole vale, the river, the volcano, and the sea.
- From the dragon's reach: the den and tower are hidden from the village by
  the forest ridge; the tower's lit window is visible from the den approach.
- From the jungle entrance: the witch house's green glow shows through the
  trees; the mansion's lit windows are 24 tiles east.
- From the desert entrance: the oasis palms and the volcano's smoke plume.
- From the ice: the glacier and frozen lake above, the castle below.

## Interaction consequences

The interaction registry gains a required `consequence` field and an optional
`knockback`. `RenderAction` carries the consequence; the renderer's
`drawAction` switches on it before the existing per-type reactions. The player
pose bank gains `thrown`. Every spec must name a consequence; the existing
specific reactions (canopy sway, animal squash, water ripple, flare, lantern
flip, building nudge) cover the remaining specs, so no interaction relies on
the generic sparkle alone.

| Target | Consequence | Visible response |
|--------|-------------|------------------|
| princessTower | `window-appear` | Window lights; princess sprite appears and waves; hearts |
| dragon | `throw-player` | Dragon rears and spreads wings; player arcs 2-3 tiles and lands with dust and screen shake; collision-safe knockback |
| chicken | `scatter-grain` | Grain scatters from the player's hand; hens bob, hop, and peck |
| cow | `milk-pail` | Pail appears, milk stream, cow tail swish |
| hauntedHouse | `ghost-appear` | Door creaks, eyes glow, ghost floats out, bats fly, door slams |
| witchHouse / witch | `witch-smoke` | Green smoke, witch appears at the door and vanishes |
| potionPot | `potion-bubble` | Bubbles, color change, violet smoke |
| volcanoBig / volcanoMassif | `eruption` | Crater flares, embers and smoke rise, lava bubble pops, screen shake |
| lavaFlow / lavaPool | `lava-bubble` | Flow brightens, bubble pops |
| glacier / iceCave | `ice-crack` | Crack spreads, cold mist, icicles glisten |
| mountainShrine | `bell-ring` | Bell swings, ring wave, birds fly |
| gatehouse | `portcullis` | Portcullis rises, gate opens, courtyard lights |
| castle / keep | `banner-snap` | Banner snaps, keep windows light |
| well | `bucket-raise` | Bucket rises on a rope, water splashes |
| mailbox | `letter-fly` | Flag drops, letter flies out |
| store | `shutter-open` | Shutters open, a cat appears |
| sprout | `sprout-pop` | Sprout pops, vegetable flies into a basket, stubble remains |
| scarecrow | `scarecrow-straighten` | Hat straightens, crow flies off |
| beeSkep | `bee-swarm` | Bees stream out and back |
| windmill | `sail-turn` | Sails turn faster |
| waterWheel | `wheel-splash` | Wheel splashes |
| mineEntrance | `mine-cart` | Lamp lights, cart rolls out |
| gemVein | `gem-glint` | Gems glint |
| cairn | `cairn-wobble` | A stone wobbles |
| snowman / snowPine | `snow-puff` | Snow puffs |
| penguin | `penguin-slide` | Penguin flaps and slides |
| cactus | `cactus-spine` | Spine pops; "Ow." |
| palm | `coconut-fall` | Coconut falls |
| tent | `tent-flap` | Flap closes; Zzz |
| bones | `ghost-explorer` | Ghostly explorer appears |
| scarab | `scarab-roll` | Scarab rolls a dung ball |
| cherryTree / blossomArch | `petal-fall` | Petals rain |
| teaHouse | `tea-steam` | Steam rises, cup appears |
| stoneLantern / lamp | `lantern-glow` | Lantern glows |
| bunny | `bunny-hop` | Bunny hops |
| brokenTemple | `temple-light` | Dust falls, beam of light |
| mossyStatue | `statue-eyes` | Eyes glow |
| vineArch | `vine-bird` | Bird flies out |
| owl | `owl-hoot` | Hoots, eyes blink |
| dragonDenBig | `den-smoke` | Smoke, claw, growl, embers |
| crocodile | `croc-snap` | Crocodile snaps |
| bat | `bat-flutter` | Bat flutters |
| fireVent | `fire-vent` | Embers |
| obsidian | `obsidian-reflect` | Reflection |
| charredTree | `ash-drift` | Ash drifts |
| iceShard | `snow-glint` | Glint |
| gravestone | `grave-read` | Text |
| magicMushroom | `mushroom-spore` | Spore puff |
| crystalCluster | `crystal-glow` | Glow |
| deadTree | `dead-tree-rattle` | Dry rattle |

Fallback families, so every remaining spec still has a specific response:
`tree-sway` for pine/oak/willow/bush; `animal-squash` for cat/cow/bull/horse/
goat/pig; `water-ripple` for trough/witchWell/lily/koi/bass/minnow; `flare`
for campfire; `lantern-flip` for lamp/stoneLantern; `building-nudge` for
cottage/house/hut/mudHut/barn/store; `stone-dust` for rock/stoneWall/
stonePost/pillar; `sit` for bench/picnicBlanket/haybale/driftwood; `read` for
sign/gravestone; `flutter` for butterfly/dragonfly/sparrow/robin/gull;
`crate-shift` for crate/rowboat. Add `hut` and `mudHut` to the renderer's
building reaction set.

The dragon's `knockback` is `{ tiles: 2, awayFrom: 'target' }`; the composable
resolves it to a collision-safe landing tile and `PixelWorld.vue` applies it
when the action ends. The tower sprite exports a window anchor at its
top-center; the renderer draws the princess there. The chicken sprite gains a
2-frame peck; the renderer scatters grain and makes nearby hens hop toward it.

## Sprite work

New modules and re-authored sprites (all 32px native, hard pixels, named
palettes, frame consistency against frame one). Current sizes for reference:
keep 96x128, gatehouse 64x96, tower 32x64, dragon 96x64 (6 frames), den
128x96, volcano 192x160, glacier 128x96, hauntedHouse 96x96, witchHouse 96x96,
temple 128x128, teaHouse 96x96, princessTower 64x128. The sizes below are the
region-scale re-authorings.

- `pixel-sprite-castle.ts`: keep 10x10, gatehouse 4x4, tower 3x3, chapel 4x4,
  stable 4x3, banner 1x2, brazier 1x1, portcullis 4x3 (2 frames); existing
  wall pieces unchanged.
- `pixel-sprite-jungle.ts` (new): hauntedTree 3x4 (3 variants, 3 sway frames),
  hauntedBush 1x1, hangingVines 1x2, skullPile 1x1, mistPatch 2x2.
- `pixel-sprite-magic.ts` (re-author): hauntedHouse 5x5, witchHouse 4x4,
  deadTree 2x3, witchWell 1x1, potionPot 1x1, gravestone variants,
  crystalCluster, magicMushroom.
- `pixel-sprite-volcano.ts`: volcanoMassif 12x10, basaltColumn 1x2 (3
  variants), lavaPool 4x3 (3 frames), emberVent 1x1 (3 frames), burntTree 2x3
  (2 frames), ashMound 1x1, volcanicRock 1x1, lavaFall 1x2 (2 frames),
  steamVent 1x1 (2 frames).
- `pixel-sprite-dragon.ts` (new): dragonDenBig 6x4, dragon 96x64 (current
  size retained; re-author only if the den composition needs more wingspan),
  princessTower 3x6 (2 frames), princess 1x2 (2 wave frames), hoard 2x1,
  scorchMark 1x1, bonePile 1x1.
- `pixel-sprite-wilds.ts` (new): glacier 8x6, iceCave 4x3, frozenFalls 3x4
  (2 frames), palm variants, tent 2x2, cactus variants, teaHouse 4x4,
  cherryTree variants, brokenTemple 6x6, pillar variants, waterfall 2x3
  (2 frames), ropeBridge 2x1.
- `pixel-sprite-regions.ts` (new): ground tiles ashA/B, jungleA/B, marshA/B,
  gravelA/B, iceA/B, pavingA/B, redRockA/B; consequence particles grain,
  milk, letter, ghost, bubble, ember, smoke, steam, ash, snow, petal, spore,
  coin, fish, bird; procedural puffs for coconut, vegetable, bucket, cart,
  and bee.
- `pixel-sprite-farm.ts` / `pixel-sprite-buildings.ts`: chicken gains a
  2-frame peck (idle, head-down) and a hop offset; scarecrow gains a 2-frame
  hat-straight; store gains a 2-frame shutter.

Wiring: `pixel-sprite-bank.ts` imports and registers every new key and
overrides the old den/tower/dragon/glacier/volcano keys. `world-renderer.ts`
gains `CHAR_KINDS`/`KIND_BANK_KEYS` entries for the new ground, `PROP_SCHEDULES`
entries for the new animated props, the consequence pass, the `thrown` pose,
and the larger castle wall mask. `world-map.ts` gains the new solid types and
walkable chars. `world-interactions.ts/json` gains the consequence field,
knockback, and specs for every new type.

## Map surgery and migration

The new map is authored as region fragments in `/tmp/frag-*.json` and
assembled by a new committed `scripts/assemble-world.mjs` into
`app/utils/world-map.json`. The assembler creates the 256x200 canvas, stamps
the 12 fragments, validates unique anchors, footprints off water/cliffs/lava/
crossings/lanes, one connected waterway, exact region tiling, and every
landmark reachable from spawn, then writes the JSON.

Block reuse offsets (old box -> new box):

| Block | Old | New | Offset |
|-------|-----|-----|--------|
| Village/farm/paddock/orchard | x32-63, y0-36 | x128-159, y54-90 | +96, +54 |
| Old Forest | x0-15, y14-36 | x48-95, y40-119 | +48, +26 |
| Desert/oasis | x0-31, y44-59 | x176-207, y128-143 | +176, +84 |
| Blossom Grove | x32-63, y44-59 | x96-127, y120-135 | +64, +76 |
| Sunken Ruins | x64-95, y44-59 | x96-127, y160-175 | +32, +116 |
| Shepherd's Hollow | x0-31, y60-75 | x8-63, y0-39 | +8, -60 |
| Bell Vale | x32-63, y60-75 | x72-127, y0-39 | +40, -60 |
| Delve Hollow | x64-95, y60-75 | x136-191, y0-39 | +72, -60 |
| Frozen Crags | x80-95, y0-11 | x208-223, y8-19 | +128, +8 |
| Cinder Crown | x88-95, y64-75 | x200-207, y168-179 | +112, +104 |
| Witch hamlet | x7-9, y23-26 | x32-36, y152-156 | +25, +129 |
| Haunted house | x91, y29 | x56, y164 | -35, +135 |
| Castle | x80-95, y13-27 | x200-248, y84-116 | +120, +71 |
| Dragon den/tower | x64-69, y28-34 | x12-35, y96-108 | -52, +68 |

The offsets place each block's top-left; focal objects are then repositioned
to the coordinates in Structure placement, and the surrounding region is
hand-authored. The table is a migration guide, not an exact object mapping.

The old map stays in git history; the new map is a fresh `world-map.json`.
Interaction keys are type-based, so no key migration is needed; object
messages are re-authored. Jobs and the autopilot keep working because the 28
existing landmark ids and all object types are retained.

## Test updates

- `world-map.test.mjs`: dimensions 256x200; spawn (144,72); 36 landmarks; new
  ground chars; sea rows 192-199; new fluid count; new crossing roster; new
  region coverage; new structure footprints; 500+ haunted trees in the
  Haunted Deep and 250+ trees in the Old Forest; new paddock, farm, and
  village coordinates; new castle, witch, volcano, dragon, ice, desert, grove,
  ruins, and mountain assertions; dragon distance from village and barn >=
  100 tiles; the castle grounds' bounding box is the largest structure and
  the keep is the largest single building (natural formations excluded);
  witch house to mansion <= 40 tiles;
  princess tower to den <= 32 tiles; lava never counted as water.
- `world-interactions.test.mjs`: new core types; every spec has a non-empty
  consequence; headline consequences present; dragon knockback; princess
  window; chicken grain; retired types stay out.
- `world-jobs.test.mjs`: 5 chapters, 22-24 jobs; every target resolves;
  repeatable jobs have enough objects; add `call-up-to-the-princess` and
  `cross-the-ash-plains` if the cap allows.
- New `world-regions.test.mjs`: exact tiling, no overlaps or gaps, every
  landmark inside exactly one region, every region has a walkable tile, and
  the region adjacency graph is connected.
- `scripts/render-map-preview.mjs`: add the new ground colors and region
  borders/labels; verify a 2048x1600 PNG.
- `README.md`: update the world facts (256x200, object count, 36 landmarks).
- Acceptance: `pnpm test` green, `pnpm build` green, preview clean, headed
  browser screen pass over every region with a frame-time check, autopilot
  live run, and the consequence harness.

## Implementation phases with owners

| Phase | Work | Owner | Acceptance |
|-------|------|-------|------------|
| 0 | Design lock: this document | planner | Accepted |
| 1 | `world-regions.json`, 256x200 skeleton, `assemble-world.mjs`, block offsets | main thread | Skeleton validates and previews |
| 2 | Region fragments: peaks+ice; dragon+forest; vale+castle; jungle; grove+desert+ruins+volcano | 5 DeepSeek editors, disjoint `/tmp` fragments | Each fragment validates in isolation |
| 3 | Sprite modules: castle; jungle+magic; volcano; dragon+princess; wilds; regions+particles | 6 DeepSeek editors, disjoint modules | Each module typechecks and renders |
| 4 | Wiring: renderer/ground/consequences + row-bucket scene index; registry/jobs/landmarks | 2 Kimi editors, disjoint files | Build green; frame-time check; consequence harness passes |
| 5 | Map assembly, seam fixes, preview critique against plans/06 | main thread | Whole-map preview clean |
| 6 | Tests, build, screen pass, autopilot run, consequence harness | main thread + verifier | All acceptance commands green |
| 7 | Commit and push | main thread | Report says committed and pushed |

Model policy per plans/00 D13: DeepSeek dsv4.1-flash for high-volume
authoring (fragments, sprites, data), Kimi k3.1-pro for reasoning-heavy
integration (renderer wiring, registry/jobs), and the main thread for map
surgery and verification.

## Assumptions

- 256x200 is the owner's chosen size; `tileSize` stays 32 and the origin stays
  top-left.
- Full rebuild with block reuse; all coordinates change; the old map is
  preserved in git history.
- The 28 existing landmark ids are retained for jobs/autopilot compatibility;
  8 new ids are added (36 total).
- The map JSON schema is unchanged; new ground chars and object types are
  additive.
- The renderer's static-scene/culling model scales to 256x200; the wiring
  phase adds a row-bucket index over `staticScene` so per-frame loops stay
  proportional to visible entries, and the headed pass measures frame time.
- The test suite stays data-only; consequence verification is a `/tmp`
  harness plus the headed screen pass.
- The jobs stay 5 chapters and 22-24 jobs; the existing 22 are retargeted and
  two new jobs may be added.
- The sea is the southern boundary; water is one connected body; lava is
  separate and blocked.
- The dragon's reach is far west, the castle east, the haunted deep southwest,
  the volcano southeast, the ice northeast, the desert south-central, and the
  mountain band north.
- The castle is the largest structure (48x32 grounds, 10x10 keep); the dragon
  den is at least 100 tiles from the village and barn; the witch house and
  mansion are within 40 tiles; the princess tower is within 32 tiles of the
  den.
- `X` is the blocked cliff and `C` is walkable ridge cover, resolving the
  current runtime/test disagreement.
