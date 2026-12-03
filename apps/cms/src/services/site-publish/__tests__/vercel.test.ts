import assert from 'node:assert/strict'
import { it } from 'node:test'
import { DispatchUncertainError } from '../dispatch-error'
import {
  decryptDeployHook,
  encryptDeployHook,
  vercelHookUrl,
} from '../hook-secret'
import { buildPublishStatus } from '../publish-status'
import { dispatchVercelPublish, listVercelRuns } from '../vercel'

const hook =
  'https://api.vercel.com/v1/integrations/deploy/prj_2wax6ApsopjlijuaY0cypR33RgtM/test-only'
const secret = 'local-test-secret'

it('stores hook URLs encrypted, bound to the environment and CMS secret', () => {
  const encrypted = encryptDeployHook(hook, secret, 'production')
  assert.notEqual(encrypted, encryptDeployHook(hook, secret, 'production'))
  assert.ok(!encrypted.includes(hook))
  assert.equal(decryptDeployHook(encrypted, secret, 'production'), hook)
  assert.throws(() => decryptDeployHook(encrypted, secret, 'dev'))
  assert.throws(() =>
    decryptDeployHook(encrypted, 'another-secret', 'production')
  )
})

it('only accepts HTTPS Deploy Hooks for the Logos web project', () => {
  for (const invalid of [
    hook.replace('https:', 'http:'),
    hook.replace('api.vercel.com', 'other.example'),
    hook.replace('prj_2wax6ApsopjlijuaY0cypR33RgtM', 'prj_wrong'),
    hook + '?token=hidden',
    hook.replace('api.vercel.com', 'username@api.vercel.com'),
  ])
    assert.throws(() => vercelHookUrl(invalid), /Deploy Hook URL/)
})

it('requests the selected hook with a POST and never follows redirects', async () => {
  const encrypted = encryptDeployHook(hook, secret, 'production')
  let requests = 0
  await dispatchVercelPublish(
    encrypted,
    secret,
    'production',
    async (url, options) => {
      requests += 1
      assert.equal(url, hook)
      assert.equal(options?.method, 'POST')
      assert.equal(options?.redirect, 'error')
      return Response.json({ job: { id: 'test-job', state: 'PENDING' } })
    }
  )
  assert.equal(requests, 1)
})

it('keeps a reservation on uncertain failures without exposing the hook', async () => {
  const encrypted = encryptDeployHook(hook, secret, 'dev')
  await assert.rejects(
    dispatchVercelPublish(encrypted, secret, 'dev', async () => {
      throw Error(hook)
    }),
    (error: unknown) =>
      error instanceof DispatchUncertainError &&
      error.message.startsWith('Vercel') &&
      !JSON.stringify(error.cause).includes(hook)
  )
  await assert.rejects(
    dispatchVercelPublish(
      encrypted,
      secret,
      'dev',
      async () => new Response(null, { status: 403 })
    ),
    /HTTP 403/
  )
})

it('allows Vercel live publishing independently of staging', () => {
  const status = buildPublishStatus({ dev: [], production: [] }, 'vercel', {
    dev: false,
    production: true,
  })
  assert.equal(status.dev.blockedReasonKey, 'hookRequired')
  assert.equal(status.production.canPublish, true)
  assert.equal(status.production.reviewedStagingBuild, undefined)
})

it('uses the report served by the target to observe the latest Vercel build', async () => {
  const builtAt = '2026-12-03T15:30:00.000Z'
  const [build] = await listVercelRuns('production', async (url) => {
    assert.equal(url, 'https://logos.co/content-sync.json')
    return Response.json({
      version: 1,
      deployment: 'logos-co-build-status-im-web.vercel.app',
      builtAt,
    })
  })
  assert.equal(build?.id, Date.parse(builtAt))
  assert.equal(build?.finishedAt, builtAt)
  assert.deepEqual(
    await listVercelRuns('dev', async () =>
      Response.json({ version: 1, deployment: 'example.com', builtAt })
    ),
    []
  )
})
