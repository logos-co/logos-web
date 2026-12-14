import {
  PRESS_POST_SLUG_PATTERN,
  pressChannelNameSchema,
} from '@repo/content/schemas'
import type {
  CollectionConfig,
  Field,
  RelationshipField,
  TextFieldSingleValidation,
} from 'payload'

import {
  deletePressArticleAsPullRequest,
  deletePressEpisodeAsPullRequest,
  savePressArticleAsPullRequest,
  savePressEpisodeAsPullRequest,
  type PressArticleDocLike,
  type PressEpisodeDocLike,
} from '@/services/content-workflow'

import {
  createChangePullRequestHook,
  createDeletePullRequestHook,
  createUnpublishPullRequestHooks,
} from './content-pr-hooks'
import { pressSlugError } from '@/services/press/slug'

import { writingField } from './press-editor'
import { PRESS_HTML_SOURCES_FIELD, pruneEditedHtmlSources } from './press-hooks'
import { authenticatedCollectionAccess } from './shared-fields'

export const pressRow = (...fields: Field[]): Field => ({
  type: 'row',
  admin: { className: 'press-form-row' },
  fields,
})

const slugValidator =
  (legacyCase: boolean): TextFieldSingleValidation =>
  (value, { data, operation, previousValue }) =>
    value === null ||
    value === undefined ||
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ||
    (legacyCase &&
      typeof (data as { legacyId?: unknown }).legacyId === 'number' &&
      PRESS_POST_SLUG_PATTERN.test(value) &&
      (operation === 'create' || previousValue === value)) ||
    'Use lowercase letters, numbers and single hyphens.'

export const pressSlugField = ({
  legacyCase = false,
}: { legacyCase?: boolean } = {}): Field => ({
  name: 'slug',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  validate: (value: unknown, { data }: { data: Record<string, unknown> }) =>
    pressSlugError(value, data._status) ?? true,
  admin: {
    components: { Field: '@/components/admin/press-fields#PressSlug' },
  },
})

export const pressLegacyIdField = (): Field => ({
  name: 'legacyId',
  label: 'Strapi ID',
  type: 'number',
  admin: {
    position: 'sidebar',
    readOnly: true,
    description: 'Kept so RSS readers do not see imported posts as new.',
  },
})

export const pressHtmlSourcesField = (): Field => ({
  name: PRESS_HTML_SOURCES_FIELD,
  type: 'json',
  admin: { hidden: true },
})

export const pressPublishField = (): Field => ({
  name: 'sitePublish',
  type: 'ui',
  admin: {
    position: 'sidebar',
    components: {
      Field: '@/components/admin/press-publish-panel.tsx#PressPublishPanel',
    },
  },
})

export const pressImageField = (
  name: string,
  label: string,
  description?: string
): Field[] => [
  {
    name,
    label,
    type: 'upload',
    relationTo: 'media',
    filterOptions: { mimeType: { like: 'image/' } },
    admin: { className: 'press-cover', ...(description && { description }) },
  },
  pressRow(
    {
      name: `${name}Alt`,
      label: `${label} alt text`,
      type: 'text',
      admin: {
        description: 'Leave empty to use the alt text of the media item.',
      },
    },
    { name: `${name}Caption`, label: `${label} caption`, type: 'text' }
  ),
  {
    name: `${name}Decorative`,
    label: `${label} is decorative (empty alt text)`,
    type: 'checkbox',
    defaultValue: false,
  },
]

export const pressRelations = (
  name: 'authors' | 'tags' | 'hosts' | 'relatedPosts',
  title: string,
  relationTo: RelationshipField['relationTo']
): Field =>
  ({
    name,
    type: 'relationship',
    relationTo,
    hasMany: true,
    admin: {
      isSortable: true,
      placeholder: 'Add relation',
      className: 'press-relations',
      components: {
        Label: {
          path: '@/components/admin/press-fields#RelationLabel',
          clientProps: { title },
        },
      },
    },
  }) as Field

export const pressAdminComponents = {
  beforeList: [
    '@/components/admin/production-sync-panel.tsx#ProductionSyncPanel',
    '@/components/admin/recent-pr-banner.tsx#RecentCollectionPrBanner',
  ],
  edit: {
    beforeDocumentControls: [
      '@/components/admin/recent-pr-banner.tsx#RecentDocumentPrBanner',
    ],
    PublishButton: {
      path: '@/components/admin/content-pr-save-button.tsx#ContentPrSaveButton',
      clientProps: { publish: true },
    },
  },
}

const pressPreviewUrl =
  (kind: 'article' | 'episode') =>
  (doc: Record<string, unknown> | undefined, serverURL: string) =>
    doc?.id === undefined || doc.id === null
      ? null
      : `${serverURL}/preview/${kind}/${String(doc.id)}`

export const pressPreviewAdmin = (
  kind: 'article' | 'episode'
): Pick<NonNullable<CollectionConfig['admin']>, 'livePreview' | 'preview'> => {
  const url = pressPreviewUrl(kind)
  return {
    livePreview: {
      url: ({ data, req }) => url(data, req.payload.config.serverURL),
    },
    preview: (doc, { req }) => url(doc, req.payload.config.serverURL),
  }
}

const postFields = (kind: 'article' | 'episode'): Field[] => [
  pressPublishField(),
  pressRow(
    { name: 'title', type: 'text', required: true },
    { name: 'subtitle', type: 'text' }
  ),
  pressRow(pressSlugField({ legacyCase: true }), {
    name: 'publishedAt',
    label: 'Publish date',
    type: 'date',
    required: true,
    admin: {
      date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' },
    },
  }),
  ...(kind === 'episode'
    ? [
        pressRow(
          {
            name: 'show',
            label: 'Podcast show',
            type: 'relationship',
            relationTo: 'press-shows',
            required: true,
            admin: { placeholder: 'Add relation' },
          },
          {
            name: 'episodeNumber',
            label: 'Episode number',
            type: 'number',
            min: 0,
            admin: { step: 1 },
          }
        ),
      ]
    : []),
  {
    name: 'featured',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      components: {
        Field: '@/components/admin/press-fields#FeaturedSwitch',
      },
    },
  },
  ...(kind === 'article'
    ? [
        {
          name: 'fromWakuBlog',
          label: 'Migrated from blog.waku.org',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            description:
              'The body already starts with the cover and summary, so the page does not repeat them, and old blog.waku.org links to this post point here.',
          },
        } satisfies Field,
      ]
    : []),
  ...pressImageField('coverImage', 'Cover image'),
  writingField('summary'),
  writingField('body'),
  ...(kind === 'episode'
    ? [writingField('credits'), writingField('transcript')]
    : []),
  pressRow(
    pressRelations('authors', 'Authors', 'press-authors'),
    pressRelations('tags', 'Tags', 'press-tags')
  ),
  ...(kind === 'episode'
    ? [
        {
          name: 'channels',
          label: 'Listening links',
          type: 'array',
          labels: { singular: 'Channel', plural: 'Channels' },
          admin: { className: 'press-channels' },
          fields: [
            pressRow(
              {
                name: 'name',
                label: 'Channel',
                type: 'select',
                required: true,
                options: pressChannelNameSchema.options.map((value) => ({
                  label: value.replace('_', ' '),
                  value,
                })),
              },
              {
                name: 'url',
                label: 'Link',
                type: 'text',
                required: true,
                validate: (value: unknown) =>
                  (typeof value === 'string' && value.startsWith('https://')) ||
                  'Links start with https://',
              }
            ),
          ],
        } satisfies Field,
      ]
    : []),
  pressRelations('relatedPosts', 'Related posts', [
    'press-articles',
    'press-episodes',
  ]),
  {
    name: 'discourseTopicId',
    label: 'Discourse topic ID',
    type: 'number',
    admin: { step: 1 },
  },
  ...pressImageField(
    'ogImage',
    'Social image',
    'Shown when the post is shared. Leave empty and the site build generates one from the title, authors, date and cover.'
  ),
  {
    name: 'blocks',
    label: 'Embedded blocks',
    type: 'blocks',
    admin: {
      initCollapsed: true,
      description:
        'Rendered after the body. Interactive embeds hold a full HTML document.',
    },
    blocks: [
      {
        slug: 'richText',
        labels: { singular: 'HTML', plural: 'HTML' },
        fields: [{ name: 'body', type: 'code', admin: { language: 'html' } }],
      },
      {
        slug: 'codeBlock',
        fields: [
          { name: 'language', type: 'text' },
          { name: 'code', type: 'code', required: true },
        ],
      },
      {
        slug: 'interactiveEmbed',
        fields: [
          { name: 'title', type: 'text' },
          { name: 'fullHtml', type: 'code', admin: { language: 'html' } },
          { name: 'html', type: 'code', admin: { language: 'html' } },
          { name: 'css', type: 'code', admin: { language: 'css' } },
          { name: 'js', type: 'code', admin: { language: 'javascript' } },
          { name: 'height', type: 'number', min: 1 },
        ],
      },
    ],
  },
  pressLegacyIdField(),
  pressHtmlSourcesField(),
]

const unpublishArticle = createUnpublishPullRequestHooks<PressArticleDocLike>({
  collection: 'press-articles',
  save: deletePressArticleAsPullRequest,
})

export const PressArticles: CollectionConfig = {
  slug: 'press-articles',
  labels: { singular: 'Article', plural: 'Articles' },
  admin: {
    group: 'Press',
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'publishedAt', '_status', 'updatedAt'],
    description:
      'Saving keeps a draft. Publishing opens a PR that writes content/press/articles/<slug>/.',
    components: pressAdminComponents,
    ...pressPreviewAdmin('article'),
  },
  access: authenticatedCollectionAccess,
  versions: { drafts: true },
  hooks: {
    beforeChange: [pruneEditedHtmlSources, unpublishArticle.beforeChange],
    afterChange: [
      createChangePullRequestHook<PressArticleDocLike>({
        save: savePressArticleAsPullRequest,
      }),
      unpublishArticle.afterChange,
    ],
    beforeDelete: [
      createDeletePullRequestHook<PressArticleDocLike>({
        collection: 'press-articles',
        save: deletePressArticleAsPullRequest,
      }),
    ],
  },
  fields: postFields('article'),
  timestamps: true,
}

const unpublishEpisode = createUnpublishPullRequestHooks<PressEpisodeDocLike>({
  collection: 'press-episodes',
  save: deletePressEpisodeAsPullRequest,
})

export const PressEpisodes: CollectionConfig = {
  slug: 'press-episodes',
  labels: { singular: 'Episode', plural: 'Episodes' },
  admin: {
    group: 'Press',
    useAsTitle: 'title',
    defaultColumns: ['title', 'show', 'episodeNumber', '_status', 'updatedAt'],
    description:
      'Saving keeps a draft. Publishing opens a PR that writes content/press/podcasts/<show>/<slug>/.',
    components: pressAdminComponents,
    ...pressPreviewAdmin('episode'),
  },
  access: authenticatedCollectionAccess,
  versions: { drafts: true },
  hooks: {
    beforeChange: [pruneEditedHtmlSources, unpublishEpisode.beforeChange],
    afterChange: [
      createChangePullRequestHook<PressEpisodeDocLike>({
        save: savePressEpisodeAsPullRequest,
      }),
      unpublishEpisode.afterChange,
    ],
    beforeDelete: [
      createDeletePullRequestHook<PressEpisodeDocLike>({
        collection: 'press-episodes',
        save: deletePressEpisodeAsPullRequest,
      }),
    ],
  },
  fields: postFields('episode'),
  timestamps: true,
}
