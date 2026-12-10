# Gateway case study

The [Gateway route](../app/[locale]/case-studies/gateway/page.tsx) renders the responsive atomic swaps case study at `/case-studies/gateway`.

Each chapter has its own component and reads the [Gateway page copy](../../../content/pages/en/case-studies-gateway.json). The copy preserves desktop and mobile text and the rendered line breaks from the [desktop](https://www.figma.com/design/MALNxrjLTCy0TA9vaWEwBs/Logos-Designs?node-id=4648-16948) and [mobile](https://www.figma.com/design/MALNxrjLTCy0TA9vaWEwBs/Logos-Designs?node-id=4666-17134) frames. The reference breaks apply close to 1440px and 393px. The cover keeps its three desktop lines on wider screens. Elsewhere the text wraps to fit.

The page uses the [shared site shell](../components/site-shell.tsx) for navigation and the footer, and the [shared case study motion](../components/case-study-motion.tsx) for the cover, stat counts and section entrances. The six swap tabs support click, tap and arrow keys. The narrow comparison uses native horizontal scrolling and starts with the Gateway card.

The intro uses the Maker Desk screenshot (`maker-desk.png`), capped at the 1440px desktop design width, as the Basecamp demo visual. The page and shared footer use the Gateway palette.

The cover uses the white Gateway lockup supplied in the [Gateway brand assets](https://drive.google.com/drive/folders/1sLOacDJNhf2UjRHvxTq-gzALad5QX4RH). The Try atomic swaps card opens the v0.4.1 README at the [local setup guide](https://github.com/gateway-fm/lez-atomic-swaps/blob/v0.4.1/README.md#run-the-product-locally).

The route is marked `noindex` and stays out of the [sitemap](../app/sitemap.ts) during review.
