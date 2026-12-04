# Farmland

A cozy 2.5D pixel-art world that lives on its own. One hand-built 256x300-tile world in twenty regions: the twelve northern lands around the village and the castle — peaks, a frozen crag, the dragon's reach with its den and princess tower, a haunted jungle hiding the witch and her haunted house — and, across the South Strait's three stone arch bridges, six southern lands: storm cliffs under a lighthouse, crystal hills around a wizard's tower, a young volcanic range where a phoenix nests, an ancient fae forest with the Heartwood treant, an obelisk plain patrolled by golems, and a coral coast — plus the wreck islet and the endless rim ocean. The player works through a six-chapter story of small jobs all by himself, and hands the controls back the instant you touch anything. A small tabby cat follows you everywhere.

No game engine. A custom canvas renderer, sprites stored as pure data, and a fully procedural Web Audio soundscape. Built with Nuxt and TypeScript.

<p>
  <img src="public/screenshots/village-square.png" width="49%" alt="The village square" />
  <img src="public/screenshots/wheel-house.png" width="49%" alt="The water-wheel mill house" />
</p>

## The world

| Region | What lives there |
| --- | --- |
| **The Old Peaks** (N) | Three cliff-walled valleys: shepherd's hollow, a bell shrine, a mine adit, and crystal spires in the delve |
| **The Frozen Crags** (NE) | Snowfields, a glacier and ice cave, penguins — and a griffin perched on the rim |
| **The Dragon's Reach** (W) | A red-rock gorge with the great dragon's den, the princess tower, and the dragon roost |
| **The Old Forest** (center-west) | Dense temperate woodland around mirror lake, with a treant ambling the highlands |
| **The High Vale** (center) | The spawn village and farm strips, the meadow with a unicorn, the pond and its water-wheel dam |
| **Castle Hill** (E) | The walled fortress: keep, gatehouse, eight towers, a garrison of knights and cannons — and two golems |
| **The Haunted Deep** (SW) | A haunted jungle: the witch's house and well, the haunted mansion, and will-o'-wisps over the marsh |
| **The Blossom Grove** (S) | A tea house under cherry trees, stone lanterns, bunnies, a koi pond — and a fae ring |
| **The Golden Dunes** (S) | An oasis with palms, striped tents, cacti, and a half-buried obelisk |
| **The Sunken Ruins** (S) | A crumbled marble temple guarded by pillars, mossy statues, an owl, and a sea serpent in the lagoon |
| **The Cinder Crown** (SE) | The volcano massif, ash plains, lava veins — and a pair of phoenixes on the crater rim |
| **The South Strait** | Open water crossed by three whole-span stone arch bridges, one guarded by a toll troll |
| **The Windward Cliffs** (far SW) | Storm coast with the great lighthouse, sea stacks, griffins, and terraced sheep pastures |
| **The Sunspire Reach** (far S) | Crystal hills under the wizard's crooked tower, floating islands, and a moonwell |
| **The Ember Reaches** (far SE) | A young volcanic range with obsidian glass flats, ember vents, and the phoenix roost |
| **The Serpent Deep** (far E) | The open channel: buoys, sea stacks, serpents, and the wreck-bell islet at its plank pier |
| **The Elderwood** (deep SW) | An ancient fae forest on glowing moss: the Heartwood treant, unicorns, and the wisp mire |
| **The Golem Wastes** (deep S) | An obelisk plain with rune rows, the golem circle, and a giant stair |
| **The Coral Coast** (deep SE) | A tropical lagoon with glow coral, palms, smugglers' cove, and the serpent lair |
| **The Rim Ocean** (world's edge) | The endless southern swell, gull lines — and the Cape Light on its headland |

Fifty-seven landmarks are scattered across it, each with its own sound cue and a short message when you stand beside it.

## Features

- **Day and night** — an eight-minute day graded through dawn, golden hour, dusk and a deep blue night. After dark the world is lit by its own lights: lamps, campfires, braziers, lava, crystals, wisps and lit cottage windows, plus a small lantern that travels with you.
- **Weather and air** — cloud shadows drift over the land; showers roll through the wet regions; each region carries its own air: snow on the crags, embers and ash over the volcanoes, petals in the grove, leaves in the woods, motes in the Elderwood, sand on the dunes, fireflies at night.
- **Exploration** — crossing into a region announces it, coming near a landmark records it in your journal, and `M` opens the whole continent with every place you have found pinned. Position, hour and discoveries are saved in the browser.
- **A world that plays itself** — after nine idle seconds the player picks up his current story job, pathfinds there, and does it: a small chip in the corner says who is driving, and any input hands the controls back instantly.
- **Interactions everywhere** — 151 object types answer `E`, Space, or a tap on the prompt: sit on benches, pet the animals (and the unicorn, if it lets you), wake the golem, taunt the sea serpent, pay the bridge troll, knock on the haunted house.
- **A living companion cat** — a chibi tabby with a delayed trail: she strolls behind you, notices when you've moved, trots over (meowing), and free-roams, sits, and stares when you idle.
- **Real water** — the river meanders, spills over the dam as a cascade, and ends in a delta; the South Strait and the rim ocean carry slow swells. Fish rings stay near their anchors.
- **Water power** — the mill house wheel turns through four 45-degree frames beside the pond dam; the windmill's sails step the same way on its knoll.
- **Procedural sound** — wind gusts, river babble, sea wash, leaf rustle, footsteps, landmark cues, and the cat's meow are all synthesized at runtime through a Web Audio graph. No audio files, no hums.
- **Movement** — WASD, arrow keys, or a touch-drag joystick, with wall-sliding collision against every solid object.
- **Calm by design** — ground tiles never animate; motion lives only in props (campfire, lamps, windmill, mill wheel) and the unhurried birds and bugs crossing the whole map.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrow keys | Walk |
| Click / touch + drag | Floating-joystick walk |
| `E` / `Space` / tap the prompt | Interact with what's beside you |
| Any first gesture | Unmutes the ambience |
| `M` | Open the full world map (`M` or `Esc` closes it) |
| map chip | Fold the corner minimap away |
| Do nothing | The autopilot takes over and plays the story |

### URL switches

| Parameter | Effect |
| --- | --- |
| `?time=21` | Start at that hour (0–24) |
| `?rain=1` / `?rain=0` | Force a shower on or off |
| `?at=x,y` | Start on that tile, skipping the title card |
| `?new` | Forget the saved journal and start fresh |

## Screenshots

<p>
  <img src="public/screenshots/stone-paddock.png" width="49%" alt="The stone-walled paddock" />
  <img src="public/screenshots/wheel-house.png" width="49%" alt="The mill house at the dam" />
</p>

## Tech

- **Nuxt 4 + TypeScript**, `pnpm`, zero runtime game-engine dependencies.
- **Renderer**: one custom canvas class (`app/utils/world-renderer.ts`) draws baked floor chunks, water glints, and depth-sorted sprites with flat dab shadows, then the atmosphere layer on top.
- **Ground baker** (`app/utils/world-ground-baker.ts`): the floor is baked in 8×8-tile chunks with organic, domain-warped seams between floors, elevation shading, painted water with depth and foam, and procedural floors for flagstone courtyards, gravel, ash, lava and cliff massifs. Chunks live in an LRU cache and the ring around the view is pre-baked one chunk per frame.
- **Atmosphere** (`app/utils/world-atmosphere.ts`): the clock, the light map (ambient multiply plus additive glows), cloud shadows, weather and pooled particles; it adds about 1–2 ms per frame.
- **Collision rules** live in one file, `app/utils/world-rules.json`, read by the game, the assembler and the tests.
- **Sprites**: pure data — equal-width row strings plus palettes. Large buildings are composed programmatically from stone and timber runs; small critters are hand-authored.
- **Map**: `app/utils/world-map.json` — 300 rows of 256 ground characters, ~4,600 objects, 57 landmarks, assembled from twenty region fragments by `scripts/assemble-world.mjs`. Deck characters (`B` bridge, `D` dam, `A` arch) are walkable water crossings drawn as whole spans; `n` is snow, `v` is blocked lava.
- **Audio**: a Web Audio graph built after the first user gesture (`app/composables/useWorldSounds.ts`), with distance-gated ambience bands for the river, sea, and landmarks.

## Project structure

```
app/
  components/pixel/PixelWorld.vue   # viewport, movement, collision, the cat's brain
  components/pixel/WorldAudio.vue   # the sound toggle
  pages/index.vue                   # the HUD: clock, banners, journal, title card
  composables/usePlayerControls.ts  # keys + touch joystick -> movement axis
  composables/useWorldSounds.ts      # procedural Web Audio ambience
  composables/useWorldInteractions.ts # proximity prompts, actions, particles
  composables/useAutopilot.ts        # the idle story walker
  utils/
    world-map.json                   # the map: ground rows, objects, landmarks
    world-map.ts                     # typed access + collision grid
    world-renderer.ts                # the canvas renderer
    world-animation.ts               # frame schedules (props only)
    world-interactions.ts            # the interaction registry, typed
    world-jobs.json                  # the six-chapter story data
    world-jobs.ts                    # its types
    world-pathfinding.ts             # heap A*, multi-goal search, path smoothing
    world-ground-baker.ts            # chunked floor baking and procedural floors
    world-atmosphere.ts              # day/night, lights, weather, particles
    world-save.ts                    # the localStorage journal
    world-rules.json                 # walkable ground and solid object types
    world-regions.json               # region boxes, labels and biomes
    pixel-sprite-compose.ts          # shared sprite composer helpers
    pixel-sprite-buildings.ts        # cottage, store, windmill, well, house, hut,
                                     # mudHut, waterWheel, waterWheelHouse
    pixel-sprite-farm.ts             # barn, campfire, scarecrow, hay, chickens, crops
    pixel-sprite-animals.ts          # cow, bull, horse, goat, pig
    pixel-sprite-cat.ts              # the companion cat
    pixel-sprite-cozy.ts             # bench, picnic blanket, mailbox, bee skep,
                                     # stone wall, gatepost
    pixel-sprite-magic.ts            # witch house, well, potion pots, castle,
                                      # haunted house, dragon den
    pixel-sprite-magic-creatures.ts  # witch, dragon, crocodile, bat
    pixel-sprite-winter.ts           # ice cave, snowman, snow pines, penguins
    pixel-sprite-volcano.ts          # volcano cone, vents, obsidian, lava tiles
    pixel-sprite-desert.ts           # cactus, palms, tents, bones, scarab
    pixel-sprite-blossom.ts          # cherry trees, tea house, lanterns, bunnies
    pixel-sprite-ruins.ts            # temple, pillars, statues, owl
    pixel-sprite-mountains.ts        # mine adit, gem veins, bell shrine, cairns
    pixel-sprite-fantasy.ts          # griffin, golem, phoenix, sea serpent, treant, wisp, unicorn
    pixel-sprite-south.ts            # wizard tower, crystal spires, floating island, lighthouse, troll
    pixel-sprite-bridges.ts          # whole-span bridge pieces the span pass composes
    pixel-sprite-bank.ts             # the single integration point the renderer reads
test/
  world-map.test.mjs                 # 15 tests over the map contract
  world-interactions.test.mjs        # the interaction registry contract
  world-jobs.test.mjs                # the story catalog contract
  world-engines.test.mjs             # pathfinding and procedural floor painters
```

## Getting started

```bash
pnpm install

# dev server
pnpm dev

# production build + preview
pnpm build
node .output/server/index.mjs

# map, interaction, story and engine suite (41 tests)
pnpm test

# type check (vue-tsc)
pnpm typecheck
```

Open `http://localhost:3000` (dev) or the port Nitro prints (production). The world is fully playable with a keyboard or touch.

## Testing

`pnpm test` runs the world contract suite with `node --test`: dimensions and charset, twenty regions tiling the map exactly, one connected waterway from the mountain lake to the rim ocean, the three strait arches as whole crossings, all 57 landmarks reachable from spawn, the southern fantasy floors, and object footprint hygiene (nothing sits on water, cliffs, decks, or lanes). The engine tests cover A* correctness (no corner cutting), multi-goal search, line-of-sight smoothing, a full-world flood time budget, and the procedural floor painters.
