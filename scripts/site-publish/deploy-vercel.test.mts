import assert from 'node:assert/strict'
import { it } from 'node:test'
import { deployVercel } from './deploy-vercel.mts'

const hook =
  'https://api.vercel.com/v1/integrations/deploy/prj_2wax6ApsopjlijuaY0cypR33RgtM/test-only'

for (const [environment, target] of [
  ['dev', 'https://logos-co-web-git-develop-status-im-web.vercel.app'],
  ['production', 'https://logos.co'],
] as const) {
  it(`calls the ${environment} hook and checks that its site serves a newer build`, async () => {
    let submitted = false
    let reads = 0
    await deployVercel(
      hook,
      environment,
      async (input, options) => {
        const requestUrl = String(input)
        if (options?.method === 'POST') {
          assert.equal(requestUrl, hook)
          assert.equal(options.redirect, 'error')
          submitted = true
          return Response.json({ job: { state: 'PENDING' } })
        }
        assert.equal(requestUrl, `${target}/content-sync.json`)
        reads += 1
        const deployed = submitted && reads > 2
        return Response.json({
          version: 1,
          deployment: deployed
            ? 'logos-co-new-status-im-web.vercel.app'
            : 'logos-co-old-status-im-web.vercel.app',
          builtAt: new Date(deployed ? Date.now() : 0).toISOString(),
        })
      },
      async () => {}
    )
    assert.equal(submitted, true)
    assert.equal(reads, 3)
  })
}

it('rejects missing or foreign hooks before making a request', async () => {
  for (const url of [
    '',
    hook.replace('api.vercel.com', 'example.com'),
    hook.replace('prj_2wax6ApsopjlijuaY0cypR33RgtM', 'prj_wrong'),
  ]) {
    await assert.rejects(
      deployVercel(url, 'production', async () =>
        assert.fail('Unexpected request')
      ),
      /Deploy Hook secret/
    )
  }
})

it('does not expose the hook URL when Vercel fails', async () => {
  await assert.rejects(
    deployVercel(hook, 'production', async (url) => {
      if (String(url) === hook) throw new Error(hook)
      return new Response(null, { status: 404 })
    }),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes('did not confirm') &&
      !error.message.includes(hook)
  )
})
