import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { createAppAuth } from '@octokit/auth-app'
import { Octokit } from '@octokit/rest'

import { CMS_INSTALLATION_PERMISSIONS, createScopedAppAuth } from '../client'

type AppAuthInterface = ReturnType<typeof createAppAuth>

const createStubAuth = (createdAt = new Date().toISOString()) => {
  const authCalls: unknown[] = []
  const hookCalls: unknown[] = []

  const stub = (async (options: unknown) => {
    authCalls.push(options)
    return {
      type: 'token',
      tokenType: 'installation',
      token: 'ghs_scoped_token',
      createdAt,
      installationId: 67890,
      permissions: CMS_INSTALLATION_PERMISSIONS,
      repositorySelection: 'selected',
    }
  }) as unknown as AppAuthInterface

  stub.hook = async (_request, route, parameters) => {
    hookCalls.push({ route, parameters })
    return {
      status: 200,
      url: 'https://api.github.com/app',
      headers: {},
      data: { slug: 'logos-cms' },
    }
  }

  return { authCalls, hookCalls, stub }
}

describe('createScopedAppAuth', () => {
  it('mints installation tokens scoped to the configured repo and permissions', async () => {
    const { authCalls, hookCalls, stub } = createStubAuth()
    const seenHeaders: Array<string | undefined> = []

    const octokit = new Octokit({
      authStrategy: createScopedAppAuth,
      auth: {
        appId: '12345',
        privateKey:
          '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: { ...CMS_INSTALLATION_PERMISSIONS },
        createAuth: () => stub,
      },
      request: {
        fetch: async (_url: string, init?: RequestInit) => {
          const headers = new Headers(init?.headers)
          seenHeaders.push(headers.get('authorization') ?? undefined)
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        },
      },
    })

    await octokit.pulls.list({ owner: 'logos-co', repo: 'logos-web' })

    assert.equal(hookCalls.length, 0)
    assert.deepEqual(authCalls, [
      {
        type: 'installation',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: CMS_INSTALLATION_PERMISSIONS,
      },
    ])
    assert.deepEqual(seenHeaders, ['token ghs_scoped_token'])
  })

  it('delegates app-authenticated endpoints such as GET /app to base app auth', async () => {
    const { authCalls, hookCalls, stub } = createStubAuth()

    const octokit = new Octokit({
      authStrategy: createScopedAppAuth,
      auth: {
        appId: '12345',
        privateKey:
          '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: { ...CMS_INSTALLATION_PERMISSIONS },
        createAuth: () => stub,
      },
    })

    const { data } = await octokit.apps.getAuthenticated()

    assert.equal(authCalls.length, 0)
    assert.equal(hookCalls.length, 1)
    assert.equal(data?.slug, 'logos-cms')
  })

  it('retries a 401 once during the fresh installation token replication window', async () => {
    const { stub } = createStubAuth()
    let attempts = 0

    const octokit = new Octokit({
      authStrategy: createScopedAppAuth,
      auth: {
        appId: '12345',
        privateKey:
          '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: { ...CMS_INSTALLATION_PERMISSIONS },
        createAuth: () => stub,
        retryDelayMs: () => 0,
      },
      request: {
        fetch: async () => {
          attempts += 1
          if (attempts === 1) {
            return new Response(
              JSON.stringify({ message: 'Bad credentials' }),
              {
                status: 401,
                headers: { 'content-type': 'application/json' },
              }
            )
          }
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        },
      },
    })

    await octokit.pulls.list({ owner: 'logos-co', repo: 'logos-web' })
    assert.equal(attempts, 2)
  })
})
