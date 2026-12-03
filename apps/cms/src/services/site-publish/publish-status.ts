import { PUBLISH_ENVIRONMENTS, type PublishEnvironment } from './environments'

export interface PublishRun {
  conclusion: string | null
  finishedAt: string | null
  id: number
  runUrl: string
  startedAt: string | null
  state: 'queued' | 'running' | 'finished'
  succeeded: boolean
}

export interface PublishEnvironmentStatus {
  blockedReason?: string
  blockedReasonKey?: 'buildBusy' | 'requestPending'
  canPublish: boolean
  estimatedDurationMs: number | null
  label: string
  latestRun: PublishRun | null
  siteUrl: string
}

export type PublishStatus = Record<PublishEnvironment, PublishEnvironmentStatus>
export type PublishRuns = Record<PublishEnvironment, readonly PublishRun[]>

export const buildPublishStatus = (runs: PublishRuns): PublishStatus => {
  const active = Object.values(runs).some((items) =>
    items.some((run) => run.state !== 'finished')
  )
  const blocked = active
    ? 'A site build is queued or running. Wait for it to finish.'
    : undefined
  const statusFor = (
    environment: PublishEnvironment
  ): PublishEnvironmentStatus => {
    const good = runs[environment].find((run) => run.succeeded)
    return {
      ...PUBLISH_ENVIRONMENTS[environment],
      canPublish: !active,
      ...(blocked
        ? { blockedReason: blocked, blockedReasonKey: 'buildBusy' }
        : {}),
      latestRun: runs[environment][0] ?? null,
      estimatedDurationMs:
        good?.startedAt && good.finishedAt
          ? Date.parse(good.finishedAt) - Date.parse(good.startedAt)
          : null,
    }
  }
  return {
    dev: statusFor('dev'),
    production: statusFor('production'),
  }
}
