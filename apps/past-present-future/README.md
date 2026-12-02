# past-present-future

A SvelteKit app served at `/past-present-future` on the public site, including the TomorrowMart shop in its Future section. Every route is prerendered with `@sveltejs/adapter-static` ([`svelte.config.js`](svelte.config.js)), and the web build copies its output into the Next.js export with [`apps/web/scripts/copy-past-present-future.sh`](../web/scripts/copy-past-present-future.sh).

## Run

```bash
pnpm --filter past-present-future dev   # http://localhost:3006/past-present-future
```

`pnpm dev:web` starts this app too: [`apps/web/next.config.mjs`](../web/next.config.mjs) rewrites `/past-present-future` to the Vite server on port `3006`, set in [`vite.config.js`](vite.config.js). The proxy doesn't carry the HMR websocket, so the browser connects to port `3006` directly.

## Build

```bash
pnpm --filter past-present-future build
```

The build writes static HTML to `build/`. [`svelte.config.js`](svelte.config.js) sets the pages and assets directories explicitly because `adapter-static` otherwise detects Vercel and writes to `.vercel/output/static`. It also names the build after a hash of `src/` rather than SvelteKit's default timestamp, so unchanged sources produce identical output instead of renaming every hashed chunk on each deploy.

In a full web build, Turbo builds this app first because `apps/web` lists it as a workspace dependency, then the copy script drops `build/` into `apps/web/out/past-present-future`.

## TomorrowMart

The Visit TomorrowMart link in the Future section opens [TomorrowMart](src/routes/tomorrowmart/index.html) at `/past-present-future/tomorrowmart`, a standalone shop that prices a grocery basket by country and year. The [route](src/routes/tomorrowmart/+server.js) prerenders the shop as HTML. Its images and country data live in [static/tomorrowmart](static/tomorrowmart/). The menu's Future card and the Future section background play the TomorrowMart clip from [`static/video/`](static/video/).

The shop uses [its own artwork](static/tomorrowmart/og.png) for its Open Graph and X image. The route writes absolute share URLs at build time, using the Vercel branch or deployment URL for preview builds and `https://logos.co` for production.

In [rates.json](static/tomorrowmart/rates.json), a country's optional `shelfPrices2026` maps product names to 2026 shelf prices in that country's currency. Products without a local price use the default US price converted at the country's exchange rate.

The year slider reprices the current basket. Checkout, print and image receipts use the selected year and the same product quantities.

## Nedu

The Nedu card on [`/choices`](src/routes/choices/+page.svelte) opens [`/choices/nedu`](src/routes/choices/nedu/+page.svelte), an interactive film with five decisions. Its components and story data live in [`src/lib/choices/nedu/`](src/lib/choices/nedu/), with MP4 and WebM clips in [`static/choices/nedu/videos/`](static/choices/nedu/videos/). The card portrait is [`static/choices/faces/nedu.webp`](static/choices/faces/nedu.webp).

At mobile widths, the Nedu card opens directly with Enter; touch users tap the card, then its action. Nedu's mute control covers both film audio and sound effects. During playback, the hidden desktop navigation is excluded from keyboard focus and restored when leaving Nedu.

## Museum exhibits

The museum keeps its original 27 timeline exhibits in [`museum-of-civil-liberties/+page.svelte`](src/routes/museum-of-civil-liberties/+page.svelte). [`museum-community-exhibits.js`](src/lib/museum-community-exhibits.js) adds 10 community exhibits from the [December update spreadsheet](https://docs.google.com/spreadsheets/d/19-0KluR7WC3TqHHMVgAWcMy8fihzfHIqFweA4MEXhaA/edit). Each uses the reviewed description and contributor credit, retains the supplied source and year, and stores its supplied image in [`static/museum/`](static/museum/). Entries appear newest first within their existing exhibition. The community entries carry their own image paths so adding them does not shift the original image mapping.

## Museum exhibit submissions

The museum's hero and footer buttons open [`ExhibitSubmissionModal.svelte`](src/lib/components/ExhibitSubmissionModal.svelte). The form collects an optional name (50 characters) and X handle (15), an exhibition, a historic event (300) and a primary source HTTP/HTTPS URL (100). Escape, the close button and the backdrop close the modal; unsent answers are retained while the page stays open.

[`museum-submission.js`](src/lib/museum-submission.js) posts JSON to the admin-acid `/api/forms/museum` endpoint. [`vite.config.js`](vite.config.js) resolves `NEXT_PUBLIC_API_MODE` at build time: `development` uses `http://localhost:3003`, `staging` uses `https://dev-admin-acid.logos.co`, and `production` uses `https://admin-acid.logos.co`. Vite dev defaults to development; builds default to production. Turbo includes the mode in this app's build inputs. Set it explicitly for staging builds.

The matching admin-acid endpoint must be deployed before enabling this flow publicly. The modal shows completion only after the API confirms success, preserves answers on failure and never automatically retries. To test locally, run that backend on port 3003 with `IS_DEV_ENV=true` and a local SMTP sink.

For how to configure the submission endpoint and deploy the backend before you enable email delivery, see [Museum exhibit submissions](docs/museum-submissions.md).
