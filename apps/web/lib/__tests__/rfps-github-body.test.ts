import { describe, expect, it } from 'vitest'

import { stripLeadingHeading } from '@/lib/rfps-github'

describe('stripLeadingHeading', () => {
  it('drops the title the detail header already shows', () => {
    expect(stripLeadingHeading('# RFP-001 — Title\n\n## Overview\n')).toBe(
      '## Overview\n'
    )
  })

  it('drops an editor note that sits above the title, and the title with it', () => {
    const raw =
      "<!-- Don't forget to add this RFP to the table in README.md -->\n\n# RFP-022 — Title\n\n## Overview\n"

    expect(stripLeadingHeading(raw)).toBe('## Overview\n')
  })

  it('drops an editor note even when no title follows', () => {
    expect(stripLeadingHeading('<!-- note -->\n<!-- more -->\n\nBody.')).toBe(
      'Body.'
    )
  })

  it('keeps a comment further down the document', () => {
    const raw = '# Title\n\nBody.\n\n<!-- keep -->\n'

    expect(stripLeadingHeading(raw)).toBe('Body.\n\n<!-- keep -->\n')
  })

  it('leaves a body that starts with text alone', () => {
    expect(stripLeadingHeading('Body.\n\n# Later heading\n')).toBe(
      'Body.\n\n# Later heading\n'
    )
  })
})
