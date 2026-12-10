# packages/media

Rules for agents working in `packages/media` (`@repo/media`). The root `AGENTS.md` also applies.

## Rules

- Never import from an app. Copy, routes, links, the image source and the forum loader come from the caller, through props or `MediaRendererProvider`.
- Copy is plain strings passed as props. Client components can only receive serialisable props from server components, so functions go in `MediaRenderer`, never in props crossing a `'use client'` boundary.
- Keep markup identical to what `apps/web` serves; any change shows on logos.co and in the CMS preview at once.
- Keep `'use client'` on the modules that have it.
- Tests sit in `__tests__/` beside the code and run with Vitest.
