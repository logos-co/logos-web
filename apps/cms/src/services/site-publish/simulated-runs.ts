import { SITE_PUBLISH_RUN_PREFIX } from '@repo/content/github'

import type { GithubPublishApi, GithubWorkflowRun } from './github'

export interface SimulatedRunStore {
  runs: GithubWorkflowRun[]
  lastId: number
}

const globalStore = globalThis as typeof globalThis & {
  __cmsSimulatedSiteRuns?: SimulatedRunStore
}

export const getSimulatedRunStore = (): SimulatedRunStore =>
  (globalStore.__cmsSimulatedSiteRuns ??= { runs: [], lastId: 0 })

export const createSimulatedPublishApi = (
  stagingBranch: string,
  store: SimulatedRunStore = getSimulatedRunStore(),
  now: () => Date = () => new Date()
): GithubPublishApi => ({
  listRuns: async () => [...store.runs],
  listArtifacts: async () => [],
  dispatch: async ({ environment }) => {
    const started = now()
    const id = Math.max(store.lastId + 1, started.getTime())
    store.lastId = id
    store.runs = [
      {
        id,
        display_title: `${SITE_PUBLISH_RUN_PREFIX}${environment}`,
        html_url: `https://example.invalid/simulated-site-publish/${id}`,
        status: 'completed',
        conclusion: 'success',
        event: 'repository_dispatch',
        created_at: started.toISOString(),
        run_started_at: started.toISOString(),
        updated_at: started.toISOString(),
        head_branch: stagingBranch,
      },
      ...store.runs,
    ]
    console.info(
      `[site-publish] SITE_PUBLISH_DISPATCH_STUB is set: simulated a successful ${environment} build (run ${id}); nothing was deployed`
    )
  },
})
