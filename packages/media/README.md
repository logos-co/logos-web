# @repo/media

The article and episode renderer behind `/media/article/<slug>` and `/media/podcasts/<show>/<slug>` in `apps/web`, packaged so the CMS preview can render the same markup. A private workspace package that ships TypeScript source; nothing is published.

## Entry points

`@repo/media` holds the React components:

- `ArticleDetailPage` and `PodcastDetailPage`, each taking the post, its copy (`ArticleDetailCopy`, `PodcastDetailCopy`), the breadcrumbs, the canonical URL and an optional `resolveImages` (`MediaImageResolver`) applied to the post before render. `ArticleDetailPage` also takes `hideDuplicateHero` for articles whose body repeats the cover and summary.
- `MediaRendererProvider`, which every page using the components must sit inside. Its `MediaRenderer` value carries the `Link` component, the `MediaRoutes`, the forum URL and an optional `refreshDiscussion` loader for live forum replies.
- `PodcastPlayerProvider`, the site-wide player, and `MediaRichContent` and `MediaImage` for other callers.

`@repo/media/content` holds the post types (`BlogArticleDetail`, `BlogPodcastDetail` and the types they use) and the pure helpers: anchors, embeds, link preparation (`prepareCmsLinks`), interactive embeds and `stripBlogHtml`. It also holds the HTML normalisation both apps run on a post body before render: `normaliseMediaArticleHtml` (heading ids and the table of contents, footnotes, YouTube oEmbeds), `estimateReadingTime`, `normaliseSummaryHtml`, and `createMediaHtmlSanitiser`, which sanitises every HTML field of a post, repairs known dead links, renders maths and highlights code. The sanitiser takes the caller's `MediaRoutes` and the slugs of the Waku posts migrated to logos.co.

`@repo/media/media-detail.css` is the stylesheet. The caller imports it and adds `packages/media/src` to its Tailwind `@source` list.

The components read no translations, routes or image manifest of their own; the caller passes them in. In `apps/web` that is [`components/media-renderer-provider.tsx`](../../apps/web/components/media-renderer-provider.tsx) and the two detail `page.tsx` files.

## Commands

    pnpm --filter @repo/media lint
    pnpm --filter @repo/media check-types
    pnpm --filter @repo/media test
