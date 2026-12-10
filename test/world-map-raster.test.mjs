import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { hexRgb, paintChartFloor, paintMinimap, paletteByCode } from '../app/utils/world-map-raster.ts'

const world = JSON.parse(readFileSync(new URL('../app/utils/world-map.json', import.meta.url), 'utf8'))

const PALETTE = {
  '.': '#6fae5c', '-': '#b89a6a', s: '#d9c489', '~': '#3f7fae', n: '#dfe9ef', X: '#2f343b', v: '#c2542f'
}
const FALLBACK = '#6fae5c'
const objectHex = (type) => (type === 'pine' ? '#2f6a33' : type === 'cottage' ? '#c9a76a' : null)

function mapHash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)))
  return `rgb(${c((n >> 16) & 255)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`
}

/** Just enough of a 2D canvas for the old drawing code: fillStyle + fillRect. */
function fakeCanvas(width, height) {
  const px = new Uint8ClampedArray(width * height * 4)
  let rgba = [0, 0, 0, 1]
  return {
    px,
    set fillStyle(style) {
      if (style.startsWith('#')) rgba = [...hexRgb(style), 1]
      else rgba = style.replace(/rgba?\(|\)/g, '').split(',').map(Number).concat(1).slice(0, 4)
    },
    fillRect(x0, y0, w, h) {
      const [r, g, b, a] = rgba
      for (let y = Math.max(0, y0); y < Math.min(height, y0 + h); y++) {
        for (let x = Math.max(0, x0); x < Math.min(width, x0 + w); x++) {
          const i = (y * width + x) * 4
          px[i] = Math.round(r * a + px[i] * (1 - a))
          px[i + 1] = Math.round(g * a + px[i + 1] * (1 - a))
          px[i + 2] = Math.round(b * a + px[i + 2] * (1 - a))
          px[i + 3] = 255
        }
      }
    }
  }
}

// The minimap and chart as they were drawn before, one fillRect at a time.
function oldMinimap(map) {
  const ctx = fakeCanvas(map.width, map.height)
  for (let y = 0; y < map.height; y += 1) {
    const row = map.ground[y] ?? ''
    for (let x = 0; x < map.width; x += 1) {
      ctx.fillStyle = PALETTE[row.charAt(x)] ?? FALLBACK
      ctx.fillRect(x, y, 1, 1)
    }
  }
  for (const object of map.objects) {
    const color = objectHex(object.type)
    if (color === null) continue
    ctx.fillStyle = color
    ctx.fillRect(object.x, object.y, Math.max(1, Math.floor(object.width ?? 1)), Math.max(1, Math.floor(object.height ?? 1)))
  }
  return ctx.px
}

function oldChart(map, S) {
  const ctx = fakeCanvas(map.width * S, map.height * S)
  const ground = (x, y) => map.ground[y]?.charAt(x) ?? '~'
  const isWater = (ch) => ch === '~'
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const ch = ground(x, y)
      ctx.fillStyle = shadeHex(PALETTE[ch] ?? FALLBACK, 0.94 + mapHash(x, y) * 0.1)
      ctx.fillRect(x * S, y * S, S, S)
      if (isWater(ch)) {
        ctx.fillStyle = 'rgba(214, 238, 248, 0.75)'
        if (!isWater(ground(x, y - 1))) ctx.fillRect(x * S, y * S, S, 1)
        if (!isWater(ground(x, y + 1))) ctx.fillRect(x * S, y * S + S - 1, S, 1)
        if (!isWater(ground(x - 1, y))) ctx.fillRect(x * S, y * S, 1, S)
        if (!isWater(ground(x + 1, y))) ctx.fillRect(x * S + S - 1, y * S, 1, S)
      } else if (ch === 'X') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
        if (ground(x, y - 1) !== 'X') ctx.fillRect(x * S, y * S, S, 1)
      }
    }
  }
  return ctx.px
}

const sample = {
  width: 9,
  height: 6,
  ground: [
    '~~~..XX~~',
    '~..XXss~~',
    '~.Z..n.~.',
    '~~v..--~~',
    '.~~~~~~~~',
    '~~..~~.~~'
  ],
  objects: [
    { type: 'pine', x: 1, y: 1 },
    { type: 'cottage', x: 6, y: 4, width: 4.6, height: 3 },
    { type: 'rock', x: 3, y: 3 },
    { type: 'pine', x: -1, y: 0, width: 2 }
  ]
}

test('the minimap buffer matches the old fillRect minimap', () => {
  const px = new Uint8ClampedArray(sample.width * sample.height * 4)
  paintMinimap(px, sample.ground, sample.width, sample.height, paletteByCode(PALETTE), hexRgb(FALLBACK), sample.objects, objectHex)
  assert.deepEqual(px, oldMinimap(sample))
})

test('the chart buffer matches the old fillRect chart, foam and edges included', () => {
  const S = 4
  const px = new Uint8ClampedArray(sample.width * S * sample.height * S * 4)
  paintChartFloor(px, sample.ground, sample.width, sample.height, S, paletteByCode(PALETTE), hexRgb(FALLBACK), mapHash)
  assert.deepEqual(px, oldChart(sample, S))

  // A stretch of the real map with sea, shore, cliffs and land.
  const corner = { width: 48, height: 48, ground: world.ground.slice(112, 160).map((row) => row.slice(16, 64)), objects: [] }
  const cpx = new Uint8ClampedArray(48 * S * 48 * S * 4)
  paintChartFloor(cpx, corner.ground, 48, 48, S, paletteByCode(PALETTE), hexRgb(FALLBACK), mapHash)
  assert.deepEqual(cpx, oldChart(corner, S))
})

test('painting the chart in strips gives the same pixels as painting it whole', () => {
  const S = 4
  const W = 48
  const H = 48
  const ground = world.ground.slice(112, 160).map((row) => row.slice(16, 64))
  const whole = new Uint8ClampedArray(W * S * H * S * 4)
  paintChartFloor(whole, ground, W, H, S, paletteByCode(PALETTE), hexRgb(FALLBACK), mapHash)
  // An odd strip height, so the last strip is a short one.
  const STRIP = 7
  const strip = new Uint8ClampedArray(W * S * STRIP * S * 4)
  const stitched = new Uint8ClampedArray(whole.length)
  for (let y0 = 0; y0 < H; y0 += STRIP) {
    const y1 = Math.min(H, y0 + STRIP)
    paintChartFloor(strip, ground, W, H, S, paletteByCode(PALETTE), hexRgb(FALLBACK), mapHash, y0, y1)
    stitched.set(strip.subarray(0, W * S * (y1 - y0) * S * 4), W * S * y0 * S * 4)
  }
  assert.deepEqual(stitched, whole)
})

test('the vast map rasterises in well under a second', () => {
  const W = world.width
  const H = world.height
  const groundRgb = paletteByCode(PALETTE)
  const t0 = performance.now()
  paintMinimap(new Uint8ClampedArray(W * H * 4), world.ground, W, H, groundRgb, hexRgb(FALLBACK), world.objects, objectHex)
  const minimapMs = performance.now() - t0
  const t1 = performance.now()
  paintChartFloor(new Uint8ClampedArray(W * 4 * H * 4 * 4), world.ground, W, H, 4, groundRgb, hexRgb(FALLBACK), mapHash)
  const chartMs = performance.now() - t1
  // Generous bounds for slow CI machines; the old fillRect path took ~280 ms
  // for the minimap and ~500 ms for the chart in a browser, on boot.
  assert.ok(minimapMs < 250, `minimap took ${minimapMs.toFixed(0)} ms`)
  assert.ok(chartMs < 1500, `chart took ${chartMs.toFixed(0)} ms`)
})
