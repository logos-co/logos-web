export type SitePublishEnvironment = 'dev' | 'production'

export interface PublicationInput {
  environment: SitePublishEnvironment
}

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid site publishing request')
  return value as Record<string, unknown>
}

export const publicationInput = (event: unknown): PublicationInput => {
  const data = record(event)
  if (data.action === 'calendar-updated') return { environment: 'dev' }
  const input = record(data.client_payload ?? data.inputs)
  if (input.environment !== 'dev' && input.environment !== 'production')
    throw new Error('environment must be dev or production')
  return { environment: input.environment }
}
