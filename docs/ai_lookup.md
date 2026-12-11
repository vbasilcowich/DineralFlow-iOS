# AI Lookup Map

Open this file only when the task needs file-level routing.

## What the app is

- iPhone and iPad only. No web, no Android, no user accounts, no ads.
- The Worker computes and writes the reading (figures, labels and sentences, in Spanish and English).
  The app only formats numbers and dates. Do not add translation tables for server text.
- Revenue is an App Store subscription through RevenueCat. Premium is gated in the app only.
- The legal texts live in `shared/legal.json`, read by the app and by the Worker's web pages. Do not copy them anywhere else.
- The Worker keeps no record of requests (`invocation_logs = false` in `wrangler.toml`), and the privacy policy says so. Change both or neither.
- `docs/archive/` describes the previous design. Do not use it as guidance.

## Screens

- Root layout and providers: `app/_layout.tsx`
- Reading (home): `app/index.tsx`
- Method: `app/method.tsx`
- Premium: `app/paywall.tsx`
- Legal texts: `app/legal/*.tsx`, laid out by `components/legal-screen.tsx`
- Unknown link (goes to the reading): `app/+not-found.tsx`
- Introduction (first launch, and again from Method): `components/welcome-overlay.tsx`, `lib/welcome.tsx`
- Bottom bar and how it moves between screens: `components/floating-app-dock.tsx`
- Navigation is one stack with the reading at the bottom. The bar never uses `router.navigate`, which adds a new screen on every press: it pushes from the reading and uses `router.dismissTo` from anywhere else.

## Reading UI

- Cards: `components/reading/*.tsx` (regime hero, what is new, brief, stress, rates, flows, signals, sources, premium lock)
- Folded plain-language note on a card: `components/explainer.tsx`
- Link to a page outside the app: `components/web-link.tsx`, `lib/links.ts`
- Archive: `components/history-panel.tsx`
- Screen frame and two-column layout: `components/screen.tsx`
- Shared pieces (card, button, pill, notice): `components/shell.tsx`
- Bottom bar and language switch: `components/floating-app-dock.tsx`, `components/language-switcher.tsx`
- Colours and layout widths: `constants/shell.ts`

## Reading data

- API client and the `reading.v2` types: `lib/reading-api.ts`
- Latest reading (cache first, then network): `hooks/use-reading.ts`, `lib/reading-cache.ts`
- Archive: `hooks/use-reading-history.ts`
- Number and date formatting: `lib/reading-format.ts`
- Backend address: `lib/api-config.ts`

## Text and language

- Interface copy, both languages: `lib/copy.ts`
- Legal texts, both languages: `shared/legal.json`
- Language (device default, stored choice): `lib/language.tsx`

## Reach

- Sharing a reading as text: `lib/share.ts`
- App Store rating prompt (when to ask, and only on the reading): `lib/review-prompt.ts`, `hooks/use-review-prompt.ts`
- App Store listing in both languages, checked by `__tests__/store-listing.test.ts`: `docs/app-store.md`
- Icon and launch image, drawn by a script (`npm run icon`): `scripts/make-icon.mjs`

## Subscription

- State for the screens: `hooks/use-monetization.tsx`
- Tiers, plans, premium features: `lib/monetization.ts`
- Which billing a build uses: `lib/billing-config.ts`
- Drivers (development mock, RevenueCat, none): `lib/subscription-driver.ts`
- RevenueCat SDK calls: `lib/revenuecat-client.ts`
- Last known state on the device: `lib/monetization-cache.ts`

## Tests

- Shared helpers and captured payloads: `__tests__/support/harness.tsx`, `__tests__/fixtures/*.json`
- Check against a running Worker: `__tests__/live-worker.test.tsx` (`npm run test:live`)
- Navigation with the real router over the real `app/` folder: `__tests__/navigation.test.tsx`
- Native module mocks: `jest.setup.ts`

## Backend

- Worker entry and routes: `backend-cloudflare/src/index.mjs`, `backend-cloudflare/src/router.mjs`
- Sources, series and markets: `backend-cloudflare/src/catalog.mjs`, `backend-cloudflare/src/sources/`
- Rules (signals, regime, coverage, what changed, expected dates): `backend-cloudflare/src/engine.mjs`
- Sentences in both languages: `backend-cloudflare/src/brief.mjs`
- Public web pages (help, privacy, terms, notice, sources): `backend-cloudflare/src/pages.mjs`
- Response shape: `backend-cloudflare/src/present.mjs`
- Scheduled run: `backend-cloudflare/src/pipeline.mjs`
- Persistence: `backend-cloudflare/src/store.mjs`
- Rules, setup and deploy notes: `backend-cloudflare/README.md`
