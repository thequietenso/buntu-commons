import { spawn } from "node:child_process";
const commands = [
  ["npm", ["run", "dev", "-w", "@buntu-commons/api"]],
  ["node", ["--watch", "apps/api/dist/main.js"]],
  ["npm", ["run", "dev", "-w", "@buntu-commons/web"]],
  ["cargo", ["run", "--manifest-path", "apps/realtime/Cargo.toml"]],
];
const children = commands.map(([command, args]) =>
  spawn(command, args, {
    stdio: "inherit",
    detached: process.platform !== "win32",
  }),
);
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try {
      if (process.platform !== "win32") process.kill(-child.pid, "SIGTERM");
      else child.kill("SIGTERM");
    } catch {}
  }
  process.exitCode = code;
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
for (const child of children) {
  child.on("error", () => stop(1));
  child.on("exit", (code) => stop(code ?? 1));
}
