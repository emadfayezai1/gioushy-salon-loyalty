# Gioushy Salon Loyalty — source handoff

The archive root contains the full editable application source, lockfile, assets, and D1 migrations. Extract it into a separate directory, then compare it against the current GitHub production branch before merging. No live database rows, credentials, or Git metadata are included.

## Development and build

Use Node.js 22.13+ (Node 24 was used for verification). Run `npm run install:ci` to install the locked dependencies and prepare the pinned Vinext package, then run `npm run build`. The Worker entry point is `dist/server/index.js`; static assets are in `dist/client`. See the existing README for local development and preview.

## Cloudflare production

Keep the existing Worker, domains, production secrets and D1 database. In the connected GitHub repository, use its existing Workers Builds configuration as the starting point. A standalone Wrangler example is included as `wrangler.production.example.json`. Use the actual database name and ID and preserve any extra settings from the current production configuration. When deploying with that example after configuring it, use `npx wrangler deploy --config wrangler.production.example.json --keep-vars` after the build.

For an existing production database, inspect the applied schema first and apply only missing migrations: `0001_offer_text.sql`, then `0002_apple_wallet_updates.sql`. Do not replay the initial schema where the original tables already exist. For a fresh database, apply all three SQL files in order. Use the production backup workflow before a rollout.

Cloudflare Worker secrets: `STAFF_KEY`, `TABLE_KEY`, `GOOGLE_WALLET_CLASS_ID`, `GOOGLE_WALLET_CLIENT_EMAIL`, `GOOGLE_WALLET_PRIVATE_KEY`, `APPLE_PASS_ID`, `APPLE_TEAM_ID`, `APPLE_CERT`, `APPLE_KEY`, `APPLE_WWDR`. Add an mTLS certificate binding named `APPLE_APNS` for Apple push, using the Pass Type ID certificate and matching key. Leave that binding out until the certificate is configured. Apple passes installed before the update service was enabled need to be added again.

## Application map

- `app/page.jsx` is the bilingual customer and reception UI. `/?staff` opens reception.
- `app/card-scanner.jsx` handles camera QR scanning.
- `app/api/loyalty/route.js` implements registration, check-ins, redemption, settings, CSV exports and broadcasts.
- `app/api/google-wallet/` and `lib/google-wallet.mjs` issue cards, sync stamp balances and send temporary offers.
- `app/api/wallet/` and `lib/apple-wallet.mjs` sign Apple passes, register devices and request pass refreshes.
- `db/schema.ts` and `drizzle/` define the database.

Verify the customer and staff flows on staging. Test Wallet delivery on enrolled devices using test recipients before broadcasting an offer to real customers.
