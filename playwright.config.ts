import "./tests/test-environment.mjs";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://localhost:5173",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node apps/api/dist/main.js",
      url: "http://127.0.0.1:3001/api/v1/health/ready",
      reuseExistingServer: false,
    },
    {
      command: "apps/realtime/target/debug/buntu-commons-realtime",
      url: "http://127.0.0.1:3002/health/live",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -w @buntu-commons/web",
      url: "http://localhost:5173",
      reuseExistingServer: false,
      env: { VITE_RECONCILE_MS: "0" },
    },
  ],
});
