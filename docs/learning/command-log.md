# Command and discovery log

## 2026-12-01 — design and implementation planning

These are actual discovery activities, not application build/test evidence. No project dependencies have been installed.

| Working directory / scope | Command or tool action | Purpose and observed result |
| --- | --- | --- |
| `~` | Document read: supplied Capstone DOCX | Extracted brief; confirmed NestJS/React/PostgreSQL stack and Rust-driven board success criterion. |
| PLP-Academy (read-only scope) | Python os.walk with dependency/build exclusions; JSON manifest reads | Found existing Nest/Prisma projects. Inspected lmbs monorepo and Savannah authentication patterns; no existing projects changed. |
| Existing selected projects | `git rev-parse HEAD`; `git status --porcelain` | Recorded reference snapshots/status; tests were not executed. |
| `~` | `date '+%Y-%m-%d %Z'` | Returned `2026-12-01 EST`. |
| Capstone | Targeted Python pathlib checks, then directory/file rename | Confirmed destination absent; renamed `livespace` → `buntu-commons`, then design filename → `2026-12-01-buntu-commons-design.md`. Original supplied DOCX unchanged. |
| `~` | `node --version`; `npm --version`; `rustc --version`; `cargo --version` | Node v26.7.0; npm 12.2.2; rustc 1.98.1; Cargo 1.98.1. These were already present, not installed by this task. |
| `~` | Python urllib GET npm registry `<package>/latest` and explicit-version endpoints | Read package metadata only; discovered Prisma CLI latest tag was an 8.0 release candidate while client was 7.10.1. Chose matched stable 7.10.1 trio for initial plan. |
| Project docs | write_file/patch tools | Created DOM/project structures, approved renamed design, implementation plan, README and learning docs. |
| Design review | Independent read-only reviewer | Returned “nothing important left” before the user approved the design and corrected product naming. |

## Planned commands are not executed results

Task-specific npm/Cargo/test/migration commands in the implementation plan are **planned**. Append the exact command, working directory, sanitized outcome, test discovery counts and troubleshooting when execution occurs. Never log DATABASE_URL, passwords, access tokens, QR tokens or internal service secrets.

## Implementation — actual commands and outcomes

All commands below ran from the isolated implementation checkout unless otherwise stated. Private `.local/test.env` supplied only the disposable local database and test secrets; its contents are not reproduced.

### Workspace and installation

```sh
npm install --save-exact -w @buntu-commons/api @nestjs/common@12.6.3 @nestjs/core@12.6.3 @nestjs/platform-express@12.6.3 @nestjs/jwt @nestjs/throttler @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1 pg dotenv reflect-metadata rxjs zod class-validator class-transformer
npm install --save-dev --save-exact typescript @types/node prisma@7.10.1 @types/pg @playwright/test
npm install --save-exact -w @buntu-commons/web react@19.3.1 react-dom@19.3.1 react-router-dom qrcode.react @js-temporal/polyfill
npm install --save-dev --save-exact -w @buntu-commons/web vite@8.4.0 @vitejs/plugin-react vitest@5.1.2 @types/react @types/react-dom @testing-library/react jsdom
npm install --save-dev --save-exact prettier
npm install --save-dev --save-exact ws
cargo add --manifest-path apps/realtime/Cargo.toml chrono uuid
```

`--workspace/-w` installs into the intended manifest while npm keeps one root lockfile. `--save-exact` pins direct Node versions. Cargo build resolved the initial Axum/Tokio dependencies and recorded Cargo.lock. No source/credentials/dependencies were copied wholesale from the PLP reference projects.

### Database and generated code

```sh
npm run db:generate
npm exec -w @buntu-commons/api -- prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output prisma/initial.sql
npm run db:deploy
```

The diff was generated read-only, then combined with explicit SQL positive-bound/capacity checks and btree_gist exclusion in the committed migration. The intermediate initial.sql was removed after creating that migration. Deployment ran only against the disposable PostgreSQL 17 cluster on loopback port 55439. Kennedy's application DATABASE_URL was not read or used.

`initdb`, `pg_ctl start` and `createdb` provisioned the project-owned ignored test cluster; setup.md records the portable commands. This was not a hosted database deployment. The seed test later ran the actual seed command twice and verified eight resources without duplication, plus refusal when opt-in was absent.

### RED → GREEN findings worth learning

- Workspace test: missing manifest assertion failed, then the three-workspace npm layout passed.
- TypeScript 6 reported TS5011 for contracts output layout; explicit rootDir fixed the real build error.
- Missing auth route returned 404 before feature implementation; the real HTTP harness subsequently passed registration, role, booking and check-in assertions.
- Interval validation initially accepted missing offsets/reversed/past dates; those assertions failed before validation was added. A later February 30 overflow regression failed before strict calendar validation fixed it.
- Real concurrent booking calls returned one 201 and one 409; direct SQL independently raised 23P01 for overlap and accepted adjacency/cancelled intervals.
- Actual Prisma adapter constraint error initially became HTTP 500; inspecting structured meta.driverAdapterError.cause.originalCode allowed a safe 409 mapping without matching human error text.
- Independent raw pg verification exposed five-hour timestamp drift with an EST server session. UTC connection startup configuration fixed storage of the exact requested instant, not merely its displayed label.
- An outbox no-op failed attempt-count assertions; the real worker then retained a failed event and marked the same ID delivered after HTTP recovery.
- Rust event intake returned 404 before its routes existed; authenticated/invalid-body checks passed after implementation.
- Frontend tests failed for missing labelled sign-in and browser-local timezone interpretation; Temporal conversion and real forms made them pass, including DST folds/gaps and Kathmandu's non-hour offset.
- A CSS data URL import was interpreted as a missing file by Vite; removing the unnecessary import fixed the production build.
- Native fetch refused WebSocket upgrade headers in the service test; using the actual ws client exercised the intended protocol boundary.
- Mobile hid the account sign-out with the desktop sidebar. A real-browser visibility assertion failed, then a mobile topbar sign-out control passed.
- Booking detail lacked venue timezone; a real API assertion failed before the detail serializer/UI were corrected.

### Verification commands actually exercised

```sh
npm run test:workspace
npm test -w @buntu-commons/api
npm run test:db
node --test tests/constraint-mapping.integration.test.mjs
node --test tests/realtime.integration.test.mjs
npm test -w @buntu-commons/web
npm run build
cargo fmt --manifest-path apps/realtime/Cargo.toml
cargo test --manifest-path apps/realtime/Cargo.toml
cargo clippy --manifest-path apps/realtime/Cargo.toml --all-targets -- -D warnings
npm exec -- playwright install chromium
CAPTURE_SCREENSHOTS=true npm run test:e2e
npm audit --json
```

Integration commands used the explicit test environment and guards. Playwright installed Chromium 1255 using the host's Ubuntu fallback bundle. The connected journey passed, including a second browser receiving Rust invalidation with periodic reconciliation disabled. Three real screenshots were captured twice and required identical bytes; desktop/phone captures were visually inspected.

Audit initially reported three high findings through Effect. The root manifest received `overrides.effect=3.22.5`, `npm install` updated the lock and the subsequent audit reported zero findings. No `npm audit fix --force` was run.

Full outputs remain in ignored local .superpowers logs; exact final counts/revision and review dispositions belong in verification.md. Neither a green unit suite nor a screenshot proves a hosted deployment.

Cleanup: `npm uninstall -w @buntu-commons/api class-validator class-transformer` removed unused parallel validation packages after choosing strict Zod; the resulting audit still reported zero vulnerabilities.

Clean-install verification: a fresh scratch copy containing manifests/source (no node_modules, .env or generated Prisma client) ran `npm ci`, `npm run db:generate`, then contracts/API/web builds successfully. It did not connect to a database. Final full local regression passed all eight checks listed in verification.md; the browser check regenerated synthetic screenshots only.

### Independent review fix pass

A separate reviewer found six Important defects. Before fixing each, regressions reproduced the issue: actual future-search → live-board navigation retained startsAt; a long delay overflowed; a real database row lock carried a request past its start; availability accepted invalid calendar dates; failed refresh discarded its snapshot; and lists hid the 101st administration record. The author fixed these and ran the complete suite again: build/lint green, 9 API unit tests, 10 frontend tests, 4 Rust boundary tests, 25 database/service tests and the full Playwright journey. No second reviewer pass is claimed. The original report and one deferred minor are in review.md.

Learning point: a per-page size limit is not permission to hide all records beyond that size. The updated users/locations/resources contracts expose stable pages and search, and location selectors explicitly fetch all server pages.
