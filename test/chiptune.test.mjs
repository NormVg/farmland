import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { MOODS, REGION_MOOD, generatedBar, moodForRegion } from '../app/utils/chiptune-moods.ts'

/* A silent stand-in for Web Audio: enough surface for the scheduler, and a
 * count of every note it is asked to play. */
let notes = 0
class Param {
  constructor (v = 0) { this.value = v }
  setValueAtTime (v) { this.value = v; return this }
  exponentialRampToValueAtTime (v) { this.value = v; return this }
  cancelScheduledValues () { return this }
}
class FakeNode {
  connect (n) { return n }
  disconnect () {}
}
class FakeContext {
  constructor () {
    this.currentTime = 0
    this.state = 'running'
    this.sampleRate = 8000
    this.destination = new FakeNode()
  }
  createGain () { const n = new FakeNode(); n.gain = new Param(1); return n }
  createOscillator () {
    const n = new FakeNode()
    n.frequency = new Param(440)
    n.setPeriodicWave = () => {}
    n.start = () => { notes++ }
    n.stop = () => {}
    return n
  }
  createBiquadFilter () { const n = new FakeNode(); n.frequency = new Param(1000); return n }
  createDelay () { const n = new FakeNode(); n.delayTime = new Param(0); return n }
  createBufferSource () { const n = new FakeNode(); n.start = () => { notes++ }; n.stop = () => {}; return n }
  createBuffer (_c, len) { return { getChannelData: () => new Float32Array(len) } }
  createPeriodicWave () { return {} }
}
globalThis.window = { setInterval: () => 1, clearInterval: () => {}, setTimeout: () => 1 }

const regionData = JSON.parse(readFileSync(new URL('../app/utils/world-regions.json', import.meta.url), 'utf8'))

test('every region has a mood, including the vast lands', () => {
  for (const region of regionData.regions) {
    assert.ok(REGION_MOOD[region.id], `${region.id} needs a music mood`)
  }
  for (const id of ['frostfjord', 'aurora-tundra', 'sunscorch-savanna', 'redrock-canyons', 'port-saltmere', 'mangrove-bayou',
    'corsair-isles', 'whalesong-sea', 'heatherfell-moors', 'sunken-kingdom', 'fogbound-isles', 'coral-atolls', 'emerald-isle', 'crystal-isle']) {
    assert.ok(REGION_MOOD[id], `${id} needs a music mood`)
  }
  assert.equal(moodForRegion('frostfjord'), 'snow')
  assert.equal(moodForRegion('port-saltmere'), 'city')
  assert.equal(moodForRegion('no-such-place'), 'meadow')
  assert.equal(moodForRegion(null), 'meadow')
})

test('every mood is well formed and its tunes fill their bars exactly', () => {
  for (const [name, def] of Object.entries(MOODS)) {
    for (const chord of def.chords) assert.ok(def.tones[chord], `${name} is missing the notes of ${chord}`)
    for (const cell of def.rhythms) assert.equal(cell.reduce((a, b) => a + b, 0), def.beats, `${name} has a rhythm cell that misses the bar`)
    if (def.arp) assert.equal(def.arp.pattern.length, def.beats * def.arp.sub, `${name}'s arp should fill the bar`)
    for (let bar = 0; bar < def.chords.length * 2; bar++) {
      const tune = generatedBar(def, bar)
      assert.equal(tune.reduce((a, [, n]) => a + n, 0), def.beats, `${name} bar ${bar} should fill ${def.beats} eighths`)
      for (const [pitch] of tune) if (pitch) assert.match(pitch, /^[A-G][#b]?\d$/)
    }
    // A loop is a loop: the same bar always plays the same tune.
    assert.deepEqual(generatedBar(def, 3), generatedBar(def, 3))
  }
})

test('the music crossfades between moods, debounced at the borders', async () => {
  const music = await import('../app/utils/chiptune.ts')
  const ctx = new FakeContext()
  music.startMusic(ctx)
  assert.equal(music.isMusicPlaying(), true)
  assert.ok(notes > 0, 'the first bar is scheduled')
  assert.equal(music.musicMood(), 'meadow')

  // The first region heard applies at once, as a short crossfade.
  music.setMusicRegion('golden-dunes')
  assert.equal(music.musicMood(), 'desert')
  assert.deepEqual(music._musicPlayersForTest(), [{ mood: 'meadow', fading: true }, { mood: 'desert', fading: false }])

  // Let it settle; the old mood is let go once its notes ring out.
  for (let t = 0; t < 12; t += 0.05) { ctx.currentTime = t; music._tickMusicForTest() }
  assert.deepEqual(music._musicPlayersForTest(), [{ mood: 'desert', fading: false }])

  // Skirting a border: a brief step into the sea and back changes nothing.
  music.setMusicRegion('sea')
  ctx.currentTime += 1; music._tickMusicForTest()
  music.setMusicRegion('golden-dunes')
  ctx.currentTime += 3; music._tickMusicForTest()
  assert.equal(music.musicMood(), 'desert')
  assert.equal(music._musicPlayersForTest().length, 1)

  // Staying in the new land: after the debounce, a crossfade.
  music.setMusicRegion('frostfjord')
  ctx.currentTime += 1; music._tickMusicForTest()
  assert.equal(music.musicMood(), 'desert', 'still waiting out the debounce')
  ctx.currentTime += 2; music._tickMusicForTest()
  assert.equal(music.musicMood(), 'snow')
  assert.deepEqual(music._musicPlayersForTest(), [{ mood: 'desert', fading: true }, { mood: 'snow', fading: false }])

  // Both moods keep their own clocks through the fade and nothing throws.
  const before = notes
  for (let i = 0; i < 40; i++) { ctx.currentTime += 0.05; music._tickMusicForTest() }
  assert.ok(notes > before)

  // Fights still swell over whatever mood plays.
  music.setMusicCombat(true)
  for (let i = 0; i < 20; i++) { ctx.currentTime += 0.05; music._tickMusicForTest() }
  music.setMusicCombat(false)

  // Rapid hops never pile up more than three moods at once.
  for (const id of ['sea', 'hearthwick', 'elderwood', 'haunted-deep', 'mangrove-bayou']) {
    music.setMusicRegion(id)
    ctx.currentTime += 2.6; music._tickMusicForTest()
    assert.ok(music._musicPlayersForTest().length <= 3)
  }
  assert.equal(music.musicMood(), 'jungle')

  music.stopMusic(0.1)
  assert.equal(music.isMusicPlaying(), false)
  // With the music off, the land is still remembered for when it comes back.
  music.setMusicRegion('crystal-isle')
  assert.equal(music.musicMood(), 'magic')
})
