import { NEWSLETTER_IDS, submitNewsletterSignup } from '@/lib/newsletter-signup'

export interface NodeProgrammeSignupInput {
  email: string
}

export async function submitNodeProgrammeSignup({
  email,
}: NodeProgrammeSignupInput) {
  await submitNewsletterSignup({
    email,
    newsletterId: NEWSLETTER_IDS.nodeProgramme,
    note: 'Source: Node programme',
  })
}
