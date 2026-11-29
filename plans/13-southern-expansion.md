# 13 - Southern expansion: the strait, the far lands, and the fantasy wave

## Summary

The world grows from **256x200 to 256x300** (76,800 tiles, +50%). The South
Sea rows y192-199 become **a strait crossed by three stone arch bridges**, and
the land below it is authored as a second continent: **six new land regions
and two new water regions**, each a real place with a biome, a focal point, and
landmarks — no filler. On top of the geography comes a **fantasy wave**: seven new creature types, eight new structure types (the
owner's six plus the lighthouse and the bridge troll), and a set of new
materials and props spread across all twenty regions, north and south. Finally, eight new
**gameplay-affecting consequences** in the dragon-throw pattern: a golem
shove, a phoenix scorch, a unicorn bolt, a bridge-troll toll, a sea-serpent
surge, a wisp lure, a griffin gust, and a treant sweep.

**Nothing in the north moves.** All twelve existing regions keep their exact
bounds; no coordinate shifts; the twelve north fragments stay on disk and only
gain additive objects. The one fragment re-authored in place is
`/tmp/frag-sea.json`, which becomes the strait. Eight new fragments are added
below it. The assembler's guarantees — exact tiling, clean footprints, one
connected waterway, every landmark reachable from spawn — are kept and extended
to the new world.

**Bridge law (owner's constraint):** no half-arch tiles anywhere. Every bridge
— the three new strait arches and every existing northern bridge — is drawn by
a new span-composition system as ONE complete span: real abutments anchored on
both banks, a continuous deck, whole arches at any width. The ground data stays
per-tile walkable, so collision, reachability, tests, and the northern
fragments do not change at all; the per-tile half-arch art is retired. The
wreck-islet pier is a plank walk (an allowed crossing type); the Cape Light
needs no crossing at all — it stands on a headland. Ferries stay rejected
for reachability reasons.

## Dimensions and coordinate system

- **256 x 300 tiles**, `tileSize` 32, origin top-left, x east, y south. World
  pixels 8192 x 9600; the 480x300 camera still shows 15 x 9.4 tiles.
- **Spawn stays (144,72)** in the High Vale. `world-regions.json` gets
  `height: 300`; `spawn` unchanged; the twelve existing region entries keep
  their bounds verbatim.
- **New ground characters** (all walkable): `k` crystal flats, `e` enchanted
  moss, `h` ancient stone plain. Everything else is reused: `~` water, `A`
  arch deck, `a` ash, `r` red rock, `s` sand, `X` cliff, `g` gravel.
- **Water law.** Still exactly one connected body: the strait (y192-199),
  the Serpent Deep channel (x244-255, y200-291), the Rim Ocean (y292-299),
  the Windward fjord and cliff streams, the Sunspire river mouth and moonwell,
  the Elderwood blackwater stream, the Golem Wastes giant canal, and the coral
  lagoon all connect into it. Lava (`v`) stays separate and blocked.

## Region map

```
       x=0              x=96       x=176      x=244  x=256
y=200  +----------------+----------+----------+------+
       | WINDWARD       | SUNSPIRE  | EMBER    | SER- |
       | CLIFFS         | REACH     | REACHES  | PENT |
       | (storm coast)  | (wizard/  | (young   | DEEP |
       |                |  crystal) |  volcano)|      |
y=249  +----------------+----------+----------+------+
       | ELDERWOOD      | GOLEM     | CORAL    | (the |
       | (fae forest)   | WASTES    | COAST    | deep)|
       |                | (obelisks)| (lagoon) |      |
y=291  +----------------+----------+----------+------+
       | RIM OCEAN (the endless south swell)          |
y=299  +---------------------------------------------+
  (above y=192: the twelve existing regions, bounds unchanged;
   the old Sea region y192-199 is relabeled The South Strait)
```

| Region | Bounds | Biome | Focal point | New landmarks |
|--------|--------|-------|-------------|---------------|
| Windward Cliffs | x0-95, y200-249 | storm coast, sea stacks, terraced sheep pastures | the lighthouse | lighthouse (37,218), griffinAerie (72,204), seaCaves (16,232) |
| Sunspire Reach | x96-175, y200-249 | crystal hills under a wizard's care | the wizard tower | wizardTower (137,211), crystalSpire (152,232), moonwell (112,214) |
| Ember Reaches | x176-243, y200-249 | young volcanic range, obsidian glass | the phoenix roost | phoenixRoost (206,208), emberShrine (184,226), glassFlats (228,244) |
| Elderwood | x0-95, y250-291 | ancient fae forest, glowing moss | the Heartwood treant | heartwood (49,262), unicornGlade (24,268), wispMire (76,284) |
| Golem Wastes | x96-175, y250-291 | ancient stone plain, obelisk rows, giant ruins | the Great Obelisk | obelisk (122,259), golemCircle (156,274), giantStair (100,286) |
| Coral Coast | x176-243, y250-291 | tropical lagoon coast | the coral lagoon | coralLagoon (204,262), serpentLair (232,268), smugglersCove (184,286) |
| Serpent Deep | x244-255, y200-291 | open channel, sea stacks, serpents | the wreck-bell islet | wreckBell (247,245) |
| Rim Ocean | x0-255, y292-299 | open ocean swell | the endless south | capeLight (5,294) |

Landmark tiles always sit on walkable ground, never under a solid footprint.
Where the landmark names a big structure, it is the structure's door tile and
the focal object stands behind it: lighthouse object (36,212) 3x6 → landmark
(37,218); wizardTower object (136,204) 3x7 → landmark (137,211); phoenix +
nest (204,206) 2x2 → phoenixRoost (206,208); the Heartwood treant (48,258)
3x4 → heartwood (49,262); the Great Obelisk (120,258) 1x3 → obelisk (122,259);
the cape lighthouse (4,292) 3x6 → capeLight (8,294).

The Serpent Deep is a real region, not leftover water: it carries the strait's
traffic of buoys and serpents south, hosts the wreck islet (x246-250, y242-246
— walkable rock and sand) with a `wreckBow` hull at (248,242) and the
`wreckBell` landmark at (247,245), reached by a plank pier (`B` at x244-245,
y244) from the Ember Reaches coast at (243,244). Its floor is drawn with
deep-water shading rather than the inland-pond palette. The Rim Ocean mirrors
the old South Sea: an 8-row open-water band at the world's south edge, with one
landmark — the Cape Light on a rocky headland (x2-9, y292-297) carved into the
ocean band and joined to the Elderwood south coast at y291. The lighthouse
(4,292) 3x6 stands on the headland and the `capeLight` landmark sits at
(8,294); no pier is needed, the cape is walked to along the coast. The wreck
islet's plank pier is the only crossing to a landmark in open water, and it is
a plank walk — an allowed type under the bridge law.

Region count: 12 existing + 8 new = **20 regions**. New region ids:
`windward-cliffs`, `sunspire-reach`, `ember-reaches`, `elderwood`,
`golem-wastes`, `coral-coast`, `serpent-deep`, `rim-ocean` — the assembler
loads `/tmp/frag-<id>.json` for each.

Landmark count: **35 existing + 22 new = 57** (20 southern, plus the two
northern additions in the fantasy wave below). The map and the test suite
carry exactly 35 landmarks today — plans/12's "36" line is stale; 35 is the
truth this plan builds on.

## The strait and its crossings

`frag-sea.json` is re-authored in place. Region `id` stays `sea` (no file
renames, no job/autopilot churn); its label becomes "The South Strait", biome
"open strait crossed by three stone arches", focal "the three arch bridges".
Row y192 stays the sandy north-shore promenade it already is; rows y193-199
are open water with the three crossings, plus buoys, gulls, two sea serpents,
and marker beacons under each arch.

| Crossing | Deck data | Span art | Character |
|----------|-----------|----------|-----------|
| West Arch | `A` at x40-41, y193-199 | granite span, three whole arches | Haunted Deep mangrove coast -> Windward Cliffs fjord mouth; hanging lantern chains |
| Vale Arch | `A` at x128-129, y193-199 | pale carved span, three whole arches, the grandest | Sunken Ruins meadow coast -> Sunspire Reach crystal hills coast; watch-lamp posts at both bridgeheads |
| Ash Arch | `A` at x204-205, y193-199 | blackstone span, three whole arches | Cinder Crown basalt coast -> Ember Reaches obsidian causeway; ember braziers, the bridge troll at (206,201) |

- Each crossing is **two tiles wide and spans the seven water rows as one
  complete arch bridge**: real abutments anchored on both banks, a continuous
  deck from shore to shore, three whole arches under it — never per-tile
  half-arch stamps. The ground data is still a walkable `A` run, so collision,
  the one-waterway check, and spawn-reachability BFS are untouched; the *look*
  comes from the span-composition pass in "The bridge system" below, which
  draws each run as a single composed span. The beach row y192 and each south
  region's north-coast row y200 are already walkable, so the lane is
  continuous from shore to shore. Hard requirement for the southern fragment
  authors: the ground at the three bridge x-pairs must be walkable
  (`s`/`.`/`g`) on the y200 row.
- **Ferries were considered and rejected.** The assembler proves landmark
  reachability with a 4-direction walkable BFS from spawn, so every crossing
  that validates must be ground the player can walk; a teleporting ferry would
  strand all southern landmarks. All three crossings are therefore walkable
  arch decks (`A`), which also keeps the one-waterway check honest (a 2-wide
  deck never partitions the strait).
- The Ash Arch's south abutment hosts the world's first **bridge troll**
  (object `bridgeTroll`, 1x2, solid, at (206,201) beside the lane — never on
  it). His toll consequence is one of the eight new interactions below.

## The bridge system (whole spans, no half-arch stamps)

One system satisfies the owner's law everywhere in the world, north and south:

- **Data stays per-tile, art becomes per-span.** `A` runs remain the walkable
  ground under arch bridges and `B` runs remain plank walks; nothing about
  collision, waterway connectivity, fragments, or the tests changes. The
  renderer gains a span pass that takes over drawing for every contiguous
  `A`/`B` run; the per-tile `A`/`B` bank art is retired, and the ground tile
  pass skips run tiles because the span pass owns them.
- **Span composition.** At construction the renderer scans for maximal
  horizontal and vertical runs of `A` and `B`. Each run draws as one span:
  an abutment block at each end (drawn one tile over the bank so the stone
  visibly anchors on land), abutment-fill tiles absorbing any length
  remainder, and whole segments filling the middle — arch segments for `A`,
  plank segments for `B`. A run of length 1 draws a single slab with stone
  caps. Because remainders go into solid stone, no arch is ever cut in half
  at any span width: the 7-tile strait crossings compose exactly as
  abutment + three 2-tile whole arches + abutment.
- **Palettes.** The three strait spans pick from a small run-anchor table in
  the renderer: granite (West), pale carved stone (Vale), blackstone (Ash).
  Every other run in the world defaults to granite arch / oak plank.
  Bridgehead flavor is additive objects on the bank rows (lamp posts,
  braziers, the toll troll) — never new ground.
- **The current northern bridges are retrofitted for free**: every existing
  small `A`/`B` run (the High Vale pond bridge and stream arches, the
  forest-to-vale stone bridge, the ice meltwater bridge) now renders as a
  whole span with real abutments, with no fragment edit, no map edit, and no
  test change. `D` (dam deck) stays tile-drawn on purpose: an earthen dam
  wall is an embankment, not a span, and the ban was about half-arches;
  extending the pass to dam segments is a one-line change if ever wanted.
- **New sprite module `pixel-sprite-bridges.ts`** (32px native, hard pixels,
  named palettes, per the bank conventions):
  `bridgeArchSegH` / `bridgeArchSegV` 64x64 — one complete arch under a
  2-tile deck with the water shadow baked in; H repeats east-west, V repeats
  north-south; `bridgeArchAbut` 32x96 (1x3, middle row on the run's end tile
  so the block overhangs the bank); `bridgeAbutFill` 32x64;
  `bridgePlankSegH` / `bridgePlankSegV` 64x64; `bridgePlankAbut` 32x64;
  `bridgePlankSlab` 32x64 for length-1 runs; granite / pale / blackstone
  palette variants of the arch pieces. `pixel-sprite-bank.ts` registers every
  key; the span pass consumes them, viewport-culled by span bounds.

## Fantasy content wave

Spread across **all twenty regions** — the owner asked for "more elements of
fantasy everywhere", so the twelve north regions get their share as purely
additive object insertions (no ground changes north of the strait), and the
eight new regions are born fantasy-native. All sprites are 32px-native, hard
pixels, named palettes, frame consistency against frame one, following the
plan-12 conventions.

### New creatures — module `app/utils/pixel-sprite-fantasy.ts` (new file)

| Type | Sprite size | Frames | Homes |
|------|------------|--------|-------|
| griffin | 64x64 (2x2 tiles) | 2 — perch, wings-up | Frozen Crags glacier rim (1); Windward Cliffs sea stacks (3) |
| golem | 64x96 (2x3) | 2 — dormant, lumbering | Castle Hill gatehouse pair (2); Golem Wastes golemCircle (6) |
| phoenix | 64x64 (2x2) | 3 — perch, wings-spread, flare | Ember Reaches roost (1); Cinder Crown crater pair (2) |
| seaSerpent | 128x32 (4x1) | 3 — humps low/mid/high | strait (2), Serpent Deep (3), Sunken Ruins lagoon (1), coral lagoon (1) |
| treant | 96x128 (3x4) | 2 — still, sway | Old Forest highlands (1); Elderwood incl. the Heartwood (3) |
| willOWisp | 16x16 (sub-tile, 1x1 anchor, non-solid) | 4 — flicker | Haunted Deep marsh (5); Elderwood wispMire (6) |
| unicorn | 64x64 (2x2) | 2 — graze, head-high | High Vale meadow (1); Elderwood unicornGlade (2) |

`seaSerpent` joins the assembler's WATER_DWELLERS (footprint on water allowed);
`willOWisp` is non-solid (the player walks through it — that is the danger).

### New structures — module `app/utils/pixel-sprite-south.ts` (new file)

| Type | Sprite size | Solid | Homes |
|------|------------|-------|-------|
| wizardTower | 96x224 (3x7) | yes | Sunspire Reach focal (136,204) |
| crystalSpire | 64x128 (2x4) + 32x64 minor variant | yes | Sunspire field (~8); Old Peaks Delve (2 minor) |
| floatingIsland | 128x96 (4x3) | **no — drawn elevated, walk under it** | Sunspire flats (3) |
| dragonRoost | 128x96 (4x3) | yes | Dragon's Reach crag (8,60), above the den; landmark `dragonRoost` (9,63) |
| faeRing | 96x96 (3x3) | **no — step inside the ring** | Blossom Grove (132,148); Elderwood (2) |
| obelisk | 32x96 (1x3) | yes | Golem Wastes rows (7 runed); half-buried in Golden Dunes (220,148); toppled in Sunken Ruins (104,182) |
| lighthouse | 96x192 (3x6), one sprite for both | yes | Windward Cliffs (36,212); Rim Ocean cape headland (4,292) |
| bridgeTroll | 64x64 (2x2) | yes | Ash Arch abutment (206,201) |

Floating islands sit over walkable crystal flats — never over water or lava
(the assembler's footprint rules) — and the renderer draws their shadow ellipse
on the ground beneath.

### New materials and props (32x32 unless noted; registered alongside the structures)

| Type | Home | Note |
|-------|------|------|
| mythrilVein | Old Peaks Delve | pale blue vein in the rock face |
| spellBook | wizard tower + scattered pedestals | 16x16 on a 32x32 pedestal |
| starShard | crystal spires, floating islands | 32x64 |
| runeStone | Golem Wastes | carved standing stones |
| emberGlass | Ember Reaches glass flats | obsidian glass, glints |
| glowCoral | coral lagoon | WATER_DWELLER |
| moonPetal | Elderwood, Blossom Grove | 16x16 |
| buoy | strait, Serpent Deep | 16x32, bobbing |
| seaStack | Windward Cliffs, Serpent Deep | 32x64 |
| wreckBow | wreck-bell islet | 64x64 broken hull |

Ground tiles for `k`/`e`/`h` and the new particles (feather, spark, splash —
`coin` already exists in the regions module) extend `pixel-sprite-regions.ts`;
the bank registers every new key.

### Northern additive pass (one editor, additive edits only)

| Fragment | Gains (anchors) |
|----------|-----------------|
| frag-old-peaks | crystalSpire minor 1x2 at (176,20) and (178,22); mythrilVein (174,24) |
| frag-frozen-crags | griffin 2x2 at (210,30), on the glacier rim |
| frag-dragons-reach | dragonRoost 4x3 at (8,60) on the west crag; new landmark `dragonRoost` (9,63) |
| frag-old-forest | treant 3x4 at (70,44), north of the highlands landmark (72,48) |
| frag-high-vale | unicorn 2x2 at (122,86), beside the meadow landmark (120,88) |
| frag-castle-hill | golem 2x3 at (218,108) and (232,108), flanking the gatehouse inside the curtain |
| frag-haunted-deep | 5 willOWisp at (20,170), (24,174), (28,168), (32,178), (36,172) |
| frag-blossom-grove | faeRing 3x3 at (132,148), west of the koi pond; new landmark `faeRing` (133,149) inside the ring; moonPetals x4 around it |
| frag-golden-dunes | obelisk 1x3 at (220,148), half-buried |
| frag-sunken-ruins | obelisk 1x3 toppled at (104,182); seaSerpent 4x1 on verified lagoon water near (146,186) |
| frag-cinder-crown | phoenix 2x2 at (214,172) and (217,172), perched on the massif crater rim |

All insertions are additive: no ground row changes, no existing object moved
or removed. The editor verifies each anchor against the real ground before
inserting — the assembler fails loudly on any footprint landing on water,
cliff, lava, a bridge, or a lane — and if a tile is not what this table
assumed, shifts the object within its region and records the final anchor,
never the ground. Two insertions carry new northern landmarks (`dragonRoost`,
`faeRing`); together with the twenty southern ones that is the full 22.

## New interaction consequences

The dragon-throw pattern: the registry spec names the verb, effect,
consequence, and optional knockback; the composable resolves the shove to a
collision-safe landing tile; the renderer switches on the consequence before
per-type reactions and plays a visible sketch. Eight new gameplay-affecting
consequences:

| Target type | Verb / label / effect | Consequence | Knockback | Cooldown | Response | Renderer sketch |
|-------------|------------------------|-------------|-----------|----------|----------|-----------------|
| golem | Wake / "Wake the golem" / watch | `golem-shove` | 4 tiles, awayFrom target | 1600 | "Basalt joints grind. An eye kindles. A fist like a barrel sends you rolling." | Eyes glow amber, one lumbering step, arm sweep; dust plume traces the shove path; screen shake 2 frames; player `thrown` pose |
| phoenix | Approach / "Approach the phoenix" / watch | `phoenix-scorch` | 3 tiles, awayFrom target | 1600 | "Wings of fire open wide. The ground where you stood is charred black." | Flare frame; radial ember ring scorches outward; charred decal fades over ~2s; heat shimmer above the tiles |
| unicorn | Touch / "Touch the unicorn" / pet | `unicorn-bolt` | 2 tiles, awayFrom target | 2000 | "It will not be touched. One white blur, and the glade is empty." | Head-high frame, then a white blur dashes 6 tiles along its facing; sparkle trail; gone, back at graze after cooldown |
| bridgeTroll | Pay / "Pay the toll" / open | `troll-toll` | none | 2400 | "Three coppers. The troll bites one, bows, and heaves itself off the lane." | Coin arcs from player to open palm; troll catches, bows, lumbers one tile aside for ~8s; the arch lantern lights |
| seaSerpent | Taunt / "Taunt the serpent" / watch | `serpent-surge` | 3 tiles, awayFrom target | 1800 | "The water swells. Best not to taunt what owns the strait." | Three humps rise in sequence; splash wall leans at the player; spray particles; small screen shake |
| willOWisp | Follow / "Follow the wisp" / watch | `wisp-lure` | 3 tiles, **toward** target | 1400 | "You drift a few steps you do not remember choosing." | Wisp brightens and pulls; marsh mist swirls; the player sways step by step toward it; light dims when it stops |
| griffin | Startle / "Startle the griffin" / watch | `griffin-gust` | 2 tiles, awayFrom target | 1500 | "Downbeat! A gust like a slammed door, and the ledge is bare." | Wings-up frame, launch leap; downward gust lines; loose feathers fall; dust off the stack |
| treant | Knock / "Knock on the bark" / shake | `treant-sweep` | 3 tiles, awayFrom target | 1800 | "The bark ripples like muscle. A branch the size of a rowboat sweeps you off the moss." | Sway frame deepens; one slow branch sweep arc; leaf rain; deep creak shake; `thrown` pose |

**Knockback extension.** `InteractionKnockback` becomes
`{ tiles: number; awayFrom?: 'target'; toward?: 'target' }` — exactly one of
the two direction fields required (the wisp pulls). The resolver in
`useWorldInteractions` keeps its collision-safe clamping and only flips the
direction sign; everything downstream (`PixelWorld.vue` applying
`onKnockback`, the `thrown` pose, cooldown keys) is unchanged.

**Lighter consequences for the new structures** (visible, not displacing):
`tower-spark` (wizardTower — spiral sparks off the spire), `isle-drift`
(floatingIsland — slow bob, waterfall flicker), `rune-flare` (obelisk — runes
light bottom-to-top), `pixie-swirl` (faeRing — motes orbit the ring),
`beam-sweep` (lighthouse — beam sweeps once, gulls scatter). The remaining new
types reuse existing consequences: crystalSpire/minor spire → `crystal-glow`,
starShard/mythrilVein → `gem-glint`, spellBook → `read`, moonPetal →
`petal-fall`, emberGlass → `ash-drift`, glowCoral → `water-ripple`, buoy →
`water-ripple`, wreckBow → `ghost-explorer`, dragonRoost → `den-smoke`,
seaStack/runeStone/giantStair props → `stone-dust`.

## Engine wiring (main thread)

**Assembler** — `scripts/assemble-world.mjs`: `WALKABLE` += `k e h` (:27);
`WATER_DWELLERS` += `seaSerpent glowCoral buoy` (:31); `SOLID_TYPES`
(:35-51) += griffin, golem, phoenix, seaSerpent, treant, unicorn,
wizardTower, crystalSpire, dragonRoost, obelisk, lighthouse, bridgeTroll,
runeStone, seaStack, wreckBow, mythrilVein, starShard, emberGlass, spellBook.
Deliberately never added to SOLID_TYPES: willOWisp, faeRing, floatingIsland,
moonPetal, glowCoral, buoy — the wisp is walked through on purpose, the ring
is stepped into, the island is walked under, small flora stays
footpath-free. Nothing else in the assembler changes: its tiling, footprint,
one-waterway, and reachability checks extend to the 300-row world and the new
fragments automatically.

**Renderer** — `app/utils/world-renderer.ts`:

- Consequence switch (:4100-4488): thirteen new cases in the established
  `punch`-keyed ring/speck dialect of `throw-player` (:4145-4157) and
  `cannon-fire` (:4158-4174) — the eight gameplay consequences plus the five
  light ones.
- **Bridge span pass** (the owner's law): scan maximal horizontal and
  vertical `A`/`B` runs at construction; draw each run as one composed span
  after the ground pass and before objects, viewport-culled by span bounds;
  the ground tile pass skips run tiles; the three strait spans pick palettes
  from a small run-anchor table (granite / pale / blackstone), everything
  else defaults to granite arch and oak plank.
- `CHAR_KINDS` (:339-346): `k → 'crystal'`, `e → 'fae'`, `h → 'moor'`;
  `KIND_BANK_KEYS` (:355-369): the three kinds → `crystalA/B`, `faeA/B`,
  `moorA/B` — 16x16 native pairs in `pixel-sprite-regions.ts`, same
  convention as `ashA/B`.
- `PROP_SCHEDULES` (:373-405): `willOWisp` + `moonwell` → `lampGlow`;
  `phoenix`, `emberGlass`, `faeRing` → `campfire`; new `bob` schedule
  (1200ms) for `buoy` + `seaSerpent`; new `isle-drift` schedule (4200ms) for
  `floatingIsland`; new `beam-sweep` schedule (6000ms) for `lighthouse`.
- **Row-bucket scene index**: `drawShadows` (:3464) and `drawScene` (:3507)
  still iterate every `staticScene` entry each frame — the row-bucket plan 12
  promised is not in the tree. With the south the scene passes ~4,500+
  entries, so the wiring adds it now: bucket entries by tile row once in the
  constructor; both passes gather only the camera's row span plus the
  existing cull margin.

**Interactions** — `world-interactions.ts`, `useWorldInteractions.ts`,
`PixelWorld.vue`:

- `InteractionConsequence` (:31-93) gains the thirteen names.
- `InteractionKnockback` (:95-101) becomes a two-arm union:
  `{ tiles: number } & ({ awayFrom: 'target' } | { toward: 'target' })` —
  exactly one direction, enforced by the type.
- The composable's knockback call (:251-252) passes a fifth argument
  `spec.knockback.toward === 'target' ? 'toward' : 'away'`; the
  `onKnockback` contract (:72-74) gains the optional mode defaulting to
  `'away'`, so no other caller changes.
- `PixelWorld.vue`'s `onKnockback` (:637-660) negates `stepX/stepY` for
  `'toward'`; the pixel-step obstacle walk (:714-720) and the eased shove
  (:834-853) are untouched.
- `world-interactions.json`: ~25 new specs — the eight gameplay rows above
  plus one per new interactable structure and prop, each with verb, label,
  effect, consequence, cooldownMs, sound, particle, response.

**Sprites** — `pixel-sprite-bank.ts` registers every new key from
`pixel-sprite-fantasy.ts`, `pixel-sprite-south.ts`,
`pixel-sprite-bridges.ts`, and the `pixel-sprite-regions.ts` additions,
appended at the end of `propSprites` so the bank's later-key-wins override
ordering is never disturbed.

## Map surgery and migration

1. `world-regions.json` (main thread): `height: 300`; the `sea` entry
   relabeled in place; eight new region rows appended with the ids, bounds,
   biomes, focals, and landmark lists above.
2. `frag-sea.json` re-authored (main thread): row y192 beach kept (the river
   mouths at x80 and x144 stay water); y193-199 open water; the three 2-wide
   `A` runs at x40-41, x128-129, x204-205; buoys, marker beacons at each
   bridgehead, gulls, two sea serpents.
3. Eight new fragments authored to these briefs:

| Fragment | Must contain |
|----------|--------------|
| frag-windward-cliffs | lighthouse (36,212) with keeper storey; 3 griffins on seaStacks; the fjord (water x52-64, y200-212) opening to the strait; seaCaves (16,232); terraced stoneWall and goat flocks; rowboats; walkable y200 at x40-41 |
| frag-sunspire-reach | wizardTower (136,204); ~8 crystalSpire with starShards; 3 floatingIsland over `k` flats; moonwell (112,214) feeding a river mouth to the strait at x168; spellBook pedestals; walkable y200 at x128-129 |
| frag-ember-reaches | a reused `volcanoCone` crater with the phoenix nest and phoenixRoost (206,208); `v` lava veins and lavaPool objects; emberGlass across glassFlats (228,244); emberShrine (184,226); burnt trees and obsidian; walkable y200 at x204-205 and a walkable coast tile at (243,244) for the wreck pier |
| frag-elderwood | the heartwood treant (48,258) plus 2 more treants; unicornGlade (24,268) with 2 unicorns; wispMire (76,284) with 6 willOWisp; `e` moss floor; 2 faeRing; moonPetals; a blackwater stream flowing south into the rim ocean; walkable south coast at x2-9, y291 for the cape headland |
| frag-golem-wastes | the Great Obelisk (120,258) plus 6 more in rows; golemCircle (156,274) of 6 golems; giantStair (100,286); runeStones and toppled mossyStatue giants; `h` plain; a giant canal from the rim ocean at x130, y291 north to a reservoir |
| frag-coral-coast | coralLagoon (204,262) opening south to the rim ocean at x200-215, with glowCoral and its resident serpent; serpentLair (232,268) sea cave; smugglersCove (184,286) with crates, a rowboat, a campfire; palms and buoys |
| frag-serpent-deep | 3 seaSerpent; buoys and seaStacks; the wreck islet (x246-250, y242-246) with wreckBow (248,242) and landmark wreckBell (247,245); plank pier `B` at (244-245,244) meeting the Ember coast |
| frag-rim-ocean | the cape headland (x2-9, y292-297) with the lighthouse (4,292) and landmark capeLight (8,294); open swell and gulls everywhere else |

4. Northern additive pass (one DeepSeek editor): the anchor table in the
   fantasy wave — additive only, no ground row touched.
5. `scripts/render-map-preview.mjs`: `k`/`e`/`h` colors join the ground table
   (:14-35); every other value derives from the map, so the PNG becomes
   2048x2400 automatically.

## Jobs: a sixth chapter

Decision (mine, flagged in Assumptions): the story grows a sixth chapter,
"Beyond the Strait", so the twenty new landmarks are story-reachable instead
of dead geography. Four jobs, each non-repeatable, pauseMs 3000:

| id | title | start line | done line | target |
|----|-------|-----------|-----------|--------|
| light-the-strait | The Lamp on the Cape | "The vale lantern-keeper asks about the great southern lamp." | "The lighthouse turns its beam over the strait." | landmark `lighthouse` |
| call-on-the-wizard | The Spire's Master | "A tower rises south of the water, and someone lives there." | "The wizard acknowledges you with the smallest nod." | landmark `wizardTower` |
| pay-the-toll | Three Coppers | "A troll guards the blackstone arch. It wants its toll." | "The troll pockets the coin and lumbers off the lane." | type `bridgeTroll` |
| find-the-heartwood | The Eldest Tree | "South of the strait the forest is older than the map." | "The Heartwood's slow creak is the nearest thing to hello." | landmark `heartwood` |

If the owner prefers the story untouched, drop this section and its two test
edits; nothing else in the plan depends on it.

## Test updates

`test/world-map.test.mjs`:

- Dimensions: height 300 (:70-71); width stays 256.
- Regions: twelve → twenty (:86); the tiling loop then covers 76,800 tiles.
- Strait: the open-water assert (:139-142) becomes "rows 193-199 are `~`
  except the three `A` runs"; add a land assert for the south (row y250 is
  not all-water); keep the y192 mouth asserts at x80/x144 (:144-145).
- Crossing roster (new): three `A` runs, each 2 wide x 7 tall, at
  (x40-41, y193-199), (x128-129, y193-199), (x204-205, y193-199); one `B`
  pier at (244-245,244); every northern `A`/`B` run unchanged.
- Fluid: the exact count (:120) is re-pinned to the assembler's reported
  total; the one-body BFS (:122-135) covers the extended waterway.
- Landmarks: the required-id list and exact counts (:191-208) become the 57
  ids — the 35 existing verbatim plus the 22 new.
- Ground roster: `allowedGround` (:11-17) and the presence check (:103-110)
  gain `k`, `e`, `h`; `d`/`c`/`w` stay zero.
- Object floors (new): golem >= 8, phoenix >= 3, unicorn >= 3, treant >= 4,
  willOWisp >= 11, griffin >= 4, seaSerpent >= 7, wizardTower === 1,
  lighthouse === 2, bridgeTroll === 1, obelisk >= 9, crystalSpire >= 10,
  faeRing >= 3, dragonRoost === 1. The southern fragments never use
  `beetle` and nothing adds castle towers, so `beetle === 0` (:300) and
  `tower === 8` (:247) keep passing.
- Unchanged and still passing: spawn (:80-81), the 20-entry footprint table
  (:212-233), the distance constraints (:275-284), and the Cinder Crown box
  scan (:288-296) — all pinned to northern coordinates that do not move.

`test/world-interactions.test.mjs`:

- The core type list (:32-128) gains the new interactable types: golem,
  phoenix, seaSerpent, treant, willOWisp, unicorn, griffin, bridgeTroll,
  wizardTower, crystalSpire, floatingIsland, obelisk, faeRing, lighthouse,
  dragonRoost, mythrilVein, spellBook, starShard, runeStone, emberGlass,
  moonPetal, glowCoral, buoy, wreckBow.
- `validConsequences` (:155-166) gains the thirteen names; the registry
  floor (:173-175) rises from 40 to 100.
- Headline pins (:240-248): the existing five stay, and add golem →
  `golem-shove` with knockback tiles >= 4, willOWisp → `wisp-lure` with
  knockback toward, bridgeTroll → `troll-toll`.

`test/world-jobs.test.mjs` (only if chapter six stays): chapters 5 → 6
(:37); the deepEqual title list (:28-34, :95-100) gains "Beyond the Strait";
the job range (:38-39) becomes 24-28.

`scripts/render-map-preview.mjs`: `k`/`e`/`h` colors (:14-35). `README.md`:
world facts become 256x300, 20 regions, 57 landmarks, and the final object
count from assembly.

## Implementation phases with owners

Model policy per the brief: DeepSeek editors author fragments and sprites;
the main thread owns the manifest, assembler, strait, wiring, assembly, and
verification.

| Phase | Work | Owner | Acceptance |
|-------|------|-------|------------|
| 0 | Design lock: this document, committed as plans/13-southern-expansion.md | planner | Accepted |
| 1 | Manifest + strait + skeleton: height 300, relabel, 8 new region rows, re-authored frag-sea.json with the three `A` runs, stub fragments with walkable draft rows at the approaches and islet, assembler constants | main thread | `node scripts/assemble-world.mjs --check` green on the skeleton |
| 2 | Southern fragments: six land fragments (one editor each), then serpent-deep + rim-ocean (one editor) | 7 DeepSeek editors, disjoint /tmp fragments | each slice passes `--check`; the briefs met; every landmark on walkable ground |
| 3 | Northern additive pass: ~20 fantasy objects and 2 new landmarks across 11 existing fragments | 1 DeepSeek editor, additive only | `--check` green; no northern ground row touched |
| 4 | Sprites: pixel-sprite-fantasy.ts (creatures), pixel-sprite-south.ts (structures/props), pixel-sprite-bridges.ts (span pieces), pixel-sprite-regions.ts additions (`k`/`e`/`h` pairs + feather/spark/splash) | 4 DeepSeek editors, disjoint modules | each module typechecks; keys render in the preview |
| 5 | Wiring: bank keys, span pass + palette table + tile-pass skip, CHAR_KINDS / KIND_BANK_KEYS / PROP_SCHEDULES, 13 consequence cases, knockback `toward`, ~25 interaction specs, jobs chapter six, row-bucket scene index | main thread | `pnpm build` green; the /tmp consequence harness plays every new consequence; every bridge renders as one whole span |
| 6 | Full assembly, seam fixes, preview critique | main thread | 2048x2400 PNG clean over all 20 regions |
| 7 | Tests, build, headed screen pass, autopilot chapter six, frame-time check | main thread + verifier | all acceptance commands green |
| 8 | Commit and push | main thread | report says committed and pushed |

## Acceptance

- `node scripts/assemble-world.mjs --check` green at every phase gate.
- `pnpm test` green; `pnpm build` green.
- Preview PNG 2048x2400 clean over all twenty regions.
- Headed screen pass: cross all three arches — each reads as one complete
  span with anchored abutments, and the retrofitted northern bridges do too —
  then wake a golem, approach the phoenix, touch the unicorn, taunt the
  serpent, follow a wisp, pay the toll, knock the treant; frame time
  re-measured with the row-bucket index in place.
- Autopilot runs "Beyond the Strait" end to end.
- Commit and push (standing rule: done means committed and pushed).

## Assumptions

- 256x300 settles the owner's "roughly 300"; tileSize, origin, and spawn
  unchanged.
- No existing region shifts; the 35 existing landmark ids and coordinates are
  immutable; plans/12's "36 landmarks" line was stale and 35 is the truth.
- The `sea` region keeps its id (label, biome, focal change only) so no
  fragment, test, or job reference churns.
- All three strait crossings are walkable `A` runs rendered as whole spans;
  ferries stay rejected because reachability validation is a walkable BFS;
  the wreck islet's pier is a plank walk and the Cape Light stands on a
  headland, so no crossing is needed there at all.
- The bridge law is honored by a renderer span pass, not by new ground or
  object schemas: data per-tile, art per-span; `D` dams stay tile-drawn on
  purpose.
- Three new ground chars `k`/`e`/`h`; `d`/`c`/`w` stay retired.
- Solidity: creatures solid (cow/horse precedent); willOWisp, faeRing,
  floatingIsland, moonPetal, glowCoral, buoy deliberately non-solid.
- The exact fluid-tile count and object totals are pinned from the
  assembler's CHECK output during wiring, then written into the tests.
- Jobs chapter six is my call, not the owner's ask — the one section to drop
  if the story should stay untouched.
- The row-bucket scene index (promised by plan 12, absent in the tree —
  `drawShadows`/`drawScene` iterate all of `staticScene` today) lands in the
  wiring phase because the scene passes ~4,500+ entries with the south.
