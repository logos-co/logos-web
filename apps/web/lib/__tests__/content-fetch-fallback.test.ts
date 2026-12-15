import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { envStub } = vi.hoisted(() => ({
  envStub: {
    ALLOW_CONTENT_FETCH_FAILURE: false,
    ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE: false,
  },
}))

vi.mock('@/lib/env', () => ({ env: envStub }))
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

const gatewayTimeout = {
  ok: false,
  status: 504,
  text: async () => '<html>504 Gateway Time-out</html>',
}

beforeEach(() => {
  envStub.ALLOW_CONTENT_FETCH_FAILURE = false
  envStub.ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE = false
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('active circles outage', () => {
  it('fails instead of writing a half-fetched snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(gatewayTimeout))
    vi.resetModules()
    const { buildActiveCirclesSnapshot } =
      await import('@/lib/active-circles-source')

    await expect(buildActiveCirclesSnapshot(new Date())).rejects.toThrow(
      /GraphQL request failed: 504/
    )
  })
})

describe('active circles partial answer', () => {
  it('fails when the API returns errors next to data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: {}, errors: [{ message: 'timeout' }] }),
      })
    )
    vi.resetModules()
    const { buildActiveCirclesSnapshot } =
      await import('@/lib/active-circles-source')

    await expect(buildActiveCirclesSnapshot(new Date())).rejects.toThrow(
      /returned errors.*timeout/
    )
  })
})

describe('allowContentFetchFailure', () => {
  it('rethrows unless ALLOW_CONTENT_FETCH_FAILURE is set', async () => {
    const { allowContentFetchFailure } =
      await import('@/lib/content-fetch-fallback')
    const error = new Error('down')

    expect(() => allowContentFetchFailure('Source', error)).toThrow(error)
    envStub.ALLOW_CONTENT_FETCH_FAILURE = true
    expect(() => allowContentFetchFailure('Source', error)).not.toThrow()
  })

  it('allows the circles snapshot independently of the other sources', async () => {
    const { allowContentFetchFailure } =
      await import('@/lib/content-fetch-fallback')
    const error = new Error('upstream 504')
    const onCirclesFailure = () =>
      allowContentFetchFailure(
        'Active circles',
        error,
        'ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE'
      )

    expect(onCirclesFailure).toThrow(error)
    envStub.ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE = true
    expect(onCirclesFailure).not.toThrow()
    expect(() => allowContentFetchFailure('Broadcast events', error)).toThrow(
      error
    )
  })
})
