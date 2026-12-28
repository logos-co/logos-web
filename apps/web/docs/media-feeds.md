# Media feeds

The RSS and Atom feeds for Logos Media, built by [`lib/media-feeds.ts`](../lib/media-feeds.ts) and written by [`scripts/generate-media-assets.ts`](../scripts/generate-media-assets.ts) at build time.

## Endpoints

| Path | Format | Contents | Site link |
| --- | --- | --- | --- |
| `/rss.xml` | RSS 2.0 | Articles and podcasts | `/media` |
| `/rss/main.xml` | RSS 2.0 | Articles, newest first | `/media` |
| `/rss/<show-slug>.xml` | RSS 2.0 | Episodes of one podcast show, such as `/rss/logos-state.xml` | `/media/podcasts` |
| `/atom.xml` | Atom | Articles and podcasts | `/media` |

The site link is the channel `<link>` in the RSS feeds and the `rel="alternate"` link in the Atom feed.

The site links, post links and each feed's self link start with `https://logos.co`. Podcast enclosure URLs come from the CMS as they are. On a preview deployment a feed validator warns that the self link does not match the preview URL. That warning is expected.

The feeds carry a summary of each post, not the full article text.

## RSS output

`buildRssDocument` takes a `title`, a `description`, a `feedPath` for the self link, an optional `sitePath` for the channel link (it defaults to the media page) and the posts.

The `<rss>` element declares the `atom` and `dc` (Dublin Core) namespaces. The channel holds:

- `<title>`, `<link>`, `<description>` and `<language>en</language>`
- `<lastBuildDate>`, taken from the most recently changed post. A post's change date is its `modifiedAt` date, or its `publishedAt` date when `modifiedAt` is missing or unreadable. The element is left out when no post has a readable date.
- `<atom:link rel="self">` pointing at `https://logos.co` plus `feedPath`

Each item holds:

- `<title>`, `<link>` and `<description>` (the article summary or the episode description)
- `<guid>`: posts from blog.logos.co keep the CMS post id as a non-permalink guid, so readers that dedupe on the guid do not show old posts as unread again. Other posts use their URL as a permalink guid.
- `<pubDate>` from `publishedAt`
- one `<dc:creator>` per author and one `<category>` per tag
- for podcast episodes, an `<enclosure>` for the audio of the first channel that has an `audioFileUrl`

The enclosure always has `length="0"`. RSS 2.0 requires a byte length, the CMS does not store the file size, and the RSS Best Practices Profile asks for 0 when the size is unknown. The `type` comes from the file extension:

| Extension | Type |
| --- | --- |
| `mp3` | `audio/mpeg` |
| `m4a` | `audio/x-m4a` |
| `ogg` | `audio/ogg` |
| `wav` | `audio/wav` |
| anything else | `audio/mpeg` |

## Atom output

`buildAtomDocument` takes the posts. The feed holds:

- `<id>https://logos.co/media</id>` and `<title>Logos Media</title>`
- a `rel="alternate"` link to `https://logos.co/media` and a `rel="self"` link to `https://logos.co/atom.xml`
- `<updated>`, taken from the most recently changed post wherever it sits in the list, or `1970-01-01T00:00:00.000Z` when no post has a readable date
- a feed `<author>` named after the site (`Logos`). Atom requires an author on every entry, and the feed author covers entries the CMS lists no author for.

Each entry holds:

- `<id>` and `<link>`, both the post URL
- `<title>` and `<summary>`
- `<published>` from `publishedAt`, left out when the date is unreadable
- `<updated>` from the post's change date, or the feed's `<updated>` value when the post has none
- one `<author>` per author and one `<category term>` per tag

Atom needs full RFC 3339 timestamps, and the CMS stores some dates as a bare `YYYY-MM-DD`, so every date is parsed and written with `toISOString()`.

## CMS data the feeds clean up

A date the CMS sends in an unreadable form is left out of the feed. It does not print `Invalid Date` in RSS or stop the Atom build.

Characters outside the XML 1.0 range are removed from every title, summary, author and tag before escaping. That covers control characters other than tab, line feed and carriage return, unpaired surrogates, and U+FFFE and U+FFFF. No escape can represent them, and a single one makes a parser reject the whole feed.

Readers dedupe on the RSS guid and the Atom entry id, so a post whose identifier changes shows up again as unread. Keep both stable when you edit the builders.

## Testing

The builders are covered by [`lib/__tests__/media-feeds.test.ts`](../lib/__tests__/media-feeds.test.ts):

```bash
pnpm --filter web test
```

To check a deployed feed, paste its URL into https://validator.w3.org/feed/.
