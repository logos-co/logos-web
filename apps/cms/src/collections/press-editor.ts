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
  lexicalEditor,
  createServerFeature,
} from '@payloadcms/richtext-lexical'
import type { RichTextField } from 'payload'

const PressToolbar = createServerFeature({
  key: 'pressToolbar',
  feature: {
    ClientFeature: '@/components/admin/press-toolbar#PressToolbarClient',
  },
})

const pressEditor = lexicalEditor({
  admin: { hideGutter: true },
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter(({ key }) =>
      [
        'paragraph',
        'bold',
        'italic',
        'indent',
        'blockquote',
        'orderedList',
        'unorderedList',
      ].includes(key)
    ),
    HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
    LinkFeature({ enabledCollections: [] }),
    UploadFeature({ enabledCollections: ['media'] }),
    PressToolbar(),
    EXPERIMENTAL_TableFeature(),
    BlocksFeature({
      blocks: [
        CodeBlock(),
        {
          slug: 'pressVideo',
          labels: { singular: 'YouTube video', plural: 'YouTube videos' },
          fields: [
            { name: 'title', type: 'text', required: true },
            {
              name: 'videoId',
              label: 'YouTube video ID',
              type: 'text',
              required: true,
              validate: (value: unknown) =>
                (typeof value === 'string' && /^[\w-]{11}$/.test(value)) ||
                'Enter the 11-character YouTube video ID.',
            },
          ],
        },
      ],
      inlineBlocks: [
        {
          slug: 'pressFootnote',
          labels: { singular: 'Footnote', plural: 'Footnotes' },
          fields: [
            {
              name: 'note',
              type: 'richText',
              required: true,
              editor: lexicalEditor({
                features: [
                  ParagraphFeature(),
                  BoldFeature(),
                  ItalicFeature(),
                  LinkFeature({ enabledCollections: [] }),
                  FixedToolbarFeature(),
                ],
              }),
            },
          ],
        },
      ],
    }),
  ],
})

export const writingField = (name: string): RichTextField => ({
  name,
  type: 'richText',
  editor: pressEditor,
  admin: {
    className:
      name === 'body'
        ? 'press-writing-field press-writing-field--body'
        : 'press-writing-field',
    components: {
      afterInput: ['@/components/admin/press-fields#WritingCount'],
    },
  },
})
