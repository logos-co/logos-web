import { z } from 'zod'

import { linkHrefSchema, mediaRefSchema } from '../common'
import { sectionKeySchema } from './shared'

const text = z.string().min(1)
const link = z.object({ label: text, href: linkHrefSchema })

/**
 * Figma line breaks, keyed by copy path (e.g. `cases.0.title`). Desktop breaks
 * apply from the 1440px reference width up, mobile breaks around the 393px
 * reference. Each entry must equal its copy once whitespace is ignored.
 */
const lineBreaks = z
  .object({
    desktop: z.record(text).optional(),
    mobile: z.record(text).optional(),
  })
  .optional()

const caseBox = z.object({
  title: text,
  body: text,
  stat: text,
  /** Dims the stat while the figure is still to be confirmed. */
  statPending: z.boolean().optional(),
  caption: text,
  action: link,
  /** Omitted while the still is outstanding; `imagePending` labels the slot. */
  image: mediaRefSchema.optional(),
  imagePending: text.optional(),
})

const ctaPanel = z.object({
  title: text,
  /** Sets the λ mark before the title (λ Prize). */
  logosMark: z.boolean().optional(),
  body: text,
  cta: link,
  image: mediaRefSchema,
})

export const caseStudiesIndexCopySectionSchema = z.object({
  componentType: z.literal('caseStudiesIndexCopy'),
  key: sectionKeySchema,
  hero: z.object({
    title: text,
    body: text,
    cta: link,
    image: mediaRefSchema,
  }),
  intro: z.object({
    titleMuted: text,
    title: text,
    lead: text,
  }),
  cases: z.array(caseBox).min(1),
  next: z.object({
    title: text,
    panels: z.array(ctaPanel).min(1),
  }),
  paths: z.array(
    z.object({
      title: text,
      body: text,
      cta: link,
    })
  ),
  closing: z.object({
    title: text,
    cta: link,
    secondaryCta: link,
  }),
  lineBreaks,
})
export type CaseStudiesIndexCopySection = z.infer<
  typeof caseStudiesIndexCopySectionSchema
>
