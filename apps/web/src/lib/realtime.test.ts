import { test, expect, vi } from "vitest";
import { connectBoard } from "./realtime";
class Socket {
  static instances: Socket[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: () => void;
  onerror?: () => void;
  sent: string[] = [];
  constructor(public url: string) {
    Socket.instances.push(this);
  }
  send(v: string) {
    this.sent.push(v);
  }
  close() {
    this.onclose?.();
  }
}
test("authenticates in first frame, waits for ready and closes without reconnect on disposal", async () => {
  vi.useFakeTimers();
  Socket.instances = [];
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal("location", { hostname: "localhost", protocol: "http:" });
  const states: string[] = [],
    events: unknown[] = [];
  const handle = connectBoard({
    getTicket: async () => ({
      ticket: "opaque-ticket",
      expiresAt: "2027-01-01T00:00Z",
    }),
    onState: (s) => states.push(s),
    onInvalidation: (e) => events.push(e),
  });
  await Promise.resolve();
  await Promise.resolve();
  expect(Socket.instances.length).toBe(1);
  const s = Socket.instances[0];
  expect(s.url).not.toContain("opaque-ticket");
  s.onopen?.();
  expect(JSON.parse(s.sent[0]).ticket).toBe("opaque-ticket");
  expect(states).not.toContain("live");
  s.onmessage?.({ data: '{"type":"ready"}' });
  expect(states.at(-1)).toBe("live");
  handle.close();
  await vi.advanceTimersByTimeAsync(20000);
  expect(Socket.instances.length).toBe(1);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
