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
  await submitNewsletterSignup({
    email,
    newsletterId: NEWSLETTER_IDS.nodeProgramme,
    note: 'Source: Node programme',
    captchaToken,
    captchaSitekey,
  })
}
