import { afterEach, describe, expect, test, vi } from 'vitest'

import { submitNodeProgrammeSignup } from '../node-programme-signup'

vi.mock('@/lib/env', () => ({
  env: { NEXT_PUBLIC_API_MODE: 'production' },
}))

function bodyOf(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [
    string,
    { body: string },
  ]
  return { url, body: JSON.parse(init.body) as unknown }
}

describe('submitNodeProgrammeSignup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('subscribes an email to the Node Programme newsletter on admin-acid', async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await submitNodeProgrammeSignup({ email: 'node@example.com' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(bodyOf(fetchMock)).toEqual({
      url: 'https://admin-acid.logos.co/api/admin/newsletters/subscribe',
      body: {
        email: 'node@example.com',
        type: 'logos',
        newsletter: '6b119d375687d1000837383a',
        note: 'Source: Node programme',
      },
    })
  })

  test('sends the captcha token and sitekey', async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await submitNodeProgrammeSignup({
      email: 'node@example.com',
      captchaToken: 'token',
      captchaSitekey: 'sitekey',
    })

    expect(bodyOf(fetchMock).body).toMatchObject({
      captchaToken: 'token',
      captchaSitekey: 'sitekey',
    })
  })

  test('rejects when admin-acid refuses the signup', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ message: 'Captcha failed.' }, { status: 400 })
      )
    )

    await expect(
      submitNodeProgrammeSignup({ email: 'node@example.com' })
    ).rejects.toThrow('Captcha failed.')
  })
})
