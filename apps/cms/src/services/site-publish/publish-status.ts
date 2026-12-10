import { VERCEL_STAGING_URL, type PublishProvider } from './provider'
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
    | 'productionDisabled'
    | 'adminRequired'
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
  provider: PublishProvider = 'infra'
): PublishStatus => {
  const active = Object.values(runs).some((items) =>
    items.some((run) => run.state !== 'finished')
  )
  const dev = runs.dev[0]
  const needsPreview = provider === 'infra' && !dev?.succeeded
  const needsSnapshot =
    provider === 'infra' && dev?.succeeded && !dev.hasSnapshot
  const blocked = active
    ? 'A site build is queued or running. Wait for it to finish.'
    : undefined
  const productionBlocked =
    blocked ??
    (needsPreview
      ? 'Build the staging preview successfully before publishing live.'
      : needsSnapshot
        ? 'Build a new staging preview to capture the article content.'
        : undefined)
  const statusFor = (
    environment: PublishEnvironment,
    blockedReason?: string,
    blockedReasonKey?: PublishEnvironmentStatus['blockedReasonKey']
  ): PublishEnvironmentStatus => {
    const good = runs[environment].find((run) => run.succeeded)
    const target =
      provider === 'vercel' && environment === 'dev'
        ? {
            siteUrl: VERCEL_STAGING_URL,
            label: new URL(VERCEL_STAGING_URL).hostname,
          }
        : PUBLISH_ENVIRONMENTS[environment]
    return {
      ...target,
      ...(environment === 'production' &&
      provider === 'infra' &&
      dev?.succeeded &&
      dev.hasSnapshot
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
        : needsPreview
          ? 'previewRequired'
          : needsSnapshot
            ? 'snapshotRequired'
            : undefined
    ),
  }
}

export const applyProductionPublishGate = (
  status: PublishStatus,
  gate: { isAdmin: boolean; productionAllowed: boolean }
): PublishStatus => {
  if (!gate.productionAllowed) {
    return {
      ...status,
      production: {
        ...status.production,
        canPublish: false,
        blockedReason: 'Live publishing is disabled on this CMS instance.',
        blockedReasonKey: 'productionDisabled',
      },
    }
  }
  if (!gate.isAdmin) {
    return {
      ...status,
      production: {
        ...status.production,
        canPublish: false,
        blockedReason: 'Only administrators can publish live.',
        blockedReasonKey: 'adminRequired',
      },
    }
  }
  return status
}
