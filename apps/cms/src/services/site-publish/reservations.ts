import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'
import type { PublishEnvironment } from './environments'
import type { PublishProvider } from './provider'
import type { PublishStatusResult } from './load-publish-status'

export interface PublishReservation {
  token: string
  environment: PublishEnvironment
  baselineBuild: number
  provider?: PublishProvider | null
  createdAt?: Date
}

export interface PublishReservations {
  acquire: (
    environment: PublishEnvironment,
    baselineBuild: number,
    provider?: PublishProvider
  ) => Promise<PublishReservation | null>
  read: () => Promise<PublishReservation | null>
  release: (token: string) => Promise<void>
}

export const createPublishReservations = (
  db: Pick<Payload['db'], 'pool' | 'schemaName'>
): PublishReservations => {
  const schema = (db.schemaName ?? 'payload').replaceAll('"', '""')
  const table = `"${schema}"."site_publish_reservations"`
  return {
    acquire: async (environment, baselineBuild, provider = 'infra') => {
      const reservation = {
        token: randomUUID(),
        environment,
        baselineBuild,
        provider,
      }
      // The unique key serialises both environments across all CMS replicas.
      const result = await db.pool.query(
        `INSERT INTO ${table} (key, token, environment, baseline_build, provider, created_at, updated_at)
         VALUES ('site', $1, $2, $3, $4, NOW(), NOW())
         ON CONFLICT (key) DO NOTHING RETURNING token`,
        [reservation.token, environment, baselineBuild, provider]
      )
      return result.rowCount ? reservation : null
    },
    read: async () => {
      const result = await db.pool.query<PublishReservation>(
        `SELECT token, environment, baseline_build::float8 AS "baselineBuild", provider, created_at AS "createdAt" FROM ${table} WHERE key = 'site'`
      )
      return result.rows[0] ?? null
    },
    release: async (token) => {
      await db.pool.query(`DELETE FROM ${table} WHERE token = $1`, [token])
    },
  }
}

export const withPublishReservation =
  (
    loadStatus: () => Promise<PublishStatusResult>,
    reservations: PublishReservations,
    provider: PublishProvider = 'infra'
  ): (() => Promise<PublishStatusResult>) =>
  async () => {
    // Read the reservation first: a new request may be created during the API read.
    const reservation = await reservations.read()
    const result = await loadStatus()
    if (!reservation) return result
    const latest = result.status[reservation.environment].latestRun
    const sameProvider = (reservation.provider ?? 'infra') === provider
    const vercelExpired =
      reservation.provider === 'vercel' &&
      reservation.createdAt &&
      Date.now() - reservation.createdAt.getTime() >= 20 * 60_000
    const buildAppeared =
      sameProvider &&
      latest &&
      (latest.state === 'queued' ||
        (latest.id > reservation.baselineBuild &&
          (provider === 'infra' ||
            latest.id >= (reservation.createdAt?.getTime() ?? 0))))
    if (vercelExpired || buildAppeared) {
      await reservations.release(reservation.token)
      return result
    }
    const blockedReason = 'A build request is awaiting confirmation.'
    return {
      ...result,
      status: {
        dev: {
          ...result.status.dev,
          canPublish: false,
          blockedReason,
          blockedReasonKey: 'requestPending',
        },
        production: {
          ...result.status.production,
          canPublish: false,
          blockedReason,
          blockedReasonKey: 'requestPending',
        },
      },
    }
  }
