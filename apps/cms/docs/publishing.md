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
   GitHub App.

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

## Record states and record buttons

Every content record page shows its state: **Draft**, **On staging** or **Live**, plus **Unpublished
changes** while an open content PR holds edits that are not on staging. Press articles, episodes and
shows read it from `GET /api/press-publish?collection=<slug>&id=<id>`, which compares the blob SHAs of
every file the record writes (`index.json` plus `body.html` or `transcript.html`, or the show JSON) on
the staging and production branches
and checks the CMS draft status and the open change request. Other collections, including press
authors and tags, derive it from `GET /api/content-workflow/recent-pr` (open PRs, plus
`awaitingRelease` when a merged change for the file has no `promotedAt`, and `onStaging` when the
record file exists on the staging branch) and the sync-production status: **Draft** when the file is
not on staging, **On staging** when such a change exists and staging is ahead of production.

Non-press records have **Save**, **Add to staging** (merges the open PR) and **Release to live**
(runs Sync production, admin only as before). Pages keep Payload's **Save Draft** and **Publish
changes**, with the same state and buttons beside them. Pages have no unpublish, since it never changed
the site, and the Pages list has no bulk edit, publish or unpublish. PR links, the draft PR note, the compare
link, release PR links and errors sit in a collapsed inline **Details** toggle. For an editor, **Release
to live** stays disabled and Details says only an admin can release. The collection list banner lists
open changes with an **Add to staging** button each. Non-press lists also show a **Release to live**
bar with the same admin rule; press lists (articles, episodes, shows, authors, tags) do not, and
admins release those from the Content Change Requests dashboard.

**Add to staging** sends the PR head commit you were shown, and the CMS merges that exact commit. If someone
saved a newer change since you loaded the page, the CMS asks you to refresh and review the PR again
before merging.

The Content Change Requests collection mirrors these PRs. Signed-in editors can view its records,
but only the CMS workflow creates, edits or deletes them. Each record also keeps the audit trail:
`mergedBy` and `mergedAt` when the CMS merges it, `promotedBy` and `promotedAt` when a CMS
fast-forward (content-only or an approved release PR) takes it to `master`, and `publishedBy` and
`publishedAt` when a live publish follows that promotion. A push to `master` made outside the CMS is
not recorded there.

## Publishing a press record

Press articles, episodes and shows can go all the way to the site from their record page, without
the dashboard. Editors get two buttons in the sidebar, **Publish to production** and **Retract from
production**, which run the live publish and the live retraction below (on a CMS where live
publishing is off they become **Publish to staging** and **Retract from staging**). Admins get **Publish to staging**, **Publish to live**, **Retract from staging** and
**Retract from live**. The API accepts every target from any signed-in user; the button set is a UI
choice. The CMS merges its own PR, as **Add to staging** already does. These records have no Merge, Sync production or
header publish button. The editor workflow is in [press.md](press.md#publishing-from-the-record).

The buttons call `POST /api/press-publish` with `collection`, `id`, `target` (`staging` or `live`)
and `action` (`publish` or `retract`), a same-origin JSON request like the other buttons
([`publish-record.ts`](../src/services/press-publish/publish-record.ts)). The route reuses the
existing services and stops at the first step that fails:

1. Retract only: if the record is published, it moves it back to draft. Moving a published
   press record back to draft opens a PR that deletes all of its files.
2. Publish only, when the record links authors (article and episode `authors`, show `hosts`) or
   tags: for each linked list with an open CMS change on `content/press/authors/en.json` or
   `content/press/tags/en.json`, it merges that change through the same **Add to staging** path, pinned to its
   saved head SHA and with `mergedBy` set. If GitHub or the merge checks refuse one (the PR moved,
   conflicts, or is not content only), it stops before touching the record and asks for an admin to
   review that change; it never merges around the checks. It then reads each list on the staging
   branch and stops, naming the slugs, if one the record uses is missing. The step is `relations`,
   skipped when nothing is open and absent when the record links no authors or tags.
3. It merges the record's open content PR into the PR base branch through the **Add to staging** path, which
   sets `mergedBy`. With no open PR it skips the merge.
4. It reads the staging branch: a published record must have its `index.json` there, a retracted one
   must have none of its files. Otherwise it stops and says why.
5. Staging: it requests a staging build through the site publish service and stops there.
6. Live: it runs **Sync production** (setting `promotedBy` when `master` moves), checks the files
   (and, on publish, the linked author and tag slugs) on the production branch the same way,
   requests a live build (setting `publishedBy`) and posts to Discord when `PRESS_DISCORD_WEBHOOK_URL`
   is set. A live publish does not request a staging build, because a running build blocks the next
   request in Vercel mode.

Live publish and live retraction follow the dashboard's instance rule: they are refused, and the
buttons disabled, wherever `isProductionActionsAllowed` says no (Vercel and `dev-`/`staging-` hosts
unless `CMS_ALLOW_PRODUCTION=true`). They do not need the admin role, but an editor who is not an
admin can only move `master` when everything `master` lacks is this record's files, its old directory
after a slug or show change (from `resource-renames`), CMS uploads, and on publish the authors or
tags list when the record links that list; otherwise the route stops and
asks for an admin's Sync production. The fast-forward is pinned to the `develop` commit that check
read, even when `master` already matched `develop`. Admins get the full Sync production, as on the dashboard.

Steps that are already done are skipped, so after a failure the editor clicks the same button again.
A release PR stops the live publish with the same message as Sync production.
Publishing live from a record is refused in infrastructure mode, which needs a reviewed staging
build; use the dashboard there.

For local runs, `SITE_PUBLISH_DISPATCH_STUB=true` simulates the build instead of requesting it (see
[environment.md](environment.md#press-publishing)): the CMS records a finished, successful run in
memory and reads build history from those runs instead of GitHub Actions, so reservations confirm
at once and the dashboard cards show the simulated run. It needs no Actions permission.

## Promoting `develop` to `master`

The live build runs from `master`, so merged content has to reach `master` first. `master` and
`develop` must share the same history, so `master` only ever moves by fast-forward to a `develop`
commit; squash and rebase merges would give it new SHAs. **Sync production** on the Content Change
Requests list works like this:

1. When the whole `master...develop` diff passes the same content-only check as a content PR merge,
   the CMS App fast-forwards `master` to the `develop` commit it checked, whether or not a release
   PR is open. A content-only diff cannot sit on top of a code release still under review.
2. Otherwise, or when that fast-forward fails, the CMS looks for an open `develop` to `master`
   release PR. It counts only a PR opened by the CMS App or by someone with write access (owner,
   member or collaborator): anyone who can read the public repo can open one, and GitHub allows only
   one open PR per branch pair. If someone else opened it, the CMS reports `release-pr-blocked`,
   even when that PR is approved, and moves nothing. The editor sees "The changes include more than
   content, and an open develop to master PR that the CMS did not open blocks the release. Ask a
   maintainer to close it, then click Sync production again."
3. The CMS releases a trusted release PR once it is approved: some reviewer with write access has a
   latest review that approves the PR's current head, and no reviewer with write access has a
   latest review that requests changes. Reviews from accounts without write access are ignored,
   because anyone can review a public repo. Right before the update it checks that `develop` still
   points at that head and that `master` is an ancestor of it, then fast-forwards `master` to the
   head, never with force. GitHub marks the PR as merged on its own once its commits are reachable
   from `master` (see
   [indirect merges](https://docs.github.com/en/pull-requests/reference/pull-request-merges#indirect-merges)).
   Until then, or when `develop` has moved past the approved commit, the CMS links to the PR and
   says it is waiting for review. It never opens a second one.
4. With no open release PR, the CMS opens one and links to it. A maintainer reviews it on GitHub,
   and an administrator clicks Sync production again after the approval.

The response's `promotion.kind` says which path ran: `fast-forward`, `release-pr` (just opened),
`release-pr-pending`, `release-pr-blocked`, `release-pr-fast-forward` or `release-pr-refused`.
When GitHub refuses a fast-forward, the CMS logs GitHub's error and never falls back to a merge. A
refused content-only fast-forward moves on to the release PR steps above, so it ends as
`release-pr-blocked`, `release-pr-pending` or a newly opened `release-pr`. A refused fast-forward of
an approved, trusted release PR reports `release-pr-refused` and tells the editor to ask an admin to
enable content promotion. A refused fast-forward usually means the branch rules below have changed.

The request has to come from the CMS admin itself: a same-origin JSON `POST`, like **Add to staging** and the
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

## Build request reservations

Every build request, from the dashboard or from a press record, first takes a row in
`payload.site_publish_reservations` ([`reservations.ts`](../src/services/site-publish/reservations.ts)).
There is one row per environment (`key` is `dev` or `production`), inserted in Postgres, so two
requests for the same environment never both reach GitHub, across all CMS replicas. In Vercel mode a
pending staging request does not hold up a live one; in infrastructure mode a pending request for
either environment blocks both, and a request that finds the other environment reserved gives up.
The infrastructure workflow also runs in a single `site-publish` concurrency group.

The row stays until GitHub Actions reports a newer run for that environment, so a request whose
response got lost keeps its reservation rather than inviting a retry that GitHub may have already
accepted. A dispatch the CMS can see was rejected releases it straight away. While a row is held the
card says a build request is awaiting confirmation.

Each row expires 10 minutes after it was taken. A dispatch GitHub accepted shows up as a queued run
within seconds, so a row that old belongs to a request that never started, and the next request takes
it over. Nobody has to delete rows by hand; if a build seems lost, wait out the 10 minutes and check
the Actions tab before you retry.

## Why an infrastructure publish can be refused

Both environments are serialised and pushed as fast-forwards, so the workflow records the
deployment branch it is about to extend and rejects the publish if another publisher moved it in
the meantime. A live publish also rechecks the staging marker, which catches a preview that Jenkins
or someone else replaced, including a change made while the live build was running. In all these
cases you get a failure in the card, not a half-published site: rebuild staging and publish again.
