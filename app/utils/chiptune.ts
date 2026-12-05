/**
 * The world's background music: an original, calm lo-fi chiptune theme played
 * live through Web Audio, the way an old handheld would. Four voices: a
 * square-wave lead, a soft thin-pulse arpeggio, a triangle bass and a
 * noise drum kit. Nothing is sampled; every note is synthesized on a
 * lookahead scheduler so timing stays tight even when the game is busy.
 *
 * Form: a 16-bar tune (an 8-bar verse and an 8-bar bridge), looped. Every
 * other pass the drums rest and the lead drops an octave, a breather so
 * the loop never grates.
 */

type Note = readonly [pitch: string | null, eighths: number]

/** Chord per bar, as root and its triad. */
const CHORDS: readonly string[] = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am', 'G']

/** Soft seventh chords: the jazzy colour that makes it chill. */
const TRIADS: Readonly<Record<string, readonly string[]>> = {
  C: ['C', 'E', 'G', 'B'],
  Am: ['A', 'C', 'E', 'G'],
  F: ['F', 'A', 'C', 'E'],
  G: ['G', 'B', 'D', 'E'],
  Em: ['E', 'G', 'B', 'D']
}

/** The melody, eight eighths to a bar. */
const MELODY: readonly (readonly Note[])[] = [
  [['E5', 1], ['G5', 1], ['C6', 2], ['B5', 1], ['G5', 1], ['E5', 2]],
  [['A5', 2], ['C6', 1], ['B5', 1], ['A5', 2], ['E5', 2]],
  [['F5', 1], ['A5', 1], ['C6', 2], ['D6', 1], ['C6', 1], ['A5', 2]],
  [['G5', 3], ['A5', 1], ['B5', 2], ['D6', 2]],
  [['E6', 2], ['D6', 1], ['C6', 1], ['G5', 2], ['E5', 2]],
  [['G5', 1], ['B5', 1], ['E6', 2], ['D6', 2], ['B5', 2]],
  [['A5', 1], ['C6', 1], ['F6', 2], ['E6', 1], ['D6', 1], ['C6', 2]],
  [['D6', 2], ['B5', 2], ['G5', 4]],
  [['C6', 2], ['B5', 1], ['A5', 1], ['E5', 2], ['A5', 2]],
  [['C6', 2], ['A5', 1], ['F5', 1], ['A5', 4]],
  [['G5', 1], ['E5', 1], ['G5', 1], ['C6', 1], ['E6', 2], ['D6', 2]],
  [['B5', 2], ['D6', 2], ['G5', 4]],
  [['A5', 1], ['C6', 1], ['F6', 2], ['E6', 2], ['C6', 2]],
  [['D6', 1], ['B5', 1], ['G6', 2], ['F6', 2], ['D6', 2]],
  [['E6', 2], ['B5', 2], ['C6', 2], ['A5', 2]],
  [['B5', 2], ['D6', 2], [null, 4]]
]

const BPM = 78
/** Lazy swing: every off-beat eighth lands a little late. */
const SWING = 0.18
const EIGHTH = 60 / BPM / 2
const BAR = EIGHTH * 8
const LOOKAHEAD_S = 0.25
const TICK_MS = 50

const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function freq(name: string, octave: number): number {
  const midi = 12 * (octave + 1) + (SEMITONES[name] ?? 0)
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function parse(pitch: string): number {
  return freq(pitch.charAt(0), Number(pitch.slice(1)))
}

/** A pulse wave of a given duty, built from its Fourier series. */
function pulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const n = 32
  const real = new Float32Array(n)
  const imag = new Float32Array(n)
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty)
  return ctx.createPeriodicWave(real, imag)
}

interface Engine {
  ctx: AudioContext
  out: GainNode
  lead: PeriodicWave
  arp: PeriodicWave
  noise: AudioBuffer
  /** The lead and arp bus, with a soft tape echo. */
  echo: GainNode
  /** The battle layer: driving bass and drums, faded in during fights. */
  battle: GainNode
  /** The calm lead and arp, ducked during fights. */
  calm: GainNode
  combat: boolean
  timer: number
  nextBar: number
  bar: number
  pass: number
}

let engine: Engine | null = null

/** Music level, under the ambient beds. */
const MUSIC_LEVEL = 0.2

function tone(e: Engine, wave: PeriodicWave | OscillatorType, f: number, at: number, dur: number, vol: number, glide = 0, bus: AudioNode = e.out): void {
  const osc = e.ctx.createOscillator()
  if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave)
  else osc.type = wave
  osc.frequency.setValueAtTime(f, at)
  if (glide) osc.frequency.exponentialRampToValueAtTime(f * glide, at + dur)
  const g = e.ctx.createGain()
  // A plucky envelope: quick attack, a little decay, a clean release.
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.02)
  g.gain.exponentialRampToValueAtTime(vol * 0.6, at + Math.min(0.12, dur * 0.5))
  g.gain.setValueAtTime(vol * 0.6, at + dur * 0.85)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(g).connect(bus)
  osc.start(at)
  osc.stop(at + dur + 0.02)
}

function drum(e: Engine, at: number, kind: 'kick' | 'snare' | 'hat', bus: AudioNode = e.out, boost = 1): void {
  if (kind === 'kick') {
    tone(e, 'sine', 120, at, 0.22, 0.32 * boost, 0.35, bus)
    return
  }
  const src = e.ctx.createBufferSource()
  src.buffer = e.noise
  const filter = e.ctx.createBiquadFilter()
  filter.type = kind === 'hat' ? 'highpass' : 'bandpass'
  filter.frequency.value = kind === 'hat' ? 6000 : 2400
  const g = e.ctx.createGain()
  const dur = kind === 'hat' ? 0.05 : 0.06
  const vol = (kind === 'hat' ? 0.025 : 0.05) * boost
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(filter).connect(g).connect(bus)
  src.start(at)
  src.stop(at + dur + 0.02)
}

/** Time of eighth `i` within a bar starting at `at`, with swing. */
function eighthAt(at: number, i: number): number {
  return at + i * EIGHTH + (i % 2 === 1 ? SWING * EIGHTH : 0)
}

function scheduleBar(e: Engine, at: number, bar: number, pass: number): void {
  const chord = TRIADS[CHORDS[bar]!]!
  // Every other pass the melody rests: just chords, bass and the shaker.
  const sing = pass % 2 === 0
  if (sing) {
    let i = 0
    for (const [pitch, eighths] of MELODY[bar]!) {
      const t = eighthAt(at, i)
      const dur = eighths * EIGHTH
      if (pitch) tone(e, e.lead, parse(pitch) / 2, t, dur * 0.9, 0.09, 0, e.echo)
      i += eighths
    }
  }
  // A gentle broken chord in eighths, low and soft.
  for (let i = 0; i < 8; i++) {
    const name = chord[[0, 1, 2, 3, 2, 1, 2, 3][i]!]!
    tone(e, e.arp, freq(name, 4), eighthAt(at, i), EIGHTH * 0.8, 0.03, 0, e.echo)
  }
  // A warm pad: the whole chord held under the bar.
  for (const name of chord) tone(e, 'triangle', freq(name, 3), at, BAR * 0.98, 0.022)
  // Bass: root, then a walk to the fifth.
  tone(e, 'triangle', freq(chord[0]!, 2), at, EIGHTH * 3.6, 0.26)
  tone(e, 'triangle', freq(chord[2]!, 2), eighthAt(at, 4), EIGHTH * 2.6, 0.18)
  tone(e, 'triangle', freq(chord[0]!, 2), eighthAt(at, 7), EIGHTH * 0.9, 0.14)
  // Soft kick on one and three, a shaker on the off-beats, a rim on four.
  drum(e, at, 'kick')
  drum(e, at + 4 * EIGHTH, 'kick')
  for (let i = 1; i < 8; i += 2) drum(e, eighthAt(at, i), 'hat')
  drum(e, at + 6 * EIGHTH, 'snare')
  // Always scheduled (silent at rest), so a fight swells in mid-bar.
  scheduleBattle(e, at, chord)
}

/**
 * The fight layer over the same chords: a pumping octave bass in straight
 * eighths, four-on-the-floor kicks, a backbeat snare, sixteenth hats and a
 * minor stab, so the calm tune turns urgent without changing key.
 */
function scheduleBattle(e: Engine, at: number, chord: readonly string[]): void {
  const b = e.battle
  const step = EIGHTH
  for (let i = 0; i < 8; i++) {
    const t = at + i * step
    tone(e, e.lead, freq(chord[0]!, i % 2 === 0 ? 2 : 3), t, step * 0.7, 0.11, 0, b)
  }
  for (let i = 0; i < 4; i++) drum(e, at + i * 2 * step, 'kick', b, 1.4)
  drum(e, at + 2 * step, 'snare', b, 2.2)
  drum(e, at + 6 * step, 'snare', b, 2.2)
  for (let i = 0; i < 16; i++) drum(e, at + i * step / 2, 'hat', b, i % 2 === 0 ? 1.4 : 0.8)
  // A stab of the chord's upper notes on the and-of-two and four.
  for (const k of [3, 7]) {
    for (const name of chord.slice(1, 3)) tone(e, e.arp, freq(name, 4), at + k * step, step * 0.6, 0.035, 0, b)
  }
}

/** Fade the battle layer in or out; the calm lead ducks while it plays. */
export function setMusicCombat(on: boolean): void {
  const e = engine
  if (!e || e.combat === on) return
  e.combat = on
  const now = e.ctx.currentTime
  for (const [node, target, time] of [[e.battle, on ? 1 : 0.0001, on ? 0.6 : 2.5], [e.calm, on ? 0.45 : 1, on ? 0.6 : 2.5]] as const) {
    node.gain.cancelScheduledValues(now)
    node.gain.setValueAtTime(Math.max(0.0001, node.gain.value), now)
    node.gain.exponentialRampToValueAtTime(target, now + time)
  }
}

function tick(): void {
  const e = engine
  if (!e) return
  while (e.nextBar < e.ctx.currentTime + LOOKAHEAD_S) {
    scheduleBar(e, e.nextBar, e.bar, e.pass)
    e.nextBar += BAR
    e.bar += 1
    if (e.bar >= MELODY.length) {
      e.bar = 0
      e.pass += 1
    }
  }
}

export function isMusicPlaying(): boolean {
  return engine !== null
}

const PREF_KEY = 'farmland:music'

/** Whether the player wants music (persisted; on by default). */
export function musicEnabled(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  if (params.get('music') === '0' || params.has('mute')) return false
  return window.localStorage.getItem(PREF_KEY) !== 'off'
}

export function setMusicEnabled(on: boolean): void {
  window.localStorage.setItem(PREF_KEY, on ? 'on' : 'off')
}

/** Start the theme on a running context; a no-op if it is already playing. */
export function startMusic(ctx: AudioContext): void {
  if (engine || ctx.state !== 'running') return
  const out = ctx.createGain()
  out.gain.setValueAtTime(0.0001, ctx.currentTime)
  out.gain.exponentialRampToValueAtTime(MUSIC_LEVEL, ctx.currentTime + 2.5)
  // Round the square edges right off: warm, like a little old speaker.
  const warm = ctx.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 2600
  out.connect(warm).connect(ctx.destination)
  // A dotted-eighth echo that feeds back softly into itself.
  const echo = ctx.createGain()
  const delay = ctx.createDelay(1)
  delay.delayTime.value = EIGHTH * 1.5
  const feedback = ctx.createGain()
  feedback.gain.value = 0.32
  const wet = ctx.createGain()
  wet.gain.value = 0.35
  const calm = ctx.createGain()
  calm.gain.value = 1
  calm.connect(out)
  const battle = ctx.createGain()
  battle.gain.value = 0.0001
  battle.connect(out)
  echo.connect(calm)
  echo.connect(delay)
  delay.connect(feedback).connect(delay)
  delay.connect(wet).connect(calm)
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  engine = {
    ctx,
    out,
    lead: pulseWave(ctx, 0.25),
    arp: pulseWave(ctx, 0.125),
    noise,
    echo,
    battle,
    calm,
    combat: false,
    timer: 0,
    nextBar: ctx.currentTime + 0.15,
    bar: 0,
    pass: 0
  }
  engine.timer = window.setInterval(tick, TICK_MS)
  tick()
}

/** Fade the theme out and stop scheduling. */
export function stopMusic(fade = 1.2): void {
  const e = engine
  if (!e) return
  engine = null
  window.clearInterval(e.timer)
  const now = e.ctx.currentTime
  e.out.gain.cancelScheduledValues(now)
  e.out.gain.setValueAtTime(Math.max(0.0001, e.out.gain.value), now)
  e.out.gain.exponentialRampToValueAtTime(0.0001, now + fade)
  window.setTimeout(() => e.out.disconnect(), (fade + 0.5) * 1000)
}

// Dev-only probe so automated checks can ask whether the theme is playing.
if (import.meta.dev && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__pwMusic = (): string =>
    engine ? `playing bar ${engine.bar} pass ${engine.pass} ctx ${engine.ctx.state}` : 'stopped'
}
