import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { BranchSyncResult } from '@repo/content/github'
import type { Payload, TypedUser } from 'payload'

import { RELEASE_PR_PENDING_MESSAGE } from '../../content-workflow/promotion-messages'
import { DispatchUncertainError } from '../../site-publish/dispatch-error'
import { PublishBlockedError } from '../../site-publish/trigger-publish'
import {
  createPressPublish,
  LIVE_DISABLED_MESSAGE,
  OTHER_CHANGES_MESSAGE,
  type PressPublishDependencies,
  type PressPublishInput,
} from '../publish-record'
import { describePressRecord } from '../records'

const payload = {} as Payload
const user = { id: 7 } as TypedUser

const article = (published = true) =>
  describePressRecord('press-articles', {
    id: 3,
    _status: published ? 'published' : 'draft',
    slug: 'private-by-default',
    title: 'Private by default',
  })

const synced = (
  overrides: Partial<BranchSyncResult> = {}
): BranchSyncResult => ({
  comparison: {
    aheadBy: 1,
    productionBranch: 'master',
    productionSha: 'a',
    stagingBranch: 'develop',
    stagingSha: 'b',
    status: 'ahead',
  },
  decision: { kind: 'fast-forward', sha: 'b' },
  links: {
    compareUrl: 'https://github.com/o/r/compare/master...develop',
    productionBranchUrl: 'https://github.com/o/r/tree/master',
    stagingBranchUrl: 'https://github.com/o/r/tree/develop',
  },
  promotion: { kind: 'fast-forward' },
  updated: true,
  ...overrides,
})

const setup = (overrides: Partial<PressPublishDependencies> = {}) => {
  const calls: unknown[][] = []
  const files = new Map<string, Set<string>>([
    ['develop', new Set()],
    ['master', new Set()],
  ])
  const record = article()
  let open: { pullRequestNumber: number; commitSha: string } | null = {
    pullRequestNumber: 12,
    commitSha: 'c'.repeat(40),
  }
  const dependencies: PressPublishDependencies = {
    provider: 'vercel',
    branches: () => ({ staging: 'develop', production: 'master' }),
    loadRecord: async () => record,
    unpublish: async (input) => {
      calls.push(['unpublish', input.id])
      open = { pullRequestNumber: 13, commitSha: 'd'.repeat(40) }
      return open
    },
    findOpenChangeRequest: async (_payload, path) => {
      calls.push(['find', path])
      return open
    },
    mergeContentPullRequest: async (input) => {
      calls.push(['merge', input.pullRequestNumber, input.headSha, input.user])
      const staging = files.get('develop')!
      if (input.pullRequestNumber === 13) staging.clear()
      else for (const file of record.files) staging.add(file)
      open = null
      return {
        contentChangeRequestId: 1,
        merged: true,
        message: 'merged',
        pullRequestNumber: input.pullRequestNumber,
        pullRequestUrl: `https://github.com/o/r/pull/${input.pullRequestNumber}`,
        sha: 'e'.repeat(40),
      }
    },
    readFile: async (path, branch) =>
      files.get(branch)?.has(path) ? '{}' : null,
    triggerPublish: async (environment) => {
      calls.push(['build', environment])
      return {
        environment,
        label: environment === 'dev' ? 'staging.example' : 'logos.co',
      }
    },
    productionAllowed: () => true,
    pendingPromotion: async () => null,
    syncProductionToStaging: async (options) => {
      calls.push(
        options.expectedStagingSha
          ? ['sync', options.expectedStagingSha]
          : ['sync']
      )
      files.set('master', new Set(files.get('develop')))
      return synced()
    },
    awaitingLiveBuild: async () => false,
    recordPromotion: async ({ userId }) => {
      calls.push(['promotedBy', userId])
    },
    recordProductionPublish: async ({ userId }) => {
      calls.push(['publishedBy', userId])
    },
    notify: async (action, notified) => {
      calls.push(['notify', action, notified.liveUrl])
      return 'sent'
    },
    ...overrides,
  }
  return {
    calls,
    files,
    publish: createPressPublish(dependencies),
    setOpen: (value: typeof open) => {
      open = value
    },
  }
}

const input = (
  target: PressPublishInput['target'],
  action: PressPublishInput['action'] = 'publish'
): PressPublishInput => ({
  payload,
  user,
  collection: 'press-articles',
  id: 3,
  target,
  action,
})

describe('press one-click publish', () => {
  it('merges the record PR and builds staging', async () => {
    const { publish, calls } = setup()
    const result = await publish(input('staging'))
    assert.equal(result.ok, true)
    assert.deepEqual(
      result.steps.map((step) => [step.key, step.status]),
      [
        ['merge', 'done'],
        ['staging-build', 'done'],
      ]
    )
    assert.deepEqual(calls, [
      ['find', 'content/press/articles/private-by-default/index.json'],
      ['merge', 12, 'c'.repeat(40), { id: 7 }],
      ['build', 'dev'],
    ])
  })

  it('publishes live: merge, promote, live build, audit and Discord', async () => {
    const { publish, calls } = setup()
    const result = await publish(input('live'))
    assert.equal(result.ok, true)
    assert.deepEqual(
      result.steps.map((step) => [step.key, step.status]),
      [
        ['merge', 'done'],
        ['promote', 'done'],
        ['live-build', 'done'],
        ['notify', 'done'],
      ]
    )
    assert.deepEqual(calls.slice(2), [
      ['sync'],
      ['promotedBy', 7],
      ['build', 'production'],
      ['publishedBy', 7],
      [
        'notify',
        'published',
        'https://logos.co/media/article/private-by-default',
      ],
    ])
  })

  for (const [awaiting, expected] of [
    [
      false,
      [
        ['merge', 'skipped'],
        ['promote', 'skipped'],
        ['live-build', 'skipped'],
      ],
    ],
    [
      true,
      [
        ['merge', 'skipped'],
        ['promote', 'skipped'],
        ['live-build', 'done'],
        ['notify', 'done'],
      ],
    ],
  ] as const) {
    it(`handles a record already on production (awaiting a live build: ${awaiting})`, async () => {
      const { publish, files, calls, setOpen } = setup({
        awaitingLiveBuild: async () => awaiting,
        syncProductionToStaging: async () =>
          synced({
            decision: { kind: 'already-synced', sha: 'b' },
            promotion: undefined,
            updated: false,
          }),
      })
      setOpen(null)
      const path = 'content/press/articles/private-by-default/index.json'
      files.get('develop')!.add(path)
      files.get('master')!.add(path)
      const result = await publish(input('live'))
      assert.equal(result.ok, true)
      assert.equal(result.alreadyLive, awaiting ? undefined : true)
      assert.deepEqual(
        result.steps.map((step) => [step.key, step.status]),
        expected
      )
      assert.equal(
        calls.some(([name]) => name === 'notify' || name === 'build'),
        awaiting
      )
      assert.ok(!calls.some(([name]) => name === 'promotedBy'))
    })
  }

  it('reports a retraction already gone from live without a build or Discord', async () => {
    const { publish, calls, setOpen } = setup({
      loadRecord: async () => article(false),
      syncProductionToStaging: async () =>
        synced({
          decision: { kind: 'already-synced', sha: 'b' },
          promotion: undefined,
          updated: false,
        }),
    })
    setOpen(null)
    const result = await publish(input('live', 'retract'))
    assert.equal(result.alreadyLive, true)
    assert.match(result.steps.at(-1)!.message, /Already removed from live/)
    assert.ok(!calls.some(([name]) => name === 'notify' || name === 'build'))
  })

  it('refuses a draft record', async () => {
    const { publish, calls } = setup({ loadRecord: async () => article(false) })
    const result = await publish(input('staging'))
    assert.equal(result.ok, false)
    assert.match(result.error!, /Publish changes first/)
    assert.deepEqual(calls, [])
  })

  it('stops when the record is not on staging after the merge step', async () => {
    const { publish, calls, setOpen } = setup()
    setOpen(null)
    const result = await publish(input('staging'))
    assert.equal(result.ok, false)
    assert.equal(result.steps.at(-1)?.key, 'merge')
    assert.match(result.error!, /does not have this record yet/)
    assert.ok(!calls.some(([name]) => name === 'build'))
  })

  it('reports a refused merge in plain words and builds nothing', async () => {
    const { publish, calls } = setup({
      mergeContentPullRequest: async () => {
        throw new Error(
          'This PR has changed. Refresh the page and review it again.'
        )
      },
    })
    const result = await publish(input('live'))
    assert.deepEqual(result.steps, [
      {
        key: 'merge',
        status: 'failed',
        message: 'This PR has changed. Refresh the page and review it again.',
      },
    ])
    assert.ok(!calls.some(([name]) => name === 'sync' || name === 'build'))
  })

  it('keeps the merge when a busy staging build blocks the dispatch', async () => {
    const { publish } = setup({
      triggerPublish: async () => {
        throw new PublishBlockedError(
          'A site build is queued or running. Wait for it to finish.'
        )
      },
    })
    const result = await publish(input('staging'))
    assert.equal(result.ok, false)
    assert.deepEqual(
      result.steps.map((step) => [step.key, step.status]),
      [
        ['merge', 'done'],
        ['staging-build', 'failed'],
      ]
    )
    assert.match(result.error!, /Wait for it to finish/)
  })

  it('surfaces an uncertain live dispatch without recording a publish', async () => {
    const { publish, calls } = setup({
      triggerPublish: async () => {
        throw new DispatchUncertainError(new Error('socket hang up'))
      },
    })
    const result = await publish(input('live'))
    assert.equal(result.steps.at(-1)?.key, 'live-build')
    assert.match(result.error!, /did not confirm the build request/)
    assert.ok(
      !calls.some(([name]) => name === 'publishedBy' || name === 'notify')
    )
  })

  it('stops at a release PR and does not build production', async () => {
    const { publish, calls } = setup({
      syncProductionToStaging: async () =>
        synced({
          promotion: {
            kind: 'release-pr-pending',
            pullRequestNumber: 5,
            pullRequestUrl: 'https://github.com/o/r/pull/5',
          },
          updated: false,
        }),
    })
    const result = await publish(input('live'))
    assert.equal(result.error, RELEASE_PR_PENDING_MESSAGE)
    assert.equal(result.steps.at(-1)?.key, 'promote')
    assert.ok(!calls.some(([name]) => name === 'build'))
  })

  it('stops when production is blocked', async () => {
    const { publish } = setup({
      syncProductionToStaging: async () =>
        synced({
          decision: { kind: 'blocked', reason: 'master has diverged' },
          promotion: undefined,
          updated: false,
        }),
    })
    const result = await publish(input('live'))
    assert.equal(result.error, 'master has diverged')
  })

  it('still reports success when only Discord fails', async () => {
    const { publish } = setup({
      notify: async () => {
        throw new Error('Discord refused the notification (500).')
      },
    })
    const result = await publish(input('live'))
    assert.equal(result.ok, true)
    assert.deepEqual(result.steps.at(-1), {
      key: 'notify',
      status: 'failed',
      message: 'Discord refused the notification (500).',
    })
  })

  it('retracts a published record from live through a removal PR', async () => {
    const { publish, calls, files } = setup()
    for (const file of article().files) {
      files.get('develop')!.add(file)
      files.get('master')!.add(file)
    }
    const result = await publish(input('live', 'retract'))
    assert.equal(result.ok, true)
    assert.deepEqual(
      result.steps.map((step) => [step.key, step.status]),
      [
        ['unpublish', 'done'],
        ['merge', 'done'],
        ['promote', 'done'],
        ['live-build', 'done'],
        ['notify', 'done'],
      ]
    )
    assert.deepEqual(calls[0], ['unpublish', 3])
    assert.deepEqual(calls[1]?.slice(0, 2), ['merge', 13])
    assert.deepEqual(calls.at(-1)?.slice(0, 2), ['notify', 'unpublished'])
  })

  it('refuses to build a retraction while files remain on staging', async () => {
    const { publish, files, calls, setOpen } = setup({
      loadRecord: async () => article(false),
    })
    setOpen(null)
    files
      .get('develop')!
      .add('content/press/articles/private-by-default/body.html')
    const result = await publish(input('staging', 'retract'))
    assert.equal(result.ok, false)
    assert.match(result.error!, /still has files/)
    assert.match(result.error!, /Publish the record again, then retract it\./)
    assert.doesNotMatch(result.error!, /Unpublish/)
    assert.ok(!calls.some(([name]) => name === 'build'))
  })

  it('refuses live publishing from a record on the infrastructure provider', async () => {
    const { publish, calls } = setup({ provider: 'infra' })
    const result = await publish(input('live'))
    assert.match(result.error!, /needs the Vercel provider/)
    assert.deepEqual(calls, [])
  })
  it('stops when the record cannot be unpublished', async () => {
    const { publish, calls } = setup({
      unpublish: async () => {
        throw new Error('The article "X" is still used by Y.')
      },
    })
    const result = await publish(input('live', 'retract'))
    assert.deepEqual(result.steps, [
      {
        key: 'unpublish',
        status: 'failed',
        message: 'The article "X" is still used by Y.',
      },
    ])
    assert.deepEqual(calls, [])
  })
  it('refuses live actions where production actions are disabled, without touching anything', async () => {
    for (const action of ['publish', 'retract'] as const) {
      const { publish, calls } = setup({ productionAllowed: () => false })
      const result = await publish(input('live', action))
      assert.equal(result.error, LIVE_DISABLED_MESSAGE)
      assert.deepEqual(calls, [])
    }
    const { publish } = setup({ productionAllowed: () => false })
    assert.equal((await publish(input('staging'))).ok, true)
  })

  it('lets an editor promote only this record and pins the checked commit', async () => {
    const { publish, calls } = setup({
      pendingPromotion: async () => ({
        stagingSha: 'f'.repeat(40),
        contentOnly: true,
        paths: [
          'content/press/articles/private-by-default/index.json',
          'apps/web/public/cms/uploads/cover.png',
        ],
      }),
    })
    assert.equal((await publish(input('live'))).ok, true)
    assert.ok(
      calls.some((call) => call[0] === 'sync' && call[1] === 'f'.repeat(40))
    )
  })

  it('pins the checked commit when production already matches staging', async () => {
    const { publish, calls } = setup({
      pendingPromotion: async () => ({
        stagingSha: 'f'.repeat(40),
        contentOnly: true,
        paths: [],
      }),
    })
    assert.equal((await publish(input('live'))).ok, true)
    assert.ok(
      calls.some((call) => call[0] === 'sync' && call[1] === 'f'.repeat(40))
    )
  })

  it('treats the old directory of a renamed record as its own', async () => {
    const renamed = describePressRecord(
      'press-articles',
      {
        id: 3,
        _status: 'published',
        slug: 'private-by-default',
        title: 'Private by default',
      },
      undefined,
      ['content/press/articles/old-slug']
    )
    const { publish } = setup({
      loadRecord: async () => renamed,
      pendingPromotion: async () => ({
        stagingSha: 'f'.repeat(40),
        contentOnly: true,
        paths: [
          'content/press/articles/private-by-default/index.json',
          'content/press/articles/old-slug/index.json',
          'content/press/articles/old-slug/body.mdx',
        ],
      }),
    })
    assert.equal((await publish(input('live'))).ok, true)
  })

  it('refuses an editor when production is behind on other changes', async () => {
    for (const pending of [
      {
        stagingSha: 'f',
        contentOnly: true,
        paths: ['content/pages/en/home.json'],
      },
      { stagingSha: 'f', contentOnly: false, paths: [] },
    ]) {
      const { publish, calls } = setup({
        pendingPromotion: async () => pending,
      })
      const result = await publish(input('live'))
      assert.equal(result.error, OTHER_CHANGES_MESSAGE)
      assert.equal(result.steps.at(-1)?.key, 'promote')
      assert.ok(!calls.some(([name]) => name === 'sync' || name === 'build'))
    }
  })

  it('lets an admin run the full Sync production', async () => {
    const { publish, calls } = setup({
      pendingPromotion: async () => {
        throw new Error('admins skip the check')
      },
    })
    const result = await publish({
      ...input('live'),
      user: { id: 7, role: 'admin' } as unknown as TypedUser,
    })
    assert.equal(result.ok, true)
    assert.ok(calls.some((call) => call.length === 1 && call[0] === 'sync'))
  })
  it('merges the commit its own retraction produced, not a stale mirror', async () => {
    let mirror: { pullRequestNumber: number; commitSha: string } | null = {
      pullRequestNumber: 472,
      commitSha: 'a'.repeat(40),
    }
    const merged: unknown[] = []
    const { publish, files } = setup({
      unpublish: async () => ({
        pullRequestNumber: 472,
        commitSha: 'b'.repeat(40),
      }),
      findOpenChangeRequest: async () => mirror,
      mergeContentPullRequest: async (request) => {
        merged.push([request.pullRequestNumber, request.headSha])
        mirror = null
        return {
          contentChangeRequestId: 1,
          merged: true,
          message: 'merged',
          pullRequestNumber: request.pullRequestNumber,
          pullRequestUrl: 'https://github.com/o/r/pull/472',
          sha: 'e'.repeat(40),
        }
      },
    })
    files.get('develop')!.clear()
    const result = await publish(input('staging', 'retract'))
    assert.equal(result.ok, true)
    assert.deepEqual(merged, [[472, 'b'.repeat(40)]])
  })

  it('retracts a record whose files are already gone without opening a PR', async () => {
    const { publish, calls } = setup({ unpublish: async () => null })
    const result = await publish(input('staging', 'retract'))
    assert.equal(result.ok, true)
    assert.ok(!calls.some(([name]) => name === 'merge'))
  })
})
