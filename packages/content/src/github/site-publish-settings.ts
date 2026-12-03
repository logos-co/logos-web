export const SITE_PUBLISH_WORKFLOW = 'site-publish.yml'
export const SITE_PUBLISH_EVENT = 'site-publish'
export const PRESS_SNAPSHOT_ARTIFACT = 'press-snapshot'
export const SITE_PUBLISH_RUN_PREFIX = 'Site publish: '

export type SitePublishProvider = 'vercel' | 'infra'
export const SITE_PUBLISH_PROVIDER: SitePublishProvider = 'vercel'
export const VERCEL_STAGING_URL =
  'https://logos-co-web-git-vercel-publish-develop-status-im-web.vercel.app'

export const VERCEL_PUBLISH_BRANCHES = {
  dev: 'vercel-publish-develop',
  production: 'vercel-publish-master',
} as const
