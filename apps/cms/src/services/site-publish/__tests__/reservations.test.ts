import assert from 'node:assert/strict'
import { it } from 'node:test'
import { withPublishReservation } from '../reservations'
import { buildPublishStatus } from '../publish-status'
import { memoryReservations, run } from './fixtures'

it('keeps both buttons blocked until the reserved build becomes visible', async () => {
  const reservations = memoryReservations()
  await reservations.acquire('dev', 10)
  let builds = [run()]
  const load = withPublishReservation(
    async () => ({
      fetchedAt: '',
      status: buildPublishStatus({ dev: builds, production: [] }),
    }),
    reservations
  )
  assert.equal((await load()).status.dev.canPublish, false)
  assert.equal((await load()).status.production.canPublish, false)
  builds = [run({ id: -123, state: 'queued', succeeded: false })]
  assert.equal((await load()).status.dev.canPublish, false)
  assert.deepEqual(await reservations.read(), [])
  builds = [run({ id: 11 })]
  assert.equal((await load()).status.production.canPublish, true)
})

it('recognises a new finished build even if polling missed the queue', async () => {
  const reservations = memoryReservations()
  await reservations.acquire('dev', 10)
  const load = withPublishReservation(
    async () => ({
      fetchedAt: '',
      status: buildPublishStatus({ dev: [run({ id: 11 })], production: [] }),
    }),
    reservations
  )
  assert.equal((await load()).status.dev.canPublish, true)
  assert.deepEqual(await reservations.read(), [])
})

it('does not clear a newer reservation with an older request token', async () => {
  const reservations = memoryReservations()
  const first = await reservations.acquire('dev', 10)
  await reservations.release(first!.token)
  const next = await reservations.acquire('production', 20)
  await reservations.release(first!.token)
  assert.deepEqual(await reservations.read(), [next])
})

it('keeps one reservation per environment', async () => {
  const reservations = memoryReservations()
  assert.ok(await reservations.acquire('dev', 10))
  assert.equal(await reservations.acquire('dev', 10), null)
  assert.ok(await reservations.acquire('production', 20))
  assert.equal((await reservations.read()).length, 2)
})

it('lets an expired reservation lapse so a new request can take it', async () => {
  const clock = { now: 0 }
  const reservations = memoryReservations(clock, 1_000)
  const stuck = await reservations.acquire('dev', 10)
  clock.now = 999
  assert.equal(await reservations.acquire('dev', 10), null)
  clock.now = 1_000
  assert.deepEqual(await reservations.read(), [])
  const next = await reservations.acquire('dev', 10)
  assert.notEqual(next?.token, stuck?.token)
  await reservations.release(stuck!.token)
  assert.deepEqual(await reservations.read(), [next])
})

it('blocks only the reserved environment on Vercel', async () => {
  const reservations = memoryReservations()
  await reservations.acquire('dev', 10)
  const load = withPublishReservation(
    async () => ({
      fetchedAt: '',
      status: buildPublishStatus({ dev: [run()], production: [] }, 'vercel'),
    }),
    reservations,
    'vercel'
  )
  const { status } = await load()
  assert.equal(status.dev.canPublish, false)
  assert.equal(status.dev.blockedReasonKey, 'requestPending')
  assert.equal(status.production.canPublish, true)
})
