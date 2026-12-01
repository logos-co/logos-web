import { calendarResponseSchema } from '@repo/content/calendar'
import { z } from 'zod'

const id = z.number().int().positive()
const eventSchema = calendarResponseSchema.shape.data.element
const adminEvents = calendarResponseSchema.extend({
  data: z.array(
    eventSchema.omit({ type: true }).extend({
      typeId: id,
      time: z.string().nullable(),
      links: z.array(z.string()),
    })
  ),
})
const adminConfig = z.object({
  success: z.literal(true),
  data: z.object({
    types: z.array(
      z.object({
        id,
        label: z.string().min(1),
        value: z.string().min(1),
      })
    ),
  }),
})

// These retired admin-acid type IDs still appear on historical events.
const retiredTypes = [
  { id: 1, label: 'Thursday Spaces', value: 'thursday-spaces' },
  { id: 2, label: 'Tuesday Circle', value: 'tuesday-circle' },
]

export function parseAdminCalendar(events: unknown, config: unknown) {
  const currentTypes = adminConfig.parse(config).data.types
  const types = new Map(
    [...retiredTypes, ...currentTypes].map((type) => [type.id, type])
  )
  const rows = adminEvents.parse(events).data
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new Error('Duplicate calendar event IDs in admin export')

  return {
    success: true,
    data: rows.map(({ typeId, ...row }) => {
      const type = types.get(typeId)
      if (!type)
        throw new Error(
          `Unknown calendar type ${typeId} on event ${row.id}. Check the admin calendar config.`
        )
      return { ...row, type: { label: type.label, value: type.value } }
    }),
  }
}
