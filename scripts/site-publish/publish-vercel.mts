import { setTimeout as delay } from 'node:timers/promises'
import { VERCEL_STAGING_URL } from '../../packages/content/src/github/site-publish-settings.ts'

const project = 'logos-co-web'
const scope = 'slug=status-im-web'
const DEPLOYMENTS = 'https://api.vercel.com/v13/deployments'

interface VercelDeployment {
  id: string
  readyState: string
  aliasError?: { code: string } | null
}

interface VercelPublishRequest {
  repoId: number
  branch: 'master' | 'develop'
  token: string
}

export const publishVercel = async (
  { repoId, branch, token }: VercelPublishRequest,
  request = fetch,
  pause: (milliseconds: number) => Promise<void> = delay
): Promise<void> => {
  const production = branch === 'master'
  const hostname = new URL(production ? 'https://logos.co' : VERCEL_STAGING_URL)
    .hostname
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
  const created = await request(`${DEPLOYMENTS}?forceNew=1&${scope}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: project,
      project,
      ...(production ? { target: 'production' } : {}),
      gitSource: { type: 'github', repoId, ref: branch },
    }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!created.ok)
    throw new Error(
      `Vercel rejected the deployment request (HTTP ${created.status})`
    )

  const deployment = (await created.json()) as VercelDeployment
  if (!/^dpl_[A-Za-z0-9]+$/.test(deployment.id))
    throw new Error('Vercel did not return a deployment ID')

  const readDeployment = async (
    idOrUrl: string
  ): Promise<VercelDeployment | null> => {
    const response = await request(
      `${DEPLOYMENTS}/${encodeURIComponent(idOrUrl)}?${scope}`,
      { headers, signal: AbortSignal.timeout(15_000) }
    )
    if (response.status === 404) return null
    if (!response.ok)
      throw new Error(
        `Could not check Vercel deployment (HTTP ${response.status})`
      )
    return (await response.json()) as VercelDeployment
  }

  for (let attempt = 0; attempt < 120; attempt += 1) {
    const status = await readDeployment(deployment.id)
    if (status?.readyState === 'ERROR' || status?.readyState === 'CANCELED')
      throw new Error(
        `Vercel deployment ${deployment.id} ended in ${status.readyState}`
      )
    if (status?.aliasError)
      throw new Error(`Vercel could not assign the domain for ${deployment.id}`)
    if (status?.readyState === 'READY') {
      const assigned = await readDeployment(hostname)
      if (assigned?.id === deployment.id) {
        process.stdout.write(
          `Vercel deployment ${deployment.id} is live at https://${hostname}\n`
        )
        return
      }
    }
    await pause(10_000)
  }
  throw new Error(
    `Vercel deployment ${deployment.id} did not reach ${hostname}`
  )
}

if (import.meta.main) {
  const token = process.env.VERCEL_TOKEN
  if (!token)
    throw new Error('Set the SITE_PUBLISH_VERCEL_TOKEN GitHub Actions secret')

  const branch = process.env.SOURCE_REF
  if (branch !== 'master' && branch !== 'develop')
    throw new Error('Vercel publishing only supports master or develop')

  const repoId = Number(process.env.GITHUB_REPOSITORY_ID)
  if (!Number.isSafeInteger(repoId) || repoId < 1)
    throw new Error(
      'GITHUB_REPOSITORY_ID must contain the GitHub repository ID'
    )

  await publishVercel({ repoId, branch, token })
}
