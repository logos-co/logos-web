import { afterEach, describe, expect, it, vi } from 'vitest'
import { parsePrizeMarkdown } from '@/lib/lambda-prizes-github'

const href =
  'https://github.com/logos-co/lambda-prize/blob/master/prizes/LP-0028.md'
const prize = (lines: string[]) =>
  parsePrizeMarkdown(
    [
      '# LP-0028: Maker Operation [OPEN]',
      '**`Status: Open`**',
      '## Prize Structure',
      ...lines,
      '- **Effort:** Small',
    ].join('\n'),
    'LP-0028',
    href
  )

describe('parsePrizeMarkdown', () => {
  afterEach(() => vi.restoreAllMocks())

  it('reads the total prize line', () => {
    expect(prize(['- **Total Prize:** $5,000'])?.amount).toBe(5000)
  })

  it('reads the total pool from a prize line', () => {
    expect(
      prize(['- **Prize:** $1000, up to 3 payouts (total prize pool of $3000)'])
        ?.amount
    ).toBe(3000)
  })

  it('reads a single prize line amount', () => {
    expect(prize(['- **Prize:** $1,500'])?.amount).toBe(1500)
  })

  it('prefers the total prize line', () => {
    expect(
      prize(['- **Prize:** $1000', '- **Total Prize:** $2500'])?.amount
    ).toBe(2500)
  })

  it('skips an open prize without a readable amount', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(prize(['- **Total Prize:** $TBD'])).toBeNull()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('LP-0028'))
  })

  it('still throws on an invalid heading', () => {
    expect(() => parsePrizeMarkdown('# Nope', 'LP-0028', href)).toThrow(
      'Invalid title or status in LP-0028'
    )
  })
})
