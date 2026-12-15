import type {
  StrapiArchive,
  StrapiNamed,
  StrapiPost,
  StrapiShow,
} from './strapi-to-press'
import { STRAPI_ORIGIN, strapiUploadPath } from './strapi-to-press'

const PAGE_SIZE = 100
const MAX_HTML_FILE_BYTES = 2 * 1024 * 1024

const IMAGE = `data { attributes { url width height caption alternativeText } }`

const POSTS_QUERY = `
  query ImportPosts($start: Int!, $limit: Int!) {
    posts(
      publicationState: LIVE
      pagination: { start: $start, limit: $limit }
      sort: ["id:asc"]
    ) {
      data {
        id
        attributes {
          type title subtitle summary slug featured episode_number
          discourse_topic_id publish_date publishedAt body credits
          cover_image { ${IMAGE} }
          og_image { ${IMAGE} }
          html_file { data { attributes { url } } }
          tags(pagination: { limit: 100 }) { data { id } }
          authors(pagination: { limit: 100 }) { data { id } }
          podcast_show { data { id } }
          channel { channel link }
          blocks {
            __typename
            ... on ComponentBlocksRichText { body }
            ... on ComponentBlocksCodeBlock { language code }
            ... on ComponentBlocksInteractiveEmbed { title full_html html css js height }
          }
          related_posts(publicationState: LIVE, pagination: { limit: 100 }) { data { id } }
        }
      }
    }
  }
`

const DRAFTS_QUERY = `
  query ImportDrafts($start: Int!, $limit: Int!) {
    posts(
      publicationState: PREVIEW
      filters: { publishedAt: { null: true } }
      pagination: { start: $start, limit: $limit }
      sort: ["id:asc"]
    ) {
      data { id attributes { type slug } }
    }
  }
`

const SHOWS_QUERY = `
  query ImportShows($start: Int!, $limit: Int!) {
    podcastShows(
      publicationState: LIVE
      pagination: { start: $start, limit: $limit }
      sort: ["id:asc"]
    ) {
      data {
        id
        attributes {
          name slug description
          logo { ${IMAGE} }
          hosts(pagination: { limit: 100 }) { data { id } }
        }
      }
    }
  }
`

const AUTHORS_QUERY = `
  query ImportAuthors($start: Int!, $limit: Int!) {
    authors(pagination: { start: $start, limit: $limit }, sort: ["id:asc"]) {
      data { id attributes { name avatar { ${IMAGE} } } }
    }
  }
`

const TAGS_QUERY = `
  query ImportTags($start: Int!, $limit: Int!) {
    tags(pagination: { start: $start, limit: $limit }, sort: ["id:asc"]) {
      data { id attributes { name } }
    }
  }
`

type Page<T> = Record<string, { data: T[] }>

export const createStrapiClient = (apiKey: string) => {
  const graphql = async <T>(
    query: string,
    variables: Record<string, unknown>
  ): Promise<T> => {
    const response = await fetch(`${STRAPI_ORIGIN}/graphql`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    })
    const json = (await response.json()) as {
      data?: T
      errors?: Array<{ message?: string }>
    }
    if (!response.ok || json.errors?.length || !json.data)
      throw new Error(
        `Strapi GraphQL failed (${response.status}): ${json.errors?.map((error) => error.message).join('; ') ?? 'no data'}`
      )
    return json.data
  }

  const all = async <T>(query: string, key: string): Promise<T[]> => {
    const rows: T[] = []
    for (let start = 0; ; start += PAGE_SIZE) {
      const data = await graphql<Page<T>>(query, { start, limit: PAGE_SIZE })
      const page = data[key]?.data ?? []
      rows.push(...page)
      if (page.length < PAGE_SIZE) return rows
    }
  }

  return { all }
}

export const downloadUpload = async (path: string): Promise<Buffer | null> => {
  const url = `${STRAPI_ORIGIN}${strapiUploadPath(path)}`
  const response = await fetch(url, { redirect: 'error' })
  if (response.status === 404) return null
  if (!response.ok)
    throw new Error(`Download failed (${response.status}): ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

export const fetchStrapiArchive = async (
  apiKey: string
): Promise<{ archive: StrapiArchive; drafts: string[] }> => {
  const client = createStrapiClient(apiKey)
  const [posts, shows, authors, tags, drafts] = await Promise.all([
    client.all<StrapiPost>(POSTS_QUERY, 'posts'),
    client.all<StrapiShow>(SHOWS_QUERY, 'podcastShows'),
    client.all<StrapiNamed>(AUTHORS_QUERY, 'authors'),
    client.all<StrapiNamed>(TAGS_QUERY, 'tags'),
    client.all<{ id: string; attributes: { type: string; slug: string } }>(
      DRAFTS_QUERY,
      'posts'
    ),
  ])
  const htmlFiles = new Map<string, string>()
  for (const post of posts) {
    const url = post.attributes.html_file?.data?.attributes.url
    if (!url) continue
    const body = await downloadUpload(url)
    if (!body) throw new Error(`HTML file is missing from Strapi: ${url}`)
    if (body.byteLength > MAX_HTML_FILE_BYTES)
      throw new Error(`HTML file too large: ${url}`)
    htmlFiles.set(url, body.toString('utf8'))
  }
  return {
    archive: { posts, shows, authors, tags, htmlFiles },
    drafts: drafts.map(
      (draft) => `${draft.id} ${draft.attributes.type} ${draft.attributes.slug}`
    ),
  }
}
