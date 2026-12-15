import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'
import type { PublishEnvironment } from './environments'
import type { PublishStatusResult } from './load-publish-status'
import type { PublishProvider } from './provider'

export const PUBLISH_RESERVATION_TTL_MS = 10 * 60 * 1000

export interface PublishReservation {
  token: string
  environment: PublishEnvironment
  baselineBuild: number
}

export interface PublishReservations {
  acquire: (
    environment: PublishEnvironment,
    baselineBuild: number
  ) => Promise<PublishReservation | null>
  read: () => Promise<PublishReservation[]>
  release: (token: string) => Promise<void>
}

export const createPublishReservations = (
  db: Pick<Payload['db'], 'pool' | 'schemaName'>,
  ttlMs: number = PUBLISH_RESERVATION_TTL_MS
): PublishReservations => {
  const schema = (db.schemaName ?? 'payload').replaceAll('"', '""')
  const table = `"${schema}"."site_publish_reservations"`
  return {
    acquire: async (environment, baselineBuild) => {
      const reservation = { token: randomUUID(), environment, baselineBuild }
      const result = await db.pool.query(
        `INSERT INTO ${table} AS reservation (key, token, environment, baseline_build, expires_at, created_at, updated_at)
         VALUES ($2, $1, $2, $3, NOW() + $4 * INTERVAL '1 millisecond', NOW(), NOW())
         ON CONFLICT (key) DO UPDATE SET
           token = EXCLUDED.token, environment = EXCLUDED.environment,
           baseline_build = EXCLUDED.baseline_build, expires_at = EXCLUDED.expires_at,
           created_at = NOW(), updated_at = NOW()
         WHERE reservation.expires_at <= NOW()
         RETURNING token`,
        [reservation.token, environment, baselineBuild, ttlMs]
      )
      return result.rowCount ? reservation : null
    },
    read: async () => {
      const result = await db.pool.query<PublishReservation>(
        `SELECT token, environment, baseline_build::float8 AS "baselineBuild" FROM ${table}
         WHERE expires_at > NOW() ORDER BY key`
      )
      return result.rows
    },
    release: async (token) => {
      await db.pool.query(`DELETE FROM ${table} WHERE token = $1`, [token])
    },
  }
}

export const REQUEST_PENDING_REASON =
  'A build request is awaiting confirmation from GitHub Actions.'

export const blockedEnvironments = (
  environment: PublishEnvironment,
  provider: PublishProvider
): PublishEnvironment[] =>
  provider === 'infra' ? ['dev', 'production'] : [environment]

export const withPublishReservation =
  (
    loadStatus: () => Promise<PublishStatusResult>,
    reservations: PublishReservations,
    provider: PublishProvider = 'infra'
  ): (() => Promise<PublishStatusResult>) =>
  async () => {
    // Read the reservation first: a new request may be created during the API read.
    const pending = await reservations.read()
    const result = await loadStatus()
    const blocked = new Set<PublishEnvironment>()
    for (const reservation of pending) {
      const latest = result.status[reservation.environment].latestRun
      if (
        latest &&
        (latest.state === 'queued' || latest.id > reservation.baselineBuild)
      ) {
        await reservations.release(reservation.token)
        continue
      }
      for (const environment of blockedEnvironments(
        reservation.environment,
        provider
      ))
        blocked.add(environment)
    }
    if (blocked.size === 0) return result
    const status = { ...result.status }
    for (const environment of blocked) {
      status[environment] = {
        ...status[environment],
        canPublish: false,
        blockedReason: REQUEST_PENDING_REASON,
        blockedReasonKey: 'requestPending',
      }
    }
    return { ...result, status }
  }
