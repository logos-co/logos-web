# blog.logos.co redirect map

blog.logos.co is moving to logos.co/media. The redirects live in Cloudflare, in the `logos.co` zone's dynamic redirect ruleset in [status-im/infra-sites](https://github.com/status-im/infra-sites/blob/master/redirects.tf). logos.co is served by nginx, so a `_redirects` file in this repo would do nothing. Inside the site, [`packages/media/src/content/media-links.ts`](../packages/media/src/content/media-links.ts) rewrites links to old blog URLs in CMS content to their new /media path.

The table below is the target: every rule is a 301 that keeps the query string, and rules run top to bottom with the first match winning. The ruleset deployed on 23 October 2026 (status-im/infra-sites `d407f2fd`) does not match it yet. It covers articles, episodes, `/calendar` and the catch-all, but answers 302, sends `/calendar` to `/media/calendar` instead of `/logos-broadcast-network`, and has no rules for the feeds, `/security`, `/privacy-policy` or `/terms`, so those land on `/media` for now.

## Where each old URL goes

| Old URL on blog.logos.co                                      | New URL                                         | Why                                                                               |
| ------------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------- |
| `/article/<slug>`, `/article/<slug>/id/<n>`                   | `https://logos.co/media/article/<slug>`         | Same article, new home                                                            |
| `/podcasts/<show>/<slug>`                                     | `https://logos.co/media/podcasts/<show>/<slug>` | Same episode, new home                                                            |
| `/rss/<feed>.xml`, `/rss.xml`, `/atom.xml`, `/atom_page2.xml` | Same path on logos.co                           | The build writes these feeds with the legacy guids, so subscribers see no repeats |
| `/security`, `/privacy-policy`                                | Same path on logos.co                           | These pages already exist on logos.co                                             |
| `/terms`                                                      | `https://logos.co/terms-and-conditions`         | logos.co has no `/terms`, it answers with the not found page                      |
| `/podcasts`, `/podcasts/<show>`                               | `https://logos.co/media/podcasts`               | The podcast listing replaces the old index and show listings                      |
| `/calendar`                                                   | `https://logos.co/logos-broadcast-network`      | That page shows the same events calendar                                          |
| `/preview/*`, `/id/*`                                         | `https://logos.co/media`                        | Draft previews have no public page; editors preview in the CMS now                |
| `/`, `/search`, `/about`, and any other path                  | `https://logos.co/media`                        | The media landing replaces the blog home, search and about page                   |

## What logos.co needs from the old blog

Nothing. The media pages, the article cards across the site and the media search (a static index written at build time) are built from `content/press/**` and the uploads in `apps/web/public/cms/uploads/`, edited in the CMS ([apps/cms/docs/press.md](../apps/cms/docs/press.md)). No build reads a remote press CMS. Production podcast pages still read audio data from Simplecast with `SIMPLECAST_ACCESS_TOKEN`; see [Deployment](deployment.md#static-site-appsweb).

## Nothing is held back

The old blog used to serve `/preview/*` and `/id/*` draft previews for editors, with their `/_next/*` assets. Editors now preview drafts in the CMS, so those paths redirect like any other page. Public article URLs of the form `/article/<slug>/id/<n>` match the article rule first and go to `/media/article/<slug>`. A preview link was never public and named a draft that may not exist on logos.co, so it goes to the media landing rather than guessing an article URL. Asset paths, `robots.txt` and `sitemap.xml` fall through to the catch-all too; the old sitemap is no longer needed once the article URLs answer with a redirect. With every path redirected, the old blog and its CMS no longer need hosting.

## After the switch

`curl -sI https://blog.logos.co/article/june-2026` should answer 301 to (302 while the `d407f2fd` ruleset is live) `https://logos.co/media/article/june-2026`, and that page should answer 200 with a self canonical.

Search Console's Change of Address tool only handles whole-site moves, so it does not apply to a subdomain moving into a path. Instead, confirm logos.co/sitemap.xml lists the /media pages and watch the blog.logos.co URLs move to "Page with redirect" in the page indexing report.

## Listing URLs on logos.co

The canonical listing pages are `/media/articles` and `/media/podcasts`. The site also builds static redirect pages for `/articles`, `/podcast`, `/podcasts` and `/podcasts/<show>`, so existing links still reach the listings. These use JavaScript and a zero-delay meta refresh with a canonical pointing at the new listing; they do not return an HTTP 301.

Once the new listings are live, add HTTP 301 redirects in the logos.co Cloudflare ruleset or nginx configuration, matching optional trailing slashes and preserving query strings:

| Old URL            | New URL           |
| ------------------ | ----------------- |
| `/articles`        | `/media/articles` |
| `/podcast`         | `/media/podcasts` |
| `/podcasts`        | `/media/podcasts` |
| `/podcasts/<show>` | `/media/podcasts` |

These infrastructure rules are managed outside this repository. Leave article and episode detail URLs unchanged.

## Nomos and Codex

The 41 public Nomos articles and 46 public Codex articles captured on 26 November 2026 were imported into the old press CMS and are now press files in `content/press/articles/`, with their 255 images and one PDF in `apps/web/public/cms/uploads/`. Article fragments and footnotes use the header offset in [the media styles](../packages/media/src/media-detail.css), keeping the target visible below the navigation. Temporary migration scripts, source files and asset directories are no longer site inputs.

After verifying the production destinations, configure the old hosts to redirect `/<slug>` to `https://logos.co/media/article/<slug>` for the captured article map, preserving query strings. Redirect each blog home to `https://logos.co/media/articles`. Retain the external source capture, asset backup, import receipt and redirect map until the infrastructure redirects have been verified.
