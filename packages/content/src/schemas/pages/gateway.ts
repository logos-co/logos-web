import { z } from 'zod'

const text = z.string().min(1)
const responsiveText = z.union([
  text,
  z.object({
    desktop: text,
    mobile: text.optional(),
    desktopLines: text.optional(),
    mobileLines: text.optional(),
  }),
])
const introduction = z.object({ title: responsiveText, body: responsiveText })
const card = introduction.extend({ badge: responsiveText.optional() })
const chapter = introduction.shape
const milestone = z.object({
  number: text,
  title: responsiveText,
  status: responsiveText,
})
const value = z.object({ label: responsiveText, body: responsiveText })
const phase = (count: number) =>
  introduction.extend({
    steps: z
      .array(z.object({ number: text, body: responsiveText, badge: text }))
      .length(count),
  })

export const gatewayCopySectionSchema = z.object({
  componentType: z.literal('gatewayCopy'),
  key: text,
  cover: z.object({
    project: text,
    title: responsiveText,
    note: responsiveText,
  }),
  intro: z.object({
    ...chapter,
    rfpLabel: text,
    repositoryLabel: text,
    recording: responsiveText,
    stats: z.array(value).length(4),
  }),
  apps: z.object({
    ...chapter,
    cards: z.array(introduction).length(3),
    funding: introduction,
    milestones: z.array(milestone).length(7),
  }),
  swap: z.object({
    ...chapter,
    steps: z.array(text).length(6),
    first: z.object({
      title: text,
      body: responsiveText,
      outcome: responsiveText,
      caption: responsiveText,
      message: responsiveText,
      transport: responsiveText,
    }),
    diagram: z.object({
      bitcoin: text,
      executionZone: text,
      empty: text,
      taker: text,
      maker: text,
      btc: text,
      lez: text,
    }),
    firstNext: text,
    next: text,
    restart: text,
  }),
  witness: z.object({
    ...chapter,
    cards: z.array(introduction.extend({ witness: responsiveText })).length(2),
    bars: z
      .array(
        z.object({
          label: responsiveText,
          size: responsiveText,
          value: z.number().positive(),
        })
      )
      .length(3),
  }),
  stack: z.object({
    ...chapter,
    nodes: z
      .array(
        z.object({
          title: responsiveText,
          badge: text.optional(),
          items: z.array(responsiveText).length(3),
        })
      )
      .length(3),
    settles: text,
    chains: z.array(responsiveText).length(3),
  }),
  cryptography: z.object({
    ...chapter,
    secret: responsiveText,
    formulas: z.array(value).length(4),
    phases: z.tuple([phase(4), phase(2), phase(2), phase(2)]),
  }),
  comparison: z.object({
    ...chapter,
    labels: z.array(responsiveText).length(4),
    approaches: z
      .array(
        z.object({
          title: responsiveText,
          examples: responsiveText,
          values: z.array(responsiveText).length(4),
        })
      )
      .length(5),
  }),
  prifi: z.object({
    ...chapter,
    stages: z.array(responsiveText).length(7),
    cards: z.array(card).length(3),
    cta: text,
  }),
  build: z.object({
    ...chapter,
    cards: z
      .array(introduction.extend({ labels: z.array(text).min(1) }))
      .length(4),
  }),
  closing: z.object({
    left: responsiveText,
    right: responsiveText,
    body: responsiveText,
    cta: text,
    note: responsiveText,
    next: responsiveText,
    nextProject: text,
  }),
})

export type GatewayCopySection = z.infer<typeof gatewayCopySectionSchema>
export type GatewayText = z.infer<typeof responsiveText>
