# Gateway case study

The [Gateway route](../app/[locale]/case-studies/gateway/page.tsx) renders the responsive atomic swaps case study at `/case-studies/gateway`.

Each chapter has its own component in [`_sections/`](../app/[locale]/case-studies/gateway/_sections/) and reads the [Gateway page copy](../../../content/pages/en/case-studies-gateway.json). The page renders the chapters in this order: cover, intro, apps and milestones, swap walkthrough, Bitcoin witness, stack, cryptography, comparison, PriFi, build and closing. The page throws at build time if the locale is not active or the page has no `gatewayCopy` section.

The [Gateway copy schema](../../../packages/content/src/schemas/pages/gateway.ts) validates that section. It fixes the number of items in most lists (for example seven milestones, six swap steps, five comparison approaches and four build cards), so adding or removing an item means updating the schema. Fields the schema types as responsive text accept either a plain string or an object with `desktop` and optional `mobile`, `desktopLines` and `mobileLines` values. Labels such as `cover.project` and `intro.rfpLabel` take plain strings only.

The copy preserves desktop and mobile text and the rendered line breaks from the [desktop](https://www.figma.com/design/MALNxrjLTCy0TA9vaWEwBs/Logos-Designs?node-id=4648-16948) and [mobile](https://www.figma.com/design/MALNxrjLTCy0TA9vaWEwBs/Logos-Designs?node-id=4666-17134) frames. The reference breaks apply close to 1440px and 393px. The cover keeps its three desktop lines on wider screens, and uses its mobile line breaks at 430px and below. Elsewhere the text wraps to fit. The cover title uses Rhymes Text, loaded in [`fonts.ts`](../app/[locale]/case-studies/gateway/_sections/fonts.ts) from the past-present-future font files.

The page uses the [shared site shell](../components/site-shell.tsx) for navigation and the footer, and the [shared case study motion](../components/case-study-motion.tsx) for the cover, stat counts and section entrances. The cover marks itself with `data-case-study-poster` so the motion component can find it.

The swap chapter walks through a Bitcoin-to-LEZ swap in six tabs: Agree, Lock, Lock back, Claim, Claim back and Or refund. The tabs support click, tap, arrow keys, Home and End, and a button under the panel moves to the next step and returns to the start after the last. The Agree tab uses the swap copy. The other tabs reuse the step text from the Lock, Reveal and claim and If t never appears phases in the cryptography copy. The diagram shows the BTC lockbox filled from Lock to Claim and the LEZ lockbox filled on Lock back.

The narrow comparison uses native horizontal scrolling and starts with the Gateway card. From 1100px the comparison renders as a table with the Gateway column highlighted.

The intro uses the Maker Desk screenshot (`maker-desk.png`), capped at the 1440px desktop design width, as the Basecamp demo visual. The page and shared footer use the Gateway palette. Images and diagram SVGs live in `public/images/gateway/`, and the social preview image is `og-image.jpg`.

The cover uses the white Gateway lockup supplied in the [Gateway brand assets](https://drive.google.com/drive/folders/1sLOacDJNhf2UjRHvxTq-gzALad5QX4RH).

The page links out through `ROUTES` and `EXTERNAL_URLS` in [`constants/routes.ts`](../constants/routes.ts):

| Place | Target |
| --- | --- |
| Intro and closing RFP-003 buttons | `ROUTES.atomicSwapsRfp` (`/rfp/atomic-swaps`) |
| Intro repository button | `EXTERNAL_URLS.gatewayAtomicSwapsRepository` |
| PriFi button | `ROUTES.prifi` |
| Install Basecamp card | Basecamp install link, falling back to `EXTERNAL_URLS.basecampRelease` |
| Answer an RFP card | `ROUTES.rfps` |
| Build on Logos card | `EXTERNAL_URLS.docs`, `ROUTES.rfps`, `ROUTES.lambdaPrize` |
| Try atomic swaps card | `EXTERNAL_URLS.gatewayAtomicSwapsGuide` |
| Next case study | `ROUTES.railgun` |

The Try atomic swaps card opens the v0.4.1 README at the [local setup guide](https://github.com/gateway-fm/lez-atomic-swaps/blob/v0.4.1/README.md#run-the-product-locally).

The route is marked `noindex` and stays out of the [sitemap](../app/sitemap.ts) during review.
