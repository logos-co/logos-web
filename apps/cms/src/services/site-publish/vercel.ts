import type { Payload } from 'payload'
import { DispatchUncertainError } from './dispatch-error'
import { PUBLISH_ENVIRONMENTS, type PublishEnvironment } from './environments'
import { decryptDeployHook } from './hook-secret'
import { VERCEL_STAGING_URL } from './provider'
import type { PublishRun } from './publish-status'
import { PublishBlockedError } from './trigger-publish'

export const loadVercelHooks = async (
  payload: Pick<Payload, 'findGlobal'>
): Promise<Record<PublishEnvironment, string | null>> => {
  const settings = await payload.findGlobal({
    slug: 'site-publish-settings',
    depth: 0,
    showHiddenFields: true,
  })
  return {
    dev: settings.stagingHookEncrypted || null,
    production: settings.liveHookEncrypted || null,
  }
}

export const dispatchVercelPublish = async (
  ciphertext: string | null,
  secret: string,
  environment: PublishEnvironment,
  request = fetch
): Promise<void> => {
  if (!ciphertext)
    throw new PublishBlockedError(
      'Ask a CMS administrator to configure the Vercel Deploy Hook.'
    )
  const hookUrl = decryptDeployHook(ciphertext, secret, environment)
  let response: Response
  try {
    response = await request(hookUrl, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new DispatchUncertainError(
      new Error('Vercel did not confirm the build request.'),
      'Vercel'
    )
  }
  if (response.status >= 500 || response.status === 408)
    throw new DispatchUncertainError(
      new Error('Vercel did not confirm the build request.'),
      'Vercel'
    )
  if (!response.ok)
    throw new Error(
      `Vercel rejected the build request (HTTP ${response.status}).`
    )
}

export const listVercelRuns = async (
  environment: PublishEnvironment,
  request = fetch
): Promise<PublishRun[]> => {
  const site =
    environment === 'dev'
      ? VERCEL_STAGING_URL
      : PUBLISH_ENVIRONMENTS.production.siteUrl
  try {
    const response = await request(`${site}/content-sync.json`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return []
    const report = (await response.json()) as {
      version?: number
      builtAt?: string
      deployment?: string
    } | null
    if (
      report?.version !== 1 ||
      typeof report.builtAt !== 'string' ||
      typeof report.deployment !== 'string' ||
      !/^logos-co-[a-z0-9]+-status-im-web\.vercel\.app$/.test(report.deployment)
    )
      return []
    const id = Date.parse(report.builtAt)
    if (!Number.isSafeInteger(id) || id < 1) return []
    return [
      {
        id,
        conclusion: 'success',
        state: 'finished',
        runUrl: `https://${report.deployment}`,
        startedAt: null,
        finishedAt: report.builtAt,
        succeeded: true,
        hasSnapshot: false,
      },
    ]
  } catch {
    return []
  }
}
