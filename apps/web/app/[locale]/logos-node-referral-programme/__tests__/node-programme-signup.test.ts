import { afterEach, describe, expect, test, vi } from 'vitest'

import { submitNodeProgrammeSignup } from '../node-programme-signup'

vi.mock('@/lib/env', () => ({
  env: {
    get NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL() {
      return process.env.NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL
    },
  },
}))

describe('submitNodeProgrammeSignup', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  test('subscribes an email to the Node Programme newsletter', async () => {
    vi.stubEnv('NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL', undefined)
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

  test('uses the configured signup endpoint and requires a confirmed subscription', async () => {
    const endpoint = 'https://api.example.com/api/public/node-programme-signup'
    vi.stubEnv('NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL', endpoint)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ success: false }))
      .mockResolvedValueOnce(Response.json({ success: true }))
    vi.stubGlobal('fetch', fetchMock)

    const signup = {
      email: 'node@example.com',
      captchaToken: 'token',
      captchaSitekey: 'sitekey',
    }
    await expect(submitNodeProgrammeSignup(signup)).rejects.toThrow()
    await expect(submitNodeProgrammeSignup(signup)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenLastCalledWith(
      endpoint,
      expect.objectContaining({ method: 'POST', body: JSON.stringify(signup) })
    )
  })
})
