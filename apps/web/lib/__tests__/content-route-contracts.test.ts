import {
  getCircleInitiatives,
  getCirclesSettings,
  getPageCopy,
} from '@repo/content/loaders'
import { describe, expect, test } from 'vitest'

import { EXTERNAL_URLS, ROUTES } from '@/constants/routes'
import { createPageMetadata } from '@/lib/page-metadata'
import { createSectionFinder } from '@/lib/page-sections'

const locale = 'en'

type SectionContract = {
  componentType: string
  key: string
}

type PageContract = {
  route: string
  name: string
  sections: SectionContract[]
}

const contracts: PageContract[] = [
  {
    route: ROUTES.home,
    name: 'home',
    sections: [
      { componentType: 'hero', key: 'home.atf' },
      { componentType: 'homeSocialProof', key: 'home.socialProof' },
      { componentType: 'homeChoosePath', key: 'home.paths' },
      { componentType: 'homeAbout', key: 'home.about' },
      { componentType: 'homeDecide', key: 'home.decide' },
      { componentType: 'homePrifi', key: 'home.prifi' },
      { componentType: 'homeUseCases', key: 'home.useCases' },
      { componentType: 'homeBuilderPortal', key: 'home.builderPortal' },
      { componentType: 'techStackOverview', key: 'home.techStack' },
      { componentType: 'homeStartBuilding', key: 'home.startBuilding' },
      { componentType: 'relatedArticles', key: 'home.blog' },
    ],
  },
  {
    route: ROUTES.technologyStack,
    name: 'technology-stack',
    sections: [
      { componentType: 'hero', key: 'techStack.hero' },
      { componentType: 'techStackOverview', key: 'techStack.overview' },
      { componentType: 'giantSwitch', key: 'techStack.appInstall' },
      { componentType: 'featuredText', key: 'techStack.modular' },
      { componentType: 'cardGrid', key: 'techStack.useCases' },
    ],
  },
  {
    route: ROUTES.roadmap,
    name: 'roadmap',
    sections: [{ componentType: 'roadmapCopy', key: 'roadmap.copy' }],
  },
  {
    route: ROUTES.blockchain,
    name: 'blockchain',
    sections: [
      { componentType: 'hero', key: 'blockchain.hero' },
      { componentType: 'ctaPanel', key: 'blockchain.privacy' },
      { componentType: 'cardGrid', key: 'blockchain.cryptarchia' },
      { componentType: 'cardGrid', key: 'blockchain.builderCta' },
      { componentType: 'relatedArticles', key: 'blockchain.relatedArticles' },
    ],
  },
  {
    route: ROUTES.networking,
    name: 'networking',
    sections: [
      { componentType: 'hero', key: 'networking.hero' },
      { componentType: 'ctaPanel', key: 'networking.intro' },
      { componentType: 'cardGrid', key: 'networking.features' },
      { componentType: 'cardGrid', key: 'networking.builderCta' },
      { componentType: 'relatedArticles', key: 'networking.relatedArticles' },
    ],
  },
  {
    route: ROUTES.messaging,
    name: 'messaging',
    sections: [
      { componentType: 'hero', key: 'messaging.hero' },
      { componentType: 'ctaPanel', key: 'messaging.privacy' },
      { componentType: 'ctaPanel', key: 'messaging.lmn' },
      { componentType: 'cardGrid', key: 'messaging.caseStudies' },
      { componentType: 'cardGrid', key: 'messaging.builderCta' },
      { componentType: 'relatedArticles', key: 'messaging.relatedArticles' },
    ],
  },
  {
    route: ROUTES.storage,
    name: 'storage',
    sections: [
      { componentType: 'hero', key: 'storage.hero' },
      { componentType: 'ctaPanel', key: 'storage.main' },
      { componentType: 'cardGrid', key: 'storage.builderCta' },
      { componentType: 'relatedArticles', key: 'storage.relatedArticles' },
    ],
  },
  {
    route: ROUTES.getStarted,
    name: 'get-started',
    sections: [{ componentType: 'getStartedCopy', key: 'getStarted.copy' }],
  },
  {
    route: ROUTES.movement,
    name: 'movement',
    sections: [{ componentType: 'movementCopy', key: 'movement.copy' }],
  },
  {
    route: ROUTES.research,
    name: 'research',
    sections: [{ componentType: 'researchCopy', key: 'research.copy' }],
  },
  {
    route: ROUTES.book,
    name: 'book',
    sections: [{ componentType: 'bookCopy', key: 'book.copy' }],
  },
  {
    route: ROUTES.nodeProgramme,
    name: 'node-programme',
    sections: [
      {
        componentType: 'nodeReferralProgrammeCopy',
        key: 'nodeReferralProgramme.copy',
      },
    ],
  },
  {
    route: ROUTES.lambdaPrize,
    name: 'lambda-prize',
    sections: [{ componentType: 'lambdaPrizeCopy', key: 'lambdaPrize.copy' }],
  },
  {
    route: ROUTES.manifesto,
    name: 'manifesto',
    sections: [{ componentType: 'manifestoCopy', key: 'manifesto.copy' }],
  },
  {
    route: ROUTES.media,
    name: 'media',
    sections: [{ componentType: 'mediaCopy', key: 'media.copy' }],
  },
  {
    route: ROUTES.articles,
    name: 'media-articles',
    sections: [],
  },
  {
    route: ROUTES.mediaPodcasts,
    name: 'media-podcasts',
    sections: [{ componentType: 'podcastCopy', key: 'podcast.copy' }],
  },
  {
    route: ROUTES.mediaCalendar,
    name: 'media-calendar',
    sections: [
      { componentType: 'mediaCalendarCopy', key: 'mediaCalendar.copy' },
    ],
  },
  {
    route: ROUTES.logosBroadcastNetwork,
    name: 'logos-broadcast-network',
    sections: [
      { componentType: 'broadcastCopy', key: 'logosBroadcastNetwork.copy' },
    ],
  },
  {
    route: ROUTES.activistBuilder,
    name: 'activist-builder',
    sections: [
      { componentType: 'activistBuilderCopy', key: 'activistBuilder.copy' },
    ],
  },
  {
    route: ROUTES.activistLeaderSteward,
    name: 'activist-leader-steward',
    sections: [
      {
        componentType: 'activistLeaderStewardCopy',
        key: 'activistLeaderSteward.copy',
      },
    ],
  },
  {
    route: ROUTES.coalitionPartner,
    name: 'coalition-partner',
    sections: [
      { componentType: 'coalitionPartnerCopy', key: 'coalitionPartner.copy' },
    ],
  },
  {
    route: ROUTES.designGuide,
    name: 'design-guide',
    sections: [{ componentType: 'designGuideCopy', key: 'designGuide.copy' }],
  },
]

describe('content-backed web route contracts', () => {
  test('circles map exposes external attribution copy outside the map frame', async () => {
    const settings = await getCirclesSettings(locale)

    expect(settings.map.attribution).toEqual({
      label: 'Map tiles by Esri and',
      linkLabel: 'OpenStreetMap contributors',
      href: 'https://www.openstreetmap.org/copyright',
    })
  })

  test('movement page initiative cards use the current winnable issues', async () => {
    const initiatives = await getCircleInitiatives({
      locale,
      status: 'published',
    })

    expect(
      initiatives.slice(0, 3).map((initiative) => ({
        locationLabel: initiative.locationLabel,
        title: initiative.title,
        description: initiative.description,
        href: initiative.href,
      }))
    ).toEqual([
      {
        locationLabel: 'Los Angeles, California',
        title: 'Logos-powered Nextdoor app',
        description:
          "Build a neighbourhood-scale messaging surface that doesn't sell its members to advertisers. The LA Circle is prototyping a Nextdoor-style app on top of Waku and Codex with strict membership scoping per block.",
        href: 'https://circles.logos.co/readme/about-logos-circles/winnable-issues-from-circles#los-angeles-usa',
      },
      {
        locationLabel: 'Benin',
        title: 'Social-DeFi fundraising',
        description:
          'Build a "Social DeFi" platform that combines the engagement of social media with a regenerative financial engine. FundBrave replaces traditional donations with a high-yield fundraising model for community action.',
        href: 'https://circles.logos.co/readme/about-logos-circles/winnable-issues-from-circles#benin-nigeria',
      },
      {
        locationLabel: 'London',
        title: 'Digital IDs knowledge hub',
        description:
          'Build a clear, accessible information hub to help UK citizens understand digital IDs, the risks, benefits, and alternatives, without government or media spin. The hub will include articles, explainers, videos, and translatable content for local organisers.',
        href: 'https://circles.logos.co/readme/about-logos-circles/winnable-issues-from-circles#london-united-kingdom',
      },
    ])
  })

  test('movement page builder highlight uses the Benin fundraising issue', async () => {
    const page = await getPageCopy(ROUTES.movement, locale)
    const findSection = createSectionFinder('movement')
    const section = findSection<{
      componentType: string
      key: string
      builder: { feature: unknown; details: unknown }
    }>(page.sections, 'movementCopy', 'movement.copy')
    const { builder } = section

    expect(builder.feature).toEqual({
      city: 'Benin',
      title: 'Regenerative social DeFi fundraising platform',
      cta: 'View issue',
    })
    expect(builder.details).toEqual({
      problem: {
        label: 'Problem',
        body: 'Grassroots projects in Benin struggle to access funding due to low trust in traditional charity platforms, limited transparency, and a focus on short-term donations.',
      },
      solution: {
        label: 'Solution',
        body: 'Build a regenerative fundraising platform where users support local causes through yield-generating staking, transparent governance, and community-driven funding allocation.',
      },
      stack: {
        label: 'Stack',
        body: 'React, Node.js, Aave/Morpho, Logos Messaging, Status, tokenised RWAs, DAO governance, and privacy-preserving identity.',
      },
    })
    expect(EXTERNAL_URLS.circlesWinnableIssueBenin).toBe(
      'https://circles.logos.co/readme/about-logos-circles/winnable-issues-from-circles#benin-nigeria'
    )
  })

  test('design guide page uses the current asset download copy', async () => {
    const page = await getPageCopy(ROUTES.designGuide, locale)
    const findSection = createSectionFinder('design-guide')
    const section = findSection(
      page.sections,
      'designGuideCopy',
      'designGuide.copy'
    )

    expect(page).toMatchObject({
      description:
        'Design assets, guidelines, and resources for using the Logos visual identity. Logos is open by design, open in spirit. Here are some assets to guide you as you chart your own path.',
    })
    expect(section).toMatchObject({
      intro:
        'Design assets, guidelines, and resources for using the Logos visual identity. Logos is open by design, open in spirit. Here are some assets to guide you as you chart your own path.',
      downloads: {
        brandMarks: {
          label: 'Download Marks',
          href: '/brand-kit/brand-marks.zip',
        },
        guidelinesSection: 'Design Guide',
        guidelines: {
          label: 'Download Design Guide',
          href: '/brand-kit/logos-brand-guidelines.pdf',
        },
      },
    })
  })

  test.each(contracts)(
    '$name route has every section its page imports',
    async (contract) => {
      const page = await getPageCopy(contract.route, locale)
      const findSection = createSectionFinder(contract.name)

      for (const section of contract.sections) {
        expect(
          findSection(page.sections, section.componentType, section.key)
        ).toMatchObject(section)
      }
    }
  )

  test.each(contracts)(
    '$name metadata is generated from PageCopy SEO fields',
    async (contract) => {
      const page = await getPageCopy(contract.route, locale)
      const metadata = await createPageMetadata(contract.route)({
        params: Promise.resolve({ locale }),
      })

      expect(metadata.title).toBe(page.seo?.metaTitle ?? page.title)
      expect(metadata.description).toBe(
        page.seo?.metaDescription ?? page.description
      )
      if (page.seo?.keywords !== undefined) {
        expect(metadata.keywords).toEqual(page.seo.keywords)
      }
      expect(metadata.alternates?.canonical).toContain(contract.route)
    }
  )
})
