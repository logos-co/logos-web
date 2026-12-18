import type { CollectionConfig } from 'payload'

import {
  deletePressAuthorAsPullRequest,
  deletePressShowAsPullRequest,
  deletePressTagAsPullRequest,
  savePressAuthorAsPullRequest,
  savePressShowAsPullRequest,
  savePressTagAsPullRequest,
  type PressAuthorDocLike,
  type PressShowDocLike,
  type PressTagDocLike,
} from '@/services/content-workflow'

import {
  createChangePullRequestHook,
  createDeletePullRequestHook,
  createResourceChangePullRequestHook,
  createUnpublishPullRequestHooks,
  lockResourceBeforeChange,
  lockResourceBeforeDelete,
} from './content-pr-hooks'
import { writingField } from './press-editor'
import { pruneEditedHtmlSources } from './press-hooks'
import {
  pressAdminComponents,
  pressPublishField,
  pressHtmlSourcesField,
  pressImageField,
  pressLegacyIdField,
  pressRelations,
  pressRow,
  pressSlugField,
} from './PressPosts'
import {
  authenticatedCollectionAccess,
  pressRelationAdminComponents,
} from './shared-fields'

const unpublishShow = createUnpublishPullRequestHooks<PressShowDocLike>({
  collection: 'press-shows',
  save: deletePressShowAsPullRequest,
})

export const PressShows: CollectionConfig = {
  slug: 'press-shows',
  labels: { singular: 'Podcast show', plural: 'Podcast shows' },
  admin: {
    group: 'Press',
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    description:
      'Publishing writes content/press/shows/<slug>.json. Renaming a show moves its episodes.',
    components: pressAdminComponents,
  },
  access: authenticatedCollectionAccess,
  versions: { drafts: true },
  hooks: {
    beforeChange: [pruneEditedHtmlSources, unpublishShow.beforeChange],
    afterChange: [
      createChangePullRequestHook<PressShowDocLike>({
        save: savePressShowAsPullRequest,
      }),
      unpublishShow.afterChange,
    ],
    beforeDelete: [
      createDeletePullRequestHook<PressShowDocLike>({
        collection: 'press-shows',
        save: deletePressShowAsPullRequest,
      }),
    ],
  },
  fields: [
    pressPublishField(),
    pressRow(
      { name: 'title', type: 'text', required: true },
      pressSlugField('title')
    ),
    ...pressImageField('logo', 'Logo'),
    writingField('description'),
    pressRelations('hosts', 'Hosts', 'press-authors'),
    {
      name: 'episodes',
      type: 'join',
      collection: 'press-episodes',
      on: 'show',
      defaultSort: '-publishedAt',
    },
    pressLegacyIdField(),
    pressHtmlSourcesField(),
  ],
  timestamps: true,
}

const listHooks = <TDoc>(
  collection: 'press-authors' | 'press-tags',
  save: Parameters<typeof createResourceChangePullRequestHook<TDoc>>[0]['save'],
  remove: Parameters<typeof createDeletePullRequestHook<TDoc>>[0]['save']
): CollectionConfig['hooks'] => ({
  beforeChange: [lockResourceBeforeChange],
  afterChange: [createResourceChangePullRequestHook<TDoc>({ save })],
  beforeDelete: [
    lockResourceBeforeDelete,
    createDeletePullRequestHook<TDoc>({ collection, save: remove }),
  ],
})

export const PressAuthors: CollectionConfig = {
  slug: 'press-authors',
  labels: { singular: 'Author', plural: 'Authors' },
  admin: {
    group: 'Press',
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'updatedAt'],
    description:
      'Saving opens a PR that updates content/press/authors/en.json.',
    components: pressRelationAdminComponents,
  },
  access: authenticatedCollectionAccess,
  hooks: listHooks<PressAuthorDocLike>(
    'press-authors',
    savePressAuthorAsPullRequest,
    deletePressAuthorAsPullRequest
  ),
  fields: [
    pressRow(
      { name: 'name', type: 'text', required: true },
      pressSlugField('name')
    ),
    ...pressImageField('avatar', 'Avatar'),
    pressLegacyIdField(),
  ],
  timestamps: true,
}

export const PressTags: CollectionConfig = {
  slug: 'press-tags',
  labels: { singular: 'Tag', plural: 'Tags' },
  admin: {
    group: 'Press',
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'updatedAt'],
    description: 'Saving opens a PR that updates content/press/tags/en.json.',
    components: pressRelationAdminComponents,
  },
  access: authenticatedCollectionAccess,
  hooks: listHooks<PressTagDocLike>(
    'press-tags',
    savePressTagAsPullRequest,
    deletePressTagAsPullRequest
  ),
  fields: [
    pressRow(
      { name: 'name', type: 'text', required: true },
      pressSlugField('name')
    ),
    pressLegacyIdField(),
  ],
  timestamps: true,
}
