import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { NextRequest } from 'next/server'
import { createSitePublishHandlers } from '../handlers'
import type { PublishProvider } from '../provider'
import { PublishBlockedError } from '../trigger-publish'

const request = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest('https://cms.example.com/api/site-publish', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      origin: 'https://cms.example.com',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
  })
const setup = (
  authenticated = true,
  provider: PublishProvider = 'infra',
  {
    role = 'admin',
    productionAllowed = true,
  }: { role?: string; productionAllowed?: boolean } = {}
) => {
  const submitted: unknown[] = []
  return {
    submitted,
    handlers: createSitePublishHandlers(
      {
        authenticate: async () => (authenticated ? { id: 1, role } : null),
        isProductionAllowed: () => productionAllowed,
        recordProductionPublish: async () => undefined,
        loadPublishStatus: async () => ({
          fetchedAt: '2026-12-10T00:00:00.000Z',
          status: {
            dev: {
              canPublish: true,
              estimatedDurationMs: null,
              label: 'dev.logos.co',
              latestRun: null,
              siteUrl: 'https://dev.logos.co',
            },
            production: {
              canPublish: true,
              estimatedDurationMs: null,
              label: 'logos.co',
              latestRun: null,
              siteUrl: 'https://logos.co',
            },
          },
        }),
        triggerPublish: async (...args) => {
          submitted.push(args)
          return { environment: args[0], label: 'test' }
        },
      },
      provider
    ),
  }
}
describe('site publish HTTP handlers', () => {
  it('checks authentication before accessing deployment configuration', async () => {
    const { handlers, submitted } = setup(false)
    assert.equal((await handlers.GET(request({}))).status, 401)
    assert.equal(
      (await handlers.POST(request({ environment: 'dev' }))).status,
      401
    )
    assert.deepEqual(submitted, [])
  })
  it('rejects cross-origin and non-JSON requests', async () => {
    const invalidHeaders: Array<Record<string, string>> = [
      { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      { 'content-type': 'text/plain' },
    ]
    for (const headers of invalidHeaders) {
      const { handlers, submitted } = setup()
      assert.equal(
        (await handlers.POST(request({ environment: 'dev' }, headers))).status,
        403
      )
      assert.deepEqual(submitted, [])
    }
  })
  it('requires an environment and a positive reviewed build for production', async () => {
    for (const body of [
      null,
      {},
      { environment: 'invalid' },
      { environment: 'production' },
      { environment: 'production', previewBuild: -1 },
    ]) {
      assert.equal((await setup().handlers.POST(request(body))).status, 400)
    }
  })
  it('accepts a reviewed production request', async () => {
    const { handlers, submitted } = setup()
    assert.equal(
      (
        await handlers.POST(
          request({ environment: 'production', previewBuild: 42 })
        )
      ).status,
      202
    )
    assert.deepEqual(submitted, [['production', 42]])
  })
  it('accepts a Vercel production request without a staging build', async () => {
    const { handlers, submitted } = setup(true, 'vercel')
    assert.equal(
      (await handlers.POST(request({ environment: 'production' }))).status,
      202
    )
    assert.deepEqual(submitted, [['production', undefined]])
  })
  it('returns a conflict for a stale preview', async () => {
    const handlers = createSitePublishHandlers({
      authenticate: async () => ({ id: 1, role: 'admin' }),
      isProductionAllowed: () => true,
      recordProductionPublish: async () => undefined,
      loadPublishStatus: setup().handlers.GET as never,
      triggerPublish: async () => {
        throw new PublishBlockedError('Review the latest preview')
      },
    })
    assert.equal(
      (
        await handlers.POST(
          request({ environment: 'production', previewBuild: 42 })
        )
      ).status,
      409
    )
  })
  it('rejects malformed JSON without submitting a build', async () => {
    const { handlers, submitted } = setup()
    const malformed = new NextRequest(
      'https://cms.example.com/api/site-publish',
      {
        method: 'POST',
        body: '{',
        headers: {
          'content-type': 'application/json',
          'sec-fetch-site': 'same-origin',
        },
      }
    )
    assert.equal((await handlers.POST(malformed)).status, 400)
    assert.deepEqual(submitted, [])
  })
  it('maps GitHub Actions failures to 502 for status reads and submissions', async () => {
    const handlers = createSitePublishHandlers({
      authenticate: async () => ({ id: 1 }),
      recordProductionPublish: async () => undefined,
      loadPublishStatus: async () => {
        throw new Error('GitHub Actions unavailable')
      },
      triggerPublish: async () => {
        throw new Error('GitHub Actions unavailable')
      },
    })
    for (const response of [
      await handlers.GET(request({})),
      await handlers.POST(request({ environment: 'dev' })),
    ]) {
      assert.equal(response.status, 502)
      assert.deepEqual(await response.json(), {
        error: 'GitHub Actions unavailable',
      })
    }
  })
  it('hides raw GitHub client errors from editors', async () => {
    const handlers = createSitePublishHandlers({
      authenticate: async () => ({ id: 1 }),
      recordProductionPublish: async () => undefined,
      loadPublishStatus: async () => {
        throw Object.assign(new Error('Bad credentials for app 123'), {
          status: 401,
        })
      },
      triggerPublish: async () => assert.fail('must not publish'),
    })
    const originalError = console.error
    console.error = () => undefined
    try {
      const response = await handlers.GET(request({}))
      assert.equal(response.status, 502)
      assert.deepEqual(await response.json(), {
        error: 'Site publishing failed',
      })
    } finally {
      console.error = originalError
    }
  })
  it('records who published a live build', async () => {
    const recorded: number[] = []
    const handlers = createSitePublishHandlers({
      authenticate: async () => ({ id: 7, role: 'admin' }),
      isProductionAllowed: () => true,
      recordProductionPublish: async (userId) => {
        recorded.push(userId)
      },
      loadPublishStatus: async () => assert.fail('not used'),
      triggerPublish: async (environment) => ({ environment, label: 'Live' }),
    })
    await handlers.POST(request({ environment: 'dev' }))
    assert.deepEqual(recorded, [])
    const response = await handlers.POST(
      request({ environment: 'production', previewBuild: 12 })
    )
    assert.equal(response.status, 202)
    assert.deepEqual(recorded, [7])
  })

  it('blocks editors from publishing live while allowing staging builds', async () => {
    const { handlers, submitted } = setup(true, 'vercel', { role: 'editor' })

    const statusRes = await handlers.GET(request({}))
    assert.equal(statusRes.status, 200)
    const statusJson = await statusRes.json()
    assert.equal(statusJson.status.dev.canPublish, true)
    assert.equal(statusJson.status.production.canPublish, false)
    assert.equal(statusJson.status.production.blockedReasonKey, 'adminRequired')

    const liveRes = await handlers.POST(request({ environment: 'production' }))
    assert.equal(liveRes.status, 403)
    const devRes = await handlers.POST(request({ environment: 'dev' }))
    assert.equal(devRes.status, 202)
    assert.deepEqual(submitted, [['dev', undefined]])
  })

  it('blocks live publishing on staging and Vercel instances even for admins', async () => {
    const { handlers, submitted } = setup(true, 'vercel', {
      role: 'admin',
      productionAllowed: false,
    })

    const statusRes = await handlers.GET(request({}))
    assert.equal(statusRes.status, 200)
    const statusJson = await statusRes.json()
    assert.equal(statusJson.status.dev.canPublish, true)
    assert.equal(statusJson.status.production.canPublish, false)
    assert.equal(
      statusJson.status.production.blockedReasonKey,
      'productionDisabled'
    )

    const liveRes = await handlers.POST(request({ environment: 'production' }))
    assert.equal(liveRes.status, 403)
    const devRes = await handlers.POST(request({ environment: 'dev' }))
    assert.equal(devRes.status, 202)
    assert.deepEqual(submitted, [['dev', undefined]])
  })
})
