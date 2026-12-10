import { createMediaHtmlSanitiser } from '@repo/media/content'

import { ROUTES } from '@/constants/routes'

export const siteMediaHtmlSanitiser = (migratedWakuSlugs: readonly string[]) =>
  createMediaHtmlSanitiser({ routes: ROUTES, migratedWakuSlugs })
