<script setup lang="ts">
import type { AutopilotStatus } from '~/composables/useAutopilot'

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
 * for the bottom-left card that says who is driving.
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
}

const world = ref<PixelWorldHandle | null>(null)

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
   When the player rests, the world takes over. The component reports
   the chapter, the job in hand, and the line the keeper just spoke;
   the shell mirrors it in a small card and lets the chip hand the
   controls back and forth. */

const autopilotStatus = ref<AutopilotStatus | null>(null)

const autopilotChipLabel = computed<string>(() => (
  autopilotStatus.value?.active === true
    ? 'Take the controls from the autopilot'
    : 'Let the autopilot take the controls'
))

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
    mode,
    chapterTitle: typeof value.chapterTitle === 'string' ? value.chapterTitle : '',
    jobTitle: typeof value.jobTitle === 'string' ? value.jobTitle : '',
    line: typeof value.line === 'string' && value.line.trim() !== '' ? value.line : null
  }
}

/** Hand the controls to the autopilot, or take them back. */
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

const minimapChipLabel = computed<string>(() => (
  minimapOn.value ? 'Fold the minimap away' : 'Bring the minimap back'
))

onMounted(() => {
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
})
</script>

<template>
  <div class="pw-screen">
    <main class="pw-screen__stage" @pointerdown="focusWorld">
      <div ref="worldWrap" class="pw-screen__world" :style="worldStyle">
        <PixelWorld
          ref="world"
          @message-change="onMessageChange"
          @interaction-prompt="onInteractionPrompt"
          @interaction-toast="onInteractionToast"
          @autopilot-status="onAutopilotStatus"
          @minimap-visibility="onMinimapVisibility"
        />
        <div class="pw-screen__fx" aria-hidden="true"></div>
      </div>
    </main>

    <div class="pw-screen__hud">
      <!-- What the forest said, audible and invisible. -->
      <p class="pw-sr-only" aria-live="polite">{{ message }}</p>

      <!-- What just happened, just above the prompt. -->
      <p
        v-if="interactionToast"
        class="pw-hud__toast"
        role="status"
        aria-live="polite"
      >
        {{ interactionToast }}
      </p>

      <!-- What is within reach: press E, or press this. -->
      <button
        v-if="interactionPrompt"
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
        type="button"
        class="pw-hud__map-chip"
        :aria-pressed="minimapOn"
        :aria-label="minimapChipLabel"
        @click="toggleMinimapMap"
      >
        {{ minimapOn ? 'map on' : 'map off' }}
      </button>

      <!-- Who is driving, and what the keeper is up to. -->
      <aside
        v-if="autopilotStatus"
        class="pw-hud__autopilot"
        aria-label="Autopilot status"
      >
        <p class="pw-hud__autopilot-chapter">{{ autopilotStatus.chapterTitle }}</p>
        <p class="pw-hud__autopilot-job">{{ autopilotStatus.jobTitle }}</p>
        <p v-if="autopilotStatus.line" class="pw-hud__autopilot-line">
          {{ autopilotStatus.line }}
        </p>
        <div class="pw-hud__autopilot-foot">
          <button
            type="button"
            class="pw-hud__autopilot-chip"
            :aria-pressed="autopilotStatus.active"
            :aria-label="autopilotChipLabel"
            @click="toggleAutopilot"
          >
            {{ autopilotStatus.active ? 'on his own' : 'you have the controls' }}
          </button>
          <p v-if="autopilotStatus.active" class="pw-hud__autopilot-hint">
            press any move key to take over
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>
