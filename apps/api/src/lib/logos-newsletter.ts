import { createHmac } from 'node:crypto'

import { NEWSLETTER_IDS } from '@repo/funnel'

const GHOST_MEMBERS_URL = 'https://news.logos.co/ghost/api/admin/members/'
type NewsletterId = (typeof NEWSLETTER_IDS)[keyof typeof NEWSLETTER_IDS]

interface GhostMember {
  id: string
  email: string
  newsletters: { id: string }[]
  note: string | null
  labels?: { id?: string; name: string }[]
}

interface GhostMembersResponse {
  members: GhostMember[]
}

function ghostAuthorization(key: string): string {
  const [id, secret] = key.split(':')
  if (!id || !/^[a-f0-9]{64}$/i.test(secret ?? '')) {
    throw new Error('Invalid Ghost integration key')
  }

  const now = Math.floor(Date.now() / 1_000)
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT', kid: id })
  ).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({ iat: now, exp: now + 60, aud: '/admin/' })
  ).toString('base64url')
  const unsigned = `${header}.${payload}`
  const signature = createHmac('sha256', Buffer.from(secret, 'hex'))
    .update(unsigned)
    .digest('base64url')
  return `Ghost ${unsigned}.${signature}`
}

interface LogosNewsletterSignup {
  email: string
  key: string
  newsletterId: NewsletterId
  note?: string
  cityLabel?: string
}

export async function subscribeToLogosNewsletter({
  email,
  key,
  newsletterId,
  note,
  cityLabel,
}: LogosNewsletterSignup): Promise<void> {
  const newsletter = { id: newsletterId }
  const request = (url: URL | string, init?: RequestInit) =>
    fetch(url, {
      ...init,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: ghostAuthorization(key),
        'Content-Type': 'application/json',
      },
    })

  const lookup = new URL(GHOST_MEMBERS_URL)
  const escapedEmail = email.replaceAll('\\', '\\\\').replaceAll("'", "\\'")
  lookup.searchParams.set('filter', `email:'${escapedEmail}'`)
  lookup.searchParams.set('limit', '1')

  async function findMember() {
    const response = await request(lookup)
    if (!response.ok) throw new Error('Ghost member lookup failed')
    const { members } = (await response.json()) as GhostMembersResponse
    return members.find(
      (member) => member.email.toLowerCase() === email.toLowerCase()
    )
  }

  let member = await findMember()
  if (!member) {
    const response = await request(GHOST_MEMBERS_URL, {
      method: 'POST',
      body: JSON.stringify({
        members: [
          {
            email,
            newsletters: [newsletter],
            note,
            labels: cityLabel ? [{ name: cityLabel }] : undefined,
          },
        ],
      }),
    })
    if (response.ok) return
    if (response.status !== 422) throw new Error('Ghost member creation failed')

    // Another submission may have created this address since the lookup.
    member = await findMember()
    if (!member) throw new Error('Ghost member creation failed')
  }

  const alreadySubscribed = member.newsletters.some(
    ({ id }) => id === newsletterId
  )
  const existingNote = member.note?.trim()
  const needsNote =
    note && !existingNote?.split('\n\n').some((entry) => entry.trim() === note)
  const existingLabels = member.labels ?? []
  const needsLabel =
    cityLabel &&
    !existingLabels.some(
      ({ name }) => name.toLowerCase() === cityLabel.toLowerCase()
    )
  if (alreadySubscribed && !needsNote && !needsLabel) return

  const response = await request(
    new URL(`${encodeURIComponent(member.id)}/`, GHOST_MEMBERS_URL),
    {
      method: 'PUT',
      body: JSON.stringify({
        members: [
          {
            ...(alreadySubscribed
              ? {}
              : {
                  newsletters: [...member.newsletters, newsletter].map(
                    ({ id }) => ({ id })
                  ),
                }),
            ...(needsNote
              ? { note: [existingNote, note].filter(Boolean).join('\n\n') }
              : {}),
            ...(needsLabel
              ? { labels: [...existingLabels, { name: cityLabel }] }
              : {}),
          },
        ],
      }),
    }
  )
  if (!response.ok) throw new Error('Ghost member update failed')
}

export function subscribeToNodeProgramme(
  email: string,
  key: string
): Promise<void> {
  return subscribeToLogosNewsletter({
    email,
    key,
    newsletterId: NEWSLETTER_IDS.nodeProgramme,
    note: 'Source: Node programme',
  })
}
