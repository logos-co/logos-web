# Logos website

The public site at https://logos.co: Next.js 16 with Tailwind v4 and `next-intl`, built as a static export. Page copy and structured data come from [`content/**`](../../content) at build time.

## Run

```bash
pnpm dev:web     # http://localhost:3000
```

`dev:web` also starts the app's workspace dependencies, including the SvelteKit app on port 3006 that the Next dev server proxies at `/past-present-future`.

Routes live in `app/[locale]/<route>/`; shared UI is in `packages/ui`.

## Build

```bash
pnpm turbo run build --filter=web
pnpm --filter web start      # serves out/ on port 3000 with python3 -m http.server
```

Build through turbo, never `pnpm --filter web build`: `@acid-info/logos-ui` must be compiled first and only turbo's task graph does that. Vercel and Jenkins run the same command.

The build script first runs `build:assets`, which starts `sync:basecamp-release`, `sync:basecamp-platforms`, `sync:active-circles`, `sync:broadcast-events`, `generate:media-assets`, `generate:zines`, `generate:city-chunks` and `generate:press-og-images` in parallel with [`concurrently`](https://github.com/open-cli-tools/concurrently) (each output line is prefixed with the step name; one failure stops the others and fails the build). The eight steps write disjoint files, so keep them that way when you add one. It then runs `next build --webpack`, copies the past-present-future export into `out/` and strips the `/en` prefix. The bundler choice is explained in [docs/fonts.md](docs/fonts.md#google-fonts).

The city pickers in the footer newsletter and Connect forms search a GeoNames snapshot kept in Git at [`lib/data/cities.snapshot.json`](lib/data/cities.snapshot.json), so city search works without admin-acid. [`generate:city-chunks`](scripts/build-city-snapshot.ts) splits the snapshot into search chunks in `lib/data/cities/`, which Git ignores. The `dev`, `test` and `test:watch` scripts run it first, so the chunks exist before the app or the tests import them. If you pass the script a path to a gzipped tab-separated city file, it rewrites the snapshot from that file before writing the chunks.

The [Basecamp release sync](scripts/sync-basecamp-release.ts) reads the latest full GitHub release and accepts assets with the `logos-basecamp-` or `LogosBasecamp-Desktop-` prefix. Linux gets the AppImage for its architecture and Windows x64 gets the setup executable. On Apple silicon, the install link opens the disk image when available. If the release has only an unsigned app archive for Apple silicon, the link opens that release's Download section. A rejected release fails the build.

The [Basecamp platform sync](scripts/sync-basecamp-platforms.ts) reads the latest official catalog index on each build and checks each app and its transitive dependencies. It writes a snapshot used by the app cards; Linux is listed only when both supported architectures have builds. Missing apps, missing platform data or a failed catalog fetch fail the build. The snapshot records catalog declarations, not tested installation or runtime compatibility. Local development uses the committed snapshot.

On phones and tablets, Basecamp app dialogs offer a link to copy and open on a supported desktop. The link retains the selected app in its `app` query parameter.

[Article sharing metadata](app/[locale]/media/article/[slug]/page.tsx) uses the CMS OG image when it has positive width and height, otherwise the article cover. Open Graph, Twitter and Article JSON-LD use the same selection.

Media pages emit JSON-LD built in [`lib/structured-data.ts`](lib/structured-data.ts). Articles carry their tags, reading time and language, and a byline of "Logos" or "Logos Team" is credited to the Logos organisation instead of a person. Podcast episodes name their audio file and duration when the CMS has them, and their series carries the show's RSS feed. `/media/podcasts` describes the show as a PodcastSeries under the same `@id` the episodes point at, and `/media` and `/media/articles` each emit a CollectionPage that names the first 20 posts on the page. When the CMS holds no summary for an article or episode, its JSON-LD has no `description`.

[`generate:press-og-images`](scripts/generate-press-og-images.ts) renders a 1200x630 JPEG OG image for every article and episode under `content/press/` whose `index.json` has no `ogImage`, and does nothing while that folder is absent. It ports the Strapi-era design from the old press frontend (`logos-press-engine` `src/pages/api/og.tsx`) to [satori](https://github.com/vercel/satori) and sharp, with the Lora and Inter files in [`scripts/press-og/fonts/`](scripts/press-og/fonts/), so it needs no network. Articles with a cover get the title, authors and date over the cover; episodes get their cover (or the show logo) on black; records with neither get the text-only layout. Images land in `public/press-og/articles/<slug>-<hash>.jpg` and `public/press-og/podcasts/<show>/<slug>-<hash>.jpg`, which Git ignores, beside `public/press-og/manifest.json`. The hash covers the title, date, author names, page path, cover bytes, fonts and renderer source, so an unchanged record is not rendered again and a changed one gets a new URL. `getPressOgImage` in [`lib/press-og-image.ts`](lib/press-og-image.ts) returns a record's `ogImage` when set, otherwise its generated image from the manifest. Press pages still read Strapi until logos-co/logos-web#373 wires their metadata to it.

The public origin comes from `canonicalUrl` in [site settings](../../content/site/en/settings.json), currently `https://logos.co`. Canonical links, social metadata, structured data, sitemap entries and production robots directives use this origin in every deployment. Deployment hostnames do not override it; staging builds remain closed to crawlers through `NEXT_PUBLIC_API_MODE`.

## Environment

Copy [.env.example](.env.example) to `.env.local` (or `.env`). Add new variables to [`lib/env.ts`](lib/env.ts) instead of reading `process.env` from feature code.

The build needs `STRAPI_API_KEY`; `/media` pages are built from the Strapi blog CMS. `SIMPLECAST_ACCESS_TOKEN` is optional locally but production builds fail without it.

The calendar uses the [reviewed schedule in Git](docs/media-calendar.md#events-data). During a blog CMS or Active Circles outage, `ALLOW_CONTENT_FETCH_FAILURE=1` lets the build use the saved press and circles snapshots. A missing `STRAPI_API_KEY` counts as a failure too. A post the CMS lists but the snapshot lacks is left out of listings, and its page renders the 404 page. `generate:media-assets` rewrites `press.snapshot.json` when all of its media reads came from the live CMS, and leaves it alone when any read used a snapshot. See [docs/deployment.md](../../docs/deployment.md#static-site-appsweb).

## Deploy

Vercel builds previews from [`vercel.json`](vercel.json); Jenkins publishes `develop` to dev.logos.co and `master` to logos.co. [docs/deployment.md](../../docs/deployment.md) has the detail.

## More

- [docs/README.md](docs/README.md): the docs in this app
- [AGENTS.md](AGENTS.md): rules for coding agents
