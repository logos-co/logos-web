# Press import from Strapi

How the press archive at cms-press.logos.co becomes the files under `content/press/` and `apps/web/public/cms/uploads/`, using [`import-press-from-strapi.ts`](../apps/web/scripts/import-press-from-strapi.ts), [`verify-press-import.ts`](../apps/web/scripts/verify-press-import.ts) and the mapping in [`apps/web/lib/press-import/`](../apps/web/lib/press-import/). logos.co still renders press from Strapi until logos-co/logos-web#373, so writers keep publishing there and the import runs again at cutover.

## Running it

Both scripts read `STRAPI_API_KEY` from `apps/web/.env` and only send read queries.

```bash
pnpm --filter web press:import
pnpm --filter web press:verify
pnpm --filter @repo/content validate
```

`press:import` replaces `content/press/` with what Strapi publishes now: live articles, live episodes, shows, authors and tags. Drafts are listed in its output and never written. A record deleted in Strapi disappears on the next run, and so does any Strapi upload (a file named `<name>_<10 hex>.<ext>`) that nothing under `content/` references any more. Running it twice on unchanged Strapi content leaves `git status` clean. Downloads are cached in `apps/web/node_modules/.cache/press-import/`; delete that folder to fetch everything again.

At cutover, freeze writing in Strapi, run the three commands, commit the result and merge it before #373.

## What it writes

| Strapi                   | Files                                                          |
| ------------------------ | -------------------------------------------------------------- |
| Post of type Article     | `content/press/articles/<slug>/index.json`, `body.html`        |
| Post of type Episode     | `content/press/podcasts/<show>/<slug>/index.json`, `body.html` |
| Podcast show             | `content/press/shows/<slug>.json`                              |
| Authors, tags            | `content/press/authors/en.json`, `content/press/tags/en.json`  |
| Uploads the content uses | `apps/web/public/cms/uploads/<strapi file name>`               |

Slugs are kept byte for byte, including the legacy `April-progress`, and the Strapi id becomes `legacyId`. Authors and tags have no slug in Strapi, so the import derives one from the name; when two names give the same slug (`Blockchain` and `blockchain`), the higher Strapi id gets `-<id>` appended. An episode's Strapi body goes to `body.html`, as the site renders it there today. An article with an `html_file` gets that document inline as an `interactive-embed` block and no `body.html`, which is what the site shows. Related posts keep only those of the same type, as the site does.

`index.json` files go through the press schema, so their key order matches what the CMS writes. `body.html` is the Strapi HTML with a newline between adjacent top-level blocks and a final newline, the layout the CMS saver uses. The import refuses to write a body if splitting it changes anything but whitespace between top-level blocks.

## Uploads

Absolute `https://cms-press.logos.co/uploads/...` URLs in HTML and image fields become `/cms/uploads/...`. Files with the same bytes are written once under the first name in sort order. Image fields missing a width or height in Strapi take them from the file. An image whose upload returns 404, or is not an image at all (most `og_*.jpg` files are saved HTML pages from the retired OG endpoint), is dropped from the record and listed in the output. External image URLs stay as they are.

SVG uploads stay blocked in the CMS: no imported record uses one, and an SVG served from logos.co runs its scripts in the site's origin when opened directly.

## Checking the result

`press:verify [snapshot.json]` renders every imported record through the web's own `normaliseArticleHtml` and `sanitiseMediaArticle`/`sanitiseMediaPodcast` and compares it field by field with a press snapshot, `apps/web/lib/data/press.snapshot.json` by default. Upload URLs are compared by file content, and whitespace between top-level blocks is ignored. It exits non-zero on any difference it cannot explain. For a snapshot of what the site renders right now, run `pnpm exec tsx --env-file=.env scripts/capture-press-snapshot.ts` in `apps/web`, which writes `press-snapshot.json` at the repo root, and pass that file.
