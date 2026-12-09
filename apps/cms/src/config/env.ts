const optional = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

export interface CmsRuntimeEnv {
  pressDiscordWebhookUrl?: string
  siteBuildDispatchStubbed: boolean
}

export const readCmsRuntimeEnv = (
  env: Readonly<Record<string, string | undefined>> = process.env
): CmsRuntimeEnv => {
  const pressDiscordWebhookUrl = optional(env.PRESS_DISCORD_WEBHOOK_URL)
  return {
    ...(pressDiscordWebhookUrl && { pressDiscordWebhookUrl }),
    siteBuildDispatchStubbed:
      env.SITE_PUBLISH_DISPATCH_STUB === 'true' &&
      env.NODE_ENV !== 'production' &&
      !env.VERCEL,
  }
}
