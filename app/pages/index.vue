<script setup lang="ts">
import { isTouchDevice } from '~/utils/touch-device'
import type { AutopilotStatus } from '~/composables/useAutopilot'
import { loadJournal } from '~/utils/world-save'
import type { TouchStick } from '~/composables/usePlayerControls'

/**
 * The game shell: the world, edge to edge.
 *
 * The canvas covers the whole viewport - no letterbox, no bars;
 * nothing but the world and a small status card. Movement is the
 * world's own: WASD and arrow keys on keyboard, a touch drag anywhere
 * on the scene as a floating joystick. This page holds no world state
 * of its own. The PixelWorld component owns movement and interactions,
 * and reports back through events: `message-change` for the invisible
 * live region, `interaction-prompt` / `interaction-toast` for the small
 * parchment prompt at the bottom of the screen, and `autopilot-status`
 * for the bottom-left chip that hands the controls back and forth.
 */

const message = ref('Take your first step, and the forest will start talking to you.')

/** Calm text for the moments between messages. */
const IDLE_MESSAGE = 'The forest hums softly around you.'

/** Coerce an unknown event payload into display text. */
function asText (value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim() !== '') {
    return value
  }

  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const key of ['label', 'text', 'message', 'name', 'title', 'description', 'location']) {
      const candidate = record[key]
      if (typeof candidate === 'string' && candidate.trim() !== '') {
        return candidate
      }
    }
  }

  return fallback
}

function onMessageChange (value?: unknown) {
  const empty = value === null || value === undefined || value === ''
  message.value = empty ? IDLE_MESSAGE : asText(value, message.value)
}

/* ---------- Interaction HUD ----------
   The world reports what is within reach and what just happened.
   The shell only mirrors it: a key-cap prompt the player can press,
   and a short toast above it. Both clear when the world says null. */

type InteractionPrompt = {
  label: string
  verb: string
  type: string
}

const interactionPrompt = ref<InteractionPrompt | null>(null)
const interactionToast = ref<string | null>(null)

function onInteractionPrompt (value: InteractionPrompt | null | undefined): void {
  interactionPrompt.value = value && value.label.trim() !== '' ? value : null
}

function onInteractionToast (value: string | null | undefined): void {
  interactionToast.value = typeof value === 'string' && value.trim() !== '' ? value : null
}

/* ---------- The world, fitted to the viewport ----------
   The renderer is rebuilt by a parallel hand, so the shell never
   assumes a canvas size: it reads the live canvas aspect ratio
   and covers the viewport honestly with whatever the renderer
   draws - filling 100vw x 100dvh and cropping, never letterboxing. */

const worldWrap = ref<HTMLElement | null>(null)

/** Aspect ratio of the rendered world; null until the canvas is read. */
const worldRatio = ref<number | null>(null)

/** Inline custom property carrying the measured ratio into the CSS. */
const worldStyle = computed<Record<string, string> | undefined>(() => (
  worldRatio.value === null
    ? undefined
    : { '--pw-world-ratio': String(worldRatio.value) }
))

function readWorldRatio (): void {
  const canvas = worldWrap.value?.querySelector('canvas')
  if (canvas instanceof HTMLCanvasElement && canvas.width > 0 && canvas.height > 0) {
    worldRatio.value = canvas.width / canvas.height
  }
}

/** If the renderer swaps or resizes its canvas, refit the cover. */
let canvasObserver: MutationObserver | null = null

/* ---------- Keyboard focus ----------
    The world reads held keys from the window itself, so movement
    works as soon as the page loads. The shell still focuses the
    canvas when it can - on mount and on any press over the scene -
    so key presses land on the game surface first and the focus
    ring stays honest for keyboard players. */

type PixelWorldHandle = {
  focus?: () => void
  interact?: () => void
  setAutopilot?: (enabled: boolean) => void
  toggleMinimap?: () => void
  toggleMap?: (open?: boolean) => void
  markStarted?: () => void
  stick?: TouchStick | null
  setStickAnchor?: (anchor: { x: number; y: number; r: number } | null) => void
}

const world = ref<PixelWorldHandle | null>(null)

/** True once the world has drawn its first frame; the loading card waits for it. */
const worldReady = ref(false)
function onWorldReady (): void {
  worldReady.value = true
  readWorldRatio()
  focusWorld()
}

function focusWorld (): void {
  const handle = world.value
  if (handle && typeof handle.focus === 'function') {
    handle.focus()
  }
}

/** Ask the world to run whatever action is currently in reach. */
function triggerInteract (): void {
  world.value?.interact?.()
}

/* ---------- Autopilot HUD ----------
   When the player rests, the world takes over. The shell keeps only
   a small corner chip that hands the controls back and forth; the
   chapter, the job, and the keeper's line stay off the screen. */

const autopilotStatus = ref<AutopilotStatus | null>(null)

const autopilotChipLabel = computed<string>(() => {
  const status = autopilotStatus.value
  if (status?.active === true) return 'Take the controls back and turn the autopilot off'
  if (status?.enabled === false) return 'Turn the autopilot on and let it take the controls'
  return 'Let the autopilot take the controls now'
})

const autopilotChipText = computed<string>(() => {
  const status = autopilotStatus.value
  if (status?.active === true) return 'autopilot: driving'
  if (status?.enabled === false) return 'autopilot: off'
  return 'autopilot: on rest'
})

/** The keeper's current job, shown as a quiet subtitle while he drives. */
const autopilotSubtitle = computed<string | null>(() => {
  const status = autopilotStatus.value
  if (!status?.active) return null
  return status.line ?? (status.jobTitle || null)
})

function onAutopilotStatus (value: AutopilotStatus | null | undefined): void {
  if (!value) {
    autopilotStatus.value = null
    return
  }

  const mode: AutopilotStatus['mode'] = value.mode === 'traveling' || value.mode === 'acting'
    ? value.mode
    : 'idle'

  autopilotStatus.value = {
    active: value.active === true,
    enabled: value.enabled !== false,
    mode,
    chapterTitle: typeof value.chapterTitle === 'string' ? value.chapterTitle : '',
    jobTitle: typeof value.jobTitle === 'string' ? value.jobTitle : '',
    line: typeof value.line === 'string' && value.line.trim() !== '' ? value.line : null
  }
}

/**
 * One chip, three states: driving -> off (you keep the controls for good);
 * off or waiting -> drive now.
 */
function toggleAutopilot (): void {
  const current = autopilotStatus.value
  if (!current) {
    return
  }

  world.value?.setAutopilot?.(!current.active)
}

/* ---------- Minimap HUD ----------
    The world owns the map canvas; the shell offers the same fold-away
    as the M key, and mirrors the current state for the pressed look. */

const minimapOn = ref(true)

function onMinimapVisibility (visible: boolean | undefined): void {
  minimapOn.value = visible !== false
}

function toggleMinimapMap (): void {
  world.value?.toggleMinimap?.()
}

/* ---------- World HUD: clock, region banner, discoveries, title ---------- */

const clockLabel = ref('')
const isNight = ref(false)

function onClockChange (value: { label: string; night: boolean } | undefined): void {
  if (!value) return
  clockLabel.value = value.label
  isNight.value = value.night
}

type Banner = { key: number; title: string; subtitle: string }
const regionBanner = ref<Banner | null>(null)
let bannerTimer: ReturnType<typeof setTimeout> | null = null
let bannerKey = 0
let firstRegion = true

function onRegionChange (value: { label: string; biome: string } | null | undefined): void {
  if (!value) return
  // The region you wake up in is announced by the title card, not a banner.
  if (firstRegion && titleOpen.value) {
    firstRegion = false
    return
  }
  firstRegion = false
  regionBanner.value = { key: ++bannerKey, title: value.label, subtitle: value.biome }
  if (bannerTimer) clearTimeout(bannerTimer)
  bannerTimer = setTimeout(() => { regionBanner.value = null }, 3600)
}

const placesFound = ref(0)
const placesTotal = ref(0)
const discoveryToast = ref<Banner | null>(null)
let discoveryTimer: ReturnType<typeof setTimeout> | null = null

function onDiscovery (value: { id: string | null; label: string | null; count: number; total: number } | undefined): void {
  if (!value) return
  placesFound.value = value.count
  placesTotal.value = value.total
  if (!value.id || !value.label) return
  discoveryToast.value = { key: ++bannerKey, title: value.label, subtitle: `${value.count} of ${value.total} places found` }
  if (discoveryTimer) clearTimeout(discoveryTimer)
  discoveryTimer = setTimeout(() => { discoveryToast.value = null }, 3000)
}

const mapOpen = ref(false)
function onMapOpen (value: boolean | undefined): void {
  mapOpen.value = value === true
}

/** The title card greets first-time visitors; the world plays behind it. */
const titleOpen = ref(false)
/** Touch screens get touch hints instead of key caps. */
const isTouch = ref(false)

function closeTitle (): void {
  if (!titleOpen.value) return
  titleOpen.value = false
  window.removeEventListener('keydown', closeTitle)
  world.value?.markStarted?.()
  focusWorld()
}

/* ---------- Touch layout ----------
   Phones get a thumb-sized layout: a drawn joystick where the finger
   lands (with a resting hint bottom-left), a big action button
   bottom-right that names what it will do, and the chips folded into a
   small menu so the world keeps the screen. */

const stick = computed<TouchStick | null>(() => world.value?.stick ?? null)
const stickKnobStyle = computed(() => {
  const s = stick.value
  return s ? { left: `${s.x}px`, top: `${s.y}px` } : undefined
})
const stickBaseStyle = computed(() => {
  const s = stick.value
  return s ? { left: `${s.originX}px`, top: `${s.originY}px`, width: `${s.radius * 2 + 28}px`, height: `${s.radius * 2 + 28}px` } : undefined
})
/** The resting joystick, always on screen; its centre anchors a press on it. */
const stickRest = ref<HTMLElement | null>(null)
const stickHintSeen = ref(false)
watch(stick, (value) => { if (value) stickHintSeen.value = true })
function syncStickAnchor (): void {
  const el = stickRest.value
  if (!el) { world.value?.setStickAnchor?.(null); return }
  const r = el.getBoundingClientRect()
  world.value?.setStickAnchor?.({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 })
}
watch([stickRest, isTouch], () => nextTick(syncStickAnchor))
onMounted(() => window.addEventListener('resize', syncStickAnchor))
onBeforeUnmount(() => window.removeEventListener('resize', syncStickAnchor))

const menuOpen = ref(false)
function menuAction (fn: () => void): void {
  fn()
  menuOpen.value = false
}

const minimapChipLabel = computed<string>(() => (
  minimapOn.value ? 'Fold the minimap away' : 'Bring the minimap back'
))

onMounted(() => {
  isTouch.value = isTouchDevice()
  document.documentElement.classList.toggle('pw-touch', isTouch.value)
  // Deep links (?at=x,y) go straight into the world.
  if (!loadJournal()?.started && !new URLSearchParams(window.location.search).has('at')) {
    titleOpen.value = true
    window.addEventListener('keydown', closeTitle)
  }
  readWorldRatio()
  focusWorld()

  const wrap = worldWrap.value
  if (wrap) {
    canvasObserver = new MutationObserver(readWorldRatio)
    canvasObserver.observe(wrap, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['width', 'height']
    })
  }
})

onBeforeUnmount(() => {
  canvasObserver?.disconnect()
  canvasObserver = null
  window.removeEventListener('keydown', closeTitle)
  if (bannerTimer) clearTimeout(bannerTimer)
  if (discoveryTimer) clearTimeout(discoveryTimer)
})
</script>

<template>
  <div class="pw-screen">
    <BootScreen :ready="worldReady" />
    <main class="pw-screen__stage" @pointerdown="focusWorld">
      <div ref="worldWrap" class="pw-screen__world" :style="worldStyle">
        <!-- The world is built in the browser only: the server sends the light
             shell and the loading card at once, and the heavy world code
             arrives as its own chunk. -->
        <ClientOnly>
          <LazyPixelWorld
          ref="world"
          @ready="onWorldReady"
          @message-change="onMessageChange"
          @interaction-prompt="onInteractionPrompt"
          @interaction-toast="onInteractionToast"
          @autopilot-status="onAutopilotStatus"
          @minimap-visibility="onMinimapVisibility"
          @clock-change="onClockChange"
          @region-change="onRegionChange"
          @discovery="onDiscovery"
          @map-open="onMapOpen"
          />
        </ClientOnly>
        <div class="pw-screen__fx" aria-hidden="true"></div>
      </div>
    </main>

    <!-- Clock and journal, top left. -->
    <div v-show="!titleOpen && !mapOpen" class="pw-hud__status" aria-hidden="true">
      <span class="pw-hud__clock" :class="{ 'pw-hud__clock--night': isNight }">
        <span class="pw-hud__clock-icon">{{ isNight ? '☾' : '☀' }}</span>{{ clockLabel }}
      </span>
      <button
        type="button"
        class="pw-hud__places"
        :aria-label="`${placesFound} of ${placesTotal} places found. Open the world map`"
        @click="world?.toggleMap?.(true)"
      >
        ◆ {{ placesFound }}/{{ placesTotal }}
      </button>
      <button
        v-if="isTouch"
        type="button"
        class="pw-hud__menu-btn"
        :aria-expanded="menuOpen"
        aria-label="Open the menu"
        @click="menuOpen = !menuOpen"
      >
        ☰
      </button>
    </div>

    <!-- Touch menu: the chips that crowd a phone screen live here. -->
    <Transition name="pw-banner">
      <div v-if="isTouch && menuOpen && !mapOpen" class="pw-menu" data-no-stick>
        <button type="button" class="pw-menu__item" @click="menuAction(() => world?.toggleMap?.(true))">
          <span aria-hidden="true">🗺</span> World map
        </button>
        <button type="button" class="pw-menu__item" :disabled="!autopilotStatus" @click="menuAction(toggleAutopilot)">
          <span aria-hidden="true">◈</span> {{ autopilotChipText }}
        </button>
        <button type="button" class="pw-menu__item" @click="menuAction(toggleMinimapMap)">
          <span aria-hidden="true">▣</span> corner map: {{ minimapOn ? 'on' : 'off' }}
        </button>
      </div>
    </Transition>

    <!-- Where you are, announced as you cross into a new land. -->
    <Transition name="pw-banner">
      <div v-if="regionBanner && !titleOpen && !mapOpen" :key="regionBanner.key" class="pw-hud__banner" role="status">
        <span class="pw-hud__banner-rule" aria-hidden="true"></span>
        <strong class="pw-hud__banner-title">{{ regionBanner.title }}</strong>
        <span class="pw-hud__banner-sub">{{ regionBanner.subtitle }}</span>
      </div>
    </Transition>

    <Transition name="pw-banner">
      <div v-if="discoveryToast && !titleOpen && !mapOpen" :key="discoveryToast.key" class="pw-hud__discovery" role="status">
        <span class="pw-hud__discovery-kicker">Discovered</span>
        <strong>{{ discoveryToast.title }}</strong>
        <span class="pw-hud__discovery-sub">{{ discoveryToast.subtitle }}</span>
      </div>
    </Transition>

    <!-- First visit: a title card over the living world. -->
    <Transition name="pw-title">
      <div v-if="titleOpen" class="pw-title" @pointerdown.stop="closeTitle">
        <div class="pw-title__card">
          <h1 class="pw-title__name">Farmland</h1>
          <p class="pw-title__tag">A pixel world that lives on its own.</p>
          <ul v-if="isTouch" class="pw-title__keys">
            <li><kbd>drag</kbd> walk</li>
            <li><kbd>tap</kbd> the prompt to interact</li>
            <li><kbd>◆</kbd> world map</li>
            <li>rest, and he walks on his own</li>
          </ul>
          <ul v-else class="pw-title__keys">
            <li><kbd>WASD</kbd> walk</li>
            <li><kbd>E</kbd> interact</li>
            <li><kbd>M</kbd> world map</li>
            <li>rest, and he walks on his own</li>
          </ul>
          <p class="pw-title__go">{{ isTouch ? 'Tap to begin' : 'Press any key or tap to begin' }}</p>
          <a class="pw-title__star" href="https://github.com/NormVg/farmland" target="_blank" rel="noopener" @pointerdown.stop @keydown.stop>★ Enjoying it? Star Farmland on GitHub</a>
        </div>
      </div>
    </Transition>

    <div class="pw-screen__hud">
      <!-- For search engines, answer engines and screen readers: what this place is. -->
      <section class="pw-sr-only" aria-label="About Farmland">
        <h1>Farmland: a cozy pixel world that lives on its own</h1>
        <p>
          Farmland is a free pixel-art exploration game that runs in your browser on desktop and phone.
          Wander a hand-built continent of twenty-four regions with a day-and-night cycle and weather:
          snowy crags and frozen falls, a red-rock gorge with a dragon's den and a princess in her tower,
          a castle garrison with catapults and trebuchets, a haunted jungle, desert oases, a smoking volcano,
          a phoenix roost, crystal hills and the riverside village of Hearthwick with its market, tavern and mill.
        </p>
        <p>
          Walk with WASD, the arrow keys or the on-screen joystick, interact with E or the action button,
          and open the world map with M. Rest, and the keeper goes about his day on his own.
        </p>
      </section>

      <!-- What the forest said, audible and invisible. -->
      <p class="pw-sr-only" aria-live="polite">{{ message }}</p>

      <!-- What just happened, just above the prompt. -->
      <p
        v-if="interactionToast && !mapOpen"
        class="pw-hud__toast"
        role="status"
        aria-live="polite"
      >
        {{ interactionToast }}
      </p>

      <!-- What is within reach: press E, or press this. -->
      <button
        v-if="interactionPrompt && !isTouch && !mapOpen"
        type="button"
        class="pw-hud__prompt"
        :aria-label="interactionPrompt.label"
        @click="triggerInteract"
      >
        <span class="pw-hud__key" aria-hidden="true">E</span>
        <span class="pw-hud__label">{{ interactionPrompt.label }}</span>
      </button>

      <!-- Fold the world map away, or bring it back. -->
      <button
        v-if="!isTouch"
        type="button"
        class="pw-hud__map-chip"
        :aria-pressed="minimapOn"
        :aria-label="minimapChipLabel"
        @click="toggleMinimapMap"
      >
        {{ minimapOn ? 'map on' : 'map off' }}
      </button>

      <!-- Who is driving, and what he is up to. -->
      <p v-if="autopilotSubtitle && !titleOpen" class="pw-hud__subtitle">{{ autopilotSubtitle }}</p>
      <button
        v-if="autopilotStatus && !isTouch"
        type="button"
        class="pw-hud__autopilot-chip"
        :class="{ 'pw-hud__autopilot-chip--off': !autopilotStatus.enabled }"
        :aria-pressed="autopilotStatus.active"
        :aria-label="autopilotChipLabel"
        @click="toggleAutopilot"
      >
        {{ autopilotChipText }}
      </button>
    </div>

    <!-- Touch controls: the stick under the thumb and the action button. -->
    <template v-if="isTouch && !titleOpen && !mapOpen">
      <div class="pw-stick pw-stick--rest" :class="{ 'pw-stick--hidden': stick }" aria-hidden="true">
        <span ref="stickRest" class="pw-stick__base"></span>
        <span class="pw-stick__knob"></span>
        <span v-if="!stickHintSeen" class="pw-stick__label">drag to walk</span>
      </div>
      <div v-if="stick" class="pw-stick" aria-hidden="true">
        <span class="pw-stick__base" :style="stickBaseStyle"></span>
        <span class="pw-stick__knob" :style="stickKnobStyle"></span>
      </div>
      <div class="pw-action" data-no-stick>
        <span v-if="interactionPrompt" class="pw-action__label">{{ interactionPrompt.label }}</span>
        <button
          type="button"
          class="pw-action__btn"
          :class="{ 'pw-action__btn--live': interactionPrompt }"
          :disabled="!interactionPrompt"
          :aria-label="interactionPrompt?.label ?? 'Nothing within reach'"
          @pointerdown.stop
          @click="triggerInteract"
        >
          {{ interactionPrompt?.verb ?? '·' }}
        </button>
      </div>
    </template>
  </div>
</template>
