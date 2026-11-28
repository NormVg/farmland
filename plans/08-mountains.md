# 08 - The mountain range

A sixteenth-row band along the south edge of the map grows the world from
96x60 to 96x76: x0-95, y60-75. Three ridge-walled valleys open north onto
the south continent, each with a visible focal place and dense dressing.
The band follows the plans/06 design rules: focal point off-center, cliff
framing, curved walls, clustered props with breathing space, and a
sightline from each valley mouth to its focal building.

## Structure

The band tiles into three boxes, each y60-75:

- West box x0-31: SHEPHERD'S HOLLOW. A shepherd hamlet valley. Cliff walls
  frame west (x0-5) and east (x28-31), the floor is meadow grass with a
  mountain stream '~' running down column x14 from the valley mouth (y60)
  to a spring pool at x13-15 y64-65. A peak massif 'C' rises across the
  south (y70-75) with snow caps 'n' on its crown rows. Focal: the hut at
  the stream bend, framed by pines. Dressing: well, trough, goats, hay,
  bench, lamp, pine clusters, rocks. Landmarks: shepherd "Shepherd's
  Hollow" and peaks "The Old Peaks" on the crown.
- Middle box x32-63: BELL VALE. A dry shrine valley. Cliff walls x32-35
  and x60-63, peak massif across the south, snow caps on the crown.
  Focal: mountainShrine 2x2 with prayer flags, approached by a stone path.
  Dressing: stoneLantern x3, mossyStatue x2 (reused from the ruins module),
  pine clusters, flowers, benches. No water: this valley stays dry so the
  waterway stays one body. Landmark: bellVale "Bell Vale".
- East box x64-95: DELVE HOLLOW. A mine works valley. Cliff walls x64-67
  and x90-95, peak massif south with snow caps. Focal: mineEntrance 2x2
  cut into the east wall, timbered and dark. Dressing: gemVein x4, crate
  x2, lamp x2, rock clusters, obsidian x2 (reused from the volcano
  module). Dry. Landmark: delve "Delve Hollow".

## Water law

The only new fluid is the west valley's stream and spring pool. The
expander carves the stream's continuation through the dunes at column x14,
y52-59, tying it into the oasis pond (x10-15, y48-51), which already
drains to the sea. One connected body is preserved; the middle and east
valleys carry no water.

## New sprite module

app/utils/pixel-sprite-mountains.ts exports mountainSprites: mineEntrance
2x2 (a timbered adit with a dark opening and a rail), gemVein 1x1 (2
sparkle frames, crystals in rock), mountainShrine 2x2 (a bell shrine with
prayer flags, 2 sway frames), cairn 1x1 (stacked trail stones). Palette:
blue-grey mountain stone, timber, warm gold. Same authoring conventions as
plans/02: named grid and palette counts, frame consistency, hard pixels.

## Registry and sound additions (fold into the phase 4 tasks)

- Interaction specs: mineEntrance open "explore the adit", gemVein watch,
  mountainShrine open "ring the bell", cairn lean.
- Sound gates: the west valley stream join the river reaches at x13-15,
  y52-65; the spring pool reads as pond.

## Assembly and tests

/tmp/extend-mountains.mjs appends sixteen rows to the current assembled
96x60 map, stamps the three fragments, carves the dune stream at x14
y52-59 (no desert object sits on that column), and re-validates: unique
anchors, footprints off water and cliffs, one connected waterway, and
every new landmark reachable from spawn.

Test updates after assembly: height 60 to 76, fluid count repinned,
landmark roster to 28 (23 plus shepherd, peaks, bellVale, delve), and the
region coverage test gains mountain assertions: cliff count in the band,
snow crowns, the hut, mountainShrine, mineEntrance, gemVein counts, and
the carved stream reaching the oasis.
