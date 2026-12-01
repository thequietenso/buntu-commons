# Setup and operation

## Prerequisites

Tested locally with Node 26.7.0, npm 12.2.2, rustc/Cargo 1.98.1 and PostgreSQL 17 on Linux. Use the committed package-lock.json and Cargo.lock. Other environments require their own verification. Playwright used its Ubuntu fallback Chromium build on this host; that browser acceptance passed, but the OS is not officially supported by Playwright.

Run these commands from the **runnable checkout root**, the directory containing package.json, apps/ and packages/. During isolated development this is `.worktrees/implementation` inside the project. Do not edit a different project's .env.

## Install and configure

```sh
npm ci
cp .env.example .env
# Edit .env locally: DATABASE_URL, two independent strong secrets, WEB_ORIGIN.
npm run db:generate
```

Generate each secret independently, for example with Node crypto; never paste it into documentation or chat. The API fails startup with missing/short server secrets. Only public VITE_ settings may be embedded in the browser. `VITE_WS_URL` is an optional public ws/wss endpoint; `VITE_RECONCILE_MS` is a public reconciliation interval (default 60000; 0 is used only in the event-driven browser test).

DATABASE_URL belongs in the ignored root .env. Prisma config explicitly loads that root file even when npm runs from the API workspace. Rust loads the same root file. Existing environment variables override .env, which permits isolated test configuration without changing the user's file.

## Apply migrations deliberately

First verify that DATABASE_URL points to a development database you own. This command changes its schema:

```sh
npm run db:deploy
npm run build
npm run dev
```

The migration needs permission to create `btree_gist` and a GiST exclusion constraint. Do not replace this with a race-prone pre-check if a hosted provider denies it. No reset, migration or seed runs automatically at application startup. Native frontend: localhost:5173; API: 127.0.0.1:3001/api/v1; Rust: 127.0.0.1:3002. No hosted deployment is claimed. The frontend dev proxy keeps browser REST calls same-origin. Dev watches TypeScript/API output; restart Cargo when changing Rust source.

## Create an administrator without demo data

Set ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD locally, plus `CONFIRM_DEVELOPMENT_DATABASE=true`, then run:

```sh
npm run admin:create
```

This refuses to overwrite/elevate an existing account. Registration creates MEMBER only. No public staff/admin signup exists.

## Optional explicit development seed

Set DEMO_PASSWORD locally (10–128 characters), plus `SEED_DEMO_DATA=true` and `CONFIRM_DEVELOPMENT_DATABASE=true`, then run:

```sh
npm run db:seed
```

Creates three **synthetic** users (amina@buntu.example, staff@buntu.example, admin@buntu.example) and eight resources in the fictional Nairobi venue. Your supplied demo password applies to newly created accounts. Reruns do not reset existing passwords or promote existing accounts; no bookings are seeded and no tables are cleared.

## Quality checks

```sh
npm run build
npm run lint
npm test
npm run check:docs
cargo clippy --manifest-path apps/realtime/Cargo.toml --all-targets -- -D warnings
```

`npm test` runs workspace/docs process tests, compiled Node API unit tests, frontend Vitest tests and Rust tests. It does not silently run destructive integration tests.

## Real database and browser tests

Use a **separate disposable local PostgreSQL database** ending `_test`, not the application database. Direct integration scripts also enforce this guard. Set TEST_DATABASE_URL, `ALLOW_TEST_DB_RESET=true`, DATABASE_URL to the same local test URL for CLI migrations, independent test JWT/internal secrets and WEB_ORIGIN=http://localhost:5173. The synthetic test password is not a deployment credential. Do not point the suite at data you need to keep: the outbox test clears outbox rows in the explicitly approved test database.

```sh
npm run db:deploy
npm run build
npm run test:db
npx playwright install chromium
npm run test:e2e
# Explicitly regenerate real browser images (not part of ordinary CI):
CAPTURE_SCREENSHOTS=true npm run test:e2e
```

The database suite seeds synthetic fixtures before real Rust fan-out/restart tests. The Playwright config owns three temporary web servers and stops them afterwards. Do not run browser tests against an already occupied app port. Integration logs/traces are ignored; screenshot generation writes only the documented synthetic venue images.

### Native disposable cluster used in local verification

These Linux/PostgreSQL 17 commands illustrate the actual local cluster setup. Run initdb/createdb only when that cluster/database does not already exist; do not reset an existing directory.

```sh
mkdir -p .local
PG_BIN=/usr/lib/postgresql/17/bin
"$PG_BIN/initdb" -D .local/pgdata -A trust --no-locale
"$PG_BIN/pg_ctl" -D .local/pgdata -l .local/postgres.log   -o "-p 55439 -h 127.0.0.1 -k $PWD/.local" start
"$PG_BIN/createdb" -h 127.0.0.1 -p 55439 buntu_commons_test
# Local-only test URL uses the account that initialized the cluster:
export TEST_DATABASE_URL="postgresql://$(id -un)@127.0.0.1:55439/buntu_commons_test"
```

Trust authentication is used only for the ephemeral loopback-bound fixture cluster, never a shared or production server. Stop this cluster with `pg_ctl -D .local/pgdata stop` when finished; deleting its data is a separate explicit action.

## Troubleshooting

- Missing server configuration: edit the root .env in the checkout you actually run, not apps/api/.env or another PLP project.
- Prisma generation: exact 7.10.1 CLI/client/adapter versions are pinned; do not follow the registry's prerelease latest prompt blindly.
- TS5011: TypeScript 6 requires explicit rootDir for the contracts build; the committed config includes it.
- Camera unavailable: the required staff flow is manual token entry from the QR display. Camera decoding is deferred.
- Live disconnected: verify Rust health, exact WEB_ORIGIN and matching internal secret; booking correctness does not depend on Rust being online.
- 409: refresh availability and choose another interval; do not blindly retry the same conflicting reservation.
- Sign-in after reload: intentional in-memory-token behavior, not a broken persistence feature.

### PostgreSQL timezone invariant

Application pg connections explicitly request UTC and startup verifies the effective session timezone. The raw-pg regression caught incorrect persistence with the adapter against a non-UTC server default. Do not supply conflicting timezone startup options in DATABASE_URL. If a managed transaction pooler rejects startup options, use a provider-supported direct/session connection or resolve its UTC configuration before proceeding; hosted pooler compatibility has not been verified.

### Prepared local environment

The implementation checkout has an ignored .env prepared with two independently generated server secrets and a blank DATABASE_URL, unless an existing .env was present (in which case it was preserved). Enter your development database URL locally before migrations/startup. No actual secret values are documented or published. A fresh clone still uses the .env.example setup above.
