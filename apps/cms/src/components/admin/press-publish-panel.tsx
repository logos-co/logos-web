'use client'

import {
  useDocumentInfo,
  useForm,
  useFormFields,
  useFormModified,
} from '@payloadcms/ui'
import { useEffect, useState, type CSSProperties } from 'react'

import { publicationState } from './press-publish-state'

export const PRESS_PUBLISH_DONE_EVENT = 'press-publish:done'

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
  key: StepKey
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

const STEP_LABELS: Record<StepKey, string> = {
  save: 'Save and open the PR',
  unpublish: 'Move to draft and open a removal PR',
  relations: 'Publish linked authors and tags',
  merge: 'Merge into staging',
  'staging-build': 'Build staging',
  promote: 'Move production up to staging',
  'live-build': 'Build logos.co',
  notify: 'Tell Discord',
}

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
    'Publish to logos.co? For an admin this also releases every other change already merged into staging.',
  'retract-staging':
    'Remove this record from staging? It stays in the CMS as a draft.',
  'retract-live':
    'Remove this record from logos.co? It stays in the CMS as a draft. For an admin this also releases every other change already merged into staging.',
}

const buttonStyle = (disabled: boolean, tone: 'neutral' | 'danger') =>
  ({
    border: `1px solid ${tone === 'danger' ? 'var(--theme-error-400, #e0707a)' : 'var(--theme-elevation-300, #b8b8b8)'}`,
    borderRadius: 4,
    background: 'var(--theme-bg, #fff)',
    color: tone === 'danger' ? 'var(--theme-error-700, #b00020)' : 'inherit',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 13,
    fontWeight: 700,
    opacity: disabled ? 0.5 : 1,
    padding: '6px 10px',
  }) satisfies CSSProperties

const statusMark: Record<Step['status'], string> = {
  pending: '…',
  done: '✓',
  skipped: '–',
  failed: '✗',
}

const statusColour: Record<Step['status'], string> = {
  pending: 'var(--theme-elevation-650, #555)',
  done: 'var(--theme-success-700, #1e6b3a)',
  skipped: 'var(--theme-elevation-650, #555)',
  failed: 'var(--theme-error-700, #b00020)',
}

export const PressPublishPanel = () => {
  const {
    collectionSlug,
    id,
    incrementVersionCount,
    setHasPublishedDoc,
    setUnpublishedVersionCount,
    unpublishedVersionCount,
  } = useDocumentInfo()
  const { reset, submit } = useForm()
  const modified = useFormModified()
  const status = useFormFields(([fields]) => fields._status?.value)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState<Step[]>([])
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<`${Action}-${Target}` | null>(
    null
  )
  const [alreadyLive, setAlreadyLive] = useState<Action | null>(null)
  const [liveBlockedReason, setLiveBlockedReason] = useState<string | null>(
    null
  )

  useEffect(() => {
    let cancelled = false
    void fetch('/api/press-publish', { credentials: 'same-origin' })
      .then(async (response) => {
        const json = (await response.json()) as {
          liveAllowed?: boolean
          liveBlockedReason?: string
        }
        if (!cancelled && response.ok && json.liveAllowed === false)
          setLiveBlockedReason(
            json.liveBlockedReason ?? 'Live publishing is disabled.'
          )
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (!collectionSlug || id === undefined || id === null) return null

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
    setError(null)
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
          message: 'Saved and opened the PR.',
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
      setError(caught instanceof Error ? caught.message : String(caught))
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
      window.dispatchEvent(new Event(PRESS_PUBLISH_DONE_EVENT))
    }
  }

  const ask = (action: Action, target: Target) => {
    setConfirming(`${action}-${target}`)
  }

  return (
    <div className="press-publish-panel" style={{ marginBottom: 24 }}>
      <div className="field-label" style={{ marginBottom: 8 }}>
        Site
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          disabled={running}
          onClick={() => ask('publish', 'staging')}
          style={buttonStyle(running, 'neutral')}
        >
          Publish to staging
        </button>
        <button
          type="button"
          disabled={running || Boolean(liveBlockedReason)}
          title={liveBlockedReason ?? undefined}
          onClick={() => ask('publish', 'live')}
          style={buttonStyle(running || Boolean(liveBlockedReason), 'neutral')}
        >
          Publish to live
        </button>
        <button
          type="button"
          disabled={running}
          onClick={() => ask('retract', 'staging')}
          style={buttonStyle(running, 'danger')}
        >
          Retract from staging
        </button>
        <button
          type="button"
          disabled={running || Boolean(liveBlockedReason)}
          title={liveBlockedReason ?? undefined}
          onClick={() => ask('retract', 'live')}
          style={buttonStyle(running || Boolean(liveBlockedReason), 'danger')}
        >
          Retract from live
        </button>
      </div>
      {liveBlockedReason ? (
        <p style={{ fontSize: 13, margin: '8px 0 0' }}>{liveBlockedReason}</p>
      ) : null}
      {confirming ? (
        <div
          role="alertdialog"
          style={{
            border: '1px solid var(--theme-elevation-150, #dcdcdc)',
            borderRadius: 4,
            fontSize: 13,
            marginTop: 8,
            padding: 8,
          }}
        >
          <p style={{ margin: '0 0 8px' }}>{CONFIRM[confirming]}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                const [action, target] = confirming.split('-') as [
                  Action,
                  Target,
                ]
                void run(target, action)
              }}
              style={buttonStyle(false, 'neutral')}
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirming(null)}
              style={buttonStyle(false, 'neutral')}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {steps.length > 0 ? (
        <ol
          aria-live="polite"
          style={{
            fontSize: 13,
            listStyle: 'none',
            margin: '8px 0 0',
            padding: 0,
          }}
        >
          {steps.map((step, index) => (
            <li key={`${index}-${step.key}`} style={{ marginBottom: 4 }}>
              <span
                style={{ color: statusColour[step.status], fontWeight: 700 }}
              >
                {statusMark[step.status]} {STEP_LABELS[step.key]}
              </span>
              {step.message ? (
                <div style={{ color: 'var(--theme-elevation-650, #555)' }}>
                  {step.message}{' '}
                  {step.url ? (
                    <a
                      href={step.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open
                    </a>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      {running ? (
        <p style={{ fontSize: 13, margin: '8px 0 0' }}>
          Working on it. This can take a minute.
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          style={{
            color: 'var(--theme-error-700, #b00020)',
            fontSize: 13,
            margin: '8px 0 0',
          }}
        >
          {error}
        </p>
      ) : null}
      {alreadyLive ? (
        <p style={{ fontSize: 13, fontWeight: 700, margin: '8px 0 0' }}>
          {alreadyLive === 'retract'
            ? 'Already removed from live. Nothing to promote, so no build or Discord message.'
            : 'Already live. Nothing to promote, so no build or Discord message.'}
        </p>
      ) : null}
    </div>
  )
}
