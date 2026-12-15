const PRESS_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const slugifyPressTitle = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const pressSlugError = (
  value: unknown,
  status: unknown
): string | null => {
  if (status === 'draft') return null
  if (typeof value !== 'string' || value.trim() === '')
    return 'Enter a slug before publishing, or use Regenerate.'
  return PRESS_SLUG.test(value)
    ? null
    : 'Use lowercase letters, numbers and single hyphens, with no hyphen at the start or end.'
}
