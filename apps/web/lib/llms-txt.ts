import { ROUTES } from '@/constants/routes'
import siteConfig from '@/constants/site-config'

export interface LlmsTxtLink {
  title: string
  /** Site-relative path. */
  path: string
  description?: string
}

export interface LlmsTxtSection {
  heading: string
  links: ReadonlyArray<LlmsTxtLink>
}

export interface LlmsTxtInput {
  name: string
  summary: string
  sections: ReadonlyArray<LlmsTxtSection>
}

/**
 * The pages `/llms.txt` points an assistant at, grouped the way the site's
 * navigation groups them. Each is described by its own page copy, so an entry
 * here must be a route that has some.
 */
export const LLMS_TXT_SECTIONS = [
  {
    heading: 'Start here',
    routes: [ROUTES.home, ROUTES.manifesto, ROUTES.getStarted, ROUTES.roadmap],
  },
  {
    heading: 'Technology',
    routes: [
      ROUTES.technologyStack,
      ROUTES.blockchain,
      ROUTES.messaging,
      ROUTES.storage,
      ROUTES.networking,
      ROUTES.basecamp,
      ROUTES.prifi,
      ROUTES.caseStudies,
      ROUTES.research,
    ],
  },
  {
    heading: 'Build',
    routes: [
      ROUTES.developerProgrammes,
      ROUTES.rfps,
      ROUTES.lambdaPrize,
      ROUTES.nodeProgramme,
    ],
  },
  {
    heading: 'Movement',
    routes: [ROUTES.movement, ROUTES.book, ROUTES.designGuide],
  },
  {
    heading: 'Media',
    routes: [
      ROUTES.media,
      ROUTES.articles,
      ROUTES.mediaPodcasts,
      ROUTES.logosBroadcastNetwork,
    ],
  },
] as const

const BRAND_SUFFIX = ` | ${siteConfig.name}`
const SITE_ORIGIN = siteConfig.url.replace(/\/+$/, '')

const withoutBrand = (title: string): string =>
  title.endsWith(BRAND_SUFFIX) ? title.slice(0, -BRAND_SUFFIX.length) : title

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

function linkLine({ title, path, description }: LlmsTxtLink): string {
  const link = `- [${withoutBrand(oneLine(title))}](${SITE_ORIGIN}${path})`
  return description ? `${link}: ${oneLine(description)}` : link
}

/**
 * Builds `/llms.txt` in the llmstxt.org layout: a title, a one-line summary,
 * then sections of links an assistant can follow for detail.
 */
export function buildLlmsTxt(input: LlmsTxtInput): string {
  const sections = input.sections
    .filter((section) => section.links.length > 0)
    .flatMap((section) => [
      `## ${section.heading}`,
      '',
      ...section.links.map(linkLine),
      '',
    ])

  return [
    `# ${input.name}`,
    '',
    `> ${oneLine(input.summary)}`,
    '',
    ...sections,
  ].join('\n')
}
