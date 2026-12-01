import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { writeContentSyncReport } from '../content-sync-report'
import { syncFailure } from '../content-sync'

let root: string
const file = (name: string) => join(root, name)
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'verify-content-sync-'))
  for (const dir of [
    'observations',
    'lib/data',
    'out/media/calendar',
    'out/media/article/good',
  ]) {
    mkdirSync(file(dir), { recursive: true })
  }
  writeFileSync(
    file('lib/data/broadcast-events.snapshot.json'),
    JSON.stringify({ data: [{ id: 50 }, { id: 51 }] })
  )
  writeFileSync(
    file('out/media/calendar/index.txt'),
    '0:{"events":[{"id":50}],"referenceTime":0}'
  )
  writeFileSync(
    file('out/media/article/good/index.html'),
    '<link rel="canonical" href="https://logos.co/media/article/good"/>'
  )
  writeFileSync(file('observations/article-slugs.json'), '["good","missing"]')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

test('checks exported event IDs and canonical articles and keeps failures from other render workers', () => {
  for (const [name, source, status] of [
    ['one', 'Articles', 'live'],
    ['two', 'Contributions', 'fallback'],
    ['three', 'Contributions', 'live'],
  ]) {
    writeFileSync(
      file(`observations/${name}.json`),
      JSON.stringify({ source, status, detail: name })
    )
  }
  writeContentSyncReport(file('observations'), root)
  const { sources } = JSON.parse(
    readFileSync(file('out/content-sync.json'), 'utf8')
  )
  expect(sources).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        source: 'Calendar',
        status: 'incomplete',
        detail: expect.stringContaining('missing IDs 51'),
      }),
      expect.objectContaining({
        source: 'Articles',
        status: 'incomplete',
        detail: expect.stringContaining(
          'missing article pages: missing (1 total)'
        ),
      }),
      expect.objectContaining({ source: 'Contributions', status: 'fallback' }),
      expect.objectContaining({ source: 'Active Circles', status: 'missing' }),
    ])
  )
})

test('publishes only the HTTP status or failure category', () => {
  expect(syncFailure(new Error('Broadcast calendar request failed: 403'))).toBe(
    'HTTP 403'
  )
  expect(syncFailure(new Error('timeout loading private URL'))).toBe('Timeout')
  expect(syncFailure(new Error('private response body'))).toBe('Request failed')
})
