<script setup lang="ts">
/**
 * Willow's secret path, as a paper luggage tag tied to the pin you tapped on
 * the world map. It lives inside the map box, so it pans and zooms with the
 * map; `scale` undoes the zoom so the tag stays a readable size.
 *
 * Entrance in parts: the string drops, the tag swings in and settles, the
 * writing appears, and the paw seal lands last.
 */
const props = defineProps<{
  name: string
  /** Why Willow can't lead you yet, or null when she can. */
  block: string | null
  energyCost: number
  moodCost: number
  icon?: string
  /** Map position of the pin, 0..1. */
  u: number
  v: number
  scale: number
}>()
const emit = defineEmits<{ go: [], cancel: [] }>()

/* Hang below the pin unless it's near the bottom; lean inward near the sides. */
const up = computed(() => props.v > 0.62)
const style = computed(() => {
  const eye = props.u < 0.18 ? 14 : props.u > 0.82 ? 86 : 50
  return {
    left: `${props.u * 100}%`,
    top: `${props.v * 100}%`,
    transform: `scale(${props.scale})`,
    '--tag-eye': `${eye}%`
  }
})
</script>

<template>
  <div class="travel-tag" :class="{ 'travel-tag--up': up }" :style="style" role="dialog" :aria-label="`Willow's secret path to ${name}`" @pointerdown.stop @click.stop>
    <span class="travel-tag__string" aria-hidden="true"></span>
    <div class="travel-tag__card">
      <span class="travel-tag__eyelet" aria-hidden="true"></span>
      <button type="button" class="travel-tag__close" aria-label="Not now" @click="emit('cancel')">×</button>
      <div class="travel-tag__head">
        <img v-if="icon" :src="icon" alt="" class="travel-tag__cat" />
        <div>
          <div class="travel-tag__kicker">Willow knows a path to</div>
          <strong class="travel-tag__to">{{ name }}</strong>
        </div>
      </div>
      <p v-if="block" class="travel-tag__note">“Mrrp… not yet.” {{ block }}</p>
      <template v-else>
        <p class="travel-tag__cost">
          <span>−{{ energyCost }} energy</span>
          <span>−{{ moodCost }} Willow's mood</span>
          <span>an hour's walk</span>
        </p>
        <button type="button" class="travel-tag__go" @click="emit('go')">
          Follow Willow
          <span class="travel-tag__seal" aria-hidden="true"><i></i><i></i><i></i><b></b></span>
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.travel-tag {
  position: absolute;
  z-index: 3;
  width: 0;
  height: 0;
  transform-origin: 0 0;
  pointer-events: none;
  cursor: default;
  --tag-drop: 1.6rem;
}

.travel-tag__string {
  position: absolute;
  left: -1px;
  top: 0;
  width: 2px;
  height: var(--tag-drop);
  background: repeating-linear-gradient(180deg, #3a2c1a 0 3px, #f4e2bc 3px 5px);
  transform-origin: 50% 0;
  animation: travel-tag-string 200ms ease-out both;
}

.travel-tag__card {
  position: absolute;
  left: 0;
  top: var(--tag-drop);
  display: grid;
  gap: 0.35rem;
  width: 15rem;
  translate: calc(var(--tag-eye) * -1) 0;
  padding: 1.1rem 0.85rem 0.8rem;
  font-family: var(--pw-font-pixel);
  color: #3a2c1a;
  background:
    radial-gradient(circle at 85% 18%, rgba(201, 144, 94, 0.16), transparent 45%),
    repeating-linear-gradient(0deg, transparent 0 1.1rem, rgba(150, 110, 70, 0.12) 1.1rem calc(1.1rem + 1px)),
    #f9eed6;
  border: 2px solid #3a2c1a;
  border-radius: 10px 10px 4px 4px;
  box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.6), 0 3px 0 #3a2c1a, 0 12px 18px rgba(12, 20, 14, 0.4);
  transform-origin: var(--tag-eye) 0;
  pointer-events: auto;
  animation:
    travel-tag-swing 900ms cubic-bezier(0.3, 1.5, 0.45, 1) 120ms both,
    travel-tag-sway 4s ease-in-out 1.2s infinite;
}

.travel-tag__eyelet {
  position: absolute;
  left: calc(var(--tag-eye) - 0.32rem);
  top: 0.32rem;
  width: 0.64rem;
  height: 0.64rem;
  border-radius: 50%;
  background: #2a2114;
  box-shadow: 0 0 0 2px #c9a24a, 0 0 0 3px #3a2c1a;
}

.travel-tag__close {
  position: absolute;
  right: 0.35rem;
  top: 0.45rem;
  width: 1.6rem;
  height: 1.6rem;
  padding: 0;
  font: inherit;
  font-size: 1.05rem;
  line-height: 1;
  color: #8a5a34;
  background: none;
  border: 0;
  cursor: pointer;
}

.travel-tag__close:hover { color: #3a2c1a; }

.travel-tag__head {
  display: flex;
  gap: 0.55rem;
  align-items: center;
  padding-right: 1.2rem;
  animation: travel-tag-ink 380ms ease-out 420ms both;
}

.travel-tag__cat {
  width: 2.4rem;
  height: 2.4rem;
  flex: none;
  image-rendering: pixelated;
}

.travel-tag__kicker {
  font-size: 0.58rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #8a5a34;
}

.travel-tag__to {
  display: block;
  font-size: 1.12rem;
  line-height: 1.15;
}

.travel-tag__note,
.travel-tag__cost {
  margin: 0;
  font-size: 0.68rem;
  line-height: 1.45;
  animation: travel-tag-ink 380ms ease-out 560ms both;
}

.travel-tag__note { color: #9a3d28; }

.travel-tag__cost {
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 0.6rem;
  color: #6a5434;
}

.travel-tag__cost span::before {
  content: '';
  display: inline-block;
  width: 4px;
  height: 4px;
  margin: 0 0.35rem 0.12rem 0;
  background: #c9905e;
}

.travel-tag__go {
  position: relative;
  justify-self: start;
  margin-top: 0.15rem;
  padding: 0.4rem 2.1rem 0.4rem 0.8rem;
  font: inherit;
  font-size: 0.76rem;
  font-weight: 700;
  color: #3a2c1a;
  background: #f4d98e;
  border: 2px solid #3a2c1a;
  border-radius: 3px;
  box-shadow: 0 2px 0 #3a2c1a;
  cursor: pointer;
  animation: travel-tag-ink 300ms ease-out 680ms both;
}

.travel-tag__go:hover { background: #f8e4aa; }
.travel-tag__go:active { transform: translateY(2px); box-shadow: none; }

/* A red wax paw seal pressed onto the button's end. */
.travel-tag__seal {
  position: absolute;
  right: -0.55rem;
  top: 50%;
  width: 1.7rem;
  height: 1.7rem;
  margin-top: -0.85rem;
  color: #f9d3c4;
  background: #b5402e;
  border-radius: 46% 54% 50% 50%;
  box-shadow: 0 0 0 2px #3a2c1a, inset 0 -2px 0 rgba(0, 0, 0, 0.2);
  animation: travel-tag-seal 360ms cubic-bezier(0.3, 1.7, 0.5, 1) 820ms both;
}

.travel-tag__seal b,
.travel-tag__seal i { position: absolute; background: currentColor; border-radius: 50%; }
.travel-tag__seal b { left: 0.52rem; top: 0.78rem; width: 0.66rem; height: 0.54rem; }
.travel-tag__seal i { width: 0.28rem; height: 0.32rem; }
.travel-tag__seal i:nth-child(1) { left: 0.36rem; top: 0.46rem; }
.travel-tag__seal i:nth-child(2) { left: 0.72rem; top: 0.3rem; }
.travel-tag__seal i:nth-child(3) { left: 1.08rem; top: 0.46rem; }

/* Near the bottom of the map the tag hangs above the pin instead. */
.travel-tag--up .travel-tag__string { top: auto; bottom: 0; transform-origin: 50% 100%; }
.travel-tag--up .travel-tag__card { top: auto; bottom: var(--tag-drop); padding: 0.8rem 0.85rem 1.1rem; transform-origin: var(--tag-eye) 100%; }
.travel-tag--up .travel-tag__eyelet { top: auto; bottom: 0.32rem; }
.travel-tag--up .travel-tag__close { top: 0.25rem; }

@keyframes travel-tag-string { from { transform: scaleY(0); } to { transform: scaleY(1); } }

@keyframes travel-tag-swing {
  0% { opacity: 0; transform: rotate(-16deg) translateY(-6px); }
  35% { opacity: 1; transform: rotate(7deg); }
  65% { transform: rotate(-3deg); }
  100% { transform: rotate(0); }
}

@keyframes travel-tag-sway {
  0%, 100% { transform: rotate(0); }
  50% { transform: rotate(1.2deg); }
}

@keyframes travel-tag-ink { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }

@keyframes travel-tag-seal {
  from { opacity: 0; transform: scale(2) rotate(-40deg); }
  to { opacity: 1; transform: scale(1) rotate(-10deg); }
}

@media (prefers-reduced-motion: reduce) {
  .travel-tag__string, .travel-tag__card, .travel-tag__head, .travel-tag__note,
  .travel-tag__cost, .travel-tag__go, .travel-tag__seal { animation: none; }
}
</style>
