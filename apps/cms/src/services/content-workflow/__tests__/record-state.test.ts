import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  contentRecordState,
  pressRecordState,
  stagingComparisonFor,
} from '../record-state'

describe('press record state', () => {
  it('is a draft when neither branch has the record', () => {
    assert.deepEqual(
      pressRecordState({
        stagingSha: null,
        productionSha: null,
        openChange: false,
        cmsStatus: 'draft',
      }),
      { stage: 'draft', unpublishedChanges: false }
    )
  })

  it('flags a draft with an open change request', () => {
    assert.deepEqual(
      pressRecordState({
        stagingSha: null,
        productionSha: null,
        openChange: true,
        cmsStatus: 'published',
      }),
      { stage: 'draft', unpublishedChanges: true }
    )
  })

  it('is on staging when only staging has the record', () => {
    assert.equal(
      pressRecordState({
        stagingSha: 'a',
        productionSha: null,
        openChange: false,
        cmsStatus: 'published',
      }).stage,
      'on-staging'
    )
  })

  it('is on staging when staging has a newer version than live', () => {
    assert.equal(
      pressRecordState({
        stagingSha: 'b',
        productionSha: 'a',
        openChange: false,
        cmsStatus: 'published',
      }).stage,
      'on-staging'
    )
  })

  it('is live when both branches hold the same file', () => {
    assert.deepEqual(
      pressRecordState({
        stagingSha: 'a',
        productionSha: 'a',
        openChange: false,
        cmsStatus: 'published',
      }),
      { stage: 'live', unpublishedChanges: false }
    )
  })

  it('flags a draft edit of a live record', () => {
    assert.deepEqual(
      pressRecordState({
        stagingSha: 'a',
        productionSha: 'a',
        openChange: false,
        cmsStatus: 'draft',
      }),
      { stage: 'live', unpublishedChanges: true }
    )
  })

  it('stays live while a removal waits on staging', () => {
    assert.equal(
      pressRecordState({
        stagingSha: null,
        productionSha: 'a',
        openChange: false,
        cmsStatus: 'draft',
      }).stage,
      'live'
    )
  })
})

describe('content record state', () => {
  it('is live with nothing waiting', () => {
    assert.deepEqual(
      contentRecordState({
        openChange: false,
        awaitingRelease: false,
        staging: 'ahead',
      }),
      { stage: 'live', unpublishedChanges: false }
    )
  })

  it('is on staging when a merged change waits for release', () => {
    assert.equal(
      contentRecordState({
        openChange: false,
        awaitingRelease: true,
        staging: 'ahead',
      }).stage,
      'on-staging'
    )
    assert.equal(
      contentRecordState({
        openChange: false,
        awaitingRelease: true,
        staging: 'unknown',
      }).stage,
      'on-staging'
    )
  })

  it('is live once staging and live match', () => {
    assert.equal(
      contentRecordState({
        openChange: true,
        awaitingRelease: true,
        staging: 'identical',
      }).stage,
      'live'
    )
  })

  it('flags an open change request', () => {
    assert.equal(
      contentRecordState({
        openChange: true,
        awaitingRelease: false,
        staging: 'identical',
      }).unpublishedChanges,
      true
    )
  })

  it('reads the sync decision', () => {
    assert.equal(stagingComparisonFor('already-synced'), 'identical')
    assert.equal(stagingComparisonFor('fast-forward'), 'ahead')
    assert.equal(stagingComparisonFor('blocked'), 'ahead')
    assert.equal(stagingComparisonFor(undefined), 'unknown')
  })
})
