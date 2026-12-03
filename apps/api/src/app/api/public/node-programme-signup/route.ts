import { type NextRequest, NextResponse } from 'next/server'

import { getClientIp, hCaptchaSitekeys, verifyHCaptcha } from '@/lib/hcaptcha'
import { subscribeToNodeProgramme } from '@/lib/node-programme-newsletter'
import { isNodeProgrammeOriginAllowed } from '@/lib/public-cors'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(request: NextRequest) {
  if (!isNodeProgrammeOriginAllowed(request.headers.get('origin') ?? '')) {
    return error('Origin not allowed', 403)
  }

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object')
    return error('Invalid request body', 400)

  const email =
    'email' in body && typeof body.email === 'string' ? body.email.trim() : ''
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return error('Please enter a valid email address', 400)
  }

  const key = process.env.LOGOS_ADMIN_API_KEY?.trim()
  const captchaSecret = process.env.HCAPTCHA_SECRET?.trim()
  if (!key || !captchaSecret)
    return error('Signup is temporarily unavailable', 503)

  const { captchaToken, captchaSitekey } = body as {
    captchaToken?: unknown
    captchaSitekey?: unknown
  }
  if (
    typeof captchaToken !== 'string' ||
    typeof captchaSitekey !== 'string' ||
    !hCaptchaSitekeys().includes(captchaSitekey) ||
    !(await verifyHCaptcha(
      captchaSecret,
      captchaToken,
      captchaSitekey,
      getClientIp(request)
    ))
  ) {
    return error('Captcha verification failed', 403)
  }

  try {
    await subscribeToNodeProgramme(email, key)
    return NextResponse.json({ success: true })
  } catch {
    return error('Failed to sign up. Please try again.', 502)
  }
}
