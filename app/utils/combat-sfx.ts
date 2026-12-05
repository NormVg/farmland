/**
 * Adventure sound effects, synthesized on the spot like the rest of the
 * soundscape: sword whooshes, hits, pops, pickups and fanfares. Each call
 * builds a few short-lived nodes and lets them go.
 */

export type SfxName =
  | 'swing' | 'hit' | 'kill' | 'hurt' | 'throw' | 'tink' | 'coin' | 'heart'
  | 'chest' | 'relic' | 'quest' | 'ability' | 'faint' | 'dash' | 'potion' | 'unseal' | 'eat' | 'sizzle'

let bus: GainNode | null = null
let noiseBuf: AudioBuffer | null = null

function out(ctx: AudioContext): GainNode {
  if (bus && bus.context === ctx) return bus
  bus = ctx.createGain()
  bus.gain.value = 0.55
  bus.connect(ctx.destination)
  noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return bus
}

function tone(ctx: AudioContext, type: OscillatorType, f0: number, f1: number, at: number, dur: number, vol: number): void {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, at)
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(out(ctx))
  o.start(at)
  o.stop(at + dur + 0.02)
}

function noise(ctx: AudioContext, type: BiquadFilterType, f0: number, f1: number, q: number, at: number, dur: number, vol: number): void {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.Q.value = q
  filter.frequency.setValueAtTime(f0, at)
  filter.frequency.exponentialRampToValueAtTime(f1, at + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.03, dur * 0.3))
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(filter).connect(g).connect(out(ctx))
  src.start(at, Math.random() * 0.2)
  src.stop(at + dur + 0.02)
}

/** A rising run of square notes: pickups and fanfares. */
function arp(ctx: AudioContext, notes: readonly number[], at: number, step: number, vol: number, type: OscillatorType = 'square'): void {
  notes.forEach((f, i) => tone(ctx, type, f, f, at + i * step, step * 1.6, vol))
}

const last: Partial<Record<SfxName, number>> = {}
/** Minimum gap per effect, so a crowd of coins does not roar. */
const GAP_MS: Partial<Record<SfxName, number>> = { coin: 60, hit: 40, swing: 90, throw: 150, tink: 60 }

export function playSfx(ctx: AudioContext, name: SfxName): void {
  if (ctx.state !== 'running') return
  out(ctx)
  const nowMs = performance.now()
  const gap = GAP_MS[name] ?? 0
  if (gap && nowMs - (last[name] ?? 0) < gap) return
  last[name] = nowMs
  const t = ctx.currentTime + 0.005
  const jitter = 0.94 + Math.random() * 0.12
  switch (name) {
    case 'swing':
      noise(ctx, 'bandpass', 900 * jitter, 3200 * jitter, 1.4, t, 0.16, 0.22)
      break
    case 'hit':
      tone(ctx, 'square', 220 * jitter, 70, t, 0.09, 0.16)
      noise(ctx, 'lowpass', 2400, 400, 0.8, t, 0.08, 0.3)
      break
    case 'kill':
      tone(ctx, 'square', 520 * jitter, 90, t, 0.18, 0.14)
      noise(ctx, 'bandpass', 1800, 300, 1, t, 0.22, 0.25)
      arp(ctx, [660, 990], t + 0.12, 0.05, 0.05)
      break
    case 'hurt':
      tone(ctx, 'sawtooth', 300, 90, t, 0.22, 0.14)
      tone(ctx, 'square', 160, 60, t + 0.02, 0.2, 0.1)
      break
    case 'throw':
      tone(ctx, 'triangle', 900 * jitter, 500, t, 0.22, 0.05)
      break
    case 'tink':
      tone(ctx, 'triangle', 2400 * jitter, 2200, t, 0.18, 0.1)
      tone(ctx, 'sine', 3600, 3400, t, 0.12, 0.06)
      break
    case 'coin':
      arp(ctx, [1318 * jitter, 1975 * jitter], t, 0.055, 0.05)
      break
    case 'heart':
      arp(ctx, [523, 659, 784, 1046], t, 0.05, 0.05, 'triangle')
      break
    case 'potion':
      for (let i = 0; i < 4; i++) tone(ctx, 'sine', 300 + i * 120, 600 + i * 160, t + i * 0.06, 0.08, 0.07)
      arp(ctx, [784, 1046], t + 0.26, 0.07, 0.05, 'triangle')
      break
    case 'chest':
      noise(ctx, 'lowpass', 600, 200, 1, t, 0.12, 0.2)
      arp(ctx, [523, 659, 784, 1046, 1318], t + 0.1, 0.07, 0.05)
      break
    case 'relic':
      arp(ctx, [659, 830, 987, 1318, 1661], t, 0.09, 0.045, 'triangle')
      tone(ctx, 'sine', 1975, 1975, t + 0.45, 0.6, 0.03)
      break
    case 'unseal':
      noise(ctx, 'bandpass', 400, 3000, 2, t, 0.6, 0.12)
      arp(ctx, [392, 523, 659, 784], t + 0.1, 0.1, 0.045, 'triangle')
      break
    case 'quest':
      arp(ctx, [523, 659, 784], t, 0.1, 0.06)
      tone(ctx, 'square', 1046, 1046, t + 0.32, 0.45, 0.06)
      tone(ctx, 'triangle', 523, 523, t + 0.32, 0.45, 0.08)
      break
    case 'ability':
      arp(ctx, [392, 523, 659, 784, 1046, 1318], t, 0.07, 0.055)
      tone(ctx, 'triangle', 262, 262, t + 0.42, 0.7, 0.09)
      break
    case 'faint':
      arp(ctx, [523, 466, 392, 311, 262], t, 0.14, 0.06, 'triangle')
      break
    case 'eat':
      // Three crunchy bites.
      for (let i = 0; i < 3; i++) noise(ctx, 'bandpass', 1400 * jitter, 700, 1.6, t + i * 0.16, 0.07, 0.28)
      tone(ctx, 'triangle', 660, 880, t + 0.52, 0.12, 0.05)
      break
    case 'sizzle':
      noise(ctx, 'highpass', 4200, 6000, 0.6, t, 1.5, 0.08)
      noise(ctx, 'bandpass', 2600, 3400, 0.8, t + 0.2, 1.2, 0.06)
      break
    case 'dash':
      noise(ctx, 'highpass', 1200, 5000, 0.7, t, 0.18, 0.16)
      tone(ctx, 'sine', 400, 900, t, 0.12, 0.05)
      break
  }
}
