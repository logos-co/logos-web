import { NEWSLETTER_IDS } from '@repo/funnel'
import { NextRequest } from 'next/server'
import { afterEach, expect, test, vi } from 'vitest'

import { POST } from '../route'

const { checkRateLimit, subscribe } = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  subscribe: vi.fn(),
}))

vi.mock('@vercel/firewall', () => ({ checkRateLimit }))
vi.mock('@/lib/logos-newsletter', () => ({
  subscribeToLogosNewsletter: subscribe,
}))

function submit(fields: Record<string, unknown>) {
  vi.stubEnv('LOGOS_ADMIN_API_KEY', 'test-key')
  vi.stubEnv('LOGOS_NEWSLETTER_SIGNUP_RATE_LIMIT_ID', 'newsletter')
  return POST(
    new NextRequest('https://api.example.com/api/public/newsletter-signup', {
      method: 'POST',
      headers: { Origin: 'https://logos.co' },
      body: JSON.stringify({
        email: 'reader@example.com',
        type: 'logos',
        ...fields,
      }),
    })
  )
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

test('rejects unknown lists and treats a missing Firewall rule as unavailable', async () => {
  expect((await submit({ newsletter: 'unknown' })).status).toBe(400)
  checkRateLimit.mockResolvedValueOnce({
    rateLimited: false,
    error: 'not-found',
  })
  expect((await submit({ newsletter: NEWSLETTER_IDS.logos })).status).toBe(503)
  expect(subscribe).not.toHaveBeenCalled()
})

test('passes a Regional city label and note to Ghost after rate limiting', async () => {
  checkRateLimit.mockResolvedValueOnce({ rateLimited: false })
  subscribe.mockResolvedValueOnce(undefined)
  const response = await submit({
    newsletter: NEWSLETTER_IDS.regional,
    city: 'Berlin',
    country: 'Germany',
    note: 'Role: Builder\nCity: Berlin\nCountry: Germany',
  })
  expect(await response.json()).toEqual({ success: true })
  expect(subscribe).toHaveBeenCalledExactlyOnceWith({
    email: 'reader@example.com',
    key: 'test-key',
    newsletterId: NEWSLETTER_IDS.regional,
    cityLabel: 'City: Berlin, DE',
    note: 'Role: Builder',
  })
})
