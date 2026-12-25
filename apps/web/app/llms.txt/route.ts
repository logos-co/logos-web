import { getPageCopy } from '@repo/content/loaders'

import siteConfig from '@/constants/site-config'
import { DEFAULT_PODCAST_SHOW_SLUG } from '@/lib/blog-content'
import { buildLlmsTxt, LLMS_TXT_SECTIONS } from '@/lib/llms-txt'

export const dynamic = 'force-static'

const LOCALE = 'en'

const FEEDS = {
  heading: 'Feeds',
  links: [
    { title: 'Articles and podcasts (RSS)', path: '/rss.xml' },
    { title: 'Articles and podcasts (Atom)', path: '/atom.xml' },
    {
      title: 'Logos Podcast (RSS)',
      path: `/rss/${DEFAULT_PODCAST_SHOW_SLUG}.xml`,
    },
    { title: 'Sitemap', path: '/sitemap.xml' },
  ],
}

export async function GET(): Promise<Response> {
  const sections = await Promise.all(
    LLMS_TXT_SECTIONS.map(async ({ heading, routes }) => ({
      heading,
      links: await Promise.all(
        routes.map(async (path) => {
          const page = await getPageCopy(path, LOCALE)
          return { title: page.title, path, description: page.description }
        })
      ),
    }))
  )

  return new Response(
    buildLlmsTxt({
      name: siteConfig.name,
      summary: siteConfig.description,
      sections: [...sections, FEEDS],
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  )
}
