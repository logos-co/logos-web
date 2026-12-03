import {
  SITE_PUBLISH_PROVIDER,
  SITE_PUBLISH_RUN_PREFIX,
  SITE_PUBLISH_WORKFLOW,
  type SitePublishProvider,
} from '../../packages/content/src/github/site-publish-settings.ts'

export type SitePublishEnvironment = 'dev' | 'production'

export interface PublicationInput {
  environment: SitePublishEnvironment
  previewBuild?: number
}

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid site publishing request')
  return value as Record<string, unknown>
}

export const publicationInput = (
  event: unknown,
  provider: SitePublishProvider = SITE_PUBLISH_PROVIDER
): PublicationInput => {
  const data = record(event)
  if (typeof data.after === 'string') {
    if (data.ref === 'refs/heads/master') return { environment: 'production' }
    if (data.ref === 'refs/heads/develop') return { environment: 'dev' }
  }
  if (data.action === 'calendar-updated') return { environment: 'dev' }
  const input = record(data.client_payload ?? data.inputs)
  if (input.environment !== 'dev' && input.environment !== 'production')
    throw new Error('environment must be dev or production')
  if (input.provider !== undefined && input.provider !== provider)
    throw new Error(
      'The CMS and workflow deployment providers differ. Update the CMS and retry.'
    )
  if (input.environment === 'dev' || provider === 'vercel')
    return { environment: input.environment }
  const value = input.previewBuild
  if (typeof value !== 'number' && typeof value !== 'string')
    throw new Error('A reviewed staging build is required')
  if (typeof value === 'string' && !/^[1-9][0-9]*$/.test(value))
    throw new Error('A reviewed staging build is required')
  const previewBuild = Number(value)
  if (!Number.isSafeInteger(previewBuild) || previewBuild < 1)
    throw new Error('A reviewed staging build is required')
  return { environment: 'production', previewBuild }
}

export interface ReviewedRun {
  id: number
  display_title: string
  status: string | null
  conclusion: string | null
  path: string
  head_branch: string | null
  event: string
}

export const validateReviewedRun = (
  run: Readonly<ReviewedRun>,
  latestPreviewId: number | undefined
): void => {
  if (
    run.id !== latestPreviewId ||
    run.display_title !== `${SITE_PUBLISH_RUN_PREFIX}dev` ||
    run.status !== 'completed' ||
    run.conclusion !== 'success' ||
    run.path !== `.github/workflows/${SITE_PUBLISH_WORKFLOW}` ||
    run.head_branch !== 'develop' ||
    !['repository_dispatch', 'workflow_dispatch'].includes(run.event)
  ) {
    throw new Error(
      'Review the latest successful staging build before publishing live'
    )
  }
}

export const validateDeployedPreview = (
  marker: unknown,
  previewBuild: number
): void => {
  if (record(marker).runId !== previewBuild)
    throw new Error('Staging has changed. Build and review a new preview.')
}
