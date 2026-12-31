import type { CollectionConfig } from 'payload'

import {
  authenticatedCollectionAccess,
  createSlugField,
  draftContentAdminComponents,
} from './shared-fields'
import { createChangePullRequestHook } from './content-pr-hooks'
import {
  savePageAsPullRequest,
  type PageDocLike,
} from '@/services/content-workflow'

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    components: draftContentAdminComponents,
    defaultColumns: ['title', 'slug', 'updatedAt'],
    useAsTitle: 'title',
    description:
      'Page metadata and sections. Publishing checks the page and keeps it for review until you add it to staging.',
  },
  access: {
    ...authenticatedCollectionAccess,
    delete: () => false,
  },
  disableBulkEdit: true,
  hooks: {
    afterChange: [
      createChangePullRequestHook<PageDocLike>({
        save: savePageAsPullRequest,
      }),
    ],
  },
  fields: [
    createSlugField('Route-derived file slug, e.g. "/" -> "home".'),
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'route',
      type: 'text',
      required: true,
      unique: true,
      admin: {
        description:
          'Internal route starting with "/". Must match page.route in the JSON payload.',
      },
    },
    {
      name: 'page',
      type: 'json',
      required: true,
      // Sections stay in one JSON document. The save workflow validates the
      // complete value with pageCopySchema, so section additions do not need
      // parallel Payload block definitions.
      admin: {
        description: 'Must match @repo/content pageCopySchema exactly.',
      },
    },
  ],
  versions: {
    drafts: true,
  },
}
