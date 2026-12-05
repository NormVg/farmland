import { readonly, ref } from 'vue'
import { JOB_CHAPTERS, jobsForChapter, type StoryJob } from '~/utils/world-jobs'
import { nearestReachableTarget, smoothPath, type PathNode } from '~/utils/world-pathfinding'
import type { Landmark, WorldObject } from '~/utils/world-map'
/** What the HUD needs to narrate the autopilot's current beat. */
export interface AutopilotStatus {
  /** True while the autopilot is driving the player right now. */
  active: boolean
  /** True while the autopilot may take over after an idle spell. */
  enabled: boolean
  mode: 'idle' | 'traveling' | 'acting'
  chapterTitle: string; jobTitle: string; line: string | null
}
type AutopilotOptions = {
  tileSize: number; blocked: () => boolean[][]; objects: readonly WorldObject[]
  landmarks: readonly Landmark[]; onInteract: () => boolean; idleMs?: number
  /**
   * Tiles the autopilot may head for. The game passes "near a place you found
   * yourself", so the autopilot never explores for you.
   */
  allowed?: (tileX: number, tileY: number) => boolean
}
const DEFAULT_IDLE_MS = 9000, CHAPTER_PAUSE_MS = 2600, CALM_PACE = 0.55, ARRIVE_TILES = 0.15
const RETRY_MS = 300, MAX_INTERACT_ATTEMPTS = 6, NO_AXIS = { x: 0, y: 0 }
/** With nowhere it may go, the autopilot rests this long before looking again. */
const REST_MS = 20000
const REST_LINE = "Nowhere new to wander yet. Go exploring, and I'll follow in your footsteps."
/** No progress toward the next waypoint for this long means a replan. */
const STUCK_MS = 1800, MAX_REPLANS = 3
function addGoal(
  candidates: Array<{ goal: PathNode; key: string }>, seen: Set<string>, blocked: readonly boolean[][],
  x: number, y: number, key: string
): void {
  const row = blocked[y]
  if (row === undefined || x < 0 || x >= row.length || row[x] !== false) return
  const id = `${x}:${y}`
  if (seen.has(id)) return
  seen.add(id)
  candidates.push({ goal: { x, y }, key })
}
function sameStatus(a: AutopilotStatus, b: AutopilotStatus): boolean {
  return a.active === b.active && a.enabled === b.enabled && a.mode === b.mode && a.chapterTitle === b.chapterTitle &&
    a.jobTitle === b.jobTitle && a.line === b.line
}
/** The world plays itself when the user is idle and yields the moment they drive. */
export function useAutopilot(options: AutopilotOptions) {
  const idleMs = Math.max(0, options.idleMs ?? DEFAULT_IDLE_MS)
  const enabled = ref(true)
  const firstChapter = JOB_CHAPTERS[0]
  let currentJobs: readonly StoryJob[] = firstChapter ? jobsForChapter(firstChapter) : []
  const status = ref<AutopilotStatus>({ active: false, enabled: true, mode: 'idle', chapterTitle: firstChapter?.title ?? '', jobTitle: currentJobs[0]?.title ?? '', line: null })

  let chapterIndex = 0, jobIndex = 0, completions = 0, waypoint = 0, attempts = 0
  let phase: 'chapter-intro' | 'job-travel' | 'job-act' | 'job-linger' | 'chapter-outro' = 'chapter-intro'
  let phaseUntil = 0, retryAt = 0
  let line: string | null = null, targetKey: string | null = null
  let path: PathNode[] = []
  let usedTargets = new Set<string>()
  let needsPlan = true, started = false, engaged = false, disposed = false, published = false
  let lastInputAt: number | null = null
  /** Stuck watch: best distance to the current waypoint and when it improved. */
  let bestGap = Infinity, progressAt = 0, replans = 0
  /** Set by `setEnabled(true)`: take over on the next tick, not after idling. */
  let engageNow = false
  /** Stand still until then: the game asks for this while food cooks. */
  let holdUntil = 0
  const allowed = options.allowed ?? (() => true)

  /** Could this job be done anywhere the autopilot is allowed to go? */
  function jobPossible(job: StoryJob): boolean {
    if (options.objects.some((object) => object.type === job.targetType && allowed(object.x, object.y))) return true
    const landmark = options.landmarks.find((entry) => entry.id === job.targetType)
    return landmark !== undefined && allowed(landmark.x, landmark.y)
  }

  function resetPath(): void { path = []; waypoint = 0; targetKey = null; needsPlan = true; bestGap = Infinity }

  function publish(): void {
    const chapter = JOB_CHAPTERS[chapterIndex]
    const job = currentJobs[Math.min(jobIndex, currentJobs.length - 1)]
    const next: AutopilotStatus = { active: engaged, enabled: enabled.value, mode: engaged ? (phase === 'job-travel' ? 'traveling' : 'acting') : 'idle', chapterTitle: chapter?.title ?? '', jobTitle: job?.title ?? '', line }
    if (!published || !sameStatus(status.value, next)) { status.value = next; published = true }
  }

  function enterChapter(requested: number, now: number): void {
    // Skip chapters with nothing reachable yet; if none has anything, rest.
    let index = requested
    for (let tries = 0; tries < JOB_CHAPTERS.length; tries += 1) {
      const candidate = JOB_CHAPTERS[index]
      if (candidate && jobsForChapter(candidate).some(jobPossible)) break
      index = (index + 1) % Math.max(1, JOB_CHAPTERS.length)
      if (tries === JOB_CHAPTERS.length - 1) { rest(requested, now); return }
    }
    chapterIndex = index
    const chapter = JOB_CHAPTERS[index]
    currentJobs = chapter ? jobsForChapter(chapter) : []
    jobIndex = 0; completions = 0; usedTargets = new Set()
    resetPath()
    line = chapter?.intro ?? null
    phase = 'chapter-intro'
    phaseUntil = now + CHAPTER_PAUSE_MS
    publish()
  }
  /** Nothing to do yet: sit tight for a while, then try the chapter again. */
  function rest(index: number, now: number): void {
    chapterIndex = index
    currentJobs = []
    jobIndex = 0
    resetPath()
    line = REST_LINE
    phase = 'chapter-outro'
    phaseUntil = now + REST_MS
    publish()
  }
  function startOutro(now: number): void {
    line = JOB_CHAPTERS[chapterIndex]?.outro ?? null
    phase = 'chapter-outro'
    phaseUntil = now + CHAPTER_PAUSE_MS
    resetPath()
    publish()
  }
  function startJob(now: number): void {
    const job = currentJobs[jobIndex]
    if (!job) { startOutro(now); return }
    completions = 0; usedTargets = new Set()
    resetPath()
    attempts = 0; retryAt = 0
    line = job.startLine
    phase = 'job-travel'
    publish()
  }
  function advanceJob(now: number): void {
    jobIndex += 1
    if (jobIndex < currentJobs.length) startJob(now)
    else startOutro(now)
  }
  /** Mark every same-type target the interaction layer could have picked. */
  function markNearby(job: StoryJob, x: number, y: number): void {
    const tx = Math.floor(x / options.tileSize), ty = Math.floor(y / options.tileSize)
    for (const object of options.objects) {
      if (object.type !== job.targetType) continue
      const w = Math.max(1, Math.floor(object.width ?? 1)), h = Math.max(1, Math.floor(object.height ?? 1))
      const dx = Math.max(object.x - tx, 0, tx - (object.x + w - 1))
      const dy = Math.max(object.y - ty, 0, ty - (object.y + h - 1))
      if (Math.max(dx, dy) <= 1) usedTargets.add(`${object.type}:${object.x}:${object.y}`)
    }
  }
  function collectObjectGoals(
    job: StoryJob, blocked: readonly boolean[][], allowUsed: boolean
  ): Array<{ goal: PathNode; key: string }> {
    const candidates: Array<{ goal: PathNode; key: string }> = []
    const seen = new Set<string>()
    for (const object of options.objects) {
      if (object.type !== job.targetType || !allowed(object.x, object.y)) continue
      const key = `${object.type}:${object.x}:${object.y}`
      if (!allowUsed && usedTargets.has(key)) continue
      const width = Math.max(1, Math.floor(object.width ?? 1))
      const height = Math.max(1, Math.floor(object.height ?? 1))
      for (let y = object.y - 1; y <= object.y + height; y += 1) {
        for (let x = object.x - 1; x <= object.x + width; x += 1) {
          addGoal(candidates, seen, blocked, x, y, key)
        }
      }
    }
    return candidates
  }
  function plan(x: number, y: number): boolean {
    const job = currentJobs[jobIndex]
    if (!job) return false
    const blocked = options.blocked()
    const start: PathNode = { x: Math.floor(x / options.tileSize), y: Math.floor(y / options.tileSize) }
    // One Dijkstra pass over every unused target's ring finds the nearest
    // reachable one; a second pass allows repeats once the fresh ones run out.
    for (const allowUsed of [false, true]) {
      const candidates = collectObjectGoals(job, blocked, allowUsed)
      if (candidates.length === 0) continue
      const best = nearestReachableTarget(blocked, start, candidates.map((entry) => entry.goal))
      if (!best) continue
      const match = candidates.find((entry) => entry.goal.x === best.goal.x && entry.goal.y === best.goal.y)
      targetKey = match?.key ?? null
      path = smoothPath(blocked, start, best.path)
      waypoint = 0
      return true
    }
    const landmark = options.landmarks.find((entry) => entry.id === job.targetType)
    if (!landmark || !allowed(landmark.x, landmark.y)) return false
    const best = nearestReachableTarget(blocked, start, [{ x: landmark.x, y: landmark.y }])
    if (!best) return false
    targetKey = `landmark:${landmark.id}`
    path = smoothPath(blocked, start, best.path)
    waypoint = 0
    return true
  }
  function advanceWaypoints(x: number, y: number): boolean {
    const radius = Math.max(2, options.tileSize * ARRIVE_TILES)
    while (waypoint < path.length) {
      const node = path[waypoint]
      if (!node) break
      const dx = (node.x + 0.5) * options.tileSize - x
      const dy = (node.y + 0.5) * options.tileSize - y
      if (Math.hypot(dx, dy) > radius) return false
      waypoint += 1
      bestGap = Infinity
    }
    return true
  }
  /**
   * Turn the autopilot on or off. Turning it on hands it the controls at
   * once; turning it off stops it now and keeps it off until switched on.
   */
  function setEnabled(value: boolean): void {
    enabled.value = value
    engageNow = value
    if (!value) { engaged = false; resetPath(); if (phase === 'job-act') phase = 'job-travel' }
    publish()
  }
  function noteUserInput(now: number): void {
    lastInputAt = now
    engageNow = false
    if (!engaged) return
    engaged = false; resetPath()
    if (phase === 'job-act') phase = 'job-travel'
    publish()
  }
  /** Stand still for `ms` (e.g. while food cooks), then carry on. */
  function holdFor(now: number, ms: number): void {
    holdUntil = Math.max(holdUntil, now + ms)
  }
  function axis(now: number, x: number, y: number): { x: number; y: number } {
    if (!engaged || !enabled.value || phase !== 'job-travel' || now < holdUntil) return NO_AXIS
    const node = path[waypoint]
    if (!node) return NO_AXIS
    const dx = (node.x + 0.5) * options.tileSize - x
    const dy = (node.y + 0.5) * options.tileSize - y
    const length = Math.hypot(dx, dy)
    if (length <= Math.max(2, options.tileSize * ARRIVE_TILES)) return NO_AXIS
    return { x: (dx / length) * CALM_PACE, y: (dy / length) * CALM_PACE }
  }
  function update(now: number, x: number, y: number): void {
    if (disposed) return
    if (lastInputAt === null) lastInputAt = now
    const shouldEngage = enabled.value && (engageNow || now - lastInputAt >= idleMs)
    if (shouldEngage !== engaged) {
      engaged = shouldEngage
      if (engaged) { resetPath(); if (phase === 'job-act') phase = 'job-travel' }
    }
    publish()
    if (!engaged) return
    if (!started) { started = true; enterChapter(0, now) }

    if (now < holdUntil) { publish(); return }
    switch (phase) {
      case 'chapter-intro':
        if (now < phaseUntil) break
        startJob(now)
        break
      case 'job-travel':
        if (needsPlan) {
          if (!plan(x, y)) { advanceJob(now); break }
          needsPlan = false
          progressAt = now
          bestGap = Infinity
        }
        if (!advanceWaypoints(x, y)) {
          // Stuck watch: a shove, a roaming knight or a tight corner can pin
          // the walker. No progress for a while means plan again from here.
          const node = path[waypoint]
          if (node) {
            const gap = Math.hypot((node.x + 0.5) * options.tileSize - x, (node.y + 0.5) * options.tileSize - y)
            if (gap < bestGap - 1) { bestGap = gap; progressAt = now }
            else if (now - progressAt > STUCK_MS) {
              replans += 1
              if (replans > MAX_REPLANS) { replans = 0; advanceJob(now) }
              else { const keep = targetKey; resetPath(); targetKey = keep }
            }
          }
          break
        }
        replans = 0
        phase = 'job-act'
        attempts = 0
        retryAt = now
        break
      case 'job-act': {
        const job = currentJobs[jobIndex]
        if (!job) { advanceJob(now); break }
        if (now < retryAt) break
        // Landmarks are places, not interactables: arriving is the action.
        const landmark = targetKey?.startsWith('landmark:') === true
        if (options.onInteract() || landmark) {
          completions += 1
          markNearby(job, x, y)
          attempts = 0
          if (completions >= job.minCount) {
            line = job.doneLine
            phase = 'job-linger'
            phaseUntil = now + job.pauseMs
          } else {
            phase = 'job-travel'
          }
          resetPath()
          break
        }
        attempts += 1
        if (attempts >= MAX_INTERACT_ATTEMPTS) advanceJob(now)
        else retryAt = now + RETRY_MS
        break
      }
      case 'job-linger':
        if (now < phaseUntil) break
        advanceJob(now)
        break
      case 'chapter-outro':
        if (now < phaseUntil) break
        if (JOB_CHAPTERS.length > 0) enterChapter((chapterIndex + 1) % JOB_CHAPTERS.length, now)
        break
    }
    publish()
  }

  function dispose(): void {
    disposed = true
    engaged = false
    resetPath()
    usedTargets.clear()
    line = null
    status.value = { active: false, enabled: false, mode: 'idle', chapterTitle: '', jobTitle: '', line: null }
  }

  return { status: readonly(status), enabled: readonly(enabled), setEnabled, noteUserInput, holdFor, axis, update, dispose }
}
