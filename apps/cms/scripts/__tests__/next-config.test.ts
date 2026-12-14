import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import nextConfig from '../../next.config.mjs'

describe('next config', () => {
  it('serves press preview images as uploaded without opening remote hosts', () => {
    assert.equal(nextConfig.images?.unoptimized, true)
    assert.equal(nextConfig.images?.remotePatterns, undefined)
  })
})
