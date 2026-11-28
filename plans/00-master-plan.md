# 00 - Master plan: the living world

## The goal

A cozy pixel world, 96x60 tiles, that lives on its own: the player works
through a five-chapter story of small jobs, wanders, and interacts without
any user input, and the user can grab the controls at any moment. Six new
major regions join the map, each with its own props, creatures, and
landmarks.

## Phase plan with live status

| Phase | Work | Owner | Status |
|-------|------|-------|--------|
| 1 | Assemble the 96x60 map from six fragments, fix seams, update map tests | main thread | in progress; dam crossing fix pending |
| 2 | Seven new sprite modules (about 40 types) | 7 DeepSeek editors | not started; prompts staged |
| 3 | Pathfinder module | 1 DeepSeek editor | not started; prompt staged |
| 4 | Wiring: bank, renderer, world-map.ts; registry specs; sound gates | 3 DeepSeek editors | blocked on phase 2 |
| 5 | Autopilot brain, PixelWorld integration, HUD | 3 DeepSeek editors | blocked on phase 3 |
| 6 | Full verification: tests, build, six regions on screen, autopilot run | main thread | not started |
| 7 | Commits and push | main thread | not started |

## Decision log

- D1: The interaction wave was committed and pushed first, on its own, as
  `9f27c96`, so the expansion builds on a green base.
- D2: Region fragments live under /tmp and are stamped by the main thread's
  assembler; no agent ever edits world-map.json directly.
- D3: Gulls may stand on water or sand; the assembler mirrors the suite's
  shore-dweller rule rather than failing on them.
- D4: The Witchwood deadTree at (79,23) was planted inside the river; moved
  to (81,23).
- D5: East Witchwood (haunted house, castle, dragon den landmarks) was
  sealed off by the meltwater stream plus the swamp river. Fix: a two-tile
  stone dam crossing 'D' at (74,20) and (74,21), the narrow point of the
  river's east-west leg, connecting the west bank at (74,22) to the east
  bank at (74,19).
- D6: The dragon deliberately draws at full size (48x40, scale 1.0) so it
  reads as a dragon; the small bugs keep their compact scales.
- D7: Subagents are always DeepSeek dsv4.1-flash, fork_turns none, with
  disjoint single-file ownership. Sprite and brain agents never run pnpm
  build; only wiring, sounds, and HUD agents may build.
- D8: Two commits planned: commit A is the world expansion (map, tests,
  seven sprite modules, wiring, registry, sounds); commit B is the living
  world (jobs, pathfinder, autopilot, HUD).
- D9: The map extends only east and south, never north or west, so no
  existing coordinate ever shifts.
- D10: Files from the stuck session that landed without reports (ruins and
  witchwood fragments, the jobs catalog) were audited by the main thread
  before being trusted.
- D11: Installed community skills for this build: layer-pixel-art,
  game-feel, and game-ui-ux. The pixel-art conventions (named grid, limited
  palette counts, frame consistency against frame one) are folded into the
  sprite phase file and every sprite agent prompt.
- D12: The project is Farmland, not Pixelworld: package.json, the page
  title, the README, the sound storage keys, and the GitHub repository all
  renamed (origin is now https://github.com/NormVg/farmland.git).
- D13: Model policy per the user: DeepSeek dsv4.1-flash for every
  high-volume authoring task (sprite grids, region fragments, data
  catalogs); Kimi k3.1-pro for every reasoning-heavy task (integration
  wiring across existing files, the autopilot brain, review and
  verification passes). Dispatch accordingly from now on.

## Current blocker and fix

The assembler validates but stops on unreachable Witchwood landmarks
(haunted, castle, dragonDen). The fix is D5: set ground (74,20) and
(74,21) to 'D' in /tmp/frag-witchwood.json and re-run
/tmp/assemble-expansion.mjs. Expected result: a single connected waterway,
all 23 landmarks reachable from spawn, and a printed fluid count that goes
straight into the map test.

## Standing user rules that bind this build

- Models per D13: DeepSeek dsv4.1-flash for high-volume authoring (sprites,
  fragments, data catalogs); Kimi k3.1-pro for reasoning-heavy integration
  and review. Parallel swarms, up to 50 active agents at once.
- No floor tile ever animates; motion lives only in props and creatures.
- Commit and push automatically after each coherent change; the report
  says committed and pushed, not just the hash.
- The whole thing must work unattended: auto-play that yields to the user.
