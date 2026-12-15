import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { MediaRendererProvider } from '../../renderer'
import type { MediaRenderer } from '../../types'
import { TEST_ROUTES } from '../../content/__tests__/routes'
import { MediaBreadcrumb as Breadcrumb } from '../media-breadcrumb'

const renderer: MediaRenderer = {
  Link: ({ children, ...props }) => createElement('a', props, children),
  routes: TEST_ROUTES,
  forumUrl: 'https://forum.logos.co/',
}

function MediaBreadcrumb(props: Parameters<typeof Breadcrumb>[0]) {
  return (
    <MediaRendererProvider renderer={renderer}>
      <Breadcrumb {...props} />
    </MediaRendererProvider>
  )
}

describe('MediaBreadcrumb', () => {
  it('links each parent section in order inside a labelled nav', () => {
    const html = renderToStaticMarkup(
      <MediaBreadcrumb
        label="Breadcrumb"
        items={[
          { name: 'Media', path: '/media' },
          { name: 'Articles', path: '/media#articles' },
        ]}
      />
    )

    expect(html).toContain('<nav aria-label="Breadcrumb"')
    expect(html).toContain('<ol')
    const media = html.indexOf('href="/media"')
    const articles = html.indexOf('href="/media#articles"')
    expect(media).toBeGreaterThan(-1)
    expect(articles).toBeGreaterThan(media)
    expect(html).toContain('>Media</a>')
    expect(html).toContain('>Articles</a>')
  })

  it('hides the separators from assistive technology', () => {
    const html = renderToStaticMarkup(
      <MediaBreadcrumb
        label="Breadcrumb"
        items={[
          { name: 'Media', path: '/media' },
          { name: 'Podcasts', path: '/media#podcasts' },
        ]}
      />
    )

    expect(html.match(/aria-hidden="true">\/</g)).toHaveLength(1)
  })

  it('renders nothing without items', () => {
    expect(
      renderToStaticMarkup(<MediaBreadcrumb label="Breadcrumb" items={[]} />)
    ).toBe('')
  })
})
