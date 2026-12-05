<script setup lang="ts">
/**
 * A scrap of paper floating above Willow's head with something she wants you
 * to know. The parent positions the root element every frame (left/top in %
 * of the view), so it rides along with her without going through Vue.
 *
 * The entrance is split into small parts that finish at different times:
 * the paper unfolds, the words settle, then her paw stamp lands.
 */
import type { NoteSegment } from '~/utils/willow-notes'

defineProps<{ segments: NoteSegment[] }>()
const emit = defineEmits<{ dismiss: [] }>()
</script>

<template>
  <div class="willow-note" data-no-stick>
    <button type="button" class="willow-note__paper" aria-label="Willow's note. Tap to dismiss" @pointerdown.stop @click.stop="emit('dismiss')">
      <span class="willow-note__text" role="status">
        <template v-for="(part, i) in segments" :key="i">
          <kbd v-if="'key' in part">{{ part.key }}</kbd>
          <template v-else>{{ part.text }}</template>
        </template>
      </span>
      <span class="willow-note__paw" aria-hidden="true">
        <i></i><i></i><i></i><b></b>
      </span>
    </button>
  </div>
</template>

<style scoped>
.willow-note {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 4;
  width: 0;
  height: 0;
  pointer-events: none;
}

.willow-note__paper {
  position: absolute;
  left: 0;
  bottom: 3.6rem;
  width: max-content;
  max-width: min(15rem, 70vw);
  padding: 0.55rem 0.75rem 0.6rem 0.7rem;
  font-family: var(--pw-font-pixel);
  font-size: 0.74rem;
  line-height: 1.4;
  text-align: left;
  color: #3a2c1a;
  background:
    repeating-linear-gradient(0deg, transparent 0 1.03rem, rgba(150, 110, 70, 0.14) 1.03rem calc(1.03rem + 1px)),
    #fbf1da;
  border: 2px solid #3a2c1a;
  border-radius: 2px 6px 3px 7px;
  box-shadow: 0 3px 0 #3a2c1a, 0 10px 18px rgba(12, 20, 14, 0.35);
  transform: translateX(-50%) rotate(-1.5deg);
  transform-origin: 50% 100%;
  cursor: pointer;
  pointer-events: auto;
  animation:
    willow-note-unfold 260ms cubic-bezier(0.2, 1.4, 0.4, 1) both,
    willow-note-float 3.2s ease-in-out 600ms infinite;
}

/* The little tail pointing down at her. */
.willow-note__paper::after {
  content: '';
  position: absolute;
  left: calc(50% - 6px);
  bottom: -9px;
  width: 10px;
  height: 10px;
  background: #fbf1da;
  border-right: 2px solid #3a2c1a;
  border-bottom: 2px solid #3a2c1a;
  transform: rotate(45deg) skew(8deg, 8deg);
}

.willow-note__text {
  display: block;
  animation: willow-note-ink 420ms ease-out 140ms both;
}

.willow-note__text kbd {
  display: inline-block;
  min-width: 1.3em;
  margin: 0 0.1em;
  padding: 0 0.3em;
  font: inherit;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  color: #fbf1da;
  background: #3a2c1a;
  border-radius: 3px;
  box-shadow: 0 2px 0 #8a5a34;
}

/* Her paw print, stamped in the corner. */
.willow-note__paw {
  position: absolute;
  right: -0.7rem;
  top: -0.75rem;
  width: 1.5rem;
  height: 1.5rem;
  color: #d9776a;
  animation: willow-note-stamp 340ms cubic-bezier(0.3, 1.6, 0.5, 1) 380ms both;
}

.willow-note__paw b,
.willow-note__paw i {
  position: absolute;
  background: currentColor;
  border-radius: 50%;
}

.willow-note__paw b { left: 0.38rem; top: 0.62rem; width: 0.74rem; height: 0.62rem; }
.willow-note__paw i { width: 0.34rem; height: 0.38rem; }
.willow-note__paw i:nth-child(1) { left: 0.18rem; top: 0.3rem; }
.willow-note__paw i:nth-child(2) { left: 0.58rem; top: 0.1rem; }
.willow-note__paw i:nth-child(3) { left: 0.98rem; top: 0.3rem; }

@keyframes willow-note-unfold {
  from { opacity: 0; transform: translateX(-50%) rotate(4deg) scale(0.4, 0.1); }
  to { opacity: 1; transform: translateX(-50%) rotate(-1.5deg) scale(1); }
}

@keyframes willow-note-float {
  0%, 100% { transform: translateX(-50%) rotate(-1.5deg) translateY(0); }
  50% { transform: translateX(-50%) rotate(-0.5deg) translateY(-3px); }
}

@keyframes willow-note-ink {
  from { opacity: 0; filter: blur(1.5px); }
  to { opacity: 1; filter: none; }
}

@keyframes willow-note-stamp {
  from { opacity: 0; transform: scale(2.2) rotate(-30deg); }
  to { opacity: 0.9; transform: scale(1) rotate(-12deg); }
}

@media (prefers-reduced-motion: reduce) {
  .willow-note__paper, .willow-note__text, .willow-note__paw { animation: none; }
  .willow-note__paw { opacity: 0.9; transform: rotate(-12deg); }
}
</style>
