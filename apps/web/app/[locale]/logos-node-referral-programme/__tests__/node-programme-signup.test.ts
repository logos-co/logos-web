import { afterEach, describe, expect, test, vi } from 'vitest'

import { submitNodeProgrammeSignup } from '../node-programme-signup'

describe('submitNodeProgrammeSignup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('subscribes an email to the Node Programme newsletter', async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await submitNodeProgrammeSignup({
      email: 'node@example.com',
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      { body: string; method: string },
    ]
    expect(JSON.parse(init.body)).toEqual({
      email: 'node@example.com',
      type: 'logos',
      newsletter: '6b119d375687d1000837383a',
      note: 'Source: Node programme',
    })
  })
})
