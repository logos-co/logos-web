import { afterEach, describe, expect, test, vi } from 'vitest'

import * as sync from '../content-sync'
import { getSocialProofStats } from '../social-proof-stats'

const jsonResponse = (payload: unknown): Response =>
  ({
    ok: true,
    status: 200,
    json: async () => payload,
  }) as unknown as Response

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getSocialProofStats', () => {
  test('maps contribution API totals for the home social proof cards', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        stg_external_contributors_agg_total_ext_contributions: [
          {
            total_commits: 3441,
            total_external_collaborators: 218,
            total_repositories: 341,
          },
        ],
      })
    )

    await expect(getSocialProofStats()).resolves.toEqual({
      contributions: '3,441',
      contributors: '218',
      repositories: '341',
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://hasura.bi.status.im/api/rest/contributions/count_all',
      { cache: 'force-cache', signal: expect.any(AbortSignal) }
    )
  })

  test('flags partial totals while preserving a real zero on the homepage', async () => {
    const report = vi.spyOn(sync, 'recordContentSync')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        stg_external_contributors_agg_total_ext_contributions: [
          { total_commits: 0, total_repositories: 2 },
        ],
      })
    )
    await expect(getSocialProofStats()).resolves.toEqual({
      contributions: '0',
      contributors: '218',
      repositories: '2',
    })
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'Contributions', status: 'fallback' })
    )
  })

  test('keeps the requested stats as build fallback when the APIs fail', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'))

    await expect(getSocialProofStats()).resolves.toEqual({
      contributions: '3,441',
      contributors: '218',
      repositories: '341',
    })
  })
})
