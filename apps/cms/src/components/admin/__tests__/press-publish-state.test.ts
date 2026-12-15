import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { openPullRequestsOnly, publicationState } from '../press-publish-state'

describe('record view state after a Site action', () => {
  it('shows a retracted record as a draft and a published one as published', () => {
    assert.deepEqual(publicationState('draft'), {
      hasPublishedDoc: false,
      unpublishedVersionCount: 1,
    })
    assert.deepEqual(publicationState('published'), {
      hasPublishedDoc: true,
      unpublishedVersionCount: 0,
    })
  })

  it('never offers Merge for a merged or closed PR', () => {
    assert.deepEqual(
      openPullRequestsOnly([
        { pullRequestNumber: 493, status: 'merged' },
        { pullRequestNumber: 494, status: 'closed' },
        { pullRequestNumber: 495, status: 'open' },
      ]).map((pr) => pr.pullRequestNumber),
      [495]
    )
  })
})
