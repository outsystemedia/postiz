# DesignerPRO modifications to Postiz

This is a fork of [gitroomhq/postiz-app](https://github.com/gitroomhq/postiz-app),
maintained by DesignerPRO, based on upstream tag **v2.31.0** (rebased from
v2.21.10 onto v2.26.1 on 2026-12-05, merged with the v2.26.2 security
release on 2026-12-10, with v2.26.4 on 2026-12-14 and with v2.31.0 on 2026-12-23; since v2.26.2 it contains upstream commit `88505327`,
LinkedIn API version 202611). It is licensed
under the same **GNU Affero General Public License v3.0** as upstream — see
`LICENSE`, unmodified.

This file exists to satisfy AGPL-3.0's requirement (via GPLv3 §5, incorporated
by reference) to mark modified files and the dates of modification, and to
point users of the running service at this source, per AGPL-3.0 §13. DesignerPRO's
own application is a separate, private, proprietary codebase that talks to this
service exclusively over its HTTP API — no code from this repository is imported
into or linked with DesignerPRO's application.

## Why this fork exists

Postiz's official Public API (`/public/v1/*`) can list "groups" (its `Customer`
model, used to bucket social-channel integrations) but cannot create, rename,
delete one, or assign an integration to one — those operations exist only
behind Postiz's session-authenticated frontend. DesignerPRO needs real,
backend-enforced isolation of social channels per customer brand, so this fork
adds exactly those four missing operations to the Public API, reusing Postiz's
own existing internal logic wherever it already exists.

## Modified/added files

All changes below are also individually marked at the top of each file with a
`DesignerPRO addition — not upstream Postiz code` comment.

| File | Change | Date |
|---|---|---|
| `apps/backend/src/public-api/routes/v1/public.groups.controller.ts` | **New file.** Adds `POST /public/v1/groups` (create), `PUT /public/v1/groups/:id` (rename), `DELETE /public/v1/groups/:id` (soft-delete), `PUT /public/v1/integrations/:id/group` (assign) to the Public API. | 2026-07-15 |
| `apps/backend/src/public-api/routes/v1/public.groups.controller.spec.ts` | **New file.** Unit tests for the above. | 2026-07-15 |
| `apps/backend/src/public-api/public.api.module.ts` | **Modified.** One-line addition registering `PublicGroupsController` alongside the existing `PublicIntegrationsController`. | 2026-07-15 |
| `libraries/nestjs-libraries/src/database/prisma/integrations/integration.repository.ts` | **Modified.** Added `getCustomer`, `createCustomer`, `renameCustomer`, `deleteCustomer` methods. No existing methods changed. | 2026-07-15 |
| `libraries/nestjs-libraries/src/database/prisma/integrations/integration.repository.designerpro.spec.ts` | **New file.** Unit tests for the above. | 2026-07-15 |
| `libraries/nestjs-libraries/src/database/prisma/integrations/integration.service.ts` | **Modified.** Added thin service-layer wrappers for the repository methods above. No existing methods changed. | 2026-07-15 |
| `libraries/nestjs-libraries/src/temporal/temporal.module.ts` | **Modified.** Makes the orchestrator fail closed when its native Temporal worker connection cannot be created, allowing PM2 to retry instead of leaving a superficially online process with no queue pollers. | 2026-09-23 |
| `apps/orchestrator/src/health.controller.ts` | **Modified.** Requires all configured workers, including WordPress, to be initialized, running and healthy before returning HTTP 200. | 2026-09-23 |
| `apps/orchestrator/src/health.controller.spec.ts` | **New file.** Regression coverage for healthy and workerless-degraded orchestrator states. | 2026-09-23 |
| `docker-compose.designerpro.yaml` | **New file, since updated.** Staging/deployment compose file: builds the `postiz` and `temporal` images from this repo's source instead of pulling upstream's prebuilt images, uses `${VARIABLE}` placeholders for secrets instead of hardcoding them, drops the `temporal-ui`/`temporal` host port bindings and the `spotlight` debug service (not needed in this deployment). Updated (2026-07-17) to add `BIND_ON_IP=0.0.0.0` on the `temporal` service plus a real healthcheck and a `postiz` `depends_on: temporal: condition: service_healthy` — diagnosed live on staging: the deployment platform attaches every service to an extra network alongside the ones declared here, and Temporal's entrypoint non-deterministically bound to whichever network's IP its own hostname happened to resolve to first, causing intermittent connection refusals from Postiz at startup. Updated again (2026-07-18) to add `postiz` to the shared `coolify` Docker network plus explicit `traefik.docker.network`/`loadbalancer.server.port` labels — Coolify's own auto-generated Traefik labels for this service omitted both, so the HTTPS router matched and issued a valid TLS cert, but requests to the public domain hung indefinitely because Traefik could never resolve a reachable backend address (fixed live on staging, confirmed end-to-end via the public domain afterward). | 2026-07-15 / 2026-07-17 / 2026-07-18 |
| `docker-compose.designerpro.yaml` | **Modified.** Adds a container healthcheck against the orchestrator's worker-aware endpoint, so a public HTTP process with absent publication workers is exposed as degraded. | 2026-09-23 |
| `var/docker/temporal.designerpro.Dockerfile` | **New file.** Small derived image that bakes Temporal's `dynamicconfig/development-sql.yaml` in at build time, since the deployment platform used didn't reliably materialize the upstream compose file's runtime bind-mount for it. | 2026-07-15 |
| `jest.config.designerpro.ts` | **New file.** Standalone Jest config scoped to the files above — the upstream root `jest.config.ts` depends on an Nx project graph (`nx.json`/`project.json`) that isn't present in this repository as published. | 2026-07-15 |
| `jest.config.designerpro.ts` | **Modified.** Includes the orchestrator health regression test and source alias. | 2026-09-23 |
| `package.json` | **Modified.** Added a `test:designerpro-fork` script pointing at the config above. No existing scripts changed. | 2026-07-15 |
| `apps/frontend/src/app/source/route.ts` | **New file.** A `/source` route on the running service that redirects to this repository, per AGPL-3.0 §13. | 2026-07-16 |
| `apps/frontend/src/proxy.ts` | **Modified.** Added `/source` to the list of paths exempt from the auth-gate. Without this, the existing broad matcher redirected every unauthenticated request — including this one — to `/auth` before it ever reached the route above, defeating the point of offering it to network users who aren't logged in. No other behavior changed. | 2026-07-17 |
| `libraries/helpers/src/utils/sanitize.post.content.designerpro.spec.ts` | **New file.** Regression tests for safe inline-image sanitization (the sanitizer itself is unmodified upstream code since v2.26). | 2026-08-24, 2026-12-05 |
| `libraries/helpers/src/utils/strip.html.validation.designerpro.spec.ts` | **New file.** Regression test for safe inline-image preservation by the worker formatter (upstream's own `inlineImages` path since v2.26). | 2026-08-24, 2026-12-05 |
| `libraries/nestjs-libraries/src/integrations/social/wordpress.provider.ts` | **Modified.** Imports managed inline article images into the WordPress Media Library and rewrites only their HTML `src` URLs before publishing; keeps the explicitly selected cover as the featured image. | 2026-08-24 |
| `libraries/nestjs-libraries/src/integrations/social/wordpress.provider.designerpro.spec.ts` | **Modified.** Regression test covering WordPress upload and in-place rewrite of multiple inline images. | 2026-08-24 |
| `apps/backend/src/public-api/routes/v1/public.integrations.controller.ts` | **Modified.** Adds an authenticated capability handshake so DesignerPRO can reject inline-WordPress publication while an older worker is still deployed. | 2026-08-24 |
| `apps/backend/src/public-api/routes/v1/public.integrations.controller.designerpro.spec.ts` | **Modified.** Covers the inline-WordPress capability response. | 2026-08-24 |
| `Dockerfile.dev` | **Modified.** Builds the full workspace only in the builder stage, then copies a file-traced backend/orchestrator runtime plus Next's standalone frontend into the final image. This avoids exporting the root workspace's multi-gigabyte dependency tree during deployment. | 2026-08-24 |
| `package.json` | **Modified.** Pins Prisma in the workspace dependency graph so the builder and traced runtime use the same committed CLI version rather than downloading one during build or startup. | 2026-08-24 |
| `apps/frontend/next.config.js` | **Modified.** Enables Next's standalone output with the workspace root as its tracing boundary so frontend runtime files can be copied without the full monorepo dependency tree. | 2026-08-24 |
| `var/docker/trace-runtime.mjs` | **New file.** Traces the compiled backend and orchestrator dependency closure, retains Prisma's dynamically loaded client/engines, and assembles the minimal Docker runtime filesystem. | 2026-08-24 |
| `var/docker/runtime-processes.config.cjs` | **New file.** Starts backend, orchestrator and the Next standalone server directly under PM2; the `.config.cjs` suffix is required for PM2 7 to load it as an ecosystem declaration. | 2026-08-24 |
| `.github/workflows/staging-conflicts.yml`, `.github/workflows/deploy-aws.yml` | **Removed.** Upstream-only CI: one resolves upstream's `staging` branch every 10 minutes with upstream's secrets, the other deploys upstream's `main` to their AWS. Neither branch nor secret exists in this fork, so the scheduled one failed on every run. | 2026-12-06 |
| `var/docker/start-runtime.sh` | **New file.** Runs the existing Prisma schema push using the traced CLI, then launches the runtime PM2 declaration without requiring pnpm. Since 2026-12-05 the push runs without `--accept-data-loss`; since 2026-12-06 it retries with that flag only when every data-loss warning names a runtime-created `mastra_*` table (an older Mastra left `mastra_experiment_results` without the v2.26.1 unique constraint), and fails closed otherwise. | 2026-08-24, 2026-12-05, 2026-12-06 |

## Rebase onto v2.26.1 (2026-12-05)

| File | Change | Date |
|---|---|---|
| `libraries/nestjs-libraries/src/services/encryption.service.ts` | **Modified.** `decryptFields` also unwraps the fork's `secret:v1:` layer on Facebook, Instagram and Threads rows, so upstream code paths added after v2.21.10 receive plain tokens. | 2026-12-05 |
| `libraries/nestjs-libraries/src/integrations/social/meta.token.ts` | **Modified.** Adds `unwrapMetaProviderTokens`, used by the above. | 2026-12-05 |
| `libraries/nestjs-libraries/src/integrations/social/wordpress.provider.ts` | **Modified.** Opts into upstream's `inlineImages()`, sends a Postiz User-Agent, uses secure random state ids and the configurable SSRF dispatcher. | 2026-12-05 |
| `libraries/nestjs-libraries/src/integrations/social/{facebook,instagram,instagram.standalone,threads}.provider.ts` | **Modified.** DesignerPRO Meta behaviour re-applied on top of upstream's rewritten providers (approved scopes, no Business Manager page discovery, token renewal, Threads reply_control/topic_tag through the pending publish flow). | 2026-12-05 |
| `test/designerpro-jest/*` | **New files.** Jest-only stubs for ESM-only packages (`file-type`, `isomorphic-dompurify`'s jsdom). | 2026-12-05 |

## Merge of v2.26.2 (2026-12-10)

Upstream security release v2.26.2 merged into the fork. Meta scopes, redirect
URIs and the data-deletion callback are unchanged from the fork's
`504dd140` (app under Meta App Review).

| File | Change | Date |
|---|---|---|
| `apps/backend/src/public-api/routes/v1/public.integrations.controller.ts` | **Modified.** Keeps the fork's `integration:${state}` key and `{ url, state }` response, and also stores upstream's `provider:${state}` so the callback only connects the provider the URL was made for. `POST /integrations/connect` accepts upstream's `allowMultiple`. | 2026-12-10 |
| `apps/backend/src/api/routes/no.auth.integrations.controller.ts` | **Modified.** `POST /public/provider/:id/connect` takes upstream's multi-page path when `pages` is an array, otherwise keeps the fork's single-page save that publishes `connect-result:${state}`. | 2026-12-10 |
| `libraries/nestjs-libraries/src/database/prisma/integrations/integration.service.ts` | **Modified.** Keeps the fork's Page check (id and access token) and Facebook/Instagram pairing in `saveProviderPage`; adds upstream's `saveProviderPages`. | 2026-12-10 |
| `libraries/nestjs-libraries/src/integrations/social/{facebook,instagram}.provider.ts` | **Modified.** Upstream's `multiAdd = true` is left out: Facebook and Instagram keep the single-Page flow (with automatic Page/Instagram pairing) submitted to Meta App Review. LinkedIn Page and Google My Business get upstream's multi-add. | 2026-12-10 |
| `libraries/nestjs-libraries/src/chat/tools/integration.connect.tool.ts` | **Modified.** The `allowMultiple` description no longer lists Facebook and Instagram. | 2026-12-10 |
| `apps/frontend/src/components/new-launch/providers/continue-provider/{with-continue-provider,facebook/facebook.continue,instagram/instagram.continue}.tsx` | **Modified.** Keeps the fork's Meta guidance messages and links next to upstream's multi-select titles and channel quota. | 2026-12-10 |

## Merge of v2.26.4 (2026-12-14)

Upstream v2.26.4 (which includes v2.26.3) merged into the fork without
conflicts, together with the fork's own commit `910683ca`. Meta scopes,
redirect URIs, the data-deletion callback, the single-Page flow and the
Facebook/Instagram pairing are unchanged from `910683ca` (app under Meta App
Review). The rows below are the fork changes of `910683ca`, kept as they were.

| File | Change | Date |
|---|---|---|
| `libraries/nestjs-libraries/src/chat/tools/upload.file.tool.ts` | **New file.** `uploadFileTool`: uploads a file the user attached in a ChatGPT conversation (`_meta["openai/fileParams"]`) through the existing `MediaService.uploadFromUrl`. Available over MCP only. | 2026-12-11 |
| `libraries/nestjs-libraries/src/chat/tools/tool.list.ts` | **Modified.** Registers `uploadFileTool`. | 2026-12-11 |
| `libraries/nestjs-libraries/src/chat/start.mcp.ts` | **Modified.** Hides `uploadFileTool` from the Claude endpoints, which never fill `openai/fileParams`. | 2026-12-11 |
| `libraries/nestjs-libraries/src/chat/tools/{upload.from.url,upload.widget}.tool.ts` | **Modified.** Shares the upload error helper of `uploadFromUrlTool` and points the widget text at the new tool. | 2026-12-11 |

## Customer-facing texts of the connect window (2026-12-17)

DesignerPRO customers see this service only in the window that connects a
channel. Its texts and icon now say DesignerPRO. The license, the copyright
notices, the `/source` route and the rest of the upstream interface are
unchanged.

| File | Change | Date |
|---|---|---|
| `apps/frontend/src/components/new-launch/providers/continue-provider/{with-continue-provider,facebook/facebook.continue,instagram/instagram.continue}.tsx` | **Modified.** Default texts say DesignerPRO. Translation keys are kept. | 2026-12-17 |
| `libraries/react-shared-libraries/src/translation/locales/*/translation.json` | **Modified.** Values of `back_to_postiz`, `not_selectable_page_not_granted_to_postiz` and `you_did_not_grant_postiz_access_to_this_page` in the 15 locales that have them. Keys are kept. | 2026-12-17 |
| `apps/frontend/src/app/(app)/integrations/social/layout.tsx` | **Modified.** Adds a page title; without one the browser tab shows the URL. | 2026-12-17 |
| `apps/frontend/public/favicon.ico` | **Replaced** with the DesignerPRO icon. | 2026-12-17 |
| `apps/backend/src/api/routes/no.auth.integrations.controller.ts` | **Modified.** Wording of the two channel-limit errors. No logic changed. | 2026-12-17 |
| `libraries/nestjs-libraries/src/integrations/social/{facebook,threads}.provider.ts` | **Modified.** Wording of one publishing error each. No logic, scope or redirect URI changed. | 2026-12-17 |
| `test/designerpro-jest/customer.brand.designerpro.spec.ts` | **New file.** Fails if the upstream name or icon returns to these screens and errors. | 2026-12-17 |
| `jest.config.designerpro.ts` | **Modified.** Includes the test above. | 2026-12-17 |

## What is unchanged

Everything else in this repository is unmodified upstream Postiz source at
tag `v2.26.4`. In particular: no changes to Temporal workflow/activity code or
to the Prisma schema. The fork's OAuth/connect changes are limited to the rows
listed above (Meta scopes and Page selection, connect-state for the Public API).

## Getting the source

You are already looking at it. This repository's full history, including
every commit that makes up the above, is public. If you are interacting with
a deployment of this software over a network and were given a URL to a
private copy of it instead, ask the operator for a link to this repository.

## Self-serve credential channels (2026-09-08)

Added `libraries/nestjs-libraries/src/integrations/credentials/` adapters for
Bluesky, Nostr, Mastodon, Lemmy, Telegram, Discord, Dev.to and Hashnode, registered
alongside each provider's existing behavior. The public integrations controller
adds authenticated `POST /public/v1/social/:provider/credentials`; the service
and repository persist brand-scoped identities and AES-GCM credential envelopes.
No schema change or rewrite of existing integration rows is required. Telegram's
existing media sender now reads an instance bot client, retaining the global bot
for legacy connections. Sentry telemetry redacts credentials and token-bearing
URLs.

Hashnode's May 2026 removal of free API access prevents the original "no paid
API" requirement for that channel. Its current PAT flow reports the limitation.

## Merge of v2.31.0 (2026-12-23)

Upstream v2.31.0 (with v2.27.0 to v2.30.1) merged into the fork. Meta scopes,
redirect URIs, the data-deletion callback, the single-Page flow and the
Facebook/Instagram pairing are unchanged (app under Meta App Review). X keeps
OAuth 1.0a: upstream's OAuth 2.0 sign-in only runs with `X_OAUTH_VERSION=2`.
`GET /public/v1/posts` still returns every post in `posts` when no `page` is
sent; it now also returns `total` and `hasMore`.

| File | Change | Date |
|---|---|---|
| `Dockerfile.dev` | **Modified.** The fork's build and runtime stages both move to upstream's Node 22.24.0 (security release of 2026-12-09). | 2026-12-23 |
| `libraries/nestjs-libraries/src/chat/tools/integration.connect.tool.ts` | **Modified.** Keeps the fork's `allowMultiple` description without Facebook and Instagram; takes upstream's text on the failed-connect redirect. | 2026-12-23 |
| `apps/frontend/src/components/launches/continue.integration.tsx` | **Modified.** Default texts of upstream's new connect confirmation (shown when the browser that comes back from the platform did not start the connection, which is every connection started through the Public API) say DesignerPRO and no longer name the workspace. The check itself is unchanged. | 2026-12-23 |
| `apps/backend/src/api/routes/no.auth.integrations.controller.ts` | **Modified.** Facebook, Instagram, Instagram (direct login) and Threads skip upstream's new connect confirmation, so their connect flow stays as submitted to Meta App Review. Every other channel asks for it. To remove once the review is approved. | 2026-12-23 |
| `apps/backend/src/api/routes/no.auth.integrations.controller.designerpro.spec.ts` | **Modified.** The connect-result cases send `confirmed: true`; new cases cover the confirmation and the Meta exemption. | 2026-12-23 |
| `libraries/react-shared-libraries/src/translation/locales/*/translation.json` | **Modified.** Values of `connect_confirm_title` and `connect_confirm_workspace` in the 15 locales that have them, as above. Keys are kept. | 2026-12-23 |

## Page ID in the Facebook Page picker (2026-12-26)

Meta App Review rejected `pages_manage_posts` because the screencast did not
link the Page picked in the connect window to the Page the post went to. The
picker now shows each Page's ID under its name.

| File | Change | Date |
|---|---|---|
| `apps/frontend/src/components/new-launch/providers/continue-provider/facebook/facebook.continue.tsx` | **Modified.** Shows the Page ID under the Page name. No selection or save logic changed. | 2026-12-26 |

## Connect window in the DesignerPRO design system (2026-12-29)

The window that connects a channel now looks like designerpro.app (white
surfaces, hairlines, Inter, pill buttons, the DesignerPRO logo) and shows its
screens in the DesignerPRO user's language. Only appearance and texts change:
the requests, the connect logic, scopes and redirect URIs are unchanged.

The upstream screens are restyled by one stylesheet scoped to this window,
which redefines Postiz's theme variables there and matches upstream's literal
Tailwind classes one by one, so their markup is untouched and upstream merges
apply cleanly. If a merge renames a matched class, that element falls back to
the upstream look and `connect.design.designerpro.spec.ts` fails, naming the
class.

Language: the window shows its screens in the language of the `i18next`
cookie, English without one. DesignerPRO opens the window on
`/designerpro/connect-language?lng=…` first, which stores that cookie and
posts a "ready" message to the opener, then moves the window on to the
platform's sign-in itself. The page reads only `lng` and redirects nowhere.

| File | Change | Date |
|---|---|---|
| `apps/frontend/src/app/(app)/integrations/social/layout.tsx` | **Modified.** Wraps the connect screens in the scoped class, loads the stylesheet and Inter, shows the DesignerPRO logo, renders the screens only in the browser (see below). | 2026-12-29 |
| `apps/frontend/src/app/(app)/integrations/social/designerpro.connect.css` | **New file.** The scoped stylesheet. | 2026-12-29 |
| `apps/frontend/src/app/(app)/integrations/social/designerpro.client.only.tsx` | **New file.** On the server i18next does not read the language cookie, so server-rendered texts come out in English and React re-renders them, logging a hydration error. The connect screens fetch everything from the browser anyway, so they render there only, after a spinner with no text. | 2026-12-29 |
| `apps/frontend/src/app/designerpro/connect-language/{route,connect.language}.ts` | **New files.** The language page above. | 2026-12-29 |
| `apps/frontend/public/designerpro/{designerpro-logo.svg,inter-latin-400-700.woff2}` | **New files.** The DesignerPRO logo and the Inter font (SIL Open Font License). | 2026-12-29 |
| `apps/frontend/src/proxy.ts` | **Modified.** `/designerpro/` (the language page, logo and font) joins `/source` among the paths reachable without signing in. | 2026-12-29 |
| `apps/frontend/src/components/launches/continue.integration.tsx` | **Modified.** The success screen shows the translated description instead of upstream's fixed English "Channel Added" / "Channel Updated". Other messages are shown as before. | 2026-12-29 |
| `libraries/react-shared-libraries/src/translation/locales/{pt,es}/translation.json` | **Modified.** 18 keys the connect screens use but upstream had not translated (loading, success, single-channel title, YouTube, Google Business and Tumblr pickers). Added after `configure_your_channels`; no existing value changed. | 2026-12-29 |
| `test/designerpro-jest/connect.design.designerpro.spec.ts` | **New file.** Fails when a class the stylesheet matches disappears from the screens, when a rule leaks outside the window, when a connect-screen key lacks a pt or es translation, or when the language page stops validating `lng`. | 2026-12-29 |
| `test/designerpro-jest/customer.brand.designerpro.spec.ts` | **Modified.** Also checks the language page for the upstream name. | 2026-12-29 |
| `jest.config.designerpro.ts` | **Modified.** Includes the new test. | 2026-12-29 |

Upstream's picker shows its title twice (single and multiple wording); the
stylesheet hides the first one. Once upstream renders one title, that rule
matches nothing.
