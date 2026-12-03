import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  createGithubPublishClient,
  type GithubPublishApi,
  type GithubWorkflowRun,
} from '../github'
import { DispatchUncertainError } from '../dispatch-error'

const workflowRun = (
  overrides: Partial<GithubWorkflowRun> = {}
): GithubWorkflowRun => ({
  id: 42,
  display_title: 'Site publish: dev',
  html_url: 'https://github.com/example/site/actions/runs/42',
  event: 'repository_dispatch',
  head_branch: 'develop',
  status: 'completed',
  conclusion: 'success',
  created_at: '2026-10-07T10:00:00Z',
  run_started_at: '2026-10-07T10:00:01Z',
  updated_at: '2026-10-07T10:06:00Z',
  ...overrides,
})
const api = (overrides: Partial<GithubPublishApi> = {}): GithubPublishApi => ({
  listRuns: async () => [workflowRun()],
  dispatch: async () => {},
  ...overrides,
})

describe('GitHub App site publishing', () => {
  it('keeps staging and live runs separate and excludes untrusted refs and events', async () => {
    const client = createGithubPublishClient(
      api({
        listRuns: async () => [
          workflowRun({ id: 45, display_title: 'Site publish: production' }),
          workflowRun({ id: 44, head_branch: 'feature/unreviewed' }),
          workflowRun({ id: 43, event: 'pull_request' }),
          workflowRun(),
        ],
      }),
      'develop'
    )
    assert.deepEqual(
      (await client.listRuns('dev')).map((run) => run.id),
      [42]
    )
    assert.deepEqual(
      (await client.listRuns('production')).map((run) => run.id),
      [45]
    )
  })
  it('maps queued, running and failed workflow run states', async () => {
    for (const [status, conclusion, state] of [
      ['queued', null, 'queued'],
      ['in_progress', null, 'running'],
      ['completed', 'failure', 'finished'],
    ] as const) {
      const client = createGithubPublishClient(
        api({
          listRuns: async () => [workflowRun({ status, conclusion })],
        }),
        'develop'
      )
      const run = (await client.listRuns('dev'))[0]!
      assert.equal(run.state, state)
      assert.equal(run.succeeded, false)
    }
  })
  it('dispatches only the target environment', async () => {
    const submitted: unknown[] = []
    const client = createGithubPublishClient(
      api({
        dispatch: async (payload) => {
          submitted.push(payload)
        },
      }),
      'develop'
    )
    await client.dispatch('dev')
    await client.dispatch('production')
    assert.deepEqual(submitted, [
      { environment: 'dev' },
      { environment: 'production' },
    ])
  })
  it('retains uncertain network and server failures but releases confirmed rejections', async () => {
    for (const error of [new Error('timeout'), { status: 503 }]) {
      const client = createGithubPublishClient(
        api({
          dispatch: async () => {
            throw error
          },
        }),
        'develop'
      )
      await assert.rejects(() => client.dispatch('dev'), DispatchUncertainError)
    }
    const rejected = { status: 403 }
    const client = createGithubPublishClient(
      api({
        dispatch: async () => {
          throw rejected
        },
      }),
      'develop'
    )
    await assert.rejects(
      () => client.dispatch('dev'),
      (error) => error === rejected
    )
  })
})
