# Live state tracker

Updated by the main thread after every work burst. This file is the single
source of truth for where the build stands.

## Done

- Interaction wave committed and pushed as 9f27c96: registry, composable,
  HUD, renderer effects, sounds, tests. Verified on screen.
- Project renamed to Farmland everywhere, including the GitHub repository:
  origin is now https://github.com/NormVg/farmland.git.
- The map is expanded twice and assembled: 96x76, 492 objects, 27
  landmarks, 980 fluid tiles in one connected body, every landmark
  reachable from spawn. The mountain band carries Shepherd's Hollow, Bell
  Vale, and Delve Hollow, with the shepherd stream tied through the dunes
  into the oasis.
- The map suite is 30/30 green: dimensions 96x76, snow and lava, the
  causeway rule, the 27-landmark roster, solid types for every new prop,
  the six-region coverage test, the mountain band test, and the paddock
  herd count scoped to inside the ring now that goats also live in the
  mountains.
- Landed and verified on disk: the pathfinder (world-pathfinding.ts),
  the jobs and story catalog (world-jobs.json, world-jobs.ts), the
  interaction registry grown by 42 specs with its test updated, sprite
  modules magic, volcano, desert, ruins, and mountains, the autopilot
  PixelWorld integration, the autopilot HUD (index.vue, main.css), and
  the whole-map preview tool (scripts/render-map-preview.mjs).

## In flight (1 agent)

- expansion_wiring (Kimi): bank, renderer, world-map.ts registration for
  every new module; reminded to add cairn and gemVein to the solid types.

## Blocked

Nothing. Everything else has landed and been verified: all eight sprite
modules, the pathfinder, the jobs suite (30/30 green with a mutation
check), the sounds gates for every new water (build green), the
whole-map preview tool, the autopilot brain (strict typecheck plus a
full chapter-loop harness, real-map smoke check on all 23 job targets),
the autopilot PixelWorld integration, the autopilot HUD, the first
schematic design critique with the oasis and stream composition fixes
applied, and the meander-aware suite at 30/30.

## Next, in order

1. On wiring report: resolve any build break from in-flight sprites, run
   pnpm build, and green the whole suite.
2. Render the whole map with scripts/render-map-preview.mjs and critique
   every region against the plans/06 rulebook before calling them done;
   fix what the critique names.
3. Full verification per plans/05: suite, build, every region on screen
   through the headed browser, the interaction HUD, and the autopilot
   live run.
4. Commits A and B per plans/05, then push to
   https://github.com/NormVg/farmland.git.
5. After the living world lands: the giant-file refactor wave per
   plans/07-code-health.md.
