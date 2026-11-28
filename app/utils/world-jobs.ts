import jobData from './world-jobs.json'

/** One small task the keeper can finish on a loop through the valley. */
export interface StoryJob {
  id: string
  title: string
  targetType: string
  minCount: number
  startLine: string
  doneLine: string
  pauseMs: number
}

/** A day's worth of jobs, bookended by a little story. */
export interface StoryChapter {
  id: string
  title: string
  intro: string
  outro: string
  jobIds: string[]
}

interface StoryData {
  chapters: StoryChapter[]
  jobs: StoryJob[]
}

const storyData = jobData as StoryData

/** The chapters in play order. The last one loops back to the first. */
export const JOB_CHAPTERS: readonly StoryChapter[] = storyData.chapters

const JOBS_BY_ID: ReadonlyMap<string, StoryJob> = new Map(
  storyData.jobs.map((job) => [job.id, job])
)

/** Look up a job by its stable id. */
export function jobFor(id: string): StoryJob | undefined {
  return JOBS_BY_ID.get(id)
}

/** Resolve a chapter's job ids in the order the chapter lists them. */
export function jobsForChapter(chapter: StoryChapter): readonly StoryJob[] {
  return chapter.jobIds
    .map((id) => JOBS_BY_ID.get(id))
    .filter((job): job is StoryJob => job !== undefined)
}

/** How many chapters make one pass through the cozy routine. */
export const TOTAL_CHAPTERS = JOB_CHAPTERS.length
