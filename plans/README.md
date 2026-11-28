# Farmland working plans

This directory is the agent's own knowledge base for the living-world build.
It is maintained by the main thread and updated as work lands. Nothing here
is user-facing documentation; it exists so that any future session, agent,
or compaction can pick up the exact state and continue without rediscovery.

## File map

- `00-master-plan.md` — the goal, the phase plan with live status, the
  decision log, and the current blocker with its fix.
- `01-world-expansion.md` — the 64x44 to 96x60 expansion: region specs,
  assembler rules, every fix already applied, and the map test checklist.
- `02-sprite-catalog.md` — the seven new sprite modules, every type with
  footprint, frames, and palette direction, plus the renderer wiring list.
- `03-interactions-jobs.md` — new interaction specs and the jobs and story
  catalog that drives the autopilot.
- `04-autopilot.md` — the autopilot design: composable contract, component
  integration, HUD, and handoff rules.
- `05-verification.md` — the end-to-end checklist: commands, on-screen
  checks, commit plan.
- `06-world-design.md` — the design rulebook and the render-critique loop
  every region must pass before it is called done.
- `07-code-health.md` — binding file-size and no-repetition rules, plus the
  refactor plan for the giant modules.
- `state.md` — the live tracker: done, in flight, blocked, next. This is
  the one file updated after every work burst.

## Maintenance protocol

1. After every meaningful change, update `state.md` (status flips, new
   decisions get one line in the master decision log, blockers get a fix).
2. Never delete history here; mark superseded decisions as such.
3. Every phase file carries its own acceptance checks so a phase is only
   "done" when its checks actually ran and passed.
4. Subagent task prompts are generated from these files, never from
   memory, so a fresh DeepSeek editor always receives the same contract.
