import { test } from "node:test";
import assert from "node:assert/strict";
import { withinWindow } from "../check-in/check-in.service.js";
const start = new Date("2027-01-01T10:00:00Z"),
  end = new Date("2027-01-01T10:20:00Z");
test("check-in window includes fifteen minutes early and excludes scheduled end", () => {
  assert.equal(
    withinWindow(start, end, new Date("2027-01-01T09:45:00Z")),
    true,
  );
  assert.equal(
    withinWindow(start, end, new Date("2027-01-01T09:44:59Z")),
    false,
  );
  assert.equal(
    withinWindow(start, end, new Date("2027-01-01T10:20:00Z")),
    false,
  );
});
