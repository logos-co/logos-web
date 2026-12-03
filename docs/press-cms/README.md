# Move press publishing to cms.logos.co

This plan moves the press desk into the [Payload CMS](../../apps/cms/src/collections) and gives the [media pages](../../apps/web/lib/blog-content.ts) a source this repo owns.

## Editing in Payload

These screenshots show local drafts in the [Press editor](../../apps/cms/docs/press-drafts.md).

### Article

![November article with its featured flag, publish date and cover](screenshots/payload-article.jpg)

Summary, Body and Credits each have their own toolbar on the same page.

![Article body with the rich-text toolbar and word count](screenshots/payload-writing.jpg)

### Podcast episode

![Ben Wizner episode with its episode number, podcast show and cover](screenshots/payload-episode.jpg)

[Credits field](screenshots/payload-credits.jpg) and [authors, tags and related posts](screenshots/payload-relations.jpg).

## From draft to live

An editor opens **Press** in cms.logos.co to write a story or edit an existing one. **Preview** opens the saved draft with the site's article layout and shows the card readers will see on `/media`. If the cover is missing, the preview explains that the story will appear in the full article list but its card will be missing from the media landing page. A social sharing image is a separate field.

```text
Save draft in Payload ──► Preview as a signed-in editor
          │
          ▼
Send for review ──► Merge content PR into develop
                              │
                              ▼
                       Build staging ──► Check dev.logos.co
                                               │
                                               ▼
                                         Publish live ──► logos.co
```

Keep private drafts in Postgres. When a story is ready for review, write it to `content/press/` through the [CMS content PR workflow](../../apps/cms/src/services/content-workflow). Further edits update the same open PR. The Vercel develop preview picks up merged stories on its next build. For release, use the [existing dashboard buttons](../../apps/cms/docs/publishing.md) to publish the press content and assets reviewed on staging. Corrections and withdrawals follow the same review path.

## What moves

See [Press records and rich-text editing](editor-compatibility.md) for the field map, editor controls and checks the press team will run before switching.

| Area | What editors and readers keep |
| --- | --- |
| Stories and pages | Articles, standalone press pages, bylines, tags, slugs, dates, featured status, related stories and forum discussions. Keep rich text, Markdown, footnotes, code blocks and sandboxed interactive embeds editable. |
| Podcasts | Shows, hosts, artwork, episodes, credits and listening links. Keep Simplecast for audio and preserve existing episode URLs. |
| Media library | Upload and reuse covers, author photos and inline images. Preserve sharing images and regenerate them when story details change. Payload accepts raster uploads today. Add a reviewed path for PDFs and existing vector assets, and render imported HTML documents in the existing sandbox. |
| Search and integrations | Build search, feeds, cards and sitemaps from the same press files. Preserve feed IDs and Discord notices for posts, shows and pages. Identify callers of the old REST and GraphQL APIs, including search and `/tags/getAll`, and move them before shutdown. |

## How we switch

1. **Prove the editor flow with one story.** Use the November 2026 network update to check the missing-cover message. Add a cover to a draft, preview the card and article, then verify both on staging. Check that the edit reaches production only after **Publish live**.
2. **Bring the archive across.** Export published records, drafts and uploads. Keep a map from each old ID and asset URL to its new home so imports can run again. Rebuild relationships, rewrite links inside article bodies and copy files behind stable URLs. Map staff to Payload roles and keep private author details out of public content files.
3. **Rehearse the switch.** Build staging with the old host blocked and its API key unset. Compare record counts by type and draft status, public URLs, feed IDs and asset links. Open an article with footnotes, an HTML embed, a PDF and a playable episode. Check draft preview links, search and Discord with the press team.
4. **Move the desk.** Back up Strapi, briefly pause edits there and import the final changes. Run the same checks, publish the reviewed build and open Payload for press edits. If a check fails, keep the previous site live. Retire Strapi and its build secrets once the team has completed a publish and a correction in Payload and verified that old upload links still resolve.
