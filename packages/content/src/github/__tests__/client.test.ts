import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { createAppAuth } from '@octokit/auth-app'
import { Octokit } from '@octokit/rest'

import {
  CMS_ACTIONS_PERMISSIONS,
  CMS_INSTALLATION_PERMISSIONS,
  createScopedAppAuth,
  GithubAppPermissionError,
} from '../client'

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

  it('keeps content tokens free of Actions and Actions tokens free of content', () => {
    assert.deepEqual(CMS_INSTALLATION_PERMISSIONS, {
      contents: 'write',
      metadata: 'read',
      pull_requests: 'write',
    })
    assert.deepEqual(CMS_ACTIONS_PERMISSIONS, {
      actions: 'read',
      metadata: 'read',
    })
  })

  it('mints an Actions token with only the Actions permission', async () => {
    const { authCalls, stub } = createStubAuth()
    const octokit = new Octokit({
      authStrategy: createScopedAppAuth,
      auth: {
        appId: '12345',
        privateKey:
          '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: { ...CMS_ACTIONS_PERMISSIONS },
        createAuth: () => stub,
      },
      request: {
        fetch: async () =>
          new Response(JSON.stringify({ workflow_runs: [] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      },
    })
    await octokit.actions.listWorkflowRuns({
      owner: 'logos-co',
      repo: 'logos-web',
      workflow_id: 'site-publish.yml',
    })
    assert.deepEqual(authCalls, [
      {
        type: 'installation',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: CMS_ACTIONS_PERMISSIONS,
      },
    ])
  })

  it('names the missing App permission when GitHub refuses to mint the token', async () => {
    const refusing = (async () => {
      throw Object.assign(
        new Error(
          'The permissions requested are not granted to this installation.'
        ),
        { status: 422 }
      )
    }) as unknown as AppAuthInterface
    let requests = 0
    const octokit = new Octokit({
      authStrategy: createScopedAppAuth,
      auth: {
        appId: '12345',
        privateKey:
          '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: { ...CMS_ACTIONS_PERMISSIONS },
        createAuth: () => refusing,
      },
      request: {
        fetch: async () => {
          requests += 1
          return new Response('{}', { status: 200 })
        },
      },
    })
    const logged: unknown[] = []
    const original = console.error
    console.error = (...args: unknown[]) => logged.push(args)
    try {
      await assert.rejects(
        () =>
          octokit.actions.listWorkflowRuns({
            owner: 'logos-co',
            repo: 'logos-web',
            workflow_id: 'site-publish.yml',
          }),
        (error: Error) =>
          error instanceof GithubAppPermissionError &&
          error.message.startsWith(
            'The CMS GitHub App installation does not grant "Actions: read".'
          ) &&
          !('status' in error)
      )
    } finally {
      console.error = original
    }
    assert.equal(requests, 0)
    assert.equal(logged.length, 1)
  })

  it('rethrows a 422 that is not about permissions unchanged', async () => {
    const missing = Object.assign(
      new Error('There is at least one repository that does not exist.'),
      { status: 422 }
    )
    const refusing = (async () => {
      throw missing
    }) as unknown as AppAuthInterface
    const octokit = new Octokit({
      authStrategy: createScopedAppAuth,
      auth: {
        appId: '12345',
        privateKey:
          '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----',
        installationId: 67890,
        repositoryNames: ['logos-web'],
        permissions: { ...CMS_ACTIONS_PERMISSIONS },
        createAuth: () => refusing,
      },
      request: {
        fetch: async () => new Response('{}', { status: 200 }),
      },
    })
    await assert.rejects(
      () =>
        octokit.actions.listWorkflowRuns({
          owner: 'logos-co',
          repo: 'logos-web',
          workflow_id: 'site-publish.yml',
        }),
      (error: unknown) => error === missing
    )
  })
})
