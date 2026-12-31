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

const showDescription = writingField('description')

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
    defaultColumns: ['title', 'logo', '_status', 'updatedAt'],
    description:
      'Podcast shows group episodes on the site. Renaming a show moves its episodes to the new address.',
    components: pressAdminComponents,
  },
  access: authenticatedCollectionAccess,
  disableBulkEdit: true,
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
      {
        name: 'title',
        type: 'text',
        required: true,
        admin: { description: 'Show name, as listeners see it.' },
      },
      pressSlugField('title', {
        description:
          'Part of the show address. Changing it moves every episode of the show.',
      })
    ),
    ...pressImageField(
      'logo',
      'Logo',
      'Square artwork shown on the show page and its episodes.'
    ),
    {
      ...showDescription,
      admin: {
        ...showDescription.admin,
        description: 'Short introduction shown on the show page.',
      },
    },
    pressRelations(
      'hosts',
      'Hosts',
      'press-authors',
      'People who present the show. Pick existing authors or add a new one.'
    ),
    {
      name: 'episodes',
      type: 'join',
      collection: 'press-episodes',
      on: 'show',
      defaultSort: '-publishedAt',
      admin: {
        description: 'Episodes of this show. Edit them under Episodes.',
        defaultColumns: ['title', 'episodeNumber', 'publishedAt', '_status'],
      },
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
    defaultColumns: ['name', 'avatar', 'updatedAt'],
    description:
      'People credited on articles and episodes. Changes go live with the next article, episode or show that uses them.',
    components: pressRelationAdminComponents,
  },
  access: authenticatedCollectionAccess,
  hooks: listHooks<PressAuthorDocLike>(
    'press-authors',
    savePressAuthorAsPullRequest,
    deletePressAuthorAsPullRequest
  ),
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: { description: 'Full name, as shown in bylines.' },
    },
    pressSlugField('name', {
      sidebar: true,
      description:
        'Short ID that links articles and episodes to this author. Rarely needs changing.',
    }),
    ...pressImageField(
      'avatar',
      'Avatar',
      'Square photo shown next to the name.'
    ),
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
    defaultColumns: ['name', 'updatedAt'],
    description:
      'Topics used to group articles and episodes. Changes go live with the next article, episode or show that uses them.',
    components: pressRelationAdminComponents,
  },
  access: authenticatedCollectionAccess,
  hooks: listHooks<PressTagDocLike>(
    'press-tags',
    savePressTagAsPullRequest,
    deletePressTagAsPullRequest
  ),
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: { description: 'Tag name, as shown on the site.' },
    },
    pressSlugField('name', {
      sidebar: true,
      description:
        'Short ID that links articles and episodes to this tag. Rarely needs changing.',
    }),
    pressLegacyIdField(),
  ],
  timestamps: true,
}
