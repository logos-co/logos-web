import assert from 'node:assert/strict'
import { it } from 'node:test'
import { publishVercel } from './publish-vercel.mts'

for (const [branch, hostname] of [
  ['master', 'logos.co'],
  ['develop', 'logos-co-web-git-develop-status-im-web.vercel.app'],
] as const) {
  it(`publishes ${branch} and waits for the exact deployment to reach ${hostname}`, async () => {
    let domainReads = 0
    const request: typeof fetch = async (input, options) => {
      const url = new URL(String(input))
      assert.equal(url.origin, 'https://api.vercel.com')
      assert.equal(url.searchParams.get('slug'), 'status-im-web')
      assert.equal(
        new Headers(options?.headers).get('Authorization'),
        'Bearer test-token'
      )
      if (options?.method === 'POST') {
        assert.equal(url.searchParams.get('forceNew'), '1')
        assert.deepEqual(JSON.parse(String(options.body)), {
          name: 'logos-co-web',
          project: 'logos-co-web',
          ...(branch === 'master' ? { target: 'production' } : {}),
          gitSource: { type: 'github', repoId: 123, ref: branch },
        })
        return Response.json({ id: 'dpl_123' })
      }
      if (url.pathname.endsWith('/dpl_123'))
        return Response.json({ id: 'dpl_123', readyState: 'READY' })
      assert.equal(url.pathname, `/v13/deployments/${hostname}`)
      return Response.json({
        id: ++domainReads === 1 ? 'dpl_previous' : 'dpl_123',
      })
    }

    await publishVercel(
      { repoId: 123, branch, token: 'test-token' },
      request,
      async () => {}
    )
    assert.equal(domainReads, 2)
  })
}

it('fails when Vercel marks the build as errored', async () => {
  const request: typeof fetch = async (input, options) => {
    if (options?.method === 'POST') return Response.json({ id: 'dpl_123' })
    assert.match(String(input), /\/deployments\/dpl_123\?/)
    return Response.json({ id: 'dpl_123', readyState: 'ERROR' })
  }
  await assert.rejects(
    publishVercel(
      { repoId: 123, branch: 'master', token: 'test-token' },
      request
    ),
    /ended in ERROR/
  )
})
