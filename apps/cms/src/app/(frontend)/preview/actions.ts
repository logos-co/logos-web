'use server'

import {
  buildPressArticlePreview,
  buildPressEpisodePreview,
  type PressArticlePreview,
  type PressEpisodePreview,
} from '@/services/press/preview'

import { previewPayload } from './session'

const unauthorised = () =>
  new Error('Sign in to the CMS to preview press records')

export async function previewPressArticle(
  doc: Record<string, unknown>
): Promise<PressArticlePreview> {
  const payload = await previewPayload()
  if (!payload) throw unauthorised()
  return buildPressArticlePreview(payload, undefined, doc)
}

export async function previewPressEpisode(
  doc: Record<string, unknown>
): Promise<PressEpisodePreview> {
  const payload = await previewPayload()
  if (!payload) throw unauthorised()
  return buildPressEpisodePreview(payload, undefined, doc)
}
