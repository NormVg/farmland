<script setup lang="ts">
/**
 * The loading card shown while the world prepares: a parchment note on the
 * forest floor, a row of map tiles filling in, and a few lines about what is
 * being made ready. It is honest about progress where it can be: the row
 * creeps forward while the world's code arrives and is set up, and only
 * completes when the first frame of the world is actually on screen.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ ready: boolean }>()

const TILES = 14
const LINES = [
  'Unrolling the map…',
  'Filling the seas…',
  'Waking the village…',
  'Lighting the lanterns…',
  'Finding Willow…'
]

const progress = ref(0.08)
const line = ref(LINES[0]!)
const leaving = ref(false)
let raf = 0
let started = 0

function step(now: number): void {
  if (!started) started = now
  // Creep toward nine tenths while the world is being prepared, never
  // claiming to be done before it is.
  const target = props.ready ? 1 : 0.9 - 0.82 * Math.exp(-(now - started) / 2200)
  progress.value += (target - progress.value) * (props.ready ? 0.35 : 0.08)
  line.value = LINES[Math.min(LINES.length - 1, Math.floor((now - started) / 1400))]!
  if (props.ready && progress.value > 0.995) {
    progress.value = 1
    leaving.value = true
    return
  }
  raf = requestAnimationFrame(step)
}

onMounted(() => { raf = requestAnimationFrame(step) })
onBeforeUnmount(() => cancelAnimationFrame(raf))
watch(() => props.ready, (ready) => {
  if (ready && !raf) raf = requestAnimationFrame(step)
})
</script>

<template>
  <Transition name="pw-boot">
    <div v-if="!leaving" class="pw-boot" role="status" aria-live="polite">
      <div class="pw-boot__card">
        <p class="pw-boot__title">Farmland</p>
        <div class="pw-boot__tiles" aria-hidden="true">
          <i
            v-for="n in TILES"
            :key="n"
            :class="{ on: progress * TILES >= n - 0.5 }"
            :style="{ '--n': n }"
          />
        </div>
        <p class="pw-boot__line">{{ ready ? 'Here we go!' : line }}</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.pw-boot {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  background:
    radial-gradient(120% 90% at 50% 40%, rgba(49, 71, 54, 0.9), transparent 70%),
    var(--pw-forest-900);
}

.pw-boot__card {
  display: grid;
  justify-items: center;
  gap: 0.9rem;
  padding: 1.4rem 1.8rem 1.2rem;
  background: var(--pw-parchment-100);
  color: var(--pw-ink-900);
  border: 2px solid var(--pw-ink-900);
  box-shadow: 0 0 0 3px var(--pw-parchment-300), 0 10px 0 -2px rgba(0, 0, 0, 0.35);
  transform: rotate(-1.2deg);
}

.pw-boot__title {
  margin: 0;
  font-family: var(--pw-font-pixel);
  font-size: clamp(1.6rem, 1.2rem + 2vmin, 2.4rem);
  letter-spacing: 0.04em;
}

.pw-boot__tiles {
  display: flex;
  gap: 3px;
}

.pw-boot__tiles i {
  width: 12px;
  height: 12px;
  background: var(--pw-parchment-300);
  border: 1px solid rgba(44, 36, 22, 0.35);
  transition: background-color 0.25s var(--pw-ease-out), transform 0.25s var(--pw-ease-out);
}

/* Each tile turns into a little patch of the world as it fills. */
.pw-boot__tiles i.on {
  background: var(--pw-sage-500);
  transform: translateY(-1px);
}
.pw-boot__tiles i.on:nth-child(3n) { background: #3f7fae; }
.pw-boot__tiles i.on:nth-child(4n + 1) { background: var(--pw-amber-500); }
.pw-boot__tiles i.on:nth-child(5n) { background: #d9c489; }

.pw-boot__line {
  margin: 0;
  min-height: 1.2em;
  font-family: var(--pw-font-pixel);
  font-size: 0.95rem;
  color: var(--pw-ink-700);
}

.pw-boot-leave-active { transition: opacity 0.45s var(--pw-ease-soft); }
.pw-boot-leave-to { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .pw-boot__tiles i { transition: none; }
  .pw-boot__card { transform: none; }
}
</style>
