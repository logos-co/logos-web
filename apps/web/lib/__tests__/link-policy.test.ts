import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import { EXTERNAL_URLS, ROUTES } from '@/constants/routes'
import {
  isBasecampInstallCta,
  resolveBasecampInstallCtaHref,
  resolveBasecampInstallCtaLinkProps,
  resolveBasecampInstallPreferredPlatform,
} from '@/lib/basecamp-release-links'

import buildersHubResources from '../../../../content/builders-hub/resources/en.json' with { type: 'json' }
import buildersHubSettings from '../../../../content/builders-hub/settings/en.json' with { type: 'json' }
import homePage from '../../../../content/pages/en/home.json' with { type: 'json' }
import lambdaPrizeContentPage from '../../../../content/pages/en/lambda-prize.json' with { type: 'json' }
import manifestoContentPage from '../../../../content/pages/en/manifesto.json' with { type: 'json' }
import technologyStackPage from '../../../../content/pages/en/technology-stack.json' with { type: 'json' }
import messages from '../../messages/en.json' with { type: 'json' }
import footer from '../../../../content/site/en/footer.json' with { type: 'json' }
import navigation from '../../../../content/site/en/navigation.json' with { type: 'json' }
import fieldGuideManifest from '../../../../content/field-guide/en/manifest.json' with { type: 'json' }
import basecampRelease from '../data/basecamp-release.snapshot.json' with { type: 'json' }

const repoRoot = join(__dirname, '../../../..')
const webRoot = join(repoRoot, 'apps/web')
const fieldGuideChaptersRoot = join(repoRoot, 'content/field-guide/en/chapters')
const pagesContentRoot = join(repoRoot, 'content/pages/en')
const scannedRoots = ['apps/web', 'content', 'packages/content'].map((root) =>
  join(repoRoot, root)
)
const blockedPatterns = [
  /href=["']#["']/,
  /href:\s*["']#["']/,
  /\?\?\s*["']#["']/,
  /\|\|\s*["']#["']/,
  /https:\/\/forum\.vac\.dev/,
  /https:\/\/logos\.co\/app/,
  /https:\/\/logos\.co\/office-hours/,
  /https:\/\/github\.com\/logos-co\/boilerplates/,
]
const blockedPressResolver = ['resolve', 'Press', 'List'].join('')
const skippedDirectories = new Set(['.next', 'node_modules', 'out'])
// A copy of the blog CMS content: its links are edited in Strapi, not here.
const skippedFiles = new Set([
  join(repoRoot, 'apps/web/lib/data/press.snapshot.json'),
])
const repoPressArticlePaths = [
  'content/press',
  'packages/content/src/loaders/press.ts',
  'packages/content/src/schemas/press.ts',
].map((path) => join(repoRoot, path))
const jobsHref = 'https://free.technology/jobs'
const discordHref = 'https://discord.gg/Ykv4eZyHUJ'
const onboardingCalendarHref = 'https://cal.com/team/logos-onboarding/intro'
const logosDocsHref = 'https://docs.logos.co/'
const communityIdeasHref = 'https://github.com/logos-co/ideas'
const livingWithinTruthHref = 'https://www.youtube.com/watch?v=xy4uK20lFBQ'
const logosGenealogyHref = '/media/article/a-genealogy-of-logos'
const basecampReleaseHref =
  'https://github.com/logos-co/logos-basecamp/releases/latest'
const basecampLinuxArm64DownloadHref = basecampRelease.downloads.linuxArm64
const basecampLinuxX64DownloadHref = basecampRelease.downloads.linuxX64
const basecampMacArm64DownloadHref = basecampRelease.downloads.macArm64
const basecampWindowsX64DownloadHref = basecampRelease.downloads.windowsX64
const runNodeCliDocsHref = 'https://docs.logos.co/'
const docsLabels = new Set(['docs', 'documentation', 'view the docs'])
const routeUsageAllowlist = new Set([
  'apps/web/app/[locale]/work-with-us/page.tsx',
  'apps/web/app/sitemap.ts',
  'apps/web/constants/routes.ts',
  'apps/web/lib/__tests__/link-policy.test.ts',
])

const collectDocsLinks = (
  value: unknown
): Array<{ label: string; href: string }> => {
  if (Array.isArray(value)) {
    return value.flatMap(collectDocsLinks)
  }

  if (!value || typeof value !== 'object') return []

  const record = value as Record<string, unknown>
  const docsText =
    typeof record.label === 'string' &&
    docsLabels.has(record.label.toLowerCase())
      ? record.label
      : typeof record.title === 'string' &&
          docsLabels.has(record.title.toLowerCase())
        ? record.title
        : null
  const ownLink =
    docsText && typeof record.href === 'string'
      ? [{ label: docsText, href: record.href }]
      : []

  return ownLink.concat(
    Object.values(record).flatMap((child) => collectDocsLinks(child))
  )
}

const collectTextFiles = (dir: string): string[] => {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    const stat = statSync(path)
    if (stat.isDirectory()) {
      return skippedDirectories.has(entry) ? [] : collectTextFiles(path)
    }
    if (!/\.(json|ts|tsx)$/.test(path) || skippedFiles.has(path)) return []
    return [path]
  })
}

const collectMarkdownLinks = (text: string): string[] =>
  Array.from(text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g), (match) => match[1])

const collectBuilderHubHrefOffenders = (
  value: unknown,
  path: string
): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap((child, index) =>
      collectBuilderHubHrefOffenders(child, `${path}[${index}]`)
    )
  }

  if (!value || typeof value !== 'object') return []

  const record = value as Record<string, unknown>
  const href = typeof record.href === 'string' ? record.href : null
  const ownOffender =
    href !== null &&
    (href === ROUTES.buildersHub || href.startsWith(`${ROUTES.buildersHub}#`))
      ? [`${path} links to ${href}`]
      : []

  return ownOffender.concat(
    Object.entries(record).flatMap(([key, child]) =>
      collectBuilderHubHrefOffenders(child, `${path}.${key}`)
    )
  )
}

describe('link policy', () => {
  it('routes Research navigation cards to the Research page', () => {
    // Labels are copy and can change; assert on the route the card links to.
    const allCards = navigation.menuPanels.flatMap(
      (panel) => panel.cardSections?.flatMap((section) => section.cards) ?? []
    )

    expect(ROUTES.research).toBe('/research')
    expect(allCards.some((card) => card.href === ROUTES.research)).toBe(true)
  })

  it('lists the core Research panel resources links', () => {
    const researchPanel = navigation.menuPanels.find(
      (panel) => panel.label === 'Research'
    )
    const resourcesSection = researchPanel?.textSections?.find(
      (section) => section.label === 'Resources'
    )

    // Labels/links here are copy and can change (e.g. Book may come and go);
    // assert the stable core links are present rather than pinning the exact list.
    expect(resourcesSection?.links).toEqual(
      expect.arrayContaining([
        { label: 'Specs / RFC', href: 'https://lip.logos.co/' },
        {
          label: 'Research Forum',
          href: 'https://forum.research.logos.co/',
        },
      ])
    )
  })

  it('routes the Builders Hub RFP programme panel to the RFP listing', () => {
    expect(buildersHubSettings.programs?.rfpsHref).toBe(ROUTES.rfps)
  })

  it('routes the Basecamp prepare cards to their external resources', () => {
    const prepareCtas =
      buildersHubSettings.prepare?.cards.flatMap((card) => card.ctas) ?? []

    expect(prepareCtas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          href: basecampReleaseHref,
          external: true,
        }),
        expect.objectContaining({
          href: runNodeCliDocsHref,
          external: true,
        }),
      ])
    )
  })

  it('routes public page CTAs to Get Started instead of Builders Hub', () => {
    const offenders = readdirSync(pagesContentRoot)
      .filter((entry) => entry.endsWith('.json'))
      .flatMap((entry) => {
        const path = join(pagesContentRoot, entry)
        const content = JSON.parse(readFileSync(path, 'utf8')) as unknown

        return collectBuilderHubHrefOffenders(content, relative(repoRoot, path))
      })

    expect(offenders).toEqual([])
  })

  it('does not route public app CTAs to Builders Hub', () => {
    const allowedRouteOwners = [
      'app/[locale]/builders-hub/',
      'app/[locale]/rfp/',
      'components/sections/builders-hub/',
      'app/sitemap.ts',
      'constants/routes.ts',
      'lib/__tests__/',
      'scripts/static-export-smoke.ts',
      'test/',
    ]
    const offenders = collectTextFiles(webRoot).flatMap((file) => {
      const relativePath = relative(webRoot, file)
      if (allowedRouteOwners.some((owner) => relativePath.includes(owner))) {
        return []
      }

      const text = readFileSync(file, 'utf8')
      return text.includes('ROUTES.buildersHub')
        ? [`${relative(repoRoot, file)} uses ROUTES.buildersHub`]
        : []
    })

    expect(offenders).toEqual([])
  })

  it('routes the Lambda Prize Discord CTA to the shared Discord link', () => {
    const lambdaPrizeSection = lambdaPrizeContentPage.sections[0] as {
      hero: { secondaryCta: { href: string } }
      finalCta: { secondaryCta: { href: string } }
    }
    const footerDiscordLink = footer.socialLinks.find(
      (link) => link.label === 'Discord'
    )

    expect(EXTERNAL_URLS.discord).toBe(discordHref)
    expect(footerDiscordLink).toEqual(
      expect.objectContaining({
        href: discordHref,
        external: true,
      })
    )
    expect(lambdaPrizeSection.hero.secondaryCta.href).toBe(discordHref)
    expect(lambdaPrizeSection.finalCta.secondaryCta.href).toBe(discordHref)
  })

  it('routes homepage builder support cards to their external repositories', () => {
    const startBuildingSection = readFileSync(
      join(webRoot, 'components/sections/home/start-building-section.tsx'),
      'utf8'
    )

    expect(EXTERNAL_URLS.communityIdeas).toBe(communityIdeasHref)
    expect(EXTERNAL_URLS.docs).toBe(logosDocsHref)
    expect(startBuildingSection).toContain('EXTERNAL_URLS.communityIdeas')
    expect(startBuildingSection).toContain('EXTERNAL_URLS.docs')
    expect(startBuildingSection).not.toContain(
      "{ title: t('ideas'), href: ROUTES.ideas"
    )
  })

  it('routes the homepage Use Cases text CTA to the PriFi page', () => {
    const useCasesSection = readFileSync(
      join(webRoot, 'components/sections/home/use-cases-section.tsx'),
      'utf8'
    )

    const useCasesContentSection = homePage.sections.find(
      (section) => section.key === 'home.useCases'
    ) as { thesisCta: string } | undefined
    expect(useCasesContentSection).toBeDefined()

    expect(ROUTES.prifi).toBe('/prifi')
    expect(useCasesContentSection?.thesisCta).toBe(
      'Read the Logos PriFi Thesis'
    )
    expect(useCasesSection).toContain('href={ROUTES.prifi}')
    expect(useCasesSection).not.toContain('ROUTES.lambdaPrize')
  })

  it('routes manifesto related reading links to their target pages', () => {
    const manifestoPage = readFileSync(
      join(webRoot, 'app/[locale]/manifesto/page.tsx'),
      'utf8'
    )

    expect(ROUTES.book).toBe('/book')
    expect(EXTERNAL_URLS.livingWithinTruth).toBe(livingWithinTruthHref)
    expect(EXTERNAL_URLS.logosGenealogyArticle).toBe(logosGenealogyHref)
    const manifestoSection = manifestoContentPage.sections[0] as {
      more?: string[]
    }
    expect(manifestoSection.more).toEqual([
      'Farewell to Westphalia',
      'Living Within the Truth | Parallel Society',
      'From Offline to Online Piracy: A Genealogy of Logos',
    ])
    expect(manifestoPage).toContain('ROUTES.book')
    expect(manifestoPage).toContain('EXTERNAL_URLS.livingWithinTruth')
    expect(manifestoPage).toContain('EXTERNAL_URLS.logosGenealogyArticle')
    expect(manifestoPage).toContain('href={item.href}')
    expect(manifestoPage).toContain('underline')
  })

  it('routes the Logos Media navigation card to Blog', () => {
    // Section and card labels are copy; assert a navigation card links to Blog.
    const allCards = navigation.menuPanels.flatMap(
      (panel) => panel.cardSections?.flatMap((section) => section.cards) ?? []
    )

    expect(allCards.some((card) => card.href === ROUTES.media)).toBe(true)
  })

  it('routes the Past Present Future navigation card to the campaign', () => {
    const explorePanel = navigation.menuPanels.find(
      (panel) => panel.label === 'Explore'
    )
    const aboutCards = explorePanel?.cardSections?.find(
      (section) => section.label === 'About'
    )?.cards

    expect(ROUTES.pastPresentFuture).toBe('/past-present-future')
    expect(aboutCards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: ROUTES.pastPresentFuture }),
      ])
    )
  })

  it('does not ship placeholder or known-broken links', () => {
    const offenders = scannedRoots.flatMap(collectTextFiles).flatMap((file) => {
      const text = readFileSync(file, 'utf8')
      return blockedPatterns
        .filter((pattern) => pattern.test(text))
        .map((pattern) => `${relative(repoRoot, file)} matched ${pattern}`)
    })

    expect(offenders).toEqual([])
  })

  it('does not link to the removed general FAQ route', () => {
    const offenders = scannedRoots.flatMap(collectTextFiles).flatMap((file) => {
      const text = readFileSync(file, 'utf8')
      const relativePath = relative(repoRoot, file)
      const matches = [
        ...text.matchAll(/\bROUTES\.faq\b/g),
        ...text.matchAll(/["']\/faq["']/g),
      ]

      return matches.map((match) => `${relativePath}:${match.index}`)
    })

    expect(offenders).toEqual([])
  })

  it('routes Field Guide chapter links through served routes', () => {
    const chapterSlugs = new Set(
      fieldGuideManifest.sections.flatMap((section) =>
        section.items.map((item) => item.slug)
      )
    )
    const offenders = readdirSync(fieldGuideChaptersRoot)
      .filter((entry) => entry.endsWith('.md'))
      .flatMap((entry) => {
        const path = join(fieldGuideChaptersRoot, entry)
        const text = readFileSync(path, 'utf8')
        return collectMarkdownLinks(text).flatMap((href) => {
          if (/\.html(?:[?#]|$)/i.test(href)) {
            return [`${relative(repoRoot, path)} uses stale href ${href}`]
          }

          if (!href.startsWith(ROUTES.fieldGuide)) return []

          const slug = href.replace(`${ROUTES.fieldGuide}/`, '')
          return chapterSlugs.has(slug)
            ? []
            : [`${relative(repoRoot, path)} links to unknown chapter ${href}`]
        })
      })

    expect(offenders).toEqual([])
    expect(
      readFileSync(join(fieldGuideChaptersRoot, 'index.md'), 'utf8')
    ).toContain('[The Full System](/field-guide/the-full-system)')
  })

  it('routes jobs CTAs to the IFT jobs board as external links', () => {
    // Labels are copy; assert each surface links to the jobs board by href.
    expect(footer.mainLinks).toContainEqual(
      expect.objectContaining({
        href: jobsHref,
        external: true,
      })
    )

    const allNavLinks = navigation.menuPanels.flatMap(
      (panel) => panel.textSections?.flatMap((section) => section.links) ?? []
    )

    expect(allNavLinks.some((link) => link.href === jobsHref)).toBe(true)

    const overviewCtas = buildersHubSettings.overviewLinks.map(
      (link) => link.primaryCta
    )

    expect(overviewCtas).toContainEqual(
      expect.objectContaining({
        href: jobsHref,
        external: true,
      })
    )
  })

  it('routes the Builders Hub onboarding support CTA to the calendar', () => {
    // Card title is copy; assert a support CTA links to the calendar by href.
    const supportCtas = buildersHubSettings.support.cards.map(
      (card) => card.cta
    )

    expect(supportCtas).toContainEqual(
      expect.objectContaining({
        href: onboardingCalendarHref,
        external: true,
      })
    )
  })

  it('routes Docs and Documentation links to the Logos docs site', () => {
    const contentDocsLinks = [
      footer,
      navigation,
      buildersHubResources,
      buildersHubSettings,
      ...readdirSync(join(repoRoot, 'content/pages/en'))
        .filter((entry) => entry.endsWith('.json'))
        .map((entry) =>
          JSON.parse(
            readFileSync(join(repoRoot, 'content/pages/en', entry), 'utf8')
          )
        ),
    ].flatMap(collectDocsLinks)

    expect(EXTERNAL_URLS.docs).toBe(logosDocsHref)
    expect(contentDocsLinks.length).toBeGreaterThan(0)
    for (const link of contentDocsLinks) {
      expect(link.href).toMatch(/^https:\/\/docs\.logos\.co(\/|$)/)
    }
  })

  it.each(['', '-blockchain', '-messaging', '-networking', '-storage'])(
    'routes the Install Testnet CTA on technology-stack%s to Basecamp',
    (suffix) => {
      const page = JSON.parse(
        readFileSync(
          join(pagesContentRoot, `technology-stack${suffix}.json`),
          'utf8'
        )
      ) as {
        sections: Array<{
          componentType: string
          status?: { cta?: { label: string; href: string; external?: boolean } }
        }>
      }
      const cta = page.sections.find(
        (section) => section.componentType === 'hero'
      )?.status?.cta

      expect(cta).toMatchObject({
        label: 'Install Testnet',
        href: ROUTES.basecamp,
      })
      expect(cta?.external).toBeUndefined()
    }
  )

  it('routes Basecamp install CTAs through the platform resolver', () => {
    const technologyStackAppInstall = technologyStackPage.sections.find(
      (section) => section.key === 'techStack.appInstall'
    ) as { primaryCta?: { href: string; external?: boolean } } | undefined

    expect(EXTERNAL_URLS.basecampRelease).toBe(basecampReleaseHref)
    expect(EXTERNAL_URLS.basecampLinuxArm64Download).toBe(
      basecampLinuxArm64DownloadHref
    )
    expect(EXTERNAL_URLS.basecampLinuxX64Download).toBe(
      basecampLinuxX64DownloadHref
    )
    expect(EXTERNAL_URLS.basecampMacArm64Download).toBe(
      basecampMacArm64DownloadHref
    )
    expect(EXTERNAL_URLS.basecampWindowsX64Download).toBe(
      basecampWindowsX64DownloadHref
    )
    expect(technologyStackAppInstall?.primaryCta).toEqual(
      expect.objectContaining({
        href: basecampReleaseHref,
        external: true,
      })
    )

    expect(
      resolveBasecampInstallCtaHref({
        label: 'Install',
        href: ROUTES.basecamp,
        iconOverride: 'download',
      })
    ).toBe(basecampReleaseHref)
    expect(
      resolveBasecampInstallCtaHref({
        label: 'Install Testnet v0.2',
        href: ROUTES.getStarted,
        iconOverride: 'download',
      })
    ).toBe(basecampReleaseHref)
    expect(
      resolveBasecampInstallCtaHref({
        label: 'Install Linux',
        href: ROUTES.getStarted,
        iconOverride: 'download',
      })
    ).toBe(basecampReleaseHref)
    expect(
      resolveBasecampInstallCtaHref({
        label: 'Install Mac',
        href: ROUTES.getStarted,
        iconOverride: 'download',
      })
    ).toBe(basecampReleaseHref)
    expect(
      resolveBasecampInstallPreferredPlatform({
        label: 'Install Linux',
        href: ROUTES.getStarted,
      })
    ).toBe('linux')
    expect(
      resolveBasecampInstallPreferredPlatform({
        label: 'Install Macos',
        href: ROUTES.getStarted,
      })
    ).toBe('macos')
    expect(
      resolveBasecampInstallPreferredPlatform({
        label: 'Install macOS (Silicon)',
        href: ROUTES.getStarted,
      })
    ).toBe('macos')
    expect(
      resolveBasecampInstallPreferredPlatform({
        label: 'macOS (Apple silicon)',
        href: basecampReleaseHref,
      })
    ).toBe('macos')
    expect(
      resolveBasecampInstallPreferredPlatform({
        label: 'Windows',
        href: basecampReleaseHref,
      })
    ).toBe('windows')
    expect(
      isBasecampInstallCta({
        label: 'Download →',
        href: basecampReleaseHref,
        iconOverride: 'download',
      })
    ).toBe(true)
    expect(
      isBasecampInstallCta({
        label: 'Install',
        href: ROUTES.basecamp,
        iconOverride: 'download',
      })
    ).toBe(true)
    expect(
      resolveBasecampInstallCtaLinkProps({
        label: 'Install',
        href: ROUTES.basecamp,
        iconOverride: 'download',
      })
    ).toEqual({
      href: basecampReleaseHref,
      target: '_blank',
      rel: 'noopener noreferrer',
    })
  })

  it('detects Basecamp release installs without relying on a download icon', () => {
    expect(
      isBasecampInstallCta({
        label: 'Install Basecamp',
        href: basecampReleaseHref,
        external: true,
      })
    ).toBe(true)
    expect(
      isBasecampInstallCta({
        label: 'All downloads',
        href: basecampReleaseHref,
        external: true,
      })
    ).toBe(false)
    expect(
      isBasecampInstallCta({ label: 'Install Basecamp', href: ROUTES.basecamp })
    ).toBe(false)
  })

  it('does not resolve stale repo press fixtures in public web surfaces', () => {
    const offenders = collectTextFiles(webRoot).flatMap((file) => {
      const text = readFileSync(file, 'utf8')
      return text.includes(blockedPressResolver)
        ? [`${relative(repoRoot, file)} resolved repo press fixtures`]
        : []
    })

    expect(offenders).toEqual([])
  })

  it('does not keep repo-owned Press article fixtures or loaders', () => {
    const existingPaths = repoPressArticlePaths
      .filter((path) => existsSync(path))
      .map((path) => relative(repoRoot, path))

    expect(existingPaths).toEqual([])
  })
})
