# Media content presentation

Build-time [HTML preparation](../lib/media-html.ts) and the [media stylesheet](../app/[locale]/media/media-detail.css) present migrated articles and podcast content without relying on retired blog servers.

## Mathematics

[The mathematics transform](../lib/media-math.ts) renders `\(...\)` and `\[...\]` notation with KaTeX after sanitisation. It leaves inline and fenced code unchanged. The output includes accessible MathML and the original TeX annotation. When a prepared snapshot is processed again, its annotation is recovered before sanitisation and rendered afresh. Untrusted TeX cannot enable HTML, external images or unsafe links.

The [media layout](../app/[locale]/media/layout.tsx) imports KaTeX's stylesheet. Next.js bundles its fonts as local static assets. Rendering requires no browser mathematics script, CDN or original Nomos/Codex host. Display equations scroll inside their own container when necessary.

## Tables and references

Bare HTML tables receive a scroll container. CKEditor table figures retain their own container. Long links wrap in article and podcast summaries and references, and flex items can shrink to the mobile reading column. Code blocks retain their existing independent horizontal scroll.

## Unavailable content

Media builds replace the retired `logosnetwork` Discord invite in article and podcast links and summaries with the current Logos invite.

[The content repair transform](../lib/media-content-repairs.ts) applies the verified repairs from the December 2026 migration audit. It replaces two missing PDF destinations with the same papers at their author or publisher's working address. It removes three unavailable YouTube players and their empty wrappers, retaining surrounding prose, images and working videos. A private live-set link that includes the original playlist now opens that playlist.

Links to the 18 migrated Waku articles point to their local article, including dated legacy aliases. A link to the retired blog homepage opens the article archive. Other dead Waku links retain their text without a hyperlink; they are not redirected to unrelated content. Their original URLs and Markdown remain in the source CMS. Restore a link only after finding and verifying the same source at a working address.

These transforms change the rendered site and do not write to the external CMS. Check all published posts, original formula annotations, code samples, images, links and mobile layouts when changing the transforms.
