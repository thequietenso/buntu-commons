# Dependencies and toolchain decisions

Status: planning. **No project packages or Rust crates have been installed.** Existing host toolchains are recorded in the command log.

## Verified metadata / proposed initial pins

| Dependency | Proposed pin | Why it is needed |
| --- | --- | --- |
| @nestjs/common, @nestjs/core, @nestjs/platform-express | 12.6.3 each | Modular API and HTTP adapter |
| @nestjs/cli | 12.0.15 | Local build/development tooling |
| prisma, @prisma/client, @prisma/adapter-pg | 7.10.1 each | Matched migration/client/PostgreSQL adapter toolchain |
| react, react-dom | 19.3.1 each | Frontend components and browser rendering |
| vite | 8.4.0 | Frontend development/build tooling |
| vitest | 5.1.2 | Node/frontend unit test runner |

Versions were read from official npm registry metadata on 2026-12-01, not installed or proven in this new application. The Prisma CLI latest tag returned `8.0.0-rc.36`; selecting matched stable versions avoids implicitly mixing a prerelease CLI with the stable client. Installation still needs build/startup verification.

## Other planned dependencies

- @nestjs/jwt: maintained JWT creation/verification rather than implementing JWT cryptography.
- Node crypto scrypt: salted password hashing without a separate password-hashing package.
- class-validator and class-transformer: request DTO validation.
- pg, dotenv: PostgreSQL transport and explicit local environment loading.
- zod: runtime contract validation, alongside TypeScript compile-time types.
- @nestjs/throttler: request/login rate limiting.
- React Router and Context: routing and small-scope auth/application state; no global state library initially.
- qrcode.react: member booking QR display; manual staff token entry remains required.
- Testing Library, supertest, Playwright: component, API and real-browser acceptance tests.
- Tokio/Axum, serde, reqwest, tracing: Rust async runtime/WebSocket HTTP service, strict message serialization, protected API exchange and sanitized logs.
- Timezone-conversion and constant-time comparison libraries: choose maintained exact packages/crates at the implementing task and record the decision.

Exact versions, npm install commands, Cargo feature flags, transitive lockfiles and installation results will be added during implementation. The root is npm-managed, but the Rust crate is not an npm workspace package. Do not copy node_modules, generated clients, credentials or lockfiles wholesale from another project.
