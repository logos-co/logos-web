import { z } from 'zod'

import { linkHrefSchema, mediaRefSchema } from '../common'
import { sectionKeySchema } from './shared'

const text = z.string().min(1)
const sectionId = z.enum([
  'what-we-do',
  'what-we-look-at',
  'latest-media',
  'library',
])

export const publicStackPolicyCopySectionSchema = z.object({
  componentType: z.literal('publicStackPolicyCopy'),
  key: sectionKeySchema,
  hero: z.object({
    title: text,
    intro: text,
    image: mediaRefSchema,
  }),
  subnav: z.object({
    label: text,
    items: z.array(z.object({ id: sectionId, label: text })).length(4),
  }),
  whatWeDo: z.object({
    heading: text,
    cards: z
      .array(
        z.object({
          title: text,
          body: text,
          image: mediaRefSchema,
          cta: z.object({ label: text, href: linkHrefSchema.optional() }),
        })
      )
      .length(4),
  }),
  whatWeLookAt: z.object({
    heading: text,
    cards: z.array(z.object({ title: text, body: text })).length(4),
  }),
  latestMedia: z.object({
    heading: text,
    featured: z
      .array(
        z.object({
          kind: text,
          title: text,
          href: linkHrefSchema,
          image: mediaRefSchema,
          cta: text,
        })
      )
      .length(2),
    entries: z
      .array(
        z.object({
          date: text,
          author: text.optional(),
          title: text,
          titleFont: z.enum(['serif', 'sans']),
          summary: text,
          href: linkHrefSchema,
          image: mediaRefSchema,
          cta: text,
        })
      )
      .min(1),
  }),
  library: z.object({
    heading: text,
    rows: z.array(z.object({ label: text, value: text })).min(1),
  }),
})

export type PublicStackPolicyCopySection = z.infer<
  typeof publicStackPolicyCopySectionSchema
>
export type PublicStackPolicySectionId = z.infer<typeof sectionId>
