# Gioushy loyalty platform — running it, and moving it

## What this is

A Next.js (App Router) app compiled to a single worker by vinext, plus one SQL
database. It serves the customer loyalty card and the desk dashboard, and it
keeps Google Wallet passes in sync with the database.

Two pieces of the current deployment are Cloudflare-specific: **Workers Builds**
(build + deploy on push) and the **D1 binding** (`env.DB`). Everything else,
including the Google Wallet API calls, the schema and the app code, is portable.

## Build

```bash
npm run install:ci     # or: npm install
npm run build          # vinext build -> dist/
```

Deploy target today: `npx wrangler deploy` (Cloudflare Workers Builds does this
on every push to `main`, using the database id in `vite.config.ts`).

On a plain Node server: `npm run build && node dist/server/index.js` (or put the
built worker behind any Node HTTP adapter). The app needs only `fetch`, Web
Crypto and a SQL connection; it does not use D1-only SQL beyond `PRAGMA` in the
schema check, which the database layer isolates.

## Environment variables

| Name | Required | What it is |
| --- | --- | --- |
| `STAFF_KEY` | yes | The desk password. Changing it signs everyone out. |
| `TABLE_KEY` | yes | Secret inside the printed table QR. It is also stored per program in `programs.table_key`; the env value seeds it. |
| `GOOGLE_WALLET_CLASS_ID` | yes | Issuer id + class suffix, e.g. `3388000000023243124.gioushy`. |
| `GOOGLE_WALLET_CLIENT_EMAIL` | yes | Service-account email with access to the Wallet issuer. |
| `GOOGLE_WALLET_PRIVATE_KEY` | yes | Service-account private key (PEM; `\n` escapes are fine). |
| `APPLE_PASS_ID`, `APPLE_TEAM_ID`, `APPLE_CERT`, `APPLE_KEY`, `APPLE_WWDR`, `APPLE_APNS` | no | Apple Wallet, not enabled yet. |
| `DB` | D1 today | The D1 binding. On Cloudflare it is declared in `vite.config.ts`. |
| `PG_QUERY` | Postgres later | Optional function handle used by `postgresAdapter`; see below. |

Secrets never belong in the repo. On Cloudflare they are set under
Workers & Pages → the worker → Settings → Variables and Secrets.

## Database

Schema lives in `db/schema.ts` (drizzle) and `drizzle/*.sql`. Apply the SQL
files in order:

```bash
wrangler d1 execute gioushy-loyalty --remote --file drizzle/0000_flimsy_living_lightning.sql
# ... 0001, 0002, 0003 in order
```

On Postgres, run the same statements with SQLite types mapped
(`text` → `text`, `integer` → `integer`/`bigint`); there are no triggers,
views or JSON columns.

The app also repairs itself: `lib/program.mjs#ensureProgramSchema` runs the
`programs` table creation, the `members.program_id` column and the seed of the
default program, each guarded by a column check, once per process. That is what
lets a deploy land before anyone runs a migration. It is idempotent and it is
not reachable over HTTP.

### Seed

The default program row (`id = "gioushy"`) is created automatically from the old
`settings` row plus the env values the first time the app runs. To create a
second business later, insert a row into `programs` with its own `id`,
`class_suffix`, `google_class_id` and `table_key`.

## Data access

All queries go through `lib/db.mjs`:

```js
const db = database(env);
await db.prepare("SELECT id FROM members WHERE id=?").bind(id).first();
await db.prepare("SELECT id FROM members").all();   // {results:[...]}
await db.prepare("SELECT id FROM members").raw();   // [[...]]
await db.batch([db.prepare(...).bind(...), db.prepare(...).bind(...)]);
await db.columns("members");
await db.exec("ALTER TABLE ...");
```

To move to Postgres: implement `PG_QUERY` with `pg` (or Hyperdrive) as
`(sql, params) => ({rows, rowCount})`, then change `database(env)` to return
`postgresAdapter(env.PG_QUERY)`. The adapter rewrites `?` placeholders to `$1`.
Check these when you switch:

- `PRAGMA table_info` → `information_schema.columns` (already handled by
  `db.columns`).
- `INSERT … ON CONFLICT(…)` is valid in both; `RETURNING` is valid in both.
- SQLite is loosely typed; Postgres needs the integer columns to stay integers.
- `datetime(last/1000,'unixepoch')` in the CSV export is SQLite-only — replace
  with `to_timestamp(last/1000)`.

## Running it

```bash
npm start   # wrangler dev, local D1 in .wrangler/state
```

Customer side: `/` (register, card, add to Google Wallet). Desk: `/` →
«دخول الاستقبال» with `STAFF_KEY`, then «تعديل الكارت» for the card editor.

## Tests

```bash
node --experimental-sqlite test/program.test.mjs
```

Runs the schema migration twice against real SQLite, checks the seed, the
program resolution and that Google Wallet object ids for the gioushy program
are byte-identical to the ones already on customers' phones.

<!-- deploy marker: 2026-12-11 -->

<!-- preview build trigger -->
