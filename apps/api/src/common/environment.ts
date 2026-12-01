import { config } from "dotenv";
import { fileURLToPath } from "node:url";
// Source and compiled files have the same depth relative to the repository root.
export const root = fileURLToPath(new URL("../../../../", import.meta.url));
config({ path: root + ".env", quiet: true });
export const env = {
  port: Number(process.env.API_PORT ?? 3001),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
};
