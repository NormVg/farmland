/**
 * The world's background music: original, calm lo-fi chiptune played live
 * through Web Audio, the way an old handheld would. Nothing is sampled; every
 * note is synthesized on a lookahead scheduler so timing stays tight even when
 * the game is busy.
 *
 * The soundtrack follows the land. Each kind of region has a mood (see
 * `chiptune-moods.ts`): the meadow's original tune, sparse bells in the north,
 * a hand drum in the desert, a six-eight sway at sea, and so on. A mood plays
 * on its own bar clock through its own bus; crossing into a new mood starts it
 * quietly beside the old one and crossfades over a few seconds, so there is
 * never a hard cut. A short debounce keeps a walk along a border from flapping.
 *
 * Every other pass through a loop the lead rests: a breather so it never grates.
 * A battle layer of driving bass and drums swells over whatever mood is
 * playing while you fight.
 */
import { MOODS, generatedBar, moodForRegion, type MoodDef, type MusicMood, type Voice } from './chiptune-moods.ts'

export type { MusicMood } from './chiptune-moods.ts'

const LOOKAHEAD_S = 0.25
const TICK_MS = 50
/** Seconds a new mood must hold before the music follows it. */
const MOOD_DEBOUNCE_S = 2.5
/** Seconds of crossfade between two moods. */
const CROSSFADE_S = 3.5

const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Frequency of a note name ('C', 'F#', 'Bb') in an octave. */
function freq(name: string, octave: number): number {
  const accidental = name.charAt(1) === '#' ? 1 : name.charAt(1) === 'b' ? -1 : 0
  const midi = 12 * (octave + 1) + (SEMITONES[name.charAt(0)] ?? 0) + accidental
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/** Frequency of a pitch like 'E5' or 'F#4'. */
function parse(pitch: string): number {
  const match = /^([A-G][#b]?)(-?\d+)$/.exec(pitch)
  return match ? freq(match[1]!, Number(match[2])) : 440
}

/** A pulse wave of a given duty, built from its Fourier series. */
function pulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const n = 32
  const real = new Float32Array(n)
  const imag = new Float32Array(n)
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty)
  return ctx.createPeriodicWave(real, imag)
}

/** One mood playing on its own clock and bus. */
interface Player {
  mood: MusicMood
  def: MoodDef
  /** This mood's level; crossfades ride on it. */
  bus: GainNode
  /** Lead and arp go through a tempo-matched tape echo. */
  echo: GainNode
  nextBar: number
  bar: number
  pass: number
  /** Once fading out, no bars are scheduled at or after this time. */
  endAt: number
}

interface Engine {
  ctx: AudioContext
  out: GainNode
  waves: { pulse25: PeriodicWave; pulse50: PeriodicWave; pulse125: PeriodicWave }
  noise: AudioBuffer
  /** The battle layer: driving bass and drums, faded in during fights. */
  battle: GainNode
  /** Every mood's bus feeds here; it ducks during fights. */
  calm: GainNode
  combat: boolean
  timer: number
  players: Player[]
  /** The mood playing now (the newest player). */
  mood: MusicMood
  /** A mood waiting out the debounce, and when it was first asked for. */
  pending: MusicMood | null
  pendingSince: number
}

let engine: Engine | null = null
/** The mood the land asks for, kept even while the music is off. */
let wantedMood: MusicMood = 'meadow'
let wantedRegion: string | null = null
/** Whether any region has been heard yet: the first one applies at once. */
let heardRegion = false

/** Music level, under the ambient beds. */
const MUSIC_LEVEL = 0.2

function tone(e: Engine, wave: PeriodicWave | OscillatorType, f: number, at: number, dur: number, vol: number, bus: AudioNode, glide = 0): void {
  const osc = e.ctx.createOscillator()
  if (typeof wave === 'string') osc.type = wave as OscillatorType
  else osc.setPeriodicWave(wave)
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

/** A struck tone that only decays: a bell (with a glassy third partial) or a wooden marimba bar. */
function struck(e: Engine, f: number, at: number, ring: number, vol: number, bus: AudioNode, partial: number, partialVol: number): void {
  for (const [mul, level] of [[1, vol], [partial, vol * partialVol]] as const) {
    const osc = e.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f * mul, at)
    const g = e.ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(level, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + (mul === 1 ? ring : ring * 0.35))
    osc.connect(g).connect(bus)
    osc.start(at)
    osc.stop(at + ring + 0.02)
  }
}

/** Play one note in a voice. */
function voice(e: Engine, v: Voice, f: number, at: number, dur: number, vol: number, bus: AudioNode): void {
  switch (v) {
    case 'bell': struck(e, f, at, Math.max(1.2, dur * 1.6), vol, bus, 3, 0.22); return
    case 'marimba': struck(e, f, at, Math.min(0.45, dur + 0.15), vol, bus, 4, 0.16); return
    case 'soft': tone(e, 'triangle', f, at, dur, vol, bus); return
    default: tone(e, e.waves[v], f, at, dur, vol, bus)
  }
}

function drum(e: Engine, at: number, kind: 'kick' | 'snare' | 'hat' | 'doum' | 'tek', bus: AudioNode, boost = 1): void {
  if (kind === 'kick') {
    tone(e, 'sine', 120, at, 0.22, 0.32 * boost, bus, 0.35)
    return
  }
  if (kind === 'doum') {
    // A hand drum's deep open stroke.
    tone(e, 'sine', 96, at, 0.2, 0.24 * boost, bus, 0.62)
    return
  }
  const src = e.ctx.createBufferSource()
  src.buffer = e.noise
  const filter = e.ctx.createBiquadFilter()
  filter.type = kind === 'hat' ? 'highpass' : 'bandpass'
  filter.frequency.value = kind === 'hat' ? 6000 : kind === 'tek' ? 1700 : 2400
  const g = e.ctx.createGain()
  const dur = kind === 'hat' ? 0.05 : kind === 'tek' ? 0.04 : 0.06
  const vol = (kind === 'hat' ? 0.025 : kind === 'tek' ? 0.045 : 0.05) * boost
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(filter).connect(g).connect(bus)
  src.start(at)
  src.stop(at + dur + 0.02)
}

/** Time of eighth `i` within a bar starting at `at`, with the mood's swing. */
function eighthAt(def: MoodDef, at: number, i: number): number {
  return at + i * def.eighth + (i % 2 === 1 ? def.swing * def.eighth : 0)
}

function scheduleDrums(e: Engine, p: Player, at: number): void {
  const d = p.def
  const bus = p.bus
  const t = (i: number): number => eighthAt(d, at, i)
  switch (d.drums) {
    case 'chill':
      // Soft kick on one and three, a shaker on the off-beats, a rim on four.
      drum(e, at, 'kick', bus)
      drum(e, at + 4 * d.eighth, 'kick', bus)
      for (let i = 1; i < 8; i += 2) drum(e, t(i), 'hat', bus)
      drum(e, at + 6 * d.eighth, 'snare', bus)
      return
    case 'hand':
      // doum . tek tek doum . tek ka
      drum(e, at, 'doum', bus)
      drum(e, t(2), 'tek', bus)
      drum(e, t(3), 'tek', bus, 0.6)
      drum(e, t(4), 'doum', bus, 0.8)
      drum(e, t(6), 'tek', bus)
      drum(e, t(7), 'tek', bus, 0.45)
      return
    case 'sway':
      // A soft lilt: a low pulse on one, a shaker rolling through the bar.
      drum(e, at, 'kick', bus, 0.55)
      for (const i of [1, 2, 4, 5]) drum(e, t(i), 'hat', bus, 0.7)
      drum(e, t(3), 'tek', bus, 0.45)
      return
    case 'heart':
      // A slow heartbeat, lub-dub.
      drum(e, at, 'kick', bus, 0.55)
      drum(e, at + d.eighth * 0.55, 'kick', bus, 0.35)
      drum(e, at + 4 * d.eighth, 'kick', bus, 0.4)
      return
    case 'shaker':
      drum(e, at, 'kick', bus, 0.7)
      drum(e, t(5), 'kick', bus, 0.5)
      for (let i = 0; i < 8; i++) drum(e, t(i), 'hat', bus, i % 2 === 0 ? 0.6 : 1)
      drum(e, t(3), 'tek', bus, 0.5)
      return
    case 'bouncy':
      drum(e, at, 'kick', bus, 0.9)
      drum(e, at + 4 * d.eighth, 'kick', bus, 0.9)
      drum(e, t(2), 'snare', bus, 0.8)
      drum(e, t(6), 'snare', bus, 0.8)
      for (let i = 1; i < 8; i += 2) drum(e, t(i), 'hat', bus)
      return
    case 'none':
      return
  }
}

function scheduleBass(e: Engine, p: Player, at: number, chord: readonly string[]): void {
  const d = p.def
  const v = d.bassVol
  const bus = p.bus
  const root = chord[0]!
  const fifth = chord[2] ?? root
  switch (d.bass) {
    case 'walk':
      // Root, then a walk to the fifth.
      tone(e, 'triangle', freq(root, 2), at, d.eighth * 3.6, v, bus)
      tone(e, 'triangle', freq(fifth, 2), eighthAt(d, at, 4), d.eighth * 2.6, v * 0.7, bus)
      tone(e, 'triangle', freq(root, 2), eighthAt(d, at, 7), d.eighth * 0.9, v * 0.55, bus)
      return
    case 'bounce':
      for (let i = 0; i < d.beats; i += 2) tone(e, 'triangle', freq(root, i % 4 === 0 ? 2 : 3), eighthAt(d, at, i), d.eighth * 1.4, v, bus)
      return
    case 'drone':
      tone(e, 'triangle', freq(root, 2), at, d.eighth * d.beats * 0.98, v, bus)
      tone(e, 'triangle', freq(fifth, 2), at, d.eighth * d.beats * 0.98, v * 0.35, bus)
      return
    case 'root':
      tone(e, 'triangle', freq(root, 2), at, d.eighth * 3.5, v, bus)
      tone(e, 'triangle', freq(root, 2), eighthAt(d, at, 5), d.eighth * 2.5, v * 0.7, bus)
      return
    case 'six8':
      tone(e, 'triangle', freq(root, 2), at, d.eighth * 2.8, v, bus)
      tone(e, 'triangle', freq(fifth, 2), at + 3 * d.eighth, d.eighth * 2.6, v * 0.7, bus)
      return
  }
}

function scheduleBar(e: Engine, p: Player, at: number): void {
  const d = p.def
  const chord = d.tones[d.chords[p.bar % d.chords.length]!]!
  // Every other pass the lead rests: just chords, bass and the drums.
  if (p.pass % 2 === 0) {
    let i = 0
    for (const [pitch, eighths] of generatedBar(d, p.bar)) {
      if (pitch) voice(e, d.lead, parse(pitch) * d.leadShift, eighthAt(d, at, i), eighths * d.eighth * 0.9, d.leadVol, p.echo)
      i += eighths
    }
  }
  if (d.arp) {
    const { pattern, sub, octave, vol, voice: v } = d.arp
    const step = d.eighth / sub
    for (let i = 0; i < pattern.length; i++) {
      const idx = pattern[i]
      if (idx === null || idx === undefined) continue
      const name = chord[idx % chord.length]!
      const when = sub === 1 ? eighthAt(d, at, i) : at + i * step
      voice(e, v, freq(name, octave), when, step * 0.8, vol, p.echo)
    }
  }
  // A warm pad: the whole chord held under the bar.
  if (d.pad > 0) for (const name of chord) tone(e, 'triangle', freq(name, 3), at, d.eighth * d.beats * 0.98, d.pad, p.bus)
  scheduleBass(e, p, at, chord)
  scheduleDrums(e, p, at)
  // Always scheduled for the mood in charge (silent at rest), so a fight swells in mid-bar.
  if (p.endAt === Infinity) scheduleBattle(e, d, at, chord)
}

/**
 * The fight layer over the mood's own chords and tempo: a pumping octave
 * bass, kicks on the beat, a backbeat snare, fast hats and a chord stab, so
 * the calm tune turns urgent without changing key.
 */
function scheduleBattle(e: Engine, d: MoodDef, at: number, chord: readonly string[]): void {
  const b = e.battle
  const step = d.eighth
  for (let i = 0; i < d.beats; i++) {
    tone(e, e.waves.pulse25, freq(chord[0]!, i % 2 === 0 ? 2 : 3), at + i * step, step * 0.7, 0.11, b)
  }
  for (let i = 0; i < d.beats; i += 2) drum(e, at + i * step, 'kick', b, 1.4)
  for (let i = 2; i < d.beats; i += 4) drum(e, at + i * step, 'snare', b, 2.2)
  for (let i = 0; i < d.beats * 2; i++) drum(e, at + (i * step) / 2, 'hat', b, i % 2 === 0 ? 1.4 : 0.8)
  for (const k of [3, 7]) {
    if (k >= d.beats) continue
    for (const name of chord.slice(1, 3)) tone(e, e.waves.pulse125, freq(name, 4), at + k * step, step * 0.6, 0.035, b)
  }
}

/** Fade the battle layer in or out; the calm moods duck while it plays. */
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

/** Start a mood on its own bus, rising from silence over `fade` seconds. */
function addPlayer(e: Engine, mood: MusicMood, start: number, fade: number): Player {
  const def = MOODS[mood]
  const ctx = e.ctx
  const bus = ctx.createGain()
  bus.gain.setValueAtTime(fade > 0 ? 0.0001 : 1, ctx.currentTime)
  if (fade > 0) bus.gain.exponentialRampToValueAtTime(1, start + fade)
  bus.connect(e.calm)
  // A dotted-eighth echo at this mood's tempo that feeds back softly into itself.
  const echo = ctx.createGain()
  const delay = ctx.createDelay(1)
  delay.delayTime.value = Math.min(0.95, def.eighth * 1.5)
  const feedback = ctx.createGain()
  feedback.gain.value = 0.32
  const wet = ctx.createGain()
  wet.gain.value = 0.35
  echo.connect(bus)
  echo.connect(delay)
  delay.connect(feedback).connect(delay)
  delay.connect(wet).connect(bus)
  const player: Player = { mood, def, bus, echo, nextBar: start, bar: 0, pass: 0, endAt: Infinity }
  e.players.push(player)
  return player
}

/** Fade a mood out; it stops scheduling and is let go once its notes ring out. */
function retirePlayer(e: Engine, p: Player, fade: number): void {
  if (p.endAt !== Infinity) return
  const now = e.ctx.currentTime
  p.endAt = now + fade
  p.bus.gain.cancelScheduledValues(now)
  p.bus.gain.setValueAtTime(Math.max(0.0001, p.bus.gain.value), now)
  p.bus.gain.exponentialRampToValueAtTime(0.0001, now + fade)
}

/** Crossfade from whatever plays now into `mood`. */
function switchMood(e: Engine, mood: MusicMood, fade = CROSSFADE_S): void {
  e.pending = null
  if (mood === e.mood && e.players.some((p) => p.endAt === Infinity)) return
  for (const p of e.players) retirePlayer(e, p, fade)
  // Never more than three voices of music at once: drop the oldest fades quickly.
  while (e.players.length > 2) {
    const old = e.players.shift()!
    old.bus.disconnect()
  }
  e.mood = mood
  addPlayer(e, mood, e.ctx.currentTime + 0.12, fade * 0.8)
}

function tick(): void {
  const e = engine
  if (!e) return
  const now = e.ctx.currentTime
  if (e.pending && now - e.pendingSince >= MOOD_DEBOUNCE_S) switchMood(e, e.pending)
  for (const p of e.players) {
    while (p.nextBar < now + LOOKAHEAD_S && p.nextBar < p.endAt) {
      scheduleBar(e, p, p.nextBar)
      p.nextBar += p.def.eighth * p.def.beats
      p.bar += 1
      if (p.bar >= p.def.chords.length) {
        p.bar = 0
        p.pass += 1
      }
    }
  }
  // Let go of faded moods once their last notes have rung out.
  const keep: Player[] = []
  for (const p of e.players) {
    if (p.endAt !== Infinity && now > p.endAt + 2.5) p.bus.disconnect()
    else keep.push(p)
  }
  e.players = keep
}

/**
 * Tell the music which region the player is in. The first region heard
 * applies at once; after that a new mood must hold for a moment before the
 * soundtrack crossfades to it.
 */
export function setMusicRegion(id: string | null): void {
  const mood = moodForRegion(id)
  if (import.meta.dev && id !== wantedRegion) console.debug(`[music] region ${id ?? '-'} → mood ${mood}`)
  wantedRegion = id
  wantedMood = mood
  const e = engine
  if (!e) {
    heardRegion = true
    return
  }
  if (!heardRegion) {
    heardRegion = true
    switchMood(e, mood, 1.5)
    return
  }
  if (mood === e.mood) {
    e.pending = null
    return
  }
  if (e.pending !== mood) {
    e.pending = mood
    e.pendingSince = e.ctx.currentTime
  }
}

/** The mood the music is playing, or would play if it were on. */
export function musicMood(): MusicMood {
  return engine?.mood ?? wantedMood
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

/** Start the soundtrack on a running context; a no-op if it is already playing. */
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
  const calm = ctx.createGain()
  calm.gain.value = 1
  calm.connect(out)
  const battle = ctx.createGain()
  battle.gain.value = 0.0001
  battle.connect(out)
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const e: Engine = {
    ctx,
    out,
    waves: { pulse25: pulseWave(ctx, 0.25), pulse50: pulseWave(ctx, 0.5), pulse125: pulseWave(ctx, 0.125) },
    noise,
    battle,
    calm,
    combat: false,
    timer: 0,
    players: [],
    mood: wantedMood,
    pending: null,
    pendingSince: 0
  }
  engine = e
  // The master fade-in covers the start, so the first mood needs no fade of its own.
  addPlayer(e, wantedMood, ctx.currentTime + 0.15, 0)
  e.timer = window.setInterval(tick, TICK_MS)
  tick()
}

/** Fade the soundtrack out and stop scheduling. */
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

/** Test hook: run one scheduler pass by hand (the browser runs it on a timer). */
export function _tickMusicForTest(): void {
  tick()
}

/** Test hook: how many moods are sounding, and which. */
export function _musicPlayersForTest(): { mood: MusicMood; fading: boolean }[] {
  return engine ? engine.players.map((p) => ({ mood: p.mood, fading: p.endAt !== Infinity })) : []
}

// Dev-only probe so automated checks can ask what the soundtrack is doing.
if (import.meta.dev && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__pwMusic = (): string => {
    const e = engine
    const where = `mood ${musicMood()} region ${wantedRegion ?? '-'}`
    if (!e) return `stopped · ${where}`
    const voices = e.players.map((p) => `${p.mood}${p.endAt === Infinity ? '' : '↓'}`).join('+')
    return `playing ${voices} · ${where}${e.pending ? ` (pending ${e.pending})` : ''} · ctx ${e.ctx.state}`
  }
}
