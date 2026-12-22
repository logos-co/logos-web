'use client'

import {
  Button,
  FormSubmit,
  toast,
  useDocumentInfo,
  useEditDepth,
  useForm,
  useFormFields,
  useFormModified,
  useFormProcessing,
  useHotkey,
  useOperation,
  useTranslation,
} from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import { getContentWorkflowCollection } from '@/services/content-workflow/collection-metadata'
import {
  contentRecordState,
  stagingComparisonFor,
  type RecordState,
} from '@/services/content-workflow/record-state'

import { openPullRequestsOnly } from './press-publish-state'
import {
  DetailsLink,
  DetailsText,
  RecordDetails,
  RecordStatePills,
} from './record-state'

const toastId = 'content-pr-save-in-progress'
const savedToastId = 'content-pr-save-created'

type RecentPullRequest = {
  headSha: string
  status?: string | null
  branchName?: string | null
  draft?: boolean | null
  pullRequestNumber?: number | null
  pullRequestUrl?: string | null
}

type RecentPrResult = {
  awaitingRelease?: boolean
  pendingChange?: boolean
  onStaging?: boolean
  pullRequests?: RecentPullRequest[]
  error?: string
}

type LoadRecentPullRequestOptions = {
  notify?: boolean
}

type MergePrResult = {
  error?: string
  pullRequestNumber?: number
  pullRequestUrl?: string
}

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

type BranchSyncLinks = {
  compareUrl: string
  productionBranchUrl: string
  stagingBranchUrl: string
}

type BranchSyncResponse = {
  blockedReason?: string
  canSync?: boolean
  decision?: BranchSyncDecision
  error?: string
  links?: BranchSyncLinks
  message?: string
  promotion?:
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
  updated?: boolean
}

const shortSha = (sha?: string): string =>
  sha && sha.length > 7 ? sha.slice(0, 7) : (sha ?? 'unknown')

const getSyncStatusMessage = (
  response: BranchSyncResponse | null
): string | null => {
  if (!response || response.error || !response.decision) return null
  if (response.promotion?.kind === 'release-pr-fast-forward')
    return `Release PR #${response.promotion.pullRequestNumber} released to production.`
  if (response.promotion && response.promotion.kind !== 'fast-forward')
    return response.message ?? 'The CMS opened a release PR.'
  if (response.updated) return 'Production synced to develop.'
  if (response.decision.kind === 'already-synced') {
    return `Production already matches develop at ${shortSha(
      response.decision.sha
    )}.`
  }
  if (response.decision.kind === 'blocked') return response.decision.reason
  return null
}

const useFormSlug = (): string | undefined =>
  useFormFields(([fields]) => {
    const field = fields?.['slug']
    return typeof field?.value === 'string' ? field.value : undefined
  })

const useFormListingPage = (): string | undefined =>
  useFormFields(([fields]) => {
    const field = fields?.['page']
    return typeof field?.value === 'string' ? field.value : undefined
  })

const buildRecentPrHref = ({
  collection,
  page,
  slug,
}: {
  collection: string
  page?: string
  slug?: string
}): string => {
  const params = new URLSearchParams({ collection })
  if (slug) params.set('slug', slug)
  if (page) params.set('page', page)
  return `/api/content-workflow/recent-pr?${params.toString()}`
}

const RELEASE_BLOCKED =
  'Only an admin can release to live, from here or the Content Change Requests dashboard.'

export const HiddenPublishButton = () => null

export const ContentPrSaveButton = ({
  saveButton = true,
  variant = 'content',
}: {
  saveButton?: boolean
  variant?: 'content' | 'press-relation'
}) => {
  const { collectionSlug, lastUpdateTime, uploadStatus } = useDocumentInfo()
  const refreshAfter = saveButton ? 0 : lastUpdateTime
  const { submit } = useForm()
  const { t } = useTranslation()
  const collection = collectionSlug ?? null
  const listingPage = useFormListingPage()
  const slug = useFormSlug()
  const modified = useFormModified()
  const processing = useFormProcessing()
  const editDepth = useEditDepth()
  const operation = useOperation()
  const ref = useRef<HTMLButtonElement | null>(null)
  const sawProcessingRef = useRef(false)
  const [showFeedback, setShowFeedback] = useState(false)
  const [recentPr, setRecentPr] = useState<RecentPullRequest | null>(null)
  const [awaitingRelease, setAwaitingRelease] = useState(false)
  const [pendingChange, setPendingChange] = useState(false)
  const [onStaging, setOnStaging] = useState(true)
  const [recentPrLoaded, setRecentPrLoaded] = useState(false)
  const [recentPrError, setRecentPrError] = useState<string | null>(null)
  const [mergeResult, setMergeResult] = useState<MergePrResult | null>(null)
  const [merging, setMerging] = useState(false)
  const [syncResponse, setSyncResponse] = useState<BranchSyncResponse | null>(
    null
  )
  const [syncing, setSyncing] = useState(false)

  const disabled =
    (operation === 'update' && !modified) || uploadStatus === 'uploading'
  const pending = showFeedback || processing
  const showStagingActions = variant === 'content'

  const startFeedback = () => {
    setShowFeedback(true)
    sawProcessingRef.current = false
    toast.loading('Saving...', { id: toastId })
  }

  const loadSyncStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/content-workflow/sync-production', {
        credentials: 'same-origin',
      })
      const json = (await response.json()) as BranchSyncResponse
      setSyncResponse(
        response.ok
          ? json
          : { error: json.error ?? `request failed (${response.status})` }
      )
    } catch (error) {
      setSyncResponse({
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }, [])

  const loadRecentPullRequest = useCallback(
    async ({ notify = false }: LoadRecentPullRequestOptions = {}) => {
      if (!collection) return

      try {
        const response = await fetch(
          buildRecentPrHref({ collection, page: listingPage, slug }),
          {
            credentials: 'same-origin',
          }
        )
        const json = (await response.json()) as RecentPrResult
        if (!response.ok) {
          throw new Error(json.error ?? `request failed (${response.status})`)
        }

        const pullRequest =
          openPullRequestsOnly(json.pullRequests ?? [])[0] ?? null
        setRecentPr(pullRequest)
        setAwaitingRelease(json.awaitingRelease === true)
        setPendingChange(json.pendingChange === true)
        setOnStaging(json.onStaging !== false)
        setRecentPrError(null)
        if (notify && pullRequest) {
          toast.success('Saved.', {
            duration: 10000,
            id: savedToastId,
          })
        }
      } catch (error) {
        setRecentPr(null)
        setRecentPrError(error instanceof Error ? error.message : String(error))
      } finally {
        setRecentPrLoaded(true)
      }
    },
    [collection, listingPage, slug]
  )

  const stopFeedback = () => {
    setShowFeedback(false)
    sawProcessingRef.current = false
    toast.dismiss(toastId)
  }

  useEffect(() => {
    if (!showFeedback) return

    if (processing) {
      sawProcessingRef.current = true
      return
    }

    const timeout = window.setTimeout(
      () => {
        stopFeedback()
        void loadRecentPullRequest({ notify: true })
        void loadSyncStatus()
      },
      sawProcessingRef.current ? 0 : 800
    )

    return () => window.clearTimeout(timeout)
  }, [loadRecentPullRequest, loadSyncStatus, processing, showFeedback])

  useEffect(() => {
    void loadRecentPullRequest()
    void loadSyncStatus()
  }, [refreshAfter, loadRecentPullRequest, loadSyncStatus])

  useHotkey(
    {
      cmdCtrlKey: true,
      editDepth,
      keyCodes: ['s'],
    },
    (event) => {
      if (!saveButton) return
      event.preventDefault()
      event.stopPropagation()

      if (!disabled) {
        ref.current?.click()
      }
    }
  )

  const handleSubmit = () => {
    if (uploadStatus === 'uploading') return

    setRecentPrError(null)
    setMergeResult(null)
    startFeedback()
    void submit()
  }

  const onMerge = async () => {
    if (!recentPr?.pullRequestNumber) return

    setMerging(true)
    setMergeResult(null)
    try {
      const response = await fetch('/api/content-workflow/merge-pr', {
        body: JSON.stringify({
          pullRequestNumber: recentPr.pullRequestNumber,
          headSha: recentPr.headSha,
        }),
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

      setMergeResult(json)
      setRecentPr(null)
      setPendingChange(false)
      setAwaitingRelease(true)
      await loadSyncStatus()
    } catch (error) {
      setMergeResult({
        error: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setMerging(false)
    }
  }

  const onSync = async () => {
    setSyncing(true)
    try {
      const response = await fetch('/api/content-workflow/sync-production', {
        body: '{}',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })
      const json = (await response.json()) as BranchSyncResponse
      setSyncResponse(
        response.ok
          ? json
          : {
              ...json,
              error: json.error ?? `request failed (${response.status})`,
            }
      )
      if (response.ok && json.updated) setAwaitingRelease(false)
    } catch (error) {
      setSyncResponse({
        error: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setSyncing(false)
    }
  }

  const supportedCollection = collection
    ? Boolean(getContentWorkflowCollection(collection))
    : false
  const canMerge = supportedCollection && Boolean(recentPr?.pullRequestNumber)
  const syncStatusMessage = getSyncStatusMessage(syncResponse)
  const releaseBlocked =
    syncResponse?.canSync === false &&
    syncResponse.decision?.kind === 'fast-forward'
  const canSync =
    syncResponse?.canSync !== false &&
    syncResponse?.decision?.kind === 'fast-forward' &&
    syncResponse.updated !== true &&
    !syncResponse.promotion
  const releasePullRequest =
    syncResponse?.promotion && syncResponse.promotion.kind !== 'fast-forward'
      ? syncResponse.promotion
      : null
  const state: RecordState | null =
    recentPrLoaded && syncResponse
      ? contentRecordState({
          openChange: Boolean(recentPr) || pendingChange,
          awaitingRelease,
          onStaging,
          staging: syncResponse.updated
            ? 'identical'
            : stagingComparisonFor(syncResponse.decision?.kind),
        })
      : null
  const errors = [
    recentPrError ? `Change request lookup failed: ${recentPrError}` : null,
    mergeResult?.error ? `Add to staging failed: ${mergeResult.error}` : null,
    showStagingActions && syncResponse?.error
      ? `Release status unavailable: ${syncResponse.error}`
      : null,
  ].filter((error): error is string => Boolean(error))
  const showDetails = showStagingActions
    ? Boolean(
        recentPr?.pullRequestUrl ||
        mergeResult?.pullRequestUrl ||
        releasePullRequest ||
        syncResponse?.links?.compareUrl ||
        syncStatusMessage ||
        releaseBlocked ||
        errors.length > 0
      )
    : Boolean(recentPr?.pullRequestUrl || errors.length > 0)

  return (
    <div className="record-bar">
      <div className="record-bar__row">
        {supportedCollection ? <RecordStatePills state={state} /> : null}
        {saveButton ? (
          <FormSubmit
            buttonId="action-save"
            disabled={disabled}
            onClick={handleSubmit}
            ref={ref}
            size="medium"
            type="button"
          >
            {pending ? 'Saving...' : t('general:save')}
          </FormSubmit>
        ) : null}
        {showStagingActions ? (
          <>
            <Button
              buttonStyle="secondary"
              disabled={!canMerge || merging}
              margin={false}
              onClick={() => void onMerge()}
              size="medium"
            >
              {merging ? 'Adding...' : 'Add to staging'}
            </Button>
            <Button
              buttonStyle="secondary"
              disabled={!canSync || syncing}
              margin={false}
              onClick={() => void onSync()}
              size="medium"
              tooltip={
                releaseBlocked
                  ? (syncResponse?.blockedReason ?? RELEASE_BLOCKED)
                  : undefined
              }
            >
              {syncing ? 'Releasing...' : 'Release to live'}
            </Button>
          </>
        ) : null}
      </div>
      {variant === 'press-relation' && state?.unpublishedChanges ? (
        <p className="record-bar__note">
          These changes go out with the next article, episode or show that uses
          them.
        </p>
      ) : null}
      {showDetails ? (
        <RecordDetails hasError={errors.length > 0}>
          {recentPr?.pullRequestUrl ? (
            <DetailsLink href={recentPr.pullRequestUrl}>
              Change request #{recentPr.pullRequestNumber ?? '?'}
            </DetailsLink>
          ) : null}
          {recentPr?.draft && showStagingActions ? (
            <DetailsText>
              The change request is a draft. Add to staging marks it ready for
              review first.
            </DetailsText>
          ) : null}
          {showStagingActions && mergeResult?.pullRequestUrl ? (
            <DetailsLink href={mergeResult.pullRequestUrl}>
              Added change request #{mergeResult.pullRequestNumber ?? '?'}
            </DetailsLink>
          ) : null}
          {showStagingActions && syncResponse?.links?.compareUrl ? (
            <DetailsLink href={syncResponse.links.compareUrl}>
              Compare staging and live
            </DetailsLink>
          ) : null}
          {showStagingActions && releasePullRequest ? (
            <DetailsLink href={releasePullRequest.pullRequestUrl}>
              Release request #{releasePullRequest.pullRequestNumber}
            </DetailsLink>
          ) : null}
          {showStagingActions && releaseBlocked ? (
            <DetailsText>{RELEASE_BLOCKED}</DetailsText>
          ) : null}
          {showStagingActions && syncStatusMessage ? (
            <DetailsText
              tone={
                syncResponse?.decision?.kind === 'blocked' ? 'error' : 'neutral'
              }
            >
              {syncStatusMessage}
            </DetailsText>
          ) : null}
          {errors.map((error) => (
            <DetailsText key={error} tone="error">
              {error}
            </DetailsText>
          ))}
        </RecordDetails>
      ) : null}
    </div>
  )
}
