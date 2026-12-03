/**
 * Typed and validated server-side environment access.
 *
 * Reading `process.env.X` directly is risky: a typo silently widens an
 * `undefined` and downstream code makes the wrong choice (e.g. robots
 * marked `index: false` for production). This module validates env vars
 * once at import time and exposes a typed `env` object.
 *
 * Add new vars here, never reach into `process.env` from feature code.
 *
 * Kept dependency-free deliberately — `apps/web` doesn't ship zod, and
 * runtime env validation that has its own bug is worse than the inline
 * `process.env.X === '...'` it replaces.
 */

const NODE_ENV_VALUES = ['production', 'development', 'test'] as const
const API_MODE_VALUES = ['production', 'staging', 'development'] as const
const VERCEL_ENV_VALUES = ['production', 'preview', 'development'] as const

type NodeEnv = (typeof NODE_ENV_VALUES)[number]
type ApiMode = (typeof API_MODE_VALUES)[number]

export type Env = {
  NODE_ENV: NodeEnv
  VERCEL_ENV: (typeof VERCEL_ENV_VALUES)[number] | undefined
  CONTENT_SYNC_DIR: string | undefined
  VERCEL_URL: string | undefined
  /**
   * Toggle for production-only behaviour gates (search-engine indexing,
   * analytics, etc.). Currently used by `lib/metadata.ts`.
   */
  NEXT_PUBLIC_API_MODE: ApiMode | undefined
  /**
   * Sub-path the static export is served under, mirrored from `basePath` in
   * next.config.mjs. Plain `<img>` tags need it prefixed by hand.
   */
  BASE_PATH: string | undefined
  /**
   * Public CMS origin (e.g. `https://cms.logos.co` or `http://localhost:3001`).
   * Optional — only required by features that read directly from the Payload
   * REST/GraphQL API at runtime (preview tokens, draft fetches). The default
   * content pipeline reads from local files, not this URL.
   */
  NEXT_PUBLIC_CMS_URL: string | undefined
  /** Server-side calendar API origin used only by the snapshot build step. */
  ADMIN_ACID_API_URL: string | undefined
  /** Optional Authorization header accepted by the calendar API's proxy. */
  ADMIN_ACID_API_AUTHORIZATION: string | undefined
  /** Reviewed calendar snapshot to reuse without fetching live events. */
  BROADCAST_EVENTS_SNAPSHOT: string | undefined
  /**
   * Server-side Strapi API token for legacy Logos Press Engine content.
   */
  STRAPI_API_KEY: string | undefined
  /** Optional server-side token for build-time public GitHub release queries. */
  GITHUB_TOKEN: string | undefined
  /** Internal build artifact containing the reviewed media content. */
  PRESS_CONTENT_SNAPSHOT: string | undefined
  /** Set by `build:app` so `next build` reads the snapshot `generate:media-assets` wrote. */
  PRESS_BUILD_SNAPSHOT: boolean
  /** Local media inputs for a build that exercises image generation offline. */
  PRESS_MEDIA_IMAGE_FIXTURES_DIR: string | undefined
  /**
   * Server-side Simplecast API token for legacy Logos Press Engine podcast
   * audio metadata.
   */
  SIMPLECAST_ACCESS_TOKEN: string | undefined
  /**
   * Public origin of the intake app `apps/api`,
   * which hosts the endpoint the funnel forms post to.
   */
  NEXT_PUBLIC_LOGOS_API_URL: string | undefined
  /**
   * hCaptcha public sitekey for connect forms.
   */
  NEXT_PUBLIC_HCAPTCHA_SITEKEY: string | undefined
  NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL: string | undefined
  NEXT_PUBLIC_NEWSLETTER_SIGNUP_API_URL: string | undefined
  /** Allow manual city and country entry while the cities API is unavailable. */
  NEXT_PUBLIC_FUNNEL_MANUAL_LOCATION: boolean
  /**
   * Outage switch for build-time content fetches (blog CMS media, active
   * circles and broadcast events). Failed fetches use committed snapshots
   * in `lib/data/` instead of failing the build when enabled.
   */
  ALLOW_CONTENT_FETCH_FAILURE: boolean
  /** Allow the active circles sync alone to keep its committed snapshot. */
  ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE: boolean
  /** Allow the broadcast events sync alone to keep its committed snapshot. */
  ALLOW_BROADCAST_EVENTS_FETCH_FAILURE: boolean
}

function assertOneOf<T extends string>(
  raw: string | undefined,
  allowed: ReadonlyArray<T>,
  name: string,
  optional: false
): T
function assertOneOf<T extends string>(
  raw: string | undefined,
  allowed: ReadonlyArray<T>,
  name: string,
  optional: true
): T | undefined
function assertOneOf<T extends string>(
  raw: string | undefined,
  allowed: ReadonlyArray<T>,
  name: string,
  optional: boolean
): T | undefined {
  if (raw === undefined || raw === '') {
    if (optional) return undefined
    throw new Error(`${name} is required (one of: ${allowed.join(', ')})`)
  }
  if (!allowed.includes(raw as T)) {
    throw new Error(
      `${name}="${raw}" is invalid; must be one of: ${allowed.join(', ')}`
    )
  }
  return raw as T
}

function readOptionalString(raw: string | undefined): string | undefined {
  if (raw === undefined || raw === '') return undefined
  return raw
}

export const env: Env = {
  NODE_ENV:
    assertOneOf(process.env.NODE_ENV, NODE_ENV_VALUES, 'NODE_ENV', true) ??
    'development',
  VERCEL_ENV: assertOneOf(
    process.env.VERCEL_ENV,
    VERCEL_ENV_VALUES,
    'VERCEL_ENV',
    true
  ),
  CONTENT_SYNC_DIR: readOptionalString(process.env.CONTENT_SYNC_DIR),
  VERCEL_URL: readOptionalString(process.env.VERCEL_URL),
  NEXT_PUBLIC_API_MODE: assertOneOf(
    process.env.NEXT_PUBLIC_API_MODE,
    API_MODE_VALUES,
    'NEXT_PUBLIC_API_MODE',
    true
  ),
  BASE_PATH: readOptionalString(process.env.BASE_PATH),
  NEXT_PUBLIC_CMS_URL: readOptionalString(process.env.NEXT_PUBLIC_CMS_URL),
  ADMIN_ACID_API_URL: readOptionalString(process.env.ADMIN_ACID_API_URL),
  ADMIN_ACID_API_AUTHORIZATION: readOptionalString(
    process.env.ADMIN_ACID_API_AUTHORIZATION
  ),
  BROADCAST_EVENTS_SNAPSHOT: readOptionalString(
    process.env.BROADCAST_EVENTS_SNAPSHOT
  ),
  STRAPI_API_KEY: readOptionalString(process.env.STRAPI_API_KEY),
  GITHUB_TOKEN: readOptionalString(process.env.GITHUB_TOKEN),
  PRESS_CONTENT_SNAPSHOT: readOptionalString(
    process.env.PRESS_CONTENT_SNAPSHOT
  ),
  PRESS_BUILD_SNAPSHOT: process.env.PRESS_BUILD_SNAPSHOT === '1',
  PRESS_MEDIA_IMAGE_FIXTURES_DIR: readOptionalString(
    process.env.PRESS_MEDIA_IMAGE_FIXTURES_DIR
  ),
  SIMPLECAST_ACCESS_TOKEN: readOptionalString(
    process.env.SIMPLECAST_ACCESS_TOKEN
  ),
  NEXT_PUBLIC_LOGOS_API_URL: readOptionalString(
    process.env.NEXT_PUBLIC_LOGOS_API_URL
  ),
  NEXT_PUBLIC_HCAPTCHA_SITEKEY: readOptionalString(
    process.env.NEXT_PUBLIC_HCAPTCHA_SITEKEY
  ),
  NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL: readOptionalString(
    process.env.NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL
  ),
  NEXT_PUBLIC_NEWSLETTER_SIGNUP_API_URL: readOptionalString(
    process.env.NEXT_PUBLIC_NEWSLETTER_SIGNUP_API_URL
  ),
  NEXT_PUBLIC_FUNNEL_MANUAL_LOCATION:
    assertOneOf(
      process.env.NEXT_PUBLIC_FUNNEL_MANUAL_LOCATION,
      ['0', '1'] as const,
      'NEXT_PUBLIC_FUNNEL_MANUAL_LOCATION',
      true
    ) === '1',
  ALLOW_CONTENT_FETCH_FAILURE:
    assertOneOf(
      process.env.ALLOW_CONTENT_FETCH_FAILURE,
      ['0', '1'] as const,
      'ALLOW_CONTENT_FETCH_FAILURE',
      true
    ) === '1',
  ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE:
    assertOneOf(
      process.env.ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE,
      ['0', '1'] as const,
      'ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE',
      true
    ) === '1',
  ALLOW_BROADCAST_EVENTS_FETCH_FAILURE:
    assertOneOf(
      process.env.ALLOW_BROADCAST_EVENTS_FETCH_FAILURE,
      ['0', '1'] as const,
      'ALLOW_BROADCAST_EVENTS_FETCH_FAILURE',
      true
    ) === '1',
}
