'use client'

import { Button } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import { DetailsLink, DetailsText, RecordDetails } from './record-state'

type BranchSyncDecision =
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

type BranchSyncComparison = {
  aheadBy: number
  behindBy?: number
  productionBranch: string
  productionSha: string
  stagingBranch: string
  stagingSha: string
  status: string
}

type BranchPromotion =
  | { kind: 'fast-forward' }
  | {
      kind:
        | 'release-pr'
        | 'release-pr-blocked'
        | 'release-pr-fast-forward'
        | 'release-pr-pending'
        | 'release-pr-refused'
      pullRequestNumber: number
      pullRequestUrl: string
    }

type BranchSyncResponse = {
  blockedReason?: string
  canSync?: boolean
  comparison?: BranchSyncComparison
  decision?: BranchSyncDecision
  error?: string
  message?: string
  promotion?: BranchPromotion
  updated?: boolean
}

const shortSha = (sha?: string): string =>
  sha && sha.length > 7 ? sha.slice(0, 7) : (sha ?? 'unknown')

const getStatusText = (response: BranchSyncResponse | null): string => {
  if (!response) return 'Checking branch state...'
  if (response.error) return `Sync status unavailable: ${response.error}`
  if (!response.comparison || !response.decision)
    return 'Sync status unavailable'

  const { comparison, decision } = response
  if (response.promotion?.kind === 'release-pr-fast-forward') {
    return `Release PR #${response.promotion.pullRequestNumber} released: ${comparison.productionBranch} fast-forwarded to ${comparison.stagingBranch}.`
  }
  if (response.promotion && response.promotion.kind !== 'fast-forward') {
    return response.message ?? 'The CMS opened a release PR.'
  }
  if (response.updated) {
    return `${comparison.productionBranch} synced to ${comparison.stagingBranch}.`
  }
  if (decision.kind === 'already-synced') {
    return `${comparison.productionBranch} already matches ${comparison.stagingBranch} at ${shortSha(
      decision.sha
    )}.`
  }
  if (decision.kind === 'fast-forward') {
    return `${comparison.productionBranch} can fast-forward by ${comparison.aheadBy} commit${
      comparison.aheadBy === 1 ? '' : 's'
    } to ${shortSha(decision.sha)}.`
  }
  return decision.reason
}

export const ProductionSyncPanel = () => {
  const [response, setResponse] = useState<BranchSyncResponse | null>(null)
  const [pending, setPending] = useState(false)

  const fetchStatus = useCallback(async () => {
    setPending(true)
    try {
      const res = await fetch('/api/content-workflow/sync-production', {
        credentials: 'same-origin',
      })
      const json = (await res.json()) as BranchSyncResponse
      setResponse(
        res.ok
          ? json
          : {
              error: json.error ?? `request failed (${res.status})`,
            }
      )
    } catch (error) {
      setResponse({
        error: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setPending(false)
    }
  }, [])

  const onSync = useCallback(async () => {
    setPending(true)
    try {
      const res = await fetch('/api/content-workflow/sync-production', {
        body: '{}',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      })
      const json = (await res.json()) as BranchSyncResponse
      setResponse(
        res.ok
          ? json
          : {
              ...json,
              error: json.error,
            }
      )
    } catch (error) {
      setResponse({
        error: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setPending(false)
    }
  }, [])

  useEffect(() => {
    void fetchStatus()
  }, [fetchStatus])

  const canSync =
    response?.canSync !== false &&
    response?.decision?.kind === 'fast-forward' &&
    response.updated !== true &&
    !response.promotion
  const releasePullRequest =
    response?.promotion && response.promotion.kind !== 'fast-forward'
      ? response.promotion
      : null

  const releaseStatus = !response
    ? 'Checking status...'
    : response.error
      ? 'Release status unavailable.'
      : response.updated ||
          response.decision?.kind === 'already-synced' ||
          response.promotion?.kind === 'release-pr-fast-forward'
        ? 'Live matches staging.'
        : response.decision?.kind === 'fast-forward' &&
            response.canSync === false
          ? 'Staging has changes that are not live yet. Only an admin can release them.'
          : response.decision?.kind === 'fast-forward'
            ? 'Staging has changes that are not live yet.'
            : 'Staging has changes that need a maintainer before they go live.'

  return (
    <div className="record-banner">
      <div className="record-banner__header">
        <span>
          <strong>Release to live</strong> {releaseStatus}
        </span>
        <Button
          buttonStyle="secondary"
          disabled={!canSync || pending}
          margin={false}
          onClick={() => void onSync()}
          size="small"
        >
          {pending ? 'Releasing...' : 'Release to live'}
        </Button>
      </div>
      {response ? (
        <RecordDetails hasError={Boolean(response.error)}>
          <DetailsText tone={response.error ? 'error' : 'neutral'}>
            {getStatusText(response)}
          </DetailsText>
          {response.canSync === false && response.blockedReason ? (
            <DetailsText>{response.blockedReason}</DetailsText>
          ) : null}
          {releasePullRequest ? (
            <DetailsLink href={releasePullRequest.pullRequestUrl}>
              Release request #{releasePullRequest.pullRequestNumber}
            </DetailsLink>
          ) : null}
        </RecordDetails>
      ) : null}
    </div>
  )
}

export default ProductionSyncPanel
