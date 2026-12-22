import { getOctokit } from './client'
import { getGithubConfig } from './config'
import { getBranchSha } from './mutations'
import {
  getAppLogin,
  getManagedPullRequest,
  verifyContentDiff,
} from './managed-pr'
import { createPullRequest } from './pull-requests'

export type BranchComparisonStatus =
  | 'ahead'
  | 'behind'
  | 'diverged'
  | 'identical'

export type BranchSyncDecision =
  | {
      kind: 'fast-forward'
      sha: string
    }
  | {
      kind: 'already-synced'
      sha: string
    }
  | {
      kind: 'blocked'
      reason: string
    }

export interface BranchSyncComparison {
  aheadBy: number
  behindBy?: number
  productionBranch: string
  productionSha: string
  stagingBranch: string
  stagingSha: string
  status: BranchComparisonStatus
}

export interface BranchSyncLinks {
  compareUrl: string
  productionBranchUrl: string
  stagingBranchUrl: string
}

export type ReleasePullRequestReason = 'code-changes' | 'fast-forward-refused'

interface ReleasePullRequestRef {
  pullRequestNumber: number
  pullRequestUrl: string
}

export type BranchPromotion =
  | { kind: 'fast-forward' }
  | ({ kind: 'release-pr-blocked' } & ReleasePullRequestRef)
  | ({ kind: 'release-pr-fast-forward' } & ReleasePullRequestRef)
  | ({ kind: 'release-pr-pending' } & ReleasePullRequestRef)
  | ({ kind: 'release-pr-refused' } & ReleasePullRequestRef)
  | {
      kind: 'release-pr'
      reason: ReleasePullRequestReason
      pullRequestNumber: number
      pullRequestUrl: string
    }

export interface BranchSyncResult {
  comparison: BranchSyncComparison
  decision: BranchSyncDecision
  links: BranchSyncLinks
  /** How production moved. Absent when there was nothing to promote. */
  promotion?: BranchPromotion
  updated: boolean
}

export interface MergePullRequestResult {
  merged: boolean
  message: string
  pullRequestNumber: number
  pullRequestUrl: string
  readyForReview: boolean
  sha: string | null
}

const markPullRequestReadyForReview = async ({
  nodeId,
}: {
  nodeId: string
}): Promise<void> => {
  const octokit = getOctokit()
  await octokit.graphql(
    `mutation MarkPullRequestReadyForReview($pullRequestId: ID!) {
      markPullRequestReadyForReview(input: { pullRequestId: $pullRequestId }) {
        pullRequest {
          id
        }
      }
    }`,
    {
      pullRequestId: nodeId,
    }
  )
}

export const getBranchSyncLinks = ({
  owner,
  productionBranch,
  repo,
  stagingBranch,
}: {
  owner: string
  productionBranch: string
  repo: string
  stagingBranch: string
}): BranchSyncLinks => {
  const repoUrl = `https://github.com/${owner}/${repo}`
  return {
    compareUrl: `${repoUrl}/compare/${productionBranch}...${stagingBranch}`,
    productionBranchUrl: `${repoUrl}/tree/${productionBranch}`,
    stagingBranchUrl: `${repoUrl}/tree/${stagingBranch}`,
  }
}

export const getBranchSyncDecision = (
  comparison: BranchSyncComparison
): BranchSyncDecision => {
  if (comparison.status === 'identical') {
    return {
      kind: 'already-synced',
      sha: comparison.productionSha,
    }
  }

  if (comparison.status === 'ahead' && comparison.aheadBy > 0) {
    return {
      kind: 'fast-forward',
      sha: comparison.stagingSha,
    }
  }

  return {
    kind: 'blocked',
    reason:
      comparison.status === 'behind'
        ? `${comparison.stagingBranch} is behind ${comparison.productionBranch}`
        : `${comparison.productionBranch} and ${comparison.stagingBranch} have diverged`,
  }
}

export const compareProductionToStaging =
  async (): Promise<BranchSyncComparison> => {
    const octokit = getOctokit()
    const { owner, productionBranch, repo, stagingBranch } = getGithubConfig()
    const [productionSha, stagingSha] = await Promise.all([
      getBranchSha(productionBranch),
      getBranchSha(stagingBranch),
    ])

    const { data } = await octokit.repos.compareCommitsWithBasehead({
      owner,
      repo,
      basehead: `${productionBranch}...${stagingBranch}`,
    })

    return {
      aheadBy: data.ahead_by,
      behindBy: data.behind_by,
      productionBranch,
      productionSha,
      stagingBranch,
      stagingSha,
      status: data.status as BranchComparisonStatus,
    }
  }

export interface ReleasePullRequest {
  headSha: string
  htmlUrl: string
  /** Opened by the CMS GitHub App or by someone with write access. */
  isTrusted: boolean
  number: number
}

export interface PullRequestAuthor {
  authorAssociation: string
  login: string
  type: string
}

export interface PullRequestReview {
  authorAssociation: string
  commitId: string | null
  reviewer: string
  state: string
}

/** Associations GitHub gives reviewers who can write to a public repo. */
const writeAccessAuthorAssociations = new Set([
  'COLLABORATOR',
  'MEMBER',
  'OWNER',
])

/**
 * True when some reviewer with write access approved `headSha` and no reviewer
 * with write access requests changes. Reviews arrive oldest first. Association
 * comes from the review, because anyone can review a public repo.
 */
export const isReleasePullRequestApproved = (
  reviews: readonly PullRequestReview[],
  headSha: string
): boolean => {
  const latest = new Map<string, PullRequestReview>()
  for (const review of reviews) {
    if (review.state === 'COMMENTED' || review.state === 'PENDING') continue
    if (!writeAccessAuthorAssociations.has(review.authorAssociation)) continue
    latest.set(review.reviewer, review)
  }
  const states = [...latest.values()]
  return (
    !states.some((review) => review.state === 'CHANGES_REQUESTED') &&
    states.some(
      (review) => review.state === 'APPROVED' && review.commitId === headSha
    )
  )
}

/**
 * Anyone who can read a public repo can open a `develop` to `master` PR, and
 * GitHub allows only one open PR per head and base, so only a PR from the CMS
 * App or a writer counts as the release PR.
 */
export const isTrustedReleasePullRequestAuthor = (
  author: PullRequestAuthor,
  appLogin: string
): boolean =>
  (author.type === 'Bot' && author.login === appLogin) ||
  writeAccessAuthorAssociations.has(author.authorAssociation)

export interface SyncProductionDependencies {
  compareProductionToStaging: () => Promise<BranchSyncComparison>
  /** Status of `head` relative to `base`; `ahead` means `base` is an ancestor. */
  compareCommits: (input: {
    base: string
    head: string
  }) => Promise<BranchComparisonStatus>
  findReleasePullRequest: (input: {
    base: string
    head: string
  }) => Promise<ReleasePullRequest | null>
  getBranchSha: (branch: string) => Promise<string>
  listReviews: (pullRequestNumber: number) => Promise<PullRequestReview[]>
  createReleasePullRequest: (input: {
    base: string
    branchName: string
    title: string
    body: string
  }) => Promise<{ htmlUrl: string; number: number }>
  fastForward: (input: { branch: string; sha: string }) => Promise<void>
  isContentOnly: (diff: { baseSha: string; headSha: string }) => Promise<void>
}

export interface SyncProductionOptions {
  expectedStagingSha?: string
  onFastForwardRefused?: (error: unknown) => void
}

const releasePullRequestBody = (reason: ReleasePullRequestReason): string =>
  [
    reason === 'code-changes'
      ? 'Opened by the CMS. The changes include more than content, so a maintainer has to review this release.'
      : 'Opened by the CMS. The CMS could not fast-forward production, so a maintainer has to review this release.',
    'Do not merge this PR with the GitHub button: squash and rebase merges rewrite the commits, and `master` would no longer match `develop`.',
    'Once it is approved, release it with Sync production in the CMS. That fast-forwards `master` to the approved commit, and GitHub then marks this PR as merged.',
  ].join('\n\n')

export const createSyncProductionBranchToStaging =
  (dependencies: SyncProductionDependencies) =>
  async (options: SyncProductionOptions = {}): Promise<BranchSyncResult> => {
    const comparison = await dependencies.compareProductionToStaging()
    const decision = getBranchSyncDecision(comparison)
    const { owner, repo, productionBranch, stagingBranch } = getGithubConfig()
    const links = getBranchSyncLinks({
      owner,
      repo,
      productionBranch: comparison.productionBranch,
      stagingBranch: comparison.stagingBranch,
    })
    if (decision.kind !== 'fast-forward') {
      return { comparison, decision, links, updated: false }
    }
    if (
      options.expectedStagingSha &&
      decision.sha !== options.expectedStagingSha
    ) {
      return {
        comparison,
        decision: {
          kind: 'blocked',
          reason: `${stagingBranch} moved since it was checked. Try again.`,
        },
        links,
        updated: false,
      }
    }

    const isContentOnly = await dependencies
      .isContentOnly({
        baseSha: comparison.productionSha,
        headSha: decision.sha,
      })
      .then(
        () => true,
        () => false
      )
    if (isContentOnly) {
      try {
        await dependencies.fastForward({
          branch: productionBranch,
          sha: decision.sha,
        })
        return {
          comparison,
          decision,
          links,
          promotion: { kind: 'fast-forward' },
          updated: true,
        }
      } catch (error) {
        options.onFastForwardRefused?.(error)
      }
    }

    const releasePullRequest = await dependencies.findReleasePullRequest({
      base: productionBranch,
      head: stagingBranch,
    })
    if (releasePullRequest) {
      const ref = {
        pullRequestNumber: releasePullRequest.number,
        pullRequestUrl: releasePullRequest.htmlUrl,
      }
      if (!releasePullRequest.isTrusted) {
        return {
          comparison,
          decision,
          links,
          promotion: { kind: 'release-pr-blocked', ...ref },
          updated: false,
        }
      }
      const pending: BranchSyncResult = {
        comparison,
        decision,
        links,
        promotion: { kind: 'release-pr-pending', ...ref },
        updated: false,
      }
      const { headSha } = releasePullRequest
      const reviews = await dependencies.listReviews(releasePullRequest.number)
      if (!isReleasePullRequestApproved(reviews, headSha)) return pending

      const [stagingSha, status] = await Promise.all([
        dependencies.getBranchSha(stagingBranch),
        dependencies.compareCommits({ base: productionBranch, head: headSha }),
      ])
      if (stagingSha !== headSha) return pending
      if (status !== 'ahead') {
        return {
          comparison,
          decision: {
            kind: 'blocked',
            reason: `${productionBranch} is not an ancestor of the approved release PR head`,
          },
          links,
          updated: false,
        }
      }

      try {
        await dependencies.fastForward({
          branch: productionBranch,
          sha: headSha,
        })
      } catch (error) {
        options.onFastForwardRefused?.(error)
        return {
          comparison,
          decision,
          links,
          promotion: { kind: 'release-pr-refused', ...ref },
          updated: false,
        }
      }
      return {
        comparison,
        decision,
        links,
        promotion: { kind: 'release-pr-fast-forward', ...ref },
        updated: true,
      }
    }

    const reason: ReleasePullRequestReason = isContentOnly
      ? 'fast-forward-refused'
      : 'code-changes'
    const pr = await dependencies.createReleasePullRequest({
      base: productionBranch,
      branchName: stagingBranch,
      title: `Release ${stagingBranch} to ${productionBranch}`,
      body: releasePullRequestBody(reason),
    })
    return {
      comparison,
      decision,
      links,
      promotion: {
        kind: 'release-pr',
        reason,
        pullRequestNumber: pr.number,
        pullRequestUrl: pr.htmlUrl,
      },
      updated: false,
    }
  }

export const syncProductionBranchToStaging =
  createSyncProductionBranchToStaging({
    compareProductionToStaging,
    compareCommits: async ({ base, head }) => {
      const { owner, repo } = getGithubConfig()
      const { data } = await getOctokit().repos.compareCommitsWithBasehead({
        owner,
        repo,
        basehead: `${base}...${head}`,
      })
      return data.status as BranchComparisonStatus
    },
    findReleasePullRequest: async ({ base, head }) => {
      const { owner, repo } = getGithubConfig()
      const { data } = await getOctokit().pulls.list({
        owner,
        repo,
        state: 'open',
        head: `${owner}:${head}`,
        base,
        per_page: 1,
      })
      const pr = data[0]
      if (!pr) return null
      const author = {
        authorAssociation: pr.author_association,
        login: pr.user?.login ?? '',
        type: pr.user?.type ?? '',
      }
      return {
        headSha: pr.head.sha,
        htmlUrl: pr.html_url,
        isTrusted: isTrustedReleasePullRequestAuthor(
          author,
          await getAppLogin()
        ),
        number: pr.number,
      }
    },
    getBranchSha,
    listReviews: async (pullRequestNumber) => {
      const { owner, repo } = getGithubConfig()
      const reviews = await getOctokit().paginate(
        getOctokit().pulls.listReviews,
        { owner, repo, pull_number: pullRequestNumber, per_page: 100 }
      )
      return reviews.map((review) => ({
        authorAssociation: review.author_association,
        commitId: review.commit_id ?? null,
        reviewer: review.user?.login ?? String(review.id),
        state: review.state,
      }))
    },
    createReleasePullRequest: (input) =>
      createPullRequest({ ...input, draft: false }),
    fastForward: async ({ branch, sha }) => {
      const { owner, repo } = getGithubConfig()
      await getOctokit().git.updateRef({
        owner,
        repo,
        force: false,
        ref: `heads/${branch}`,
        sha,
      })
    },
    isContentOnly: async (diff) => {
      await verifyContentDiff(diff)
    },
  })

export const mergePullRequestToBase = async ({
  pullRequestNumber,
  branchName,
  commitSha,
}: {
  pullRequestNumber: number
  branchName: string
  commitSha: string
}): Promise<MergePullRequestResult> => {
  const { owner, repo } = getGithubConfig()
  const pr = await getManagedPullRequest(pullRequestNumber)
  if (pr.branchName !== branchName || pr.headSha !== commitSha) {
    throw new Error('This PR no longer matches the saved CMS change')
  }
  if (!(await verifyContentDiff(pr)).length)
    throw new Error('This PR has no content changes to merge')

  const octokit = getOctokit()
  let readyForReview = false
  if (pr.draft) {
    await markPullRequestReadyForReview({ nodeId: pr.nodeId })
    readyForReview = true
  }

  const { data } = await octokit.pulls.merge({
    owner,
    repo,
    pull_number: pullRequestNumber,
    merge_method: 'squash',
    sha: pr.headSha,
  })

  return {
    merged: data.merged,
    message: data.message,
    pullRequestNumber,
    pullRequestUrl: pr.htmlUrl,
    readyForReview,
    sha: data.sha,
  }
}
