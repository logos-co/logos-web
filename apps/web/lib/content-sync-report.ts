import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { syncSources, type SyncObservation } from './content-sync'
import { env } from './env'

const read = (filename: string) => readFileSync(filename, 'utf8')

interface SourceResult {
  source: SyncObservation['source']
  status: SyncObservation['status'] | 'missing'
  detail: string
  capturedAt: string | null
}

export function writeContentSyncReport(directory: string, webRoot: string) {
  const observations: SyncObservation[] = readdirSync(directory)
    .filter((name) => name.endsWith('.json') && name !== 'article-slugs.json')
    .map((name) => JSON.parse(read(join(directory, name))))
  const sources = syncSources.map((source): SourceResult => {
    const rows = observations.filter((row) => row.source === source)
    const fallback = rows.find(
      (row) => row.status === 'fallback' || row.status === 'incomplete'
    )
    const row = fallback ?? rows.at(0)
    return {
      source,
      status: row?.status ?? 'missing',
      detail:
        [...new Set(rows.map((item) => item.detail))].sort().join('; ') ||
        'No build observation',
      capturedAt:
        rows.find((item) => item.status === row?.status && item.capturedAt)
          ?.capturedAt ?? null,
    }
  })

  const calendar = sources.find((row) => row.source === 'Calendar')!
  const events: { id: number }[] = JSON.parse(
    read(join(webRoot, 'lib/data/broadcast-events.snapshot.json'))
  ).data
  const calendarPath = join(webRoot, 'out/media/calendar/index.txt')
  const payload = existsSync(calendarPath) ? read(calendarPath) : ''
  const ids = [...new Set(events.map((event) => event.id))]
  const calendarProps = payload.match(
    /"events":(\[.*?\]),"referenceTime":/s
  )?.[1]
  const exported = new Set<number>(
    calendarProps
      ? JSON.parse(calendarProps).map((event: { id: number }) => event.id)
      : []
  )
  const missing = ids.filter((id) => !exported.has(id))
  calendar.detail += `; ${ids.length} events; highest ID ${ids.length ? ids.reduce((a, b) => Math.max(a, b)) : 'none'}`
  if (!calendarProps || missing.length || exported.size !== ids.length) {
    calendar.status = 'incomplete'
    calendar.detail += `; exported ${exported.size} events${missing.length ? '; missing IDs ' + missing.slice(0, 10).join(', ') : ''}`
  }

  const articles = sources.find((row) => row.source === 'Articles')!
  const listPath = join(directory, 'article-slugs.json')
  if (existsSync(listPath)) {
    const slugs: string[] = JSON.parse(read(listPath))
    const missingArticles = slugs.filter((slug) => {
      const filename = join(webRoot, 'out/media/article', slug, 'index.html')
      if (!existsSync(filename)) return true
      const canonical = read(filename).match(
        /<link rel="canonical" href="([^"]+)"/
      )?.[1]
      return (
        !canonical ||
        !URL.canParse(canonical) ||
        !new URL(canonical).pathname.endsWith('/media/article/' + slug)
      )
    })
    if (!slugs.length) {
      articles.status = 'incomplete'
      articles.detail += '; no published articles'
    }
    if (missingArticles.length) {
      articles.status = 'incomplete'
      articles.detail += `; missing article pages: ${missingArticles.slice(0, 10).join(', ')} (${missingArticles.length} total)`
    }
  } else {
    articles.status = 'missing'
    articles.detail += '; missing article list'
  }
  writeFileSync(
    join(webRoot, 'out/content-sync.json'),
    JSON.stringify({
      version: 1,
      deployment: env.VERCEL_URL,
      builtAt: new Date().toISOString(),
      sources,
    }) + '\n'
  )
  for (const row of sources)
    console.info(`[content-sync] ${row.source}: ${row.status} | ${row.detail}`)
}
