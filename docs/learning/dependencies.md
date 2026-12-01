# Dependencies and installation reasoning

Project packages are installed, not merely proposed. Exact direct pins below are taken from current workspace manifests; transitive resolution is in package-lock.json and Cargo.lock. Node 26.7.0/npm 12.2.2 and Rust/Cargo 1.98.1 were already on the host.

## Root tooling

| Package | Exact declaration | Why |
| --- | --- | --- |
| `@playwright/test` | `1.65.1` | Real cross-service/browser acceptance and captures (devDependencies) |
| `@types/node` | `26.6.11` | Compile-time type declarations (devDependencies) |
| `@types/pg` | `8.23.1` | Compile-time type declarations (devDependencies) |
| `prettier` | `3.10.1` | Formatting checks (devDependencies) |
| `prisma` | `7.10.1` | Pinned stable schema/client/migration CLI (devDependencies) |
| `typescript` | `7.0.2` | Type-check/build including Nest decorator metadata (devDependencies) |
| `ws` | `8.23.1` | Native WebSocket client for real service integration tests (devDependencies) |

## NestJS API

| Package | Exact declaration | Why |
| --- | --- | --- |
| `@nestjs/common` | `12.6.3` | Nest decorators, HTTP exceptions and DI (dependencies) |
| `@nestjs/core` | `12.6.3` | Nest application bootstrap and module graph (dependencies) |
| `@nestjs/jwt` | `12.0.5` | Maintained JWT signing/verification (dependencies) |
| `@nestjs/platform-express` | `12.6.3` | HTTP transport and bounded body parsing (dependencies) |
| `@nestjs/throttler` | `6.8.0` | Single-instance login/request rate limits (dependencies) |
| `@prisma/adapter-pg` | `7.10.1` | PostgreSQL driver adapter; force UTC sessions (dependencies) |
| `@prisma/client` | `7.10.1` | Prisma runtime (dependencies) |
| `dotenv` | `18.0.10` | Explicit root .env loading (dependencies) |
| `pg` | `8.23.1` | PostgreSQL transport and independent raw-SQL tests (dependencies) |
| `reflect-metadata` | `0.2.2` | Runtime decorator metadata (dependencies) |
| `rxjs` | `7.8.2` | Nest runtime peer (dependencies) |
| `zod` | `4.6.7` | Strict runtime DTO/event validation (dependencies) |

## React frontend

| Package | Exact declaration | Why |
| --- | --- | --- |
| `@js-temporal/polyfill` | `0.5.1` | IANA timezone conversion; reject DST ambiguity (dependencies) |
| `qrcode.react` | `4.2.0` | Owner QR display (not camera scanning) (dependencies) |
| `react` | `19.3.1` | Component state/rendering (dependencies) |
| `react-dom` | `19.3.1` | Browser DOM renderer (dependencies) |
| `react-router-dom` | `7.18.7` | Client-side routes and navigation (dependencies) |
| `@testing-library/react` | `16.3.3` | Accessible UI component tests (devDependencies) |
| `@types/react` | `19.3.3` | Compile-time type declarations (devDependencies) |
| `@types/react-dom` | `19.3.0` | Compile-time type declarations (devDependencies) |
| `@vitejs/plugin-react` | `6.3.0` | React JSX/Vite transform (devDependencies) |
| `jsdom` | `31.0.1` | DOM environment for component tests (devDependencies) |
| `vite` | `8.4.0` | Frontend dev proxy and production build (devDependencies) |
| `vitest` | `5.1.2` | Frontend unit runner (devDependencies) |

## Contracts

| Package | Exact declaration | Why |
| --- | --- | --- |

## Rust

Tokio supplies async sockets/timers; Axum provides HTTP/WebSocket routing; serde/serde_json validate and serialize event frames; reqwest calls Nest for ticket exchange; futures-util splits/streams sockets; subtle performs constant-time secret comparison; dotenvy loads local server environment; chrono parses authorization expiry and event time; uuid validates event identifiers. Cargo.toml declares compatible semver ranges; committed Cargo.lock pins the actual versions. tokio-tungstenite is test-only.

## Deliberate choices

- Use npm workspaces, not pnpm/Turborepo. Cargo remains independent.
- Nest CLI was not needed: TypeScript tsc emits the decorator metadata required by Nest. API tests run the compiled output with Node node:test, while frontend tests use Vitest.
- Runtime DTO validation uses strict Zod. TypeScript types alone cannot reject malicious JSON fields.
- Node crypto scrypt hashes passwords with a random salt. No handwritten JWT cryptography. SHA-256 is used only for random high-entropy check-in/WS tokens.
- Source-owned CSS/SVG implements the tactile UI; no external UI theme package or remote image/font dependency.
- The npm registry latest Prisma CLI was an 8.0 release candidate while the stable client was 7.10.1. The CLI/client/adapter trio is deliberately matched at 7.10.1.
- Audit found a transitive Effect ReDoS advisory through Prisma configuration. A compatible Effect 3.22.5 override was installed and audit subsequently returned zero findings. Do not replace it with a force major downgrade/upgrade without regression checks.
- npm 12 blocked implicit Prisma lifecycle scripts; explicit Prisma generation and all builds still succeeded. Installation is not proof of functionality: both generation and clean-install builds are separately verified.

Use command-log.md for the exact commands and outcomes; package manifests/lockfiles are authoritative if a dependency changes.
