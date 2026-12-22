import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { it } from 'node:test'

const script = fileURLToPath(
  new URL('../vercel-ignore-build.mjs', import.meta.url)
)
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
}
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

// Runs the ignored build step for an app in a repo whose only commit since
// the last deployment changed a doc, as after a docs sync merge.
const ignoreBuild = (app: string, branch: string) => {
  const repo = mkdtempSync(resolve(tmpdir(), 'logos-ignore-build-test-'))
  const write = (file: string, text: string) => {
    mkdirSync(dirname(resolve(repo, file)), { recursive: true })
    writeFileSync(resolve(repo, file), text)
  }
  git(repo, 'init', '--quiet')
  git(repo, 'config', 'user.name', 'Test')
  git(repo, 'config', 'user.email', 'test@example.test')
  write('apps/web/package.json', '{"name":"web"}')
  write('apps/cms/package.json', '{"name":"cms"}')
  write('packages/config/package.json', '{"name":"config"}')
  mkdirSync(resolve(repo, 'scripts'))
  copyFileSync(script, resolve(repo, 'scripts/vercel-ignore-build.mjs'))
  git(repo, 'add', '.')
  git(repo, 'commit', '--quiet', '-m', 'Deployed site')
  const deployed = git(repo, 'rev-parse', 'HEAD')
  write('apps/cms/docs/press.md', '# Press')
  git(repo, 'add', '.')
  git(repo, 'commit', '--quiet', '-m', 'Docs sync')

  return spawnSync(
    process.execPath,
    [resolve(repo, 'scripts/vercel-ignore-build.mjs')],
    {
      cwd: resolve(repo, app),
      env: {
        ...env,
        VERCEL_GIT_PREVIOUS_SHA: deployed,
        VERCEL_GIT_COMMIT_REF: branch,
      },
      encoding: 'utf8',
    }
  )
}

it('skips a site preview when only docs changed', () => {
  const result = ignoreBuild('apps/web', 'feat/web/new-page')

  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /^Skipping: /)
})

for (const branch of ['develop', 'master'])
  it(`builds the site on ${branch} when the CMS requests it after a docs-only commit`, () => {
    const result = ignoreBuild('apps/web', branch)

    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.match(result.stdout, /^Building: /)
  })

it('skips the CMS on develop when only docs changed', () => {
  const result = ignoreBuild('apps/cms', 'develop')

  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /^Skipping: /)
})
