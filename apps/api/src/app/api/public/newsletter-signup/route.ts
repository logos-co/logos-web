import { COUNTRY_OPTIONS, NEWSLETTER_IDS } from '@repo/funnel'
import { checkRateLimit } from '@vercel/firewall'
import { type NextRequest, NextResponse } from 'next/server'

import { subscribeToLogosNewsletter } from '@/lib/logos-newsletter'
import { isNewsletterSignupOriginAllowed } from '@/lib/public-cors'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const allowedNewsletters = Object.values(NEWSLETTER_IDS)

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(request: NextRequest) {
  if (!isNewsletterSignupOriginAllowed(request.headers.get('origin') ?? '')) {
    return error('Origin not allowed', 403)
  }

  const key = process.env.LOGOS_ADMIN_API_KEY?.trim()
  const rateLimitId = process.env.LOGOS_NEWSLETTER_SIGNUP_RATE_LIMIT_ID?.trim()
  if (!key || !rateLimitId)
    return error('Signup is temporarily unavailable', 503)

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return error('Invalid request body', 400)
  }

  const data = body as Record<string, unknown>
  const email = typeof data.email === 'string' ? data.email.trim() : ''
  const newsletterId = allowedNewsletters.find((id) => id === data.newsletter)
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return error('Please enter a valid email address.', 400)
  }
  if (data.type !== 'logos' || !newsletterId) {
    return error('Unknown newsletter.', 400)
  }
  if (
    data.note !== undefined &&
    (typeof data.note !== 'string' || data.note.length > 5000)
  ) {
    return error('Invalid signup note.', 400)
  }

  const note =
    typeof data.note === 'string'
      ? data.note
          .split('\n')
          .filter((line) => !/^\s*(city|country)\s*:/i.test(line))
          .join('\n')
          .trim() || undefined
      : undefined
  let cityLabel: string | undefined
  if (newsletterId === NEWSLETTER_IDS.regional) {
    const city =
      typeof data.city === 'string' ? data.city.trim().replace(/\s+/g, ' ') : ''
    const country =
      typeof data.country === 'string' ? data.country.trim().toLowerCase() : ''
    const countryCode = COUNTRY_OPTIONS.find(
      ({ code, label }) =>
        code.toLowerCase() === country || label.toLowerCase() === country
    )?.code
    if (!city || city.length > 100 || !countryCode) {
      return error(
        'City and country are required for the Regional newsletter.',
        400
      )
    }
    cityLabel = `City: ${city}, ${countryCode}`
  }

  const limit = await checkRateLimit(rateLimitId, {
    request,
    timeout: 3000,
  }).catch(() => null)
  if (limit?.rateLimited || limit?.error === 'blocked')
    return error('Please try again later.', 429)
  if (!limit || limit.error)
    return error('Signup is temporarily unavailable', 503)

  try {
    await subscribeToLogosNewsletter({
      email,
      key,
      newsletterId,
      note,
      cityLabel,
    })
    return NextResponse.json({ success: true })
  } catch {
    return error('Failed to subscribe. Please try again.', 502)
  }
}
