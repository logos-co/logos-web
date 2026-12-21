'use client'

import {
  Button,
  useAuth,
  useDocumentInfo,
  useForm,
  useFormFields,
  useFormModified,
} from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import type { RecordState } from '@/services/content-workflow/record-state'

import { publicationState } from './press-publish-state'
import {
  DetailsLink,
  DetailsText,
  RecordDetails,
  RecordStatePills,
} from './record-state'

type Target = 'staging' | 'live'
type Action = 'publish' | 'retract'

type StepKey =
  | 'save'
  | 'unpublish'
  | 'relations'
  | 'merge'
  | 'staging-build'
  | 'promote'
  | 'live-build'
  | 'notify'

type Step = {
  key: string
  status: 'pending' | 'done' | 'skipped' | 'failed'
  message: string
  url?: string
}

type PublishResponse = {
  ok?: boolean
  alreadyLive?: boolean
  steps?: Step[]
  error?: string
}

type Failure = {
  run: `${Action}-${Target}`
  message: string
  at: string
}

const STEP_LABELS: Record<StepKey, string> = {
  save: 'Save the changes',
  unpublish: 'Move back to draft',
  relations: 'Publish linked authors and tags',
  merge: 'Add to staging',
  'staging-build': 'Rebuild the staging site',
  promote: 'Release staging to live',
  'live-build': 'Rebuild logos.co',
  notify: 'Announce on Discord',
}

const stepLabel = (key: string): string =>
  key in STEP_LABELS ? STEP_LABELS[key as StepKey] : key

const plannedSteps = (
  target: Target,
  action: Action,
  needsSave: boolean
): StepKey[] => [
  ...(action === 'retract'
    ? (['unpublish'] as const)
    : needsSave
      ? (['save'] as const)
      : []),
  'merge',
  ...(target === 'staging'
    ? (['staging-build'] as const)
    : (['promote', 'live-build', 'notify'] as const)),
]

const CONFIRM: Record<`${Action}-${Target}`, string> = {
  'publish-staging': 'Publish this record to staging?',
  'publish-live':
    'Publish to logos.co? For an admin this also releases every other change already on staging.',
  'retract-staging':
    'Remove this record from staging? It stays in the CMS as a draft.',
  'retract-live':
    'Remove this record from logos.co? It stays in the CMS as a draft. For an admin this also releases every other change already on staging.',
}

const FAILED: Record<`${Action}-${Target}`, string> = {
  'publish-staging': 'Publishing to staging failed.',
  'publish-live': 'Publishing to logos.co failed.',
  'retract-staging': 'Removing from staging failed.',
  'retract-live': 'Removing from logos.co failed.',
}

type PanelStatus = {
  liveAllowed?: boolean
  liveBlockedReason?: string
  state?: RecordState
  stateError?: string
}

const statusMark: Record<Step['status'], string> = {
  pending: '…',
  done: '✓',
  skipped: '–',
  failed: '✗',
}

export const PressPublishPanel = () => {
  const {
    collectionSlug,
    id,
    incrementVersionCount,
    lastUpdateTime,
    setHasPublishedDoc,
    setUnpublishedVersionCount,
    unpublishedVersionCount,
  } = useDocumentInfo()
  const { reset, submit } = useForm()
  const modified = useFormModified()
  const status = useFormFields(([fields]) => fields._status?.value)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState<Step[]>([])
  const { user } = useAuth()
  const isAdmin = (user as { role?: string } | null)?.role === 'admin'
  const [failure, setFailure] = useState<Failure | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState<`${Action}-${Target}` | null>(
    null
  )
  const [alreadyLive, setAlreadyLive] = useState<Action | null>(null)
  const [panelStatus, setPanelStatus] = useState<PanelStatus | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!collectionSlug || id === undefined || id === null) return
    let cancelled = false
    const params = new URLSearchParams({
      collection: collectionSlug,
      id: String(id),
    })
    void fetch(`/api/press-publish?${params.toString()}`, {
      credentials: 'same-origin',
    })
      .then(async (response) => {
        const json = (await response.json()) as PanelStatus & {
          error?: string
        }
        if (cancelled) return
        setPanelStatus(
          response.ok
            ? json
            : {
                stateError:
                  json.error ?? `The request failed (${response.status}).`,
              }
        )
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          setPanelStatus({
            stateError:
              caught instanceof Error ? caught.message : String(caught),
          })
      })
    return () => {
      cancelled = true
    }
  }, [collectionSlug, id, lastUpdateTime, refreshKey])

  useEffect(() => {
    if (!modified || running) return
    setSteps([])
    setFailure(null)
    setAlreadyLive(null)
  }, [modified, running])

  if (!collectionSlug || id === undefined || id === null) return null

  const liveBlockedReason =
    panelStatus?.liveAllowed === false
      ? (panelStatus.liveBlockedReason ?? 'Live publishing is disabled.')
      : null

  const refreshDocument = async () => {
    const response = await fetch(
      `/api/${collectionSlug}/${id}?depth=0&draft=true`,
      { credentials: 'same-origin' }
    ).catch(() => null)
    if (!response?.ok) return
    const doc = (await response.json()) as Record<string, unknown> & {
      _status?: string
    }
    await reset(doc)
    const state = publicationState(doc._status)
    setHasPublishedDoc(state.hasPublishedDoc)
    setUnpublishedVersionCount(state.unpublishedVersionCount)
    incrementVersionCount()
  }

  const run = async (target: Target, action: Action) => {
    setConfirming(null)
    setFailure(null)
    setCopied(false)
    setAlreadyLive(null)
    setRunning(true)
    const needsSave =
      action === 'publish' &&
      (modified || status !== 'published' || unpublishedVersionCount > 0)
    const planned = plannedSteps(target, action, needsSave).map(
      (key): Step => ({ key, status: 'pending', message: '' })
    )
    setSteps(planned)
    try {
      if (needsSave) {
        const saved = await submit({ overrides: { _status: 'published' } })
        if (!saved || saved.res.status >= 400) {
          throw new Error(
            'The record could not be published. Fix the errors on the form and try again.'
          )
        }
        setUnpublishedVersionCount(0)
        setHasPublishedDoc(true)
        planned[0] = {
          key: 'save',
          status: 'done',
          message: 'Saved.',
        }
        setSteps([...planned])
      }
      const response = await fetch('/api/press-publish', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collection: collectionSlug,
          id,
          target,
          action,
        }),
      })
      const json = (await response.json().catch(() => ({}))) as PublishResponse
      const done = json.steps ?? []
      setSteps([
        ...planned.filter((step) => step.key === 'save'),
        ...done,
        ...planned
          .filter(
            (step) =>
              step.key !== 'save' && !done.some((item) => item.key === step.key)
          )
          .map((step) => ({
            ...step,
            status: 'skipped' as const,
            message: json.ok ? 'Not needed.' : 'Not started.',
          })),
      ])
      if (!response.ok || !json.ok)
        throw new Error(
          json.error ?? `The request failed (${response.status}).`
        )
      setAlreadyLive(json.alreadyLive === true ? action : null)
    } catch (caught) {
      setFailure({
        run: `${action}-${target}`,
        message: caught instanceof Error ? caught.message : String(caught),
        at: new Date().toISOString(),
      })
      setSteps((current) =>
        current.map((step) =>
          step.status === 'pending'
            ? { ...step, status: 'skipped', message: 'Not started.' }
            : step
        )
      )
    } finally {
      await refreshDocument().catch(() => undefined)
      setRunning(false)
      setRefreshKey((key) => key + 1)
    }
  }

  const stepDetails = steps.filter((step) => step.message || step.url)

  const copyFailure = async (current: Failure) => {
    const [action, target] = current.run.split('-')
    const report = [
      'Press publish error',
      `Record: ${collectionSlug} ${id}`,
      `Action: ${action} ${target}`,
      `Time: ${current.at}`,
      `Page: ${window.location.href}`,
      `Error: ${current.message}`,
      'Steps:',
      ...steps.map(
        (step) =>
          `- ${stepLabel(step.key)}: ${step.status}${step.message ? `, ${step.message}` : ''}${step.url ? ` (${step.url})` : ''}`
      ),
    ].join('\n')
    try {
      await navigator.clipboard.writeText(report)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  const stepList = (
    <ol aria-live="polite" className="press-publish-panel__steps">
      {steps.map((step, index) => (
        <li
          className={`press-publish-panel__step press-publish-panel__step--${step.status}`}
          key={`${index}-${step.key}`}
        >
          {statusMark[step.status]} {stepLabel(step.key)}
        </li>
      ))}
    </ol>
  )

  return (
    <div className="press-publish-panel">
      <div className="press-publish-panel__header">
        <span className="field-label">Site</span>
        <RecordStatePills state={panelStatus?.state ?? null} />
      </div>
      {panelStatus?.stateError ? (
        <p className="press-publish-panel__note">
          The site status is unavailable right now.
        </p>
      ) : null}
      <div className="press-publish-panel__actions">
        <Button
          buttonStyle="secondary"
          disabled={running}
          margin={false}
          onClick={() => setConfirming('publish-staging')}
          size="medium"
        >
          Publish to staging
        </Button>
        <Button
          buttonStyle="secondary"
          disabled={running || Boolean(liveBlockedReason)}
          margin={false}
          onClick={() => setConfirming('publish-live')}
          size="medium"
          tooltip={liveBlockedReason ?? undefined}
        >
          Publish to live
        </Button>
        <Button
          buttonStyle="secondary"
          className="press-publish-panel__danger"
          disabled={running}
          margin={false}
          onClick={() => setConfirming('retract-staging')}
          size="medium"
        >
          Retract from staging
        </Button>
        <Button
          buttonStyle="secondary"
          className="press-publish-panel__danger"
          disabled={running || Boolean(liveBlockedReason)}
          margin={false}
          onClick={() => setConfirming('retract-live')}
          size="medium"
          tooltip={liveBlockedReason ?? undefined}
        >
          Retract from live
        </Button>
      </div>
      {liveBlockedReason ? (
        <p className="press-publish-panel__note">{liveBlockedReason}</p>
      ) : null}
      {confirming ? (
        <div className="press-publish-panel__confirm" role="alertdialog">
          <p>{CONFIRM[confirming]}</p>
          <div className="press-publish-panel__actions">
            <Button
              buttonStyle="primary"
              margin={false}
              onClick={() => {
                const [action, target] = confirming.split('-') as [
                  Action,
                  Target,
                ]
                void run(target, action)
              }}
              size="medium"
            >
              Confirm
            </Button>
            <Button
              buttonStyle="secondary"
              margin={false}
              onClick={() => setConfirming(null)}
              size="medium"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      {running ? stepList : null}
      {running ? (
        <p className="press-publish-panel__note">
          Working on it. This can take a minute.
        </p>
      ) : null}
      {failure ? (
        <div className="press-publish-panel__failure" role="alert">
          <p className="press-publish-panel__error">
            {FAILED[failure.run]} {failure.message}
          </p>
          <p className="press-publish-panel__note">
            If you need help, copy the error and send it to the web team.
          </p>
          <div className="press-publish-panel__copy">
            <Button
              buttonStyle="secondary"
              margin={false}
              onClick={() => void copyFailure(failure)}
              size="medium"
            >
              Copy error
            </Button>
            {copied ? (
              <span className="press-publish-panel__note">Copied.</span>
            ) : null}
          </div>
        </div>
      ) : null}
      {alreadyLive ? (
        <p className="press-publish-panel__note">
          {alreadyLive === 'retract'
            ? 'Already removed from live. Nothing to release, so no rebuild or Discord message.'
            : 'Already live. Nothing to release, so no rebuild or Discord message.'}
        </p>
      ) : null}
      {isAdmin && !running && steps.length > 0 ? (
        <RecordDetails
          hasError={steps.some((step) => step.status === 'failed')}
        >
          {stepList}
          {stepDetails.map((step, index) => (
            <span key={`${index}-${step.key}`}>
              <DetailsText
                tone={step.status === 'failed' ? 'error' : 'neutral'}
              >
                {stepLabel(step.key)}: {step.message}
              </DetailsText>{' '}
              {step.url ? (
                <DetailsLink href={step.url}>Open</DetailsLink>
              ) : null}
            </span>
          ))}
        </RecordDetails>
      ) : null}
    </div>
  )
}
