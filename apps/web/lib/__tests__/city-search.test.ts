import { COUNTRY_OPTIONS } from '@repo/funnel'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { searchCities } from '../city-search'

const signal = new AbortController().signal
const country = (code: string) =>
  COUNTRY_OPTIONS.find((option) => option.code === code)!.label

describe('searchCities', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('uses the bundled snapshot when the cities API is unavailable', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new TypeError('Request blocked'))
    vi.stubGlobal('fetch', fetchMock)

    expect((await searchCities('seo', signal))[0]).toEqual({
      name: 'Seoul',
      country: country('KR'),
    })
    expect(await searchCities('Anyigba', signal)).toContainEqual({
      name: 'Anyigba',
      country: country('NG'),
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('ignores case and accents and searches the city part before a comma', async () => {
    expect((await searchCities(' SAO PAULO, Brazil ', signal))[0]).toEqual({
      name: 'São Paulo',
      country: country('BR'),
    })
  })

  test('returns the canonical city for a local spelling or a district', async () => {
    expect(await searchCities('Lisboa', signal)).toContainEqual({
      name: 'Lisbon',
      country: country('PT'),
    })
    expect(await searchCities('Vaugirard', signal)).toContainEqual({
      name: 'Paris',
      country: country('FR'),
    })
  })

  test('keeps distinct countries and removes duplicate city-country suggestions', async () => {
    const results = await searchCities('London', signal)
    expect(results).toEqual(
      expect.arrayContaining([
        { name: 'London', country: country('GB') },
        { name: 'London', country: country('CA') },
      ])
    )
    expect(
      new Set(results.map(({ name, country }) => `${name}|${country}`)).size
    ).toBe(results.length)
  })

  test('still finds a city with one typo in the first letter', async () => {
    expect(await searchCities('Xeoul', signal)).toEqual([
      { name: 'Seoul', country: country('KR') },
    ])
  })

  test('returns no suggestions when the caller has cancelled the search', async () => {
    const controller = new AbortController()
    const result = searchCities('Seoul', controller.signal)
    controller.abort()
    expect(await result).toEqual([])
  })
})

test('every country option has its own ISO code', () => {
  const codes = COUNTRY_OPTIONS.map((option) => option.code)
  expect(codes.every((code) => /^[A-Z]{2}$/.test(code))).toBe(true)
  expect(new Set(codes).size).toBe(codes.length)
})
