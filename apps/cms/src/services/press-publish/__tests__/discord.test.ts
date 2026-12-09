import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { describe, it } from 'node:test'

import { readCmsRuntimeEnv } from '@/config/env'

import {
  buildPressDiscordMessage,
  createDiscordNotifier,
  DISCORD_AVATAR_URL,
  DISCORD_USERNAME,
} from '../discord'
import { describePressRecord } from '../records'

const episode = describePressRecord(
  'press-episodes',
  {
    id: 1,
    _status: 'published',
    slug: 'sovereign-cities',
    title: 'Sovereign cities',
  },
  'logos-state'
)

const listen = async (status: number) => {
  const received: unknown[] = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (chunk: Buffer) => (body += chunk.toString()))
    req.on('end', () => {
      received.push({ path: req.url, body: JSON.parse(body) as unknown })
      res.statusCode = status
      res.end()
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/api/webhooks/1/secret`,
    received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

describe('press Discord notifications', () => {
  it('keeps the old notification wording with logos.co links', () => {
    assert.equal(
      buildPressDiscordMessage('published', episode),
      [
        ':fire: **Post published**',
        '',
        '**[Info]**',
        '*Title:* Sovereign cities',
        '',
        'You can visit the post here: https://logos.co/media/podcasts/logos-state/sovereign-cities',
      ].join('\n')
    )
    assert.equal(
      buildPressDiscordMessage('unpublished', episode),
      ':bangbang: **Post unpublished**\n\n**[Info]**\n*Title:* Sovereign cities'
    )
  })

  it('posts to the webhook', async () => {
    const listener = await listen(204)
    try {
      const notify = createDiscordNotifier({ webhookUrl: listener.url })
      assert.equal(await notify('published', episode), 'sent')
      assert.deepEqual(listener.received, [
        {
          path: '/api/webhooks/1/secret',
          body: {
            content: buildPressDiscordMessage('published', episode),
            username: DISCORD_USERNAME,
            avatar_url: DISCORD_AVATAR_URL,
            allowed_mentions: { parse: [] },
          },
        },
      ])
    } finally {
      await listener.close()
    }
  })

  it('never puts the webhook URL in its errors', async () => {
    const listener = await listen(500)
    try {
      const notify = createDiscordNotifier({ webhookUrl: listener.url })
      await assert.rejects(
        () => notify('unpublished', episode),
        (error: Error) =>
          error.message === 'Discord refused the notification (500).'
      )
    } finally {
      await listener.close()
    }
    const unreachable = createDiscordNotifier({
      webhookUrl: 'http://127.0.0.1:1/api/webhooks/1/secret',
    })
    await assert.rejects(
      () => unreachable('published', episode),
      (error: Error) => !error.message.includes('secret')
    )
  })

  it('does nothing without a webhook URL', async () => {
    const notify = createDiscordNotifier({
      webhookUrl: undefined,
      fetch: async () => assert.fail('must not post'),
    })
    assert.equal(await notify('published', episode), 'disabled')
  })

  it('reads the webhook URL and the dispatch stub from the environment', () => {
    assert.deepEqual(readCmsRuntimeEnv({}), { siteBuildDispatchStubbed: false })
    assert.deepEqual(
      readCmsRuntimeEnv({
        PRESS_DISCORD_WEBHOOK_URL: ' https://discord.com/api/webhooks/1/x ',
        SITE_PUBLISH_DISPATCH_STUB: 'true',
        NODE_ENV: 'development',
      }),
      {
        pressDiscordWebhookUrl: 'https://discord.com/api/webhooks/1/x',
        siteBuildDispatchStubbed: true,
      }
    )
    for (const env of [
      { SITE_PUBLISH_DISPATCH_STUB: 'true', NODE_ENV: 'production' },
      { SITE_PUBLISH_DISPATCH_STUB: 'true', VERCEL: '1' },
    ])
      assert.equal(readCmsRuntimeEnv(env).siteBuildDispatchStubbed, false)
  })
})
