# 06 - World design: rules and the review loop

Designing the world is the hard part of this project. Composition is judged
by the eye, so no region is done until it has been looked at as a picture
and critiqued against these rules.

## Design rulebook (binding for anything that places objects)

1. **One focal point per region**, placed off-center: the castle, the mill,
   the temple, the witch house. Everything else frames it; nothing competes
   with it.
2. **Framing around the focal point**: tree clusters, cliffs, or rocks
   behind and beside it, never evenly spaced, never a full ring.
3. **Curves, not straights**: shorelines, rivers, and paths bend every few
   tiles. No straight run longer than about four tiles.
4. **Cluster, then breathe**: props group in twos and threes with open
   ground between groups. Even grids and equal spacing read as sterile.
5. **Sightline from the entrance**: standing where the player first enters,
   the focal point should be visible. The entrance path leads the eye to
   it.
6. **Density rhythm**: quiet edges, an interesting middle, the focal point
   as the payoff. A region that is uniformly busy has no rhythm.
7. **Water is never empty**: fish, lilies, crocodiles, or reeds in every
   pond, river, and shore, plus one edge feature like a willow or a rock.
8. **Ground breathes**: no two busy tiles side by side without a calm tile
   between them; grass and snow are the rest, features are the notes.
9. **Transitions between regions** are drawn, not accidental: a path, a
   shoreline, a cliff band, or a tree line marks where one place becomes
   the next.
10. **Nothing floats**: every building and big prop sits on ground that
    suits it, anchored by dressing (a stump by the hut, crates by the store,
    stepping stones by the well).

## The review loop (runs before any region is called done)

1. **Render**: a whole-map image plus one image per region from the JSON:
   ground colors, water, cliffs, object markers, landmarks. Cheap, no
   build needed.
2. **Machine critique**: analyse each region image against the rulebook
   with vision analysis. Name concrete problems: "the castle floats with
   no anchor dressing", "the palms are evenly spaced", "the shore runs
   straight for nine tiles".
3. **Revise**: fix the named problems at the JSON level, re-render,
   re-critique, until the pass is clean.
4. **Human eye last**: only then does the user see the region. The user is
   the final taste, not the first pair of eyes.

## Division of labor for future regions

One hand composes: region shape, focal placement, sightlines, and density
are decided centrally against the rendered picture. Many hands execute:
placement agents follow the fixed design mechanically and never invent
composition. The swarm does pixels; a single voice does design.

## References to steal from

Cozy pixel worlds that compose well: Stardew Valley's farm entrances,
Eastward's town squares, Minami Lane's street rhythm. What to steal: focal
buildings framed by greenery, busy cores with calm outskirts, water that
always carries life, and paths that promise something ahead.

## Applying it now

The six new regions are placed but unjudged. Before the expansion is
called done, each gets the review loop above. The renderer draws
placeholder boxes for unregistered types, so composition and spacing can
be critiqued before the sprite wave even lands.

## First schematic critique (2026-11-29) and its triage

The whole-map preview rendered 96x76 to one picture and the machine critic
ran it against the rulebook. Findings, triaged:

**Fixed on the spot:**
- The oasis pond read as a rectangle; its four corners were cut to sand.
- The shepherd's stream ran straight through the dunes like a canal; it now
  meanders west through x13 with two orthogonally connected jogs, and the
  suite asserts the meander instead of the straight column. The fluid count
  repinned to 978.

**Deferred to the on-screen pass (plans/05):** straight region seams at
x32 and x64 in the south continent, the frozen and volcano region edges,
the witchwood's open middle ground, and the sea's flat band. The
schematic exaggerates straight lines that cliff lips and tree canopies
soften in-game; these are only fixed if the rendered screen shows them.

**Rejected as schematic artifacts:** the mountain valleys reading as
copies (their props differ in the data; the block render cannot show it),
the old village's path grid and flower rows (long user-approved territory
that the schematic flattens), and the causeway's straight run (a pier is
honest as a pier).

The verdict for every deferred item is decided by the rendered screen,
never by the schematic alone.
