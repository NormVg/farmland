/**
 * Grand ships and harbour gear for Saltmere's waterfront: a towering
 * three-decker man-o'-war, a tall merchant carrack, a timber treadwheel
 * crane, tarred pier pilings, stacked cargo and iron quay lamps.
 */
import { Paint, mix, rampDither, shade, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const HULL_DARK: Ramp = ['#140e0c', '#241914', '#36261c', '#4e3726', '#6c4e34']
const OCHRE: Ramp = ['#5e4214', '#8a6420', '#b88e34', '#dcb858']
const GOLD: Ramp = ['#5a3e0c', '#946a18', '#c89a30', '#eccb62', '#fff0b4']
const RED: Ramp = ['#3e100c', '#6e1e16', '#9c3024', '#c4483a']
const SAIL: Ramp = ['#7c705a', '#a89a7c', '#cec2a2', '#e8dfc4', '#faf5e6']
const SAIL_WORN: Ramp = ['#76684e', '#9e8e6c', '#c2b28c', '#dccfab', '#eee5ca']
const PATCH: Ramp = ['#7a6644', '#a48a5e', '#c6ad7e', '#dcc89a']
const HULL: Ramp = ['#2a160c', '#4a2a16', '#6e4224', '#94603a', '#b8844e']
const TIMBER: Ramp = ['#2a1a0e', '#4a2e18', '#6c4626', '#8e6236', '#ae8250']
const IRON: Ramp = ['#16181c', '#2a2e36', '#444a54', '#6a727e', '#9aa2ae']
const STONE: Ramp = ['#3a3a40', '#56565e', '#74747c', '#96969c']
const ROPE = '#c8a46a'
const RIG = '#2e2218'
const GLASS: Ramp = ['#a86a18', '#e0a030', '#f8d468', '#fff4c0']

/** A one-screen-pixel line at fine resolution: thin rigging that stays crisp. */
function fineLine(p: Paint, x0: number, y0: number, x1: number, y1: number, c: string): void {
  const k = p.res
  const fx0 = x0 * k
  const fy0 = y0 * k
  const fx1 = x1 * k
  const fy1 = y1 * k
  const steps = Math.max(Math.abs(fx1 - fx0), Math.abs(fy1 - fy0), 1)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    p.setFine(fx0 + (fx1 - fx0) * t, fy0 + (fy1 - fy0) * t, c)
  }
}

/**
 * A square sail hanging from a yard and filled with wind: the foot bellies
 * down in the middle, the cloth is lit where it swells and shadowed under
 * the yard and at the leeches, with faint vertical seams.
 */
function squareSail(p: Paint, cx: number, y0: number, w: number, h: number, belly: number, ramp: Ramp, patches = false): void {
  const half = w / 2
  // The yard: a tapered spar with dark tips.
  p.rect(cx - half - 2, y0 - 1, w + 4, 1, TIMBER[1]!)
  p.set(cx - half - 2, y0 - 1, TIMBER[0]!)
  p.set(cx + half + 1, y0 - 1, TIMBER[0]!)
  for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) {
    const u = (x - (cx - half)) / w
    const swell = Math.sin(Math.PI * clamp01(u))
    // Sides draw in a touch at the foot; the middle bellies down.
    const foot = y0 + h + Math.round(swell * belly)
    for (let y = y0; y < foot; y++) {
      const v = (y - y0) / Math.max(1, foot - y0)
      let t = 0.35 + swell * 0.5 - Math.abs(v - 0.45) * 0.35
      if (v < 0.12) t -= 0.3 // shadow under the yard
      if (u < 0.06 || u > 0.94) t -= 0.25 // the leeches turn away
      let c = rampDither(ramp, clamp01(t), x, y)
      // Seams every few pixels, faintly darker.
      if ((x - Math.floor(cx - half)) % 5 === 4 && v > 0.12) c = shade(c, 0.9)
      if (patches && ((x * 7 + y0 * 3) % 23 === 0) && v > 0.3 && v < 0.8) c = rampDither(PATCH, clamp01(t), x, y)
      p.set(x, y, c)
    }
    // A reef band across the sail.
    const reef = y0 + Math.round(h * 0.3)
    if (reef < foot - 1) p.set(x, reef, shade(p.get(x, reef) ?? ramp[2]!, 0.88))
  }
  if (patches) {
    // Two honest patches sewn on, a shade apart from the cloth.
    const px0 = Math.round(cx - half * 0.55)
    p.rect(px0, y0 + Math.round(h * 0.45), 4, 3, (x, y) => rampDither(PATCH, 0.6, x, y))
    p.rect(Math.round(cx + half * 0.25), y0 + Math.round(h * 0.25), 3, 4, (x, y) => rampDither(PATCH, 0.45, x, y))
  }
}

/** A thin pennant streaming downwind, waving between frames. */
function pennant(p: Paint, x: number, y: number, len: number, frame: number, a: string, b: string): void {
  for (let i = 0; i < len; i++) {
    const wave = Math.round(Math.sin(i / 4 + frame * 1.7) * 1.2)
    const thick = i < len * 0.4 ? 2 : 1
    for (let t = 0; t < thick; t++) p.set(x + i, y + wave + t, i % 8 < 4 ? a : b)
  }
}

/* ------------------------------ man-o'-war ------------------------------ */

/** A ship of the line at anchor: two gun decks, gilded stern, three masts under full canvas. */
function manOWar(frame: number): Paint {
  const p = new Paint(176, 150)
  const dy = frame // the whole ship rides a pixel lower on the swell
  const BOW = 18
  const STERN = 170
  // The sheer: the deck line sweeps up toward bow and stern.
  const sheer = (x: number): number => 100 - 9 * ((x - 92) / 76) ** 2 + dy
  const keel = (x: number): number => {
    if (x < 40) return 140 - 30 * ((40 - x) / 22) ** 1.6 + dy
    if (x > 156) return 140 - 20 * ((x - 156) / 14) ** 1.4 + dy
    return 140 + dy
  }
  const deckTop = (x: number): number => {
    // Forecastle, waist, quarterdeck and the towering poop.
    if (x >= 150) return 78 + dy
    if (x >= 128) return 88 + dy
    if (x < 38) return sheer(x) - 4
    return sheer(x)
  }

  // Anchor cable down into the sea from the bow.
  fineLine(p, 28, 112 + dy, 20, 146, '#3a2a1a')

  // The hull, painted column by column so the curves stay true.
  for (let x = BOW; x <= STERN; x++) {
    const top = Math.round(deckTop(x))
    const bottom = Math.round(keel(x))
    if (bottom <= top) continue
    for (let y = top; y < bottom; y++) {
      const s = sheer(x)
      const rel = y - s
      let c: string
      if (y < s - 0.5) {
        // Raised castles: warm panelled timber.
        c = rampDither(HULL_DARK, clamp01(0.7 - (y - top) / 40), x, y)
      } else if ((rel >= 7 && rel < 13) || (rel >= 19 && rel < 25)) {
        // The ochre gun-deck bands, lit along their upper edge.
        const band = rel < 13 ? rel - 7 : rel - 19
        c = rampDither(OCHRE, clamp01(0.85 - band * 0.12 - (x / 600)), x, y)
      } else {
        const v = (y - s) / Math.max(1, bottom - s)
        c = rampDither(HULL_DARK, clamp01(0.75 - v * 0.75 + (x < 30 ? -0.1 : 0)), x, y)
        // Plank seams.
        if (Math.round(rel) % 4 === 3) c = shade(c, 0.82)
      }
      p.set(x, y, c)
    }
    // The waterline: a dark wet band and copper sheathing showing at the swell.
    p.set(x, bottom - 1, '#1e3a34')
    p.set(x, bottom - 2, (x + frame) % 3 === 0 ? '#3a6a5a' : '#2a4a40')
    // Gold wales along the sheer.
    const s = Math.round(sheer(x))
    if (x > 24 && x < 166) {
      p.set(x, s + 5, rampDither(GOLD, 0.55, x, s + 5))
      p.set(x, s + 30, rampDither(GOLD, 0.35, x, s + 30))
    }
    // The top rail, catching the light.
    p.set(x, top, rampDither(GOLD, x > 128 ? 0.75 : 0.45, x, top))
  }

  // Two gun decks of open ports with their red lids raised and muzzles run out.
  for (const deck of [9, 21]) {
    for (let x = 44 + (deck === 21 ? 3 : 0); x < 146; x += 8) {
      const y = Math.round(sheer(x)) + deck
      p.rect(x, y - 3, 4, 2, (xx, yy) => rampDither(RED, 0.6, xx, yy)) // the lid, propped open
      p.set(x, y - 3, RED[0]!)
      p.rect(x, y - 1, 4, 4, RED[1]!) // the port's red lining
      p.rect(x + 1, y, 2, 2, '#0a0a0c') // the dark mouth
      p.set(x + 1, y, IRON[3]!) // a muzzle glint
    }
  }

  // The stern castle: carved, gilded quarter gallery with two rows of lit windows.
  p.rect(150, 78 + dy, 20, 3, (x, y) => rampDither(GOLD, 0.8, x, y))
  for (let row = 0; row < 2; row++) {
    const wy = 84 + row * 10 + dy
    p.rect(151, wy - 1, 18, 7, (x, y) => rampDither(GOLD, 0.35 + ((x + y) % 3) * 0.12, x, y))
    for (let i = 0; i < 4; i++) {
      const wx = 152 + i * 4
      p.rect(wx, wy, 3, 4, (x, y, _u, v) => rampDither(GLASS, clamp01(0.95 - v * 0.6), x, y))
      p.set(wx + 1, wy, '#3a2410') // glazing bar
    }
  }
  // The bulging quarter gallery, crowned with a scroll.
  p.ellipse(160, 108 + dy, 7, 5, (x, y, u, v) => rampDither(GOLD, clamp01(0.6 - v * 0.3 - u * 0.15), x, y))
  p.rect(157, 106 + dy, 2, 3, GLASS[2]!)
  p.rect(161, 106 + dy, 2, 3, GLASS[2]!)
  p.ellipse(168, 76 + dy, 3, 3, (x, y, u, v) => rampDither(GOLD, clamp01(0.8 - v * 0.4), x, y))
  // The great stern lantern.
  p.rect(165, 66 + dy, 4, 6, (x, y, _u, v) => rampDither(GLASS, clamp01(1 - v * 0.5), x, y))
  p.rect(164, 65 + dy, 6, 1, GOLD[1]!)
  p.set(166, 63 + dy, GOLD[2]!)
  p.set(166, 64 + dy, GOLD[1]!)
  // Ensign staff.
  p.line(170, 60 + dy, 170, 78 + dy, TIMBER[1]!)

  // The forecastle rail and a gilded lion figurehead under the bowsprit.
  p.rect(18, 89 + dy, 20, 1, rampDither(GOLD, 0.6, 0, 0))
  p.ellipse(15, 100 + dy, 4, 5, (x, y, u, v) => rampDither(GOLD, clamp01(0.7 - v * 0.35 - u * 0.2), x, y))
  p.set(13, 98 + dy, '#3a2410')
  p.ellipse(13, 104 + dy, 3, 2, (x, y) => rampDither(GOLD, 0.4, x, y))
  // Bowsprit and jib-boom.
  p.line(20, 92 + dy, 2, 74 + dy, TIMBER[2]!, 1.6)
  p.line(8, 80 + dy, 1, 72 + dy, TIMBER[1]!)

  // Masts: fore, main and mizzen, each with its fighting top.
  const masts = [
    { x: 54, top: 16, tiers: [[21, 28, 12], [35, 36, 16], [53, 44, 22]] },
    { x: 94, top: 4, tiers: [[8, 30, 12], [22, 40, 18], [42, 52, 27]] },
    { x: 134, top: 22, tiers: [[26, 24, 12], [40, 32, 18]] }
  ] as const
  for (const m of masts) {
    const foot = Math.round(sheer(m.x)) + 2
    p.rect(m.x - 1, m.top + dy, 2, foot - m.top, (x, y, u) => rampDither(TIMBER, clamp01(0.8 - u * 0.6), x, y))
    p.set(m.x - 1, m.top + dy - 1, GOLD[3]!) // truck
  }
  // Shrouds first, so the sails hang in front of them.
  for (const m of masts) {
    const foot = Math.round(sheer(m.x)) + 1
    for (const off of [-12, -8, 8, 12]) fineLine(p, m.x, m.top + 6 + dy, m.x + off, foot, RIG)
  }
  // Stays between the masts and down to the bowsprit.
  fineLine(p, 94, 5 + dy, 54, 50 + dy, RIG)
  fineLine(p, 134, 23 + dy, 94, 60 + dy, RIG)
  fineLine(p, 54, 17 + dy, 4, 74 + dy, RIG)
  fineLine(p, 54, 30 + dy, 12, 82 + dy, RIG)
  // Jibs: triangles of canvas between the foremast and the bowsprit.
  p.poly([[50, 24 + dy], [14, 80 + dy], [46, 82 + dy]], (x, y, u, v) => rampDither(SAIL, clamp01(0.85 - u * 0.25 - v * 0.2), x, y))
  p.poly([[50, 36 + dy], [24, 84 + dy], [48, 86 + dy]], (x, y, u, v) => rampDither(SAIL, clamp01(0.6 - v * 0.25), x, y))
  // Spanker: the fore-and-aft sail on the mizzen, its gaff and boom.
  p.poly([[136, 30 + dy], [160, 38 + dy], [164, 76 + dy], [136, 78 + dy]], (x, y, u, v) => rampDither(SAIL, clamp01(0.75 - u * 0.25 - v * 0.15), x, y))
  p.line(136, 30 + dy, 162, 38 + dy, TIMBER[1]!)
  p.line(136, 78 + dy, 168, 76 + dy, TIMBER[1]!)
  // The square sails, top down: royals, topsails and great courses.
  const belly = 3 + frame
  for (const m of masts) {
    for (const [y0, w, h] of m.tiers) squareSail(p, m.x, y0 + dy, w, h, belly, SAIL)
    // The fighting top: a little platform round the mast.
    const topY = m.tiers[m.tiers.length - 1]![0] - 2 + dy
    p.rect(m.x - 4, topY, 8, 2, (x, y) => rampDither(TIMBER, 0.45, x, y))
  }
  // A rippling red-and-white commissioning pennant off the main truck,
  // and the jack at the fore.
  pennant(p, 95, 3 + dy, 34, frame, '#c8342a', '#f4ece0')
  p.rect(55, 13 + dy, 7, 4, '#2a4a9a')
  p.line(55, 13 + dy, 61, 16 + dy, '#f4ece0')
  p.line(55, 16 + dy, 61, 13 + dy, '#c8342a')
  // The great ensign at the stern.
  for (let i = 0; i < 9; i++) {
    const wave = Math.round(Math.sin(i / 3 + frame * 1.9))
    for (let j = 0; j < 6; j++) p.set(171 + Math.min(i, 4), 60 + j + wave + dy, j < 3 ? '#c8342a' : '#f4ece0')
  }

  p.outline(0.45)
  // Foam where the hull meets the sea, drawn after the outline so it stays soft.
  for (let x = 24; x < 166; x++) {
    if ((x * 5 + frame * 3) % 7 < 3) p.set(x, Math.round(keel(x)) + 1, (x + frame) % 2 ? '#e6f4f8' : '#bcdde8')
  }
  return p
}

/* -------------------------------- carrack -------------------------------- */

/** A tall merchant carrack: towering forecastle, round stern, patched sails and cargo nets. */
function carrack(frame: number): Paint {
  const p = new Paint(144, 120)
  const dy = frame
  const BOW = 6
  const STERN = 136
  const sheer = (x: number): number => 86 - 6 * ((x - 70) / 66) ** 2 + dy
  const keel = (x: number): number => {
    // A deep round belly.
    const u = (x - 70) / 66
    return 112 - 22 * Math.abs(u) ** 2.4 + dy
  }
  const deckTop = (x: number): number => {
    if (x < 34) return 62 + dy + Math.max(0, (x - 18) * 0.3) // the tall overhanging forecastle
    if (x >= 108) return 66 + dy
    return sheer(x)
  }
  for (let x = BOW; x <= STERN; x++) {
    const top = Math.round(Math.max(deckTop(x), x < 12 ? 70 + dy : 0))
    const bottom = Math.round(keel(x))
    for (let y = top; y < bottom; y++) {
      const v = (y - top) / Math.max(1, bottom - top)
      let c = rampDither(HULL, clamp01(0.82 - v * 0.7), x, y)
      // Wide clinker strakes with dark lap lines.
      if ((y - Math.round(sheer(x))) % 5 === 4) c = shade(c, 0.78)
      p.set(x, y, c)
    }
    p.set(x, bottom - 1, '#1e3a34')
    p.set(x, top, rampDither(HULL, 0.95, x, top))
  }
  // Painted castle panels: red and cream chequers on the forecastle and stern.
  for (let x = 10; x < 32; x++) {
    for (let y = 66 + dy; y < 72 + dy; y++) p.set(x, y, (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? '#a8342a' : '#e8dcc0')
  }
  for (let x = 110; x < 134; x++) {
    for (let y = 70 + dy; y < 75 + dy; y++) p.set(x, y, (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? '#a8342a' : '#e8dcc0')
  }
  // Round stern windows, warm with lamplight.
  for (const wx of [118, 124, 130]) {
    p.rect(wx, 79 + dy, 3, 4, (x, y, _u, v) => rampDither(GLASS, clamp01(0.9 - v * 0.5), x, y))
    p.set(wx, 79 + dy, shade(GLASS[0]!, 0.7))
  }
  // Cargo nets slung over the side, bulging with bales.
  for (const [nx, ny] of [[48, 88], [74, 90]] as const) {
    p.ellipse(nx, ny + dy, 7, 6, (x, y) => rampDither(['#5a4a2a', '#7a6438', '#9c8450', '#bca46a'], 0.4 + (((x + y) % 4) / 10), x, y))
    for (let i = -6; i <= 6; i += 3) {
      fineLine(p, nx + i - 3, ny - 5 + dy, nx + i + 3, ny + 5 + dy, ROPE)
      fineLine(p, nx + i + 3, ny - 5 + dy, nx + i - 3, ny + 5 + dy, ROPE)
    }
    fineLine(p, nx, ny - 6 + dy, nx, Math.round(sheer(nx)), ROPE)
  }
  // Masts.
  const masts = [
    { x: 36, top: 14, tiers: [[19, 30, 16], [37, 40, 22]] },
    { x: 72, top: 2, tiers: [[7, 30, 16], [25, 46, 28]] }
  ] as const
  for (const m of masts) {
    const foot = Math.round(sheer(m.x)) + 2
    p.rect(m.x - 1, m.top + dy, 2, foot - m.top, (x, y, u) => rampDither(TIMBER, clamp01(0.8 - u * 0.6), x, y))
  }
  const MIZZEN = 112
  p.rect(MIZZEN - 1, 18 + dy, 2, 50, (x, y, u) => rampDither(TIMBER, clamp01(0.8 - u * 0.6), x, y))
  for (const m of masts) {
    const foot = Math.round(sheer(m.x)) + 1
    for (const off of [-10, 10]) fineLine(p, m.x, m.top + 5 + dy, m.x + off, foot, RIG)
  }
  fineLine(p, 72, 3 + dy, 36, 40 + dy, RIG)
  fineLine(p, 36, 15 + dy, 2, 62 + dy, RIG)
  // Bowsprit with a small spritsail.
  p.line(12, 66 + dy, 0, 56 + dy, TIMBER[2]!, 1.4)
  squareSail(p, 6, 60 + dy, 10, 8, 1 + frame, SAIL_WORN)
  // The lateen on the mizzen: a long slanting yard and a triangular sail.
  p.line(96, 64 + dy, 130, 16 + dy, TIMBER[1]!, 1.2)
  p.poly([[98, 62 + dy], [128, 18 + dy], [126, 64 + dy]], (x, y, u, v) => rampDither(SAIL_WORN, clamp01(0.85 - u * 0.3 - v * 0.15), x, y))
  for (const m of masts) for (const [y0, w, h] of m.tiers) squareSail(p, m.x, y0 + dy, w, h, 3 + frame, SAIL_WORN, true)
  // A red cross on the main course, the mark of a chartered merchant house.
  const cy0 = 36 + dy
  p.rect(70, cy0, 4, 14, '#a8342a')
  p.rect(64, cy0 + 5, 16, 4, '#a8342a')
  // Fighting top on the main, and the house banner.
  p.rect(68, 24 + dy, 8, 2, (x, y) => rampDither(TIMBER, 0.45, x, y))
  pennant(p, 73, 1 + dy, 22, frame, '#2a5aa8', '#f2c84a')
  p.outline(0.45)
  for (let x = 14; x < 130; x++) {
    if ((x * 5 + frame * 3) % 7 < 3) p.set(x, Math.round(keel(x)) + 1, (x + frame) % 2 ? '#e6f4f8' : '#bcdde8')
  }
  return p
}

/* ------------------------------ harbour gear ------------------------------ */

/** A timber treadwheel crane on a stone plinth, its jib over the water with a laden net. */
function dockCrane(frame: number): Paint {
  const p = new Paint(36, 72)
  // Stone plinth.
  p.rect(2, 62, 26, 10, (x, y, u, v) => rampDither(STONE, clamp01(0.75 - v * 0.4 - u * 0.2), x, y))
  for (let x = 2; x < 28; x += 6) p.set(x, 66, STONE[0]!)
  // The great treadwheel, spoked, in its frame.
  p.ellipse(12, 48, 11, 11, (x, y, u, v) => {
    const r = Math.sqrt(u * u + v * v)
    return r > 0.76 ? rampDither(TIMBER, clamp01(0.7 - v * 0.3), x, y) : null
  })
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2 + frame * 0.2
    fineLine(p, 12, 48, 12 + Math.cos(ang) * 9.5, 48 + Math.sin(ang) * 9.5, TIMBER[1]!)
  }
  for (let a = 0; a < 16; a++) {
    // Treads across the rim.
    const ang = (a / 16) * Math.PI * 2 + frame * 0.2
    p.set(Math.round(12 + Math.cos(ang) * 10), Math.round(48 + Math.sin(ang) * 10), TIMBER[4]!)
  }
  p.rect(11, 47, 3, 3, IRON[2]!)
  // A-frame legs and the upright post.
  p.line(4, 62, 14, 12, TIMBER[2]!, 1.5)
  p.line(24, 62, 16, 12, TIMBER[1]!, 1.5)
  p.rect(14, 8, 3, 54, (x, y, u) => rampDither(TIMBER, clamp01(0.85 - u * 0.6), x, y))
  // A little shingle hood over the post top.
  p.poly([[11, 10], [15, 4], [20, 10]], (x, y, u, v) => rampDither(['#3a2a20', '#5a3e2a', '#7a563a'], clamp01(0.9 - u * 0.6 - v * 0.2), x, y))
  // The jib, braced, reaching out over the water.
  p.line(16, 14, 34, 4, TIMBER[3]!, 1.6)
  p.line(16, 24, 30, 7, TIMBER[1]!)
  // Rope down to a bulging cargo net.
  const sway = frame === 0 ? 0 : 1
  fineLine(p, 33, 5, 32 + sway, 40, ROPE)
  p.ellipse(32 + sway, 45, 4, 5, (x, y) => rampDither(['#5a4a2a', '#8a7444', '#b09a64'], 0.35 + ((x + y) % 3) * 0.15, x, y))
  for (let i = -4; i <= 4; i += 2) fineLine(p, 32 + sway + i, 40, 32 + sway - i, 50, ROPE)
  p.outline(0.45)
  return p
}

/** A tarred oak piling with a coil of rope, weed and a ring of water at its foot. */
function pierPost(): Paint {
  const p = new Paint(12, 24)
  p.ellipse(6, 21, 5.5, 2.2, '#bcdde8')
  p.ellipse(6, 21, 4.5, 1.6, '#3a6a7a')
  p.rect(3, 3, 6, 18, (x, y, u, v) => {
    let c = rampDither(['#141010', '#262020', '#3a3230', '#5a4e48'], clamp01(0.85 - u * 0.7), x, y)
    if (v > 0.72) c = mix(c, '#3a5a2a', 0.45) // weed and barnacles at the tide line
    return c
  })
  p.ellipse(6, 3, 3, 1.4, (x, y, u) => rampDither(TIMBER, clamp01(0.9 - u * 0.4), x, y))
  for (let y = 8; y < 11; y++) for (let x = 3; x < 9; x++) p.set(x, y, (x + y) % 2 ? ROPE : shade(ROPE, 0.75))
  p.outline(0.5)
  return p
}

/** A stack of crates, barrels and sacks under a lashed tarp. */
function cargoStack(): Paint {
  const p = new Paint(36, 28)
  const crate = (x0: number, y0: number, w: number, h: number): void => {
    p.rect(x0, y0, w, h, (x, y, u, v) => rampDither(TIMBER, clamp01(0.85 - v * 0.4 - u * 0.15), x, y))
    p.rect(x0, y0, w, 1, TIMBER[4]!)
    p.line(x0, y0, x0 + w - 1, y0 + h - 1, TIMBER[1]!)
    p.rect(x0, y0 + Math.floor(h / 2), w, 1, TIMBER[1]!)
  }
  crate(2, 14, 12, 12)
  crate(4, 4, 10, 10)
  // Two barrels with iron hoops.
  for (const bx of [16, 23]) {
    p.rect(bx, 12, 7, 14, (x, y, u) => rampDither(TIMBER, clamp01(0.9 - Math.abs(u - 0.35) * 1.4), x, y))
    p.ellipse(bx + 3.5, 12, 3.5, 1.4, TIMBER[1]!)
    for (const hy of [14, 19, 24]) p.rect(bx, hy, 7, 1, IRON[2]!)
  }
  // Sacks slumped by the barrels.
  p.ellipse(32, 22, 4, 5, (x, y, u, v) => rampDither(['#7a6a48', '#a4926a', '#c8b68a', '#e0d0a6'], clamp01(0.75 - v * 0.3 - u * 0.25), x, y))
  p.set(32, 17, ROPE)
  // A canvas tarp thrown over the top crate, lashed down.
  p.poly([[2, 6], [15, 2], [22, 10], [14, 14], [3, 12]], (x, y, u, v) => rampDither(['#3a4a3a', '#52664e', '#6e8466', '#8aa080'], clamp01(0.85 - v * 0.5 - u * 0.2), x, y))
  fineLine(p, 4, 6, 12, 14, ROPE)
  fineLine(p, 14, 3, 20, 11, ROPE)
  p.outline(0.45)
  return p
}

/** A tall iron quay lamp: a fluted post, a glazed lantern and a warm halo. */
function harborLamp(frame: number): Paint {
  const p = new Paint(12, 36)
  const glow = frame === 0 ? 0.95 : 0.8
  // Halo pixels round the lantern.
  for (const [x, y] of [[1, 6], [10, 6], [2, 2], [9, 2], [0, 9], [11, 9]] as const) p.set(x, y, frame === 0 ? '#f8e0a0' : '#e8c880')
  p.rect(3, 31, 6, 4, (x, y, u) => rampDither(IRON, clamp01(0.7 - u * 0.5), x, y))
  p.rect(2, 34, 8, 2, IRON[1]!)
  p.rect(5, 12, 2, 20, (x, y, u) => rampDither(IRON, clamp01(0.85 - u * 0.7), x, y))
  p.rect(4, 20, 4, 1, IRON[3]!)
  // Lantern: a cap, glass panes and a base.
  p.poly([[3, 4], [6, 1], [9, 4]], IRON[2]!)
  p.rect(3, 4, 6, 7, (x, y, _u, v) => rampDither(GLASS, clamp01(glow - v * 0.35), x, y))
  p.rect(5, 4, 1, 7, IRON[1]!)
  p.rect(3, 11, 6, 1, IRON[2]!)
  p.set(6, 0, IRON[3]!)
  p.outline(0.5)
  return p
}

export const grandShipSprites: Record<string, PixelSprite> = {
  manOWar: spriteFrom([manOWar(0), manOWar(1)], 1500),
  carrack: spriteFrom([carrack(0), carrack(1)], 1350),
  dockCrane: spriteFrom([dockCrane(0), dockCrane(1)], 1100),
  pierPost: spriteFrom([pierPost()]),
  cargoStack: spriteFrom([cargoStack()]),
  harborLamp: spriteFrom([harborLamp(0), harborLamp(1)], 520)
}
