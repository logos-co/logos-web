import { PRESS_POST_SLUG_PATTERN } from '@repo/content/schemas'

const PRESS_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const slugifyPressTitle = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export interface PressExistingSlug {
  previousSlug?: unknown
  isContentSync?: boolean
}

/** A post slug from content/press may keep capitals while it is unchanged. */
const isKeptExistingSlug = (
  value: string,
  { previousSlug, isContentSync }: PressExistingSlug
): boolean =>
  PRESS_POST_SLUG_PATTERN.test(value) &&
  (isContentSync === true || previousSlug === value)

export const pressSlugError = (
  value: unknown,
  status: unknown,
  existing: PressExistingSlug = {}
): string | null => {
  if (status === 'draft') return null
  if (typeof value !== 'string' || value.trim() === '')
    return 'Enter a slug before publishing, or use Regenerate.'
  return PRESS_SLUG.test(value) || isKeptExistingSlug(value, existing)
    ? null
    : 'Use lowercase letters, numbers and single hyphens, with no hyphen at the start or end.'
}
