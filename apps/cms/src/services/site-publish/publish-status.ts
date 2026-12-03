import {
  SITE_PUBLISH_PROVIDER,
  VERCEL_STAGING_URL,
  type SitePublishProvider,
} from '@repo/content/github'
import { PUBLISH_ENVIRONMENTS, type PublishEnvironment } from './environments'

export interface PublishRun {
  conclusion: string | null
  finishedAt: string | null
  hasSnapshot: boolean
  id: number
  runUrl: string
  startedAt: string | null
  state: 'queued' | 'running' | 'finished'
  succeeded: boolean
}

export interface PublishEnvironmentStatus {
  blockedReason?: string
  blockedReasonKey?:
    | 'buildBusy'
    | 'previewRequired'
    | 'snapshotRequired'
    | 'requestPending'
  canPublish: boolean
  estimatedDurationMs: number | null
  label: string
  latestRun: PublishRun | null
  reviewedStagingBuild?: number
  siteUrl: string
}

export type PublishStatus = Record<PublishEnvironment, PublishEnvironmentStatus>
export type PublishRuns = Record<PublishEnvironment, readonly PublishRun[]>

export const buildPublishStatus = (
  runs: PublishRuns,
  provider: SitePublishProvider = SITE_PUBLISH_PROVIDER
): PublishStatus => {
  const active = Object.values(runs).some((items) =>
    items.some((run) => run.state !== 'finished')
  )
  const dev = runs.dev[0]
  const blocked = active
    ? 'A site build is queued or running. Wait for it to finish.'
    : undefined
  const reviewRequired = provider === 'infra' && !dev?.succeeded
  const snapshotRequired =
    provider === 'infra' && dev?.succeeded && !dev.hasSnapshot
  const productionBlocked =
    blocked ??
    (reviewRequired
      ? 'Build the staging preview successfully before publishing live.'
      : snapshotRequired
        ? 'Build a new staging preview to capture the article content.'
        : undefined)
  const statusFor = (
    environment: PublishEnvironment,
    blockedReason?: string,
    blockedReasonKey?: PublishEnvironmentStatus['blockedReasonKey']
  ): PublishEnvironmentStatus => {
    const good = runs[environment].find((run) => run.succeeded)
    return {
      ...(provider === 'vercel' && environment === 'dev'
        ? {
            label: new URL(VERCEL_STAGING_URL).hostname,
            siteUrl: VERCEL_STAGING_URL,
          }
        : PUBLISH_ENVIRONMENTS[environment]),
      ...(environment === 'production' &&
      provider === 'infra' &&
      dev?.hasSnapshot
        ? { reviewedStagingBuild: dev.id }
        : {}),
      canPublish: !blockedReason,
      ...(blockedReason ? { blockedReason, blockedReasonKey } : {}),
      latestRun: runs[environment][0] ?? null,
      estimatedDurationMs:
        good?.startedAt && good.finishedAt
          ? Date.parse(good.finishedAt) - Date.parse(good.startedAt)
          : null,
    }
  }
  return {
    dev: statusFor('dev', blocked, blocked ? 'buildBusy' : undefined),
    production: statusFor(
      'production',
      productionBlocked,
      blocked
        ? 'buildBusy'
        : reviewRequired
          ? 'previewRequired'
          : snapshotRequired
            ? 'snapshotRequired'
            : undefined
    ),
  }
}
