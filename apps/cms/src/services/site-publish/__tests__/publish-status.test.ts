import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildPublishStatus, type PublishRuns } from '../publish-status'
import { run } from './fixtures'

const buildInfraStatus = (runs: PublishRuns) =>
  buildPublishStatus(runs, 'infra')

describe('GitHub Actions publish status', () => {
  it('allows the first preview but blocks live publishing', () => {
    const status = buildInfraStatus({ dev: [], production: [] })
    assert.equal(status.dev.canPublish, true)
    assert.equal(status.production.canPublish, false)
  })
  it('requires a successful latest preview with a snapshot', () => {
    for (const dev of [
      run({ succeeded: false }),
      run({ hasSnapshot: false }),
    ]) {
      assert.equal(
        buildInfraStatus({ dev: [dev, run()], production: [] }).production
          .canPublish,
        false
      )
    }
    assert.equal(
      buildInfraStatus({ dev: [run()], production: [] }).production.canPublish,
      true
    )
  })
  it('blocks both buttons while either job is queued or building', () => {
    for (const environment of ['dev', 'production'] as const) {
      for (const state of ['queued', 'running'] as const) {
        const status = buildInfraStatus({
          dev: [run()],
          production: [],
          [environment]: [run({ state, succeeded: false })],
        })
        assert.equal(status.dev.canPublish, false)
        assert.equal(status.production.canPublish, false)
      }
    }
  })
  it('uses the last successful duration even when the latest run failed', () => {
    const status = buildInfraStatus({
      dev: [run({ succeeded: false }), run()],
      production: [],
    })
    assert.equal(status.dev.estimatedDurationMs, 420_000)
  })
})

it('allows Vercel live publishing with no staging run or a failed staging run', () => {
  for (const dev of [[], [run({ succeeded: false })]]) {
    const status = buildPublishStatus({ dev, production: [] }, 'vercel')
    assert.equal(status.production.canPublish, true)
    assert.equal(status.production.reviewedStagingBuild, undefined)
    assert.equal(
      status.dev.siteUrl,
      'https://logos-co-web-git-vercel-publish-develop-status-im-web.vercel.app'
    )
  }
})
