import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { getAllBlogArticles, getAllBlogPodcasts } from '../lib/blog-content'
import { env } from '../lib/env'
import type { PressSnapshot } from '../lib/press-snapshot'

if (env.PRESS_CONTENT_SNAPSHOT) {
  throw new Error(
    'Capture must read current Strapi content, not an existing snapshot'
  )
}
if (env.ALLOW_CONTENT_FETCH_FAILURE) {
  throw new Error(
    'Capture must read current Strapi content; unset ALLOW_CONTENT_FETCH_FAILURE'
  )
}
const [articles, podcasts] = await Promise.all([
  getAllBlogArticles(),
  getAllBlogPodcasts(),
])
// Version 2 also prevents older production code from promoting draft previews.
const snapshot: PressSnapshot = {
  generatedAt: new Date().toISOString(),
  version: [...articles, ...podcasts].some((post) => post.isDraft) ? 2 : 1,
  articles,
  podcasts,
}
await writeFile(resolve('../../press-snapshot.json'), JSON.stringify(snapshot))
