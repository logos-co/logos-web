import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { buildMediaImages } from '@/lib/media-image-variants'

const UPLOADS = '/cms/uploads'

const png = (width: number, height: number, background = '#336699') =>
  sharp({
    create: { width, height, channels: 3, background },
  })
    .png()
    .toBuffer()

let root: string
let publicDir: string
let cacheDir: string
let outputDir: string

const upload = async (name: string, bytes: Buffer | string) => {
  await writeFile(join(publicDir, 'cms/uploads', name), bytes)
  return `${UPLOADS}/${name}`
}

const build = (paths: string[]) =>
  buildMediaImages({ paths, publicDir, cacheDir, outputDir })

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'media-images-'))
  publicDir = join(root, 'public')
  cacheDir = join(root, 'cache')
  outputDir = join(publicDir, 'media-images')
  await mkdir(join(publicDir, 'cms/uploads'), { recursive: true })
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('buildMediaImages', () => {
  it('writes a phone and a retina WebP for a wide upload', async () => {
    const path = await upload('wide_photo_ab12.png', await png(2000, 1000))

    const { manifest, failures } = await build([path])

    expect(failures).toEqual([])
    const entry = manifest[path]!
    expect(entry.width).toBe(2000)
    expect(entry.height).toBe(1000)
    expect(entry.variants.map((variant) => variant.width)).toEqual([750, 1400])
    for (const variant of entry.variants) {
      expect(variant.file).toMatch(/^wide_photo_ab12-[0-9a-f]{8}-\d+\.webp$/)
      const meta = await sharp(join(outputDir, variant.file)).metadata()
      expect(meta.format).toBe('webp')
      expect(meta.width).toBe(variant.width)
    }
  })

  it('never upscales a narrow upload', async () => {
    const path = await upload('narrow.png', await png(600, 300))

    const { manifest } = await build([path])

    expect(manifest[path]?.variants.map((variant) => variant.width)).toEqual([
      600,
    ])
  })

  it('reuses cached variants until the file changes', async () => {
    const path = await upload('cached.png', await png(1000, 500))

    const first = await build([path])
    const second = await build([path])
    await upload('cached.png', await png(1000, 500, '#ff0000'))
    const third = await build([path])

    expect(second.manifest).toEqual(first.manifest)
    expect(await readdir(outputDir)).toHaveLength(2)
    expect([first.cacheHits, first.cacheMisses]).toEqual([0, 1])
    expect([second.cacheHits, second.cacheMisses]).toEqual([1, 0])
    expect([third.cacheHits, third.cacheMisses]).toEqual([0, 1])
    expect(third.manifest[path]?.variants[0]?.file).not.toBe(
      first.manifest[path]?.variants[0]?.file
    )
  })

  it('reports missing uploads and skips files it cannot resize', async () => {
    const missing = `${UPLOADS}/missing.png`
    const vector = await upload(
      'diagram.svg',
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'
    )

    const first = await build([missing, vector])
    const second = await build([vector])

    expect(first.manifest).toEqual({})
    expect(first.failures.map((failure) => failure.path)).toEqual([missing])
    expect(first.skipped).toEqual([vector])
    expect(second.skipped).toEqual([vector])
    expect(second.cacheHits).toBe(1)
  })

  it('clears variants left over from an earlier build', async () => {
    await build([])
    const stale = join(outputDir, 'removed-post-750.webp')
    await writeFile(stale, 'stale')

    await build([])

    expect(existsSync(stale)).toBe(false)
    expect(existsSync(outputDir)).toBe(true)
  })
})
