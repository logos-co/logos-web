import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { isAdminUser, isProductionActionsAllowed } from '../production-access'

describe('isProductionActionsAllowed', () => {
  it('blocks Vercel deployments by default', () => {
    assert.equal(isProductionActionsAllowed({ VERCEL: '1' }), false)
  })

  it('blocks staging and dev CMS hosts by default', () => {
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'https://dev-cms.logos.co',
      }),
      false
    )
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'https://staging-cms.logos.co',
      }),
      false
    )
  })

  it('allows self-hosted production and local dev when not explicitly disabled', () => {
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'https://cms.logos.co',
      }),
      true
    )
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'http://localhost:3001',
      }),
      true
    )
  })

  it('honours explicit CMS_ALLOW_PRODUCTION overrides', () => {
    assert.equal(
      isProductionActionsAllowed({
        VERCEL: '1',
        CMS_ALLOW_PRODUCTION: 'true',
      }),
      true
    )
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'https://cms.logos.co',
        CMS_ALLOW_PRODUCTION: 'false',
      }),
      false
    )
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'https://cms.logos.co',
        CMS_ALLOW_PRODUCTION: '0',
      }),
      false
    )
    assert.equal(
      isProductionActionsAllowed({
        NEXT_PUBLIC_SERVER_URL: 'https://cms.logos.co',
        CMS_ALLOW_PRODUCTION: 'no',
      }),
      false
    )
  })
})

describe('isAdminUser', () => {
  it('accepts only the admin role', () => {
    assert.equal(isAdminUser({ role: 'admin' }), true)
    assert.equal(isAdminUser({ role: 'editor' }), false)
    assert.equal(isAdminUser({ role: undefined }), false)
    assert.equal(isAdminUser(null), false)
  })
})
