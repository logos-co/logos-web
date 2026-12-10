export const BASECAMP_APP_QUERY_PARAM = 'app'

const BASECAMP_APP_URI_PREFIX = 'basecamp://app/'

export function isMobileDevice(
  platform: string,
  userAgent: string,
  maxTouchPoints: number
): boolean {
  return (
    /android|iphone|ipad|ipod/i.test(`${platform} ${userAgent}`) ||
    (platform === 'MacIntel' && maxTouchPoints > 1)
  )
}

export function extractBasecampAppPackage(href: string): string | null {
  if (!href.startsWith(BASECAMP_APP_URI_PREFIX)) {
    return null
  }
  const pkg = href.slice(BASECAMP_APP_URI_PREFIX.length).trim()
  return pkg.length > 0 ? pkg : null
}

export function findBasecampAppByPackage<
  T extends { action: { href: string } },
>(cards: readonly T[], packageName: string | null): T | null {
  if (!packageName) {
    return null
  }
  const normalized = packageName.trim().toLowerCase()
  if (!normalized) {
    return null
  }
  return (
    cards.find((card) => {
      const cardPkg = extractBasecampAppPackage(card.action.href)
      return cardPkg?.toLowerCase() === normalized
    }) ?? null
  )
}

export function formatLaunchCopy(
  template: string,
  values: Readonly<Record<string, string>>
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, value),
    template
  )
}

export function formatPlatformList(
  names: readonly string[],
  conjunction = 'and'
): string {
  if (names.length <= 1) {
    return names[0] ?? ''
  }
  if (names.length === 2) {
    return `${names[0]} ${conjunction} ${names[1]}`
  }
  return `${names.slice(0, -1).join(', ')} ${conjunction} ${names[names.length - 1]}`
}

export function buildAppQueryUrl(
  currentHref: string,
  packageName: string | null
): string {
  const url = new URL(currentHref)
  if (packageName) {
    url.searchParams.set(BASECAMP_APP_QUERY_PARAM, packageName)
  } else {
    url.searchParams.delete(BASECAMP_APP_QUERY_PARAM)
  }
  return `${url.pathname}${url.search}${url.hash}`
}
