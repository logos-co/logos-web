import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { NextRequest } from 'next/server'
import type { Payload } from 'payload'

import {
  createPressPublishGetHandler,
  createPressPublishPostHandler,
} from '../handlers'
import type { PressPublishInput } from '../publish-record'

const request = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest('https://cms.example.com/api/press-publish', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
  })

const setup = ({
  user = { id: 4 } as { id: number } | null,
  ok = true,
  configure = () => undefined,
}: {
  user?: { id: number } | null
  ok?: boolean
  configure?: () => void
} = {}) => {
  const published: PressPublishInput[] = []
  const handler = createPressPublishPostHandler({
    getPayload: async () =>
      ({ auth: async () => ({ user }) }) as unknown as Payload,
    configureGithub: configure,
    productionAllowed: () => true,
    publish: async (input) => {
      published.push(input)
      return ok
        ? { ok, steps: [] }
        : { ok, steps: [], error: 'A site build is running.' }
    },
  })
  return { handler, published }
}

const body = {
  collection: 'press-articles',
  id: 3,
  target: 'live',
  action: 'publish',
}

describe('press publish route', () => {
  it('runs the publish for a signed-in editor', async () => {
    const { handler, published } = setup()
    const response = await handler(request(body))
    assert.equal(response.status, 200)
    assert.deepEqual(
      published.map(({ collection, id, target, action, user }) => ({
        collection,
        id,
        target,
        action,
        user,
      })),
      [{ ...body, user: { id: 4 } }]
    )
  })

  it('returns the failed steps with 409', async () => {
    const { handler } = setup({ ok: false })
    const response = await handler(request(body))
    assert.equal(response.status, 409)
    assert.equal(
      ((await response.json()) as { error: string }).error,
      'A site build is running.'
    )
  })

  it('requires a session, a same-origin JSON request and a valid body', async () => {
    assert.equal(
      (await setup({ user: null }).handler(request(body))).status,
      401
    )
    const invalidHeaders: Array<Record<string, string>> = [
      { 'sec-fetch-site': 'cross-site' },
      { 'content-type': 'text/plain' },
    ]
    for (const headers of invalidHeaders) {
      const { handler, published } = setup()
      assert.equal((await handler(request(body, headers))).status, 403)
      assert.deepEqual(published, [])
    }
    for (const invalid of [
      { ...body, collection: 'pages' },
      { ...body, target: 'production' },
      { ...body, action: 'delete' },
      { ...body, id: 'x' },
    ]) {
      const { handler, published } = setup()
      assert.equal((await handler(request(invalid))).status, 400)
      assert.deepEqual(published, [])
    }
  })

  it('reports missing GitHub configuration without running anything', async () => {
    const { handler, published } = setup({
      configure: () => {
        throw new Error('GITHUB_APP_ID is missing')
      },
    })
    assert.equal((await handler(request(body))).status, 500)
    assert.deepEqual(published, [])
  })
  it('tells the panel whether live actions are allowed', async () => {
    const get = (allowed: boolean) =>
      createPressPublishGetHandler({
        getPayload: async () =>
          ({ auth: async () => ({ user: { id: 1 } }) }) as unknown as Payload,
        productionAllowed: () => allowed,
      })(new NextRequest('https://cms.example.com/api/press-publish'))
    assert.deepEqual(await (await get(true)).json(), { liveAllowed: true })
    assert.deepEqual(await (await get(false)).json(), {
      liveAllowed: false,
      liveBlockedReason: 'Live publishing is disabled on this CMS instance.',
    })
  })
})
