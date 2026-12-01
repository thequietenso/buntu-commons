import {
  Injectable,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service.js";
import { BookingsService } from "../bookings/bookings.service.js";
import { lockResource } from "../resources/resources.service.js";
import { digest } from "../auth/password.js";
import { appendResourceEvent, audit } from "../events/event-factory.js";
import { staff, type Actor } from "../common/security.js";
export function withinWindow(start: Date, end: Date, now: Date) {
  return +now >= +start - 900000 && +now < Math.min(+start + 1800000, +end);
}
@Injectable()
export class CheckInService {
  constructor(
    private db: PrismaService,
    private bookings: BookingsService,
  ) {}
  async issue(a: Actor, key: string) {
    const old = await this.bookings.get(a, key);
    if (old.userId !== a.id)
      throw new ForbiddenException("Booking owner required");
    return this.db.$transaction(async (tx) => {
      await lockResource(tx, old.resourceId);
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id=${key}::uuid FOR UPDATE`;
      const b = await tx.booking.findUniqueOrThrow({ where: { id: key } });
      const now = new Date();
      if (b.status !== "CONFIRMED" || !withinWindow(b.startsAt, b.endsAt, now))
        throw new ConflictException("Check-in window is not open");
      await tx.checkInToken.updateMany({
        where: { bookingId: key },
        data: { revoked: true },
      });
      const token = randomBytes(32).toString("base64url"),
        expiresAt = new Date(
          Math.min(Date.now() + 300000, +b.startsAt + 1800000, +b.endsAt),
        );
      await tx.checkInToken.create({
        data: { hash: digest(token), bookingId: key, expiresAt },
      });
      return { token, expiresAt };
    });
  }
  async scan(a: Actor, token: string) {
    staff(a);
    const old = await this.db.checkInToken.findUnique({
      where: { hash: digest(token) },
      include: { booking: true },
    });
    if (!old) throw new ConflictException("Invalid or expired token");
    return this.db.$transaction(async (tx) => {
      await lockResource(tx, old.booking.resourceId);
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id=${old.bookingId}::uuid FOR UPDATE`;
      const t = await tx.checkInToken.findUniqueOrThrow({
        where: { hash: old.hash },
        include: { booking: true },
      });
      const b = t.booking,
        now = new Date();
      if (t.revoked || !withinWindow(b.startsAt, b.endsAt, now))
        throw new ConflictException("Invalid or expired token");
      if (t.consumedAt && b.status === "CHECKED_IN")
        return { booking: b, alreadyCheckedIn: true };
      if (t.consumedAt || +t.expiresAt <= +now || b.status !== "CONFIRMED")
        throw new ConflictException("Invalid or expired token");
      const booking = await tx.booking.update({
        where: { id: b.id },
        data: { status: "CHECKED_IN", checkedInAt: now },
      });
      await tx.checkInToken.update({
        where: { hash: t.hash },
        data: { consumedAt: now },
      });
      await appendResourceEvent(tx, b.resourceId);
      await audit(tx, a.id, "booking.checked-in", b.id);
      return { booking, alreadyCheckedIn: false };
    });
  }
}
