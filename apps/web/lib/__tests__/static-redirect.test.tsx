import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { renderToStaticMarkup } from 'react-dom/server'

import { afterEach, describe, expect, test, vi } from 'vitest'

// vitest resolves `next-intl/server` to its client build, where
// `getTranslations` throws. These cases assert the robots and canonical
// envelope, not the copy, so a pass-through translator is enough.
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))

const originalEnv = { ...process.env }

const loadStaticRedirect = async (apiMode: string | undefined) => {
  vi.resetModules()
  process.env = { ...originalEnv }
  if (apiMode === undefined) {
    delete process.env.NEXT_PUBLIC_API_MODE
  } else {
    process.env.NEXT_PUBLIC_API_MODE = apiMode
  }
  return import('../static-redirect')
}

afterEach(() => {
  vi.resetModules()
  process.env = { ...originalEnv }
})

/** Every page that redirects instead of rendering content of its own. */
const REDIRECT_PAGES = [
  'articles',
  'brand-kit',
  'circles',
  'contact',
  'farewell-to-westphalia',
  'logos-node-referral-programme',
  'podcast',
  'podcasts',
  'search',
  'tech-stack',
  'testnet-v01-faqs',
] as const

const readPage = (route: string) =>
  readFileSync(
    fileURLToPath(
      new URL(`../../app/[locale]/${route}/page.tsx`, import.meta.url)
    ),
    { encoding: 'utf8' }
  )

describe('static redirect metadata', () => {
  test('preserves listing filters and detail anchors when requested', async () => {
    const { StaticRedirect } = await loadStaticRedirect('production')
    for (const target of [
      '/rfp',
      '/rfp/curated-lending-vaults',
      '/node-programme',
    ]) {
      const html = renderToStaticMarkup(
        await StaticRedirect({
          target,
          locale: 'en',
          preserveSearchAndHash: true,
        })
      )
      const replace = vi.fn()
      const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
      expect(script).toBeDefined()
      runInNewContext(script!, {
        window: {
          location: {
            replace,
            search: '?filter=open&page=2',
            hash: '#overview',
          },
        },
      })
      expect(replace).toHaveBeenCalledWith(
        `${target}?filter=open&page=2#overview`
      )
      expect(html).toContain(`content="0; url=${target}"`)
      expect(html).toContain(`href="${target}"`)
    }
  })

  test('keeps existing redirect behaviour without the preservation option', async () => {
    const { StaticRedirect } = await loadStaticRedirect('production')
    const html = renderToStaticMarkup(
      await StaticRedirect({ target: '/book', locale: 'en' })
    )
    const replace = vi.fn()
    runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1]!, {
      window: { location: { replace, search: '?old=true', hash: '#old' } },
    })
    expect(replace).toHaveBeenCalledWith('/book')
  })

  test('cannot close the inline script from the target', async () => {
    const { StaticRedirect } = await loadStaticRedirect('production')
    const target = '/x</script><script>alert(1)</script>'
    const html = renderToStaticMarkup(
      await StaticRedirect({ target, locale: 'en' })
    )
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    expect(scripts).toHaveLength(1)
    const replace = vi.fn()
    runInNewContext(scripts[0]![1]!, {
      window: { location: { replace, search: '', hash: '' } },
    })
    expect(replace).toHaveBeenCalledWith(target)
  })

  test('never marks a redirect source noindex in production', async () => {
    const { createRedirectMetadata } = await loadStaticRedirect('production')

    // Regression guard for the /farewell-to-westphalia incident: the stub
    // carried `noindex, nofollow`, so Google filed it under "Excluded by
    // 'noindex' tag" instead of "Page with redirect" and never forwarded its
    // ranking signals to /book — while the URL was still drawing clicks at
    // position 2.1.
    const metadata = await createRedirectMetadata('/book')({
      params: Promise.resolve({ locale: 'en' }),
    })
    expect(metadata.robots).toEqual({ index: true, follow: true })
  })

  test('keeps staging deploys out of the index', async () => {
    const { createRedirectMetadata } = await loadStaticRedirect('staging')

    const metadata = await createRedirectMetadata('/book')({
      params: Promise.resolve({ locale: 'en' }),
    })
    expect(metadata.robots).toEqual({ index: false, follow: true })
  })

  test('points the canonical at the destination, not the source', async () => {
    const { createRedirectMetadata } = await loadStaticRedirect('production')

    const metadata = await createRedirectMetadata('/book')({
      params: Promise.resolve({ locale: 'en' }),
    })
    expect(metadata.alternates?.canonical).toMatch(/\/book$/)
  })
})

describe('static redirect pages', () => {
  test.each(REDIRECT_PAGES)(
    '/%s redirects through the shared helper',
    (route) => {
      const source = readPage(route)

      expect(source).toContain("from '@/lib/static-redirect'")
      expect(source).toContain(
        'export const generateMetadata = createRedirectMetadata(TARGET)'
      )
      expect(source).toContain('StaticRedirect')
    }
  )

  test.each(REDIRECT_PAGES)(
    '/%s declares no robots rules of its own',
    (route) => {
      // The helper owns the robots envelope; a page overriding it locally is how
      // the noindex regression happened in the first place.
      expect(readPage(route)).not.toContain('robots')
    }
  )

  test.each(REDIRECT_PAGES)(
    '/%s does not use redirect() from next/navigation',
    (route) => {
      // `redirect()` needs a server. Under `output: "export"` it builds a bare
      // 200 with no title, canonical or body — which is what /contact and
      // /circles were shipping.
      expect(readPage(route)).not.toContain("from 'next/navigation'")
    }
  )

  test('every redirect source stays out of the sitemap', () => {
    // Comments are stripped first: sitemap.ts documents *why* /contact is
    // excluded, and that prose would otherwise read as an entry.
    const sitemap = readFileSync(
      fileURLToPath(new URL('../../app/sitemap.ts', import.meta.url)),
      { encoding: 'utf8' }
    )
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')

    for (const route of REDIRECT_PAGES) {
      expect(sitemap).not.toContain(`/${route}`)
    }
    expect(sitemap).not.toContain('ROUTES.contact')
  })

  test('covers every redirect page that exists on disk', () => {
    const routes = readdirSync(
      fileURLToPath(new URL('../../app/[locale]', import.meta.url)),
      { withFileTypes: true }
    )
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => {
        try {
          return readPage(name).includes('@/lib/static-redirect')
        } catch {
          return false
        }
      })

    expect(routes.sort()).toEqual([...REDIRECT_PAGES].sort())
  })
})
