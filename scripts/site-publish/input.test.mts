import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  publicationInput as parsePublicationInput,
  validateDeployedPreview,
  validateReviewedRun,
  type ReviewedRun,
} from './input.mts'

const publicationInput = (event: unknown) =>
  parsePublicationInput(event, 'infra')

describe('site publication input', () => {
  it('rebuilds staging for calendar changes even if the payload requests production', () => {
    assert.deepEqual(publicationInput({ action: 'calendar-updated' }), {
      environment: 'dev',
    })
    assert.deepEqual(
      publicationInput({
        action: 'calendar-updated',
        client_payload: { environment: 'production', previewBuild: 42 },
      }),
      { environment: 'dev' }
    )
  })
  it('accepts App dispatches and manual workflow runs', () => {
    assert.deepEqual(
      publicationInput({ client_payload: { environment: 'dev' } }),
      { environment: 'dev' }
    )
    assert.deepEqual(
      publicationInput({
        inputs: { environment: 'production', previewBuild: '42' },
      }),
      { environment: 'production', previewBuild: 42 }
    )
  })
  it('rejects unknown targets, missing review, shell expressions and fractional run IDs', () => {
    for (const input of [
      null,
      {},
      { environment: 'master' },
      { environment: 'production' },
      { environment: 'production', previewBuild: '42; echo secret' },
      { environment: 'production', previewBuild: '42.0' },
      { environment: 'production', previewBuild: -1 },
      { environment: 'production', previewBuild: 1.2 },
      { environment: 'production', previewBuild: true },
    ]) {
      assert.throws(() => publicationInput({ client_payload: input }))
    }
  })
  it('requires the latest successful preview from the trusted workflow and ref', () => {
    const run: ReviewedRun = {
      id: 42,
      display_title: 'Site publish: dev',
      status: 'completed',
      conclusion: 'success',
      path: '.github/workflows/site-publish.yml',
      head_branch: 'develop',
      event: 'repository_dispatch',
    }
    validateReviewedRun(run, 42)
    for (const overrides of [
      { status: 'in_progress' },
      { conclusion: 'failure' },
      { display_title: 'Site publish: production' },
      { head_branch: 'feature/unreviewed' },
      { path: '.github/workflows/test.yml' },
      { event: 'pull_request' },
    ]) {
      assert.throws(() => validateReviewedRun({ ...run, ...overrides }, 42))
    }
    assert.throws(() => validateReviewedRun(run, 43))
    assert.throws(() => validateReviewedRun(run, undefined))
  })
  it('rejects previews replaced by another publisher', () => {
    validateDeployedPreview({ runId: 42 }, 42)
    for (const marker of [null, {}, { runId: 43 }, { runId: '42' }]) {
      assert.throws(() => validateDeployedPreview(marker, 42))
    }
  })
})

it('accepts Vercel live requests without a staging build', () => {
  assert.deepEqual(
    parsePublicationInput(
      { client_payload: { environment: 'production', provider: 'vercel' } },
      'vercel'
    ),
    { environment: 'production' }
  )
})

it('rejects a request when the CMS and workflow providers differ', () => {
  assert.throws(
    () =>
      parsePublicationInput(
        {
          client_payload: {
            environment: 'production',
            provider: 'infra',
            previewBuild: 42,
          },
        },
        'vercel'
      ),
    /providers differ/
  )
})

it('maps protected source branch pushes to their Vercel environments', () => {
  for (const [ref, environment] of [
    ['refs/heads/develop', 'dev'],
    ['refs/heads/master', 'production'],
  ] as const) {
    assert.deepEqual(
      parsePublicationInput({ ref, after: 'a'.repeat(40) }, 'vercel'),
      { environment }
    )
  }
})
