/**
 * The world grew on every side. Map revision 2 moved the original 320x356
 * map by MAP_SHIFT to make room for new land to the west and north, so any
 * saved tile position from revision 1 is shifted by the same amount.
 */
export const MAP_REV = 2
export const MAP_SHIFT = { x: 48, y: 40 } as const

/** Shift a "type:x:y" object key from revision 1. */
export function shiftObjectKey(key: string): string {
  const parts = key.split(':')
  if (parts.length < 3) return key
  const y = Number(parts.pop())
  const x = Number(parts.pop())
  if (!Number.isFinite(x) || !Number.isFinite(y)) return key
  return `${parts.join(':')}:${x + MAP_SHIFT.x}:${y + MAP_SHIFT.y}`
}

/** Shift an "x:y" tile key from revision 1. */
export function shiftTileKey(key: string): string {
  const [x, y] = key.split(':').map(Number)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return key
  return `${x! + MAP_SHIFT.x}:${y! + MAP_SHIFT.y}`
}

function shiftRecord<T>(rec: Record<string, T> | undefined): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [k, v] of Object.entries(rec ?? {})) out[shiftTileKey(k)] = v
  return out
}

/** Bring a revision-1 game save onto the grown map. */
export function migrateSave<S extends { mapRev?: number; taken?: string[]; gatesUsed?: string[]; plots?: Record<string, number>; plotKind?: Record<string, unknown>; watered?: Record<string, number>; respawn?: { x: number; y: number } | null }>(saved: S): S {
  if ((saved.mapRev ?? 1) >= MAP_REV) return saved
  return {
    ...saved,
    mapRev: MAP_REV,
    taken: (saved.taken ?? []).map(shiftObjectKey),
    gatesUsed: (saved.gatesUsed ?? []).map((k) => (k.split(':').length >= 3 ? shiftObjectKey(k) : k)),
    plots: shiftRecord(saved.plots),
    plotKind: shiftRecord(saved.plotKind),
    watered: shiftRecord(saved.watered),
    respawn: saved.respawn ? { x: saved.respawn.x + MAP_SHIFT.x, y: saved.respawn.y + MAP_SHIFT.y } : saved.respawn ?? null
  }
}
