# Logos Node Programme

The [`/node-programme` page](../app/[locale]/node-programme/page.tsx) reads its signup, Basecamp links and FAQ copy from [`content/pages/en/node-programme.json`](../../../content/pages/en/node-programme.json).

The page has a responsive photo hero, a Basecamp product screenshot, an email-only update form, a Discord link, Basecamp installation links and eight FAQ accordions. All answers start collapsed. Opening another question closes the previous answer. FAQ buttons support Enter and Space, expose their expanded state and keep closed answer links out of the tab order. Question rows keep the same height and title position in both states. Answers expand downwards and fade over 280ms using the shared ease-out curve. Reduced motion disables these transitions, including preference changes while the page is open. The site header and footer remain shared.

The form calls the [shared newsletter signup](../lib/newsletter-signup.ts), the same route the footer form uses. It posts to admin-acid's `/api/admin/newsletters/subscribe` and subscribes the email to the Node Programme Sign-ups newsletter with `Source: Node programme` in the note. The form has no hCaptcha step. Admin-acid only accepts requests from `https://logos.co` and `https://*.logos.co`, so a signup from a Vercel preview or `localhost` gets a 403 outside `next dev`. To test on a preview, replay the request body with `-H 'Origin: https://logos.co'` and expect a 2xx.

After signup, the form displays "Thank you for signing up. Join the #node-operators channel." and links the channel name to the shared Logos Discord invite.

Basecamp installation reuses the platform download resolver. The displayed Basecamp version comes from the release snapshot refreshed during each build. The testnet version and FAQ dates remain editorial content: update them when a release or roadmap change is confirmed. Do not publish internal release reminders as page copy.

FAQ links include the roadmap, node requirements, Discord invite and the choose-your-path and node-operators channels. The general testnet FAQ link opens the existing `/testnet-faqs` page.

The former [`/logos-node-referral-programme` URL](../app/[locale]/logos-node-referral-programme/page.tsx) redirects to `/node-programme` and preserves the query and fragment. It is no longer listed in the sitemap. The signup form keeps the `#node-programme-signup` anchor. The page uses the full viewport width with 12px outer gutters, including on 4K displays.

CTA feedback matches the Railgun case study: a 3px arrow movement over 200ms, 140ms colour feedback and a 0.97 press scale over 90ms. The page reuses the shared case study content reveals. Reduced-motion preferences disable the movement and reveals, including preference changes while the page is open.

The hero uses static AVIF and WebP sources at 640, 960, 1440 and 1920px, with eager high-priority loading. The browser selects the source for its viewport and pixel density. The Basecamp screenshot loads lazily, sits beside the copy on desktop and stacks below it on mobile and tablet.
