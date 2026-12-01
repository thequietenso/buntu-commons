import { test, expect } from "vitest";
import { toBookingInstant } from "./time";
test("venue wall time is not interpreted in browser local timezone", () =>
  expect(toBookingInstant("2027-01-01T12:00", "Africa/Nairobi")).toBe(
    "2027-01-01T09:00:00Z",
  ));
test("rejects nonexistent daylight saving wall time", () =>
  expect(() =>
    toBookingInstant("2027-03-14T02:30", "America/New_York"),
  ).toThrow());
test("rejects ambiguous daylight saving wall time", () =>
  expect(() =>
    toBookingInstant("2027-11-07T01:30", "America/New_York"),
  ).toThrow());
test("supports non-hour offsets", () =>
  expect(toBookingInstant("2027-01-01T12:00", "Asia/Kathmandu")).toBe(
    "2027-01-01T06:15:00Z",
  ));
