export type RecordStage = 'draft' | 'on-staging' | 'live'

export interface RecordState {
  stage: RecordStage
  unpublishedChanges: boolean
}

export interface PressRecordStateInput {
  stagingSha: string | null
  productionSha: string | null
  openChange: boolean
  cmsStatus: string | null | undefined
}

export const pressRecordState = ({
  stagingSha,
  productionSha,
  openChange,
  cmsStatus,
}: PressRecordStateInput): RecordState => {
  const stage: RecordStage = stagingSha
    ? stagingSha === productionSha
      ? 'live'
      : 'on-staging'
    : productionSha
      ? 'live'
      : 'draft'
  return {
    stage,
    unpublishedChanges:
      openChange || (cmsStatus === 'draft' && stage !== 'draft'),
  }
}

export type StagingComparison = 'ahead' | 'identical' | 'unknown'

export interface ContentRecordStateInput {
  openChange: boolean
  awaitingRelease: boolean
  staging: StagingComparison
}

export const contentRecordState = ({
  openChange,
  awaitingRelease,
  staging,
}: ContentRecordStateInput): RecordState => ({
  stage: awaitingRelease && staging !== 'identical' ? 'on-staging' : 'live',
  unpublishedChanges: openChange,
})

export const stagingComparisonFor = (
  decisionKind: string | undefined
): StagingComparison =>
  decisionKind === 'already-synced'
    ? 'identical'
    : decisionKind === 'fast-forward' || decisionKind === 'blocked'
      ? 'ahead'
      : 'unknown'

export const RECORD_STAGE_LABELS: Record<RecordStage, string> = {
  draft: 'Draft',
  'on-staging': 'On staging',
  live: 'Live',
}

export const UNPUBLISHED_CHANGES_LABEL = 'Unpublished changes'
