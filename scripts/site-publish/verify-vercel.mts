import { setTimeout } from 'node:timers/promises'
import { VERCEL_STAGING_URL } from '../../packages/content/src/github/site-publish-settings.ts'

const environment = process.env.PUBLISH_ENVIRONMENT
if (environment !== 'dev' && environment !== 'production')
  throw new Error('Invalid Vercel deployment environment')
const sha = process.env.DEPLOY_SHA
if (!sha || !/^[a-f0-9]{40}$/.test(sha))
  throw new Error('Invalid Vercel deployment commit')
const runId = Number(process.env.GITHUB_RUN_ID)
if (!Number.isSafeInteger(runId) || runId < 1)
  throw new Error('Invalid workflow run ID')
const runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT)
if (!Number.isSafeInteger(runAttempt) || runAttempt < 1)
  throw new Error('Invalid workflow run attempt')
const repo = process.env.GITHUB_REPOSITORY
const token = process.env.GITHUB_TOKEN
if (!repo || !token) throw new Error('GitHub deployment access is required')

const live = environment === 'production'
const siteUrl = live ? 'https://logos.co' : VERCEL_STAGING_URL
const deploymentEnvironment = `${live ? 'Production' : 'Preview'} – logos-co-web`
const github = async <T,>(path: string): Promise<T> => {
  const res = await fetch(
    `https://api.github.com/repos/${repo}/deployments${path}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(10_000),
    }
  )
  if (!res.ok)
    throw new Error(`Could not read GitHub deployments (HTTP ${res.status})`)
  return (await res.json()) as T
}

let deploymentId: number | undefined
for (let attempt = 0; attempt < 120; attempt += 1) {
  if (!deploymentId) {
    const deployments = await github<
      Array<{ id: number; environment: string; creator: { login: string } }>
    >(`?sha=${sha}&per_page=30`)
    deploymentId = deployments.find(
      (item) =>
        item.creator.login === 'vercel[bot]' &&
        item.environment === deploymentEnvironment
    )?.id
  }
  if (deploymentId) {
    const [status] = await github<Array<{ state: string }>>(
      `/${deploymentId}/statuses?per_page=1`
    )
    if (status?.state === 'failure' || status?.state === 'error')
      throw new Error(`Vercel deployment ${deploymentId} failed`)
    if (status?.state === 'success') {
      try {
        const res = await fetch(
          `${siteUrl}/site-publish.json?run=${runId}&attempt=${runAttempt}`,
          {
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
          }
        )
        if (res.ok) {
          const marker = (await res.json()) as {
            runId?: number
            runAttempt?: number
          } | null
          if (marker?.runId === runId && marker.runAttempt === runAttempt) {
            process.stdout.write(
              `Vercel deployment ${deploymentId} is live at ${siteUrl}\n`
            )
            break
          }
        }
      } catch {
        // Vercel may briefly serve the previous deployment before assigning its alias.
      }
    }
  }
  if (attempt === 119)
    throw new Error(`Vercel did not serve this deployment at ${siteUrl}`)
  await setTimeout(10_000)
}
