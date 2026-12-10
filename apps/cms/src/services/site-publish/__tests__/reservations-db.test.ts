import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { it } from 'node:test'
import { Pool } from 'pg'
import type { Payload } from 'payload'
import { createPublishReservations } from '../reservations'

it(
  'keeps one expiring Postgres reservation per environment',
  { skip: !process.env.CMS_TEST_DATABASE_URL },
  async () => {
    const pool = new Pool({
      connectionString: process.env.CMS_TEST_DATABASE_URL,
    })
    const schema = 'cms_test_' + randomUUID().replaceAll('-', '')
    try {
      await pool.query(`CREATE SCHEMA "${schema}";
      CREATE TABLE "${schema}".site_publish_reservations (
        id serial PRIMARY KEY, key varchar NOT NULL UNIQUE, token varchar NOT NULL,
        environment varchar NOT NULL, baseline_build numeric NOT NULL,
        expires_at timestamptz NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now()
      );`)
      const db = { pool, schemaName: schema } as unknown as Pick<
        Payload['db'],
        'pool' | 'schemaName'
      >
      const reservations = createPublishReservations(db, 300)
      const results = await Promise.all([
        reservations.acquire('dev', 1),
        reservations.acquire('dev', 1),
        reservations.acquire('production', 2),
      ])
      assert.equal(results.filter(Boolean).length, 2)
      assert.deepEqual(
        (await reservations.read()).map((row) => [
          row.environment,
          row.baselineBuild,
        ]),
        [
          ['dev', 1],
          ['production', 2],
        ]
      )
      const stuck = (await reservations.read())[0]!
      await sleep(400)
      assert.deepEqual(await reservations.read(), [])
      const next = await reservations.acquire('dev', 5)
      assert.ok(next)
      await reservations.release(stuck.token)
      assert.deepEqual(await reservations.read(), [next])
    } finally {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`)
      await pool.end()
    }
  }
)
