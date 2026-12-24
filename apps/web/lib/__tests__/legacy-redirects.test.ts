import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Metadata } from 'next'
import { describe, expect, it, vi } from 'vitest'

import siteConfig from '@/constants/site-config'

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))
// One stub borrows `generateStaticParams` from the page it points at, which
// pulls in the app's navigation; nothing here renders a link.
vi.mock('@/i18n/navigation', () => ({ Link: () => null }))

interface RedirectStubModule {
  generateMetadata: (props: {
    params: Promise<Record<string, string>>
  }) => Promise<Metadata>
}

interface VercelRedirect {
  source: string
  destination: string
  permanent?: boolean
}

const APP_DIR = join(process.cwd(), 'app', '[locale]')

const vercelRedirects: VercelRedirect[] = JSON.parse(
  readFileSync(join(process.cwd(), 'vercel.json'), 'utf8')
).redirects

const pageFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return pageFiles(path)
    return entry.name === 'page.tsx' ? [path] : []
  })

/** `app/[locale]/podcasts/[showSlug]/page.tsx` is the route `/podcasts/:showSlug`. */
const toRoutePattern = (file: string): string =>
  file
    .slice(APP_DIR.length, -'/page.tsx'.length)
    .replace(/\[([^\]]+)\]/g, ':$1')

const redirectStubFiles = pageFiles(APP_DIR).filter((file) =>
  readFileSync(file, 'utf8').includes('<StaticRedirect')
)
const redirectStubRoutes = redirectStubFiles.map(toRoutePattern).sort()

/** `/media/article/:slug` is served by `app/[locale]/media/article/[slug]`. */
const pageExistsFor = (destination: string): boolean =>
  existsSync(
    join(APP_DIR, destination.replace(/:([A-Za-z]+)/g, '[$1]'), 'page.tsx')
  )

/**
 * Where a stub sends the browser, as a pattern. The stub declares its target
 * as its canonical URL, so asking for the route `:slug` gives the pattern.
 */
async function stubTarget(file: string): Promise<string> {
  const route = toRoutePattern(file)
  const params = Object.fromEntries(
    [...route.matchAll(/:([A-Za-z]+)/g)].map(([token, name = '']) => [
      name,
      token,
    ])
  )
  const stub: RedirectStubModule = await import(/* @vite-ignore */ file)
  const metadata = await stub.generateMetadata({
    params: Promise.resolve({ locale: 'en', ...params }),
  })
  const canonical = String(metadata.alternates?.canonical)

  return canonical.replace(siteConfig.url.replace(/\/+$/, ''), '') || '/'
}

describe('legacy redirects', () => {
  it('finds the redirect stubs', () => {
    expect(redirectStubRoutes).toContain('/article/:slug')
  })

  // The stubs answer 200 and redirect in the browser. On Vercel the same
  // routes are redirected at the edge, so the two lists have to match.
  it('gives every redirect stub a permanent redirect on Vercel', () => {
    expect(vercelRedirects.map((redirect) => redirect.source).sort()).toEqual(
      redirectStubRoutes
    )
    expect(vercelRedirects.every((redirect) => redirect.permanent)).toBe(true)
  })

  it('sends each route where its stub sends the browser', async () => {
    const stubTargets = await Promise.all(
      redirectStubFiles.map(async (file) => ({
        source: toRoutePattern(file),
        destination: await stubTarget(file),
      }))
    )
    const byVercel = vercelRedirects.map(({ source, destination }) => ({
      source,
      destination,
    }))
    const bySource = (a: { source: string }, b: { source: string }) =>
      a.source.localeCompare(b.source)

    expect(byVercel.toSorted(bySource)).toEqual(stubTargets.toSorted(bySource))
  }, 60_000)

  it('points every redirect at a page that exists', () => {
    const mismatched = vercelRedirects.filter(
      ({ destination }) => !pageExistsFor(destination)
    )

    expect(mismatched).toEqual([])
  })

  it('never redirects to another redirect', () => {
    const sources = new Set(vercelRedirects.map((redirect) => redirect.source))

    expect(
      vercelRedirects.filter((redirect) => sources.has(redirect.destination))
    ).toEqual([])
  })
})
