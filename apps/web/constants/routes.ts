/**
 * Canonical site routes.
 *
 * Rule: every <a> tag, <Link> component, and href value across apps/web
 * MUST reference this file. Never hard-code path strings inline.
 * When adding a new page:
 *   1. Add the route here
 *   2. Update docs/pages.md with the Figma reference
 *   3. Update sitemap.ts
 */

import basecampRelease from '../lib/data/basecamp-release.snapshot.json' with { type: 'json' }

const BASECAMP_RELEASES = 'https://github.com/logos-co/logos-basecamp/releases'
// GitHub release notes can render headings without anchor IDs.
const BASECAMP_DOWNLOAD_SECTION = '#download:~:text=Download'
const basecampMacArm64Download = basecampRelease.downloads.macArm64

// ---------------------------------------------------------------------------
// Internal routes — pages in apps/web
// ---------------------------------------------------------------------------

export const ROUTES = {
  // Home
  home: '/',

  // Technology Stack
  technologyStack: '/technology-stack',
  roadmap: '/roadmap',
  basecamp: '/basecamp',
  blockchain: '/technology-stack/blockchain',
  networking: '/technology-stack/networking',
  messaging: '/technology-stack/messaging',
  storage: '/technology-stack/storage',

  // Case studies
  caseStudies: '/case-studies',
  gateway: '/case-studies/gateway',
  muster: '/case-studies/muster',
  fieldStationCaseStudy: '/case-studies/field-station',

  // Builders Hub
  getStarted: '/get-started',
  buildersHub: '/builders-hub',
  ideas: '/builders-hub/ideas',
  rfps: '/rfp',
  atomicSwapsRfp: '/rfp/atomic-swaps',
  lambdaPrize: '/lambda-prize',
  developerProgrammes: '/developer-programmes',

  // Circles
  activeCircles: '/active-circles',
  /** Dynamic route — `/circles/[slug]`. */
  circle: (slug: string) => `/circles/${slug}`,

  // Connect forms (funnel intake)
  contact: '/contact',
  activistBuilder: '/activist-builder',
  activistLeaderSteward: '/activist-leader-steward',
  coalitionPartner: '/coalition-partner',
  /** Reached only through a signed link emailed to a funnel candidate. */
  onePager: '/one-pager',

  // Node Programme
  nodeProgramme: '/node-programme',
  operators: '/operators',

  // Movement / Top-level nav
  movement: '/movement',
  buildTheParallel: '/build-the-parallel',
  manifesto: '/manifesto',
  book: '/book',

  // Blog (formerly "Logos Press Engine")
  media: '/media',
  articles: '/media/articles',
  mediaArticles: '/media/article',
  mediaArticlesSection: '/media#articles',
  /** Dynamic route — `/media/article/[slug]`. */
  mediaArticle: (slug: string) => `/media/article/${slug}`,
  mediaPodcasts: '/media/podcasts',
  mediaPodcastsSection: '/media#podcasts',
  mediaCalendar: '/media/calendar',
  /** Dynamic route — `/media/podcasts/[showSlug]/[slug]`. */
  mediaPodcast: (showSlug: string, slug: string) =>
    `/media/podcasts/${showSlug}/${slug}`,
  logosBroadcastNetwork: '/logos-broadcast-network',

  // About
  about: '/about',

  // Research
  research: '/research',
  publicStackPolicy: '/public-stack-policy',

  // Info / Help
  testnetFaqs: '/testnet-faqs',
  testnetTermsAndConditions: '/testnet-terms-and-conditions',
  testnetPrivacyPolicy: '/testnet-privacy-policy',

  // Legal
  terms: '/terms-and-conditions',
  privacy: '/privacy-policy',
  security: '/security',

  // Footer misc
  designGuide: '/design-guide',
  fieldGuide: '/field-guide',
  zines: '/zines',
  zine: (slug: string) => `/zines/${slug}`,
  /** Dynamic route — `/field-guide/[slug]`. */
  fieldGuideChapter: (slug: string) => `/field-guide/${slug}`,

  // Design system reference (internal)
  designSystems: '/design-systems',

  // Case studies
  railgun: '/case-studies/railgun',

  // Campaigns
  ukDebt: '/ukdebt',
  chatControl: '/chatcontrol',
  fieldStation: '/field-station',
  fieldStationTerms: '/field-station/terms-and-conditions',
  fieldStationPrivacy: '/field-station/privacy-policy',
  prifi: '/prifi',
  pastPresentFuture: '/past-present-future',
} as const

// ---------------------------------------------------------------------------
// External URLs — third-party / social
// ---------------------------------------------------------------------------

export const EXTERNAL_URLS = {
  // Social
  twitter: 'https://twitter.com/logos_network',
  twitterDevs: 'https://x.com/logos_devs',
  discord: 'https://discord.gg/Ykv4eZyHUJ',
  youtube: 'https://youtube.com/@logos_network',
  github: 'https://github.com/logos-co',

  // Circles
  circlesWinnableIssueBenin:
    'https://circles.logos.co/readme/about-logos-circles/winnable-issues-from-circles#benin-nigeria',

  // Learning
  hacktivistTraining: 'https://learning.logos.co/course/view.php?id=4',

  // Forum
  forum: 'https://forum.logos.co/',
  forumMeetups: 'https://forum.logos.co/c/meetups/6',
  docs: 'https://docs.logos.co/',
  nodeOperatorGuide: 'https://docs.logos.co/run-a-node',
  basecampWindowsBlockchainGuide:
    'https://docs.logos.co/basecamp/install-logos-basecamp#apps-available-on-windows',
  communityIdeas: 'https://github.com/logos-co/ideas',
  scaffold: 'https://github.com/logos-co/scaffold',
  gatewayAtomicSwapsRepository:
    'https://github.com/gateway-fm/lez-atomic-swaps',
  gatewayAtomicSwapsGuide:
    'https://github.com/gateway-fm/lez-atomic-swaps/blob/v0.4.1/README.md#run-the-product-locally',
  atomicSwaps: 'https://github.com/logos-co/eth-lez-atomic-swaps',
  multisig: 'https://github.com/logos-co/lez-multisig',
  workshopsPlaylist:
    'https://www.youtube.com/playlist?list=PLZe53tXAogqMdZSKhY316YKn3_tJ0RWZ7',
  livingWithinTruth: 'https://www.youtube.com/watch?v=xy4uK20lFBQ',
  logosGenealogyArticle: '/media/article/a-genealogy-of-logos',
  lambdaPrizes: 'https://github.com/logos-co/lambda-prize/tree/master/prizes',
  basecampRelease: `${BASECAMP_RELEASES}/latest`,
  basecampLinuxArm64Download: basecampRelease.downloads.linuxArm64,
  basecampLinuxX64Download: basecampRelease.downloads.linuxX64,
  basecampMacArm64Download,
  basecampMacArm64Install: basecampMacArm64Download.endsWith(
    '-unsigned.app.tar.gz'
  )
    ? `${BASECAMP_RELEASES}/tag/${encodeURIComponent(basecampRelease.tag)}${BASECAMP_DOWNLOAD_SECTION}`
    : basecampMacArm64Download,
  basecampWindowsX64Download: basecampRelease.downloads.windowsX64,

  // Research
  researchSpecs: 'https://research.logos.co',
  researchForum: 'https://forum.research.logos.co/',
  researchDiscord: 'https://discord.gg/PQFdubGt6d',
  researchX: 'https://twitter.com/LogosRnD',
  researchServiceUnits: 'https://research.logos.co/vsus',
  researchIncubatorProjects: 'https://research.logos.co/vips',
  researchApplied: 'https://research.logos.co/research',
  researchPrinciples: 'https://research.logos.co/principles',
  vacRfc: 'https://rfc.vac.dev/',
  logosHome: 'https://logos.co/',
  vacGithub: 'https://github.com/vacp2p',

  // Case studies
  railgunWallets: 'https://railgun.org/',

  // Infrastructure projects
  nimbus: 'https://nimbus.team',

  // Attribution
  ift: 'https://free.technology',
  iftJobs: 'https://free.technology/jobs',
} as const

export type RouteKey = keyof typeof ROUTES
export type ExternalUrlKey = keyof typeof EXTERNAL_URLS
