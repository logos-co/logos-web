import {
  slugField,
  type CollectionConfig,
  type Field,
  type RelationshipField,
} from 'payload'
import { writingField } from './press-editor'
import { authenticatedCollectionAccess } from './shared-fields'

const row = (...fields: Field[]): Field => ({
  type: 'row',
  admin: { className: 'press-form-row' },
  fields,
})
const relations = (
  name: 'authors' | 'tags' | 'relatedPosts',
  relationTo: 'press-tags' | 'press-authors' | 'press-drafts'
): RelationshipField => ({
  name,
  label: name === 'relatedPosts' ? 'Related posts' : undefined,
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
        clientProps: {
          title: {
            authors: 'Authors',
            tags: 'Tags',
            relatedPosts: 'Related posts',
          }[name],
        },
      },
    },
  },
})

export const PressDrafts: CollectionConfig = {
  slug: 'press-drafts',
  labels: { singular: 'Press draft', plural: 'Press drafts' },
  admin: {
    group: 'Press',
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'publishDate', 'updatedAt'],
    preview: (doc) => (doc.id ? `/press-preview/${doc.id}` : null),
  },
  access: authenticatedCollectionAccess,
  versions: true,
  fields: [
    row(
      {
        name: 'kind',
        label: 'Type',
        type: 'select',
        required: true,
        defaultValue: 'article',
        options: [
          { label: 'Article', value: 'article' },
          { label: 'Episode', value: 'episode' },
        ],
      },
      {
        name: 'featured',
        type: 'checkbox',
        defaultValue: false,
        admin: {
          components: {
            Field: '@/components/admin/press-fields#FeaturedSwitch',
          },
        },
      }
    ),
    row(
      { name: 'title', type: 'text', required: true },
      { name: 'subtitle', type: 'text' }
    ),
    row(
      ...slugField({
        required: false,
        disableUnique: true,
        overrides: (row) => ({
          ...row,
          fields: row.fields.map((field) =>
            field.type === 'text'
              ? {
                  ...field,
                  label: 'slug',
                  admin: {
                    ...field.admin,
                    components: {
                      Field: '@/components/admin/press-fields#PressSlug',
                    },
                  },
                }
              : field
          ),
        }),
      }).fields,
      {
        name: 'publishDate',
        label: 'Publish date',
        type: 'date',
        admin: {
          date: { pickerAppearance: 'dayOnly', displayFormat: 'MM/dd/yyyy' },
        },
      }
    ),
    row(
      {
        name: 'episodeNumber',
        label: 'Episode number',
        type: 'number',
        admin: { step: 1 },
      },
      {
        name: 'podcastShow',
        label: 'Podcast show',
        type: 'relationship',
        relationTo: 'press-shows',
        admin: { placeholder: 'Add relation' },
      }
    ),
    {
      name: 'coverImage',
      label: 'Cover image',
      type: 'upload',
      relationTo: 'media',
      filterOptions: { mimeType: { like: 'image/' } },
      admin: { className: 'press-cover' },
    },
    writingField('summary'),
    writingField('body'),
    writingField('credits'),
    row(relations('authors', 'press-authors'), relations('tags', 'press-tags')),
    {
      name: 'channels',
      label: 'Channels (Youtube, Apple Podcasts, etc)',
      type: 'array',
      labels: { singular: 'Channel', plural: 'Channels' },
      admin: { className: 'press-channels' },
      fields: [
        row(
          {
            name: 'channel',
            type: 'select',
            options: [
              'Spotify',
              'Youtube',
              'Simplecast',
              'Google Podcasts',
              'Apple Podcasts',
            ],
          },
          { name: 'link', type: 'text', required: true }
        ),
      ],
    },
    relations('relatedPosts', 'press-drafts'),
    {
      name: 'discourseTopicId',
      label: 'discourse_topic_id',
      type: 'number',
      admin: { step: 1 },
    },
    {
      name: 'blocks',
      type: 'blocks',
      blocks: [
        { slug: 'richText', fields: [writingField('body')] },
        {
          slug: 'codeBlock',
          fields: [
            { name: 'language', type: 'text' },
            { name: 'code', type: 'textarea' },
          ],
        },
        {
          slug: 'interactiveEmbed',
          fields: [
            { name: 'title', type: 'text' },
            { name: 'fullHtml', type: 'textarea' },
            { name: 'html', type: 'textarea' },
            { name: 'css', type: 'textarea' },
            { name: 'js', type: 'textarea' },
            { name: 'height', type: 'number' },
          ],
        },
      ],
    },
    {
      name: 'htmlFile',
      label: 'html_file',
      type: 'json',
      admin: {
        components: { Field: '@/components/admin/press-fields#HtmlFile' },
      },
    },
    { name: 'markdownBody', label: 'markdown_body', type: 'textarea' },
    {
      name: 'ogImage',
      label: 'og_image',
      type: 'upload',
      relationTo: 'media',
      filterOptions: { mimeType: { like: 'image/' } },
      admin: { className: 'press-cover' },
    },
  ],
}
