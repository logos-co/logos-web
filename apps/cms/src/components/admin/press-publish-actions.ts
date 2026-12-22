export const PRESS_PUBLISH_DONE_EVENT = 'press-publish:done'

export type PressPublishTarget = 'staging' | 'live'
export type PressPublishAction = 'publish' | 'retract'
export type PressPublishRun = `${PressPublishAction}-${PressPublishTarget}`

export interface PressPublishButton {
  run: PressPublishRun
  label: string
  danger: boolean
  primary: boolean
  needsLive: boolean
}

const adminButton = (
  run: PressPublishRun,
  label: string
): PressPublishButton => ({
  run,
  label,
  danger: run.startsWith('retract'),
  primary: false,
  needsLive: run.endsWith('live'),
})

const ADMIN_BUTTONS: PressPublishButton[] = [
  adminButton('publish-staging', 'Publish to staging'),
  adminButton('publish-live', 'Publish to live'),
  adminButton('retract-staging', 'Retract from staging'),
  adminButton('retract-live', 'Retract from live'),
]

export const pressPublishButtons = ({
  isAdmin,
  liveAllowed,
}: {
  isAdmin: boolean
  liveAllowed: boolean
}): PressPublishButton[] => {
  if (isAdmin) return ADMIN_BUTTONS
  const target: PressPublishTarget = liveAllowed ? 'live' : 'staging'
  return [
    {
      run: `publish-${target}`,
      label: liveAllowed ? 'Publish to production' : 'Publish to staging',
      danger: false,
      primary: true,
      needsLive: false,
    },
    {
      run: `retract-${target}`,
      label: liveAllowed ? 'Retract from production' : 'Retract from staging',
      danger: true,
      primary: false,
      needsLive: false,
    },
  ]
}

const ADMIN_CONFIRM: Record<PressPublishRun, string> = {
  'publish-staging': 'Publish this record to staging?',
  'publish-live':
    'Publish to logos.co? This also releases every other change already on staging.',
  'retract-staging':
    'Remove this record from staging? It stays in the CMS as a draft.',
  'retract-live':
    'Remove this record from logos.co? It stays in the CMS as a draft. This also releases every other change already on staging.',
}

const EDITOR_CONFIRM: Record<PressPublishRun, string> = {
  'publish-staging':
    'Publish this record to the staging site? Live publishing is off on this CMS.',
  'publish-live':
    'Publish this record to production? It goes live on logos.co.',
  'retract-staging':
    'Remove this record from the staging site? It stays in the CMS as a draft.',
  'retract-live':
    'Remove this record from production? It comes off logos.co and stays in the CMS as a draft.',
}

export const pressPublishConfirm = (
  run: PressPublishRun,
  isAdmin: boolean
): string => (isAdmin ? ADMIN_CONFIRM : EDITOR_CONFIRM)[run]
