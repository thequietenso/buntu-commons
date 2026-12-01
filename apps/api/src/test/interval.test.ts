import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBookingInterval } from "../bookings/interval.js";
const now = new Date("2026-01-01T00:00:00Z");
test("accepts offset times and normalizes to UTC", () => {
  assert.equal(
    parseBookingInterval(
      "2027-01-01T12:00:00+03:00",
      "2027-01-01T13:00:00+03:00",
      now,
    ).startsAt.toISOString(),
    "2027-01-01T09:00:00.000Z",
  );
});
for (const [s, e] of [
  ["2027-01-01T10:00", "2027-01-01T11:00"],
  ["bad", "bad"],
  ["2027-01-01T11:00Z", "2027-01-01T10:00Z"],
  ["2027-01-01T10:00Z", "2027-01-01T10:00Z"],
  ["2025-01-01T10:00Z", "2025-01-01T11:00Z"],
])
  test("rejects invalid interval " + s + " " + e, () =>
    assert.throws(() => parseBookingInterval(s, e, now)),
  );

test("rejects calendar overflow instead of silently rolling February into March", () =>
  assert.throws(() =>
    parseBookingInterval("2027-02-30T10:00:00Z", "2027-02-30T11:00:00Z", now),
  ));
