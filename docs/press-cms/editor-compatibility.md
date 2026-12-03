# Press records and rich-text editing

This is what the [Payload collections](../../apps/cms/src/collections) must let editors create and change, and what the [media pages](../../apps/web/lib/blog-content.ts) must still show after import.

## Records to carry over

Strapi stores articles and episodes as two types of post. Give editors a clear entry point for each and use the same fields wherever they overlap.

| Existing record | What must survive an edit in Payload |
| --- | --- |
| [Article 276][article] | Title, subtitle, slug, publish date, draft or published state, featured flag, summary, body and credits. Keep ordered bylines, tags, related posts, forum topic ID, cover and social sharing image. Preserve Markdown, uploaded HTML and the order of content blocks. |
| [Episode 26][episode] | All shared post fields, plus the show, episode number and ordered listening links. Keep each channel and its URL, including older Google Podcasts links. Other channel values are Spotify, Youtube, Simplecast and Apple Podcasts. Preserve the show and episode slugs used in the public URL. |
| [Podcast shows][shows] | Name, slug, logo, rich-text description, hosts and their order. Choosing a show on an episode must also put that episode in the show's episode list. Preserve each show's publication state. |
| [Tags][tags] | Name and links to every tagged post. Renaming a tag must update its label on existing stories and episodes. |
| [Authors][authors] | Name, optional email and avatar. Bylines and show hosts must refer to the same author record. Keep the email in the CMS and out of public exports. |

Import by source collection and ID so two people with the same name stay distinct. Create records first, then connect their relationships. Report missing targets and duplicate public paths before accepting an import. Keep the original publish date when an editor corrects an old story. Tags and authors have no separate publish state in Strapi.

## The writing experience

Use one WYSIWYG field for article and episode **Summary**, **Body** and **Credits**, show descriptions and rich-text blocks. The current editor saves HTML. Start with a Payload field that can open and save that HTML, connect its image picker to the new media library, and use the [site renderer](../../apps/web/docs/media-interactive-embeds.md) for preview. Prove an edit survives a save and reopen before choosing the editor for the full archive.

| Editor action | What to check after reopening a draft |
| --- | --- |
| Write and format | Switch between a paragraph and headings 1 to 4. Apply bold, italic and a block quote. Create bulleted and numbered lists, indent and outdent items, undo and redo. Check word and character counts. |
| Link and embed | Add, edit and remove a link. Preserve link text, destinations and in-page anchors. Insert a media URL and check playback for supported embeds in preview and on staging. |
| Insert an image | Choose or upload an asset. Preserve its alt text, width, height and optional figure caption when editing nearby text. |
| Edit a table or code block | Insert a table, change rows and columns, and retain headings, merged cells, column widths and captions. Pick a code language and preserve whitespace and literal angle brackets. |
| Add a footnote | The paragraph-mark button inserts a footnote. Keep its ID, formatted note text and reference together. Insert another note earlier, check the numbering, then remove it and follow the original reference in preview. |

Keep ordered rich-text, code and interactive blocks editable alongside the body. Preserve both interactive formats: a full HTML document or separate HTML, CSS and JavaScript, with the title and height. Use the existing sandbox for interactive content. Keep the original authoring HTML available through import and review so a field the new editor cannot read is reported before saving could discard it.

## Before the press team switches

1. Import copies of article 276, episode 26 and their linked records into a test environment. Run the import twice. Compare counts, slugs, field values, publication states and relationships with Strapi.
2. Open the November article and the Ben Wizner episode. Save each without changes, then edit one paragraph, reopen and compare the rest of the document. Exercise every toolbar action above on scratch copies, including in summary and credits. Check the saved structure as well as the rendered result.
3. Rename a test author and tag, change a show's description and move an episode between shows. Check the bylines, tags, host list, show membership and listening links after reopening. Restore the original show and verify the original episode URL.
4. Preview both posts as an editor, build staging and compare their layout, cards, footnotes and episode player with the original. A private draft must stay out of the production pages, search and feeds. Any lost formatting, broken relationship or content that can be read but cannot be edited blocks the switch.

[article]: https://cms-press.logos.co/admin/content-manager/collectionType/api::post.post/276
[episode]: https://cms-press.logos.co/admin/content-manager/collectionType/api::post.post/26
[shows]: https://cms-press.logos.co/admin/content-manager/collectionType/api::podcast-show.podcast-show?page=1&pageSize=10&sort=name:ASC
[tags]: https://cms-press.logos.co/admin/content-manager/collectionType/api::tag.tag?page=1&pageSize=10&sort=name:ASC
[authors]: https://cms-press.logos.co/admin/content-manager/collectionType/api::author.author?page=1&pageSize=10&sort=name:ASC
