# Deployment

Which branch deploys where, and how each app gets there. It covers [`Jenkinsfile`](../Jenkinsfile), [`.github/workflows/site-publish.yml`](../.github/workflows/site-publish.yml), [`.github/workflows/test.yml`](../.github/workflows/test.yml), [`.github/workflows/e2e-daily.yml`](../.github/workflows/e2e-daily.yml), [`.github/dependabot.yml`](../.github/dependabot.yml), [`.github/workflows/playwright-reviewers.yml`](../.github/workflows/playwright-reviewers.yml), the per-app `vercel.json` files (for example [`apps/web/vercel.json`](../apps/web/vercel.json)) and [`docker-compose.prod.yml`](../docker-compose.prod.yml).

## Branches

| Branch           | Role                                                     |
| ---------------- | -------------------------------------------------------- |
| `develop`        | Default branch and staging. CMS content PRs target it.   |
| `master`         | Production.                                              |
| `deploy-develop` | Built static site for staging, served at `dev.logos.co`. |
| `deploy-master`  | Built static site for production, served at `logos.co`.  |

Nobody pushes to `develop` or `master` directly; [CMS publishing](../apps/cms/docs/publishing.md#promoting-develop-to-master) describes the branch rules that enforce that. `master` only fast-forwards to a `develop` commit, so the two branches keep one history; release PRs are for review and are never merged with the GitHub button. The `deploy-*` branches are written by the build jobs below, never by hand.

Vercel deploys every pushed branch by default. Both publish jobs run [`scripts/site-publish/skip-vercel.mts`](../scripts/site-publish/skip-vercel.mts), which adds a `vercel.json` turning deployments off at each Vercel project's root directory, so `deploy-*` pushes don't start builds. The docs bot branch `docs/repo/sync` is skipped through `git.deploymentEnabled` in each app's `vercel.json`.

## Node version

[`.node-version`](../.node-version) holds the version. The GitHub workflows read it, and the `publish-infra` job builds each branch with the version that branch declares. Change these together with it:

- `.nvmrc`, for nvm.
- `engines.node` in the root `package.json` and in `apps/web`, `apps/api` and `apps/cms`. Vercel reads only the `package.json` in a project's root directory and takes the major version from it, ahead of the dashboard setting.
- The base image in [`apps/cms/Dockerfile`](../apps/cms/Dockerfile). Node 26 images no longer ship Corepack, so the Dockerfile installs a pinned `corepack` with npm before it runs `corepack enable`.
- [`flake.nix`](../flake.nix) and [`flake.lock`](../flake.lock), which Jenkins uses for the web build. Check that the locked nixpkgs revision has the same Node release.

The version is exact because every Node 26 release before 26.15.1 has a critical `JSON.parse` flaw, CVE-2026-143945.

## Static site (apps/web)

The site is a static export of `apps/web/out`, built with `pnpm turbo run build --filter=web --force`. The `--force` is deliberate: Turbo hashes source files, and most of the media comes from an external CMS, so a cache hit could ship last week's articles. Builds that fetch that media run `scripts/capture-press-snapshot.ts` first and pass the result through `PRESS_CONTENT_SNAPSHOT`, so feeds, cards and article pages all use one fetch. Other builds, such as Vercel's, get the same from `generate:media-assets`: it writes everything it read to `apps/web/.media-images/press-content.json`, and `build:app` sets `PRESS_BUILD_SNAPSHOT=1` so `next build` reads that file when `PRESS_CONTENT_SNAPSHOT` is unset, including unset in `.env.local` or `.env`.

Every build takes the origin for canonical links, JSON-LD, robots and sitemap URLs from `canonicalUrl` in [`content/site/en/settings.json`](../content/site/en/settings.json) (`https://logos.co`). When `VERCEL_ENV` is `preview` and `VERCEL_URL` is set, the build uses `https://` plus the `VERCEL_URL` hostname for Open Graph page URLs and for Open Graph and X card images hosted on the canonical origin, so new share images work before production deploys. Card images hosted elsewhere, such as the CMS, keep their own URL. Other builds use the canonical origin for those tags. Canonical links and indexing rules are the same on every build. Keep Vercel's system environment variables enabled. A link preview service must be able to fetch the page and image without signing in.

The media and Broadcast Network calendars use a [reviewed snapshot](../apps/web/docs/media-calendar.md#events-data) from the selected revision or staging artifact. Calendar builds run offline.

A failed blog CMS or Active Circles fetch fails the build by default. The release test workflow sets `ALLOW_ACTIVE_CIRCLES_FETCH_FAILURE=1` so Active Circles can use its committed snapshot. Its page shows the snapshot date and excludes past events from its upcoming count.

Set `ALLOW_CONTENT_FETCH_FAILURE=1` to allow both sources to reuse the press and circles snapshots in [web data](../apps/web/lib/data/). Successful live builds refresh those files for the next snapshot update. In that mode the build skips image downloads and reuses the resized images in the Vercel build cache; images missing from it keep their CMS URL and stay broken until the CMS is back. Redeploy with the build cache enabled. The CMS requests time out after 20 seconds. Once the CMS proves unreachable (no key, a dropped or timed out request, a 5xx), the rest of that process reads the snapshot directly; other CMS errors fall back for the failed read only. A post the CMS listed but the snapshot lacks is left out of listings and its page renders the 404 page.

During a CMS outage, a preview can also use a previous `press-snapshot` workflow artifact through `PRESS_CONTENT_SNAPSHOT`. Check its date and draft status, reuse the available media image cache, then build with `vercel build --target preview` and upload with `vercel deploy --prebuilt`. Record the snapshot date in the PR because its media content stays frozen at that point. Homepage statistics requests time out after ten seconds and use their existing fallback values.

The Vercel `develop` preview sets `NEXT_PUBLIC_API_MODE=staging` and reads the current CMS without a `PRESS_CONTENT_SNAPSHOT` or `PRESS_PREVIEW_SNAPSHOT_URL` override.

Vercel previews for `web/muster` and `web/railgun` use the published media snapshot from 5 November 2026 while the CMS is unavailable. Branch-specific `PRESS_PREVIEW_SNAPSHOT_URL` and `PRESS_CONTENT_SNAPSHOT` variables supply the archive and its extracted path. The install command downloads the archive only when its URL is set.

`generate:media-assets` keeps the resized images in `apps/web/node_modules/.cache/media-images`. The project's Framework Preset is "Other", so Vercel's build cache keeps `node_modules` but not `.next/cache`. The `Media images:` log line counts cache hits and misses. An image download fails after 10 seconds without data or 60 seconds in total, with no retry, and the image keeps its CMS URL. The cache then marks that URL as failed for 24 hours, so later builds skip it without a download; vector and animated files are marked as skipped for good. Delete the cache directory, or redeploy without the build cache, to retry them sooner. Jenkins starts from a clean workspace, so it pays the timeout on every run. The active circles requests time out after 10 seconds.

Editors can request Vercel deployments of the existing `develop` and `master` branches from the
CMS. The [CMS publishing guide](../apps/cms/docs/publishing.md) covers the Deploy Hooks and the
switch back to infrastructure publishing. The infrastructure jobs below remain available.

[Jenkinsfile](../Jenkinsfile) builds the web app with `STRAPI_API_KEY` and `SIMPLECAST_ACCESS_TOKEN`, because the /media pages come from the blog CMS and Simplecast, then pushes `apps/web/out` to `deploy-develop` or `deploy-master` with `ghp-import`. Unless it runs in site publish mode, the same run also builds the CMS image (see below).

[site-publish.yml](../.github/workflows/site-publish.yml) rebuilds only the static site and leaves the Payload image alone. It runs on a `site-publish` `repository_dispatch` (the CMS sends one from its dashboard) or by hand through `workflow_dispatch`. Its `prepare` job runs [`scripts/site-publish/prepare.mts`](../scripts/site-publish/prepare.mts), which validates the request and reads the provider from `SITE_PUBLISH_PROVIDER` in [`provider.ts`](../apps/cms/src/services/site-publish/provider.ts), currently `vercel`. A request whose provider differs from the workflow's is rejected. Jobs that only run scripts check out the folders listed under `sparse-checkout` in the workflow, without installing dependencies; when a script imports from another folder, add that folder to the list; the [repo health test](../scripts/__tests__/repo-health.test.mjs) fails until you do. The provider decides which publish job runs:

- With `infra`, the `publish-infra` job checks out `develop` for dev or `master` for production, builds, and publishes the export to the matching deploy branch with [`scripts/site-publish/publish.mts`](../scripts/site-publish/publish.mts). Jenkins has the same mode behind its `SITE_PUBLISH` parameter.
- With `vercel`, the `publish-vercel` job runs only when the workflow runs from `develop`, in the `site-publish` GitHub environment. It builds nothing itself: [`scripts/site-publish/deploy-vercel.mts`](../scripts/site-publish/deploy-vercel.mts) calls the Deploy Hook in `VERCEL_STAGING_DEPLOY_HOOK` (dev) or `VERCEL_LIVE_DEPLOY_HOOK` (production), then polls `content-sync.json` on the Vercel `develop` preview or logos.co every 10 seconds, up to 100 times, until a newer build is served. It uses no staging snapshot, so a live publish does not need a staging build first.

In infrastructure mode, successful staging builds save the media and calendar they built in the `press-snapshot` workflow artifact, kept 14 days. It contains `press-snapshot.json` and `apps/web/lib/data/broadcast-events.snapshot.json`. A production publish names the latest successful staging run (`previewBuild` in the workflow, `PREVIEW_BUILD` in Jenkins), reuses both snapshots and checks the `site-publish.json` marker in `deploy-develop` before it starts. That way logos.co shows the same media and calendar you reviewed on dev.logos.co, even if someone edited Strapi in between. An expired artifact means building a new staging preview.

[apps/web/vercel.json](../apps/web/vercel.json) sets the build command for Vercel preview deployments.

It also lists permanent redirects for sixteen legacy routes, such as `/contact`, `/tech-stack`, `/circles`, `/podcasts/:showSlug/:slug`, `/article/:slug` and `/builders-hub/rfps/:slug`. On Vercel these routes answer 308 at the edge and keep the query string, so search engines learn the new URL without rendering a page. The export still contains a redirect page for each route (a page that renders `<StaticRedirect>`), which answers 200 and redirects in the browser. Jenkins hosting ignores `vercel.json`, so it serves only those pages, and on Vercel a legacy URL typed with a trailing slash (`/contact/`) also still gets the redirect page. [`legacy-redirects.test.ts`](../apps/web/lib/__tests__/legacy-redirects.test.ts) fails when the two lists differ: every redirect page needs a `vercel.json` entry with the same source and target, every target must be an existing page, and no redirect may point at another redirect. When you add or remove a redirect page, change `vercel.json` in the same PR.

It also sets response headers on the large static files under `/zine/`, `/brand-kit/` and `/videos/`. Vercel answers every static file with `Access-Control-Allow-Origin: *` by default, so another site could load the 100 MB zine PDF in its own viewer and bill the transfer to us. For those folders `Access-Control-Allow-Origin: https://logos.co` allows cross-origin `fetch` only from `https://logos.co`, `Cross-Origin-Resource-Policy: same-site` blocks `<video>`, `<img>` and `<embed>` from other sites while keeping `*.logos.co` working, and `Content-Security-Policy: frame-ancestors 'self'` blocks iframes. Links, downloads and new tabs still work. Jenkins hosting ignores `vercel.json`, so these headers only apply on Vercel.

The web, API and CMS `vercel.json` files use [`scripts/vercel-ignore-build.mjs`](../scripts/vercel-ignore-build.mjs) as the ignored build step. It skips the build when nothing the app builds from changed since the last deployment of the branch, or since `develop` for a new branch. That covers the app, its workspace dependencies, `packages/config`, `content/` for apps using `@repo/content`, the `apps/web` copy, CSS and fonts the CMS press preview renders with, and the root build files. Changes to docs folders, READMEs and tests are not counted. A redeploy, or a commit equal to the one it is compared with, always builds.

The site (`apps/web`) always builds on `develop` and `master`, even when every commit since the last deployment is docs-only. The CMS publishes by calling a Deploy Hook for those branches, and the build fetches the press content, which the git diff cannot see. Vercel does not mark hook builds, so a hook build looks like a push, often of a commit already skipped; when the step cancelled those builds, CMS publishing failed with "No newer Vercel build was observed". The step reads the branch from `VERCEL_GIT_COMMIT_REF`. Previews, the CMS and the API still skip as described above, so some docs-only merges to `develop` and `master` cost an extra site build. [`scripts/site-publish/vercel-ignore-build.test.mts`](../scripts/site-publish/vercel-ignore-build.test.mts) covers both cases.

### Content sync

The web build writes `out/content-sync.json` after static export. The [Content sync workflow](../.github/workflows/content-sync.yml) reads that file from the exact successful production deployment, including manual redeploys of the same commit. Its jobs check out only `scripts/` and the root files. Open its Actions summary to see the source, capture time when available, record counts or displayed metrics, and any fallback reason. The Vercel build log also includes one `[content-sync]` line per source.

The check covers calendar event IDs in the exported calendar, published article routes, Hasura contribution totals (commits, contributors and repositories), Active Circles and the Winnable Issues source page. A successful empty calendar is valid. Reading a selected review snapshot is recorded separately from reusing data after a fetch failure. Missing observations, failed refreshes and missing export data appear in the production summary as content warnings. The production site stays available. Basecamp release or RFP fetch errors already fail the web build.

PR release tests upload their own content report, one `content-sync-<attempt>` artifact per run attempt. After a run completes, the [workflow](../.github/workflows/content-sync.yml) reads the newest report of that run, so re-running only the failed jobs still gives the right result, and posts a single PR comment listing affected sources and linking to the run. It updates that comment when warnings change or clear. A clean PR receives no new comment. PR CI builds use the reviewed calendar and press fixtures. The production summary covers the Vercel deployment. Content warnings are advisory. Build and test failures retain their usual CI status.

## API (apps/api)

Deployed on Vercel. [apps/api/vercel.json](../apps/api/vercel.json) sets the build command to `pnpm turbo run build --filter=api`.

- Staging: `https://logos-web-api-git-develop-status-im-web.vercel.app`
- Production: `https://logos-web-api.vercel.app`

## CMS (apps/cms)

The CMS ships as a Docker image. [Jenkinsfile](../Jenkinsfile) builds [`apps/cms/Dockerfile`](../apps/cms/Dockerfile) and pushes it to `harbor.status.im` as `logos-web/logos-cms`. `NEXT_PUBLIC_SERVER_URL` and `NEXT_PUBLIC_WEB_URL` are build args, so they are baked into the image: `cms.logos.co` in production and `dev-cms.logos.co` in staging.

[docker-compose.prod.yml](../docker-compose.prod.yml) runs that image next to a self-hosted Postgres, and the container entrypoint applies SQL migrations on boot. Setup details are in [apps/cms/docs/deployment.md](../apps/cms/docs/deployment.md).

There is also an [apps/cms/vercel.json](../apps/cms/vercel.json) (region `iad1`, hourly cron on `/api/health`), but the production path in this repo is the Docker image.

## CI

[.github/workflows/test.yml](../.github/workflows/test.yml) runs the three parts of `pnpm test:release` as parallel jobs on every pull request and on pushes to `develop`. You can also start it by hand through `workflow_dispatch`. It does not run on `master`, which only fast-forwards to a commit already tested on `develop`. A new push to a pull request cancels its previous run.

| Job      | Command                    | What it covers                                                                                                                                              |
| -------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checks` | `pnpm test:release:checks` | Repo health, lint and types for all workspaces, content validation, and tests and builds for every workspace except the CMS tests, CMS build and web build. |
| `cms`    | `pnpm test:release:cms`    | CMS tests and build, with a Postgres 17 service.                                                                                                            |
| `web`    | `pnpm test:release:web`    | A clean web build, then the static export and performance checks on its output.                                                                             |

Add new release checks to one of these scripts, so that CI and the local gate stay the same. The `cms` job leaves `apps/web/public` (except its fonts) and `apps/past-present-future/static` out of its checkout, so a test that reads those folders belongs in another job.

The `web` job sets `GITHUB_TOKEN` for the build-time RFP fetch. For media, it passes the committed press snapshot as `PRESS_CONTENT_SNAPSHOT` and two representative covers as `PRESS_MEDIA_IMAGE_FIXTURES_DIR`. The normal image generator resizes these covers, and the static checks still verify exported assets and search links. This fixture directory is used only by CI.

[.github/workflows/e2e-daily.yml](../.github/workflows/e2e-daily.yml) runs the Playwright suite in [`e2e/`](../e2e/README.md) every day at 05:47 UTC against dev.logos.co (staging) and logos.co (production), in both Chromium and Firefox, checking every sitemap entry. The matrix gives four jobs, one per site and browser; each job installs only its browser, without apt packages, and runs `pnpm test:e2e --project=<browser>`. You can also start it by hand through `workflow_dispatch`. It also runs on pull requests that change `.node-version`, `e2e/package.json` or the workflow file itself, so a Node or Playwright upgrade is tested against both sites before merge. On the default branch, a failed run opens or comments on the issue labelled `e2e-daily`, and the next green run closes it; runs on other branches and on pull requests leave the issue alone. Each ref gets its own concurrency group (`e2e-daily-${{ github.ref }}`), so pull request runs do not queue behind the daily run. Each job keeps its HTML report and traces as the `e2e-daily-<environment>-<browser>` run artifact for 14 days. The workflow reads the optional `E2E_BYPASS_TOKEN` secret and sends it as the `x-e2e-bypass` header, so the server can exempt the run from bot protection and rate limits. It also passes the workflow's `GITHUB_TOKEN` to the tests, so the Basecamp test can look up the latest release through the authenticated GitHub API: anonymous requests to github.com time out when GitHub is under load.

[.github/dependabot.yml](../.github/dependabot.yml) checks npm every day at 04:00 for new releases of `@playwright/test` and `playwright`, and groups them (with `playwright-core`) into one PR with the `chore(e2e)` commit prefix. It skips releases younger than 3 days, which also keeps the lockfile update clear of pnpm 11's 1-day `minimumReleaseAge`. The suite runs on Playwright's own Chromium and Firefox builds, so these PRs keep both browsers current. [.github/workflows/playwright-reviewers.yml](../.github/workflows/playwright-reviewers.yml) requests reviews on these PRs from the logins in its `REVIEWERS` variable, since Dependabot no longer has a `reviewers` option. It runs on `pull_request` (opened or reopened) rather than `pull_request_target`, because GitHub blocks `pull_request_target` on public repositories that have no Actions event policy allowing it. Dependabot `pull_request` runs get a read-only token, and the job's `permissions` raise it to `pull-requests: write`. Merge these PRs by hand once the E2E run passes. Security updates for other dependencies are unaffected. Dependabot PRs only read Dependabot secrets, so `E2E_BYPASS_TOKEN` needs a copy there too.
