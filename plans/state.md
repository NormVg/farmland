# Live state tracker

The single source of truth for where the build stands. Update it after
every work burst.

## Where it stands (branch `upgrade/next-level`)

- **World**: 256x300 tiles in twenty regions (`world-regions.json`),
  ~4,600 objects, 57 landmarks, assembled by `scripts/assemble-world.mjs`.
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
- **Checks**: `pnpm test` passes 41/41; `pnpm typecheck` (vue-tsc) is clean.
  Walking holds 60 fps with at most one dropped frame per five seconds over
  the heaviest ground.

## URL switches for checking

`?time=H`, `?rain=1|0`, `?at=x,y` (skips the title card), `?new` (fresh journal).

## Known rough edges

- Big sprite props such as `lavaFall` still draw a hard dark frame.
- The ridge cover floor (`C`, tall grass) has a strong row pattern in its
  tile art.
- Cliff massifs keep square outlines, because their edges are exact
  collision.
- The assembler needs its region fragments in `/tmp`, so it cannot be
  re-run from a clean checkout.

## Next

1. Redraw the props that still frame themselves (lava falls, a few
   southern structures).
2. Give ridge cover a procedural painter like the other floors.
3. Ambient sound that follows the new weather and the time of day: rain
   on wet regions, crickets at night.
4. Commit the region fragments under `scripts/fragments/`, so the world can
   be reassembled from the repository.
