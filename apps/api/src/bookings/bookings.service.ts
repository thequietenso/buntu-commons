import {
  Injectable,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { parseBookingInterval } from "./interval.js";
import { lockResource } from "../resources/resources.service.js";
import { appendResourceEvent, audit } from "../events/event-factory.js";
import { staff, type Actor } from "../common/security.js";
@Injectable()
export class BookingsService {
  constructor(private db: PrismaService) {}
  async create(
    a: Actor,
    input: { resourceId: string; startsAt: string; endsAt: string },
  ) {
    const interval = parseBookingInterval(
      input.startsAt,
      input.endsAt,
      new Date(),
    );
    return this.db.$transaction(async (tx) => {
      const r = await lockResource(tx, input.resourceId);
      parseBookingInterval(input.startsAt, input.endsAt, new Date());
      if (r.status !== "ACTIVE" || !r.location.active)
        throw new ConflictException("Resource is out of service");
      const clash = await tx.booking.findFirst({
        where: {
          resourceId: r.id,
          status: { in: ["CONFIRMED", "CHECKED_IN"] },
          startsAt: { lt: interval.endsAt },
          endsAt: { gt: interval.startsAt },
        },
      });
      if (clash)
        throw new ConflictException(
          "This interval was just reserved. Choose another time.",
        );
      parseBookingInterval(input.startsAt, input.endsAt, new Date());
      const b = await tx.booking.create({
        data: { resourceId: r.id, userId: a.id, ...interval },
      });
      await appendResourceEvent(tx, r.id);
      await audit(tx, a.id, "booking.created", b.id);
      return b;
    });
  }
  async get(a: Actor, key: string) {
    const b = await this.db.booking.findUnique({
      where: { id: key },
      include: { resource: { include: { location: true } } },
    });
    if (!b) throw new NotFoundException("Booking not found");
    if (a.role === "MEMBER" && b.userId !== a.id)
      throw new ForbiddenException("Not your booking");
    return b;
  }
  async list(a: Actor, q: { page: number; pageSize: number }) {
    const where = a.role === "MEMBER" ? { userId: a.id } : {};
    const [items, total] = await Promise.all([
      this.db.booking.findMany({
        where,
        include: { resource: { include: { location: true } } },
        orderBy: { startsAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.db.booking.count({ where }),
    ]);
    return { items, page: q.page, pageSize: q.pageSize, total };
  }
  async transition(a: Actor, key: string, action: "cancel" | "checkout") {
    const old = await this.get(a, key);
    if (action === "checkout") staff(a);
    return this.db.$transaction(async (tx) => {
      await lockResource(tx, old.resourceId);
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id=${key}::uuid FOR UPDATE`;
      const b = await tx.booking.findUniqueOrThrow({ where: { id: key } });
      if (action === "cancel") {
        if (
          a.role === "MEMBER" &&
          (b.status !== "CONFIRMED" || +b.startsAt <= Date.now())
        )
          throw new ForbiddenException(
            "Only your upcoming confirmed booking can be cancelled",
          );
        if (b.status === "CANCELLED") return b;
        if (!["CONFIRMED", "CHECKED_IN"].includes(b.status))
          throw new ConflictException("Booking cannot be cancelled");
      } else {
        if (b.status === "COMPLETED") return b;
        if (b.status !== "CHECKED_IN")
          throw new ConflictException("Check in before check-out");
      }
      const result = await tx.booking.update({
        where: { id: key },
        data:
          action === "cancel"
            ? { status: "CANCELLED" }
            : { status: "COMPLETED", actualEndAt: new Date() },
      });
      await tx.checkInToken.updateMany({
        where: { bookingId: key },
        data: { revoked: true },
      });
      await appendResourceEvent(tx, b.resourceId);
      await audit(tx, a.id, "booking." + action, key);
      return result;
    });
  }
}
