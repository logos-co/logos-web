import type { CollectionBeforeChangeHook } from 'payload'

import { loadPressMedia } from '@/services/content-workflow/press-records'
import {
  isSourceCurrent,
  parseHtmlSources,
  type PressHtmlSources,
} from '@/services/press/html-sources'

export const PRESS_HTML_SOURCES_FIELD = 'pressHtmlSources'

export const pruneEditedHtmlSources: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  const sources = parseHtmlSources(
    data[PRESS_HTML_SOURCES_FIELD] ?? originalDoc?.[PRESS_HTML_SOURCES_FIELD]
  )
  const fields = Object.keys(sources)
  if (fields.length === 0) return data
  const kept: PressHtmlSources = {}
  for (const field of fields) {
    const value = field in data ? data[field] : originalDoc?.[field]
    const current = await loadPressMedia(req.payload, req, [], [value])
      .then((media) => isSourceCurrent(value, sources[field], media))
      .catch(() => false)
    if (current) kept[field] = sources[field]
  }
  return { ...data, [PRESS_HTML_SOURCES_FIELD]: kept }
}
