'use client'

import { Pill } from '@payloadcms/ui'
import type { ReactNode } from 'react'

import {
  RECORD_STAGE_LABELS,
  UNPUBLISHED_CHANGES_LABEL,
  type RecordState,
} from '@/services/content-workflow/record-state'

const stagePill = {
  draft: 'light-gray',
  'on-staging': 'warning',
  live: 'success',
} as const

export const RecordStatePills = ({ state }: { state: RecordState | null }) => (
  <span className="record-state" aria-live="polite">
    {state ? (
      <>
        <Pill pillStyle={stagePill[state.stage]} size="small">
          {RECORD_STAGE_LABELS[state.stage]}
        </Pill>
        {state.unpublishedChanges ? (
          <Pill pillStyle="light" size="small">
            {UNPUBLISHED_CHANGES_LABEL}
          </Pill>
        ) : null}
      </>
    ) : (
      <span className="record-state__loading">Checking status...</span>
    )}
  </span>
)

export const RecordDetails = ({
  children,
  hasError = false,
}: {
  children: ReactNode
  hasError?: boolean
}) => (
  <details className="record-details">
    <summary className="record-details__summary">
      Details
      {hasError ? (
        <span className="record-details__flag">Needs attention</span>
      ) : null}
    </summary>
    <div className="record-details__body">{children}</div>
  </details>
)

export const DetailsLink = ({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) => (
  <a
    className="record-details__link"
    href={href}
    rel="noopener noreferrer"
    target="_blank"
  >
    {children}
  </a>
)

export const DetailsText = ({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'error'
}) => (
  <span
    className={`record-details__text record-details__text--${tone}`}
    role={tone === 'error' ? 'alert' : undefined}
  >
    {children}
  </span>
)
