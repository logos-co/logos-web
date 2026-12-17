import { createMediaHtmlSanitiser } from '@repo/media/content'

import { ROUTES } from '@/constants/routes'

export const siteMediaHtmlSanitiser = () =>
  createMediaHtmlSanitiser({ routes: ROUTES })
