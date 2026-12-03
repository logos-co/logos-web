import { setTimeout } from 'node:timers/promises'
import { VERCEL_STAGING_URL } from '../../apps/cms/src/services/site-publish/provider.ts'
import type { SitePublishEnvironment } from './input.mts'

const HOOK_PATH =
  /^\/v1\/integrations\/deploy\/prj_2wax6ApsopjlijuaY0cypR33RgtM\/[A-Za-z0-9_-]+$/

const validateHook = (hook: string) => {
  const url = URL.parse(hook.trim())
  if (
    url?.origin !== 'https://api.vercel.com' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !HOOK_PATH.test(url.pathname)
  )
    throw new Error(
      'Set a valid Vercel Deploy Hook secret for the requested environment.'
    )
  return url
}

export const deployVercel = async (
  hook: string,
  environment: SitePublishEnvironment,
  request = fetch,
  pause: (milliseconds: number) => Promise<void> = setTimeout
): Promise<void> => {
  const hookUrl = validateHook(hook)
  const site =
    environment === 'production' ? 'https://logos.co' : VERCEL_STAGING_URL
  const readBuild = async () => {
    try {
      const result = await request(`${site}/content-sync.json`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!result.ok) return null
      const report = (await result.json()) as {
        version?: unknown
        deployment?: unknown
        builtAt?: unknown
      } | null
      if (
        report?.version !== 1 ||
        typeof report.deployment !== 'string' ||
        !/^logos-co-[a-z0-9]+-status-im-web\.vercel\.app$/.test(
          report.deployment
        ) ||
        typeof report.builtAt !== 'string'
      )
        return null
      const builtAt = Date.parse(report.builtAt)
      return Number.isFinite(builtAt)
        ? { deployment: report.deployment, builtAt }
        : null
    } catch {
      return null
    }
  }

  const before = await readBuild()
  const requestedAt = Date.now()
  let response: Response
  try {
    response = await request(hookUrl, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new Error(
      'Vercel did not confirm the deployment request. Check Vercel before retrying.'
    )
  }
  if (!response.ok)
    throw new Error(
      `Vercel rejected the deployment request (HTTP ${response.status}).`
    )

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const current = await readBuild()
    if (
      current &&
      current.deployment !== before?.deployment &&
      current.builtAt >= requestedAt
    ) {
      process.stdout.write(`A newer Vercel build is serving ${site}.\n`)
      return
    }
    await pause(10_000)
  }
  throw new Error(
    `No newer Vercel build was observed at ${site}. Check Vercel before retrying.`
  )
}

if (import.meta.main) {
  const environment = process.argv[2]
  if (environment !== 'dev' && environment !== 'production')
    throw new Error('Expected a staging or production environment.')
  await deployVercel(process.env.VERCEL_DEPLOY_HOOK ?? '', environment)
}
