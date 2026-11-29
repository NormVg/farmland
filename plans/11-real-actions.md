# 11 - Real actions: specific to every element

Owner feedback, binding: the current visible-action layer is one generic
bend pose plus a whole-sprite horizontal wobble, so every interaction reads
as the element jumping. Actions must be specific to the thing being acted
on. High-grade work.

## The rules

1. **A pose bank, not one pose.** The player gains distinct action poses
   per facing direction, keyed by effect kind:
   - reach-out for pet and watch
   - bend-low for harvest, forage, and feed
   - raise-hand for open, knock, and ring
   - pull-back for draw and shake
   - stir-circle for warm
   - stand-neutral for lean, read, and sit
   Six poses per direction (down, up, side) in pixel-sprite-player.ts,
   following the existing pose conventions. Walk frames untouched.
2. **Target reactions are type-aware, never a generic slide.**
   - Trees and bushes shaken: the canopy sways, the trunk stays planted.
     Draw with a small decaying rotation around the sprite's base point,
     about 2 degrees, 600ms; falling leaves or petals ride the same clock.
     The whole-sprite horizontal wobble is retired for these.
   - Potion pots and campfires stirred or warmed: a burst flare at the
     sprite's top, bubbles leaping, no body movement at all.
   - Wells and troughs drawn or splashed: a sparkle arc from the water
     line, a small vertical bob of no more than 1px on the target.
   - Animals petted: a tiny squash-and-recover, vertical only, plus the
     paired hearts; each species may hold its own react delay.
   - Doors and buildings knocked or opened: a 1px nudge inward, once, no
     oscillation.
   - Lanterns lit: the glow frame flips for a beat, no movement.
3. **The player's pose carries the whole story; the target confirms it.**
   Pose first, reaction second, particles third, all inside the existing
   700ms acting window.
4. **Nothing moves collision, footprints, or the autopilot.** Draw-time
   only, exactly like the chicken shuffle before it.

## Ownership and acceptance

Files: app/utils/pixel-sprite-player.ts (the pose bank),
app/utils/world-renderer.ts (pose selection in drawPlayer, the per-type
reaction pass replacing the generic wobble, reaction-aware particles).
Read app/composables/useWorldInteractions.ts for the action payload it
already carries: kind, targetKey, targetType, bornAt, durationMs.

Acceptance: petting a cow, harvesting a sprout, knocking on the haunted
house, shaking a cherry tree, and stirring a potion pot each look
visibly different on screen: different player pose, different target
reaction, different particle behavior. The suite stays green and the
build lands. Verified in a /tmp harness driving all five cases plus a
headless render asserting distinct draw calls per case.
