import "reflect-metadata";
import "./common/environment.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { hashPassword } from "./auth/password.js";
import { z } from "zod";
if (process.env.CONFIRM_DEVELOPMENT_DATABASE !== "true")
  throw new Error("Explicit development target confirmation required");
const input = z
  .object({
    email: z.string().email(),
    name: z.string().min(1),
    password: z.string().min(10).max(128),
  })
  .parse({
    email: process.env.ADMIN_EMAIL,
    name: process.env.ADMIN_NAME,
    password: process.env.ADMIN_PASSWORD,
  });
const db = new PrismaService();
try {
  const email = input.email.toLowerCase().trim();
  if (await db.user.findUnique({ where: { email } }))
    throw new Error(
      "Account exists; use authenticated administration, not bootstrap",
    );
  await db.user.create({
    data: {
      name: input.name,
      email,
      passwordHash: await hashPassword(input.password),
      role: "ADMIN",
    },
  });
  console.log("Administrator created.");
} finally {
  await db.$disconnect();
}
