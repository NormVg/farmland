# 04 - Autopilot: the world that plays itself

## Principle

The user always wins. Any user axis input instantly becomes the player's
movement and resets the idle clock; the autopilot only ever drives when
the user has been still for about nine seconds. No modal, no pause, no
fight for the controls.

## useAutopilot.ts (phase 5 agent owns this new file)

Public contract:

- interface AutopilotStatus { active: boolean; mode: 'idle' | 'traveling'
  | 'acting'; chapterTitle: string; jobTitle: string; line: string | null }
- useAutopilot(options: { tileSize: number; blocked: () => boolean[][];
  objects: readonly WorldObject[]; landmarks: readonly Landmark[];
  onInteract: () => boolean; idleMs?: number }) returns {
  status: Readonly<Ref<AutopilotStatus>>;
  enabled: Readonly<Ref<boolean>>;
  setEnabled(value: boolean): void;
  noteUserInput(now: number): void;
  axis(now: number, x: number, y: number): { x: number; y: number };
  update(now: number, x: number, y: number): void;
  dispose(): void }

Behavior:

- enabled defaults to true; noteUserInput records the last gesture.
- update(): inactive while disabled or while the user drove within idleMs
  (default 9000). When engaged: hold the current chapter and job from
  world-jobs, resolve the job's target list from the live objects (or the
  landmark tile), pick the best with nearestReachableTarget from
  world-pathfinding, and walk the pruned path legs through the axis
  return at a calm pace.
- On arrival: call onInteract(), which routes through the existing
  useWorldInteractions and its own cooldowns. Count completions up to
  job.minCount, then speak job.startLine and job.doneLine through
  status.line, linger job.pauseMs, advance the job, then the chapter with
  its intro and outro lines. After the final chapter, loop to chapter one
  as a new day.
- A target that is missing or unreachable is skipped, never fatal.
- No timers: everything advances from update() calls on the game clock.
- Strict TypeScript, no any, under 260 lines, self-verified with a /tmp
  harness: a fake grid, fake objects, and a scripted clock driving a
  whole chapter.

## PixelWorld.vue integration (phase 5 agent owns it)

- Create the autopilot after the interactions composable, passing the
  collision grid, worldMap.objects, worldMap.landmarks, and
  () => interactions.interact(performance.now()).
- In tick(): if the user axis is non-zero, call noteUserInput(now) and
  move only from the user axis. Otherwise call autopilot.update(...) and
  move from autopilot.axis(...). One shared tryMove path serves both.
- Watch autopilot.status and emit 'autopilot-status' with a plain
  payload; expose setAutopilot next to focus and interact.
- Manual E and Space interactions and the sitting state stay untouched.

## HUD (phase 5 agent owns app/pages/index.vue and app/assets/css/main.css)

- Handle @autopilot-status; add setAutopilot to PixelWorldHandle.
- Bottom-left status card: chapter title, current job, the spoken line,
  and a chip reading "on his own" while active or "you have the
  controls" while not. Clicking the chip toggles setAutopilot.
- A gentle "press any move key to take over" hint shows only while the
  autopilot drives.
- Parchment styling matches the existing prompt and toast; the prompt and
  toast stay untouched; prefers-reduced-motion disables the fade.

## Acceptance

Build green, tests green, and on screen: open the page, do nothing, and
within about nine seconds the player picks his first job, walks there,
does it, and the status card says so. Press any move key: he stops
mid-stride and the controls are yours instantly.
