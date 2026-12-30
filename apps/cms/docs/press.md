# Press articles and episodes

How editors write press articles, podcast episodes, shows, authors and tags in the admin, and how the [press collections](../src/collections/PressPosts.ts) turn them into files under `content/press/`. The site builds /media from those files, so this is where press is written.

## Writing

Open **Press** in the admin sidebar. Articles, Episodes and Podcast shows keep drafts: **Save Draft** (or Cmd/Ctrl+S) stores your work in the CMS only and opens no pull request. They have no header publish button; the **Site** panel in the sidebar publishes them, see [Publishing from the record](#publishing-from-the-record). Authors and Tags have no drafts: **Save** records the change for review, and the page shows **Unpublished changes** until it reaches staging. Those changes go out with the next article, episode or show that uses them, or when an admin adds them to staging from the Authors or Tags list or the Content Change Requests dashboard. Author and tag pages have no publish buttons.

The Authors and Hosts fields, and an episode's Podcast show, open the author or show list in a drawer: search there and click a name to add it, or use **+** to create a new one. The Authors and Podcast shows lists show each avatar or logo beside the name. On author and tag records the slug sits in the sidebar, since articles and episodes refer to it and it rarely needs changing. The imported Strapi ID is kept on every record but not shown. Most author, tag and show fields have a short description under them, and a show's Episodes table lists each episode's title, episode number, publish date and status.

Articles imported from blog.waku.org have **Migrated from blog.waku.org** ticked. Their body already starts with the cover and summary, so the page does not repeat them, and old blog.waku.org links to them point at logos.co. Leave it off for new articles.

The Summary, Body, Credits, Transcript and show Description fields share one editor. Its toolbar covers headings, bold, italic, underline, strikethrough, inline code, sub and superscript, links, lists, quotes, horizontal rules, tables, code blocks, YouTube videos, footnotes and images from the media library. Images must be raster files uploaded to **Media**; the alt text comes from the media item unless you set one on the image itself.

## Preview

Articles and episodes have a **Live Preview** button in the record header. It opens the record as logos.co will show it, beside the form, and updates as you type, before you save. **Preview** opens the same page in a new tab; that page shows the last saved draft and needs a reload to pick up later saves.

The preview pages are `/preview/article/<id>` and `/preview/episode/<id>` on the CMS origin. They need the same sign-in as the admin, send signed-out visitors to the login page and ask search engines not to index them. They render the [`@repo/media`](../../../packages/media/README.md) components with the site's fonts, Tailwind setup and copy from `apps/web`, so a change to the article page shows in both places. Images load from the CMS upload, since a draft has no resized copy yet. Links to other site pages go to `NEXT_PUBLIC_WEB_URL`. Forum replies and podcast audio fetched at site build time (Simplecast, Apple Podcasts) do not show in the preview.

The code is in [`src/app/(frontend)/preview/`](<../src/app/(frontend)/preview/>) and [`src/services/press/preview.ts`](../src/services/press/preview.ts). The preview has its own `layout.tsx` in that folder, which loads the fonts and Tailwind styles. The CMS home page, its layout and its `globals.css` sit in a separate `(home)` route group under `src/app/(frontend)/`, so neither set of styles reaches the other or the admin.

## Publishing from the record

Once an article, episode or show is saved, its sidebar has a **Site** panel. The top line shows where the record is: **Draft** (not on the site), **On staging** (on staging, not live yet) or **Live**, plus **Unpublished changes** when the CMS holds edits that are not on staging yet. The state compares the record's `index.json` on the staging and production branches, so an edited live article shows **On staging** once the edit is on staging. Below are the buttons. Editors get **Publish to production**, which puts the record on logos.co, and **Retract from production**, which removes it from logos.co and staging; they never have to think about staging. Admins get the four buttons in the table. Each button asks you to confirm, then lists every step in plain words with a tick, a dash for a step that was not needed, or a cross. For an admin, the list then moves under the collapsed **Details** toggle with the reasons, PR links and branch names, and it clears when you edit the record.

| Admin button | What it does |
| --- | --- |
| **Publish to staging** | Publishes your changes (opening or updating the PR), merges the PR into `develop` and starts a staging build. |
| **Publish to live** | Does the same merge, then moves `master` up to `develop`, starts a logos.co build and posts to Discord. |
| **Retract from staging** | Moves the record back to draft, which opens a PR that deletes its files, merges it and starts a staging build. |
| **Retract from live** | Does the same, then releases it to logos.co and posts to Discord. The record stays in the CMS as a draft. |

An editor's **Publish to production** is **Publish to live** and **Retract from production** is **Retract from live**. On a CMS where live publishing is off the editor gets **Publish to staging** and **Retract from staging** instead, and the panel says so.

You do not need a second editor: any signed-in editor can publish and retract, and the CMS merges its own PR. The admin live buttons are disabled on CMS instances where live publishing is off (staging and Vercel CMS hosts unless `CMS_ALLOW_PRODUCTION=true`). If `master` is also missing changes from other records, an editor's live action stops and asks an admin to finish it; an admin's releases everything merged into `develop`. When an action fails, editors see one sentence and a **Copy error** button that copies the record, the action and every step for the web team. Admins also get the step list under **Details**. If a step fails, for example because another build is still running, fix the cause or wait and click the same button again; finished steps are skipped. Publishing an article, episode or show also publishes any saved change to the authors or tags list when the record uses that list, so a new author or tag reaches the site with the first record that uses it. If that change cannot be published, nothing is published and the panel says why. The mechanics, the audit fields and the failure cases are in [publishing.md](publishing.md#publishing-a-press-record).

When the record is on logos.co, the three dots menu in the document header has **View in production**, which opens its page on logos.co in a new tab.

**Unpublish** in the document header also opens the PR that deletes the record's files, but it stops there: use a Retract button to finish the job. **Save Draft** on a published record never touches the site.

The Discord message keeps the wording of the notification editors had before the CMS ("Post published" with the logos.co link, or "Post unpublished") and needs `PRESS_DISCORD_WEBHOOK_URL`, see [environment.md](environment.md#press-publishing).

## Files

| Record        | Files                                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| Article       | `content/press/articles/<slug>/index.json`, `body.html`                           |
| Episode       | `content/press/podcasts/<show>/<slug>/index.json`, `body.html`, `transcript.html` |
| Show          | `content/press/shows/<slug>.json`                                                 |
| Authors, tags | `content/press/authors/en.json`, `content/press/tags/en.json`                     |

Bodies and transcripts are HTML files with one block per line, so a PR diff shows what changed. An empty body or transcript deletes its file. Changing an article slug, or an episode's slug or show, moves its files in the same PR. Renaming a show moves all its episodes. New slugs are lowercase; an imported record keeps a legacy mixed-case slug (`April-progress`) as long as it is not changed, and the loader rejects two post slugs that differ only by case. The CMS refuses to rename or delete an author, tag, article or episode that a published record still references; remove the reference and publish that record first.

The schema and loader live in [`packages/content/src/schemas/press.ts`](../../../packages/content/src/schemas/press.ts) and [`packages/content/src/loaders/press.ts`](../../../packages/content/src/loaders/press.ts).

## OG images

The share image of an article or episode is its **Social image** when set. Leave it empty and the site build generates one from the title, authors, publish date and cover (for episodes, the cover or the show logo), in the same design as the earlier press share images; see [`generate:press-og-images`](../../web/README.md). Changing any of those regenerates it on the next build. Nothing is written back to the CMS or the record's files.

## Imported HTML

The archive was imported once from the previous press CMS; each record's `legacyId` is its old post id, which the feeds use as the guid so subscribers see no repeats. `pnpm sync-from-content` seeds the press collections from `content/press/` and converts each HTML field into the editor format ([`html-to-lexical.ts`](../src/services/press/html-to-lexical.ts)). The original HTML is kept beside the record. Until you edit a field, publishing writes that original HTML back byte for byte. Some imported markup has no editor equivalent (image captions, column widths, iframes, `<details>`, custom heading ids, Ghost cards). Such fields show a warning naming the markup; editing the field rewrites it from the editor ([`lexical-to-html.ts`](../src/services/press/lexical-to-html.ts)) and drops that markup. The sync leaves alone any record that has an unpublished draft.
