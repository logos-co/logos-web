import { createAppAuth } from '@octokit/auth-app'
import { Octokit } from '@octokit/rest'

import { getGithubConfig } from './config'

type AppAuthInterface = ReturnType<typeof createAppAuth>

/**
 * Minimal repository permissions minted on every CMS installation token.
 * Matches the documented CMS App permissions so tokens never exceed what the
 * CMS needs even if broader permissions exist on the installation.
 */
export const CMS_INSTALLATION_PERMISSIONS = {
  actions: 'read',
  contents: 'write',
  metadata: 'read',
  pull_requests: 'write',
} as const

const APP_AUTH_PATH =
  /^\/(?:app(?:\/|$)|marketplace_listing\/|(?:orgs|users|enterprises)\/[^/]+\/installation$|repos\/[^/]+\/[^/]+\/installation$)/i

const TOKEN_REPLICATION_WINDOW_MS = 5_000
const MAX_TOKEN_REPLICATION_RETRIES = 3

const getErrorStatus = (error: unknown): number | undefined =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  typeof error.status === 'number'
    ? error.status
    : undefined

export interface ScopedAppAuthOptions {
  appId: string
  installationId: number
  privateKey: string
  repositoryNames: string[]
  permissions: Record<string, string>
  createAuth?: typeof createAppAuth
  retryDelayMs?: (attempt: number) => number
}

/**
 * Wraps `@octokit/auth-app` so every installation token minted by Octokit's
 * request hook is scoped to the configured repository and permission set.
 * (`@octokit/auth-app`'s default `hook()` omits strategy-level repository and
 * permission filters when requesting installation tokens.)
 */
export const createScopedAppAuth = (
  options: ScopedAppAuthOptions
): AppAuthInterface => {
  const {
    repositoryNames,
    permissions,
    createAuth = createAppAuth,
    retryDelayMs = (attempt: number) => attempt * 1_000,
    ...appOptions
  } = options
  const baseAuth = createAuth(appOptions)

  const scopedAuth = ((authOptions: Record<string, unknown>) => {
    if (authOptions.type === 'installation') {
      const hasRepositoryIds =
        'repositoryIds' in authOptions &&
        authOptions.repositoryIds !== undefined
      return baseAuth({
        ...authOptions,
        type: 'installation',
        installationId:
          (authOptions.installationId as number | string | undefined) ??
          options.installationId,
        ...(!hasRepositoryIds
          ? {
              repositoryNames:
                (authOptions.repositoryNames as string[] | undefined) ??
                repositoryNames,
            }
          : {}),
        permissions:
          (authOptions.permissions as Record<string, string> | undefined) ??
          permissions,
      })
    }
    return baseAuth(authOptions as never)
  }) as unknown as AppAuthInterface

  scopedAuth.hook = async (request, route, parameters) => {
    const endpoint =
      typeof route === 'string'
        ? request.endpoint.merge(route, parameters)
        : request.endpoint.merge(route)
    const url = endpoint.url ?? ''
    const relativePath = url
      .replace(request.endpoint.DEFAULTS.baseUrl, '')
      .split('?')[0]

    if (relativePath && APP_AUTH_PATH.test(relativePath)) {
      return typeof route === 'string'
        ? baseAuth.hook(request, route, parameters)
        : baseAuth.hook(request, route)
    }

    const authResult = await baseAuth({
      type: 'installation',
      installationId: options.installationId,
      repositoryNames,
      permissions,
    })
    endpoint.headers.authorization = `token ${authResult.token}`
    const createdAtMs =
      'createdAt' in authResult && typeof authResult.createdAt === 'string'
        ? Date.parse(authResult.createdAt)
        : Number.NaN

    for (let attempt = 0; ; attempt += 1) {
      try {
        return await request({
          ...endpoint,
          headers: { ...endpoint.headers },
          url,
        })
      } catch (error) {
        const withinReplicationWindow =
          Number.isFinite(createdAtMs) &&
          Date.now() - createdAtMs < TOKEN_REPLICATION_WINDOW_MS
        if (
          getErrorStatus(error) !== 401 ||
          !withinReplicationWindow ||
          attempt >= MAX_TOKEN_REPLICATION_RETRIES
        ) {
          throw error
        }
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs(attempt + 1))
        )
      }
    }
  }

  return scopedAuth
}

/**
 * Cached Octokit so installation token rotation does not reset on every call.
 * App-mode auth tokens auto-rotate inside the created instance via
 * `@octokit/auth-app`.
 */
let cached: Octokit | null = null

/**
 * Build an authenticated Octokit using GitHub App installation auth scoped to
 * the configured repository and minimal CMS permissions.
 * Personal access tokens are intentionally unsupported so CMS actions are
 * never attributed to an individual account.
 */
export const getOctokit = (): Octokit => {
  if (cached) return cached
  const config = getGithubConfig()

  cached = new Octokit({
    authStrategy: createScopedAppAuth,
    auth: {
      appId: config.appId,
      privateKey: config.appPrivateKey,
      installationId: config.installationId,
      repositoryNames: [config.repo],
      permissions: { ...CMS_INSTALLATION_PERMISSIONS },
    },
  })
  return cached
}

/**
 * Test-only helper. Production code should not reset the client at runtime.
 */
export const __resetOctokitForTests = (): void => {
  cached = null
}
