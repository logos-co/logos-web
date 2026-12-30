import { pressChannelNameSchema } from '@repo/content/schemas'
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

export const pressSlugField = (
  sourceField: 'title' | 'name',
  {
    legacyCase = false,
    description,
    sidebar = false,
  }: { legacyCase?: boolean; description?: string; sidebar?: boolean } = {}
): Field => ({
  name: 'slug',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  validate: ((value, { data, previousValue }) =>
    pressSlugError(
      value,
      (data as { _status?: unknown })._status,
      legacyCase
        ? {
            legacyId: (data as { legacyId?: unknown }).legacyId,
            previousSlug: previousValue,
          }
        : {}
    ) ?? true) satisfies TextFieldSingleValidation,
  admin: {
    ...(description && { description }),
    ...(sidebar && { position: 'sidebar' as const }),
    components: {
      Field: {
        path: '@/components/admin/press-fields#PressSlug',
        clientProps: { sourceField },
      },
    },
  },
})

export const pressLegacyIdField = (): Field => ({
  name: 'legacyId',
  label: 'Strapi ID',
  type: 'number',
  admin: {
    hidden: true,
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
    admin: {
      className: 'press-cover',
      ...(description && { description }),
      components: {
        Cell: '@/components/admin/press-thumbnail-cell#PressThumbnailCell',
      },
    },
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
    {
      name: `${name}Caption`,
      label: `${label} caption`,
      type: 'text',
      admin: { description: 'Optional text shown under the image.' },
    }
  ),
  {
    name: `${name}Decorative`,
    label: `${label} is decorative (empty alt text)`,
    type: 'checkbox',
    defaultValue: false,
    admin: {
      description:
        'Tick when the image adds no information for screen readers.',
    },
  },
]

export const pressRelations = (
  name: 'authors' | 'tags' | 'hosts' | 'relatedPosts',
  title: string,
  relationTo: RelationshipField['relationTo'],
  description?: string
): Field =>
  ({
    name,
    type: 'relationship',
    relationTo,
    hasMany: true,
    admin: {
      isSortable: true,
      ...(relationTo === 'press-authors' && { appearance: 'drawer' }),
      ...(description && { description }),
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
    '@/components/admin/recent-pr-banner.tsx#RecentCollectionPrBanner',
  ],
  edit: {
    PublishButton:
      '@/components/admin/content-pr-save-button.tsx#HiddenPublishButton',
    editMenuItems: [
      '@/components/admin/press-view-in-production.tsx#PressViewInProduction',
    ],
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
  pressRow(pressSlugField('title', { legacyCase: true }), {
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
            admin: { placeholder: 'Add relation', appearance: 'drawer' },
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
  defaultSort: '-publishedAt',
  admin: {
    group: 'Press',
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'publishedAt', '_status', 'updatedAt'],
    description:
      'Save Draft keeps your work in the CMS. Use the Site panel to publish the article.',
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
  defaultSort: '-publishedAt',
  admin: {
    group: 'Press',
    useAsTitle: 'title',
    defaultColumns: [
      'title',
      'show',
      'episodeNumber',
      'publishedAt',
      '_status',
      'updatedAt',
    ],
    description:
      'Save Draft keeps your work in the CMS. Use the Site panel to publish the episode.',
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
