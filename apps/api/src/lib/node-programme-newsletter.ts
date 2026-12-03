import { createHmac } from 'node:crypto'

const GHOST_MEMBERS_URL = 'https://news.logos.co/ghost/api/admin/members/'
const NEWSLETTER = { id: '6b119d375687d1000837383a' }
const SOURCE_NOTE = 'Source: Node programme'

interface GhostMember {
  id: string
  email: string
  newsletters: { id: string }[]
  note: string | null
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

export async function subscribeToNodeProgramme(
  email: string,
  key: string
): Promise<void> {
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
        members: [{ email, newsletters: [NEWSLETTER], note: SOURCE_NOTE }],
      }),
    })
    if (response.ok) return
    if (response.status !== 422) throw new Error('Ghost member creation failed')

    // Another submission may have created this address since the lookup.
    member = await findMember()
    if (!member) throw new Error('Ghost member creation failed')
  }

  const alreadySubscribed = member.newsletters.some(
    ({ id }) => id === NEWSLETTER.id
  )
  const existingNote = member.note?.trim()
  const hasSourceNote = existingNote
    ?.split('\n\n')
    .some((entry) => entry.trim() === SOURCE_NOTE)
  if (alreadySubscribed && hasSourceNote) return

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
                  newsletters: [...member.newsletters, NEWSLETTER].map(
                    ({ id }) => ({ id })
                  ),
                }),
            ...(hasSourceNote
              ? {}
              : {
                  note: [existingNote, SOURCE_NOTE]
                    .filter(Boolean)
                    .join('\n\n'),
                }),
          },
        ],
      }),
    }
  )
  if (!response.ok) throw new Error('Ghost member update failed')
}
