# 03 - Interactions, jobs, and story

## Registry additions (phase 4, registry agent owns them)

Files: app/utils/world-interactions.json and
test/world-interactions.test.mjs. Every new spec maps onto the existing
effect union; no new union members.

| Type | Verb | Effect | Response sketch |
|------|------|--------|-----------------|
| witchHouse | Knock | open | uses the map message |
| witchWell | Peer | drink | the water glows faintly green |
| potionPot | Stir | warm | the pot burps a violet bubble |
| hauntedHouse | Knock | open | something knocks back |
| castle | Explore | open | the old banner still snaps in the wind |
| dragonDen | Peer | watch | warm, and smells of cedar smoke |
| deadTree | Shake | shake | a dry rattle, no leaves left to lose |
| gravestone | Read | read | uses the map message |
| crystalCluster | Watch | watch | inner light answering the sun |
| magicMushroom | Pick | forage | tiny, glowing, and probably fine |
| witch | Wave | watch | she winks and is gone behind a tree |
| dragon | Watch | watch | the wings shade the whole meadow |
| bat | Watch | watch | folding and unfolding, never once bumping |
| crocodile | Watch | watch | keep a respectful distance |
| iceCave | Explore | open | breath fogs inside |
| snowman | Pat | pet | the coal eyes stay serious |
| snowPine | Shake | shake | snow sifts down your collar |
| penguin | Pet | pet | a happy little flapping bow |
| iceShard | Watch | watch | catches the light and holds it |
| volcanoCone | Watch | watch | the crater glows like a hearth |
| fireVent | Warm | warm | a quick crackle of embers |
| obsidian | Lean | lean | black glass, cool on the palm |
| charredTree | Shake | shake | ash drifts off |
| cactus | Touch | forage | ow. just ow. |
| palm | Shake | shake | a coconut thumps the sand |
| tent | Rest | sit | shade, canvas, a nap |
| bones | Read | read | an old explorer left these, grinning |
| scarab | Watch | watch | gold and lapis, going somewhere |
| cherryTree | Shake | shake | petals everywhere |
| teaHouse | Knock | open | the kettle is already on |
| stoneLantern | Light | warm | the wick takes with a soft pop |
| blossomArch | Pass | watch | petals rain as you step through |
| bunny | Pet | pet | ears back, then a hop sideways |
| brokenTemple | Explore | open | mossy steps into the gold dark |
| pillar | Lean | lean | holding up the sky, more or less |
| mossyStatue | Watch | watch | weathered eyes still watching |
| vineArch | Watch | watch | swallows nest in the vines |
| owl | Listen | watch | one long question into the dusk |

Test update: the core type list gains all of the above except none;
every expanded-map object keeps the message-or-response rule; unions
unchanged; pnpm test green.

## Jobs and story (already landed, verified)

Files: app/utils/world-jobs.json, app/utils/world-jobs.ts (untracked
until commit B). Five chapters, 23 jobs, every target resolves to a real
interaction type or landmark, all lines one cozy sentence, pauseMs within
2000 to 4000:

1. Morning Rounds: well, mailbox, store, pond.
2. Farm and Paddock: sprout, chicken, cow, horse, scarecrow, bush.
3. The Old World: highlands, beach, orchard, lookout.
4. The New Frontier: desert, oasis, blossom, ruins.
5. The Magic Day: witchwood, haunted, castle, dragonDen.

After chapter five, chapters loop as endless cozy days. The autopilot
never does anything the interaction layer cannot actually perform, and
targets are validated against the live map, so a missing object simply
skips instead of stalling the story.
