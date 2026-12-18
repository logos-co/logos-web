'use client'

import { Button } from '@payloadcms/ui'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { getContentWorkflowCollectionLabel } from '@/services/content-workflow/collection-metadata'

import { openPullRequestsOnly } from './press-publish-state'
import { DetailsLink, DetailsText, RecordDetails } from './record-state'

type RecentPullRequest = {
  headSha: string
  id: string | number
  branchName?: string | null
  contentType?: string | null
  draft?: boolean | null
  pullRequestNumber?: number | null
  pullRequestUrl?: string | null
  status?: string | null
  targetPath?: string | null
  updatedAt?: string | null
}

const targetName = (targetPath?: string | null): string =>
  targetPath?.split('/').slice(-2).join('/') ?? 'Saved change'

type RecentPrResult = {
  pullRequests: RecentPullRequest[]
  error?: string
}

type MergePrResult = {
  contentChangeRequestId?: string | number
  error?: string
  merged?: boolean
  message?: string
  pullRequestNumber?: number
  pullRequestUrl?: string
  sha?: string | null
}

const useCollectionSlug = (): string | null =>
  useMemo(() => {
    if (typeof window === 'undefined') return null
    const match = window.location.pathname.match(/\/collections\/([^/]+)/)
    return match?.[1] ? decodeURIComponent(match[1]) : null
  }, [])

const buildDismissKey = (
  collection: string,
  pullRequests: RecentPullRequest[]
): string =>
  `recent-pr-banner:${collection}:list:${pullRequests.map((pr) => pr.id).join(',')}`

export const RecentCollectionPrBanner = () => {
  const collection = useCollectionSlug()
  const [result, setResult] = useState<RecentPrResult | null>(null)
  const [pending, setPending] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [mergeError, setMergeError] = useState<string | null>(null)
  const [mergedPr, setMergedPr] = useState<MergePrResult | null>(null)
  const [mergingPr, setMergingPr] = useState<number | null>(null)

  const dismissKey = useMemo(() => {
    if (!collection || !result || result.pullRequests.length === 0) return null
    return buildDismissKey(collection, result.pullRequests)
  }, [collection, result])

  useEffect(() => {
    if (!collection || !getContentWorkflowCollectionLabel(collection)) return

    let cancelled = false
    setPending(true)
    setDismissed(false)
    void fetch(
      `/api/content-workflow/recent-pr?${new URLSearchParams({ collection }).toString()}`,
      {
        credentials: 'same-origin',
      }
    )
      .then(async (res) => {
        const json = (await res.json()) as RecentPrResult
        if (cancelled) return
        setResult(
          res.ok
            ? {
                ...json,
                pullRequests: openPullRequestsOnly(json.pullRequests),
              }
            : {
                pullRequests: [],
                error: json.error ?? `request failed (${res.status})`,
              }
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setResult({
            pullRequests: [],
            error: error instanceof Error ? error.message : String(error),
          })
        }
      })
      .finally(() => {
        if (!cancelled) setPending(false)
      })

    return () => {
      cancelled = true
    }
  }, [collection])

  useEffect(() => {
    if (!dismissKey) return
    setDismissed(window.sessionStorage.getItem(dismissKey) === 'true')
  }, [dismissKey])

  const onDismiss = useCallback(() => {
    if (dismissKey) {
      window.sessionStorage.setItem(dismissKey, 'true')
    }
    setDismissed(true)
  }, [dismissKey])

  const onMerge = useCallback(
    async ({ pullRequestNumber, headSha }: RecentPullRequest) => {
      if (!pullRequestNumber) return

      setMergeError(null)
      setMergedPr(null)
      setMergingPr(pullRequestNumber)
      try {
        const response = await fetch('/api/content-workflow/merge-pr', {
          body: JSON.stringify({ pullRequestNumber, headSha }),
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
          },
          method: 'POST',
        })
        const json = (await response.json()) as MergePrResult
        if (!response.ok) {
          throw new Error(json.error ?? `request failed (${response.status})`)
        }
        setMergedPr(json)

        setResult((current) =>
          current
            ? {
                ...current,
                pullRequests: current.pullRequests.filter(
                  (pr) => pr.pullRequestNumber !== pullRequestNumber
                ),
              }
            : current
        )
      } catch (error) {
        setMergeError(error instanceof Error ? error.message : String(error))
      } finally {
        setMergingPr(null)
      }
    },
    []
  )

  const label = collection
    ? getContentWorkflowCollectionLabel(collection)
    : null
  if (!collection || !label) return null
  if (pending || !result) return null
  if (result.pullRequests.length === 0 && !mergedPr && !result.error)
    return null
  if (dismissed) return null

  const count = result.pullRequests.length

  return (
    <div className="record-banner">
      <div className="record-banner__header">
        <strong>
          {count === 0
            ? `${label}: nothing waiting for staging`
            : `${label}: ${count} saved ${count === 1 ? 'change' : 'changes'} waiting for staging`}
        </strong>
        <Button
          aria-label="Dismiss"
          buttonStyle="icon-label"
          icon={['x']}
          margin={false}
          onClick={onDismiss}
          size="small"
        />
      </div>
      {count > 0 ? (
        <ul className="record-banner__list">
          {result.pullRequests.map((pr) => (
            <li className="record-banner__item" key={pr.id}>
              <span className="record-banner__target">
                {targetName(pr.targetPath)}
              </span>
              <Button
                buttonStyle="secondary"
                disabled={
                  !pr.pullRequestNumber || mergingPr === pr.pullRequestNumber
                }
                margin={false}
                onClick={() => void onMerge(pr)}
                size="small"
              >
                {mergingPr === pr.pullRequestNumber
                  ? 'Adding...'
                  : 'Add to staging'}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <RecordDetails hasError={Boolean(result.error || mergeError)}>
        {result.pullRequests.map((pr) =>
          pr.pullRequestUrl ? (
            <DetailsLink href={pr.pullRequestUrl} key={pr.id}>
              Change request #{pr.pullRequestNumber ?? '?'}
              {pr.draft ? ' (draft, marked ready before it is added)' : ''}
            </DetailsLink>
          ) : null
        )}
        {mergedPr?.pullRequestUrl ? (
          <DetailsLink href={mergedPr.pullRequestUrl}>
            Added change request #{mergedPr.pullRequestNumber ?? '?'} to staging
          </DetailsLink>
        ) : null}
        {result.error ? (
          <DetailsText tone="error">
            Change request lookup failed: {result.error}
          </DetailsText>
        ) : null}
        {mergeError ? (
          <DetailsText tone="error">
            Add to staging failed: {mergeError}
          </DetailsText>
        ) : null}
      </RecordDetails>
    </div>
  )
}
