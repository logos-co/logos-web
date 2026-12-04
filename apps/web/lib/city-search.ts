import type { CitySearch, CitySuggestion } from '@acid-info/logos-ui/client'
import { COUNTRY_OPTIONS } from '@repo/funnel'

type CityRow = readonly [
  name: string,
  countryCode: string,
  names: readonly string[],
  districts: readonly string[],
  regions: readonly string[],
]

const COUNTRY_LABELS = new Map<string, string>(
  COUNTRY_OPTIONS.map(({ code, label }) => [code, label])
)
export const CITY_SHARD_COUNT = 64

const MAX_SUGGESTIONS = 10
const MIN_TYPO_LETTERS = 4

export function citySearchKey(name: string) {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function citySearchShard(key: string) {
  // All prefixes of two or more characters land in the same shard as the full key.
  const prefix = (key.charCodeAt(0) * 31 + key.charCodeAt(1)) | 0
  return String(prefix & (CITY_SHARD_COUNT - 1))
}

async function loadCities(shard: string): Promise<readonly CityRow[]> {
  const snapshot = (await import(`./data/cities/${shard}.json`)) as {
    default: { cities: readonly CityRow[] }
  }
  return snapshot.default.cities
}

function suggestions(rows: readonly CityRow[], limit = MAX_SUGGESTIONS) {
  const matches = new Map<string, CitySuggestion>()
  for (const [name, countryCode] of rows) {
    const country = COUNTRY_LABELS.get(countryCode)
    const key = `${name}|${countryCode}`
    if (country && !matches.has(key)) {
      matches.set(key, { name, country })
      if (matches.size === limit) break
    }
  }
  return [...matches.values()]
}

function byCanonicalName(key: string) {
  return ([name]: CityRow) => citySearchKey(name).startsWith(key)
}

const letterCount = (key: string) => key.replace(/ /g, '').length

// An insertion, deletion, substitution or swap of adjacent characters.
function withinOneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (a.length === b.length) {
    if (i === a.length || a.slice(i + 1) === b.slice(i + 1)) return true
    return (
      a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2)
    )
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a]
  return shorter.slice(i) === longer.slice(i + 1)
}

export const searchCities: CitySearch = async (query, signal) => {
  const key = citySearchKey(query.split(',')[0]!)
  if (key.length < 2 || signal.aborted) return []

  try {
    const rows = await loadCities(citySearchShard(key))
    if (signal.aborted) return []

    const startsWithKey = (value: string) => value.startsWith(key)
    const names = rows.filter(([, , names]) => names.some(startsWithKey))
    const canonical = byCanonicalName(key)
    // Each shard is already ordered by population.
    const direct = suggestions([
      ...names.filter(canonical),
      ...names.filter((row) => !canonical(row)),
    ])
    if (direct.length) return direct

    const districts = suggestions(
      rows.filter(([, , , districts]) => districts.some(startsWithKey))
    )
    if (districts.length) return districts

    const regions = suggestions(
      rows.filter(([, , , , regions]) => regions.includes(key)),
      1
    )
    if (regions.length) return regions

    if (letterCount(key) < MIN_TYPO_LETTERS) return []
    const typoRows = await loadCities('typos')
    if (signal.aborted) return []
    return suggestions(
      typoRows.filter(([, , names]) =>
        names.some(
          (name) =>
            letterCount(name) >= MIN_TYPO_LETTERS && withinOneEdit(key, name)
        )
      ),
      1
    )
  } catch {
    return []
  }
}
