# 09 - The professional-world wave: visible action, real scale, no grey blocks

User feedback, binding, from playtesting the doubled world:

1. **Actions must happen on screen.** Every interaction currently answers
   with text. The player must visibly DO the thing: a pose, a reach, a
   bend, a sit, a stir; the target must visibly react: wobbling trees,
   bursting bubbles, hopping animals, splashing wells. The toast is a
   caption, never the whole response.
2. **Landmarks must have real scale.** A castle is a castle GROUNDS:
   curtain walls that stack like the stone wall system, corner towers, a
   gatehouse, a keep, a courtyard; a region-scale composition of many
   assets, never one small 5x4 sprite. The dragon den is a big border
   lair built into the map edge, not a 2x2 hut. The volcano is a
   multi-tile mountain with lava flows. The ice region gets a glacier
   formation, not a 2x2 cave.
3. **The dragon must be dangerous.** Dark scales, horns, glowing eyes,
   real wings, menace. No cute toy.
4. **Stacking must be honest.** Multi-tile structures need proper
   connectable pieces: horizontal AND vertical AND corners, the way the
   stone wall was fixed. No random repetition of one asset.
5. **The grey stone blocks go.** The cliff treatment reads as grey blocks
   plopped everywhere to stop the player. Redesign the cliff art into
   proper mountainsides (grass lip, depth, snow where it belongs), remove
   interior cliff blobs that only block movement with no purpose, and
   keep walls only where a region genuinely needs a wall.
6. **Research before authoring.** Steal composition principles from
   professional pixel worlds. The bar is a shipped commercial game, not a
   demo.

## Phase plan

| Phase | Work | Owner |
|-------|------|-------|
| A | The dragon, re-authored as dangerous, 64x56 | 1 DeepSeek editor on pixel-sprite-magic-creatures.ts |
| B | The castle system: connectable curtain walls, gatehouse, towers, keep | 1 DeepSeek editor on a new pixel-sprite-castle.ts |
| C | The monuments: big border dragon den 4x3, big volcano 6x5 with flows, glacier 4x3 | 1 DeepSeek editor on a new pixel-sprite-monuments.ts |
| D | The cliff art redesign: mountainsides, not grey blocks | 1 Kimi editor on pixel-sprite-cliff.ts |
| E | Visible actions: player action poses, target wobbles and bursts, richer particles | 1 Kimi editor on pixel-sprite-player.ts, useWorldInteractions.ts, world-renderer.ts, PixelWorld.vue |
| F | Map surgery: castle grounds, border den, big volcano and glacier placement, interior cliff removal | main thread after A-E land |
| G | Suite updates, build, screen pass, commits, push | main thread |

## Research principles to bake into every prompt

- Castle grounds read through their silhouette: a gatehouse punctures the
  wall line, towers break the skyline, the keep sits tallest and
  off-center inside, and the courtyard reads as negative space between
  them.
- A lair at the map border reads as part of the border: the rock frames
  the mouth, bones and scorch trail toward the entrance, and the interior
  stays dark.
- A volcano reads by its flow: cone, crater glow, then rivulets running
  downhill to pools; the mountain is tall enough to dominate its region.
- Danger in a dragon reads through posture and palette: dark value range,
  one hot accent (glowing eyes or breath), wings with span, horns, and a
  tail that carries weight; never a smile.
- Action feedback reads in three beats: the player's pose changes, the
  target reacts, then a particle burst confirms. All inside 400ms.

## Acceptance

- Every interaction effect in world-interactions.json maps to a visible
  response in the renderer, and the player shows a pose while acting.
- The castle occupies a real grounds footprint with walls that connect
  piece to piece; the den, volcano, and glacier dominate their regions.
- No interior grey-block cliffs remain; the mountain walls read as
  mountainsides.
- 30/30 suite green after the map surgery and test updates, build green,
  screen pass clean, commits pushed.
