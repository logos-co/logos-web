import { PUBLISH_ENVIRONMENTS, type PublishEnvironment } from './environments'
import type { PublishStatusResult } from './load-publish-status'
import { DispatchUncertainError } from './dispatch-error'
import {
  withPublishReservation,
  type PublishReservations,
} from './reservations'

export class PublishBlockedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PublishBlockedError'
  }
}

export interface TriggerPublishDependencies {
  dispatch: (environment: PublishEnvironment) => Promise<void>
  loadStatus: () => Promise<PublishStatusResult>
  reservations: PublishReservations
}

export const createTriggerPublish = ({
  dispatch,
  loadStatus,
  reservations,
}: TriggerPublishDependencies): ((
  environment: PublishEnvironment
) => Promise<{ environment: PublishEnvironment; label: string }>) => {
  return async (environment) => {
    const initial = await withPublishReservation(loadStatus, reservations)()
    if (!initial.status[environment].canPublish) {
      throw new PublishBlockedError(
        initial.status[environment].blockedReason ??
          'This site cannot be published now.'
      )
    }
    const latest = initial.status[environment].latestRun
    const reservation = await reservations.acquire(
      environment,
      latest && latest.id > 0 ? latest.id : 0
    )
    if (!reservation)
      throw new PublishBlockedError(
        'A build request is already awaiting confirmation from GitHub Actions.'
      )
    try {
      const { status } = await loadStatus()
      if (status[environment].latestRun?.id !== latest?.id) {
        throw new PublishBlockedError(
          'The GitHub Actions build history changed. Refresh before submitting a build.'
        )
      }
      if (!status[environment].canPublish) {
        throw new PublishBlockedError(
          status[environment].blockedReason ??
            'This site cannot be published now.'
        )
      }
      await dispatch(environment)
      return { environment, label: PUBLISH_ENVIRONMENTS[environment].label }
    } catch (error) {
      if (!(error instanceof DispatchUncertainError)) {
        await reservations.release(reservation.token)
      }
      throw error
    }
  }
}
