# Farmland

A cozy 2.5D pixel-art world that lives on its own. One hand-built 96x76-tile map: a river running from the mountain lake to the sea, a walled village and farm, frozen crags, a cinder badlands, a witchwood with a castle and a dragon, golden dunes across the sea, a blossom grove, sunken ruins, and three mountain valleys. The player works through a five-chapter story of small jobs all by himself, and hands the controls back the instant you touch anything. A small tabby cat follows you everywhere.

No game engine. A custom canvas renderer, sprites stored as pure data, and a fully procedural Web Audio soundscape. Built with Nuxt and TypeScript.

<p>
  <img src="public/screenshots/village-square.png" width="49%" alt="The village square" />
  <img src="public/screenshots/wheel-house.png" width="49%" alt="The water-wheel mill house" />
</p>

## The world

| Region | What lives there |
| --- | --- |
| **Mirror Lake Uplands** (NW) | A mountain lake framed by massifs, feeding the stream that becomes the river |
| **The Village** (center) | The spawn square: cottage, store, two-story timber house, well, flower garden, lamps, benches |
| **Willow Pond** | The stream widens into a pond, held back by a stone dam with a water-wheel **mill house** grinding beside it |
| **Sunroot Farm** | Three tidy field strips, a barn, a scarecrow, and chickens |
| **The Meadow Pasture** | A grey fieldstone wall with capstoned gateposts encloses cows, a bull, horses, goats, and pigs, with their trough and hay inside |
| **Eastwind Lookout** (SW) | A dense hundred-tree forest with a winding path, a hidden clearing, and the lookout |
| **The Old Orchard** (E) | Neat oak and willow rows with bee skeps |
| **Saltgrass Shore** (S) | The river flares into a delta and meets the sea; rowboat, driftwood, gulls, and a lazy swell |
| **The Frozen Crags** (NE) | Snowfields, an ice pond and cave, penguins, and a meltwater stream feeding the witchwood river |
| **The Cinder Badlands** (NE) | A smoking volcano cone, lava pools, obsidian, and charred snags |
| **The Witchwood** (E) | A witch hamlet with bubbling potion pots, a haunted house, a castle on the cliffs, and the dragon's den; crocodiles work the swamp river |
| **The Golden Dunes** (far south) | An oasis with palms, striped tents, cacti, and a scarab, reached across a stone causeway over the sea |
| **The Blossom Grove** (far south) | A tea house under cherry trees, stone lanterns, bunnies, and a koi pond |
| **The Sunken Ruins** (far south) | A crumbled marble temple guarded by pillars, mossy statues, and an owl |
| **The Mountain Valleys** (deep south) | Shepherd's Hollow, Bell Vale, and Delve Hollow: three cliff-walled valleys with a hut, a bell shrine, and a mine adit |

Twenty-seven landmarks are scattered across it, each with its own sound cue and a short message when you stand beside it.

## Features

- **A world that plays itself** — after nine idle seconds the player picks up his current story job, pathfinds there, and does it: the status card says what he is doing, and any input hands the controls back instantly.
- **Interactions everywhere** — 88 object types answer `E`, Space, or a tap on the prompt: sit on benches, pet the animals, harvest sprouts, ring the shrine bell, stir the potion pots, knock on the haunted house.
- **A living companion cat** — a chibi tabby with a delayed trail: she strolls behind you, notices when you've moved, trots over (meowing), and free-roams, sits, and stares when you idle.
- **Real water** — the river meanders, spills over the dam as a cascade, sheets through the arch bridge, and ends in a delta; the sea carries slow swells. Fish rings stay near their anchors.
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
| `M` | Toggle forest sounds |
| Do nothing | The autopilot takes over and plays the story |

## Screenshots

<p>
  <img src="public/screenshots/stone-paddock.png" width="49%" alt="The stone-walled paddock" />
  <img src="public/screenshots/wheel-house.png" width="49%" alt="The mill house at the dam" />
</p>

## Tech

- **Nuxt 4 + TypeScript**, `pnpm`, zero runtime game-engine dependencies.
- **Renderer**: one custom canvas class draws a static ground pass, per-tile water overlays, and depth-sorted sprites with flat dab shadows (`app/utils/world-renderer.ts`).
- **Sprites**: pure data — equal-width row strings plus palettes. Large buildings are composed programmatically from stone and timber runs; small critters are hand-authored.
- **Map**: `app/utils/world-map.json` — 76 rows of 96 ground characters, ~490 objects, 27 landmarks. Deck characters (`B` bridge, `D` dam, `A` arch) are walkable water crossings; `n` is snow, `v` is blocked lava.
- **Audio**: a Web Audio graph built after the first user gesture (`app/composables/useWorldSounds.ts`), with distance-gated ambience bands for the river, sea, and landmarks.

## Project structure

```
app/
  components/pixel/PixelWorld.vue   # viewport, movement, collision, the cat's brain
  components/pixel/WorldAudio.vue   # the sound toggle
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
    world-jobs.ts                    # the five-chapter story catalog
    world-pathfinding.ts             # A* for the autopilot walker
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
    pixel-sprite-bank.ts             # the single integration point the renderer reads
test/
  world-map.test.mjs                 # 17 tests over the map contract
  world-interactions.test.mjs        # the interaction registry contract
  world-jobs.test.mjs                # the story catalog contract
```

## Getting started

```bash
pnpm install

# dev server
pnpm dev

# production build + preview
pnpm build
node .output/server/index.mjs

# map, interaction, and story contract suite (30 tests)
pnpm test
```

Open `http://localhost:3000` (dev) or the port Nitro prints (production). The world is fully playable with a keyboard or touch.

## Testing

`pnpm test` runs the map contract suite with `node --test`: dimensions and charset, one connected waterway across lake, river, and sea, exact crossing tiles with walkable banks, all 13 landmarks reachable from spawn, the stone paddock enclosure with the full herd inside, forest density and species balance, zero fences, and object footprint hygiene (nothing sits on water, cliffs, decks, or lanes).
