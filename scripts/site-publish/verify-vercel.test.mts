import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { it } from 'node:test'

const script = fileURLToPath(new URL('./verify-vercel.mts', import.meta.url))
const commit = 'a'.repeat(40)
const testRun = (environment: 'dev' | 'production', state: string) => {
  const directory = mkdtempSync(join(tmpdir(), 'logos-vercel-verify-test-'))
  const mock = join(directory, 'mock.mjs')
  const origin =
    environment === 'production'
      ? 'https://logos.co'
      : 'https://logos-co-web-git-vercel-publish-develop-status-im-web.vercel.app'
  const name = environment === 'production' ? 'Production' : 'Preview'
  writeFileSync(
    mock,
    `
    globalThis.fetch = async (url) => {
      switch (url) {
        case 'https://api.github.com/repos/example/site/deployments?sha=${commit}&per_page=30':
          return Response.json([
            { id: 5, environment: '${name} – logos-co-web', creator: { login: 'someone-else' } },
            { id: 9, environment: '${name} – logos-co-web', creator: { login: 'vercel[bot]' } },
          ])
        case 'https://api.github.com/repos/example/site/deployments/9/statuses?per_page=1':
          return Response.json([{ state: '${state}' }])
        case '${origin}/site-publish.json?run=42&attempt=2':
          return Response.json({ runId: 42, runAttempt: 2 })
        default:
          throw Error('Unexpected request')
      }
    }
  `
  )
  return spawnSync(process.execPath, ['--import', mock, script], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_REPOSITORY: 'example/site',
      GITHUB_TOKEN: 'test-only',
      GITHUB_RUN_ID: '42',
      GITHUB_RUN_ATTEMPT: '2',
      DEPLOY_SHA: commit,
      PUBLISH_ENVIRONMENT: environment,
    },
    timeout: 4000,
  })
}

it('confirms the exact Vercel deployment and site build for both environments', () => {
  for (const environment of ['dev', 'production'] as const) {
    const result = testRun(environment, 'success')
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /deployment 9 is live/)
  }
})
it('fails when Vercel marks that deployment as failed', () => {
  const result = testRun('production', 'failure')
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Vercel deployment 9 failed/)
})
