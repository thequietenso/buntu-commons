import "../tests/test-environment.mjs";
import { spawnSync } from "node:child_process";
const all = [
  "tests/schema.test.mjs",
  "tests/seed.integration.test.mjs",
  "tests/api.integration.test.mjs",
  "tests/outbox.integration.test.mjs",
  "tests/realtime.integration.test.mjs",
  "tests/constraint-mapping.integration.test.mjs",
];
const selection = process.argv[2];
const selected =
  selection === "schema" ? [all[0]] : selection === "outbox" ? [all[3]] : all;
const build = spawnSync("npm", ["run", "build", "-w", "@buntu-commons/api"], {
  stdio: "inherit",
});
if (build.status !== 0) process.exit(build.status ?? 1);
const r = spawnSync(
  process.execPath,
  ["--test", "--test-concurrency=1", ...selected],
  { stdio: "inherit", env: process.env },
);
process.exit(r.status ?? 1);
