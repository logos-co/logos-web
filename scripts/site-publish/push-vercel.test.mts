import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { it } from 'node:test'

const script = fileURLToPath(new URL('./push-vercel.mts', import.meta.url))
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
    },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

for (const branch of ['master', 'develop'] as const) {
  it(`deploys ${branch} to its Vercel branch and preserves the protected source ref`, () => {
    const directory = mkdtempSync(join(tmpdir(), 'logos-vercel-git-test-'))
    const remote = join(directory, 'remote.git')
    const site = join(directory, 'site')
    mkdirSync(remote)
    mkdirSync(site)
    git(remote, 'init', '--bare', '--quiet')
    git(site, 'init', '--quiet')
    git(site, 'config', 'user.name', 'Test')
    git(site, 'config', 'user.email', 'test@example.test')
    git(site, 'remote', 'add', 'origin', remote)
    for (const app of ['web', 'api', 'cms']) {
      mkdirSync(join(site, 'apps', app), { recursive: true })
      writeFileSync(
        join(site, 'apps', app, 'vercel.json'),
        JSON.stringify({ buildCommand: 'pnpm build' })
      )
    }
    writeFileSync(join(site, 'content.json'), '{"published":true}')
    git(site, 'add', '.')
    git(site, 'commit', '--quiet', '-m', 'Reviewed site source')
    git(site, 'push', '--quiet', 'origin', `HEAD:refs/heads/${branch}`)
    const source = git(site, 'rev-parse', 'HEAD')
    const target = `vercel-publish-${branch}`
    const output = join(directory, 'output')
    const publish = (attempt: number) =>
      spawnSync(process.execPath, [script], {
        cwd: site,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_CONFIG_GLOBAL: '/dev/null',
          SITE_PUBLISH_TOKEN: 'test-only',
          SOURCE_REF: branch,
          DEPLOY_BRANCH: target,
          GITHUB_OUTPUT: output,
          GITHUB_RUN_ID: '42',
          GITHUB_RUN_ATTEMPT: String(attempt),
        },
      })
    const first = publish(1)
    assert.equal(first.status, 0, first.stderr)
    const firstCommit = git(remote, 'rev-parse', target)
    assert.equal(readFileSync(output, 'utf8'), `sha=${firstCommit}\n`)
    assert.equal(git(remote, 'rev-parse', branch), source)
    assert.equal(
      git(remote, 'show', `${target}:content.json`),
      '{"published":true}'
    )
    assert.deepEqual(
      JSON.parse(
        git(remote, 'show', `${target}:apps/web/public/site-publish.json`)
      ),
      {
        runId: 42,
        runAttempt: 1,
        sourceSha: source,
      }
    )
    for (const app of ['api', 'cms']) {
      assert.deepEqual(
        JSON.parse(git(remote, 'show', `${target}:apps/${app}/vercel.json`))
          .git,
        {
          deploymentEnabled: false,
        }
      )
    }

    const second = publish(2)
    assert.equal(second.status, 0, second.stderr)
    assert.equal(git(remote, 'rev-parse', `${target}^`), firstCommit)
    assert.equal(
      JSON.parse(
        git(remote, 'show', `${target}:apps/web/public/site-publish.json`)
      ).runAttempt,
      2
    )
  })
}
