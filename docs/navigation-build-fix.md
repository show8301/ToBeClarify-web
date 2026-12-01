# Client navigation build compatibility

Investigation: 2026-12-02. Base: `origin/dev` at `28c3ff9`.

## Observed failure

With the locked Vinext 1.0.0-beta.2, Vite 8.0.13 and Rolldown 1.0.1,
the unmodified production build succeeds but `next/link` navigation fails.
The generated Link chunk dynamically imports the browser entry and reads
`navigateClientSide` and the prefetch helpers by their original names. That
entry exports neither the expected namespace nor those original names.
The click handler has already prevented normal document navigation, so the
result is `TypeError: ... is not a function` and no page change.

Both home-page staff links reproduced the error in production. Directly
opening `/staff` worked. The footer's existing document-navigation fallback
also worked. A fresh local build reproduced the broken import/export pair,
so clearing CDN cache alone is not a repair.

## Isolating the cause

An in-memory Vite build reproduces the defect without React, page components,
CSS, API calls or music. Use virtual modules with this dependency graph:

```text
entry --static--> navigation
entry --dynamic--> link
link  --dynamic--> navigation
```

The entry calls a named navigation export and exposes a loader for Link.
Link exports a function that destructures another named export from
`await import("navigation")`. With the installed bundler, navigation can be
folded into the entry while the dynamic import still expects its original
namespace. The expected export disappears from the generated entry.
This isolates a bundler compatibility defect, not a staff-page API failure.

## Scoped workaround

`vite.config.ts` emits the resolved `next/navigation` module as a client-build
chunk with `preserveSignature: "strict"`. This asks the bundler to preserve
that module's public namespace. No hashed paths or internal function bodies
are copied. The plugin fails the build if navigation cannot be resolved.

The workaround does not change package versions, global entry-signature
settings, server builds, development mode, application routes, Link props,
page transitions, history behavior, music state or transaction logic. It
does change the client chunk graph, so build success alone is insufficient.

Do not replace all links with document navigation: that would hide this
failure while unnecessarily resetting application and audio state.
Re-evaluate this workaround when upgrading Vinext/Vite/Rolldown; remove it
only after the unmodified production build preserves the dynamic namespace
and the affected navigation checks pass.

## Local verification

- Standard `npm run build`, typecheck, config ESLint and diff checks passed.
- Parsed the emitted navigation chunk's ESM exports: all 11 names used by
  Link navigation/prefetch were present.
- Browser: home main CTA and bottom staff CTA, staff detail/return, header
  home navigation, browser back/forward, and menu navigation to `/menu` worked.
- No browser console errors were captured during those checks.
- BGM was started, remained in playing state across the checked routes,
  and was paused after checking. This was not an audio continuity measurement.
- Anonymous local `/api/admin/auth/me` returned 401 through the Web proxy.
- No real orders, payments, administrative mutations or database writes
  were performed. Authenticated admin workflows, real ordering, iOS Safari
  and full cross-browser coverage remain unverified.

This record is a local verification report, not authorization to publish.
Use the normal dev-first release and user-confirmed main promotion flow.
