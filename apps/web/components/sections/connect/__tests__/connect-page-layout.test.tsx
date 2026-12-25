import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ConnectPageLayout } from '../connect-page-layout'

const countHeadings = (html: string): number => html.match(/<h1/g)?.length ?? 0

describe('ConnectPageLayout', () => {
  it('names a page that shows no heading, for screen readers and crawlers', () => {
    const html = renderToStaticMarkup(
      <ConnectPageLayout accessibleHeading="Activist Builder">
        <form />
      </ConnectPageLayout>
    )

    expect(countHeadings(html)).toBe(1)
    expect(html).toContain('Activist Builder</h1>')
  })

  it('keeps a single heading when the page shows one', () => {
    const html = renderToStaticMarkup(
      <ConnectPageLayout heading="One-pager" accessibleHeading="One-pager">
        <form />
      </ConnectPageLayout>
    )

    expect(countHeadings(html)).toBe(1)
  })

  it('adds no heading when it is given none', () => {
    const html = renderToStaticMarkup(
      <ConnectPageLayout>
        <form />
      </ConnectPageLayout>
    )

    expect(countHeadings(html)).toBe(0)
  })
})
