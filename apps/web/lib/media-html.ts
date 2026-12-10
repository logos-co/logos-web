import { createMediaHtmlSanitiser } from '@repo/media/content'

import { ROUTES } from '@/constants/routes'

import migratedWakuSlugs from './press-preview-articles.json'

export const { sanitiseMediaArticle, sanitiseMediaPodcast } =
  createMediaHtmlSanitiser({ routes: ROUTES, migratedWakuSlugs })
