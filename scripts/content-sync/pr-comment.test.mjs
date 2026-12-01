import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  commentOnPullRequest,
  contentWarnings,
  readReport,
} from './pr-comment.mjs'

const sources = [
  'Calendar',
  'Articles',
  'Contributions',
  'Active Circles',
  'Winnable Issues',
].map((source) => ({ source, status: 'reviewed' }))
const healthy = { version: 1, sources }
const degraded = {
  version: 1,
  sources: sources.map((row) =>
    ['Contributions', 'Active Circles'].includes(row.source)
      ? { ...row, status: 'fallback', detail: 'Timeout; see @example' }
      : row
  ),
}

function setup(t) {
  const run = {
    id: 12,
    run_attempt: 1,
    html_url: 'https://github.com/foo/bar/actions/runs/12',
    head_repository: { id: 10, owner: { login: 'fork-owner' } },
    head_sha: 'abc',
    head_branch: 'fix',
    pull_requests: [],
    conclusion: 'success',
  }
  const pr = {
    number: 42,
    state: 'open',
    head: { sha: 'abc', repo: { id: 10 } },
  }
  const comments = []
  const context = {
    repo: { owner: 'foo', repo: 'bar' },
    payload: { workflow_run: run },
  }
  const issues = {
    listComments: t.mock.fn(),
    createComment: t.mock.fn(async ({ body }) =>
      comments.push({ id: 1, user: { login: 'github-actions[bot]' }, body })
    ),
    updateComment: t.mock.fn(async ({ body, comment_id }) => {
      comments.find((c) => c.id === comment_id).body = body
    }),
  }
  const pulls = {
    list: t.mock.fn(async () => ({ data: [pr] })),
    get: t.mock.fn(async () => ({ data: pr })),
  }
  const github = { rest: { pulls, issues }, paginate: async () => comments }
  return {
    run,
    pr,
    comments,
    issues,
    pulls,
    post: (report) => commentOnPullRequest(github, context, report),
  }
}

test('a healthy PR stays quiet; warnings and recovery share one bot comment', async (t) => {
  const { post, comments, issues, run } = setup(t)
  await post(healthy)
  assert.equal(comments.length, 0)
  await post(degraded)
  assert.match(comments[0].body, /Contributions: fallback \(Timeout\)/)
  assert.match(comments[0].body, /Active Circles: fallback \(Timeout\)/)
  assert.doesNotMatch(comments[0].body, /@example/)
  assert.match(comments[0].body, /actions\/runs\/12\/attempts\/1/)
  await post(degraded)
  assert.equal(issues.updateComment.mock.callCount(), 0)
  run.run_attempt = 2
  await post(healthy)
  assert.equal(comments.length, 1)
  assert.match(comments[0].body, /All five sources passed/)
  assert.equal(issues.updateComment.mock.callCount(), 1)
  run.run_attempt = 1
  await post(degraded)
  assert.equal(issues.updateComment.mock.callCount(), 1)
})

test('ignores a superseded head, an unrelated PR, ambiguous branch matches and a closed PR', async (t) => {
  const { post, run, pr, pulls, comments } = setup(t)
  run.head_sha = 'old'
  await post(degraded)
  run.head_sha = 'abc'
  run.pull_requests = [{ number: 99 }]
  await post(degraded)
  run.pull_requests = []
  pulls.list.mock.mockImplementationOnce(async () => ({
    data: [pr, { ...pr, number: 99 }],
  }))
  await post(degraded)
  pulls.get.mock.mockImplementationOnce(async () => ({
    data: { ...pr, state: 'closed' },
  }))
  await post(degraded)
  assert.equal(comments.length, 0)
})

test('keeps a human comment that copies the marker', async (t) => {
  const { post, comments } = setup(t)
  comments.push({
    id: 102,
    user: { login: 'editor' },
    body: '<!-- logos-content-sync-pr 999 1 -->',
  })
  await post(degraded)
  assert.equal(comments.length, 2)
  assert.match(comments[0].body, /999/)
})

test('flags missing or duplicate sources, allows only known diagnostic text', () => {
  const fake = {
    source: 'Contributions',
    status: '@everyone',
    detail: '[link](https://example.org) HTTP 403',
  }
  const result = contentWarnings(
    { version: 1, sources: [null, fake, sources[0], sources[0]] },
    'success'
  )
  assert.ok(result.includes('Calendar: missing'))
  assert.ok(result.includes('Articles: missing'))
  assert.ok(result.includes('Contributions: invalid status (HTTP 403)'))
  assert.doesNotMatch(result.join('\n'), /@everyone|example.org/)
})

test('a missing or malformed report is reported separately from a failed release test', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'content-sync-report-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'content-sync.json')
  assert.equal(await readReport(path), null)
  await writeFile(path, 'not JSON')
  assert.equal(await readReport(path), null)
  assert.deepEqual(contentWarnings(null, 'success'), [
    'CI could not verify the content report.',
  ])
  assert.deepEqual(contentWarnings(null, 'failure'), [
    'The release test did not finish successfully.',
    'CI could not verify the content report.',
  ])
  assert.deepEqual(contentWarnings(healthy, 'failure'), [
    'The release test did not finish successfully.',
  ])
})
