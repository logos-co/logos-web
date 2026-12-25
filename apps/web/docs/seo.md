# Crawlers and indexing

How the site presents itself to search engines and AI assistants: [`/llms.txt`](../app/llms.txt/route.ts) and its builder in [`lib/llms-txt.ts`](../lib/llms-txt.ts), the legacy redirects in [`vercel.json`](../vercel.json), canonical URLs, and the sitemap in [`app/sitemap.ts`](../app/sitemap.ts).

## /llms.txt

`/llms.txt` is a short plain text index of the main pages and feeds, in the llmstxt.org layout: a title, a one-line summary, then sections of links. [`app/llms.txt/route.ts`](../app/llms.txt/route.ts) is a `force-static` route, so the build writes it into the export as a file.

The title and summary come from `siteConfig.name` and `siteConfig.description`. The page sections come from `LLMS_TXT_SECTIONS` in [`lib/llms-txt.ts`](../lib/llms-txt.ts), grouped the way the site navigation groups them: Start here, Technology, Build, Movement and Media. For each route, the builder takes the title and description from that page's own English copy (`getPageCopy(path, 'en')`), drops a trailing ` | <site name>` from the title, collapses whitespace so each entry stays on one line, and links the full URL on `siteConfig.url`. A Feeds section follows with the RSS and Atom feeds, the default podcast show feed and the sitemap. Sections with no links are left out.

Builders Hub is not listed, because the public site does not send people there.

To add a page, add its route to `LLMS_TXT_SECTIONS`. The route needs page copy with a description: [`lib/__tests__/llms-txt.test.ts`](../lib/__tests__/llms-txt.test.ts) fails if any listed route has no description or appears twice.

[`scripts/strip-default-locale-prefix.sh`](../scripts/strip-default-locale-prefix.sh) moves most exported `.txt` files into route directories. It skips `llms.txt` (as it skips `robots.txt`), so the file stays at the export root. [`scripts/static-export-smoke.ts`](../scripts/static-export-smoke.ts) fails if `out/llms.txt` is missing.

## Legacy redirects

Old URLs are handled twice. Each one has a redirect stub: a `page.tsx` under `app/[locale]/` that renders `<StaticRedirect>`, answers 200 and redirects in the browser. The stub declares its target as its canonical URL. On Vercel, the `redirects` list in [`vercel.json`](../vercel.json) answers the same routes with a permanent redirect (308) to the same target, and carries the query string over. Search engines then learn the move without rendering the stub.

The stubs stay in the build for hosts that do not read `vercel.json`. An old URL with a trailing slash (`/contact/`) does not match the Vercel rule and still gets the stub.

| Old route                        | Target                            |
| -------------------------------- | --------------------------------- |
| `/article/:slug`                 | `/media/article/:slug`            |
| `/articles`                      | `/media/articles`                 |
| `/brand-kit`                     | `/design-guide`                   |
| `/builders-hub/rfps`             | `/rfp`                            |
| `/builders-hub/rfps/:slug`       | `/rfp/:slug`                      |
| `/circles`                       | `/movement`                       |
| `/contact`                       | `/`                               |
| `/farewell-to-westphalia`        | `/book`                           |
| `/logos-node-referral-programme` | `/node-programme`                 |
| `/podcast`                       | `/media/podcasts`                 |
| `/podcasts`                      | `/media/podcasts`                 |
| `/podcasts/:showSlug`            | `/media/podcasts`                 |
| `/podcasts/:showSlug/:slug`      | `/media/podcasts/:showSlug/:slug` |
| `/search`                        | `/media`                          |
| `/tech-stack`                    | `/technology-stack`               |
| `/testnet-v01-faqs`              | `/testnet-faqs`                   |

Only the exact `/brand-kit` route redirects, so download links under `/brand-kit/` keep working.

To add or change a legacy redirect, change both the stub and `vercel.json`. [`lib/__tests__/legacy-redirects.test.ts`](../lib/__tests__/legacy-redirects.test.ts) fails unless:

- every stub route has a `vercel.json` entry and every entry has a stub,
- every entry is `permanent`,
- each entry sends the route to the same target as its stub's canonical URL,
- each target is a page under `app/[locale]/`,
- no target is itself a redirect source.

## Canonical URLs

A redirect stub's canonical URL is its target, as above.

The Past Present Future app is prerendered at `/past-present-future/`, but the site links to it and lists it without the slash. Its [layout](../../past-present-future/src/routes/+layout.svelte) strips a trailing slash from the path before building the canonical URL, so the landing page declares `/past-present-future`.

## Sitemap

[`app/sitemap.ts`](../app/sitemap.ts) lists the indexable static routes in `staticIndexableRoutes`. The Past Present Future chapters are not Next routes, so `PAST_PRESENT_FUTURE_CHAPTERS` adds them by hand: `/past-present-future/choices` and `/past-present-future/museum-of-civil-liberties`. The smoke test checks that the app's other inner pages also made it into `out/`.

Non-media pages have no `lastmod`. The release check rejects dates that do not come from content, and these pages have none.

`robots.txt` keeps its `Host:` line. It is not a standard directive, but a test asserts it on purpose.

## Related docs

- [Media feeds](media-feeds.md): the RSS and Atom feeds that `/llms.txt` links to
- [Deployment](../../../docs/deployment.md): branches, Vercel and CI
