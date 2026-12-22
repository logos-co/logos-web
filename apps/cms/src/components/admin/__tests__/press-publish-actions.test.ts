import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  pressPublishButtons,
  pressPublishConfirm,
} from '../press-publish-actions'

const runs = (isAdmin: boolean, liveAllowed: boolean) =>
  pressPublishButtons({ isAdmin, liveAllowed }).map(({ run, label }) => [
    run,
    label,
  ])

describe('press publish buttons', () => {
  it('gives editors one publish and one retract button for production', () => {
    assert.deepEqual(runs(false, true), [
      ['publish-live', 'Publish to production'],
      ['retract-live', 'Retract from production'],
    ])
  })

  it('points the editor buttons at staging where live publishing is off', () => {
    assert.deepEqual(runs(false, false), [
      ['publish-staging', 'Publish to staging'],
      ['retract-staging', 'Retract from staging'],
    ])
  })

  it('keeps the four staging and live buttons for admins', () => {
    for (const liveAllowed of [true, false])
      assert.deepEqual(runs(true, liveAllowed), [
        ['publish-staging', 'Publish to staging'],
        ['publish-live', 'Publish to live'],
        ['retract-staging', 'Retract from staging'],
        ['retract-live', 'Retract from live'],
      ])
    assert.deepEqual(
      pressPublishButtons({ isAdmin: true, liveAllowed: true })
        .filter((button) => button.needsLive)
        .map((button) => button.run),
      ['publish-live', 'retract-live']
    )
  })

  it('marks retract buttons as dangerous and the editor publish as primary', () => {
    const [publish, retract] = pressPublishButtons({
      isAdmin: false,
      liveAllowed: true,
    })
    assert.equal(publish?.primary, true)
    assert.equal(publish?.danger, false)
    assert.equal(retract?.danger, true)
  })

  it('tells only admins that a live action releases other staged changes', () => {
    assert.match(
      pressPublishConfirm('publish-live', true),
      /every other change/
    )
    assert.doesNotMatch(pressPublishConfirm('publish-live', false), /staging/)
    assert.doesNotMatch(pressPublishConfirm('retract-live', false), /staging/)
  })
})
