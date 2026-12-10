/**
 * Atmosphere: the time of day, light, weather and drifting particles laid
 * over the rendered world.
 *
 * - A day lasts a few real minutes. The world is graded through dawn, day,
 *   golden hour, dusk and night by multiplying a light map over the frame:
 *   ambient color everywhere, brightened back toward white around every
 *   light source (lamps, fires, lava, crystals, lit windows).
 * - Cloud shadows drift slowly across the land by day.
 * - Each region has its own air: snow on the crags, embers over the
 *   volcanoes, petals in the grove, leaves in the woods, fireflies at night.
 * - Showers roll through now and then, darkening the sky with rain.
 *
 * Everything is drawn from cached canvases and a fixed particle pool, so the
 * layer adds a few dozen drawImage calls per frame.
 */
import { hashCoordinates } from '~/utils/world-ground-baker'

/* ------------------------------------------------------------------ */
/* Clock                                                               */
/* ------------------------------------------------------------------ */

/** Real milliseconds per in-game day. */
export const DAY_LENGTH_MS = 8 * 60 * 1000
/** The world wakes at this hour. */
const START_HOUR = 8

export interface Rgb { r: number; g: number; b: number }

export interface SkyState {
  /** Hour of day, 0-24. */
  hour: number
  /** 0 at noon, 1 at deep night: how much the light map matters. */
  darkness: number
  /** Multiply color for the whole frame. */
  ambient: Rgb
}

/** Key colors through the day; the sky lerps between neighbours. */
const SKY_KEYS: ReadonlyArray<{ hour: number; darkness: number; ambient: Rgb }> = [
  { hour: 0, darkness: 1, ambient: { r: 62, g: 74, b: 138 } },
  { hour: 4.5, darkness: 1, ambient: { r: 66, g: 76, b: 140 } },
  { hour: 6, darkness: 0.55, ambient: { r: 182, g: 168, b: 206 } },
  { hour: 7.5, darkness: 0.1, ambient: { r: 255, g: 226, b: 206 } },
  { hour: 9, darkness: 0, ambient: { r: 255, g: 255, b: 255 } },
  { hour: 16, darkness: 0, ambient: { r: 255, g: 252, b: 244 } },
  { hour: 18, darkness: 0.1, ambient: { r: 255, g: 226, b: 192 } },
  { hour: 19.5, darkness: 0.5, ambient: { r: 214, g: 168, b: 196 } },
  { hour: 21, darkness: 1, ambient: { r: 70, g: 78, b: 146 } },
  { hour: 24, darkness: 1, ambient: { r: 62, g: 74, b: 138 } }
]

export function skyAt(hour: number): SkyState {
  const h = ((hour % 24) + 24) % 24
  let i = 0
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1]!.hour <= h) i++
  const a = SKY_KEYS[i]!
  const b = SKY_KEYS[i + 1]!
  const t = (h - a.hour) / Math.max(0.0001, b.hour - a.hour)
  const s = t * t * (3 - 2 * t)
  return {
    hour: h,
    darkness: a.darkness + (b.darkness - a.darkness) * s,
    ambient: {
      r: a.ambient.r + (b.ambient.r - a.ambient.r) * s,
      g: a.ambient.g + (b.ambient.g - a.ambient.g) * s,
      b: a.ambient.b + (b.ambient.b - a.ambient.b) * s
    }
  }
}

/** The world clock: real time mapped onto in-game hours, with a settable offset. */
export class WorldClock {
  private offsetMs: number

  constructor(startHour = START_HOUR) {
    this.offsetMs = (startHour / 24) * DAY_LENGTH_MS
  }

  hourAt(now: number): number {
    return (((now + this.offsetMs) / DAY_LENGTH_MS) * 24) % 24
  }

  /** Jump the clock so `now` reads as `hour`. */
  setHour(now: number, hour: number): void {
    this.offsetMs = (hour / 24) * DAY_LENGTH_MS - now
  }
}

/** "8:40 am" style label for an hour value. */
export function formatHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.floor((hour - h) * 6) * 10
  const suffix = h < 12 ? 'am' : 'pm'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${m.toString().padStart(2, '0')} ${suffix}`
}

/* ------------------------------------------------------------------ */
/* Lights                                                              */
/* ------------------------------------------------------------------ */

export interface LightSpec {
  /** Glow color. */
  color: string
  /** Radius in tiles. */
  radius: number
  /** Height of the light above the feet, as a fraction of the sprite height. */
  lift: number
  /** Fire flickers; steady lights do not. */
  flicker?: boolean
  /** Lit windows only glow once it gets dark. */
  windows?: boolean
}

const FIRE = '#ff8a30'
const WARM = '#ffb45e'
const WINDOW = '#ffad55'

export const LIGHT_SPECS: Readonly<Record<string, LightSpec>> = {
  lamp: { color: WARM, radius: 3.4, lift: 0.78 },
  stoneLantern: { color: WARM, radius: 2.6, lift: 0.6 },
  hotAirBalloon: { color: FIRE, radius: 2.2, lift: 0.45, flicker: true },
  campfire: { color: FIRE, radius: 4.2, lift: 0.3, flicker: true },
  homeKitchen: { color: FIRE, radius: 4.6, lift: 0.3, flicker: true },
  brazier: { color: FIRE, radius: 3.6, lift: 0.75, flicker: true },
  fireVent: { color: '#ff6a28', radius: 2.6, lift: 0.4, flicker: true },
  emberVent: { color: '#ff6a28', radius: 2.4, lift: 0.4, flicker: true },
  lavaPool: { color: '#ff5a1a', radius: 4.5, lift: 0.4, flicker: true },
  lavaFall: { color: '#ff5a1a', radius: 4.5, lift: 0.5, flicker: true },
  volcanoMassif: { color: '#ff5a1a', radius: 7, lift: 0.85, flicker: true },
  volcanoCone: { color: '#ff5a1a', radius: 5, lift: 0.85, flicker: true },
  emberGlass: { color: '#ff7a48', radius: 1.4, lift: 0.4 },
  dragonDenBig: { color: '#ff7a28', radius: 4, lift: 0.3, flicker: true },
  phoenix: { color: '#ffb040', radius: 3.4, lift: 0.5, flicker: true },
  hoard: { color: '#ffd968', radius: 2, lift: 0.4 },
  crystalCluster: { color: '#8fd4ff', radius: 2.2, lift: 0.5 },
  crystalSpire: { color: '#b49cff', radius: 3.4, lift: 0.6 },
  crystalSpireMinor: { color: '#b49cff', radius: 2.4, lift: 0.6 },
  starShard: { color: '#fff1a8', radius: 1.6, lift: 0.5 },
  gemVein: { color: '#7fdcff', radius: 1.3, lift: 0.5 },
  mythrilVein: { color: '#9ff0ff', radius: 1.6, lift: 0.5 },
  runeStone: { color: '#7fb8ff', radius: 1.5, lift: 0.6 },
  glowCoral: { color: '#ff8fd2', radius: 1.9, lift: 0.4 },
  moonPetal: { color: '#c4e6ff', radius: 1.3, lift: 0.3 },
  magicMushroom: { color: '#c06cff', radius: 1.6, lift: 0.4 },
  willOWisp: { color: '#8ff0ff', radius: 2.6, lift: 0.5, flicker: true },
  firefly: { color: '#e4ff80', radius: 1.3, lift: 0.5, flicker: true },
  potionPot: { color: '#7dff94', radius: 1.9, lift: 0.5, flicker: true },
  witchWell: { color: '#6dffa4', radius: 2.6, lift: 0.5 },
  spellBook: { color: '#a3c2ff', radius: 1.3, lift: 0.5 },
  iceCave: { color: '#a0e2ff', radius: 2.4, lift: 0.3 },
  floatingIsland: { color: '#c8b4ff', radius: 2.4, lift: 0.4 },
  lighthouse: { color: '#fff2c4', radius: 6, lift: 0.88 },
  wizardTower: { color: '#c3a6ff', radius: 3, lift: 0.7, windows: true },
  cottage: { color: WINDOW, radius: 2.8, lift: 0.4, windows: true },
  house: { color: WINDOW, radius: 2.8, lift: 0.4, windows: true },
  store: { color: WINDOW, radius: 3, lift: 0.35, windows: true },
  hut: { color: WINDOW, radius: 2.2, lift: 0.4, windows: true },
  teaHouse: { color: WINDOW, radius: 3, lift: 0.4, windows: true },
  chapel: { color: WINDOW, radius: 3, lift: 0.4, windows: true },
  stable: { color: WINDOW, radius: 2.4, lift: 0.4, windows: true },
  barn: { color: WINDOW, radius: 2.6, lift: 0.4, windows: true },
  keep: { color: WINDOW, radius: 3.6, lift: 0.5, windows: true },
  gatehouse: { color: FIRE, radius: 3, lift: 0.4, windows: true },
  witchHouse: { color: '#8cff8a', radius: 3, lift: 0.4, windows: true },
  hauntedHouse: { color: '#b48cff', radius: 3, lift: 0.4, windows: true }
}

/** A light placed in the world, in world pixels. */
export interface WorldLight {
  x: number
  y: number
  spec: LightSpec
  /** Stable per-light phase for flicker. */
  seed: number
}

/* ------------------------------------------------------------------ */
/* Regions                                                             */
/* ------------------------------------------------------------------ */

export interface RegionBox {
  id: string
  label: string
  biome: string
  x0: number
  y0: number
  x1: number
  y1: number
}

type ParticleKind = 'snow' | 'ember' | 'ash' | 'petal' | 'leaf' | 'firefly' | 'mote' | 'sand' | 'rain'

/** What the air carries in each region, as particle kinds with densities. */
const REGION_AIR: Readonly<Record<string, ReadonlyArray<readonly [ParticleKind, number]>>> = {
  'old-peaks': [['snow', 0.25]],
  'frozen-crags': [['snow', 1]],
  'dragons-reach': [['ash', 0.3], ['ember', 0.2]],
  'old-forest': [['leaf', 0.45], ['firefly', 0.6]],
  'high-vale': [['leaf', 0.15], ['firefly', 0.5]],
  'castle-hill': [['leaf', 0.08]],
  'haunted-deep': [['mote', 0.7], ['firefly', 0.3]],
  'blossom-grove': [['petal', 0.9], ['firefly', 0.4]],
  'golden-dunes': [['sand', 0.6]],
  'sunken-ruins': [['mote', 0.2]],
  'cinder-crown': [['ember', 0.8], ['ash', 0.6]],
  'windward-cliffs': [['leaf', 0.1]],
  'sunspire-reach': [['mote', 0.5]],
  'ember-reaches': [['ember', 0.9], ['ash', 0.5]],
  elderwood: [['mote', 0.8], ['leaf', 0.3], ['firefly', 0.6]],
  'golem-wastes': [['sand', 0.3]],
  'coral-coast': [['mote', 0.15]],
  'starfall-highlands': [['firefly', 0.7], ['mote', 0.25]],
  'cloudwool-downs': [['leaf', 0.12], ['petal', 0.1]],
  'mistwillow-marsh': [['firefly', 1], ['mote', 0.35]],
  applewood: [['leaf', 0.3], ['petal', 0.25], ['firefly', 0.3]],
  'sakura-terraces': [['petal', 1.1], ['firefly', 0.3]],
  'gullwing-coast': [['mote', 0.1]],
  'seashell-isles': [['mote', 0.12]],
  'emberleaf-hollow': [['leaf', 1.2]],
  'lavendale': [['petal', 0.35], ['mote', 0.15]],
  'mistbamboo-vale': [['leaf', 0.3], ['firefly', 0.35]],
  'glowcap-hollow': [['firefly', 1], ['mote', 0.3]],
  'turquoise-lagoon': [['mote', 0.12]],
  frostfjord: [['snow', 0.9]],
  'aurora-tundra': [['snow', 1.1], ['mote', 0.15]],
  'sunscorch-savanna': [['sand', 0.25], ['leaf', 0.08]],
  'redrock-canyons': [['sand', 0.55]],
  'port-saltmere': [['mote', 0.12]],
  'mangrove-bayou': [['firefly', 1.1], ['mote', 0.4]],
  'corsair-isles': [['mote', 0.1]],
  'whalesong-sea': [['mote', 0.1]],
  'heatherfell-moors': [['petal', 0.12], ['mote', 0.3]],
  'sunken-kingdom': [['mote', 0.25]],
  'fogbound-isles': [['mote', 1], ['firefly', 0.25]],
  'coral-atolls': [['mote', 0.12]],
  'emerald-isle': [['firefly', 0.8], ['leaf', 0.3]],
  'crystal-isle': [['mote', 0.7]]
}

/** Regions where showers can fall (the desert and volcanoes stay dry). */
const RAINY: ReadonlySet<string> = new Set([
  'old-forest', 'high-vale', 'castle-hill', 'haunted-deep', 'blossom-grove',
  'sunken-ruins', 'windward-cliffs', 'elderwood', 'coral-coast', 'sea', 'serpent-deep', 'rim-ocean',
  'cloudwool-downs', 'mistwillow-marsh', 'applewood', 'sakura-terraces', 'gullwing-coast',
  'emberleaf-hollow', 'lavendale', 'mistbamboo-vale', 'glowcap-hollow',
  'port-saltmere', 'mangrove-bayou', 'heatherfell-moors', 'emerald-isle', 'fogbound-isles',
  'corsair-isles', 'whalesong-sea', 'coral-atolls', 'sunken-kingdom'
])

/* ------------------------------------------------------------------ */
/* Particles                                                           */
/* ------------------------------------------------------------------ */

interface Particle {
  kind: ParticleKind
  /** World position (px). */
  x: number
  y: number
  vx: number
  vy: number
  /** Remaining life in ms; -1 when the slot is free. */
  life: number
  maxLife: number
  seed: number
  size: number
}

const MAX_PARTICLES = 220
const RAIN_DROPS = 140

/* ------------------------------------------------------------------ */
/* Weather                                                             */
/* ------------------------------------------------------------------ */

/** 0 = clear, 1 = full shower. Smoothly eased in and out. */
interface Weather {
  rain: number
  target: number
  nextChangeAt: number
}

export interface AtmosphereFrame {
  now: number
  camX: number
  camY: number
  sky: SkyState
  regionId: string | null
  /** Player feet in world px, for the lantern glow. */
  playerX: number
  playerY: number
  lights: readonly WorldLight[]
  /** Lava ground tiles in view (tile coords), which glow at night. */
  lavaTiles: ReadonlyArray<readonly [number, number]>
  reducedMotion: boolean
}

export class Atmosphere {
  private viewW: number
  private viewH: number
  private readonly tile: number
  private lightCanvas: HTMLCanvasElement | null = null
  private lightCtx: CanvasRenderingContext2D | null = null
  private readonly glowCache = new Map<string, HTMLCanvasElement>()
  private cloudCanvas: HTMLCanvasElement | null = null
  private readonly particles: Particle[] = []
  private readonly rain: Particle[] = []
  private lastNow = 0
  private readonly spawnCarry = new Map<string, number>()
  private readonly weather: Weather = { rain: 0, target: 0, nextChangeAt: 90_000 }
  private seedCounter = 1

  constructor(viewW: number, viewH: number, tileSize: number) {
    this.viewW = viewW
    this.viewH = viewH
    this.tile = tileSize
  }

  /** Follow a viewport resize; the light map is rebuilt at the new size. */
  resize(viewW: number, viewH: number): void {
    this.viewW = viewW
    this.viewH = viewH
    this.lightCanvas = null
    this.lightCtx = null
  }

  /** Force a shower on or off (debug and URL control). */
  setRain(on: boolean, now: number): void {
    this.weather.target = on ? 1 : 0
    this.weather.rain = on ? 1 : 0
    this.weather.nextChangeAt = now + 120_000
  }

  /** Current shower strength, 0-1, for the sound layer. */
  rainLevel(): number {
    return this.weather.rain
  }

  /* ---------------------------- frame ---------------------------- */

  /** Advance particles and weather; call once per frame before drawing. */
  update(frame: AtmosphereFrame): void {
    const dt = Math.min(50, Math.max(0, frame.now - (this.lastNow || frame.now)))
    this.lastNow = frame.now
    this.updateWeather(frame, dt)
    if (!frame.reducedMotion) {
      this.updateParticles(frame, dt)
      this.updateRain(frame, dt)
    }
  }

  /** Cloud shadows: soft dark shapes drifting over the land by day. */
  drawCloudShadows(ctx: CanvasRenderingContext2D, frame: AtmosphereFrame): void {
    const strength = (1 - frame.sky.darkness) * (0.16 + this.weather.rain * 0.1)
    if (strength <= 0.01) return
    const cloud = this.ensureClouds()
    if (!cloud) return
    const scale = 6
    const size = cloud.width * scale
    // Clouds drift east-southeast; their shadow is fixed to the ground, so it
    // scrolls with the camera exactly like the world does.
    const driftX = (frame.now * 0.012) % size
    const driftY = (frame.now * 0.004) % size
    const ox = -((((frame.camX - driftX) % size) + size) % size)
    const oy = -((((frame.camY - driftY) % size) + size) % size)
    ctx.save()
    ctx.globalAlpha = strength
    ctx.globalCompositeOperation = 'multiply'
    ctx.imageSmoothingEnabled = true
    for (let y = oy; y < this.viewH; y += size) {
      for (let x = ox; x < this.viewW; x += size) {
        ctx.drawImage(cloud, x, y, size, size)
      }
    }
    ctx.restore()
  }

  /** The light map: ambient grade multiplied over the frame, lit around sources. */
  drawLighting(ctx: CanvasRenderingContext2D, frame: AtmosphereFrame): void {
    const { sky } = frame
    const gloom = this.weather.rain * 0.22
    const ambient = {
      r: sky.ambient.r * (1 - gloom),
      g: sky.ambient.g * (1 - gloom),
      b: sky.ambient.b * (1 - gloom * 0.6)
    }
    // Broad daylight with no rain needs no light map at all.
    if (ambient.r > 252 && ambient.g > 252 && ambient.b > 252) return
    const lightCtx = this.ensureLightCanvas()
    if (!lightCtx || !this.lightCanvas) return
    lightCtx.globalCompositeOperation = 'source-over'
    lightCtx.fillStyle = `rgb(${ambient.r | 0}, ${ambient.g | 0}, ${ambient.b | 0})`
    lightCtx.fillRect(0, 0, this.viewW, this.viewH)

    const reach = Math.max(sky.darkness, gloom * 1.5)
    if (reach > 0.02) {
      lightCtx.globalCompositeOperation = 'lighter'
      for (const light of frame.lights) {
        const spec = light.spec
        let intensity = reach
        if (spec.windows) intensity = Math.max(0, (sky.darkness - 0.25) / 0.75)
        if (intensity <= 0.01) continue
        if (spec.flicker && !frame.reducedMotion) {
          const t = frame.now * 0.001 + light.seed * 0.37
          intensity *= 0.86 + 0.08 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 23.7 + light.seed)
        }
        this.drawGlow(lightCtx, light.x - frame.camX, light.y - frame.camY, spec.radius * this.tile, spec.color, intensity)
      }
      // Lava ground glows on its own.
      for (const [tx, ty] of frame.lavaTiles) {
        this.drawGlow(lightCtx, (tx + 0.5) * this.tile - frame.camX, (ty + 0.5) * this.tile - frame.camY, this.tile * 1.8, '#ff5a1a', reach * 0.55)
      }
      // A small lantern travels with the player at night.
      this.drawGlow(lightCtx, frame.playerX - frame.camX, frame.playerY - frame.camY - this.tile * 0.4, this.tile * 3.4, '#ffe2b0', reach * 0.6)
    }

    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(this.lightCanvas, 0, 0)
    ctx.restore()

    // Emissive cores: the lights themselves read as bright, not merely un-dark.
    if (reach > 0.05) {
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'lighter'
      for (const light of frame.lights) {
        const spec = light.spec
        let intensity = reach * 0.22
        if (spec.windows) intensity = Math.max(0, (sky.darkness - 0.25) / 0.75) * 0.2
        if (intensity <= 0.01) continue
        this.drawGlow(ctx, light.x - frame.camX, light.y - frame.camY, Math.min(spec.radius, 2) * this.tile * 0.35, spec.color, intensity)
      }
      ctx.restore()
    }
  }

  /** Air particles and rain, over the lit frame. */
  drawParticles(ctx: CanvasRenderingContext2D, frame: AtmosphereFrame): void {
    if (frame.reducedMotion) return
    const night = frame.sky.darkness
    const px = Math.max(2, Math.round(this.tile / 16))
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    for (const p of this.particles) {
      if (p.life < 0) continue
      const sx = Math.round(p.x - frame.camX)
      const sy = Math.round(p.y - frame.camY)
      if (sx < -8 || sy < -8 || sx > this.viewW + 8 || sy > this.viewH + 8) continue
      const fade = Math.min(1, p.life / 600, (p.maxLife - p.life) / 400)
      switch (p.kind) {
        case 'snow':
          ctx.globalAlpha = 0.9 * fade
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(sx, sy, p.size * px, p.size * px)
          break
        case 'ash':
          ctx.globalAlpha = 0.55 * fade
          ctx.fillStyle = '#8d8781'
          ctx.fillRect(sx, sy, px, px)
          break
        case 'ember': {
          const flick = 0.6 + 0.4 * Math.sin(frame.now * 0.02 + p.seed)
          ctx.globalAlpha = fade * flick
          ctx.globalCompositeOperation = 'lighter'
          ctx.fillStyle = p.seed % 3 === 0 ? '#ffd27a' : '#ff7a2a'
          ctx.fillRect(sx, sy, px, px)
          ctx.globalCompositeOperation = 'source-over'
          break
        }
        case 'petal':
          ctx.globalAlpha = 0.9 * fade
          ctx.fillStyle = p.seed % 2 === 0 ? '#ffc4dc' : '#ff9cc2'
          ctx.fillRect(sx, sy, px * (1 + (Math.sin(frame.now * 0.006 + p.seed) > 0 ? 1 : 0)), px)
          break
        case 'leaf':
          ctx.globalAlpha = 0.85 * fade
          ctx.fillStyle = ['#6f9a3a', '#a7b34a', '#c98b3a'][p.seed % 3]!
          ctx.fillRect(sx, sy, px * 2, px)
          break
        case 'firefly': {
          // Fireflies only come out after dark, and blink.
          const blink = Math.max(0, Math.sin(frame.now * 0.004 + p.seed * 1.7))
          const alpha = fade * night * blink
          if (alpha < 0.03) break
          ctx.globalCompositeOperation = 'lighter'
          ctx.globalAlpha = alpha * 0.45
          this.drawGlow(ctx, sx, sy, px * 5, '#e4ff80', 1)
          ctx.globalAlpha = alpha
          ctx.fillStyle = '#f4ffb0'
          ctx.fillRect(sx, sy, px, px)
          ctx.globalCompositeOperation = 'source-over'
          break
        }
        case 'mote': {
          const pulse = 0.5 + 0.5 * Math.sin(frame.now * 0.003 + p.seed)
          ctx.globalCompositeOperation = 'lighter'
          ctx.globalAlpha = fade * (0.35 + night * 0.5) * pulse
          ctx.fillStyle = p.seed % 2 === 0 ? '#9ff0ff' : '#d8b4ff'
          ctx.fillRect(sx, sy, px, px)
          ctx.globalCompositeOperation = 'source-over'
          break
        }
        case 'sand':
          ctx.globalAlpha = 0.5 * fade
          ctx.fillStyle = '#e8d29a'
          ctx.fillRect(sx, sy, px * 3, px)
          break
        default:
          break
      }
    }
    // Rain: slanted streaks over everything.
    if (this.weather.rain > 0.02) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = '#cfe2ff'
      ctx.lineWidth = Math.max(1, px / 2)
      ctx.globalAlpha = 0.45 * this.weather.rain
      ctx.beginPath()
      for (const drop of this.rain) {
        if (drop.life < 0) continue
        const sx = drop.x - frame.camX
        const sy = drop.y - frame.camY
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx - drop.vx * 0.03, sy - drop.vy * 0.03)
      }
      ctx.stroke()
      // Splash rings where drops land.
      ctx.globalAlpha = 0.35 * this.weather.rain
      ctx.strokeStyle = '#e4f0ff'
      ctx.beginPath()
      for (const drop of this.rain) {
        if (drop.life < 0 || drop.life > 140) continue
        const r = (1 - drop.life / 140) * px * 3
        const sx = drop.x - frame.camX
        const sy = drop.y - frame.camY
        ctx.moveTo(sx + r, sy)
        ctx.ellipse(sx, sy, r, r * 0.45, 0, 0, Math.PI * 2)
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  /* --------------------------- internals -------------------------- */

  private updateWeather(frame: AtmosphereFrame, dt: number): void {
    const w = this.weather
    const rainy = frame.regionId !== null && RAINY.has(frame.regionId)
    if (frame.now >= w.nextChangeAt) {
      // A shower every few minutes, lasting one to two minutes.
      const roll = (hashCoordinates(Math.floor(frame.now / 1000), 7, 0x7a1) % 1000) / 1000
      if (w.target > 0) {
        w.target = 0
        w.nextChangeAt = frame.now + 150_000 + roll * 180_000
      } else {
        w.target = 1
        w.nextChangeAt = frame.now + 60_000 + roll * 60_000
      }
    }
    const goal = rainy ? w.target : 0
    const rate = dt / 6000
    w.rain += Math.max(-rate, Math.min(rate, goal - w.rain))
  }

  private freeSlot(pool: Particle[], limit: number): Particle | null {
    for (const p of pool) if (p.life < 0) return p
    if (pool.length >= limit) return null
    const p: Particle = { kind: 'snow', x: 0, y: 0, vx: 0, vy: 0, life: -1, maxLife: 1, seed: 0, size: 1 }
    pool.push(p)
    return p
  }

  private updateParticles(frame: AtmosphereFrame, dt: number): void {
    const air = (frame.regionId && REGION_AIR[frame.regionId]) || []
    const seconds = dt / 1000
    for (const p of this.particles) {
      if (p.life < 0) continue
      p.life -= dt
      if (p.life <= 0) { p.life = -1; continue }
      const t = frame.now * 0.001 + p.seed
      switch (p.kind) {
        case 'snow':
          p.x += (p.vx + Math.sin(t * 1.3) * 8) * seconds
          p.y += p.vy * seconds
          break
        case 'leaf':
        case 'petal':
          p.x += (p.vx + Math.sin(t * 1.7) * 14) * seconds
          p.y += (p.vy + Math.cos(t * 2.3) * 6) * seconds
          break
        case 'firefly':
        case 'mote':
          p.x += (Math.sin(t * 0.9) * 10 + Math.sin(t * 2.1) * 4) * seconds
          p.y += (Math.cos(t * 0.7) * 8 + p.vy) * seconds
          break
        default:
          p.x += p.vx * seconds
          p.y += p.vy * seconds
      }
    }
    // Spawn to match the region's densities, around and just above the view.
    for (const [kind, density] of air) {
      if (kind === 'firefly' && frame.sky.darkness < 0.3) continue
      let carry = (this.spawnCarry.get(kind) ?? 0) + density * dt * 0.012
      while (carry >= 1) {
        carry -= 1
        const p = this.freeSlot(this.particles, MAX_PARTICLES)
        if (!p) break
        this.spawn(p, kind, frame)
      }
      this.spawnCarry.set(kind, carry)
    }
  }

  private spawn(p: Particle, kind: ParticleKind, frame: AtmosphereFrame): void {
    const seed = this.seedCounter++
    const r1 = (hashCoordinates(seed, 1, 0x51) % 10000) / 10000
    const r2 = (hashCoordinates(seed, 2, 0x51) % 10000) / 10000
    const r3 = (hashCoordinates(seed, 3, 0x51) % 10000) / 10000
    p.kind = kind
    p.seed = seed
    p.size = 1
    p.x = frame.camX - 40 + r1 * (this.viewW + 80)
    p.y = frame.camY - 20 + r2 * (this.viewH + 40)
    const falling = kind === 'snow' || kind === 'leaf' || kind === 'petal' || kind === 'ash'
    if (falling && r3 < 0.6) p.y = frame.camY - 10 - r2 * 30
    switch (kind) {
      case 'snow':
        p.vx = -6 + r3 * 12
        p.vy = 24 + r3 * 26
        p.size = r3 < 0.3 ? 2 : 1
        p.maxLife = 9000
        break
      case 'ash':
        p.vx = 8 + r3 * 10
        p.vy = 10 + r3 * 12
        p.maxLife = 8000
        break
      case 'ember':
        p.y = frame.camY + this.viewH * (0.3 + r2 * 0.8)
        p.vx = -6 + r3 * 12
        p.vy = -(26 + r3 * 30)
        p.maxLife = 3500 + r3 * 2500
        break
      case 'petal':
        p.vx = 14 + r3 * 14
        p.vy = 16 + r3 * 10
        p.maxLife = 9000
        break
      case 'leaf':
        p.vx = 10 + r3 * 12
        p.vy = 18 + r3 * 12
        p.maxLife = 8000
        break
      case 'firefly':
        p.vx = 0
        p.vy = -2 + r3 * 4
        p.maxLife = 6000 + r3 * 5000
        break
      case 'mote':
        p.vx = 0
        p.vy = -4 - r3 * 4
        p.maxLife = 5000 + r3 * 4000
        break
      case 'sand':
        p.x = frame.camX - 20 - r1 * 40
        p.vx = 90 + r3 * 60
        p.vy = 4 + r3 * 6
        p.maxLife = 6000
        break
      default:
        p.vx = 0
        p.vy = 0
        p.maxLife = 2000
    }
    p.life = p.maxLife
  }

  private updateRain(frame: AtmosphereFrame, dt: number): void {
    const want = Math.round(RAIN_DROPS * this.weather.rain)
    let alive = 0
    for (const drop of this.rain) {
      if (drop.life < 0) continue
      drop.life -= dt
      if (drop.life <= 0) { drop.life = -1; continue }
      // Falling until the last 140ms, which plays the splash ring in place.
      if (drop.life > 140) {
        drop.x += drop.vx * dt / 1000
        drop.y += drop.vy * dt / 1000
      }
      alive++
    }
    while (alive < want) {
      const drop = this.freeSlot(this.rain, RAIN_DROPS)
      if (!drop) break
      const seed = this.seedCounter++
      const r1 = (hashCoordinates(seed, 1, 0x9a) % 10000) / 10000
      const r2 = (hashCoordinates(seed, 2, 0x9a) % 10000) / 10000
      drop.kind = 'rain'
      drop.seed = seed
      drop.x = frame.camX + r1 * (this.viewW + 60)
      drop.y = frame.camY + r2 * this.viewH - 60
      drop.vx = -90
      drop.vy = 520
      drop.maxLife = 260 + r2 * 360
      drop.life = drop.maxLife
      alive++
    }
  }

  private ensureLightCanvas(): CanvasRenderingContext2D | null {
    if (this.lightCtx) return this.lightCtx
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = this.viewW
    canvas.height = this.viewH
    this.lightCanvas = canvas
    this.lightCtx = canvas.getContext('2d')
    return this.lightCtx
  }

  /** A soft round glow of `color`, cached per color as a 64px sprite. */
  private drawGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
    intensity: number
  ): void {
    if (radius <= 0 || intensity <= 0) return
    if (x < -radius || y < -radius || x > this.viewW + radius || y > this.viewH + radius) return
    let sprite = this.glowCache.get(color)
    if (!sprite) {
      sprite = document.createElement('canvas')
      sprite.width = 64
      sprite.height = 64
      const g = sprite.getContext('2d')
      if (!g) return
      const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      gradient.addColorStop(0, color)
      gradient.addColorStop(0.35, `${color}b0`)
      gradient.addColorStop(0.7, `${color}38`)
      gradient.addColorStop(1, `${color}00`)
      g.fillStyle = gradient
      g.fillRect(0, 0, 64, 64)
      this.glowCache.set(color, sprite)
    }
    const previous = ctx.globalAlpha
    ctx.globalAlpha = previous * Math.min(1, intensity)
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2)
    ctx.globalAlpha = previous
  }

  /** A tileable soft cloud mask, built once at low resolution. */
  private ensureClouds(): HTMLCanvasElement | null {
    if (this.cloudCanvas) return this.cloudCanvas
    if (typeof document === 'undefined') return null
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const g = canvas.getContext('2d')
    if (!g) return null
    const image = g.createImageData(size, size)
    const period = 8
    // Periodic value noise: sample a torus so the mask tiles seamlessly.
    const periodic = (x: number, y: number, p: number, seed: number): number => {
      const ix = Math.floor(x)
      const iy = Math.floor(y)
      const fx = x - ix
      const fy = y - iy
      const u = fx * fx * (3 - 2 * fx)
      const v = fy * fy * (3 - 2 * fy)
      const at = (a: number, b: number): number =>
        hashCoordinates(((a % p) + p) % p, ((b % p) + p) % p, seed) / 2147483648 - 1
      const a = at(ix, iy)
      const b = at(ix + 1, iy)
      const c = at(ix, iy + 1)
      const d = at(ix + 1, iy + 1)
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * period
        const ny = (y / size) * period
        const n = periodic(nx, ny, period, 3) * 0.65 + periodic(nx * 2, ny * 2, period * 2, 5) * 0.35
        // Keep only the thick parts: separate clouds with clear sky between.
        const density = Math.max(0, Math.min(1, (n - 0.05) * 2.4))
        const shade = 255 - density * 255
        const i = (y * size + x) * 4
        image.data[i] = shade * 0.85 + 30
        image.data[i + 1] = shade * 0.88 + 30
        image.data[i + 2] = shade * 0.95 + 40
        image.data[i + 3] = 255
      }
    }
    g.putImageData(image, 0, 0)
    this.cloudCanvas = canvas
    return canvas
  }
}

/** Which region a tile sits in, or null. */
export function regionAt(regions: readonly RegionBox[], tx: number, ty: number): RegionBox | null {
  for (const region of regions) {
    if (tx >= region.x0 && tx <= region.x1 && ty >= region.y0 && ty <= region.y1) return region
  }
  return null
}

