import { readFile } from 'node:fs/promises'
import type { PublishEnvironment } from './environments'
import { PublishBlockedError } from './trigger-publish'

const HOOKS_FILE = '/run/secrets/logos-vercel-deploy-hooks.json'
const HOOK_PATH =
  /^\/v1\/integrations\/deploy\/prj_2wax6ApsopjlijuaY0cypR33RgtM\/[A-Za-z0-9_-]+$/

const hookUrl = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const url = URL.parse(value.trim())
  if (
    url?.origin !== 'https://api.vercel.com' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !HOOK_PATH.test(url.pathname)
  )
    return null
  return url.href
}

export const loadVercelHooks = async (
  path = HOOKS_FILE
): Promise<Record<PublishEnvironment, string | null>> => {
  let raw: string
  try {
    raw = await readFile(path, 'utf8')
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'ENOENT'
    )
      return { dev: null, production: null }
    throw new Error('The Vercel Deploy Hook configuration could not be read.', {
      cause: error,
    })
  }

  try {
    const config = JSON.parse(raw) as {
      develop?: unknown
      master?: unknown
    } | null
    return {
      dev: hookUrl(config?.develop),
      production: hookUrl(config?.master),
    }
  } catch {
    throw new Error('The Vercel Deploy Hook configuration is not valid JSON.')
  }
}

export const dispatchVercelPublish = async (
  url: string | null,
  request = fetch
): Promise<void> => {
  if (!url)
    throw new PublishBlockedError(
      'Ask a CMS administrator to configure the Vercel Deploy Hook.'
    )
  let response: Response
  try {
    response = await request(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new Error(
      'Vercel did not confirm the build request. Check Vercel before retrying.'
    )
  }
  if (!response.ok)
    throw new Error(
      `Vercel rejected the build request (HTTP ${response.status}).`
    )
}
