import { readFile } from 'node:fs/promises'
import { calendarResponseSchema } from '@repo/content/calendar'
import { z } from 'zod'

import { parseAdminCalendar } from './admin-calendar-import'
import { writeFileAtomic } from './atomic-write'
import { getBroadcastEventsResponse } from './broadcast-events-source'
import { allowContentFetchFailure } from './content-fetch-fallback'
import { recordContentSync, syncFailure } from './content-sync'
import { env } from './env'

const snapshotSchema = calendarResponseSchema.extend({
  generatedAt: z.string().datetime(),
})

const readSnapshot = async (filename: string) =>
  snapshotSchema.parse(JSON.parse(await readFile(filename, 'utf8')))

export async function prepareBroadcastEventsSnapshot(filename: string) {
  const source = env.BROADCAST_EVENTS_SNAPSHOT ?? filename
  const snapshot = await readSnapshot(source)
  if (source !== filename) {
    await writeFileAtomic(filename, `${JSON.stringify(snapshot, null, 2)}\n`)
  }
  recordContentSync({
    source: 'Calendar',
    status: 'reviewed',
    detail: 'Reviewed snapshot',
    capturedAt: snapshot.generatedAt,
  })
}

export async function importBroadcastEventsSnapshot(
  filename: string,
  source: string,
  configFile?: string
) {
  const events: unknown = JSON.parse(await readFile(source, 'utf8'))
  const raw =
    configFile === undefined
      ? events
      : parseAdminCalendar(
          events,
          JSON.parse(await readFile(configFile, 'utf8'))
        )
  const snapshot = calendarResponseSchema
    .extend({
      generatedAt: z.string().datetime().optional(),
    })
    .parse(raw)
  const generatedAt = snapshot.generatedAt ?? new Date().toISOString()
  await writeFileAtomic(
    filename,
    `${JSON.stringify({ generatedAt, ...snapshot }, null, 2)}\n`
  )
}

export async function syncBroadcastEventsSnapshot(
  filename: string,
  now = new Date()
): Promise<void> {
  if (env.BROADCAST_EVENTS_SNAPSHOT)
    return prepareBroadcastEventsSnapshot(filename)
  let response: Awaited<ReturnType<typeof getBroadcastEventsResponse>>
  try {
    response = await getBroadcastEventsResponse()
  } catch (error) {
    allowContentFetchFailure(
      'Broadcast calendar',
      error,
      'ALLOW_BROADCAST_EVENTS_FETCH_FAILURE'
    )
    const snapshot = await readSnapshot(filename)
    recordContentSync({
      source: 'Calendar',
      status: 'fallback',
      detail: syncFailure(error),
      capturedAt: snapshot.generatedAt,
    })
    return
  }

  recordContentSync({
    source: 'Calendar',
    status: 'live',
    detail: 'Fetched feed',
    capturedAt: now.toISOString(),
  })
  await writeFileAtomic(
    filename,
    `${JSON.stringify({ generatedAt: now.toISOString(), ...response }, null, 2)}\n`
  )
}
