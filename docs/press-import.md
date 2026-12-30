# Press import from Strapi

How the press archive at cms-press.logos.co becomes the files under `content/press/` and `apps/web/public/cms/uploads/`, using [`import-press-from-strapi.ts`](../apps/web/scripts/import-press-from-strapi.ts), [`verify-press-import.ts`](../apps/web/scripts/verify-press-import.ts) and the mapping in [`apps/web/lib/press-import/`](../apps/web/lib/press-import/). The site builds press from those files only. The import stays until Strapi is retired (logos-co/logos-web#374), for the final run at cutover.

## Running it

`press:import` reads `PRESS_IMPORT_STRAPI_API_KEY` from `apps/web/.env.local` or `.env` and only sends read queries. No build reads that key. `press:verify` reads nothing from Strapi except uploads missing from `public/cms/uploads/`.

```bash
pnpm --filter web press:import
pnpm --filter web press:verify <snapshot.json>
pnpm --filter @repo/content validate
```

`press:import` replaces `content/press/` with what Strapi publishes now: live articles, live episodes, shows, authors and tags. Drafts are listed in its output and never written. A record deleted in Strapi disappears on the next run, and so does any Strapi upload (a file named `<name>_<10 hex>.<ext>`) that nothing under `content/` references any more. Running it twice on unchanged Strapi content leaves `git status` clean. Downloads are cached in `apps/web/node_modules/.cache/press-import/`; delete that folder to fetch everything again.

At cutover, freeze writing in Strapi, run the three commands, commit the result and merge it together with #373. Keep Strapi frozen from that run until the switch is live so no edit is lost.

## What it writes

| Strapi                   | Files                                                          |
| ------------------------ | -------------------------------------------------------------- |
| Post of type Article     | `content/press/articles/<slug>/index.json`, `body.html`        |
| Post of type Episode     | `content/press/podcasts/<show>/<slug>/index.json`, `body.html` |
| Podcast show             | `content/press/shows/<slug>.json`                              |
| Authors, tags            | `content/press/authors/en.json`, `content/press/tags/en.json`  |
| Uploads the content uses | `apps/web/public/cms/uploads/<strapi file name>`               |

Slugs are kept byte for byte, including the legacy `April-progress`, and the Strapi id becomes `legacyId`. Authors and tags have no slug in Strapi, so the import derives one from the name; when two names give the same slug (`Blockchain` and `blockchain`), the higher Strapi id gets `-<id>` appended. An episode's Strapi body goes to `body.html`, as the site renders it there today. Articles migrated from blog.waku.org (the list in [`waku-blog-articles.ts`](../apps/web/lib/press-import/waku-blog-articles.ts)) get `"fromWakuBlog": true`, which hides their duplicate cover and summary and points old blog.waku.org links at them; editors set it with the **Migrated from blog.waku.org** checkbox. An article with an `html_file` gets that document inline as an `interactive-embed` block and no `body.html`, which is what the site shows. Related posts keep only those of the same type, as the site does.

`index.json` files go through the press schema, so their key order matches what the CMS writes. `body.html` is the Strapi HTML with a newline between adjacent top-level blocks and a final newline, the layout the CMS saver uses. The import refuses to write a body if splitting it changes anything but whitespace between top-level blocks.

## Uploads

Absolute `https://cms-press.logos.co/uploads/...` URLs in HTML and image fields become `/cms/uploads/...`. Files with the same bytes are written once under the first name in sort order. Image fields missing a width or height in Strapi take them from the file. An image whose upload returns 404, or is not an image at all (most `og_*.jpg` files are saved HTML pages from the retired OG endpoint), is dropped from the record and listed in the output. External image URLs stay as they are.

SVG uploads stay blocked in the CMS: no imported record uses one, and an SVG served from logos.co runs its scripts in the site's origin when opened directly.

## Checking the result

`press:verify <snapshot.json>` renders every imported record through the same `normaliseMediaArticleHtml` and site sanitiser the web uses and compares it field by field with a press snapshot from before the switch, such as the last committed one: `git show a66ea654a17:apps/web/lib/data/press.snapshot.json > /tmp/press.snapshot.json`. Upload URLs are compared by file content, and whitespace between top-level blocks is ignored. It prints how many differences it explains (an OG upload that is not an image, image dimensions Strapi lacked, a body whose only change is a month name) and exits 0 unless something else differs or a snapshot record is missing from the files.
