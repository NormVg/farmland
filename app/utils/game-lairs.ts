/**
 * Boss lairs. A lair key is a region id, or `region@landmark` for a boss that
 * keeps to one named landmark in its region (a troll cave, a pirate's skull rock).
 * The boss spawns on free tiles around that landmark, and falls back to the whole
 * region when the landmark is missing or walled in, so a map without it still works.
 */

export interface LairKey { region: string; landmark: string | null }

export function parseLairKey(key: string): LairKey {
  const at = key.indexOf('@')
  if (at < 0) return { region: key, landmark: null }
  return { region: key.slice(0, at), landmark: key.slice(at + 1) || null }
}

export interface LairWorld {
  landmarks: readonly { id: string; x: number; y: number }[]
  /** Free tiles anywhere in a region: the fallback. */
  regionTiles: (region: string) => readonly (readonly [number, number])[]
  /** Whether a boss can stand on tile (x, y). */
  free: (x: number, y: number) => boolean
}

/** How far from its landmark a boss may spawn, in tiles. */
export const LAIR_RADIUS = 8

/** Tiles a boss can spawn on for a lair key: by its landmark if it can, else its region. */
export function lairSpawnTiles(key: string, world: LairWorld, radius = LAIR_RADIUS): readonly (readonly [number, number])[] {
  const { region, landmark } = parseLairKey(key)
  const mark = landmark ? world.landmarks.find((l) => l.id === landmark) : undefined
  if (mark) {
    const out: Array<readonly [number, number]> = []
    for (let y = mark.y - radius; y <= mark.y + radius; y++) {
      for (let x = mark.x - radius; x <= mark.x + radius; x++) {
        if ((x - mark.x) ** 2 + (y - mark.y) ** 2 <= radius * radius && world.free(x, y)) out.push([x, y])
      }
    }
    if (out.length) return out
  }
  return world.regionTiles(region)
}

/** Friendly folk and portal gates: wild foes never spawn right on top of them. */
export function isHaven(type: string): boolean {
  return type.endsWith('Npc') || /illager/.test(type) || type === 'portalGate'
}

/** How far from a villager or gate a roaming foe keeps its spawn, in tiles. */
export const HAVEN_RADIUS = 8

/** Tile indexes (y * width + x) within the haven radius of any friendly object. */
export function havenTiles(objects: readonly { type: string; x: number; y: number }[], width: number, radius = HAVEN_RADIUS): Set<number> {
  const out = new Set<number>()
  for (const o of objects) {
    if (!isHaven(o.type)) continue
    for (let y = o.y - radius; y <= o.y + radius; y++) {
      for (let x = o.x - radius; x <= o.x + radius; x++) {
        if (x >= 0 && y >= 0 && x < width && (x - o.x) ** 2 + (y - o.y) ** 2 <= radius * radius) out.add(y * width + x)
      }
    }
  }
  return out
}
