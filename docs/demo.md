# Two-to-three-minute demo

Use the explicit synthetic development seed, never real member data.

1. Sign in as a member in two browser windows. Open Live board in one, select Buntu Commons · Nairobi.
2. In the other window explore spaces, select Desk D-01 and reserve an upcoming interval within the check-in window.
3. Watch the board show its **next reservation** without manual refresh. A future booking does not falsely mark a desk occupied now.
4. Open booking details and Show check-in QR. Sign in as staff in another window; open Check-in and paste the manual token below the QR.
5. Board updates the upcoming reservation with **Arrival verified**. During the scheduled interval the board reports CHECKED_IN; reservation status is not a sensor reading.
6. Scan the same token again: already checked in, no duplicate transition.
7. Staff opens the booking and checks out early. The board refetches, and the remaining interval is available again.
8. Briefly show admin resource status and describe Nest/PostgreSQL as truth, outbox as durable delivery, Rust as fan-out and React as a snapshot consumer.

For the Rust restart/outage demonstration use the automated `tests/realtime.integration.test.mjs`, which verifies two real clients, receiver downtime, committed booking success and subsequent delivery recovery. Do not use a mock event log as proof of a working Rust service.

There are no default deployment passwords: supply DEMO_PASSWORD when seeding. The example.test/buntu.example accounts in automated tests are synthetic local-only fixtures.
