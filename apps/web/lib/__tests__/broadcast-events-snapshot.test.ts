import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import {
  importBroadcastEventsSnapshot,
  prepareBroadcastEventsSnapshot,
  syncBroadcastEventsSnapshot,
} from '../broadcast-events-snapshot'
import snapshot from '../data/broadcast-events.snapshot.json'

const state = vi.hoisted(() => ({
  BROADCAST_EVENTS_SNAPSHOT: undefined as string | undefined,
  ALLOW_CONTENT_FETCH_FAILURE: false,
  ALLOW_BROADCAST_EVENTS_FETCH_FAILURE: false,
}))
vi.mock('@/lib/env', () => ({ env: state }))
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }))

let directory: string
let filename: string

beforeEach(async () => {
  state.BROADCAST_EVENTS_SNAPSHOT = undefined
  state.ALLOW_CONTENT_FETCH_FAILURE = false
  state.ALLOW_BROADCAST_EVENTS_FETCH_FAILURE = false
  directory = await mkdtemp(join(tmpdir(), 'broadcast-events-'))
  filename = join(directory, 'events.json')
  await writeFile(filename, JSON.stringify(snapshot))
})

afterEach(async () => {
  vi.restoreAllMocks()
  await rm(directory, { recursive: true, force: true })
})

describe('broadcast event snapshot refresh', () => {
  test('builds from the committed snapshot with no network or file mutation', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Offline'))
    const before = await readFile(filename, 'utf8')
    await prepareBroadcastEventsSnapshot(filename)
    expect(await readFile(filename, 'utf8')).toBe(before)
    expect(fetch).not.toHaveBeenCalled()
  })

  test('imports a complete export including notes and links, omitting internal fields', async () => {
    const source = join(directory, 'export.json')
    const event = {
      ...snapshot.data[0],
      notes: 'Broadcast notes',
      links: ['https://logos.co'],
    }
    await writeFile(
      source,
      JSON.stringify({
        success: true,
        data: [{ ...event, totalPlaysDuringOrganic: 120 }],
      })
    )
    await importBroadcastEventsSnapshot(filename, source)
    const result = JSON.parse(await readFile(filename, 'utf8'))
    expect(result.data).toEqual([event])
    expect(new Date(result.generatedAt).toISOString()).toBe(result.generatedAt)
    await importBroadcastEventsSnapshot(filename, filename)
    expect(JSON.parse(await readFile(filename, 'utf8'))).toEqual(result)
  })

  test('replaces the schedule from the two dashboard responses', async () => {
    const events = join(directory, 'events.json')
    const config = join(directory, 'config.json')
    const original = snapshot.data[0]!
    const base = { ...original, type: undefined, totalConcurrentListeners: 12 }
    await writeFile(
      events,
      JSON.stringify({
        success: true,
        data: [
          { ...base, typeId: 1, notes: null },
          { ...base, id: 52, typeId: 2, notes: '', links: [] },
          {
            ...base,
            id: 53,
            typeId: 7,
            notes: 'New note',
            links: ['https://logos.co'],
          },
        ],
      })
    )
    await writeFile(
      config,
      JSON.stringify({
        success: true,
        data: {
          types: [
            { id: 1, label: 'Renamed', value: 'renamed' },
            { id: 7, label: 'Workshop', value: 'workshop' },
          ],
        },
      })
    )
    await importBroadcastEventsSnapshot(filename, events, config)
    const result = JSON.parse(await readFile(filename, 'utf8'))
    expect(result.data).toEqual([
      {
        ...original,
        type: { label: 'Renamed', value: 'renamed' },
        notes: null,
      },
      {
        ...original,
        id: 52,
        type: { label: 'Tuesday Circle', value: 'tuesday-circle' },
        notes: '',
        links: [],
      },
      {
        ...original,
        id: 53,
        type: { label: 'Workshop', value: 'workshop' },
        notes: 'New note',
        links: ['https://logos.co'],
      },
    ])
  })

  test.each([
    { typeId: 99 },
    { typeId: 1, notes: undefined },
    { typeId: 1, links: undefined },
  ])(
    'keeps the snapshot intact for incomplete admin data %j',
    async (fields) => {
      const events = join(directory, 'events.json')
      const config = join(directory, 'config.json')
      await writeFile(
        events,
        JSON.stringify({
          success: true,
          data: [{ ...snapshot.data[0], ...fields }],
        })
      )
      await writeFile(
        config,
        JSON.stringify({ success: true, data: { types: [] } })
      )
      const before = await readFile(filename, 'utf8')
      await expect(
        importBroadcastEventsSnapshot(filename, events, config)
      ).rejects.toThrow()
      expect(await readFile(filename, 'utf8')).toBe(before)
    }
  )

  test('preserves the reviewed file when an export omits notes', async () => {
    const source = join(directory, 'export.json')
    await writeFile(
      source,
      JSON.stringify({
        success: true,
        data: [{ ...snapshot.data[0], notes: undefined }],
      })
    )
    const before = await readFile(filename, 'utf8')
    await expect(
      importBroadcastEventsSnapshot(filename, source)
    ).rejects.toThrow()
    expect(await readFile(filename, 'utf8')).toBe(before)
  })

  test('reuses the reviewed staging snapshot without fetching or changing its capture time', async () => {
    const reviewed = join(directory, 'reviewed.json')
    await writeFile(reviewed, JSON.stringify({ ...snapshot, data: [] }))
    state.BROADCAST_EVENTS_SNAPSHOT = reviewed
    const network = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Offline'))
    await syncBroadcastEventsSnapshot(filename)
    expect(JSON.parse(await readFile(filename, 'utf8'))).toEqual({
      ...snapshot,
      data: [],
    })
    expect(network).not.toHaveBeenCalled()
  })

  test('fails on an invalid reviewed snapshot instead of fetching different live data', async () => {
    state.BROADCAST_EVENTS_SNAPSHOT = filename
    await writeFile(
      filename,
      JSON.stringify({ ...snapshot, generatedAt: 'invalid' })
    )
    const network = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(snapshot))
    await expect(syncBroadcastEventsSnapshot(filename)).rejects.toThrow()
    expect(network).not.toHaveBeenCalled()
  })

  test('writes validated public fields and a capture time', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({
        success: true,
        data: [{ ...snapshot.data[0], totalPlaysDuringOrganic: 100 }],
      })
    )
    const now = new Date('2026-11-28T00:00:00.000Z')
    await syncBroadcastEventsSnapshot(filename, now)
    expect(JSON.parse(await readFile(filename, 'utf8'))).toEqual({
      generatedAt: now.toISOString(),
      success: true,
      data: [snapshot.data[0]],
    })
  })

  test('records a successful empty list so deleted events do not return', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ success: true, data: [] })
    )
    await syncBroadcastEventsSnapshot(filename)
    expect(JSON.parse(await readFile(filename, 'utf8')).data).toEqual([])
  })

  test('fails by default and does not overwrite the snapshot on a 403', async () => {
    const before = await readFile(filename, 'utf8')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Sign in', { status: 403 })
    )
    await expect(syncBroadcastEventsSnapshot(filename)).rejects.toThrow('403')
    expect(await readFile(filename, 'utf8')).toBe(before)
  })

  test.each([
    'ALLOW_CONTENT_FETCH_FAILURE',
    'ALLOW_BROADCAST_EVENTS_FETCH_FAILURE',
  ] as const)(
    'keeps the last valid snapshot when %s is enabled',
    async (flag) => {
      state[flag] = true
      const before = await readFile(filename, 'utf8')
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(
        new TypeError('Failed to fetch')
      )
      await syncBroadcastEventsSnapshot(filename)
      expect(await readFile(filename, 'utf8')).toBe(before)
    }
  )

  test.each([
    '<html>Sign in</html>',
    JSON.stringify({ success: true, data: [{ date: 'invalid' }] }),
  ])(
    'does not replace the snapshot with a malformed response',
    async (body) => {
      state.ALLOW_CONTENT_FETCH_FAILURE = true
      const before = await readFile(filename, 'utf8')
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body))
      await syncBroadcastEventsSnapshot(filename)
      expect(await readFile(filename, 'utf8')).toBe(before)
    }
  )

  test('requires a valid existing snapshot even when fallback is enabled', async () => {
    state.ALLOW_CONTENT_FETCH_FAILURE = true
    await writeFile(filename, JSON.stringify({ success: false, data: [] }))
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'))
    await expect(syncBroadcastEventsSnapshot(filename)).rejects.toThrow()
  })
})
