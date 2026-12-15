import type { PressPublishRecord } from './records'

export const DISCORD_USERNAME = 'Logos Press Engine'
export const DISCORD_AVATAR_URL = 'https://logos.co/apple-touch-icon.png'

export type PressNotificationAction = 'published' | 'unpublished'

export const buildPressDiscordMessage = (
  action: PressNotificationAction,
  record: Pick<PressPublishRecord, 'kind' | 'title' | 'liveUrl'>
): string => {
  const heading =
    action === 'published'
      ? `:fire: **${record.kind} published**`
      : `:bangbang: **${record.kind} unpublished**`
  return [
    heading,
    '',
    '**[Info]**',
    `*Title:* ${record.title}`,
    ...(action === 'published'
      ? [
          '',
          `You can visit the ${record.kind.toLowerCase()} here: ${record.liveUrl}`,
        ]
      : []),
  ].join('\n')
}

export type PressNotifier = (
  action: PressNotificationAction,
  record: PressPublishRecord
) => Promise<'sent' | 'disabled'>

export const createDiscordNotifier =
  ({
    webhookUrl,
    fetch: send = fetch,
    timeoutMs = 5_000,
  }: {
    webhookUrl: string | undefined
    fetch?: typeof fetch
    timeoutMs?: number
  }): PressNotifier =>
  async (action, record) => {
    if (!webhookUrl) return 'disabled'
    const response = await send(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: buildPressDiscordMessage(action, record),
        username: DISCORD_USERNAME,
        avatar_url: DISCORD_AVATAR_URL,
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null)
    if (!response) throw new Error('The Discord webhook did not respond.')
    if (!response.ok)
      throw new Error(`Discord refused the notification (${response.status}).`)
    return 'sent'
  }
