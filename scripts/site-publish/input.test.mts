import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { publicationInput } from './input.mts'

describe('site publication input', () => {
  it('rebuilds staging for calendar changes even if the payload requests production', () => {
    assert.deepEqual(publicationInput({ action: 'calendar-updated' }), {
      environment: 'dev',
    })
    assert.deepEqual(
      publicationInput({
        action: 'calendar-updated',
        client_payload: { environment: 'production' },
      }),
      { environment: 'dev' }
    )
  })
  it('accepts App dispatches and manual workflow runs for both environments', () => {
    for (const environment of ['dev', 'production']) {
      assert.deepEqual(publicationInput({ client_payload: { environment } }), {
        environment,
      })
      assert.deepEqual(publicationInput({ inputs: { environment } }), {
        environment,
      })
    }
  })
  it('rejects missing or unknown environments', () => {
    for (const input of [null, {}, { environment: 'master' }]) {
      assert.throws(() => publicationInput({ client_payload: input }))
    }
  })
})
