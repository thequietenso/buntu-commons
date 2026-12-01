import "reflect-metadata";
import "./common/environment.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { hashPassword } from "./auth/password.js";
async function seed() {
  if (
    process.env.SEED_DEMO_DATA !== "true" ||
    process.env.CONFIRM_DEVELOPMENT_DATABASE !== "true"
  )
    throw new Error(
      "Explicit SEED_DEMO_DATA=true and CONFIRM_DEVELOPMENT_DATABASE=true required",
    );
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 10)
    throw new Error("Set DEMO_PASSWORD locally, at least 10 characters");
  const db = new PrismaService();
  try {
    for (const [email, name, role] of [
      ["amina@buntu.example", "Amina", "MEMBER"],
      ["staff@buntu.example", "Front Desk", "STAFF"],
      ["admin@buntu.example", "Commons Admin", "ADMIN"],
    ] as const) {
      const old = await db.user.findUnique({ where: { email } });
      if (old && old.role !== role)
        throw new Error(
          "Demo identity already exists with another role; refusing elevation",
        );
      await db.user.upsert({
        where: { email },
        update: {},
        create: {
          email,
          name,
          role,
          passwordHash: await hashPassword(password),
        },
      });
    }
    const locationId = "00000000-0000-4000-8000-00000000a001";
    await db.location.upsert({
      where: { id: locationId },
      update: {},
      create: {
        id: locationId,
        name: "Buntu Commons · Nairobi",
        timezone: "Africa/Nairobi",
      },
    });
    for (const [name, type, capacity, amenities] of [
      ["Desk D-01", "DESK", 1, ["Power", "Quiet zone"]],
      ["Desk D-02", "DESK", 1, ["Power", "Window seat"]],
      ["Desk D-03", "DESK", 1, ["Power", "Quiet zone"]],
      ["Desk D-04", "DESK", 1, ["Power", "Standing desk"]],
      ["Desk D-05", "DESK", 1, ["Power", "Window seat"]],
      ["Acacia Room", "MEETING_ROOM", 6, ["Display", "Whiteboard"]],
      ["Baobab Room", "MEETING_ROOM", 10, ["Display", "Video calls"]],
      ["Learning Seat 01", "TRAINING_SEAT", 1, ["Power", "Workshop area"]],
    ] as const) {
      await db.resource.upsert({
        where: { locationId_name: { locationId, name } },
        update: {},
        create: { locationId, name, type, capacity, amenities: [...amenities] },
      });
    }
    console.log(
      "Seed complete: 3 synthetic users, 8 resources; no bookings or destructive resets.",
    );
  } finally {
    await db.$disconnect();
  }
}
await seed();
