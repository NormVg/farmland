<script setup lang="ts">
import { getAudioContext } from '@thenormvg/web-have-sounds'
import { musicEnabled, setMusicEnabled, setMusicRegion, startMusic, stopMusic } from '~/utils/chiptune'
import { regionAt } from '~/utils/world-atmosphere'
import { worldMap } from '~/utils/world-map'
import worldRegions from '~/utils/world-regions.json'
/**
 * WorldAudio - the app-wide sound layer, mounted once in app.vue.
 *
 * Calling `useWorldSounds()` here is what mounts the layer: on the first
 * user gesture the AudioContext is resumed and the ambient forest bed
 * fades in (never before, and never under prefers-reduced-motion). The
 * world is on by default, so that first gesture wakes it without the
 * player hunting for this key; the shared mute state - persisted across
 * reloads - is restored, and an explicit press always wins.
 *
 * The only thing it renders is a tiny pixel mute key: dark forest plastic
 * with an etched edge, pressed to lantern amber, cut from the same cloth
 * as the D-pad keys. A small lamp on the key is lit amber while the world
 * is speaking and dark while it is muted. It supports `v-model:muted`, so
 * a page can own the toggle instead if it ever wants to.
 */
const props = withDefaults(defineProps<{
  /** When bound, drives the shared mute state; otherwise the toggle owns it. */
  muted?: boolean | undefined
}>(), {
  // Without an explicit default, Vue's boolean casting turns an absent
  // prop into `false`, which would look like a deliberate unmute on mount.
  muted: undefined
})

const emit = defineEmits<{
  'update:muted': [boolean]
}>()

const sounds = useWorldSounds()

/* ---- The music key: the chill chiptune soundtrack, on by default ---- */
const musicOn = ref(true)
onMounted(() => { musicOn.value = musicEnabled() })

function toggleMusic (): void {
  const next = !musicOn.value
  musicOn.value = next
  setMusicEnabled(next)
  if (!next) {
    stopMusic(1)
    return
  }
  // Turning music on also wakes a muted world.
  if (sounds.muted.value) {
    sounds.setMuted(false)
    return
  }
  const ctx = getAudioContext()
  if (ctx) void ctx.resume().then(() => startMusic(ctx))
}

/* ---- The soundtrack follows the land ---- */
// The world already reports where the player walks, lands after a jump, and
// discovers places; each of those tells the music which region it is in.
// The chiptune engine debounces borders and crossfades between moods.
const tile = worldMap.tileSize > 0 ? worldMap.tileSize : 16
function hearRegion (tx: number, ty: number): void {
  setMusicRegion(regionAt(worldRegions.regions, Math.floor(tx), Math.floor(ty))?.id ?? null)
}
function onPlayerMove (event: Event): void {
  const d = (event as CustomEvent<{ x: number; y: number }>).detail
  if (d) hearRegion(d.x / tile, d.y / tile)
}
function onTileEvent (event: Event): void {
  const d = (event as CustomEvent<{ x?: number; y?: number; type?: string }>).detail
  // Landmarks and portal landings report tile coordinates.
  if (d && typeof d.x === 'number' && typeof d.y === 'number' && (d.type === undefined || d.type === 'portalGate')) hearRegion(d.x, d.y)
}
onMounted(() => {
  window.addEventListener('pw:player-move', onPlayerMove)
  window.addEventListener('pw:landmark', onTileEvent)
  window.addEventListener('pw:interact', onTileEvent)
})
onBeforeUnmount(() => {
  window.removeEventListener('pw:player-move', onPlayerMove)
  window.removeEventListener('pw:landmark', onTileEvent)
  window.removeEventListener('pw:interact', onTileEvent)
})

/** Template-friendly view of the shared mute state. */
const isMuted = computed(() => sounds.muted.value)

/** An externally bound muted prop stays authoritative while present. */
watch(() => props.muted, (value) => {
  if (value !== undefined) {
    sounds.setMuted(value)
  }
}, { immediate: true })

/** Report every mute change back out, so v-model:muted stays honest. */
watch(sounds.muted, (value) => {
  emit('update:muted', value)
})
</script>

<template>
  <button
    type="button"
    class="pw-audio"
    :class="isMuted ? 'pw-audio--muted' : 'pw-audio--on'"
    aria-label="Mute forest sounds"
    :aria-pressed="isMuted"
    :title="isMuted ? 'Forest sounds are off. Click to unmute.' : 'Forest sounds are on. Click to mute.'"
    @click="sounds.toggleMuted()"
  >
    <span class="pw-audio__led" aria-hidden="true"></span>
    <svg class="pw-audio__icon" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <!-- the speaker cone, stepped like everything else here -->
      <g fill="currentColor">
        <rect x="1" y="5" width="1" height="2" />
        <rect x="2" y="4" width="1" height="4" />
        <rect x="3" y="3" width="1" height="6" />
        <rect x="4" y="2" width="1" height="8" />
      </g>
      <!-- muted: a small pixel cross where the waves were -->
      <g v-if="isMuted" fill="currentColor">
        <rect x="6" y="4" width="1" height="1" />
        <rect x="7" y="5" width="1" height="1" />
        <rect x="8" y="6" width="1" height="1" />
        <rect x="9" y="7" width="1" height="1" />
        <rect x="9" y="4" width="1" height="1" />
        <rect x="8" y="5" width="1" height="1" />
        <rect x="7" y="6" width="1" height="1" />
        <rect x="6" y="7" width="1" height="1" />
      </g>
      <!-- unmuted: two quiet volume bars -->
      <g v-else fill="currentColor">
        <rect x="6" y="4" width="1" height="4" />
        <rect x="8" y="2" width="1" height="8" />
      </g>
    </svg>
  </button>
  <button
    type="button"
    class="pw-audio pw-audio--music"
    :class="musicOn && !isMuted ? 'pw-audio--on' : 'pw-audio--muted'"
    aria-label="Toggle music"
    :aria-pressed="musicOn"
    :title="musicOn ? 'Music is on. Click to turn it off.' : 'Music is off. Click to play the chill soundtrack.'"
    @click="toggleMusic"
  >
    <span class="pw-audio__led" aria-hidden="true"></span>
    <svg class="pw-audio__icon" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <!-- a pixel eighth-note pair -->
      <g fill="currentColor">
        <rect x="3" y="2" width="7" height="1" />
        <rect x="3" y="3" width="1" height="5" />
        <rect x="9" y="3" width="1" height="5" />
        <rect x="1" y="7" width="3" height="2" />
        <rect x="7" y="7" width="3" height="2" />
      </g>
      <g v-if="!musicOn" fill="currentColor">
        <rect x="1" y="1" width="1" height="1" />
        <rect x="2" y="2" width="1" height="1" />
        <rect x="10" y="10" width="1" height="1" />
        <rect x="11" y="11" width="1" height="1" />
        <rect x="5" y="5" width="2" height="2" />
      </g>
    </svg>
  </button>
</template>

<style scoped>
/* A tiny controller key pinned to the corner opposite the location badge. */
.pw-audio {
  position: fixed;
  right: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem);
  bottom: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem);
  z-index: 40;
  display: grid;
  place-items: center;
  width: 2.35rem;
  height: 2.35rem;
  padding: 0;
  border: 2px solid var(--pw-forest-950);
  border-radius: 0;
  background: var(--pw-forest-800);
  color: var(--pw-cream-100);
  /* the same etched edge as the D-pad keys */
  box-shadow: inset 0 0 0 1px rgba(231, 210, 168, 0.32);
  cursor: pointer;
  transition:
    transform 80ms steps(2, end),
    background-color 140ms linear,
    color 140ms linear;
}

.pw-audio:hover {
  color: var(--pw-amber-300);
  background: var(--pw-forest-700);
}

/* The world is speaking: the key carries a warm lantern glow. */
.pw-audio--on {
  color: var(--pw-amber-300);
  box-shadow:
    inset 0 0 0 1px rgba(231, 210, 168, 0.32),
    0 0 10px rgba(228, 189, 150, 0.2);
}

/* Muted: the key stays legible but settles back into the dark. */
.pw-audio--muted {
  color: var(--pw-cream-100);
  opacity: 0.78;
}

/* The little state lamp: amber while the world speaks, dark when muted. */
.pw-audio__led {
  position: absolute;
  top: 3px;
  right: 3px;
  width: 3px;
  height: 3px;
  background: var(--pw-forest-950);
  box-shadow: inset 0 0 0 1px rgba(231, 210, 168, 0.18);
}

.pw-audio--on .pw-audio__led {
  background: var(--pw-amber-300);
  box-shadow: 0 0 4px rgba(228, 189, 150, 0.85);
}

/* Pressing lights the key like a lantern flipping on. */
.pw-audio:active {
  transform: translateY(2px);
  color: var(--pw-ink-900);
  background: var(--pw-amber-500);
  box-shadow: inset 0 0 0 1px rgba(44, 36, 22, 0.55);
}

.pw-audio:focus-visible {
  outline: 3px solid var(--pw-amber-300);
  outline-offset: 2px;
}

.pw-audio--music {
  right: calc(clamp(0.85rem, 1rem + 1.5vmin, 1.6rem) + 2.85rem);
}

:global(.pw-touch) .pw-audio--music {
  left: calc(clamp(0.85rem, 1rem + 1.5vmin, 1.6rem) + 2.85rem);
  right: auto;
}

.pw-audio__icon {
  width: 1.15rem;
  height: 1.15rem;
}

@media (prefers-reduced-motion: reduce) {
  .pw-audio {
    transition: none;
  }
}
</style>
