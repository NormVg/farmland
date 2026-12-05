# Live state tracker

The single source of truth for where the build stands. Update it after
every work burst.

## Where it stands (branch `art/landmarks-redo`)

- **World**: 256x356 tiles in twenty-four regions (`world-regions.json`),
  ~4,950 objects, 64 landmarks. The south now ends in Hearthwick, a riverside
  village (square, tavern, mill, market, villagers) reached by a causeway,
  with Hearth Woods and Hearth Fields either side. The castle courtyard holds
  a garrison camp: siege engines, tents, a forge and drilling soldiers. The
  original 300 rows were assembled by `scripts/assemble-world.mjs`.
  Collision rules live in `app/utils/world-rules.json`, shared by the
  game, the assembler and the tests.
- **Floor**: baked in 8x8-tile chunks by `world-ground-baker.ts`, with
  organic seams, elevation shading, painted water, and procedural
  flagstones, gravel, ash, lava and cliff massifs.
- **Atmosphere**: `world-atmosphere.ts` runs an eight-minute day, a light
  map lit by every lamp, fire, lava pool, crystal and lit window, cloud
  shadows, showers in wet regions, and particles that fit each region.
  It costs about 1–2 ms per frame.
- **Engines**: heap A* with multi-goal search and line-of-sight smoothing
  (worst job plan ~7 ms); the autopilot has a stuck watch and a real
  on/off switch; the roamers (knights, the witch) walk their home ground
  and stop to face the player; interactions use a spatial grid.
- **HUD**: clock, places-found counter, region banners, discovery cards,
  an autopilot subtitle and three-state chip, a title card on the first
  visit, a smaller minimap, and a full world map on `M`. A journal
  (position, hour, discoveries) is saved in localStorage.
- **Art**: landmarks, people, the army, the village and the cat are painted
  in code with `app/utils/pixel-paint.ts` (shapes, dithered ramps, selective
  outlines). Bridges and the dam are painted whole per crossing by
  `world-bridge-painter.ts`.
- **Interactions**: every object squashes when touched and shows an answer
  bubble; consequences play for 2-7 s (siege engines fire, arrows hit targets,
  the princess comes out on her balcony, bells ring, chimneys puff).
- **Phone**: an on-screen joystick, an action button that names the action,
  a menu for the chips, and a world map you can drag and pinch.
- **Checks**: `pnpm test` passes 41/41; `pnpm typecheck` (vue-tsc) is clean.
  Walking holds 60 fps with at most one dropped frame per five seconds over
  the heaviest ground.

## URL switches for checking

`?time=H`, `?rain=1|0`, `?at=x,y` (skips the title card), `?new` (fresh journal).

## Known rough edges

- The ridge cover floor (`C`, tall grass) has a strong row pattern in its
  tile art.
- Cliff massifs keep square outlines, because their edges are exact
  collision.
- The assembler needs its region fragments in `/tmp`, so it cannot be
  re-run from a clean checkout.

## Next

1. Give ridge cover a procedural painter like the other floors.
2. Ambient sound that follows the new weather and the time of day: rain
   on wet regions, crickets at night.
3. Commit the region fragments under `scripts/fragments/`, so the world can
   be reassembled from the repository.
