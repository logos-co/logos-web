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
      'Repo-backed page metadata and sections. Saving validates and writes content/pages/en/<slug>.json through a GitHub pull request.',
  },
  access: {
    ...authenticatedCollectionAccess,
    delete: () => false,
  },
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
