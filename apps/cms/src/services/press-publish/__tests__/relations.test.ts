import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { BranchSyncResult } from '@repo/content/github'
import { PRESS_AUTHORS_PATH, PRESS_TAGS_PATH } from '@repo/content/schemas'
import type { Payload, TypedUser } from 'payload'

import {
  createPressPublish,
  OTHER_CHANGES_MESSAGE,
  type PressPublishDependencies,
  type PressPublishInput,
} from '../publish-record'
import { describePressRecord } from '../records'

const RECORD_PATH = 'content/press/articles/private-by-default/index.json'
const RECORD_BODY = 'content/press/articles/private-by-default/body.html'

const record = describePressRecord(
  'press-articles',
  {
    id: 3,
    _status: 'published',
    slug: 'private-by-default',
    title: 'Private by default',
  },
  undefined,
  [],
  [
    { kind: 'authors', path: PRESS_AUTHORS_PATH, slugs: ['jane'] },
    { kind: 'tags', path: PRESS_TAGS_PATH, slugs: ['privacy'] },
  ]
)

const list = (...slugs: string[]) =>
  JSON.stringify({ items: slugs.map((slug) => ({ slug, name: slug })) })

interface Pending {
  pullRequestNumber: number
  commitSha: string
  writes: Record<string, string>
}

const synced: BranchSyncResult = {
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
}

const setup = (
  open: Record<string, Pending>,
  overrides: Partial<PressPublishDependencies> = {},
  staging: { authors: string[]; tags: string[] } = {
    authors: ['old'],
    tags: ['old'],
  }
) => {
  const calls: unknown[][] = []
  const develop = new Map<string, string>([
    [PRESS_AUTHORS_PATH, list(...staging.authors)],
    [PRESS_TAGS_PATH, list(...staging.tags)],
  ])
  const master = new Map<string, string>()
  const pending = new Map(Object.entries(open))
  pending.set(RECORD_PATH, {
    pullRequestNumber: 12,
    commitSha: 'c'.repeat(40),
    writes: { [RECORD_PATH]: '{}', [RECORD_BODY]: '' },
  })
  const dependencies: PressPublishDependencies = {
    provider: 'vercel',
    branches: () => ({ staging: 'develop', production: 'master' }),
    loadRecord: async () => record,
    unpublish: async () => null,
    findOpenChangeRequest: async (_payload, path) => {
      const found = pending.get(path)
      return found
        ? {
            pullRequestNumber: found.pullRequestNumber,
            commitSha: found.commitSha,
          }
        : null
    },
    mergeContentPullRequest: async (input) => {
      calls.push(['merge', input.pullRequestNumber, input.headSha, input.user])
      const [path, found] = [...pending].find(
        ([, entry]) => entry.pullRequestNumber === input.pullRequestNumber
      )!
      for (const [file, text] of Object.entries(found.writes))
        develop.set(file, text)
      pending.delete(path)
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
      (branch === 'develop' ? develop : master).get(path) ?? null,
    triggerPublish: async (environment) => {
      calls.push(['build', environment])
      return { environment, label: environment }
    },
    productionAllowed: () => true,
    pendingPromotion: async () => ({
      stagingSha: 'f'.repeat(40),
      contentOnly: true,
      paths: [...new Set([...develop.keys()])],
    }),
    syncProductionToStaging: async (options) => {
      calls.push(['sync', options.expectedStagingSha])
      for (const [file, text] of develop) master.set(file, text)
      return synced
    },
    awaitingLiveBuild: async () => false,
    recordPromotion: async () => undefined,
    recordProductionPublish: async () => undefined,
    notify: async () => 'disabled',
    ...overrides,
  }
  return { calls, publish: createPressPublish(dependencies) }
}

const authorsChange: Record<string, Pending> = {
  [PRESS_AUTHORS_PATH]: {
    pullRequestNumber: 20,
    commitSha: 'a'.repeat(40),
    writes: { [PRESS_AUTHORS_PATH]: list('old', 'jane') },
  },
}
const tagsChange: Record<string, Pending> = {
  [PRESS_TAGS_PATH]: {
    pullRequestNumber: 21,
    commitSha: 'b'.repeat(40),
    writes: { [PRESS_TAGS_PATH]: list('old', 'privacy') },
  },
}

const input = (
  target: PressPublishInput['target'],
  user = { id: 7 } as TypedUser
): PressPublishInput => ({
  payload: {} as Payload,
  user,
  collection: 'press-articles',
  id: 3,
  target,
  action: 'publish',
})

const stepsOf = (result: { steps: { key: string; status: string }[] }) =>
  result.steps.map((step) => [step.key, step.status])

const merges = (calls: unknown[][]) =>
  calls.filter(([name]) => name === 'merge').map(([, number]) => number)

describe('press publish with linked authors and tags', () => {
  it('skips the step when nothing is open', async () => {
    const { publish, calls } = setup(
      {},
      {},
      {
        authors: ['jane'],
        tags: ['privacy'],
      }
    )
    const result = await publish(input('staging'))
    assert.equal(result.ok, true)
    assert.deepEqual(stepsOf(result), [
      ['relations', 'skipped'],
      ['merge', 'done'],
      ['staging-build', 'done'],
    ])
    assert.deepEqual(merges(calls), [12])
  })

  it('merges an open authors change before the record', async () => {
    const { publish, calls } = setup(
      authorsChange,
      {},
      {
        authors: ['old'],
        tags: ['privacy'],
      }
    )
    const result = await publish(input('staging'))
    assert.equal(result.ok, true)
    assert.deepEqual(merges(calls), [20, 12])
    assert.deepEqual(result.steps[0], {
      key: 'relations',
      status: 'done',
      message: 'Merged the authors (PR #20) changes into develop.',
    })
  })

  it('merges an open tags change before the record', async () => {
    const { publish, calls } = setup(
      tagsChange,
      {},
      {
        authors: ['jane'],
        tags: ['old'],
      }
    )
    const result = await publish(input('staging'))
    assert.equal(result.ok, true)
    assert.deepEqual(merges(calls), [21, 12])
  })

  it('merges both lists, pinned to their head SHAs, as the publishing user', async () => {
    const { publish, calls } = setup({ ...authorsChange, ...tagsChange })
    const result = await publish(input('staging'))
    assert.equal(result.ok, true)
    assert.deepEqual(stepsOf(result), [
      ['relations', 'done'],
      ['merge', 'done'],
      ['staging-build', 'done'],
    ])
    assert.deepEqual(
      calls.filter(([name]) => name === 'merge'),
      [
        ['merge', 20, 'a'.repeat(40), { id: 7 }],
        ['merge', 21, 'b'.repeat(40), { id: 7 }],
        ['merge', 12, 'c'.repeat(40), { id: 7 }],
      ]
    )
    assert.match(result.steps[0]!.message, /authors \(PR #20\) and tags/)
  })

  it('stops before the record when a linked change cannot be merged', async () => {
    const calls: number[] = []
    const { publish } = setup(
      { ...authorsChange, ...tagsChange },
      {
        mergeContentPullRequest: async (request) => {
          calls.push(request.pullRequestNumber)
          throw new Error(
            'This PR has changed. Refresh the page and review it again.'
          )
        },
      }
    )
    const result = await publish(input('staging'))
    assert.equal(result.ok, false)
    assert.deepEqual(stepsOf(result), [['relations', 'failed']])
    assert.deepEqual(calls, [20])
    assert.match(result.error!, /authors list has a saved change/)
    assert.match(result.error!, /This PR has changed/)
  })

  it('stops when a slug is still missing after the merge', async () => {
    const { publish, calls } = setup({
      ...authorsChange,
      [PRESS_TAGS_PATH]: {
        pullRequestNumber: 21,
        commitSha: 'b'.repeat(40),
        writes: { [PRESS_TAGS_PATH]: list('old') },
      },
    })
    const result = await publish(input('staging'))
    assert.equal(result.ok, false)
    assert.deepEqual(stepsOf(result), [['relations', 'failed']])
    assert.match(result.error!, /staging branch is missing the tag privacy/)
    assert.deepEqual(merges(calls), [20, 21])
  })

  it('lets an editor release the linked lists with the record', async () => {
    const { publish, calls } = setup({ ...authorsChange, ...tagsChange })
    const result = await publish(input('live'))
    assert.equal(result.ok, true, result.error)
    assert.ok(
      calls.some((call) => call[0] === 'sync' && call[1] === 'f'.repeat(40))
    )
  })

  it('still refuses an editor when production lacks an unrelated list', async () => {
    const { publish, calls } = setup(
      { ...authorsChange, ...tagsChange },
      {
        loadRecord: async () => ({
          ...record,
          relations: record.relations.filter(({ kind }) => kind === 'authors'),
        }),
      }
    )
    const result = await publish(input('live'))
    assert.equal(result.error, OTHER_CHANGES_MESSAGE)
    assert.ok(!calls.some(([name]) => name === 'sync'))
  })

  it('lets an admin sync without the files check', async () => {
    const { publish, calls } = setup(
      { ...authorsChange, ...tagsChange },
      {
        pendingPromotion: async () => {
          throw new Error('admins skip the check')
        },
      }
    )
    const result = await publish(
      input('live', { id: 7, role: 'admin' } as unknown as TypedUser)
    )
    assert.equal(result.ok, true)
    assert.ok(calls.some((call) => call[0] === 'sync' && call[1] === undefined))
  })
})
