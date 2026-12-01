import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { env } from './env'

export const syncSources = [
  'Calendar',
  'Articles',
  'Contributions',
  'Active Circles',
  'Winnable Issues',
] as const
export type SyncSource = (typeof syncSources)[number]
export interface SyncObservation {
  source: SyncSource
  status: 'live' | 'reviewed' | 'fallback' | 'incomplete'
  detail: string
  capturedAt?: string
}

// Each static-render worker owns its files. A later successful read cannot erase a fallback.
export function recordContentSync(row: SyncObservation) {
  if (!env.CONTENT_SYNC_DIR) return
  const key = createHash('sha256').update(row.detail).digest('hex').slice(0, 16)
  writeFileSync(
    join(
      env.CONTENT_SYNC_DIR,
      `${row.source}-${process.pid}-${row.status}-${key}.json`
    ),
    JSON.stringify({
      ...row,
      capturedAt:
        row.capturedAt ??
        (row.status === 'live' ? new Date().toISOString() : undefined),
    })
  )
}

// Only publish a status category. Upstream error bodies and URLs can contain credentials.
export function syncFailure(error: unknown): string {
  if (!(error instanceof Error)) return 'Request failed'
  const status = error.message.match(/(?:failed:|http|status)\s*([45]\d\d)\b/i)
  if (status) return `HTTP ${status[1]}`
  if (/timeout|timed out/i.test(error.name + error.message)) return 'Timeout'
  if (error.name === 'ZodError') return 'Invalid response'
  return 'Request failed'
}
