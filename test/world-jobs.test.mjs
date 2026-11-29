import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const jobsPath = new URL('../app/utils/world-jobs.json', import.meta.url)
const interactionsPath = new URL('../app/utils/world-interactions.json', import.meta.url)
const mapPath = new URL('../app/utils/world-map.json', import.meta.url)

const story = JSON.parse(readFileSync(jobsPath, 'utf8'))
const registry = JSON.parse(readFileSync(interactionsPath, 'utf8'))
const world = JSON.parse(readFileSync(mapPath, 'utf8'))

// Mirrors the StoryData shape in app/utils/world-jobs.ts.
const chapters = story.chapters
const jobs = story.jobs

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0

const jobsById = new Map(jobs.map((job) => [job.id, job]))
const interactionTypes = new Set(Object.keys(registry))
const landmarkIds = new Set(world.landmarks.map((landmark) => landmark.id))

const objectCounts = new Map()
for (const object of world.objects) {
  objectCounts.set(object.type, (objectCounts.get(object.type) ?? 0) + 1)
}

const expectedTitles = [
  'Morning Rounds',
  'Farm and Paddock',
  'The Old World',
  'The New Frontier',
  'The Magic Day',
  'Beyond the Strait'
]

test('the story carries exactly six chapters and between 24 and 28 jobs', () => {
  assert.equal(chapters.length, 6, `the story needs exactly 6 chapters, found ${chapters.length}`)
  assert.equal(jobs.length >= 24, true, `the story needs at least 24 jobs, found ${jobs.length}`)
  assert.equal(jobs.length <= 28, true, `the story needs at most 28 jobs, found ${jobs.length}`)
})

test('chapter job references resolve and every job is scheduled', () => {
  const scheduled = new Set()

  for (const chapter of chapters) {
    assert.equal(nonEmpty(chapter.id), true, 'every chapter needs a non-empty id')
    assert.equal(Array.isArray(chapter.jobIds), true, `${chapter.id} needs a jobIds array`)
    assert.equal(chapter.jobIds.length > 0, true, `${chapter.id} needs at least one job`)

    for (const jobId of chapter.jobIds) {
      assert.equal(jobsById.has(jobId), true, `${chapter.id} references unknown job id: ${jobId}`)
      scheduled.add(jobId)
    }
  }

  for (const job of jobs) {
    assert.equal(scheduled.has(job.id), true, `job ${job.id} is never scheduled by a chapter`)
  }

  const jobIds = jobs.map((job) => job.id)
  assert.equal(new Set(jobIds).size, jobIds.length, 'job ids must be unique')
  const chapterIds = chapters.map((chapter) => chapter.id)
  assert.equal(new Set(chapterIds).size, chapterIds.length, 'chapter ids must be unique')
})

test('every job is well formed with story lines and a readable pause', () => {
  for (const job of jobs) {
    assert.equal(nonEmpty(job.id), true, 'every job needs a non-empty id')
    assert.equal(nonEmpty(job.title), true, `${job.id} needs a non-empty title`)
    assert.equal(nonEmpty(job.startLine), true, `${job.id} needs a non-empty startLine`)
    assert.equal(nonEmpty(job.doneLine), true, `${job.id} needs a non-empty doneLine`)
    assert.equal(nonEmpty(job.targetType), true, `${job.id} needs a non-empty targetType`)
    assert.equal(
      Number.isInteger(job.minCount) && job.minCount >= 1,
      true,
      `${job.id} needs a positive integer minCount`
    )
    assert.equal(Number.isFinite(job.pauseMs), true, `${job.id} needs a numeric pauseMs`)
    assert.equal(job.pauseMs >= 2000, true, `${job.id} pauseMs ${job.pauseMs} is below 2000`)
    assert.equal(job.pauseMs <= 4000, true, `${job.id} pauseMs ${job.pauseMs} is above 4000`)
  }
})

test('every job target resolves to an interaction type or a map landmark', () => {
  for (const job of jobs) {
    const known = interactionTypes.has(job.targetType) || landmarkIds.has(job.targetType)
    assert.equal(
      known,
      true,
      `${job.id} targets "${job.targetType}", which is neither an interaction type nor a map landmark`
    )
  }
})

test('the chapters follow the day in story order', () => {
  assert.deepEqual(
    chapters.map((chapter) => chapter.title),
    expectedTitles
  )
})

test('repeatable jobs have enough map objects to visit', () => {
  for (const job of jobs) {
    if (job.minCount <= 1) continue
    const count = objectCounts.get(job.targetType) ?? 0
    assert.equal(
      count >= job.minCount,
      true,
      `${job.id} needs ${job.minCount} ${job.targetType} objects, found ${count}`
    )
  }
})
