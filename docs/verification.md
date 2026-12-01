# Verification evidence and limits

Status: local executable acceptance passed during implementation; final regression, source revision and independent review outcome are recorded below as they become available. No hosted deployment or user-supplied database acceptance is claimed.

## Actual checks already observed

| Check | Actual result |
| --- | --- |
| npm workspace RED→GREEN | Missing workspace manifest assertion failed before implementation; subsequently passed. |
| API interval/calendar validation | Eight unit tests passed after adding strict ISO calendar validation; calendar-overflow regression failed first. |
| SQL exclusion | Real PostgreSQL overlap rejected with SQLSTATE 23P01; adjacency and cancelled intervals accepted; reversed bounds rejected. |
| HTTP API integration | 16 tests/subtests passed including normalized registration, roles, independent ownership, concurrent overlap, out-of-service race, location deactivation, token rotation/expiry, duplicate scans, payload cap and disabled accounts. |
| Exact UTC persistence | Raw pg read matched requested API UTC instant after a five-hour drift regression failed and was fixed with UTC session configuration. |
| Actual Prisma error normalization | Real adapter exclusion error initially mapped 500; corrected structured SQLSTATE mapping passed as 409. |
| Outbox | Real HTTP receiver 500→200 retained/retried the same persisted event ID and recorded delivery. |
| Rust fan-out/restart | Two actual WebSocket clients received invalidation; booking committed while Rust was down; pending outbox delivered after receiver restart. |
| React | Six Vitest tests passed for labelled sign-in, timezone conversion including DST gaps/folds/non-hour offsets, WS first-frame auth/ready/disposal. |
| Rust | Cargo build/test and Clippy with warnings denied passed. Intake tests reject missing secret/bad envelope. |
| Browser | Playwright journey passed against three real services with periodic reconciliation disabled. Two member windows, staff manual QR-token flow, replay, early check-out and admin page verified. |
| Responsive evidence | Desktop/tablet/iPhone captures repeated byte-identically; mobile no-horizontal-overflow and visible sign-out assertions passed. Desktop and phone screenshots visually inspected. |
| npm dependency audit | Initially three high findings through Prisma→Effect; compatible Effect 3.22.5 override installed; audit returned zero. |

Node and Rust suites count parent/subtests differently. Do not add unrelated runner counts and call them a single coverage percentage. Final command logs below preserve the actual runner counts.

## Evidence locations

Durable: source tests, committed migrations, API/model docs, docs/images screenshots and this verification document. Full local command outputs and test traces live in ignored `.superpowers`/test-results during development and are not published as if they were a deployment. Synthetic test identities only.

## Not verified / outside this delivery

- Kennedy's database URL, hosted migration/extension permissions or managed connection-pooler behavior.
- Hosted frontend/API/Rust deployment, TLS/proxy configuration, scaling, load/soak testing or distributed consistency.
- Automatic camera decoding; manual token entry is the implemented scanner fallback.
- Formal WCAG conformance audit; semantic/keyboard/responsive behavior is tested, but no formal certification is claimed.
- Hosted Actions run: workflow is manual-dispatch only to avoid implicit private-runner spending.

## Final regression and review record

Pending final checkpoint update.

### Full regression before independent review

All commands exited 0 on the source checkpoint prepared on 2026-12-01:

- `npm run build`: contracts, API, frontend and Rust binary built.
- `npm run lint`: TypeScript checks, Prettier and Cargo formatting passed.
- `npm test`: 2 workspace/process tests, 9 API unit tests, 6 frontend tests and 4 Rust boundary tests passed; zero failures/skips in the discovered suites.
- `npm run test:db`: 22 real database/service tests/subtests passed, including the real two-client Rust restart check and actual adapter SQLSTATE mapping.
- `CAPTURE_SCREENSHOTS=true npm run test:e2e`: one complete multi-browser journey passed (27.5 seconds in this run); three repeat-identical screenshots regenerated.
- `npm run check:docs`: all relative documentation links/fences checked.
- Cargo Clippy with `-D warnings` and npm audit passed; audit returned zero vulnerabilities.
- Separate clean manifest/source copy: `npm ci`, Prisma generation and all Node workspace builds passed with no inherited node_modules or copied generated client. This is clean-install evidence, not a deployment.

Independent review is the next gate; exact executable commit and review dispositions will be appended after that gate.

### Independent review and post-fix acceptance

The independent reviewer inspected `0e1c0fb` and reported six Important defects, no Critical defects and one Minor UX issue. Every Important defect was reproduced by an author-run failing regression, fixed in one pass, and verified by the full suite. See review.md for original findings, exact dispositions and declined-scope rulings. No second independent approval of the fix commit is claimed.

Post-fix commands all exited 0: `npm run build`, `npm run lint`, `npm test` (2 workspace, 9 API unit, 10 frontend, 4 Rust boundary tests), `npm run test:db` (25 real tests/subtests), and the complete Playwright journey with screenshots (one journey, 30.7 seconds in this run). The journey now also proves future-search → current-board navigation clears interval state. Database tests now prove 101 user/location records remain reachable and an actual blocked request cannot insert a past-start booking. Same-query REST failure preserves a visibly stale snapshot; long timers are bounded.

The one deferred minor is administration edit/name preservation on a failed save. Hosted deployment/managed database acceptance and hosted Actions remain unexecuted. This source is suitable for local capstone review, not a claim of production certification.

Executable fix checkpoint: `1300077` (six Important findings fixed). The following publication documentation checkpoint does not change executable source; full post-commit checks are repeated before publication. The original review snapshot remains `0e1c0fb`.
