import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload, type Payload } from 'payload'

export const previewPayload = async (): Promise<Payload | null> => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return user ? payload : null
}

export const requirePreviewSession = async (path: string): Promise<Payload> => {
  const payload = await previewPayload()
  if (!payload) redirect(`/admin/login?redirect=${encodeURIComponent(path)}`)
  return payload
}
