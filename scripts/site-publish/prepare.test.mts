import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { it } from 'node:test'

const script = fileURLToPath(new URL('./prepare.mts', import.meta.url))
const stagingSha = 'a'.repeat(40)
const liveSha = 'b'.repeat(40)

const prepare = (environment: string, branch: string, sha: string) => {
  const directory = mkdtempSync(resolve(tmpdir(), 'logos-prepare-test-'))
  const event = resolve(directory, 'event.json')
  const output = resolve(directory, 'output.txt')
  const mock = resolve(directory, 'github.mjs')
  const responses = {
    [`git/ref/heads/${branch}`]: { object: { sha } },
  }
  writeFileSync(event, JSON.stringify({ client_payload: { environment } }))
  writeFileSync(
    mock,
    `
    const responses = ${JSON.stringify(responses)};
    globalThis.fetch = async (url) => {
      const prefix = 'https://api.github.com/repos/example/site/';
      if (!url.startsWith(prefix)) throw new Error('Unexpected network request');
      const path = url.slice(prefix.length);
      if (!(path in responses)) throw new Error('Unexpected API endpoint');
      return Response.json(responses[path]);
    };
  `
  )
  const result = spawnSync(process.execPath, ['--import', mock, script], {
    env: {
      ...process.env,
      GITHUB_REPOSITORY: 'example/site',
      GITHUB_TOKEN: 'local-test-token',
      GITHUB_EVENT_PATH: event,
      GITHUB_OUTPUT: output,
    },
    encoding: 'utf8',
  })
  return { result, output }
}

it('captures the deployment baseline before staging builds', () => {
  const { result, output } = prepare('dev', 'deploy-develop', stagingSha)
  assert.equal(result.status, 0, result.stderr)
  const values = readFileSync(output, 'utf8')
  assert.match(values, /source_ref=develop\n/)
  assert.match(values, new RegExp(`deploy_baseline=${stagingSha}\n`))
})

it('prepares live using only its deployment branch', () => {
  const { result, output } = prepare('production', 'deploy-master', liveSha)
  assert.equal(result.status, 0, result.stderr)
  const values = readFileSync(output, 'utf8')
  assert.match(values, /source_ref=master\n/)
  assert.match(values, /api_mode=production\n/)
  assert.match(values, new RegExp(`deploy_baseline=${liveSha}\n`))
})
