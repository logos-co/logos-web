import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { setGithubConfig, type GithubConfig } from '@repo/content/github'

import { createGithubPublishClient, getGithubPublishClient } from '../github'
import { buildPublishStatus } from '../publish-status'
import { createTriggerPublish } from '../trigger-publish'
import { withPublishReservation } from '../reservations'
import {
  createSimulatedPublishApi,
  getSimulatedRunStore,
} from '../simulated-runs'
import { memoryReservations } from './fixtures'

const setup = () => {
  const store = { runs: [], lastId: 0 }
  const logs: unknown[] = []
  const api = createSimulatedPublishApi(
    'develop',
    store,
    () => new Date('2026-12-14T10:00:00Z')
  )
  const client = createGithubPublishClient(api, 'develop', 'vercel')
  const loadStatus = async () => {
    const [dev, production] = await Promise.all([
      client.listRuns('dev'),
      client.listRuns('production'),
    ])
    return {
      fetchedAt: '',
      status: buildPublishStatus({ dev, production }, 'vercel'),
    }
  }
  return { store, client, loadStatus, logs }
}

describe('simulated site builds', () => {
  it('records a finished, successful run per dispatch and logs it', async () => {
    const { client } = setup()
    const original = console.info
    const logged: string[] = []
    console.info = (message: string) => logged.push(message)
    try {
      await client.dispatch('dev')
      await client.dispatch('dev')
      await client.dispatch('production')
    } finally {
      console.info = original
    }
    const dev = await client.listRuns('dev')
    assert.equal(dev.length, 2)
    assert.ok(dev[0]!.id > dev[1]!.id)
    assert.deepEqual(
      dev.map((run) => [run.state, run.succeeded]),
      [
        ['finished', true],
        ['finished', true],
      ]
    )
    assert.equal((await client.listRuns('production')).length, 1)
    assert.equal(logged.length, 3)
    assert.match(logged[0]!, /simulated a successful dev build/)
  })

  it('confirms the reservation so the next request is not blocked', async () => {
    const { client, loadStatus } = setup()
    const reservations = memoryReservations()
    const trigger = createTriggerPublish({
      dispatch: (environment) => client.dispatch(environment),
      loadStatus,
      provider: 'vercel',
      reservations,
    })
    const original = console.info
    console.info = () => undefined
    try {
      await trigger('dev')
      const status = await withPublishReservation(
        loadStatus,
        reservations,
        'vercel'
      )()
      assert.equal(status.status.dev.canPublish, true)
      assert.equal(status.status.dev.latestRun?.succeeded, true)
      assert.deepEqual(await reservations.read(), [])
      await trigger('dev')
    } finally {
      console.info = original
    }
  })

  it('serves the CMS publish client from the simulated runs only in stub mode', async () => {
    setGithubConfig({
      owner: 'logos-co',
      repo: 'logos-web',
      stagingBranch: 'develop',
    } as GithubConfig)
    const previous = { ...process.env }
    process.env.SITE_PUBLISH_DISPATCH_STUB = 'true'
    Object.assign(process.env, { NODE_ENV: 'development' })
    delete process.env.VERCEL
    const original = console.info
    console.info = () => undefined
    try {
      getSimulatedRunStore().runs = []
      await getGithubPublishClient().dispatch('production')
      assert.equal(
        (await getGithubPublishClient().listRuns('production')).length,
        1
      )
      Object.assign(process.env, { NODE_ENV: 'production' })
      assert.throws(() => getGithubPublishClient(), /GITHUB_APP|app/i)
    } finally {
      console.info = original
      process.env = previous
    }
  })
})
