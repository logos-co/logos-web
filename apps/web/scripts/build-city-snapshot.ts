import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import {
  CITY_SHARD_COUNT,
  citySearchKey,
  citySearchShard,
} from '../lib/city-search'

type CityRow = [
  name: string,
  countryCode: string,
  population: number,
  names: string[],
  districts: string[],
  regions: string[],
]

type CitySnapshot = { source: string; cities: CityRow[] }

const snapshot = new URL('../lib/data/cities.snapshot.json', import.meta.url)
const output = new URL('../lib/data/cities/', import.meta.url)

function parseRow(row: string): CityRow {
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
  return [
    name,
    countryCode,
    Number(population),
    [...new Set([citySearchKey(name), ...names.split('|')])].filter(Boolean),
    districts
      .split('|')
      .filter(Boolean)
      .map((key) => key.split(':')[0]!),
    regions.split('|').filter(Boolean),
  ]
}

function writeCities(file: URL, source: string, rows: string[]) {
  const temporary = new URL(`${file.href}.${process.pid}.tmp`)
  writeFileSync(
    temporary,
    `{\n  "source": ${JSON.stringify(source)},\n  "cities": [\n    ${rows.join(',\n    ')}\n  ]\n}\n`
  )
  renameSync(temporary, file)
}

const input = process.argv[2]
if (input) {
  const rows = gunzipSync(readFileSync(input))
    .toString('utf8')
    .trimEnd()
    .split('\n')
  // Regional Newsletter also recognises this city in admin-acid's EXTRA_PLACES.
  rows.push('Anyigba\tNG\t0\tanyigba\t\t')
  const cities = rows.map(parseRow).sort((a, b) => b[2] - a[2])
  writeCities(
    snapshot,
    'GeoNames (https://www.geonames.org/), CC BY 4.0',
    cities.map((city) => JSON.stringify(city))
  )
}

const { source, cities } = JSON.parse(
  readFileSync(snapshot, 'utf8')
) as CitySnapshot
const shards = new Map<string, string[]>()
for (let id = 0; id < CITY_SHARD_COUNT; id++) {
  shards.set(String(id), [])
}
shards.set('typos', [])

for (const [
  name,
  countryCode,
  population,
  names,
  districts,
  regions,
] of cities) {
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

mkdirSync(output, { recursive: true })
for (const [shard, rows] of shards) {
  writeCities(new URL(`${shard}.json`, output), source, rows)
}
