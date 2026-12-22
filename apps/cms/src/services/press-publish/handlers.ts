import { NextResponse, type NextRequest } from 'next/server'
import type { Payload, TypedUser } from 'payload'

import type { RecordState } from '../content-workflow/record-state'
import { githubConfigErrorResponse, logWorkflowError } from '../github-errors'
import {
  isPressPublishCollection,
  type PressPublishCollection,
} from './records'
import {
  LIVE_DISABLED_MESSAGE,
  type PressPublishInput,
  type PressPublishResult,
  type PressPublishTarget,
} from './publish-record'

export interface PressPublishRouteDependencies {
  getPayload: () => Promise<Payload>
  configureGithub: () => void
  publish: (input: PressPublishInput) => Promise<PressPublishResult>
  productionAllowed: () => boolean
}

export interface PressRecordStateDependencies {
  configureGithub: () => void
  recordState: (
    payload: Payload,
    collection: PressPublishCollection,
    id: number
  ) => Promise<{ state: RecordState; liveUrl: string | null }>
}

const isRecordId = (value: unknown): boolean =>
  (typeof value === 'number' && Number.isSafeInteger(value)) ||
  (typeof value === 'string' && /^\d+$/.test(value))

const isTarget = (value: unknown): value is PressPublishTarget =>
  value === 'staging' || value === 'live'

export const createPressPublishGetHandler =
  ({
    getPayload,
    productionAllowed,
    configureGithub,
    recordState,
  }: Pick<PressPublishRouteDependencies, 'getPayload' | 'productionAllowed'> &
    Partial<PressRecordStateDependencies>) =>
  async (req: NextRequest): Promise<NextResponse> => {
    const payload = await getPayload()
    const { user } = await payload.auth({ headers: req.headers })
    if (!user)
      return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
    const liveAllowed = productionAllowed()
    const params = new URL(req.url).searchParams
    const collection = params.get('collection')
    const id = params.get('id')
    let state: RecordState | undefined
    let liveUrl: string | null = null
    let stateError: string | undefined
    if (
      recordState &&
      configureGithub &&
      isPressPublishCollection(collection) &&
      isRecordId(id)
    ) {
      try {
        configureGithub()
        const result = await recordState(payload, collection, Number(id))
        state = result.state
        liveUrl = result.liveUrl
      } catch (error) {
        logWorkflowError('press-publish state', error)
        stateError = 'The site status could not be read.'
      }
    }
    return NextResponse.json(
      {
        liveAllowed,
        ...(!liveAllowed && { liveBlockedReason: LIVE_DISABLED_MESSAGE }),
        ...(state && { state }),
        ...(liveUrl && { liveUrl }),
        ...(stateError && { stateError }),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }

export const createPressPublishPostHandler =
  ({ getPayload, configureGithub, publish }: PressPublishRouteDependencies) =>
  async (req: NextRequest): Promise<NextResponse> => {
    if (
      req.headers.get('sec-fetch-site') !== 'same-origin' ||
      req.headers.get('content-type')?.split(';')[0]?.trim() !==
        'application/json'
    ) {
      return NextResponse.json(
        { error: 'A same-origin JSON request is required' },
        { status: 403 }
      )
    }
    const payload = await getPayload()
    const { user } = await payload.auth({ headers: req.headers })
    if (!user)
      return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })

    const body: unknown = await req.json().catch(() => null)
    if (
      !body ||
      typeof body !== 'object' ||
      !('collection' in body) ||
      !isPressPublishCollection(body.collection) ||
      !('id' in body) ||
      !isRecordId(body.id) ||
      !('target' in body) ||
      !isTarget(body.target) ||
      !('action' in body) ||
      (body.action !== 'publish' && body.action !== 'retract')
    ) {
      return NextResponse.json(
        {
          error:
            'Send collection, id, target ("staging" or "live") and action ("publish" or "retract").',
        },
        { status: 400 }
      )
    }

    try {
      configureGithub()
    } catch (error) {
      return githubConfigErrorResponse('press-publish', error)
    }

    const result = await publish({
      payload,
      user: user as TypedUser,
      collection: body.collection,
      id: Number(body.id),
      target: body.target,
      action: body.action,
    })
    return NextResponse.json(result, {
      status: result.ok ? 200 : 409,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
