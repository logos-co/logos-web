# Publishing articles and the site

Editors publish articles in Strapi and then push the site live from the Payload dashboard, without
touching Jenkins. This page covers the two dashboard buttons, the workflow behind them, the
reservation that stops two publishes from running at once, the checks on merging content PRs and
promoting `develop` to `master`.
Code:
[`.github/workflows/site-publish.yml`](../../../.github/workflows/site-publish.yml),
[`apps/cms/src/services/site-publish`](../src/services/site-publish),
[`apps/cms/src/components/admin/site-publish-panel.tsx`](../src/components/admin/site-publish-panel.tsx),
the labels in [`apps/cms/src/messages/site-publish.en.json`](../src/messages/site-publish.en.json)
and the content PR workflow in
[`apps/cms/src/services/content-workflow`](../src/services/content-workflow).

## How an editor publishes

Write and publish the article in Strapi at <https://cms-press.logos.co/admin> first. Payload only
builds the site, so an article that is still a draft there will not appear anywhere.

The CMS uses the provider in
[`provider.ts`](../src/services/site-publish/provider.ts). Both modes use the dashboard's
**Staging** and **Live** cards. **Publish live** always opens a confirmation dialog.

In Vercel mode, **Build staging** requests a new `develop` deployment. **View staging** opens
the Vercel branch preview. Confirming **Publish live** requests a new `master` deployment for
logos.co. Staging is optional. The dashboard follows the GitHub Actions run. The run verifies
that the target serves a newer Vercel build. Use Vercel to inspect individual deployment logs.

In infrastructure mode, **Build staging** captures the published media once, builds from
`develop` and fast-forwards `deploy-develop`. **View staging** opens dev.logos.co. The live
confirmation names the staging build. Live builds from `master` with the reviewed staging
media and calendar snapshots. **View live** opens logos.co.

## Who can publish live and sync production

Only administrators can use **Publish live** and **Sync production**. Signed-in editors can still
view status and use **Build staging**.

The CMS also blocks both production actions on instances that should not touch production. By
default it blocks them when the `VERCEL` environment variable is set, or when the hostname in
`NEXT_PUBLIC_SERVER_URL` starts with `dev-` or `staging-`, and allows them everywhere else,
including local development. Set `CMS_ALLOW_PRODUCTION` to override that detection: `true` enables
both actions, and any other non-empty value, such as `false`, disables them, even on a self-hosted
production CMS. An unset or empty value falls back to the automatic detection.
`docker-compose.prod.yml` passes the variable through and leaves it empty by default.

A blocked button stays disabled and the dashboard shows the reason. The **Live** card says "Live
publishing is disabled on this CMS instance." or "Only administrators can publish live.", and the
**Sync production** panel says "Production branch sync is disabled on this CMS instance." or "Only
administrators can sync production." A direct `POST /api/site-publish` for `production` or
`POST /api/content-workflow/sync-production` gets HTTP 403 with the same message.

## Set up the Vercel Deploy Hooks

1. In the `logos-co-web` project's Git settings, create a Deploy Hook for `develop` and another
   for `master`. Keep `master` as the Vercel Production Branch.
2. In the GitHub repository's **Settings → Environments**, use an environment named
   `site-publish` and allow deployments only from the protected `develop` branch.
3. Create two environment secrets there. Set `VERCEL_STAGING_DEPLOY_HOOK` to the
   `develop` hook and `VERCEL_LIVE_DEPLOY_HOOK` to the `master` hook. The workflow passes
   only the matching secret to its deployment step. Keep the URLs out of source code,
   messages and logs.
4. Once the workflow is merged to `develop` and the updated CMS is deployed, start a staging
   build and verify that Vercel rebuilds `develop`. The CMS uses the existing
   GitHub App and needs no new runtime configuration or database migration.

When infrastructure is available again, restore the domain routing and switch the provider
in code to `infra`. The infrastructure workflow and its existing credentials remain available.
Build a fresh staging snapshot before publishing live in infrastructure mode.

## Merging content edits before a build

Staging builds from `develop`, so a Payload edit only shows up there once its content PR is merged.
Each save commits to one draft PR per content file, and later saves to the same file reuse it. For
most collections that means one PR per record. Builder Resources and Circle Resources each live in a
single shared file, so edits to different resources in one of those lists go into the same PR.

The CMS only reuses or merges an open PR that the CMS GitHub App opened from a branch with the
configured content branch prefix against the configured PR base branch. Its full diff must contain
only `content/**` JSON files and image uploads under `apps/web/public/cms/uploads/`, all regular
files.

CMS uploads must be raster images: AVIF, BMP, GIF, HEIC, HEIF, JPEG, PNG, TIFF or WebP. The Media
collection rejects any other file type, a save fails when the record references an existing upload
of another type, such as an older SVG, and a merge fails when the PR adds or modifies one. This
includes SVG files already sitting in older draft PRs. A PR that only removes an SVG can still
merge. When you replace an SVG in a tracked draft, the save also undoes the draft's changes to that
SVG (it deletes an added file and restores a modified one to its base version), so you can merge
the same PR.

**Merge** sends the PR head commit you were shown, and the CMS merges that exact commit. If someone
saved a newer change since you loaded the page, the CMS asks you to refresh and review the PR again
before merging.

The Content Change Requests collection mirrors these PRs. Signed-in editors can view its records,
but only the CMS workflow creates, edits or deletes them. Each record also keeps the audit trail:
`mergedBy` and `mergedAt` when the CMS merges it, `promotedBy` and `promotedAt` when a CMS
fast-forward (content-only or an approved release PR) takes it to `master`, and `publishedBy` and
`publishedAt` when a live publish follows that promotion. A push to `master` made outside the CMS is
not recorded there.

## Promoting `develop` to `master`

The live build runs from `master`, so merged content has to reach `master` first. `master` and
`develop` must share the same history, so `master` only ever moves by fast-forward to a `develop`
commit; squash and rebase merges would give it new SHAs. **Sync production** on the Content Change
Requests list works like this:

1. If a `develop` to `master` release PR is open, the CMS releases it once it is approved: some
   reviewer with write access (owner, member or collaborator) has a latest review that approves the
   PR's current head, and no reviewer with write access has a latest review that requests changes.
   Reviews from accounts without write access are ignored, because anyone can review a public repo.
   Right before the update it checks that `develop` still points at that head and that
   `master` is an ancestor of it, then fast-forwards `master` to the head, never with force. GitHub
   marks the PR as merged on its own once its commits are reachable from `master` (see
   [indirect merges](https://docs.github.com/en/pull-requests/reference/pull-request-merges#indirect-merges)).
   Until then, or when `develop` has moved past the approved commit, the CMS links to the PR and
   says it is waiting for review. It never opens a second one.
2. With no open release PR, when the whole `master...develop` diff passes the same content-only
   check as a content PR merge, the CMS App fast-forwards `master` to the `develop` commit it
   checked.
3. Otherwise, or when that fast-forward fails, the CMS opens a release PR and links to it. A
   maintainer reviews it on GitHub, and an administrator clicks Sync production again after the
   approval.

The response's `promotion.kind` says which path ran: `fast-forward`, `release-pr` (just opened),
`release-pr-pending`, `release-pr-fast-forward` or `release-pr-refused`. When a fast-forward is
refused, the CMS logs GitHub's error and tells the editor to ask an admin to enable content
promotion; it never falls back to a merge. A refused fast-forward usually means the branch rules
below have changed.

The request has to come from the CMS admin itself: a same-origin JSON `POST`, like **Merge** and the
publish buttons.

### Branch rules

Repository rulesets protect both branches; the code does not depend on them for safety. `master`
needs an approved pull request and blocks direct updates, deletions and force pushes. Only the CMS
GitHub App and repository admins bypass it, which is what lets the CMS fast-forward it. `develop`
needs a pull request with no required approval, so the CMS App can merge content PRs, and blocks
deletions and force pushes. Keep `master` free of classic branch protection: it applies on top of the
rulesets, and the App's bypass does not cover it.

Never use the GitHub merge button on a release PR: the repo only allows squash and rebase merges,
and either one makes `master` diverge from `develop`, after which every fast-forward fails. As a
break-glass, an admin can fast-forward `master` from a clean, up-to-date clone with
`git push origin <sha>:master`, where `<sha>` is a `develop` commit that contains `master`. Never
add `--force`.

## What infrastructure publishing needs

- The workflow merged to `develop` and the current CMS code deployed.
- The CMS GitHub App with **Contents: read and write**, **Pull requests: read and write** and
  **Metadata: read**. Accept any installation permission update after changing them. The CMS
  dispatches the workflow and reads its runs and artifacts with the same repository-scoped token:
  logos-co/logos-web is public, so run status needs no Actions permission. Each token is scoped to
  the configured repository and to these permissions only, even when the installation grants more.
- The `STRAPI_API_KEY` and `SIMPLECAST_ACCESS_TOKEN` repository secrets, which the staging build
  already uses. The App ID goes in the `SITE_PUBLISH_APP_ID` repository variable and a private key
  for that App in the `SITE_PUBLISH_APP_PRIVATE_KEY` secret. No Vault or CMS host variables are
  involved.
- The CMS App on the push allowlist of `deploy-master`, next to `status-im-auto` and every other
  entry branch protection already has. The workflow's own `GITHUB_TOKEN` cannot push there.
- Both existing site push webhooks and the site's Git synchronisation left enabled. After the push,
  the workflow polls `site-publish.json` on the deployed site and only reports success once that
  marker shows the new build.

The workflow creates a short-lived installation token just before publishing and revokes it when
the job ends. Jenkins code deployments are a separate path and keep working as before.

## Infrastructure media snapshots

A staging build saves the captured media as a private Actions artifact for 14 days. Live publishing
restores that artifact, and only after checking that the run you picked is still the latest
successful staging preview from this workflow and that its artifact has not expired. If either
check fails, build staging again. The snapshot never lands in the public export, and remote media
URLs stay remote: the snapshot records the list of published items, not copies of every file.

## Infrastructure deployment reservations

The infrastructure workflow runs in a single `site-publish` concurrency group. The CMS also uses a
row in `payload.site_publish_reservations` with a unique `key` of `site`, inserted in Postgres, which
serialises the two environments across all CMS replicas. The row stays until GitHub Actions reports
a newer run, so a request whose response got lost keeps its reservation rather than inviting a
retry that GitHub may have already accepted. A dispatch the CMS can see was rejected releases it
straight away.

Infrastructure reservations never expire. If a request was interrupted and no run ever appeared, check that no
site publish workflow is pending or running before deleting the row by hand.

## Why an infrastructure publish can be refused

Both environments are serialised and pushed as fast-forwards, so the workflow records the
deployment branch it is about to extend and rejects the publish if another publisher moved it in
the meantime. A live publish also rechecks the staging marker, which catches a preview that Jenkins
or someone else replaced, including a change made while the live build was running. In all these
cases you get a failure in the card, not a half-published site: rebuild staging and publish again.
