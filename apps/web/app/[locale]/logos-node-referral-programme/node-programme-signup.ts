import { NEWSLETTER_IDS, submitNewsletterSignup } from '@/lib/newsletter-signup'

export interface NodeProgrammeSignupInput {
  email: string
}

export function submitNodeProgrammeSignup({ email }: NodeProgrammeSignupInput) {
  return submitNewsletterSignup({
    email,
    newsletterId: NEWSLETTER_IDS.nodeProgramme,
    note: 'Source: Node programme',
  })
}
