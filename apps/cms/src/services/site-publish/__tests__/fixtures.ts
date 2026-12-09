import type { PublishRun } from '../publish-status'
import type { PublishReservation, PublishReservations } from '../reservations'

export const run = (overrides: Partial<PublishRun> = {}): PublishRun => ({
  id: 10,
  runUrl: 'https://github.com/example/site/actions/runs/10',
  state: 'finished',
  conclusion: 'SUCCESS',
  succeeded: true,
  hasSnapshot: true,
  startedAt: '2026-10-01T10:00:00Z',
  finishedAt: '2026-10-01T10:07:00Z',
  ...overrides,
})

export const memoryReservations = (
  clock: { now: number } = { now: 0 },
  ttlMs = 600_000
): PublishReservations => {
  const rows = new Map<string, PublishReservation & { expiresAt: number }>()
  let nextToken = 0
  const active = () =>
    [...rows.values()].filter((row) => row.expiresAt > clock.now)
  return {
    acquire: async (environment, baselineBuild) => {
      const existing = rows.get(environment)
      if (existing && existing.expiresAt > clock.now) return null
      const reservation = {
        environment,
        baselineBuild,
        token: String(++nextToken),
      }
      rows.set(environment, { ...reservation, expiresAt: clock.now + ttlMs })
      return reservation
    },
    read: async () =>
      active().map(({ token, environment, baselineBuild }) => ({
        token,
        environment,
        baselineBuild,
      })),
    release: async (token) => {
      for (const [key, row] of rows) if (row.token === token) rows.delete(key)
    },
  }
}
