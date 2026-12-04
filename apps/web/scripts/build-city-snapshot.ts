import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

import {
  CITY_SHARD_COUNT,
  citySearchKey,
  citySearchShard,
} from '../lib/city-search'

const input = process.argv[2]
if (!input) {
  throw new Error(
    'Usage: tsx scripts/build-city-snapshot.ts /path/to/cities.tsv.gz'
  )
}

const output = new URL('../lib/data/cities/', import.meta.url)
const source = 'GeoNames (https://www.geonames.org/), CC BY 4.0'
const rows = gunzipSync(readFileSync(input))
  .toString('utf8')
  .trimEnd()
  .split('\n')
const shards = new Map<string, string[]>()
for (let id = 0; id < CITY_SHARD_COUNT; id++) {
  shards.set(String(id), [])
}
shards.set('typos', [])

// Regional Newsletter also recognises this city in admin-acid's EXTRA_PLACES.
rows.push('Anyigba\tNG\t0\tanyigba\t\t')

function parseRow(row: string) {
  const [
    name,
    countryCode,
    population,
    names = '',
    regions = '',
    districts = '',
  ] = row.split('\t')
  if (!name || !countryCode || population === undefined) {
    throw new Error(`Invalid city row: ${row}`)
  }
  return {
    name,
    countryCode,
    population: Number(population),
    names: [...new Set([citySearchKey(name), ...names.split('|')])].filter(
      Boolean
    ),
    districts: districts
      .split('|')
      .filter(Boolean)
      .map((key) => key.split(':')[0]!),
    regions: regions.split('|').filter(Boolean),
  }
}

const places = rows.map(parseRow).sort((a, b) => b.population - a.population)
for (const {
  name,
  countryCode,
  population,
  names,
  districts,
  regions,
} of places) {
  const keys = [...names, ...districts, ...regions]
  const cityShards = new Set(keys.map(citySearchShard))
  for (const shard of cityShards) {
    const inShard = (key: string) => citySearchShard(key) === shard
    shards
      .get(shard)!
      .push(
        JSON.stringify([
          name,
          countryCode,
          names.filter(inShard),
          districts.filter(inShard),
          regions.filter(inShard),
        ])
      )
  }
  if (population > 100_000) {
    shards
      .get('typos')!
      .push(JSON.stringify([name, countryCode, names, [], []]))
  }
}

mkdirSync(fileURLToPath(output), { recursive: true })
for (const [shard, cities] of shards) {
  writeFileSync(
    new URL(`${shard}.json`, output),
    `{\n  "source": ${JSON.stringify(source)},\n  "cities": [\n    ${cities.join(',\n    ')}\n  ]\n}\n`
  )
}
