import { describe, expect, it } from 'vitest'

import {
  assignSlugs,
  collectUploadPaths,
  strapiToPress,
  type StrapiArchive,
} from '../strapi-to-press'

const image = (url: string, width: number | null = 1200) => ({
  data: {
    attributes: {
      url,
      width,
      height: width && 630,
      caption: null,
      alternativeText: null,
    },
  },
})

const archive: StrapiArchive = {
  posts: [
    {
      id: '7',
      attributes: {
        type: 'Article',
        title: 'April Progress Report',
        subtitle: '',
        summary: '<p>Sum</p>',
        slug: 'April-progress',
        featured: true,
        publish_date: '2024-05-06',
        body: '<p>Hi <img src="https://cms-press.logos.co/uploads/a_1234567890.png"></p><p>Two</p>',
        cover_image: image('/uploads/cover_1234567890.jpg'),
        og_image: image('/uploads/og_1234567890.jpg', null),
        tags: { data: [{ id: '2' }, { id: '1' }] },
        authors: { data: [{ id: '3' }] },
        related_posts: { data: [{ id: '8' }, { id: '9' }] },
      },
    },
    {
      id: '8',
      attributes: {
        type: 'Article',
        title: 'Other',
        slug: 'other',
        publish_date: '2024-05-07',
        html_file: { data: { attributes: { url: '/uploads/doc.html' } } },
        body: '<p>&nbsp;</p>',
      },
    },
    {
      id: '9',
      attributes: {
        type: 'Episode',
        title: 'Ep',
        slug: 'ep',
        publish_date: '2024-05-08',
        episode_number: 3,
        podcast_show: { data: { id: '1' } },
        channel: [{ channel: 'Youtube', link: 'https://youtu.be/x' }],
        credits: '<p>By</p>',
        body: '<p>[00:00] Hi</p>',
      },
    },
  ],
  shows: [
    {
      id: '1',
      attributes: {
        name: 'Logos Podcast',
        slug: 'logos-state',
        description: '<p>Show</p>',
        hosts: { data: [{ id: '3' }] },
      },
    },
  ],
  authors: [{ id: '3', attributes: { name: 'Pavol Lupták' } }],
  tags: [
    { id: '1', attributes: { name: 'Blockchain' } },
    { id: '2', attributes: { name: 'blockchain' } },
  ],
  htmlFiles: new Map([['/uploads/doc.html', '<!doctype html><p>Doc</p>']]),
}

const lookup = (path: string) => ({
  name: path.replace('/uploads/', ''),
  width: 1200,
  height: 630,
})

describe('strapiToPress', () => {
  it('suffixes colliding slugs with the Strapi id, lowest id first', () => {
    expect([...assignSlugs(archive.tags)]).toEqual([
      ['1', 'blockchain'],
      ['2', 'blockchain-2'],
    ])
    expect(assignSlugs(archive.authors).get('3')).toBe('pavol-luptak')
  })

  it('collects every upload except html_file bodies', () => {
    expect(collectUploadPaths(archive)).toEqual([
      '/uploads/a_1234567890.png',
      '/uploads/cover_1234567890.jpg',
      '/uploads/og_1234567890.jpg',
    ])
  })

  it('writes schema-ordered records with byte-identical slugs', () => {
    const { files } = strapiToPress(archive, lookup)
    const index = JSON.parse(
      files.get('content/press/articles/April-progress/index.json')!
    )
    expect(Object.keys(index)).toEqual([
      'schemaVersion',
      'legacyId',
      'slug',
      'title',
      'summary',
      'publishedAt',
      'authors',
      'tags',
      'coverImage',
      'ogImage',
      'featured',
      'relatedPosts',
      'blocks',
      'fromWakuBlog',
    ])
    expect(index).toMatchObject({
      legacyId: 7,
      slug: 'April-progress',
      publishedAt: '2024-05-06T00:00:00.000Z',
      tags: ['blockchain-2', 'blockchain'],
      ogImage: { src: '/cms/uploads/og_1234567890.jpg', width: 1200 },
      relatedPosts: [{ type: 'article', slug: 'other' }],
      fromWakuBlog: true,
    })
    expect(
      JSON.parse(files.get('content/press/articles/other/index.json')!)
    ).not.toHaveProperty('fromWakuBlog')
    expect(files.get('content/press/articles/April-progress/body.html')).toBe(
      '<p>Hi <img src="/cms/uploads/a_1234567890.png"></p>\n<p>Two</p>\n'
    )
  })

  it('turns an html_file into an interactive embed without a body', () => {
    const { files } = strapiToPress(archive, lookup)
    expect(files.has('content/press/articles/other/body.html')).toBe(false)
    expect(
      JSON.parse(files.get('content/press/articles/other/index.json')!).blocks
    ).toEqual([
      {
        type: 'interactive-embed',
        title: 'Other',
        fullHtml: '<!doctype html><p>Doc</p>',
        html: '',
      },
    ])
  })

  it('writes episodes under their show', () => {
    const { files } = strapiToPress(archive, lookup)
    const index = JSON.parse(
      files.get('content/press/podcasts/logos-state/ep/index.json')!
    )
    expect(index).toMatchObject({
      show: 'logos-state',
      episodeNumber: 3,
      channels: [{ name: 'Youtube', url: 'https://youtu.be/x' }],
      credits: '<p>By</p>',
    })
    expect(
      JSON.parse(files.get('content/press/shows/logos-state.json')!).hosts
    ).toEqual(['pavol-luptak'])
  })

  it('drops an image whose upload is gone', () => {
    const { files, skipped } = strapiToPress(archive, (path) =>
      path.includes('og_') ? undefined : lookup(path)
    )
    expect(
      JSON.parse(files.get('content/press/articles/April-progress/index.json')!)
        .ogImage
    ).toBeUndefined()
    expect(skipped).toEqual(['missing upload /uploads/og_1234567890.jpg'])
  })
})
