import { env } from '@/lib/env'
import { NEWSLETTER_IDS, submitNewsletterSignup } from '@/lib/newsletter-signup'

export interface NodeProgrammeSignupInput {
  email: string
  captchaToken?: string
  captchaSitekey?: string
}

export async function submitNodeProgrammeSignup({
  email,
  captchaToken,
  captchaSitekey,
}: NodeProgrammeSignupInput) {
  const endpoint = env.NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL
  if (endpoint) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, captchaToken, captchaSitekey }),
      redirect: 'error',
    })
    const data = (await response.json().catch(() => null)) as {
      success?: boolean
    } | null
    if (!response.ok || data?.success !== true)
      throw new Error('Node programme signup failed')
    return
  }

  await submitNewsletterSignup({
    email,
    newsletterId: NEWSLETTER_IDS.nodeProgramme,
    note: 'Source: Node programme',
  })
}
