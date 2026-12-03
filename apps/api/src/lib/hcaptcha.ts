import type { NextRequest } from 'next/server'

// The production site key; set HCAPTCHA_SITEKEYS when another deployment uses a different one.
const DEFAULT_HCAPTCHA_SITEKEYS = ['2ec82f0e-5f3c-45d2-ba38-223ceb5eee42']

export function hCaptchaSitekeys(): string[] {
  const keys = (process.env.HCAPTCHA_SITEKEYS ?? '')
    .split(',')
    .map((key) => key.trim())
    .filter(Boolean)
  return keys.length > 0 ? keys : DEFAULT_HCAPTCHA_SITEKEYS
}

interface HCaptchaVerifyResponse {
  success?: boolean
}

// The secret may serve more than one site key, so bind the token to the key the
// form rendered (one of ours). One call only: tokens are single-use.
export async function verifyHCaptcha(
  secret: string,
  token: string,
  sitekey: string,
  remoteip: string
): Promise<boolean> {
  try {
    const res = await fetch('https://api.hcaptcha.com/siteverify', {
      method: 'POST',
      signal: AbortSignal.timeout(5_000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip, sitekey }),
    })
    const json = (await res.json()) as HCaptchaVerifyResponse
    return json.success === true
  } catch {
    return false
  }
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    '127.0.0.1'
  )
}
