import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { checkDeployment } from './check.mjs'

const deployment = 'logos-co-example-status-im-web.vercel.app'
const url = 'https://' + deployment
const sources = [
  'Calendar',
  'Articles',
  'Contributions',
  'Active Circles',
  'Winnable Issues',
].map((source) => ({ source, status: 'live', detail: 'Fetched' }))
const report = {
  version: 1,
  deployment,
  sources,
  builtAt: '2026-12-01T12:00:00Z',
}

test('accepts reviewed media and an empty, successfully fetched calendar', async (t) => {
  t.mock.method(globalThis, 'fetch', () =>
    Response.json({
      ...report,
      sources: sources.map((row) =>
        row.source === 'Articles' ? { ...row, status: 'reviewed' } : row
      ),
    })
  )
  assert.equal((await checkDeployment(url)).failed, false)
})

test('reports a fallback, a missing export and an absent source independently', async (t) => {
  t.mock.method(globalThis, 'fetch', () =>
    Response.json({
      ...report,
      sources: [
        {
          source: 'Calendar',
          status: 'fallback',
          detail: 'HTTP 403; highest ID 49',
        },
        {
          source: 'Articles',
          status: 'incomplete',
          detail: 'Missing article page',
        },
      ],
    })
  )
  const result = await checkDeployment(url)
  assert.equal(result.failed, true)
  assert.match(result.summary, /Calendar \| fallback \| HTTP 403/)
  assert.match(result.summary, /Articles \| incomplete/)
  assert.match(result.summary, /Contributions \| missing/)
})

test('refuses an older deployment report even for a redeploy of the same commit', async (t) => {
  t.mock.method(globalThis, 'fetch', () =>
    Response.json({ ...report, deployment: 'old' })
  )
  await assert.rejects(checkDeployment(url), /different deployment/)
})

test('fails closed on a missing report or a non-project URL', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    () => new Response(null, { status: 404 })
  )
  await assert.rejects(checkDeployment('https://example.com'), /immutable/)
  assert.equal(fetch.mock.callCount(), 0)
  await assert.rejects(checkDeployment(url), /HTTP 404/)
})

test('reports unverifiable production content without a failed Actions check', () => {
  const message = execFileSync(
    process.execPath,
    [fileURLToPath(new URL('./check.mjs', import.meta.url))],
    {
      env: {
        ...process.env,
        DEPLOYMENT_URL: 'https://example.org',
        GITHUB_STEP_SUMMARY: '',
      },
      encoding: 'utf8',
    }
  )
  assert.match(message, /could not verify the deployment report/)
})
