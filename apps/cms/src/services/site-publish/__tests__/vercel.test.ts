import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it } from 'node:test'
import { buildPublishStatus } from '../publish-status'
import { dispatchVercelPublish, loadVercelHooks } from '../vercel'

const projectHook =
  'https://api.vercel.com/v1/integrations/deploy/prj_2wax6ApsopjlijuaY0cypR33RgtM'
const develop = `${projectHook}/test-staging`
const master = `${projectHook}/test-live`

it('reads the two branch hooks from a server file and handles a missing file', async (test) => {
  const directory = await mkdtemp(join(tmpdir(), 'logos-vercel-hooks-'))
  test.after(() => rm(directory, { recursive: true, force: true }))
  const path = join(directory, 'hooks.json')
  assert.deepEqual(await loadVercelHooks(path), { dev: null, production: null })
  await writeFile(path, JSON.stringify({ develop, master }))
  assert.deepEqual(await loadVercelHooks(path), {
    dev: develop,
    production: master,
  })

  await writeFile(
    path,
    JSON.stringify({ develop: 'https://example.com/hook', master })
  )
  assert.deepEqual(await loadVercelHooks(path), {
    dev: null,
    production: master,
  })
})

it('posts only to the selected hook without following redirects', async () => {
  await dispatchVercelPublish(master, async (url, options) => {
    assert.equal(url, master)
    assert.equal(options?.method, 'POST')
    assert.equal(options?.redirect, 'error')
    return Response.json({ job: { id: 'test-job', state: 'PENDING' } })
  })
})

it('does not expose the hook URL when the deployment request fails', async () => {
  await assert.rejects(
    dispatchVercelPublish(master, async () => {
      throw new Error(master)
    }),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes('did not confirm') &&
      !error.message.includes(master)
  )
  await assert.rejects(
    dispatchVercelPublish(
      master,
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
