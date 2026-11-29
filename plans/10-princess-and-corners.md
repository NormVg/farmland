# 10 - The princess wave: castle scale, the lair, and cornered regions

Owner feedback, binding:

1. **The castle is still too small.** Enlarge the grounds from the current
   12x10 ring to a fortress that owns its whole hill: roughly x80-95,
   y13-27, walls that join by the 16-join mask, four towers, the keep,
   the gatehouse arch walkable, the courtyard breathing.
2. **The dragon and his den move FAR from the castle.** Relocate the den to
   the far west of the witchwood (around x64-68, y30-34, past the swamp
   river), with the dragon anchored beside it.
3. **A princess tower.** A tall tower 2x4 near the lair with a lit top
   window, golden roof, and vines, where the princess is locked away by the
   dragon. Landmark: princess "The Princess Tower". Interaction spec: open,
   "call up to the princess", response cozy.
4. **The dragon gets wider.** Re-author at 80x56 or wider: more wingspan,
   heavier body mass, the same dangerous anatomy (crocodile skull, ember
   eyes, scars, smoke). The witch, crocodile, and bat stay byte-identical.
5. **The witch area moves inside the jungle.** The hamlet (witchHouse,
   witchWell, potion pots, gravestones, deadTrees, crystalClusters,
   magicMushrooms, witches) relocates into the dense west forest interior,
   a carved clearing around (8,24), landmark witchwood "The Witchwood
   Hollow" moved with it.
6. **Ice takes a map corner; lava takes a different one.** The Frozen
   Crags move east into the true NE corner (x80-95, y0-11), swapping with
   the volcano. DECIDED by the owner: the volcano crowns the mountain
   band's east end above Delve Hollow, the map's southeast corner
   (fragment box x88-95, y64-75, landmark "The Cinder Crown").
   The waterway law holds: the ice pond's meltwater re-routes to feed the
   witchwood river from the new corner, one connected body.

## Phase plan

| Phase | Work | Owner |
|-------|------|-------|
| A | The wider dragon, 80x56 | DeepSeek on pixel-sprite-magic-creatures.ts |
| B | The princess tower sprite | DeepSeek on a new pixel-sprite-princess.ts |
| C | Region fragments: ice at the NE corner, the witch clearing in the forest, the volcano at its chosen corner | DeepSeek workers, /tmp only |
| D | Map surgery: enlarge the castle, relocate the den, dragon, and princess tower, move the hamlet, stamp the corner fragments, carve the new meltwater | main thread, one-shot script |
| E | Registry additions, suite updates, build, screen pass, commit, push | main thread |

## Acceptance

- The castle grounds read as the largest structure in the world.
- The den, the dragon, and the princess tower sit far west, away from the
  castle, and the tower is a new landmark.
- The witch hamlet is found inside the dense forest, not beside the castle
  road.
- Ice owns the NE corner; the volcano owns its chosen corner; the waterway
  stays one connected body; every landmark stays reachable from spawn.
- Suite green, build green, screen pass clean, committed and pushed.
- Phase E note: the wider 80x56 dragon renders about 25 percent wider at
  the current 2.25 draw scale, which matches the intent; give it one look
  on screen and tune the scale only if it clips other art.
