export interface ProductionActor {
  id: number
  role?: string | null
}

const STAGING_HOST_PREFIX = /^(?:dev|staging)-/i

const isStagingServerUrl = (serverUrl: string | undefined): boolean => {
  if (!serverUrl) return false
  try {
    return STAGING_HOST_PREFIX.test(new URL(serverUrl).hostname)
  } catch {
    return false
  }
}

/**
 * Production publishing and branch promotion are blocked on Vercel and staging
 * CMS instances unless explicitly enabled via `CMS_ALLOW_PRODUCTION=true`.
 */
export const isProductionActionsAllowed = (
  env: Readonly<Record<string, string | undefined>> = process.env
): boolean => {
  const flag = env.CMS_ALLOW_PRODUCTION?.trim().toLowerCase()
  if (flag === 'true') return true
  if (flag === 'false') return false
  if (env.VERCEL) return false
  if (isStagingServerUrl(env.NEXT_PUBLIC_SERVER_URL)) return false
  return true
}

export const readUserRole = (user: unknown): string | null =>
  typeof user === 'object' &&
  user !== null &&
  'role' in user &&
  typeof user.role === 'string'
    ? user.role
    : null

export const isAdminUser = (user: unknown): boolean =>
  readUserRole(user) === 'admin'
