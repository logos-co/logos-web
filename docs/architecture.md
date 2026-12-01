# Architecture

How the workspaces depend on each other and how a content edit reaches the live site. It covers [`pnpm-workspace.yaml`](../pnpm-workspace.yaml), [`turbo.json`](../turbo.json), the six apps in [`apps/`](../apps) and the six packages in [`packages/`](../packages). The list of workspaces, with ports, is in the [root README](../README.md#workspaces).

## Workspace dependencies

Apps are entrypoints; anything two apps need goes in a package. Internal packages are linked with `workspace:*` in each `package.json`:

| Workspace          | Depends on                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `apps/web`         | `@acid-info/logos-ui`, `@acid-info/logos-tokens`, `@repo/content`, `@repo/funnel`, `past-present-future` |
| `apps/cms`         | `@repo/content`                                                                                          |
| `apps/api`         | `@repo/funnel`                                                                                           |
| `apps/logos-crm`   | `@acid-info/logos-ui`, `@acid-info/logos-tokens`                                                         |
| `apps/logos-demos` | `@acid-info/logos-ui`, `@acid-info/logos-tokens`                                                         |
| `packages/ui`      | `@acid-info/logos-tokens` (peer)                                                                         |

`packages/ui` is the only package that compiles: `tsup` writes `dist/`, and apps import that output through the package's `exports` map. The others ship source. `@repo/content` and `@repo/types` point at their TypeScript files, `@acid-info/logos-tokens` at its CSS, `@repo/config` at the shared ESLint, TypeScript and Prettier files.

This works only because `dev`, `build`, `test` and `check-types` all depend on `^build` in [`turbo.json`](../turbo.json), so `dist/` exists before any app starts. Start an app directly with `next dev` and you have to build `@acid-info/logos-ui` yourself.

## Content flow

`content/**` is the source of truth for page copy and for the structured data behind pages, press, circles, builders-hub, zines and site. `apps/web` reads it at build time through the `@repo/content` loaders and never calls the GitHub API at request time, so pages render without a round trip. The one build-time exception is the RFP listing, which fetches markdown from the `logos-co/rfp` repo ([`apps/web/lib/rfps-github.ts`](../apps/web/lib/rfps-github.ts)).

Media images are separate from that content: `generate:media-assets` ([`apps/web/scripts/generate-media-assets.ts`](../apps/web/scripts/generate-media-assets.ts)) downloads them from the CMS during the web build and resizes them ([`apps/web/lib/media-image-variants.ts`](../apps/web/lib/media-image-variants.ts)). Cached variants in `apps/web/node_modules/.cache/media-images` are read first. The cache lives there because Vercel builds this project with the "Other" framework preset, which keeps `node_modules` between builds but not `.next/cache`. The `Media images:` log line ends with `cache N hits / M misses`: misses are the URLs that needed a download, and hits are every other URL, including those skipped after an earlier failure. A download aborts after 10 s without data, or after 60 s in total, and is not retried. A stalled upload fails within 10 s, while a large file that keeps streaming still finishes if it completes within the 60 s cap. A failed URL gets a marker in the cache and later builds skip it for 24 hours; vector and animated files get a permanent skipped entry. No failure markers are written for local fixtures or when the CMS is known to be down. Jenkins starts from a clean workspace, so there only the timeouts apply. The active circles fetch times out after 10 s.

When `PRESS_CONTENT_SNAPSHOT` is unset, `generate:media-assets` also writes the articles and podcasts it read from the CMS to `apps/web/.media-images/press-content.json` and logs `Build press snapshot:`. The `build:app` script runs `next build` with `PRESS_BUILD_SNAPSHOT=1`, so `getPressSnapshot` in [`apps/web/lib/press-snapshot.ts`](../apps/web/lib/press-snapshot.ts) reads that file instead of querying the CMS again for every page. Static pages, feeds and search then all come from the same CMS read. The Jenkins and GitHub publish flows set `PRESS_CONTENT_SNAPSHOT` to their reviewed snapshot, which takes precedence. Both snapshots are built by `toPressSnapshot`, which marks a snapshot that holds drafts as version 2.

The CMS doesn't publish by writing to its database. An editor's save becomes a GitHub pull request against `develop` that changes files under `content/**`, opened by the workflow service in [`apps/cms/src/services/content-workflow/`](../apps/cms/src/services/content-workflow). Payload's Postgres holds only what the admin needs while the edit is in flight: users, sessions, drafts, a mirror of open content PRs and the site publish reservations. GitHub has the diff. Once the PR merges, the next build picks it up: `develop` builds staging, `master` builds production. [Deployment](deployment.md) covers those builds.

Only the CMS workflow writes the PR mirror. Saving reuses an open PR created by the configured GitHub App for the same content file. Builder and circle resources each share a list file. A PostgreSQL lock covers each target path through the Payload transaction. Shared list edits wait for each other. Overlapping edits or deletions of other records return a conflict before writing to GitHub. Each writer applies its item change to the file at the Git commit it will extend. New branch names include a key derived from the full target path. For older branches the CMS checks the actual changed paths. An image-only legacy PR also needs a matching open mirror, PR metadata identifying the record, and image references in the saved Git revision. Upload validation runs before a new branch is created at the verified base SHA. When recovering a PR without a current mirror, removing a reference restores that upload to its state at the merge base. Concurrent saves update the mirror only if its previous SHA still matches, and check the live PR before repairing a stale entry. The CMS offers a merge when the mirror matches the live branch and commit. It checks the diff between the base and head commits, including rename sources, and sends the displayed head SHA to GitHub. Changes outside content JSON and CMS uploads, non-regular files, or a diff too large to verify go through GitHub review.

A schema change touches four things that have to move together: the schema, the loader, the fixtures and the CMS collection. The checklist is in [`packages/content/AGENTS.md`](../packages/content/AGENTS.md).

## past-present-future

`apps/past-present-future` is a separate SvelteKit app, fully prerendered under the `/past-present-future` base path. It is a dev dependency of `apps/web`, which is how Turborepo knows to build it first. The web build then runs [`apps/web/scripts/copy-past-present-future.sh`](../apps/web/scripts/copy-past-present-future.sh), copying the SvelteKit `build/` output into `apps/web/out/past-present-future` before the locale-prefix strip, so its pages get the same route normalisation as the rest of the export.

In dev, [`apps/web/next.config.mjs`](../apps/web/next.config.mjs) rewrites `/past-present-future` to the Vite server on port 3006. The rewrite doesn't carry the HMR websocket, so the browser connects to 3006 directly for hot reload (see [`apps/past-present-future/vite.config.js`](../apps/past-present-future/vite.config.js)).

## Funnel

Three public forms on `apps/web` post to one endpoint on `apps/api`, which writes to Notion; the steward form also goes to an n8n/Baserow webhook. Request flow, the Notion schema and the option maps are in [funnel/README.md](funnel/README.md).
