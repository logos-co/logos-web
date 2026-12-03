import { NextRequest } from 'next/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { POST } from '../route'

const origin = 'https://node-preview.example.com'
const sitekey = 'node-captcha'
const email = 'operator+test@example.com'
const newsletter = { id: '6b119d375687d1000837383a' }

function submit(requestOrigin = origin) {
  return POST(
    new NextRequest(
      'https://api.example.com/api/public/node-programme-signup',
      {
        method: 'POST',
        headers: { Origin: requestOrigin },
        body: JSON.stringify({
          email,
          captchaSitekey: sitekey,
          captchaToken: 'token',
        }),
      }
    )
  )
}

beforeEach(() => {
  vi.stubEnv('CORS_ALLOWED_ORIGINS', origin)
  vi.stubEnv('HCAPTCHA_SECRET', 'mock-secret')
  vi.stubEnv('HCAPTCHA_SITEKEYS', sitekey)
  vi.stubEnv('LOGOS_ADMIN_API_KEY', `mock:${'0'.repeat(64)}`)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('rejects an unapproved origin before calling hCaptcha or Ghost', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)

  expect((await submit('https://elsewhere.example.com')).status).toBe(403)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('verifies hCaptcha before looking up a member', async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: false }))
  vi.stubGlobal('fetch', fetchMock)

  expect((await submit()).status).toBe(403)
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    'https://api.hcaptcha.com/siteverify',
    expect.objectContaining({ method: 'POST' })
  )
})

test('adds the newsletter to the existing member without removing existing subscriptions', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(
      Response.json({
        members: [
          {
            id: 'existing-member',
            email,
            newsletters: [{ id: 'other-newsletter' }],
            note: 'Existing note',
          },
        ],
      })
    )
    .mockResolvedValueOnce(Response.json({ members: [] }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await (await submit()).json()).toEqual({ success: true })
  expect(fetchMock.mock.calls[1][0].searchParams.get('filter')).toBe(
    `email:'${email}'`
  )
  expect(fetchMock).toHaveBeenLastCalledWith(
    new URL('https://news.logos.co/ghost/api/admin/members/existing-member/'),
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({
        members: [
          {
            newsletters: [{ id: 'other-newsletter' }, newsletter],
            note: 'Existing note\n\nSource: Node programme',
          },
        ],
      }),
    })
  )
})

test('creates a new member with the Node Programme newsletter only', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ members: [] }))
    .mockResolvedValueOnce(Response.json({ members: [] }, { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await (await submit()).json()).toEqual({ success: true })
  expect(fetchMock).toHaveBeenLastCalledWith(
    'https://news.logos.co/ghost/api/admin/members/',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        members: [
          { email, newsletters: [newsletter], note: 'Source: Node programme' },
        ],
      }),
    })
  )
})
