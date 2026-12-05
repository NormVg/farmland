/** Touch screens get touch controls and touch wording. `?touch` forces it for testing. */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(pointer: coarse)').matches === true || navigator.maxTouchPoints > 0 ||
    new URLSearchParams(window.location.search).has('touch')
}
