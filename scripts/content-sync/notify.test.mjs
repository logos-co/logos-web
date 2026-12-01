import assert from 'node:assert/strict'
import { test } from 'node:test'
import { notifyIssue } from './notify.mjs'

const deployment = 'logos-co-example-status-im-web.vercel.app'
const sources = [
  'Calendar',
  'Articles',
  'Contributions',
  'Active Circles',
  'Winnable Issues',
].map((source) => ({
  source,
  status: source === 'Calendar' ? 'reviewed' : 'live',
}))
const report = { version: 1, deployment, sources }
const target = { owner: 'logos-co', repo: 'logos-web', issue_number: 42 }
const runUrl = 'https://github.com/logos-co/logos-web/actions/runs/1'

function setup(
  t,
  response,
  { state = 'closed', checkResult = 'success', pullRequest = false } = {}
) {
  const fetch = t.mock.method(globalThis, 'fetch', response)
  const issues = {
    get: t.mock.fn(async () => ({
      data: { state, pull_request: pullRequest },
    })),
    update: t.mock.fn(async (change) => {
      state = change.state
    }),
    createComment: t.mock.fn(),
  }
  return {
    fetch,
    issues,
    notify: () =>
      notifyIssue({
        deploymentUrl: 'https://' + deployment,
        checkResult,
        issues,
        target,
        runUrl,
      }),
  }
}

test('opens the issue once with the affected sources and run link', async (t) => {
  const failing = {
    ...report,
    sources: sources.map((row) =>
      ['Contributions', 'Active Circles'].includes(row.source)
        ? { ...row, status: 'fallback' }
        : row
    ),
  }
  const { notify, issues } = setup(t, () => Response.json(failing), {
    checkResult: 'failure',
  })
  await notify()
  await notify()
  assert.deepEqual(
    issues.update.mock.calls.map((call) => call.arguments[0]),
    [{ ...target, state: 'open' }]
  )
  assert.deepEqual(
    issues.createComment.mock.calls.map((call) => call.arguments[0]),
    [
      {
        ...target,
        body: `Content sync failed for Contributions, Active Circles. [Deployment check](${runUrl})`,
      },
    ]
  )
})

test('closes once after a successful check and a matching healthy production report', async (t) => {
  const { notify, issues, fetch } = setup(t, () => Response.json(report), {
    state: 'open',
  })
  await notify()
  await notify()
  assert.equal(
    fetch.mock.calls[0].arguments[0],
    'https://logos.co/content-sync.json'
  )
  assert.equal(issues.update.mock.calls[0].arguments[0].state, 'closed')
  assert.equal(issues.createComment.mock.callCount(), 1)
  assert.match(
    issues.createComment.mock.calls[0].arguments[0].body,
    /recovered/
  )
})

for (const checkResult of ['success', 'failure']) {
  test(`ignores a replaced deployment after a ${checkResult} check`, async (t) => {
    const { notify, issues } = setup(
      t,
      () =>
        Response.json({
          ...report,
          deployment: 'logos-co-new-status-im-web.vercel.app',
        }),
      { checkResult }
    )
    assert.match(await notify(), /different deployment/)
    assert.equal(issues.get.mock.callCount(), 0)
  })
  for (const [label, response] of [
    ['HTTP 503', () => new Response(null, { status: 503 })],
    [
      'timeout',
      () => {
        throw new DOMException('Timed out', 'TimeoutError')
      },
    ],
    [
      'network error',
      () => {
        throw new TypeError('fetch failed')
      },
    ],
    ['invalid JSON', () => new Response('<html>unavailable</html>')],
    [
      'missing identity',
      () => Response.json({ ...report, deployment: undefined }),
    ],
    [
      'invalid identity',
      () => Response.json({ ...report, deployment: 'another-site.example' }),
    ],
    ['invalid report shape', () => Response.json({ ...report, sources: null })],
  ]) {
    test(`${label} opens an incident after a ${checkResult} check and keeps it open`, async (t) => {
      const { notify, issues } = setup(t, response, { checkResult })
      assert.match(await notify(), /Could not verify production/)
      await notify()
      assert.equal(issues.update.mock.calls[0].arguments[0].state, 'open')
      assert.equal(issues.createComment.mock.callCount(), 1)
    })
  }
}

test('keeps a failed check open even if the production lookup succeeds', async (t) => {
  const { notify, issues } = setup(t, () => Response.json(report), {
    state: 'open',
    checkResult: 'failure',
  })
  assert.match(await notify(), /check failed/)
  assert.equal(issues.update.mock.callCount(), 0)
})

test('a matching report with missing source data cannot close an incident', async (t) => {
  const { notify, issues } = setup(
    t,
    () => Response.json({ ...report, sources: sources.slice(1) }),
    { state: 'open' }
  )
  assert.match(await notify(), /failed for Calendar/)
  assert.equal(issues.update.mock.callCount(), 0)
})

test('refuses to update a pull request used as the alert issue', async (t) => {
  const { notify, issues } = setup(t, () => Response.json(report), {
    state: 'open',
    pullRequest: true,
  })
  await assert.rejects(notify(), /dedicated issue/)
  assert.equal(issues.update.mock.callCount(), 0)
})
