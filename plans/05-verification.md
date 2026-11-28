# 05 - Verification and shipping

## Commands

- Tests: `pnpm test` runs `node --test test/*.test.mjs`; expect the map
  suite, the interaction suite, and the jobs suite all green.
- Build: `pnpm build`; the last line must be the build-complete banner.
- Server: `PORT=4174 HOST=127.0.0.1 node .output/server/index.mjs`.
- Browser: `agent-browser open "http://127.0.0.1:4174/?fresh=$(date +%s)"
  --headed`; screenshots land under /tmp and are reviewed with
  analyse_image. Use `agent-browser close --all` before each fresh open.
- Region shots: temporarily set the map spawn near the region, rebuild,
  restart the server, screenshot, then restore spawn (40,20), rebuild, and
  restart again. Always re-check the spawn after any agent touches the
  map; concurrent writes have clobbered it before.

## On-screen checklist

1. Frozen Crags: snow ground tiles seamless, ice pond with stream mouth,
   ice cave, snowman, waddling penguins, no magenta placeholders.
2. Cinder Badlands: lava pools blocked, cone with glowing crater, vents
   animating, charred trees.
3. Witchwood: hamlet with bubbling pots and glowing well, haunted house,
   castle on its crag, dragon den, the dam crossing walkable, the river
   running to the sea, crocodiles in the water, the witch, bat, and dragon
   flying on the bug mechanism, the dragon reading large.
4. Golden Dunes: dunes, oasis with outlet, tents, palms swaying, scarab
   roaming.
5. Blossom Grove: causeway landing walkable, tea house, lanterns glowing,
   cherry petals, pond outlet to the sea, bunnies.
6. Sunken Ruins: temple, pillars, statues, owl flying.
7. The causeway: crossable end to end, sea rows broken only at x46-47.
8. Autopilot: open the page, touch nothing, and within nine seconds the
   player picks a job, walks, interacts, and the status card updates.
   Press any move key: instant handover. Toggle the chip: it obeys.
9. The interaction HUD from the previous wave still works: prompt pill,
   E key, toast, particles.

## Commit plan

Commit A, the world expansion: world-map.json, test/world-map.test.mjs,
the seven sprite modules, pixel-sprite-bank.ts, world-renderer.ts,
world-map.ts, world-interactions.json, test/world-interactions.test.mjs,
useWorldSounds.ts.

Commit B, the living world: world-jobs.json, world-jobs.ts,
world-pathfinding.ts, useAutopilot.ts, PixelWorld.vue, index.vue,
main.css, plus a jobs test if one lands.

Both commits run as single plain git commands; push separately. The
untracked .agents/, .claude/, agent/, and skills-lock.json stay
uncommitted. The plans/ directory ships with commit B.

## Definition of done

Tests green, build green, every region verified on screen, the autopilot
verified live, both commits pushed, and the final report names the push
and the GitHub URL.
