import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
export type Actor = { id: string; role: "MEMBER" | "STAFF" | "ADMIN" };
export type Request = { headers: { authorization?: string }; user: Actor };
export function staff(a: Actor) {
  if (!["STAFF", "ADMIN"].includes(a.role))
    throw new ForbiddenException("Staff access required");
}
export function admin(a: Actor) {
  if (a.role !== "ADMIN")
    throw new ForbiddenException("Administrator access required");
}
export function internal(header: string | undefined) {
  const a = Buffer.from(header ?? ""),
    b = Buffer.from("Bearer " + process.env.INTERNAL_SERVICE_SECRET);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    throw new UnauthorizedException("Internal authorization required");
}
