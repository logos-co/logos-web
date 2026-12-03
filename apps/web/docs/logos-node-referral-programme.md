# Logos Node Referral Programme

The temporary [`/logos-node-referral-programme` page](../app/[locale]/logos-node-referral-programme/page.tsx) reads its signup, Basecamp preparation links and FAQ copy from [`content/pages/en/logos-node-referral-programme.json`](../../../content/pages/en/logos-node-referral-programme.json).

The page has a responsive photo hero, a Basecamp product screenshot, an email-only update form, a Discord link, Basecamp installation links and eight FAQ accordions. All answers start collapsed. Opening another question closes the previous answer. FAQ buttons support Enter and Space, expose their expanded state and keep closed answer links out of the tab order. Question rows keep the same height and title position in both states. Answers expand downwards and fade over 280ms using the shared ease-out curve. Reduced motion disables these transitions, including preference changes while the page is open. The site header and footer remain shared.

The form subscribes to the Node Programme Sign-ups newsletter through the [admin-acid signup endpoint](../lib/newsletter-signup.ts), with `Source: Node programme` in the note. After admin-acid confirms the signup, the form displays "Thank you for signing up. Join the #node-operators channel." and links the channel name to the shared Logos Discord invite. It does not create referral links, track invites or calculate rewards. Email validation, pending, success and retry states are handled by the form.

When the admin-acid proxy requires a login, set `NEXT_PUBLIC_NODE_PROGRAMME_SIGNUP_API_URL` to the complete [logos-web-api signup endpoint](../../api/docs/architecture.md#node-programme-signup). The form uses the existing `NEXT_PUBLIC_HCAPTCHA_SITEKEY` for invisible verification and shows the Discord invite after the API confirms the signup.

Basecamp installation reuses the platform download resolver. The displayed Basecamp version comes from the release snapshot refreshed during each build. The testnet version and FAQ dates remain editorial content: update them when a release or roadmap change is confirmed. Do not publish internal release reminders as page copy.

FAQ links include the roadmap, node requirements, Discord invite and the choose-your-path and node-operators channels. The general testnet FAQ link opens the existing `/testnet-faqs` page.

This is a standalone page. The existing `/node-programme` route, content and signup form are unchanged. The page uses the full viewport width with 12px outer gutters, including on 4K displays.

CTA feedback matches the Railgun case study: a 3px arrow movement over 200ms, 140ms colour feedback and a 0.97 press scale over 90ms. The page reuses the shared case study content reveals. Reduced-motion preferences disable the movement and reveals, including preference changes while the page is open.

The hero uses static AVIF and WebP sources at 640, 960, 1440 and 1920px, with eager high-priority loading. The browser selects the source for its viewport and pixel density. The Basecamp screenshot loads lazily, sits beside the copy on desktop and stacks below it on mobile and tablet.
