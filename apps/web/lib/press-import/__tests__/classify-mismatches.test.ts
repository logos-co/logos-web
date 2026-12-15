import { describe, expect, it } from 'vitest'

import { classifyMismatches, isMonthNameFix, type Mismatch } from '../compare'

const mismatch = (overrides: Partial<Mismatch>): Mismatch => ({
  post: 'article august-2026',
  field: 'bodyHtml',
  expected: '',
  actual: '',
  ...overrides,
})

describe('isMonthNameFix', () => {
  it('accepts a body whose only change is a month name', () => {
    expect(
      isMonthNameFix(
        '<li>Circles in June, and everyone</li>',
        '<li>Circles in August, and everyone</li>'
      )
    ).toBe(true)
  })

  it('rejects any other change', () => {
    expect(isMonthNameFix('<p>June 1</p>', '<p>August 2</p>')).toBe(false)
    expect(isMonthNameFix('<p>June</p>', '<p>Later</p>')).toBe(false)
    expect(isMonthNameFix('<p>June</p>', '<p>June</p>')).toBe(false)
  })
})

describe('classifyMismatches', () => {
  it('explains broken Strapi OG images, missing dimensions and month fixes', () => {
    const og = mismatch({
      field: 'ogImage',
      expected: { url: 'hash-a', width: 0, height: 0 },
      actual: undefined,
    })
    const size = mismatch({
      field: 'coverImage',
      expected: { url: 'hash-b', width: 0, height: 0, alt: '' },
      actual: { url: 'hash-b', width: 1200, height: 630, alt: '' },
    })
    const month = mismatch({
      expected: '<li>in June, and</li>',
      actual: '<li>in August, and</li>',
    })
    const other = mismatch({ expected: '<p>A</p>', actual: '<p>B</p>' })

    const { explained, unexplained } = classifyMismatches(
      [og, size, month, other],
      new Set(['hash-a'])
    )

    expect(explained).toEqual({
      ogImageIsNotAnImageInStrapi: [og],
      imageDimensionsMissingInStrapi: [size],
      monthNameFixedInFiles: [month],
    })
    expect(unexplained).toEqual([other])
  })

  it('leaves a dropped OG image unexplained when the upload is an image', () => {
    const og = mismatch({
      field: 'ogImage',
      expected: { url: 'hash-a', width: 1200, height: 630 },
      actual: undefined,
    })

    expect(classifyMismatches([og], new Set()).unexplained).toEqual([og])
  })
})
