import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { getAllBlogArticles, getAllBlogPodcasts } from '../lib/blog-content'
import { env } from '../lib/env'
import { toPressSnapshot } from '../lib/press-snapshot'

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
await writeFile(
  resolve('../../press-snapshot.json'),
  JSON.stringify(toPressSnapshot(articles, podcasts))
)
