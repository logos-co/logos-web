# Publishing articles and the site

Editors publish articles in Strapi and then push the site live from the Payload dashboard, without
touching Jenkins. This page covers the two dashboard buttons, the workflow behind them, the
reservation that stops two publishes from running at once and the checks on merging content PRs.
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

To preview the site, use **Build staging** on the dashboard. It builds from `develop` and
fast-forwards `deploy-develop`. **View staging** opens dev.logos.co.

To deploy the site, select **Publish live** and confirm in the dialog. A live publish can run
without a staging build. It builds from `master` with the media published at the start of that
build. **View live** opens logos.co.

The cards show when a build is in progress, when a build has failed or when publishing is
unavailable.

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
but only the CMS workflow creates, edits or deletes them.

## What the buttons need before they work

- The workflow merged to `develop` and the current CMS code deployed.
- The CMS GitHub App with **Contents: read and write**, **Pull requests: read and write**,
  **Metadata: read** and **Actions: read**. Accept any installation permission update after
  changing them. The dispatch itself uses Contents, and the build status uses Actions.
- The `STRAPI_API_KEY` and `SIMPLECAST_ACCESS_TOKEN` repository secrets for both environments.
  The App ID goes in the `SITE_PUBLISH_APP_ID` repository variable and a private key
  for that App in the `SITE_PUBLISH_APP_PRIVATE_KEY` secret. No Vault or CMS host variables are
  involved.
- The CMS App on the push allowlist of `deploy-master`, next to `status-im-auto` and every other
  entry branch protection already has. The workflow's own `GITHUB_TOKEN` cannot push there.
- Both existing site push webhooks and the site's Git synchronisation left enabled. After the push,
  the workflow polls `site-publish.json` on the deployed site and only reports success once that
  marker shows the new build.

The workflow creates a short-lived installation token just before publishing and revokes it when
the job ends. Jenkins code deployments are a separate path and keep working as before.

## Media snapshots

Each build captures the published media once from Strapi and Simplecast. The snapshot keeps
the pages and feeds consistent during the build. It stays outside the public export. Each
environment builds the calendar from the snapshot committed to its source branch.

## One publish at a time

The workflow runs in a single `site-publish` concurrency group, and the CMS adds a second guard: a
row in `payload.site_publish_reservations` with a unique `key` of `site`, inserted in Postgres, which
serialises the two environments across all CMS replicas. The row stays until GitHub Actions reports
a newer run, so a request whose response got lost keeps its reservation rather than inviting a
retry that GitHub may have already accepted. A dispatch the CMS can see was rejected releases it
straight away.

Reservations never expire. If a request was interrupted and no run ever appeared, check that no
site publish workflow is pending or running before deleting the row by hand. Apply the reservation
migration before enabling the buttons.

## Why a publish can still be refused

Both environments are serialised and pushed as fast-forwards, so the workflow records the
deployment branch it is about to extend and rejects the publish if another publisher moved it in
the meantime. Start a new build if this happens.
