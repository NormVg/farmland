import { computed, onBeforeUnmount, onMounted, ref, type ComputedRef, type Ref } from 'vue'

/** Normalized movement axis. Magnitude is clamped to 1; diagonals are unit length. */
export interface ControlAxis {
  x: number
  y: number
}

export interface PlayerControls {
  /** Current input axis, reactively updated on every key or pointer change. */
  axis: Readonly<Ref<ControlAxis>>
  /** True while the axis pushes past a tiny deadzone. */
  isMoving: ComputedRef<boolean>
  /** The touch stick while a drag is held, in client pixels, for drawing it. */
  stick: Readonly<Ref<TouchStick | null>>
  /** Pin the on-screen joystick: a press inside this circle steers from its centre. */
  setAnchor: (anchor: { x: number; y: number; r: number } | null) => void
  /** Detach every listener. Runs automatically on component unmount. */
  dispose: () => void
}

/** A held touch stick: where the drag began and where the finger is now. */
export interface TouchStick {
  originX: number
  originY: number
  x: number
  y: number
  radius: number
}

/** Physical key codes so WASD keeps working on non-QWERTY layouts. */
const KEY_AXES: Readonly<Record<string, Readonly<ControlAxis>>> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 }
}

/** Drag distance that maps to full speed. */
const JOYSTICK_RADIUS = 36
/** Drag distance below which the stick reads as centered. */
const JOYSTICK_DEADZONE = 8
const MOVING_EPSILON = 0.01

/**
 * Combined keyboard + pointer controls for the player.
 *
 * Keyboard: WASD and arrow keys, held-state based so diagonals work.
 * Pointer: press anywhere on the target element and drag; the drag acts as a
 * floating joystick, so touch players get analog speed and direction.
 *
 * Must be called from a component setup scope; listeners attach on mount and
 * detach on unmount, so nothing here touches browser APIs during SSR.
 */
export function usePlayerControls(target: Readonly<Ref<HTMLElement | null | undefined>>): PlayerControls {
  const axis = ref<ControlAxis>({ x: 0, y: 0 })
  const isMoving = computed(() => Math.hypot(axis.value.x, axis.value.y) > MOVING_EPSILON)

  const stick = ref<TouchStick | null>(null)
  let anchor: { x: number; y: number; r: number } | null = null
  const heldKeys = new Set<string>()
  let joystickId: number | null = null
  let joystickOrigin: ControlAxis = { x: 0, y: 0 }
  let joystickAxis: ControlAxis = { x: 0, y: 0 }

  function recomputeAxis(): void {
    let x = 0
    let y = 0
    for (const code of heldKeys) {
      const keyAxis = KEY_AXES[code]
      if (keyAxis) {
        x += keyAxis.x
        y += keyAxis.y
      }
    }
    // Normalize keyboard diagonals so they are no faster than straight lines.
    const keyLength = Math.hypot(x, y)
    if (keyLength > 1) {
      x /= keyLength
      y /= keyLength
    }
    x += joystickAxis.x
    y += joystickAxis.y
    // Combined input can never exceed full speed either.
    const length = Math.hypot(x, y)
    if (length > 1) {
      x /= length
      y /= length
    }
    axis.value = { x, y }
  }

  /** Only swallow keys pressed while the game surface itself has focus. */
  function ownsEventTarget(event: KeyboardEvent): boolean {
    const element = target.value
    const node = event.target
    if (!element || !(node instanceof Node)) return false
    return node === element || element.contains(node)
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (!KEY_AXES[event.code]) return
    if (ownsEventTarget(event)) event.preventDefault()
    if (heldKeys.has(event.code)) return
    heldKeys.add(event.code)
    recomputeAxis()
  }

  function onKeyUp(event: KeyboardEvent): void {
    if (!heldKeys.delete(event.code)) return
    recomputeAxis()
  }

  /** Never leave the player running away because the window lost focus mid-keypress. */
  function onWindowBlur(): void {
    heldKeys.clear()
    recomputeAxis()
  }

  function onPointerDown(event: PointerEvent): void {
    const element = target.value
    if (!element || joystickId !== null) return
    // Overlays (the world map, HUD buttons) keep their own gestures.
    if (event.target instanceof Element && event.target.closest('[data-no-stick], button, a, input, select, textarea, .gh-panel, .gh-dialog, .gh-hotbar, .gh-book')) return
    joystickId = event.pointerId
    const onAnchor = anchor !== null && Math.hypot(event.clientX - anchor.x, event.clientY - anchor.y) <= anchor.r * 1.4
    joystickOrigin = onAnchor && anchor ? { x: anchor.x, y: anchor.y } : { x: event.clientX, y: event.clientY }
    stick.value = { originX: joystickOrigin.x, originY: joystickOrigin.y, x: joystickOrigin.x, y: joystickOrigin.y, radius: JOYSTICK_RADIUS }
    element.setPointerCapture(event.pointerId)
    if (onAnchor) onPointerMove(event)
    recomputeAxis()
  }

  function onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== joystickId) return
    const dx = event.clientX - joystickOrigin.x
    const dy = event.clientY - joystickOrigin.y
    const distance = Math.hypot(dx, dy)
    const reach = Math.min(distance, JOYSTICK_RADIUS)
    stick.value = {
      originX: joystickOrigin.x,
      originY: joystickOrigin.y,
      x: joystickOrigin.x + (distance > 0 ? (dx / distance) * reach : 0),
      y: joystickOrigin.y + (distance > 0 ? (dy / distance) * reach : 0),
      radius: JOYSTICK_RADIUS
    }
    if (distance < JOYSTICK_DEADZONE) {
      joystickAxis = { x: 0, y: 0 }
    } else {
      // Analog tilt: further than the radius pins at full speed.
      const magnitude = Math.min(1, distance / JOYSTICK_RADIUS)
      joystickAxis = { x: (dx / distance) * magnitude, y: (dy / distance) * magnitude }
    }
    recomputeAxis()
  }

  function onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== joystickId) return
    joystickId = null
    joystickAxis = { x: 0, y: 0 }
    stick.value = null
    recomputeAxis()
  }

  function attach(): void {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onWindowBlur)
    const element = target.value
    if (!element) return
    element.addEventListener('pointerdown', onPointerDown)
    element.addEventListener('pointermove', onPointerMove)
    element.addEventListener('pointerup', onPointerUp)
    element.addEventListener('pointercancel', onPointerUp)
  }

  function detach(): void {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', onWindowBlur)
    const element = target.value
    if (element) {
      element.removeEventListener('pointerdown', onPointerDown)
      element.removeEventListener('pointermove', onPointerMove)
      element.removeEventListener('pointerup', onPointerUp)
      element.removeEventListener('pointercancel', onPointerUp)
    }
    heldKeys.clear()
    joystickId = null
    joystickAxis = { x: 0, y: 0 }
    recomputeAxis()
  }

  onMounted(attach)
  onBeforeUnmount(detach)

  return { axis, isMoving, stick, setAnchor: (next) => { anchor = next }, dispose: detach }
}
