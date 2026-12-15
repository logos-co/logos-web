import {
  BlocksFeature,
  BoldFeature,
  CodeBlock,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  HeadingFeature,
  ItalicFeature,
  LinkFeature,
  ParagraphFeature,
  UploadFeature,
  createServerFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import type { RichTextField } from 'payload'

import { PRESS_BLOCKS, PRESS_CODE_LANGUAGES } from '@/services/press/constants'

const YOUTUBE_URL =
  /^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}/

const PressToolbar = createServerFeature({
  key: 'pressToolbar',
  feature: {
    ClientFeature: '@/components/admin/press-toolbar#PressToolbarClient',
  },
})

const KEPT_DEFAULT_FEATURES = [
  'paragraph',
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'subscript',
  'superscript',
  'inlineCode',
  'indent',
  'blockquote',
  'orderedList',
  'unorderedList',
  'horizontalRule',
  'inlineToolbar',
]

const footnoteEditor = lexicalEditor({
  features: [
    ParagraphFeature(),
    BoldFeature(),
    ItalicFeature(),
    LinkFeature({ enabledCollections: [] }),
    FixedToolbarFeature(),
  ],
})

export const pressEditor = lexicalEditor({
  admin: { hideGutter: true },
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter(({ key }) => KEPT_DEFAULT_FEATURES.includes(key)),
    HeadingFeature({
      enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
    }),
    LinkFeature({ enabledCollections: [] }),
    UploadFeature({
      enabledCollections: ['media'],
      collections: {
        media: {
          fields: [
            {
              name: 'alt',
              type: 'text',
              admin: {
                description:
                  'Alt text for this placement. Leave empty to use the media alt text.',
              },
            },
          ],
        },
      },
    }),
    PressToolbar(),
    EXPERIMENTAL_TableFeature(),
    BlocksFeature({
      blocks: [
        CodeBlock({
          defaultLanguage: 'plaintext',
          languages: { ...PRESS_CODE_LANGUAGES },
        }),
        {
          slug: PRESS_BLOCKS.video,
          labels: { singular: 'YouTube video', plural: 'YouTube videos' },
          fields: [
            {
              name: 'url',
              label: 'YouTube URL',
              type: 'text',
              required: true,
              validate: (value: unknown) =>
                (typeof value === 'string' && YOUTUBE_URL.test(value)) ||
                'Enter a YouTube video URL.',
            },
          ],
        },
      ],
      inlineBlocks: [
        {
          slug: PRESS_BLOCKS.footnote,
          labels: { singular: 'Footnote', plural: 'Footnotes' },
          fields: [
            { name: 'footnoteId', type: 'text', admin: { hidden: true } },
            {
              name: 'note',
              type: 'richText',
              required: true,
              editor: footnoteEditor,
            },
          ],
        },
      ],
    }),
  ],
})

export const writingField = (name: string, label?: string): RichTextField => ({
  name,
  ...(label && { label }),
  type: 'richText',
  editor: pressEditor,
  admin: {
    className:
      name === 'body'
        ? 'press-writing-field press-writing-field--body'
        : 'press-writing-field',
    components: {
      beforeInput: ['@/components/admin/press-fields#HtmlSourceWarning'],
      afterInput: ['@/components/admin/press-fields#WritingCount'],
    },
  },
})
