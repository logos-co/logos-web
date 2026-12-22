import { PRESS_POST_SLUG_PATTERN } from '@repo/content/schemas'

const PRESS_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const slugifyPressTitle = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export interface PressLegacySlug {
  legacyId?: unknown
  previousSlug?: unknown
}

const isKeptLegacySlug = (
  value: string,
  { legacyId, previousSlug }: PressLegacySlug
): boolean =>
  typeof legacyId === 'number' &&
  PRESS_POST_SLUG_PATTERN.test(value) &&
  (previousSlug === undefined || previousSlug === value)

export const pressSlugError = (
  value: unknown,
  status: unknown,
  legacy: PressLegacySlug = {}
): string | null => {
  if (status === 'draft') return null
  if (typeof value !== 'string' || value.trim() === '')
    return 'Enter a slug before publishing, or use Regenerate.'
  return PRESS_SLUG.test(value) || isKeptLegacySlug(value, legacy)
    ? null
    : 'Use lowercase letters, numbers and single hyphens, with no hyphen at the start or end.'
}
