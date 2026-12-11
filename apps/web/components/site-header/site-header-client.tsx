'use client'

import clsx from 'clsx'
import {
  useCallback,
  useEffect,
  useState,
  type AnchorHTMLAttributes,
} from 'react'

import type { HomepageHighlight } from '@repo/content/schemas'
import {
  LogosMark,
  LogosWordmark,
  SearchIcon,
  type NavOverlayCommunityCard,
  type NavOverlayLink,
  type NavOverlayMenuPanel,
} from '@acid-info/logos-ui'
import { NavOverlay } from '@acid-info/logos-ui/client'

import { BASECAMP_RELEASE_PAGE } from '@/app/[locale]/field-station/_content'
import { IconMask } from '@/components/icons/icon-mask'
import { ROUTES } from '@/constants/routes'
import { Link, usePathname } from '@/i18n/navigation'
import { useBasecampInstallLink } from '@/lib/use-basecamp-install-link'
import {
  DARK_HEADER_ZONE_SELECTOR,
  HEADER_TONE_PROBE_Y,
  isProbeOverDarkZone,
} from '@/lib/header-tone'

import { HomepageHighlightCard } from './homepage-highlight-card'
import { MediaSearchDialog } from './media-search-dialog'

type ClosedBarLabels = {
  brandLabel: string
  menuLabel: string
  closeLabel: string
  openAriaLabel: string
  closeAriaLabel: string
  searchAriaLabel: string
}

type Props = {
  locale: string
  closedBar: ClosedBarLabels
  sitemap: NavOverlayLink[]
  community: NavOverlayCommunityCard[]
  menuPanels: NavOverlayMenuPanel[]
  searchIndexUrl: string
  primaryCta?: NavOverlayLink
  homepageHighlight?: HomepageHighlight
}

// NavOverlay only opens https hrefs in a new tab, so local PDFs opt in here.
function NavOverlayLinkAs({
  href,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const newTabProps = href.endsWith('.pdf')
    ? ({ target: '_blank', rel: 'noopener noreferrer' } as const)
    : {}
  return <Link href={href} {...newTabProps} {...props} />
}

function HamburgerIcon() {
  return <IconMask src="/icons/hamburger-menu.svg" className="size-[15px]" />
}

function LambdaGlyph({ className }: { className?: string }) {
  return <LogosMark size={11} className={clsx('shrink-0', className)} />
}

export default function SiteHeaderClient({
  locale,
  closedBar,
  sitemap,
  community,
  menuPanels,
  searchIndexUrl,
  primaryCta,
  homepageHighlight,
}: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [initialPanelLabel, setInitialPanelLabel] = useState<string | null>(
    null
  )
  const [hasPassedHero, setHasPassedHero] = useState(false)
  const [isHomepageHighlightDismissed, setIsHomepageHighlightDismissed] =
    useState(false)
  const pathname = usePathname()
  const normalizedPathname = pathname.replace(/\/$/, '') || ROUTES.home
  const isBasecamp = normalizedPathname === ROUTES.basecamp
  const isFieldStation = normalizedPathname === ROUTES.fieldStation
  const usesBasecampDownloadCta = isBasecamp || isFieldStation
  const basecampLink = useBasecampInstallLink(
    {
      label: primaryCta?.label ?? '',
      href: usesBasecampDownloadCta
        ? BASECAMP_RELEASE_PAGE
        : (primaryCta?.href ?? ROUTES.basecamp),
    },
    isFieldStation ? 'blockchain' : undefined
  )
  const displayedPrimaryCta =
    usesBasecampDownloadCta && primaryCta
      ? { ...primaryCta, href: basecampLink.href }
      : primaryCta
  const displayedMenuPanels =
    usesBasecampDownloadCta && primaryCta
      ? menuPanels.map((panel) => ({
          ...panel,
          textSections: panel.textSections?.map((section) => ({
            ...section,
            links: section.links.map((link) =>
              link.label === primaryCta.label && link.href === ROUTES.basecamp
                ? { ...link, href: basecampLink.href }
                : link
            ),
          })),
        }))
      : menuPanels
  const isMediaPath =
    normalizedPathname === ROUTES.media ||
    normalizedPathname.startsWith(`${ROUTES.media}/`)
  const showHomepageHighlight =
    normalizedPathname === ROUTES.home &&
    homepageHighlight?.enabled === true &&
    !isHomepageHighlightDismissed

  const isRailgun = normalizedPathname.endsWith(ROUTES.railgun)
  const isFieldStationCaseStudy =
    normalizedPathname === ROUTES.fieldStationCaseStudy
  const usesHeroHeaderTone =
    isRailgun ||
    normalizedPathname === ROUTES.home ||
    normalizedPathname.endsWith(ROUTES.book) ||
    normalizedPathname.endsWith(ROUTES.about) ||
    normalizedPathname.endsWith(ROUTES.buildTheParallel) ||
    normalizedPathname.endsWith(ROUTES.fieldStation) ||
    normalizedPathname.endsWith(ROUTES.prifi) ||
    normalizedPathname === ROUTES.fieldStationCaseStudy ||
    normalizedPathname === ROUTES.muster ||
    normalizedPathname === ROUTES.gateway ||
    normalizedPathname === ROUTES.caseStudies
  const usesTransparentHeader = normalizedPathname.endsWith(ROUTES.media)
  const usesOverlayHeader = usesHeroHeaderTone || usesTransparentHeader
  const usesAccentTanHeaderTone =
    (isMediaPath && !usesTransparentHeader) ||
    normalizedPathname.endsWith(ROUTES.logosBroadcastNetwork) ||
    normalizedPathname.endsWith(ROUTES.mediaPodcasts) ||
    normalizedPathname.endsWith(ROUTES.articles) ||
    normalizedPathname.startsWith(`${ROUTES.mediaArticles}/`) ||
    normalizedPathname.startsWith(`${ROUTES.mediaPodcasts}/`)
  const open = () => {
    setIsSearchOpen(false)
    setInitialPanelLabel(null)
    setIsOpen(true)
  }
  const close = () => {
    setInitialPanelLabel(null)
    setIsOpen(false)
  }
  const closeSearch = useCallback(() => setIsSearchOpen(false), [])
  const openSearch = () => {
    setIsOpen(false)
    setIsSearchOpen(true)
  }

  useEffect(() => {
    window.addEventListener('logos:navigation-start', close)
    window.addEventListener('logos:navigation-start', closeSearch)
    return () => {
      window.removeEventListener('logos:navigation-start', close)
      window.removeEventListener('logos:navigation-start', closeSearch)
    }
  }, [closeSearch])

  useEffect(() => {
    if (!usesHeroHeaderTone) {
      setHasPassedHero(false)
      return
    }

    const syncHeaderColor = () => {
      if (isRailgun) {
        // The sticky cover stays in bounds as later sections paint over it.
        const visibleSection = document
          .elementsFromPoint(window.innerWidth / 2, HEADER_TONE_PROBE_Y)
          .find((element) => element.closest('.railgun'))
        setHasPassedHero(!visibleSection?.closest(DARK_HEADER_ZONE_SELECTOR))
        return
      }

      const darkZones = document.querySelectorAll(DARK_HEADER_ZONE_SELECTOR)

      if (darkZones.length > 0) {
        const bounds = Array.from(darkZones, (zone) =>
          zone.getBoundingClientRect()
        )
        setHasPassedHero(!isProbeOverDarkZone(bounds))
        return
      }

      setHasPassedHero(window.scrollY >= window.innerHeight)
    }

    syncHeaderColor()
    // Dark zones belong to the page, so re-read them once the new route has
    // painted rather than keeping the tone the previous page left behind.
    const frame = window.requestAnimationFrame(syncHeaderColor)
    window.addEventListener('scroll', syncHeaderColor, { passive: true })
    window.addEventListener('resize', syncHeaderColor)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', syncHeaderColor)
      window.removeEventListener('resize', syncHeaderColor)
    }
  }, [isRailgun, usesHeroHeaderTone, normalizedPathname])

  const headerToneClass = isBasecamp
    ? 'text-brand-off-white'
    : usesHeroHeaderTone
      ? hasPassedHero
        ? 'text-black'
        : 'text-white'
      : 'text-brand-dark-green'

  const openPanel = (panelLabel: string) => {
    setInitialPanelLabel(panelLabel)
    setIsOpen(true)
  }

  return (
    <>
      {/* Closed nav bar. Hero pages keep the overlay treatment; regular pages
          reserve the 40px nav height so content starts below the bar. */}
      <header
        className={clsx(
          'left-0 right-0 top-0 z-50',
          usesOverlayHeader ? 'fixed' : 'sticky',
          isBasecamp && 'bg-[#1a1a1a]',
          isFieldStationCaseStudy &&
            (hasPassedHero ? 'bg-brand-off-white' : 'bg-brand-dark-green'),
          usesAccentTanHeaderTone && 'bg-accent-tan'
        )}
      >
        <div
          className={clsx(
            'relative transition-colors duration-300',
            isFieldStationCaseStudy ? 'min-[1344px]:hidden' : 'md:hidden',
            showHomepageHighlight ? 'h-[119px]' : 'h-10',
            headerToneClass
          )}
        >
          {showHomepageHighlight ? (
            <HomepageHighlightCard
              data={homepageHighlight}
              onDismiss={() => setIsHomepageHighlightDismissed(true)}
            />
          ) : null}

          <a
            href={ROUTES.home}
            className={clsx(
              'absolute left-3 inline-flex cursor-pointer items-center transition-opacity hover:opacity-70',
              showHomepageHighlight
                ? 'text-eyebrow top-[99px] -translate-y-1/2 border-b border-current/50 pb-0.5 font-semibold uppercase'
                : 'top-1/2 -translate-y-1/2 gap-1'
            )}
          >
            {showHomepageHighlight ? (
              closedBar.brandLabel
            ) : (
              <>
                <span className="sr-only">{closedBar.brandLabel}</span>
                <LambdaGlyph />
                <LogosWordmark className="translate-y-[1px]" />
              </>
            )}
          </a>

          <button
            type="button"
            onClick={open}
            aria-expanded={isOpen}
            aria-label={closedBar.openAriaLabel}
            className={clsx(
              'text-eyebrow absolute left-[calc(50%+6px)] inline-flex cursor-pointer items-center gap-1.5 font-semibold transition-opacity hover:opacity-70',
              showHomepageHighlight
                ? 'top-[99px] -translate-y-1/2'
                : 'top-1/2 -translate-y-1/2'
            )}
          >
            {closedBar.menuLabel} <HamburgerIcon />
          </button>

          {showHomepageHighlight ? (
            <LambdaGlyph className="absolute top-[99px] right-3 -translate-y-1/2" />
          ) : isMediaPath ? (
            <button
              type="button"
              onClick={openSearch}
              aria-expanded={isSearchOpen}
              aria-controls="media-search-dialog"
              aria-label={closedBar.searchAriaLabel}
              className="absolute top-1/2 right-3 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center border border-current transition-colors hover:bg-brand-dark-green hover:text-brand-off-white"
            >
              <SearchIcon />
            </button>
          ) : null}
        </div>

        <div
          className={clsx(
            'relative hidden h-[42px] transition-colors duration-300',
            isFieldStationCaseStudy ? 'min-[1344px]:block' : 'md:block',
            headerToneClass
          )}
        >
          {showHomepageHighlight ? (
            <HomepageHighlightCard
              data={homepageHighlight}
              onDismiss={() => setIsHomepageHighlightDismissed(true)}
            />
          ) : null}

          <a
            href={ROUTES.home}
            className="absolute top-1/2 left-3 -translate-y-1/2 inline-flex cursor-pointer items-center gap-1 transition-opacity hover:opacity-70"
          >
            <span className="sr-only">{closedBar.brandLabel}</span>
            <LambdaGlyph />
            <LogosWordmark className="translate-y-[1px]" />
          </a>

          <nav
            aria-label="Primary"
            className="absolute top-1/2 left-[calc(50%+6px)] -translate-y-1/2 flex items-center gap-6"
          >
            {menuPanels.map((panel) => (
              <button
                key={panel.label}
                type="button"
                onClick={() => openPanel(panel.label)}
                className="text-eyebrow font-semibold cursor-pointer whitespace-nowrap uppercase transition-opacity hover:opacity-70"
              >
                {panel.label}
              </button>
            ))}
          </nav>

          {displayedPrimaryCta ? (
            <Link
              href={displayedPrimaryCta.href}
              target={usesBasecampDownloadCta ? basecampLink.target : undefined}
              rel={usesBasecampDownloadCta ? basecampLink.rel : undefined}
              className={clsx(
                'absolute top-1/2 -translate-y-1/2 text-eyebrow font-semibold cursor-pointer items-center rounded-xl px-3 py-2.5 uppercase transition-opacity hover:opacity-85',
                'hidden lg:inline-flex',
                isMediaPath ? 'right-[52px]' : 'right-3',
                isBasecamp
                  ? 'bg-[#ff673e] text-brand-dark-green'
                  : usesHeroHeaderTone && !hasPassedHero
                    ? 'bg-brand-off-white text-brand-dark-green'
                    : 'bg-brand-dark-green text-brand-off-white'
              )}
            >
              {displayedPrimaryCta.label}
            </Link>
          ) : null}

          {isMediaPath ? (
            <button
              type="button"
              onClick={openSearch}
              aria-expanded={isSearchOpen}
              aria-controls="media-search-dialog"
              aria-label={closedBar.searchAriaLabel}
              className="absolute top-1/2 right-3 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center border border-current transition-colors hover:bg-brand-dark-green hover:text-brand-off-white"
            >
              <SearchIcon />
            </button>
          ) : null}
        </div>
      </header>

      {/* Full-screen overlay — shared primitive from @acid-info/logos-ui */}
      <NavOverlay
        className={clsx(
          isBasecamp && 'basecamp-nav-overlay',
          isFieldStationCaseStudy && 'field-case-nav-overlay'
        )}
        isOpen={isOpen}
        onClose={close}
        initialSelectedPanelLabel={initialPanelLabel ?? undefined}
        sitemap={sitemap}
        community={community}
        menuPanels={displayedMenuPanels}
        primaryCta={displayedPrimaryCta}
        labels={{ closeMenu: closedBar.closeLabel }}
        linkAs={NavOverlayLinkAs}
      />
      <MediaSearchDialog
        isOpen={isSearchOpen}
        locale={locale}
        searchIndexUrl={searchIndexUrl}
        onClose={closeSearch}
      />
    </>
  )
}
