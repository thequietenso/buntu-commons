import "./test-environment.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import pg from "pg";
const base = "http://127.0.0.1:3121/api/v1";
test("real API roles, resources, bookings and check-in", async (t) => {
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const child = spawn(process.execPath, ["apps/api/dist/main.js"], {
    env: { ...process.env, API_PORT: "3121", OUTBOX_DISABLED: "true" },
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(base + "/health/live")).ok) break;
      } catch {}
      await delay(100);
    }
    async function req(path, method = "GET", body, token) {
      const r = await fetch(base + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      return { status: r.status, data: await r.json() };
    }
    let member, admin, other, staff, resource, location, booking;
    const suffix = randomUUID();
    const password = "Learning-password-123!";
    await t.test(
      "register normalizes email and never allows role assignment",
      async () => {
        let r = await req("/auth/register", "POST", {
          name: "Amina",
          email: `AMINA-${suffix}@example.test`,
          password,
        });
        assert.equal(r.status, 201, JSON.stringify(r.data));
        member = r.data;
        assert.equal(member.user.role, "MEMBER");
        assert.equal(member.user.email, `amina-${suffix}@example.test`);
        assert.ok(!("passwordHash" in member.user));
        r = await req("/auth/register", "POST", {
          name: "Bad",
          email: `bad-${suffix}@example.test`,
          password,
          role: "ADMIN",
        });
        assert.equal(r.status, 400);
        r = await req("/auth/register", "POST", {
          name: "Again",
          email: member.user.email,
          password,
        });
        assert.equal(r.status, 409);
      },
    );
    if (!member) return;
    await t.test(
      "JWT, bad credentials and account roles are enforced",
      async () => {
        assert.equal((await req("/auth/me")).status, 401);
        assert.equal(
          (
            await req("/auth/login", "POST", {
              email: member.user.email,
              password: "wrong",
            })
          ).status,
          401,
        );
        assert.equal(
          (
            await req("/auth/login", "POST", {
              email: member.user.email,
              password,
            })
          ).status,
          201,
        );
        assert.equal(
          (await req("/users", "GET", undefined, member.accessToken)).status,
          403,
        );
        admin = (
          await req("/auth/register", "POST", {
            name: "Admin",
            email: `admin-${suffix}@example.test`,
            password,
          })
        ).data;
        staff = (
          await req("/auth/register", "POST", {
            name: "Staff",
            email: `staff-${suffix}@example.test`,
            password,
          })
        ).data;
        other = (
          await req("/auth/register", "POST", {
            name: "Brian",
            email: `brian-${suffix}@example.test`,
            password,
          })
        ).data;
        await pool.query("UPDATE \"User\" SET role='ADMIN' WHERE id=$1", [
          admin.user.id,
        ]);
        await pool.query("UPDATE \"User\" SET role='STAFF' WHERE id=$1", [
          staff.user.id,
        ]);
        assert.equal(
          (await req("/users", "GET", undefined, admin.accessToken)).status,
          200,
        );
      },
    );
    await t.test(
      "admin manages locations/resources; staff and members cannot",
      async () => {
        let r = await req(
          "/locations",
          "POST",
          { name: "Buntu Commons " + suffix, timezone: "Africa/Nairobi" },
          admin.accessToken,
        );
        assert.equal(r.status, 201, JSON.stringify(r.data));
        location = r.data;
        assert.equal(
          (
            await req(
              "/resources",
              "POST",
              { locationId: location.id, name: "Forbidden", type: "DESK" },
              staff.accessToken,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await req(
              "/locations",
              "POST",
              { name: "Wrong", timezone: "not-a-zone" },
              admin.accessToken,
            )
          ).status,
          400,
        );
        r = await req(
          "/resources",
          "POST",
          {
            locationId: location.id,
            name: "Desk D-07",
            type: "DESK",
            capacity: 1,
            amenities: ["Power", "Quiet zone"],
          },
          admin.accessToken,
        );
        assert.equal(r.status, 201, JSON.stringify(r.data));
        resource = r.data;
        assert.equal(
          (
            await req(
              "/resources?pageSize=0",
              "GET",
              undefined,
              member.accessToken,
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await req(
              "/resources?pageSize=101",
              "GET",
              undefined,
              member.accessToken,
            )
          ).status,
          400,
        );
      },
    );
    const start = new Date(Date.now() + 600000).toISOString(),
      end = new Date(Date.now() + 4200000).toISOString();
    await t.test(
      "parallel overlapping HTTP bookings produce exactly one 201 and one 409",
      async () => {
        const input = { resourceId: resource.id, startsAt: start, endsAt: end };
        const rs = await Promise.all([
          req("/bookings", "POST", input, member.accessToken),
          req("/bookings", "POST", input, member.accessToken),
        ]);
        assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409]);
        booking = rs.find((r) => r.status === 201).data;
        const raw = await pool.query(
          'SELECT "startsAt" FROM "Booking" WHERE id=$1',
          [booking.id],
        );
        assert.equal(
          raw.rows[0].startsAt.toISOString(),
          start,
          "database must store the exact requested UTC instant",
        );
        const detail = await req(
          "/bookings/" + booking.id,
          "GET",
          undefined,
          member.accessToken,
        );
        assert.equal(
          detail.data.resource?.location?.timezone,
          "Africa/Nairobi",
          "detail must carry venue timezone",
        );
        const r = await pool.query(
          'SELECT count(*)::int AS n FROM "Booking" WHERE "resourceId"=$1',
          [resource.id],
        );
        assert.equal(r.rows[0].n, 1);
      },
    );
    await t.test(
      "adjacent intervals succeed; foreign members cannot inspect or cancel",
      async () => {
        assert.equal(
          (
            await req(
              "/bookings",
              "POST",
              {
                resourceId: resource.id,
                startsAt: end,
                endsAt: new Date(+new Date(end) + 600000).toISOString(),
              },
              other.accessToken,
            )
          ).status,
          201,
        );
        assert.equal(
          (
            await req(
              "/bookings/" + booking.id,
              "GET",
              undefined,
              other.accessToken,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await req(
              "/bookings/" + booking.id + "/cancel",
              "POST",
              {},
              other.accessToken,
            )
          ).status,
          403,
        );
      },
    );
    await t.test(
      "availability contains no booking owner data and marks reserved",
      async () => {
        const r = await req(
          "/resources/availability?locationId=" +
            location.id +
            "&startsAt=" +
            encodeURIComponent(start) +
            "&endsAt=" +
            encodeURIComponent(end),
          "GET",
          undefined,
          member.accessToken,
        );
        assert.equal(r.status, 200);
        assert.equal(r.data.items[0].status, "RESERVED");
        assert.ok(!JSON.stringify(r.data).includes(member.user.email));
        assert.ok(!JSON.stringify(r.data).includes(member.user.id));
      },
    );
    await t.test(
      "current board schedules refresh at next future reservation boundary",
      async () => {
        const r = await req(
          "/resources/availability?locationId=" + location.id,
          "GET",
          undefined,
          member.accessToken,
        );
        assert.equal(r.status, 200);
        assert.equal(r.data.items[0].status, "AVAILABLE");
        assert.ok(
          r.data.items[0].nextChangeAt,
          "next reservation start is required for boundary refresh",
        );
      },
    );
    await t.test(
      "single-use WS ticket has one atomic consume, no URL credentials",
      async () => {
        const r = await req("/auth/ws-ticket", "POST", {}, member.accessToken);
        assert.equal(r.status, 201);
        const opts = {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + process.env.INTERNAL_SERVICE_SECRET,
          },
          body: JSON.stringify({ ticket: r.data.ticket }),
        };
        const rs = await Promise.all([
          fetch(base + "/internal/ws-tickets/consume", opts),
          fetch(base + "/internal/ws-tickets/consume", opts),
        ]);
        assert.deepEqual(rs.map((r) => r.status).sort(), [201, 401]);
      },
    );
    await t.test(
      "manual check-in is staff-only and concurrent replays create one transition",
      async () => {
        const r = await req(
          "/bookings/" + booking.id + "/check-in-token",
          "POST",
          {},
          member.accessToken,
        );
        assert.equal(r.status, 201, JSON.stringify(r.data));
        const token = r.data.token;
        assert.equal(
          (await req("/check-in", "POST", { token }, member.accessToken))
            .status,
          403,
        );
        const rs = await Promise.all([
          req("/check-in", "POST", { token }, staff.accessToken),
          req("/check-in", "POST", { token }, staff.accessToken),
        ]);
        assert.deepEqual(
          rs.map((r) => r.status),
          [201, 201],
        );
        assert.deepEqual(rs.map((r) => r.data.alreadyCheckedIn).sort(), [
          false,
          true,
        ]);
        assert.equal(
          (
            await req(
              "/bookings/" + booking.id + "/check-out",
              "POST",
              {},
              staff.accessToken,
            )
          ).data.status,
          "COMPLETED",
        );
        assert.equal(
          (await req("/check-in", "POST", { token }, staff.accessToken)).status,
          409,
        );
      },
    );
    await t.test(
      "disabled resources cannot be booked; reactivation and cancel release availability",
      async () => {
        assert.equal(
          (
            await req(
              "/resources/" + resource.id,
              "PATCH",
              { status: "OUT_OF_SERVICE" },
              admin.accessToken,
            )
          ).status,
          200,
        );
        assert.equal(
          (
            await req(
              "/bookings",
              "POST",
              { resourceId: resource.id, startsAt: start, endsAt: end },
              member.accessToken,
            )
          ).status,
          409,
        );
        await req(
          "/resources/" + resource.id,
          "PATCH",
          { status: "ACTIVE" },
          admin.accessToken,
        );
        const r = await req(
          "/bookings",
          "POST",
          { resourceId: resource.id, startsAt: start, endsAt: end },
          member.accessToken,
        );
        assert.equal(r.status, 201);
        assert.equal(
          (
            await req(
              "/bookings/" + r.data.id + "/cancel",
              "POST",
              {},
              member.accessToken,
            )
          ).data.status,
          "CANCELLED",
        );
      },
    );
    await t.test(
      "disabling resource and creating a booking serialize to a legal outcome",
      async () => {
        const resource2 = (
          await req(
            "/resources",
            "POST",
            { locationId: location.id, name: "Race desk", type: "DESK" },
            admin.accessToken,
          )
        ).data;
        const input = {
          resourceId: resource2.id,
          startsAt: new Date(Date.now() + 14400000).toISOString(),
          endsAt: new Date(Date.now() + 15000000).toISOString(),
        };
        const [off, book] = await Promise.all([
          req(
            "/resources/" + resource2.id,
            "PATCH",
            { status: "OUT_OF_SERVICE" },
            admin.accessToken,
          ),
          req("/bookings", "POST", input, member.accessToken),
        ]);
        assert.equal(off.status, 200);
        assert.ok([201, 409].includes(book.status));
        assert.equal(
          (await req("/bookings", "POST", input, member.accessToken)).status,
          409,
        );
      },
    );
    await t.test(
      "inactive location blocks new bookings and token rotation/expiry is enforced",
      async () => {
        await req(
          "/locations/" + location.id,
          "PATCH",
          { active: false },
          admin.accessToken,
        );
        assert.equal(
          (
            await req(
              "/bookings",
              "POST",
              { resourceId: resource.id, startsAt: start, endsAt: end },
              member.accessToken,
            )
          ).status,
          409,
        );
        await req(
          "/locations/" + location.id,
          "PATCH",
          { active: true },
          admin.accessToken,
        );
        const b = (
          await req(
            "/bookings",
            "POST",
            { resourceId: resource.id, startsAt: start, endsAt: end },
            member.accessToken,
          )
        ).data;
        const t1 = (
          await req(
            "/bookings/" + b.id + "/check-in-token",
            "POST",
            {},
            member.accessToken,
          )
        ).data;
        const t2 = (
          await req(
            "/bookings/" + b.id + "/check-in-token",
            "POST",
            {},
            member.accessToken,
          )
        ).data;
        assert.equal(
          (
            await req(
              "/check-in",
              "POST",
              { token: t1.token },
              staff.accessToken,
            )
          ).status,
          409,
        );
        await pool.query(
          'UPDATE "CheckInToken" SET "expiresAt"=now()-interval \'1 second\' WHERE "bookingId"=$1',
          [b.id],
        );
        assert.equal(
          (
            await req(
              "/check-in",
              "POST",
              { token: t2.token },
              staff.accessToken,
            )
          ).status,
          409,
        );
        await req(
          "/bookings/" + b.id + "/cancel",
          "POST",
          {},
          member.accessToken,
        );
      },
    );
    await t.test(
      "API rejects oversized JSON before business validation",
      async () => {
        assert.equal(
          (
            await req("/auth/register", "POST", {
              name: "a".repeat(20000),
              email: "oversized@example.test",
              password,
            })
          ).status,
          413,
        );
      },
    );

    await t.test(
      "disabled account loses API access on next request",
      async () => {
        await req(
          "/users/" + other.user.id,
          "PATCH",
          { active: false },
          admin.accessToken,
        );
        assert.equal(
          (await req("/auth/me", "GET", undefined, other.accessToken)).status,
          401,
        );
      },
    );
    await t.test(
      "outbox payload has only non-personal invalidation fields",
      async () => {
        const { rows } = await pool.query('SELECT payload FROM "OutboxEvent"');
        assert.ok(rows.length > 0);
        for (const { payload } of rows)
          assert.deepEqual(Object.keys(payload).sort(), [
            "eventId",
            "locationId",
            "occurredAt",
            "resourceId",
            "resourceVersion",
            "schemaVersion",
          ]);
      },
    );
  } finally {
    child.kill("SIGTERM");
    await new Promise((r) => child.on("exit", r));
    await pool.end();
  }
});
