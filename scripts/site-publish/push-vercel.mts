import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { VERCEL_PUBLISH_BRANCHES } from '../../packages/content/src/github/site-publish-settings.ts'

const sourceRef = process.env.SOURCE_REF
if (sourceRef !== 'develop' && sourceRef !== 'master')
  throw new Error('Vercel publishing requires develop or master')

const branch = process.env.DEPLOY_BRANCH
if (
  branch !==
  VERCEL_PUBLISH_BRANCHES[sourceRef === 'master' ? 'production' : 'dev']
)
  throw new Error('The Vercel branch and source branch do not match')

const token = process.env.SITE_PUBLISH_TOKEN
if (!token) throw new Error('The publishing App token is required')
const runId = Number(process.env.GITHUB_RUN_ID)
if (!Number.isSafeInteger(runId) || runId < 1)
  throw new Error('Invalid workflow run ID')
const runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT)
if (!Number.isSafeInteger(runAttempt) || runAttempt < 1)
  throw new Error('Invalid workflow run attempt')
const output = process.env.GITHUB_OUTPUT
if (!output) throw new Error('GITHUB_OUTPUT is required')

const directory = mkdtempSync(join(tmpdir(), 'logos-vercel-publish-'))
const git = (args: string[], input?: string): string =>
  execFileSync('git', args, {
    input,
    env: {
      ...process.env,
      GIT_INDEX_FILE: join(directory, 'index'),
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
      GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`,
    },
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()

const stageJson = (path: string, value: object) => {
  const blob = git(
    ['hash-object', '-w', '--stdin'],
    JSON.stringify(value) + '\n'
  )
  git(['update-index', '--add', '--cacheinfo', `100644,${blob},${path}`])
}

try {
  const source = git(['rev-parse', 'HEAD'])
  const sourceBranch = `refs/heads/${sourceRef}`
  const destination = `refs/heads/${branch}`
  const previous = git(['ls-remote', 'origin', destination]).split(/\s+/)[0]
  if (previous) git(['fetch', '--no-tags', 'origin', destination])

  // The source tree only gains the marker and Vercel settings used by this branch.
  git(['read-tree', source])
  stageJson('apps/web/public/site-publish.json', {
    runId,
    runAttempt,
    sourceSha: source,
  })
  for (const root of ['apps/api', 'apps/cms']) {
    const path = `${root}/vercel.json`
    const config = JSON.parse(git(['show', `${source}:${path}`])) as object
    stageJson(path, { ...config, git: { deploymentEnabled: false } })
  }
  if (sourceRef === 'develop') {
    const path = 'apps/web/vercel.json'
    const config = JSON.parse(git(['show', `${source}:${path}`])) as {
      buildCommand: string
    }
    stageJson(path, {
      ...config,
      buildCommand:
        'NEXT_PUBLIC_API_MODE=staging NEXT_PUBLIC_LOGOS_API_URL=https://logos-web-api-git-develop-status-im-web.vercel.app ' +
        config.buildCommand,
    })
  }
  const commit = git([
    '-c',
    'user.name=github-actions[bot]',
    '-c',
    'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit-tree',
    git(['write-tree']),
    '-p',
    previous || source,
    '-m',
    `Deploy ${sourceRef} from site publish run ${runId}`,
  ])
  const latest = git(['ls-remote', 'origin', sourceBranch]).split(/\s+/)[0]
  if (latest !== source)
    throw new Error('The source branch advanced. Start a new publish.')
  git(['push', 'origin', `${commit}:${destination}`])
  appendFileSync(output, `sha=${commit}\n`)
} finally {
  rmSync(directory, { recursive: true, force: true })
}
