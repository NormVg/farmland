# 07 - Code health rules

The codebase has four-thousand-line single files. That is debt, and it is
now a standing rule that it stops growing.

## Binding size rules for every new file

- Components: under 250 lines. If it grows past that, extract a composable
  or a child component first.
- Composables: under 300 lines. One concern per composable: the autopilot
  never contains pathfinding logic, only calls it.
- Utility and renderer modules: target under 500 lines, hard stop 600.
- Sprite modules are data, not logic, so the frame rows are exempt from the
  line cap, but one theme per file stays the rule, and every module keeps
  a short header comment naming its grid sizes and palette families.
- Tests: one concern per test file, named after what it protects.

## No-repetition rules

- The third time the same logic appears, it becomes a shared helper. The
  sprite compose helpers are the model; more go only in that shared layer,
  never copied into a new module.
- Constants live once, next to their single owner, and everything else
  imports them. No magic numbers repeated across files.
- Process knowledge lives in plans/, never only in chat: if a lesson is
  worth keeping, it gets a line in the decision log or the phase file.

## Refactor plan for the giants (after the living-world wave)

Do not refactor mid-wave: the phase 4 wiring agent edits the renderer, and
the phase 5 agents edit PixelWorld.vue. The refactor runs as its own wave
once the autopilot is verified.

- app/utils/world-renderer.ts (~3660 lines) splits into a slim core plus
  pass modules: ground, water and shores, cliffs, shadows, the y-sorted
  scene, effects and flyers. The public WorldRenderer class keeps its exact
  constructor and render() signature so callers do not change.
- app/composables/useWorldSounds.ts (~1640 lines) splits into the engine
  (audio graph, registration, mute), the ambient beds, the cue voices, and
  the proximity gates.
- app/components/pixel/PixelWorld.vue (~870 lines) extracts the cat brain
  into useCatCompanion.ts and the camera plus movement loop into
  useWorldPlayer.ts, leaving the component as the thin assembly.
- Every split is verified by pnpm test staying green and byte-identical
  rendered frames where possible; behavior changes are not part of the
  refactor wave.

## Review gates

- Every wave ends with the full suite green and the build green, run by
  the main thread.
- The adversarial pass before committing uses the installed practice
  skills: code-review for the TypeScript pass, typescript-best-practices
  for the strict-mode pass, nuxt for the framework conventions, and node
  for the test layer. Skills are loaded before the pass that needs them,
  not carried blindly.
- No agent may run pnpm build while another agent edits the same file
  family; sprite and brain agents self-verify only, and the main thread
  owns the integration build.
