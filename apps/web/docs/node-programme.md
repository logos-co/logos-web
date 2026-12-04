# Logos Node Programme

The [`/node-programme` page](../app/[locale]/node-programme/page.tsx) reads its signup, Basecamp links and FAQ copy from [`content/pages/en/node-programme.json`](../../../content/pages/en/node-programme.json).

The page has a responsive photo hero, a Basecamp product screenshot, an email-only update form, a Discord link, Basecamp installation links and eight FAQ accordions. All answers start collapsed. Opening another question closes the previous answer. FAQ buttons support Enter and Space, expose their expanded state and keep closed answer links out of the tab order. Question rows keep the same height and title position in both states. Answers expand downwards and fade over 280ms using the shared ease-out curve. Reduced motion disables these transitions, including preference changes while the page is open. The site header and footer remain shared.

The form subscribes to the Node Programme Sign-ups newsletter with `Source: Node programme` in the note. Which transport it uses depends on build-time env vars:

- With `NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL` set to the full [logos-web-api endpoint](../../api/docs/architecture.md#node-programme-signup), the form runs invisible hCaptcha with `NEXT_PUBLIC_HCAPTCHA_SITEKEY` and posts the email and token there. The signup only succeeds when the endpoint answers `{ "success": true }`.
- Without it, the form calls the [shared newsletter signup](../lib/newsletter-signup.ts) with no captcha. That helper posts to the logos-web-api endpoint in `NEXT_PUBLIC_NEWSLETTER_SIGNUP_API_URL` when it is set, and to admin-acid otherwise.

After signup, the form displays "Thank you for signing up. Join the #node-operators channel." and links the channel name to the shared Logos Discord invite.

Basecamp installation reuses the platform download resolver. The displayed Basecamp version comes from the release snapshot refreshed during each build. The testnet version and FAQ dates remain editorial content: update them when a release or roadmap change is confirmed. Do not publish internal release reminders as page copy.

FAQ links include the roadmap, node requirements, Discord invite and the choose-your-path and node-operators channels. The general testnet FAQ link opens the existing `/testnet-faqs` page.

The former [`/logos-node-referral-programme` URL](../app/[locale]/logos-node-referral-programme/page.tsx) redirects to `/node-programme` and preserves the query and fragment. It is no longer listed in the sitemap. The signup form keeps the `#node-programme-signup` anchor. The page uses the full viewport width with 12px outer gutters, including on 4K displays.

CTA feedback matches the Railgun case study: a 3px arrow movement over 200ms, 140ms colour feedback and a 0.97 press scale over 90ms. The page reuses the shared case study content reveals. Reduced-motion preferences disable the movement and reveals, including preference changes while the page is open.

The hero uses static AVIF and WebP sources at 640, 960, 1440 and 1920px, with eager high-priority loading. The browser selects the source for its viewport and pixel density. The Basecamp screenshot loads lazily, sits beside the copy on desktop and stacks below it on mobile and tablet.
