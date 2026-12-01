// Refreshes the committed active-circles snapshot from the live Logos API.
//
//   pnpm --filter web sync:active-circles
//
// The snapshot (`lib/data/active-circles.snapshot.json`) is the single source
// of truth shared by the `/circles` map and the `/active-circles` list, so this
// keeps the two surfaces in sync by construction. It also runs as part of the
// web build.
//
// A failed refresh keeps the committed snapshot when either the circles-only
// or the global content fallback switch is enabled. An empty circles response
// also leaves the committed snapshot in place.

import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { recordContentSync, syncFailure } from '../lib/content-sync'
import { writeFileAtomic } from '../lib/atomic-write'
import { buildActiveCirclesSnapshot } from '../lib/active-circles-source'
import type { ActiveCirclesSnapshot } from '../lib/active-circles-shared'
import { allowContentFetchFailure } from '../lib/content-fetch-fallback'

const OUTPUT_PATH = join(
  import.meta.dirname,
  '..',
  'lib',
  'data',
  'active-circles.snapshot.json'
)

function recordSnapshot(
  snapshot: ActiveCirclesSnapshot,
  status: 'live' | 'fallback' | 'incomplete',
  reason: string
) {
  recordContentSync({
    source: 'Active Circles',
    status,
    detail: `${reason}; ${snapshot.circles.length} circles`,
    capturedAt: snapshot.generatedAt,
  })
}

function recordFallback(reason: string) {
  recordSnapshot(
    JSON.parse(readFileSync(OUTPUT_PATH, 'utf8')),
    'fallback',
    reason
  )
}

async function main(): Promise<void> {
  let snapshot: ActiveCirclesSnapshot
  try {
    snapshot = await buildActiveCirclesSnapshot(new Date())
  } catch (error) {
    allowContentFetchFailure(
      'Active circles',
      error,
      'ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE'
    )
    recordFallback(syncFailure(error))
    return
  }

  if (snapshot.circles.length === 0) {
    recordFallback('Empty upstream list')
    console.warn(
      '[sync-active-circles] API returned 0 active circles, keeping the existing committed snapshot.'
    )
    return
  }

  const incomplete = snapshot.stats.some((stat) => stat.value === null)
  recordSnapshot(
    snapshot,
    incomplete ? 'incomplete' : 'live',
    incomplete ? 'Missing circle statistics' : 'Fetched feed'
  )
  mkdirSync(dirname(OUTPUT_PATH), { recursive: true })
  await writeFileAtomic(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`)

  console.log(
    `[sync-active-circles] wrote ${snapshot.circles.length} active circles ` +
      `(active since ${snapshot.activeSinceDate}) to ${OUTPUT_PATH}`
  )
}

await main()
