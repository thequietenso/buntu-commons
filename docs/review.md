# Independent review and dispositions

Review snapshot: `0e1c0fb97174d0ff646233e7138ef554cca794cf` (executable source introduced at `a4df1bd`). Reviewer: a separate read-only gpt-6.1-sol-900k context. Verdict on that **historical snapshot**: With fixes. No critical findings; six important findings and one minor. No second independent review is claimed: the author verified the six fixes with failing-then-passing regressions and the complete suite.

## Important findings — fixed in one review-fix pass

| Finding | Regression evidence | Disposition |
| --- | --- | --- |
| Future browse interval carried to current board | Actual Playwright navigation failed on a live-board request still containing startsAt; passes with distinct route instance keys. | Fixed. |
| Long future timer overflow | 31-day delay exceeded signed 32-bit limit; passes with a bounded one-day wake/recompute. | Fixed. |
| Start became past during lock wait | Real PostgreSQL row lock held a booking request across start; returned 201 before fix, now 400 and no inserted booking. | Fixed; checks after locks and immediately before insert. |
| Availability normalized invalid calendar input | Real HTTP accepted February 30/date-only pseudo-offset; now returns 400 through the strict instant schema. | Fixed. |
| Refresh failure lost current snapshot | Actual hook test lost prior data on API failure; now retains same-query snapshot and shows stale status. | Fixed; query changes still clear inappropriate old context. |
| Administration hid records after 100 | 101 synthetic accounts/locations could not be paged; resource UI lacked Next. Both API and UI regressions now pass. | Fixed: stable page/search contracts, UI navigation, location selectors load every page. |

The full post-fix run passed: build, lint, 2 workspace tests, 9 API unit tests, 10 frontend tests, 4 Rust tests, 25 database/service tests and the complete multi-browser journey. Screenshots regenerated and repeated byte-identically. npm audit/Clippy and publication checks are recorded in verification.md.

## Minor deferred

Failed administration saves currently clear the name/editing context after displaying the failure. This is a known UX defect, not fixed in this pass. A follow-up should return explicit success from change() and clear only on successful save, with a preservation regression. No silent claim of resolving this finding is made.

## Decisions on the review's declined scope

- Hosted deployment/TLS/hosted CI remain unverified, as approved. Cost: local acceptance is not production acceptance.
- Multi-instance queue leasing, distributed throttling and Rust replication remain excluded. Cost: do not scale this topology horizontally without redesign.
- Camera decoding remains optional/deferred; manual token check-in works. Cost: staff paste the displayed token rather than scanning a camera feed.
- Refresh tokens, operating-hours/duration/recurring policy and sensor occupancy remain excluded. Cost: reload requires login; those business policies are not enforced.
- Retention housekeeping and load/soak work remain operational follow-up. Cost: storage growth and deployment capacity need review before sustained production use.
- Disabling a resource retains existing reservations for staff resolution rather than implicitly cancelling them. Cost: staff must explicitly cancel/resolve those existing bookings; an out-of-service flag alone does not revoke their arrival tokens.

## Original reviewer report (historical, pre-fix)

### Strengths
- Database exclusion constraint enforces half-open booking intervals; location→resource lock ordering consistently serializes booking creation against resource/location disabling.
- Booking transitions, audit entries and durable invalidations share transactions. Rust delivery failure does not roll back successful reservations; retries send the same event identity.
- Authorization remains server-side: registration cannot assign roles, authenticated requests re-read active status/current role, WebSocket tickets are hashed and atomically single-use, and Rust enforces bounded connection authorization.
- Check-in re-reads booking/token state under locks. Concurrent scans produce one transition; cancellation/check-out revoke tokens, preventing replay from resurrecting a booking.
- Booking input uses strict ISO validation; frontend timezone conversion rejects DST gaps/folds. Documentation distinguishes local acceptance from unverified hosted deployment.

### Issues

#### Critical — None found

#### Important

1. **Future-search state leaks into the “now” live board.**  
   **Files:** `apps/web/src/features/board/Board.tsx:23–35`, `apps/web/src/App.tsx:130–144`  
   `/spaces` and `/board` render the same component type without distinct keys. React preserves `interval` when navigating directly between them, and the live-board request still appends that future interval. Consequently, the page can say “Reservation status now” and “Live updates” while displaying availability for a previously searched future period.  
   **Verification:** An in-memory React Router reproduction using the same route/component structure preserved the selected interval after `/spaces`→`/board`.  
   **Fix:** Separate the route instances or explicitly reset/isolate browsing state; the live-board query must never use the browsing interval.

2. **Long-range reservations overflow the boundary-refresh timer.**  
   **File:** `apps/web/src/features/board/Board.tsx:68–72`  
   `nextChangeAt - Date.now()` is passed directly to `setTimeout`. A reservation starting more than approximately 24.8 days away exceeds the timer’s signed 32-bit delay range. It fires immediately instead, causing repeated refreshes until throttling/error stops them. Such reservations are allowed by the booking policy.  
   **Verification:** A jsdom timer requested for 30 days fired within 25 ms.  
   **Fix:** Cap the delay to a safe reconciliation interval and recompute the boundary after waking; add a far-future reservation regression.

3. **Booking creation does not revalidate “future start” after waiting for locks.**  
   **File:** `apps/api/src/bookings/bookings.service.ts:19–26,40–42`  
   The interval is checked against the clock before entering the transaction. Location/resource lock contention can carry the request past its requested start, yet insertion still succeeds. Task 5 explicitly requires clock revalidation after acquiring locks.  
   **Verification:** A controlled-clock probe of the compiled service accepted a `10:00:01` start after simulated locking advanced the insertion clock to `10:00:02`. This was an isolated service probe, not a database concurrency test.  
   **Fix:** Recheck the start against a fresh server clock after locking and before insertion; test a deliberately blocked request.

4. **Availability accepts invalid calendar dates that booking creation rejects.**  
   **File:** `apps/api/src/resources/resources.controller.ts:39–50`  
   Availability uses an offset-suffix regex plus JavaScript `Date`, bypassing the shared strict `instant` schema. For example, `2027-02-30T10:00:00Z` silently becomes March 2; even `2027-01-01Z` is accepted. The caller receives availability for a different date rather than an input error, contradicting Review Focus 1.  
   **Verification:** Direct invocation of the compiled controller accepted both examples; February 30 normalized to `2027-03-02T10:00:00.000Z`.  
   **Fix:** Validate availability timestamps with the same strict instant schema used by bookings, without adding the booking-only future constraint.

5. **Refresh failures discard the last authoritative board snapshot.**  
   **Files:** `apps/web/src/lib/api.ts:31–44`, `apps/web/src/features/board/Board.tsx:45–49`  
   Disconnect triggers a refresh, and `useData` clears `data` before every request. If REST is also unavailable, the previous snapshot is permanently replaced by an empty/error view. This violates Task 9’s requirement to preserve the snapshot visibly marked stale. It also blanks the board during ordinary invalidations and periodic reconnects.  
   **Verification:** Exercising the actual `useData` hook changed a successful snapshot to `{data:null,error:"API offline"}` on failed refresh.  
   **Fix:** Retain data while refreshing the same logical query, track refresh failure/staleness separately, and clear data only when switching query context where necessary.

6. **Administration permanently hides records beyond the first 100.**  
   **Files:** `apps/api/src/users/users.controller.ts:22–26`, `apps/api/src/locations/locations.controller.ts:36–38`, `apps/web/src/features/admin/Admin.tsx:10–12,280–281`  
   Users/locations have no pagination contract, and resource administration requests only the first page of 100. After 101 registrations, the oldest account disappears from account administration; admins cannot find it to revoke access or change its role through the application. Locations/resources have equivalent reachability problems. Documenting the cap does not satisfy the approved pagination requirement or reasonable administration expectations.  
   **Fix:** Provide stable, paginated list contracts and UI navigation/search across every administration list.

#### Minor

1. **Failed administration saves discard the entered name and editing context.**  
   **File:** `apps/web/src/features/admin/Admin.tsx:23–34,81–87`  
   `change()` catches errors internally, so its caller always clears `editing` and `name`, including after validation errors or network failure. Users lose their edit and must reconstruct it.  
   **Fix:** Return an explicit success result or propagate failure; clear the form only after a successful save.

### Recommendations
- Add regressions for the findings above, particularly actual route navigation, stale-snapshot retention and a booking request held across its start boundary.
- Expand focused acceptance coverage for lost acknowledgement, queue lag and reconnect snapshots. The existing passing journey and 500→200 outbox test do not individually establish all those promised failure cases.

### Declined to judge
- Hosted deployment, TLS/proxy behavior and hosted CI execution: explicitly unverified; not prerequisites invented for this local capstone.
- Multi-instance outbox leasing, distributed throttling and multi-replica Rust delivery: explicitly outside the single-instance design.
- Automatic camera QR decoding: optional; the required manual-token path exists.
- Refresh tokens, operating hours, duration caps, recurring bookings and physical-occupancy inference: explicitly deferred/excluded.
- Historical ticket/event cleanup and load/soak capacity: documented operational follow-up, not demonstrated failures in the required flow.
- Check-in to disabled resources with retained reservations: existing bookings are deliberately retained for explicit staff resolution; disabling is not cancellation.

### Assessment
**Ready to merge? With fixes — do not merge this checkpoint unchanged.**

The transactional and authorization foundations are sound, but current-time display, long-range scheduling, post-lock time validation and outage presentation have concrete correctness defects. The existing passing tests do not exercise these paths.

**Review scope:** Inspected branch diff/history, source, relevant tests, approved spec/plan and ledger rulings; ran isolated read-only probes. No integration tests, migrations or seeds were run. No files or Git state were modified; the checkout remained clean at `0e1c0fb`.

## Executor decisions retained from the implementation ledger

- Created the linked worktree before the first runnable task rather than after it; this protected the baseline from the first code change, with no product behavior cost.
- Used a private loopback PostgreSQL test cluster instead of Kennedy's application database; local tests do not establish managed-provider compatibility.
- Compiled API tests with TypeScript and Node node:test to preserve real Nest decorator metadata; frontend tests remain Vitest. Cost: two Node test-runner conventions to learn.
- Chose strict Zod runtime validation instead of duplicating class-validator DTO rules; the unused packages were removed. Cost: DTO validation is schema-based rather than decorator-based.
- Committed the coupled API/workspace/UI as a coherent runnable slice with a shared real-HTTP harness; cost: less granular per-task commit bisection.
- Kept hosted CI manual-dispatch only; cost: no hosted CI result is claimed until a user-authorized run.

Post-fix review process intentionally uses regression tests and a full suite rather than asking a second reviewer to re-read the same diff. This is not labelled a second independent approval.
