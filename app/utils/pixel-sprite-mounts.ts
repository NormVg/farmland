/**
 * Mounts and the catch of the far waters: the giant sea turtle you ride across
 * the sea, and icons for the regional fish and the dishes cooked from them.
 */
import { Paint, rampDither, spriteFrom } from '~/utils/pixel-paint'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

type Ramp = readonly string[]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const SHELL: Ramp = ['#1e2a14', '#344a22', '#4e6c30', '#6e8e42', '#98b45e']
const SKIN: Ramp = ['#2e4c3e', '#4a7a5e', '#72a888', '#a4d4b0']

/** A giant sea turtle, broad enough to carry a traveller, flippers paddling. */
function giantTurtle(frame: number): Paint {
  const p = new Paint(40, 24)
  const stroke = frame === 0 ? 0 : 1.5
  // flippers sweep forward and back
  p.ellipse(9 - stroke, 18, 5, 2, SKIN[1]!)
  p.ellipse(30 + stroke, 18, 5, 2, SKIN[1]!)
  p.ellipse(10 + stroke, 8, 4, 1.8, SKIN[1]!)
  p.ellipse(29 - stroke, 8, 4, 1.8, SKIN[1]!)
  // the domed shell with plates
  p.ellipse(19.5, 13, 13, 8.5, (x, y, u, v) => {
    const plate = (Math.floor((x + 1) / 5) + Math.floor(y / 4)) % 2 === 0
    return rampDither(SHELL, clamp01(0.76 - v * 0.38 - u * 0.12 + (plate ? 0.08 : -0.05)), x, y)
  })
  for (let x = 8; x < 32; x++) p.set(x, 20, SHELL[0]!)
  // head pointing right, with a calm eye
  p.ellipse(35, 12, 4, 3.2, (x, y, u, v) => rampDither(SKIN, clamp01(0.72 - v * 0.3), x, y))
  p.set(36, 11, '#0c1810')
  p.outline(0.5)
  return p
}

function icon(draw: (p: Paint) => void): PixelSprite {
  const p = new Paint(16, 16)
  draw(p)
  return spriteFrom([p], 150)
}

function fishShape(p: Paint, r: Ramp, cx: number, len: number, h: number): void {
  p.poly([[cx - len, 8], [cx - len - 3, 4.5], [cx - len - 3, 11.5]], r[1]!)
  p.ellipse(cx, 8, len, h, (x, y, u, v) => rampDither(r, 0.7 - v * 0.35 - u * 0.1, x, y))
  p.poly([[cx - 1, 8 - h], [cx + 2, 8 - h - 2], [cx + 3, 8 - h + 0.6]], r[2]!)
}

const PLATE = (p: Paint): void => {
  p.ellipse(8, 12, 7, 2.8, '#c8c0b0')
  p.ellipse(8, 11.4, 6.4, 2.2, '#f4f0e6')
}

export const mountSprites: Record<string, PixelSprite> = {
  giantTurtle: spriteFrom([giantTurtle(0), giantTurtle(1)], 520),
  iconIcefish: icon((p) => {
    fishShape(p, ['#2a3c5a', '#5a7ea8', '#9cc4e4', '#d4ecfa', '#ffffff'], 9, 4.6, 2.4)
    for (const x of [7, 9, 11]) p.set(x, 7, '#ffffff')
    p.outline(0.45, '#14202e')
    p.set(12, 7, '#14202e')
  }),
  iconParrotfish: icon((p) => {
    fishShape(p, ['#1a4a5a', '#2a8a8a', '#3ec4a4', '#f080b0', '#fff0f4'], 9, 5, 3)
    p.set(13, 8, '#f8d040'); p.set(12, 9, '#f8d040')
    for (const x of [6, 8, 10]) p.set(x, 9, '#e85a9a')
    p.outline(0.45, '#0e2228')
    p.set(12, 7, '#0e2228')
  }),
  iconEel: icon((p) => {
    for (let i = 0; i < 14; i++) {
      const x = 1.5 + i
      const y = 8 + Math.sin(i * 0.8) * 2.5
      p.ellipse(x, y, 1.6, 1.6, (xx, yy, u, v) => rampDither(['#1e2a14', '#3a4a22', '#5e6e34', '#8a9a4e'], 0.7 - v * 0.4, xx, yy))
    }
    p.outline(0.45, '#10160a')
    p.set(14, 7, '#e8e070')
  }),
  iconChowder: icon((p) => {
    p.ellipse(8, 11, 6.5, 3.4, '#6a4a32')
    p.ellipse(8, 9.5, 6, 2.4, '#f4ecd8')
    for (const [x, y] of [[6, 9], [9, 10], [10, 9]] as const) p.set(x, y, '#e88a3a')
    p.set(7, 10, '#9cc4e4')
    p.line(5, 6, 5, 4, '#ffffff'); p.line(10, 6, 11, 3, '#ffffff')
    p.outline(0.45, '#2a1a0e')
  }),
  iconSkewer: icon((p) => {
    p.line(2, 14, 14, 2, '#c8a46a')
    for (const [x, y, c] of [[5, 11, '#e8794a'], [8, 8, '#3ec4a4'], [11, 5, '#e8794a']] as const) p.ellipse(x, y, 1.9, 1.9, c)
    p.set(8, 7, '#fff0c0')
    p.outline(0.45, '#2a1408')
  }),
  iconEelPie: icon((p) => {
    PLATE(p)
    p.ellipse(8, 9.5, 5.6, 3, (x, y, u, v) => rampDither(['#8a4a1c', '#c07a34', '#e8b060', '#fff0c0'], 0.75 - v * 0.4, x, y))
    for (let x = 4; x < 13; x += 2) p.set(x, 9, '#8a4a1c')
    p.set(7, 7, '#fff0c0')
    p.outline(0.45, '#2a1408')
  })
}
