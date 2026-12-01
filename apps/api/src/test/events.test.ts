import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eventSchema } from "../events/outbox.worker.js";
test("shared event fixtures preserve version and reject personal fields", () => {
  const load = (name: string) =>
    JSON.parse(
      readFileSync(
        new URL(
          "../../../../packages/contracts/fixtures/resource-event." +
            name +
            ".json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  assert.equal(eventSchema.safeParse(load("valid")).success, true);
  assert.equal(eventSchema.safeParse(load("invalid")).success, false);
});
