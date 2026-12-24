import { describe, expect, it } from 'vitest'

import { getPageCopy } from '@repo/content/loaders'

import siteConfig from '@/constants/site-config'
import { buildLlmsTxt, LLMS_TXT_SECTIONS } from '@/lib/llms-txt'

const BASE_URL = siteConfig.url.replace(/\/+$/, '')

describe('buildLlmsTxt', () => {
  it('writes the title, summary and one linked line per page', () => {
    expect(
      buildLlmsTxt({
        name: 'Logos',
        summary: 'Private-by-default technology.',
        sections: [
          {
            heading: 'Technology',
            links: [
              {
                title: 'Logos Storage',
                path: '/technology-stack/storage',
                description: 'Content-addressed file sharing.',
              },
              { title: 'RSS feed', path: '/rss.xml' },
            ],
          },
        ],
      })
    ).toBe(
      [
        '# Logos',
        '',
        '> Private-by-default technology.',
        '',
        '## Technology',
        '',
        `- [Logos Storage](${BASE_URL}/technology-stack/storage): Content-addressed file sharing.`,
        `- [RSS feed](${BASE_URL}/rss.xml)`,
        '',
      ].join('\n')
    )
  })

  it('drops the site name from a page title and keeps each entry on one line', () => {
    const text = buildLlmsTxt({
      name: 'Logos',
      summary: 'Summary',
      sections: [
        {
          heading: 'Start here',
          links: [
            {
              title: 'Roadmap | Logos',
              path: '/roadmap',
              description: 'Timelines\nand objectives.',
            },
          ],
        },
      ],
    })

    expect(text).toContain(
      `- [Roadmap](${BASE_URL}/roadmap): Timelines and objectives.`
    )
  })

  it('links the homepage with a trailing slash', () => {
    const text = buildLlmsTxt({
      name: 'Logos',
      summary: 'Summary',
      sections: [
        { heading: 'Start here', links: [{ title: 'Home', path: '/' }] },
      ],
    })

    expect(text).toContain(`- [Home](${BASE_URL}/)`)
  })

  it('leaves out a section with no links', () => {
    const text = buildLlmsTxt({
      name: 'Logos',
      summary: 'Summary',
      sections: [{ heading: 'Empty', links: [] }],
    })

    expect(text).not.toContain('## Empty')
  })
})

describe('LLMS_TXT_SECTIONS', () => {
  it('only names routes that have page copy to describe them', async () => {
    const routes = LLMS_TXT_SECTIONS.flatMap((section) => section.routes)

    const pages = await Promise.all(
      routes.map((route) => getPageCopy(route, 'en'))
    )

    expect(pages.every((page) => page.description.length > 0)).toBe(true)
    expect(new Set(routes).size).toBe(routes.length)
  })
})
